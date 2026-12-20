"""Alternative Körperpunkterkennung (R13-X1) – lokaler Vergleichsweg, NICHT Produkt.

RTMPose (über rtmlib, ONNX Runtime, CPU) mit YOLOX-Personendetektor. Liest das
Manifest von R13-P (`<KYDON_DATEN>/_manifeste/<datensatz>.json`), verarbeitet
nur die Entwicklungsgruppe (die Testgruppe ist gesperrt und wird hart
abgelehnt) und schreibt je Video
`<KYDON_DATEN>/_ergebnisse/<datensatz>/altpose/<modell>/<videohash>.json` im Format der
Benchmark-Laufzeit (`kydon.benchmark.video.v1`), Herkunft `altpose:<modell>`.

Aufruf (aus der venv, gedrosselt):
  nice -n 15 /home/user/kydon-daten/_venv-altpose/bin/python -I altpose.py \
      --datensatz mydeadlift [--pilot 10 | --alle] [--modell rtmpose-m-halpe26]

Gewichte werden NICHT heruntergeladen: sie müssen in `<KYDON_DATEN>/_modelle/rtmlib/onnx/`
liegen (Quelle, URL, SHA-256 in docs/r13/vergleichsverfahren.md und `gewichte.json`).
Keine Videodaten verlassen den Rechner.
"""
import argparse
import hashlib
import json
import os
import resource
import subprocess
import sys
import time
from pathlib import Path

os.environ.setdefault('OMP_NUM_THREADS', '1')
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')

import cv2  # noqa: E402
import numpy as np  # noqa: E402
import onnxruntime as ort  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
from punktzuordnung import nach_mp33  # noqa: E402

DATEN = Path(os.environ.get('KYDON_DATEN', '/home/user/kydon-daten'))
MODELLE = DATEN / '_modelle' / 'rtmlib' / 'onnx'
GESPERRT_PERSONEN = {'S04', 'S07'}  # MyDeadlift-Testgruppe, bis zur Endbewertung gesperrt

MODELL_DATEIEN = {
    'rtmpose-m-halpe26': ('rtmpose-m_simcc-body7_pt-body7-halpe26_700e-256x192-4d3e73dd_20230605', 'halpe26'),
    'rtmpose-s-halpe26': ('rtmpose-s_simcc-body7_pt-body7-halpe26_700e-256x192-7f134165_20230605', 'halpe26'),
    'rtmpose-m-coco17': ('rtmpose-m_simcc-body7_pt-body7_420e-256x192-e48f03d0_20230504', 'coco17'),
}
DETEKTOR = 'yolox_tiny_8xb8-300e_humanart-6f3252f9'
FORMAT = 'kydon.benchmark.video.v1'


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def sitzung(onnx, faeden):
    so = ort.SessionOptions()
    so.intra_op_num_threads = faeden
    so.inter_op_num_threads = 1
    so.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    return ort.InferenceSession(str(onnx), sess_options=so, providers=['CPUExecutionProvider'])


class OvSitzung:
    """OpenVINO (CPU, f32) mit der Schnittstelle, die rtmlib von ONNX Runtime nutzt (get_inputs, run).

    f32 erzwungen: ohne Hinweis rechnet OpenVINO auf CPUs mit AMX/bf16 in bf16 (Ausgaben weichen
    messbar ab); mit f32 max. Abweichung zu ONNX Runtime ≈ 6e-6 auf den SimCC-Ausgaben.
    """

    def __init__(self, onnx, faeden):
        import openvino as ov
        c = ov.Core()
        self.m = c.compile_model(c.read_model(str(onnx)), 'CPU', {'INFERENCE_NUM_THREADS': faeden, 'PERFORMANCE_HINT': 'LATENCY',
                                                                  'INFERENCE_PRECISION_HINT': 'f32'})
        from types import SimpleNamespace
        self.ein = [SimpleNamespace(name=i.get_any_name()) for i in self.m.inputs]
        self.aus = [SimpleNamespace(name=o.get_any_name()) for o in self.m.outputs]

    def get_inputs(self):
        return self.ein

    def get_outputs(self):
        return self.aus

    def run(self, _namen, eingabe):
        r = self.m(list(eingabe.values())[0])
        return [r[o] for o in self.m.outputs]


