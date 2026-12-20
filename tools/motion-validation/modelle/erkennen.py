"""Posenerkennung mit weiteren Modellen (R13.20-H) – lokaler Prüfstand, NICHT Produkt.

Modelle (Katalog `katalog.json`, nur Einträge mit status «ausgefuehrt» und Ausführung python-*):
  movenet-lightning, movenet-thunder   TFLite über LiteRT (ai-edge-litert, Apache-2.0), CPU
  litehrnet-18-coco                    TFLite (Export Qualcomm AI Hub), Personensuche MoveNet Lightning
  rtmpose-t-halpe26, rtmpose-s-halpe26, rtmpose-m-halpe26
                                       über den Weg von R13-X1 (altpose.py: rtmlib + YOLOX-tiny, ONNX Runtime)

Ausgabe je Video: `<KYDON_DATEN>/_ergebnisse/r13-20h/punkte/<modell>/<videohash>.json` im Format
`kydon.benchmark.video.v1` (Punkte schon im MediaPipe-33-Format, wie altpose/punktzuordnung.py),
dazu je Bild die Rohpunkte (Pixel, Konfidenz) und die Rechenzeiten. Vorhandene Dateien werden nicht
neu gerechnet (Zwischenspeicher), außer mit --neu.

AUFRUF NUR ÜBER DIE GEMEINSAME SPERRE (andere Pakete rechnen auf denselben 4 Kernen):
  flock /home/user/kydon-daten/_rechenlauf.lock nice -n 15 \
      /home/user/kydon-daten/_venv-modelle/bin/python -I erkennen.py --modell movenet-lightning --stichprobe 6

Gewichte werden NICHT heruntergeladen (fehlende Datei → Abbruch mit Hinweis auf
scripts/r13/modelle-setup-wsl2.sh). Die Testgruppe (S04, S07) wird hart abgelehnt.
Keine Bild- oder Videodaten werden geschrieben, nur Punkte und Zeiten.
"""
import argparse
import hashlib
import json
import os
import resource
import sys
import time
from pathlib import Path

os.environ.setdefault('OMP_NUM_THREADS', '1')
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')

import cv2  # noqa: E402
import numpy as np  # noqa: E402

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
sys.path.insert(0, str(HIER.parent / 'altpose'))
import gemeinsam as g  # noqa: E402
from punktzuordnung import nach_mp33  # noqa: E402

FORMAT = 'kydon.benchmark.video.v1'
RTMPOSE = {
    'rtmpose-t-halpe26': ('rtmpose-t_simcc-body7_pt-body7-halpe26_700e-256x192-6020f8a6_20230605', 'halpe26'),
    'rtmpose-s-halpe26': ('rtmpose-s_simcc-body7_pt-body7-halpe26_700e-256x192-7f134165_20230605', 'halpe26'),
    'rtmpose-m-halpe26': ('rtmpose-m_simcc-body7_pt-body7-halpe26_700e-256x192-4d3e73dd_20230605', 'halpe26'),
}
MOVENET = {'movenet-lightning': 'movenet_lightning_f16.tflite', 'movenet-thunder': 'movenet_thunder_f16.tflite'}
LITEHRNET = {'litehrnet-18-coco': 'litehrnet.tflite'}


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def pruefe_gewicht(datei, soll):
    if not datei.exists():
        raise SystemExit(f'Gewicht fehlt: {datei} – nicht automatisch laden; scripts/r13/modelle-setup-wsl2.sh')
    ist = sha256(datei)
    if soll and ist != soll:
        raise SystemExit(f'Prüfsumme falsch: {datei} ({ist[:16]} statt {soll[:16]})')
    return ist


# ------------------------------------------------------------------ MoveNet