def lade(modell, faeden, backend='onnxruntime'):
    from rtmlib import RTMPose, YOLOX
    ordner, schema = MODELL_DATEIEN[modell]
    pose_onnx = MODELLE / ordner / 'end2end.onnx'
    det_onnx = MODELLE / DETEKTOR / 'end2end.onnx'
    for p in (pose_onnx, det_onnx):
        if not p.exists():
            raise SystemExit(f'Gewicht fehlt: {p} (nicht automatisch laden; siehe Doku)')
    det = YOLOX(str(det_onnx), model_input_size=(416, 416), det_mode='human', backend='onnxruntime', device='cpu')
    pose = RTMPose(str(pose_onnx), model_input_size=(192, 256), backend='onnxruntime', device='cpu')
    # rtmlib setzt keine Fadenzahl: Sitzungen mit begrenzten Fäden ersetzen (4 Kerne, viele Agenten).
    neu = sitzung if backend == 'onnxruntime' else OvSitzung
    det.session = neu(det_onnx, faeden)
    pose.session = neu(pose_onnx, faeden)
    info = {
        'pose': {'datei': str(pose_onnx), 'sha256': sha256(pose_onnx)},
        'detektor': {'datei': str(det_onnx), 'sha256': sha256(det_onnx), 'eingang': [416, 416]},
        'schema': schema,
        'onnxruntime': ort.__version__,
        'backend': backend if backend == 'onnxruntime' else f'openvino-f32 {__import__("openvino").__version__}',
        'faeden': faeden,
    }
    return det, pose, schema, info


def bildzeiten(datei):
    """Echte Bildzeitstempel (s) über ffprobe, in Dekodierreihenfolge der Bilder."""
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=best_effort_timestamp_time',
                        '-of', 'csv=p=0', str(datei)], capture_output=True, text=True, check=True)
    aus = []
    for z in r.stdout.splitlines():
        f = z.split(',')[0].strip()  # manche Zeilen tragen Seitendaten hinter dem Komma
        if f and f != 'N/A':
            aus.append(float(f))
    return aus


def box_aus_punkten(kp, W, H, rand=0.25):
    x0, y0 = kp.min(axis=0)
    x1, y1 = kp.max(axis=0)
    dx, dy = (x1 - x0) * rand / 2, (y1 - y0) * rand / 2
    return [max(0.0, x0 - dx), max(0.0, y0 - dy), min(float(W), x1 + dx), min(float(H), y1 + dy)]


def groesste_box(boxen):
    if boxen is None or len(boxen) == 0:
        return None
    b = np.asarray(boxen, dtype=float).reshape(-1, 4)
    fl = (b[:, 2] - b[:, 0]) * (b[:, 3] - b[:, 1])
    return b[int(np.argmax(fl))].tolist()


def verarbeite(e, det, pose, schema, info, modell, det_alle):
    datei = e['datei']
    zeiten = bildzeiten(datei)
    t0z = zeiten[0] if zeiten else 0.0
    cap = cv2.VideoCapture(datei)
    W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    bilder, det_ms, pose_ms, boxen = [], [], [], []
    letzte_kp = None
    ohne = 0
    i = 0
    t_start = time.perf_counter()
    while True:
        ok, bild = cap.read()
        if not ok:
            break
        ms = ((zeiten[i] - t0z) if i < len(zeiten) else (i / 30.0)) * 1000.0
        a = time.perf_counter()
        # Detektor im ersten Bild und alle `det_alle` Bilder (wie rtmlib PoseTracker); dazwischen
        # Box aus den Punkten des Vorbilds (um 25 % vergrößert). Spart Rechenzeit auf 4 geteilten Kernen.
        if i % det_alle == 0 or letzte_kp is None:
            box = groesste_box(det(bild))
            det_ms.append((time.perf_counter() - a) * 1000)
        else:
            box = box_aus_punkten(letzte_kp, W, H)
        b = time.perf_counter()
        raw = None
        if box is not None:
            kp, sc = pose(bild, [box])
            raw = nach_mp33(kp[0], sc[0], W, H, schema)
            gut = sc[0] >= 0.3
            letzte_kp = kp[0][gut] if gut.sum() >= 6 else None
        else:
            ohne += 1
            letzte_kp = None
        c = time.perf_counter()
        pose_ms.append((c - b) * 1000 if box is not None else 0.0)
        boxen.append(None if box is None else [box[0] / W, box[1] / H, box[2] / W, box[3] / H])
        # Rohwerte des Alternativmodells (Pixel, Konfidenz) für den Vergleich behalten.
        bilder.append({'ms': ms, 'ausgelassen': False, 'raw': raw, 'welt': None, 'aspect': W / H, 'luma': None,
                       'procMs': (c - a) * 1000, 'box': boxen[-1],
                       'kp': None if box is None else [[round(float(x), 2), round(float(y), 2), round(float(s), 4)] for (x, y), s in zip(kp[0], sc[0])]})
        i += 1
    cap.release()
    gesamt = (time.perf_counter() - t_start) * 1000
    return {
        'format': FORMAT,
        'herkunft': f'altpose:{modell}',
        'datensatz': e.get('_datensatz'),
        'videohash': e['sha256'],
        'videoMeta': e.get('meta'),
        'erstellt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'umgebung': {'python': sys.version.split()[0], 'opencv': cv2.__version__, **info},
        'ergebnis': {
            'meta': {'breite': W, 'hoehe': H, 'analyse': {'w': W, 'h': H}, 'bilder': len(bilder), 'verarbeitet': len(bilder),
                     'ohnePerson': ohne, 'zeitenAusFfprobe': len(zeiten) == len(bilder), 'dekodierung': 'opencv-sequenziell'},
            'erkennung': {'model': f'altpose:{modell}', 'schema': schema, 'detektor': DETEKTOR, 'detektorAlle': det_alle},
            'leistung': {'gesamtMs': gesamt, 'detMs': det_ms, 'poseMs': pose_ms,
                         'maxRssMb': resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024},
            'bilder': bilder,
            'auswertung': None,
        },
    }