def quadrat_aus_punkten(kp, sc, W, H, schwelle=0.2, rand=1.4):
    """Quadratischer Ausschnitt um die sicheren Punkte des Vorbilds (eigener, einfacher Ersatz für den
    «intelligenten Zuschnitt» der MoveNet-Anleitung). Zu wenige Punkte → ganzes Bild (gepolstert)."""
    gut = sc >= schwelle
    if gut.sum() < 5:
        return voll_quadrat(W, H)
    p = kp[gut]
    x0, y0 = p.min(axis=0)
    x1, y1 = p.max(axis=0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    seite = max(x1 - x0, y1 - y0) * rand
    seite = max(seite, 0.25 * max(W, H))  # nie winzig: Schutz gegen Ausreißer
    return (cx - seite / 2, cy - seite / 2, seite)


def voll_quadrat(W, H):
    s = float(max(W, H))
    return ((W - s) / 2, (H - s) / 2, s)


def ausschnitt(bild_rgb, q, n):
    x0, y0, s = q
    f = n / s
    M = np.array([[f, 0, -x0 * f], [0, f, -y0 * f]], dtype=np.float32)
    return cv2.warpAffine(bild_rgb, M, (n, n), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


class MoveNet:
    def __init__(self, modell, faeden, kat):
        from ai_edge_litert.interpreter import Interpreter
        datei = g.MODELLE / 'movenet' / MOVENET[modell]
        soll = kat[modell]['dateien'][0].get('sha256')
        self.sha = pruefe_gewicht(datei, soll)
        t0 = time.perf_counter()
        self.it = Interpreter(model_path=str(datei), num_threads=faeden)
        self.it.allocate_tensors()
        self.ein = self.it.get_input_details()[0]
        self.aus = self.it.get_output_details()[0]
        self.n = int(self.ein['shape'][1])
        # Aufwärmen (ein leeres Bild), damit die erste echte Messung nicht die Initialisierung enthält
        self.it.set_tensor(self.ein['index'], np.zeros(self.ein['shape'], dtype=self.ein['dtype']))
        self.it.invoke()
        self.ladeMs = (time.perf_counter() - t0) * 1000
        self.datei = datei
        self.schema = 'coco17'

    def info(self):
        import ai_edge_litert
        return {'pose': {'datei': str(self.datei), 'sha256': self.sha, 'eingang': [self.n, self.n]}, 'schema': self.schema,
                'laufzeit': f'ai-edge-litert {getattr(ai_edge_litert, "__version__", "2.5.0")} (XNNPACK, CPU)', 'ladeMs': self.ladeMs}

    def __call__(self, bild_rgb, q):
        x = ausschnitt(bild_rgb, q, self.n)[None].astype(self.ein['dtype'])
        self.it.set_tensor(self.ein['index'], x)
        self.it.invoke()
        out = self.it.get_tensor(self.aus['index'])[0, 0]  # 17 × (y, x, score), normiert auf den Ausschnitt
        x0, y0, s = q
        kp = np.stack([x0 + out[:, 1] * s, y0 + out[:, 0] * s], axis=1)
        return kp, out[:, 2]


def verarbeite_movenet(e, net, modell):
    import altpose  # bildzeiten() (ffprobe) wiederverwenden
    datei = e['datei']
    zeiten = altpose.bildzeiten(datei)
    t0z = zeiten[0] if zeiten else 0.0
    cap = cv2.VideoCapture(datei)
    W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    bilder, pose_ms = [], []
    q = voll_quadrat(W, H)
    i = 0
    t_start = time.perf_counter()
    while True:
        ok, bild = cap.read()
        if not ok:
            break
        ms = ((zeiten[i] - t0z) if i < len(zeiten) else (i / 30.0)) * 1000.0
        a = time.perf_counter()
        rgb = cv2.cvtColor(bild, cv2.COLOR_BGR2RGB)
        kp, sc = net(rgb, q)
        b = time.perf_counter()
        raw = nach_mp33(kp, sc, W, H, 'coco17')
        q_alt = q
        q = quadrat_aus_punkten(kp, sc, W, H)
        pose_ms.append((b - a) * 1000)
        bilder.append({'ms': ms, 'ausgelassen': False, 'raw': raw, 'welt': None, 'aspect': W / H, 'luma': None,
                       'procMs': (b - a) * 1000, 'box': [float(q_alt[0] / W), float(q_alt[1] / H), float((q_alt[0] + q_alt[2]) / W), float((q_alt[1] + q_alt[2]) / H)],
                       'kp': [[round(float(x), 2), round(float(y), 2), round(float(s), 4)] for (x, y), s in zip(kp, sc)]})
        i += 1
    cap.release()
    gesamt = (time.perf_counter() - t_start) * 1000
    return {
        'format': FORMAT, 'herkunft': f'modelle:{modell}', 'datensatz': e.get('_datensatz'), 'videohash': e['sha256'],
        'videoMeta': e.get('meta'), 'erstellt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'umgebung': {'python': sys.version.split()[0], 'opencv': cv2.__version__, **net.info()},
        'ergebnis': {
            'meta': {'breite': W, 'hoehe': H, 'analyse': {'w': W, 'h': H}, 'bilder': len(bilder), 'verarbeitet': len(bilder),
                     'ohnePerson': 0, 'zeitenAusFfprobe': len(zeiten) == len(bilder), 'dekodierung': 'opencv-sequenziell'},
            'erkennung': {'model': f'modelle:{modell}', 'schema': 'coco17', 'detektor': None,
                          'zuschnitt': 'Quadrat um Punkte des Vorbilds (Konfidenz ≥ 0,2, ×1,4), sonst ganzes Bild gepolstert'},
            'leistung': {'gesamtMs': gesamt, 'detMs': [], 'poseMs': pose_ms, 'ladeMs': net.ladeMs,
                         'maxRssMb': resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024},
            'bilder': bilder, 'auswertung': None,
        },
    }


# ------------------------------------------------------------------ LiteHRNet-18 (Export Qualcomm AI Hub, R13.21-R)

def box_34(kp, sc, W, H, schwelle=0.3, rand=1.25):
    """Kasten 3:4 (Breite:Höhe, Modelleingang 192×256) um die sicheren Punkte; None bei < 5 Punkten."""
    gut = sc >= schwelle
    if gut.sum() < 5:
        return None
    p = kp[gut]
    x0, y0 = p.min(axis=0)
    x1, y1 = p.max(axis=0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    w, h = max(x1 - x0, 1.0) * rand, max(y1 - y0, 1.0) * rand
    if w / h > 0.75:
        h = w / 0.75
    else:
        w = h * 0.75
    w = max(w, 0.15 * max(W, H) * 0.75)
    h = w / 0.75
    return (cx - w / 2, cy - h / 2, w)  # x0, y0, Breite (Höhe = Breite / 0,75)


def voll_34(W, H):
    w = max(W, H * 0.75)
    return ((W - w) / 2, (H - w / 0.75) / 2, w)


class LiteHRNet:
    """LiteHRNet-18 COCO (mmpose td-hm_litehrnet-18, 256×192) als TFLite-Export von Qualcomm AI Hub.
    Eingang 1×3×256×192 (siehe __call__), Ausgang Wärmebilder 17×64×48 (×4 = Eingangspixel).
    Personensuche: Kasten aus den Punkten des Vorbilds; fehlt er, sucht MoveNet Lightning (Apache-2.0) im
    ganzen Bild. Bewusst KEIN YOLOX-humanart (nicht kommerziell) und KEIN Ultralytics (AGPL), R13.21-R."""

    def __init__(self, modell, faeden, kat):
        from ai_edge_litert.interpreter import Interpreter
        datei = g.MODELLE / 'litehrnet' / LITEHRNET[modell]
        soll = kat[modell]['dateien'][0].get('sha256')
        self.sha = pruefe_gewicht(datei, soll)
        t0 = time.perf_counter()
        self.it = Interpreter(model_path=str(datei), num_threads=faeden)
        self.it.allocate_tensors()
        self.ein = self.it.get_input_details()[0]
        aus = {d['name']: d['index'] for d in self.it.get_output_details()}
        self.i_kp = next(i for n, i in aus.items() if 'keypoint' in n)
        self.i_sc = next(i for n, i in aus.items() if 'score' in n)
        self.i_hm = next(i for n, i in aus.items() if 'heatmap' in n)
        self.it.set_tensor(self.ein['index'], np.zeros(self.ein['shape'], dtype=np.float32))
        self.it.invoke()
        self.such = MoveNet('movenet-lightning', faeden, kat)
        self.ladeMs = (time.perf_counter() - t0) * 1000
        self.datei = datei
        self.schema = 'coco17'

    def info(self):
        return {'pose': {'datei': str(self.datei), 'sha256': self.sha, 'eingang': [192, 256]}, 'schema': self.schema,
                'detektor': {'art': 'MoveNet Lightning bei Verlust', 'sha256': self.such.sha},
                'laufzeit': 'ai-edge-litert (XNNPACK, CPU)', 'ladeMs': self.ladeMs}

    def __call__(self, bild_rgb, q):
        x0, y0, w = q
        f = 192.0 / w
        M = np.array([[f, 0, -x0 * f], [0, f, -y0 * f]], dtype=np.float32)
        c = cv2.warpAffine(bild_rgb, M, (192, 256), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        # Eingang: der Export tauscht RGB→BGR und normiert mit den mmpose-Mittelwerten auf der Skala 0..255
        # (qai_hub_models v0.70.0 litehrnet/model.py, forward). Damit das Netz das trainierte RGB 0..255 sieht,
        # bekommt es BGR 0..255 – nicht 0..1 wie in der Metadatei (geprüft: Werte ~0,01 bei 0..1).
        self.it.set_tensor(self.ein['index'], c[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None].copy())
        self.it.invoke()
        hm = self.it.get_tensor(self.i_hm)[0]  # 17 × 64 × 48
        kp, sc = feinpunkte(hm)
        kp = kp * 4.0  # Raster → Eingangspixel (192×256)
        return np.stack([x0 + kp[:, 0] / f, y0 + kp[:, 1] / f], axis=1), sc


def feinpunkte(hm):
    """Höchstwert je Wärmebild, um ¼ Rasterpunkt zum größeren Nachbarn verschoben (Standard-Dekodierung
    MSRAHeatmap ohne DARK). Der Export selbst liefert nur ganzzahlige Rasterpunkte."""
    K, Hh, Wh = hm.shape
    flach = hm.reshape(K, -1)
    i = flach.argmax(axis=1)
    sc = flach[np.arange(K), i]
    y, x = (i // Wh).astype(float), (i % Wh).astype(float)
    for k in range(K):
        xi, yi = int(x[k]), int(y[k])
        if 0 < xi < Wh - 1:
            x[k] += 0.25 * np.sign(hm[k, yi, xi + 1] - hm[k, yi, xi - 1])
        if 0 < yi < Hh - 1:
            y[k] += 0.25 * np.sign(hm[k, yi + 1, xi] - hm[k, yi - 1, xi])
    return np.stack([x, y], axis=1), sc


def verarbeite_litehrnet(e, net, modell):
    import altpose
    datei = e['datei']
    zeiten = altpose.bildzeiten(datei)
    t0z = zeiten[0] if zeiten else 0.0
    cap = cv2.VideoCapture(datei)
    W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    bilder, pose_ms, det_ms = [], [], []
    q = None
    i = 0
    t_start = time.perf_counter()
    while True:
        ok, bild = cap.read()
        if not ok:
            break
        ms = ((zeiten[i] - t0z) if i < len(zeiten) else (i / 30.0)) * 1000.0
        a = time.perf_counter()
        rgb = cv2.cvtColor(bild, cv2.COLOR_BGR2RGB)
        if q is None:  # Person suchen
            d0 = time.perf_counter()
            mk, ms_ = net.such(rgb, voll_quadrat(W, H))
            q = box_34(mk, ms_, W, H, schwelle=0.2) or voll_34(W, H)
            det_ms.append((time.perf_counter() - d0) * 1000)
        kp, sc = net(rgb, q)
        b = time.perf_counter()
        raw = nach_mp33(kp, sc, W, H, 'coco17')
        q_alt = q
        q = box_34(kp, sc, W, H)
        pose_ms.append((b - a) * 1000)
        bilder.append({'ms': ms, 'ausgelassen': False, 'raw': raw, 'welt': None, 'aspect': W / H, 'luma': None, 'procMs': (b - a) * 1000,
                       'box': [float(q_alt[0] / W), float(q_alt[1] / H), float((q_alt[0] + q_alt[2]) / W), float((q_alt[1] + q_alt[2] / 0.75) / H)],
                       'kp': [[round(float(x), 2), round(float(y), 2), round(float(s), 4)] for (x, y), s in zip(kp, sc)]})
        i += 1
    cap.release()
    gesamt = (time.perf_counter() - t_start) * 1000
    return {
        'format': FORMAT, 'herkunft': f'modelle:{modell}', 'datensatz': e.get('_datensatz'), 'videohash': e['sha256'],
        'videoMeta': e.get('meta'), 'erstellt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'umgebung': {'python': sys.version.split()[0], 'opencv': cv2.__version__, **net.info()},
        'ergebnis': {
            'meta': {'breite': W, 'hoehe': H, 'analyse': {'w': W, 'h': H}, 'bilder': len(bilder), 'verarbeitet': len(bilder),
                     'ohnePerson': 0, 'zeitenAusFfprobe': len(zeiten) == len(bilder), 'dekodierung': 'opencv-sequenziell'},
            'erkennung': {'model': f'modelle:{modell}', 'schema': 'coco17', 'detektor': 'MoveNet Lightning bei Verlust (< 5 Punkte ≥ 0,3)',
                          'zuschnitt': 'Kasten 3:4 um Punkte des Vorbilds (×1,25)'},
            'leistung': {'gesamtMs': gesamt, 'detMs': det_ms, 'poseMs': pose_ms, 'ladeMs': net.ladeMs,
                         'maxRssMb': resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024},
            'bilder': bilder, 'auswertung': None,
        },
    }


# ------------------------------------------------------------------ RTMPose (Weg R13-X1)

def lade_rtmpose(modell, faeden, cuda=False):
    import altpose
    altpose.MODELL_DATEIEN.setdefault(modell, RTMPOSE[modell])  # rtmpose-t ist in altpose.py nicht eingetragen
    t0 = time.perf_counter()
    det, pose, schema, info = altpose.lade(modell, faeden)
    if cuda:  # nur Lenovo mit NVIDIA und onnxruntime-gpu (modelle-setup-wsl2.sh --gpu)
        import onnxruntime as ort
        if 'CUDAExecutionProvider' not in ort.get_available_providers():
            raise SystemExit('--cuda: onnxruntime ohne CUDAExecutionProvider (onnxruntime-gpu installieren)')
        prov = ['CUDAExecutionProvider', 'CPUExecutionProvider']
        det.session = ort.InferenceSession(info['detektor']['datei'], providers=prov)
        pose.session = ort.InferenceSession(info['pose']['datei'], providers=prov)
        info['backend'] = f'onnxruntime-gpu {ort.__version__} (CUDA)'
    info['ladeMs'] = (time.perf_counter() - t0) * 1000
    return det, pose, schema, info


def verarbeite_rtmpose(e, geladen, modell, det_alle):
    import altpose
    det, pose, schema, info = geladen
    erg = altpose.verarbeite(e, det, pose, schema, info, modell, det_alle)
    erg['herkunft'] = f'modelle:{modell}'
    erg['ergebnis']['erkennung']['model'] = f'modelle:{modell}'
    erg['ergebnis']['leistung']['ladeMs'] = info['ladeMs']
    return erg


# ------------------------------------------------------------------ Lauf

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--modell', required=True, choices=sorted([*MOVENET, *RTMPOSE, *LITEHRNET]))
    ap.add_argument('--datensatz', default='mydeadlift')
    ap.add_argument('--stichprobe', type=int, default=6, help='Videos je Person (geschichtet)')
    ap.add_argument('--alle', action='store_true', help='alle Entwicklungsvideos (Lenovo)')
    ap.add_argument('--nur', default=None, help='Videokennungen (Anfang), kommagetrennt')
    ap.add_argument('--faeden', type=int, default=2)
    ap.add_argument('--det-alle', type=int, default=10)
    ap.add_argument('--neu', action='store_true')
    ap.add_argument('--cuda', action='store_true', help='RTMPose mit CUDA (nur Lenovo/NVIDIA); MoveNet bleibt CPU')
    ap.add_argument('--aus', default=str(g.AUS / 'punkte'))
    a = ap.parse_args()
    cv2.setNumThreads(1)
    kat = g.katalog()
    if kat[a.modell]['status'] != 'ausgefuehrt':
        raise SystemExit(f'{a.modell}: laut Katalog nur dokumentiert, nicht ausführen')
    man = g.manifest(a.datensatz)
    liste = g.entwicklung(man) if a.alle else g.stichprobe(man, a.stichprobe)
    if a.nur:
        nur = a.nur.split(',')
        liste = [e for e in liste if any(e['id'].startswith(n) for n in nur)]
    for e in liste:
        g.pruefe_sperre(e)
    ziel_ordner = Path(a.aus) / a.modell
    ziel_ordner.mkdir(parents=True, exist_ok=True)
    offen = [e for e in liste if a.neu or not (ziel_ordner / f"{e['sha256']}.json").exists()]
    print(f'{a.modell}: {len(liste)} Videos, {len(offen)} zu rechnen → {ziel_ordner}', flush=True)
    if not offen:
        return
    t0 = time.perf_counter()
    if a.modell in MOVENET:
        net = MoveNet(a.modell, a.faeden, kat)
        rechne = lambda e: verarbeite_movenet(e, net, a.modell)  # noqa: E731
    elif a.modell in LITEHRNET:
        net = LiteHRNet(a.modell, a.faeden, kat)
        rechne = lambda e: verarbeite_litehrnet(e, net, a.modell)  # noqa: E731
    else:
        geladen = lade_rtmpose(a.modell, a.faeden, a.cuda)
        rechne = lambda e: verarbeite_rtmpose(e, geladen, a.modell, a.det_alle)  # noqa: E731
    lade_ms = (time.perf_counter() - t0) * 1000
    bericht = {'start': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'modell': a.modell, 'ladeMs': lade_ms,
               'faeden': a.faeden, 'last': os.getloadavg(), 'videos': []}
    for k, e in enumerate(offen):
        e = {**e, '_datensatz': a.datensatz}
        try:
            erg = rechne(e)
        except Exception as x:  # ein Fehler soll die übrigen Videos nicht mitreißen
            bericht['videos'].append({'id': e['id'], 'status': 'fehler', 'fehler': str(x)[:300]})
            continue
        (ziel_ordner / f"{e['sha256']}.json").write_text(json.dumps(erg))
        L, n = erg['ergebnis']['leistung'], erg['ergebnis']['meta']['bilder']
        bericht['videos'].append({'id': e['id'], 'status': 'neu', 'bilder': n, 'msJeBild': L['gesamtMs'] / max(1, n)})
        print(f"[{k + 1}/{len(offen)}] {e['id']} {n} Bilder {L['gesamtMs'] / max(1, n):.1f} ms/Bild", flush=True)
    bericht['ende'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    bericht['maxRssMb'] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    (ziel_ordner / f"_lauf-{bericht['start'].replace(':', '-')}.json").write_text(json.dumps(bericht, indent=1))


if __name__ == '__main__':
    main()