def auswahl(manifest, pilot, alle, nur):
    ent = []
    for e in manifest['eintraege']:
        if e.get('gruppe') != 'entwicklung' or e.get('person') in GESPERRT_PERSONEN:
            continue
        ent.append(e)
    ent.sort(key=lambda e: e['rel'])
    if nur:
        return [e for e in ent if any(e['id'].startswith(n) or e['sha256'].startswith(n) for n in nur)]
    if alle:
        return ent
    # Pilot: gleichmäßig über die nach Pfad sortierte Liste (alle Klassen und Personen), deterministisch.
    n = max(1, pilot)
    schritt = len(ent) / n
    return [ent[int(k * schritt)] for k in range(n)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--datensatz', required=True)
    ap.add_argument('--modell', default='rtmpose-m-halpe26', choices=sorted(MODELL_DATEIEN))
    ap.add_argument('--pilot', type=int, default=10)
    ap.add_argument('--alle', action='store_true')
    ap.add_argument('--nur', default=None)
    ap.add_argument('--faeden', type=int, default=2)
    ap.add_argument('--neu', action='store_true')
    ap.add_argument('--backend', default='onnxruntime', choices=['onnxruntime', 'openvino'])
    ap.add_argument('--det-alle', type=int, default=10, help='Detektor alle n Bilder (1 = jedes Bild)')
    a = ap.parse_args()
    cv2.setNumThreads(1)
    manifest = json.loads((DATEN / '_manifeste' / f'{a.datensatz}.json').read_text())
    liste = auswahl(manifest, a.pilot, a.alle, a.nur.split(',') if a.nur else None)
    for e in liste:
        assert e['gruppe'] == 'entwicklung' and e.get('person') not in GESPERRT_PERSONEN, 'Testgruppe gesperrt'
    aus = DATEN / '_ergebnisse' / a.datensatz / 'altpose' / a.modell
    aus.mkdir(parents=True, exist_ok=True)
    det, pose, schema, info = lade(a.modell, a.faeden, a.backend)
    bericht = {'start': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'modell': a.modell, 'videos': []}
    for k, e in enumerate(liste):
        ziel = aus / f"{e['sha256']}.json"
        if ziel.exists() and not a.neu:
            bericht['videos'].append({'id': e['id'], 'status': 'vorhanden'})
            continue
        e = {**e, '_datensatz': a.datensatz}
        try:
            erg = verarbeite(e, det, pose, schema, info, a.modell, a.det_alle)
        except Exception as x:  # ein Fehler soll die übrigen Videos nicht mitreißen
            bericht['videos'].append({'id': e['id'], 'status': 'fehler', 'fehler': str(x)[:300]})
            continue
        ziel.write_text(json.dumps(erg))
        L = erg['ergebnis']['leistung']
        n = erg['ergebnis']['meta']['bilder']
        bericht['videos'].append({'id': e['id'], 'status': 'neu', 'bilder': n, 'msJeBild': L['gesamtMs'] / max(1, n),
                                  'detMsMedian': float(np.median(L['detMs'])), 'poseMsMedian': float(np.median([x for x in L['poseMs'] if x > 0] or [0])),
                                  'gesamtMs': L['gesamtMs'], 'ohnePerson': erg['ergebnis']['meta']['ohnePerson']})
        print(f"[{k + 1}/{len(liste)}] {e['id']} {n} Bilder {L['gesamtMs'] / max(1, n):.1f} ms/Bild", flush=True)
    bericht['ende'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    bericht['maxRssMb'] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    (aus / f"_lauf-{bericht['start'].replace(':', '-')}.json").write_text(json.dumps(bericht, indent=1))


if __name__ == '__main__':
    main()
