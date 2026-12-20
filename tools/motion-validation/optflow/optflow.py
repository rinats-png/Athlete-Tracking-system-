"""Optische Bewegungsverfolgung ohne Skelett (R13-X1) – lokaler Vergleichsweg, NICHT Produkt.

Zählt Bewegungszyklen allein aus dem Bildinhalt:
  1. Personenbereich grob aus dem Bildinhalt: zeitliche Standardabweichung der
     Grauwerte (Bewegungsmaske), Otsu-Schwelle, größte Komponente, +10 %.
     Kein Posenmodell → unabhängig von MediaPipe und RTMPose.
     Optional `--region altpose`: Vereinigung der Boxen des Alternativmodells
     (dann im Ergebnis als ABHÄNGIG gekennzeichnet).
  2. Farnebäck (dicht): je Bildpaar mittlere Verschiebung der bewegten Pixel
     (|Fluss| ≥ 0,5 px) im Bereich → vertikale Komponente und Hauptkomponente.
  3. Lucas-Kanade (pyramidal) auf markanten Punkten (Shi-Tomasi) im Bereich,
     Neuaussaat alle 15 Bilder bzw. bei < 20 Punkten; je Bild mittlere
     Verschiebung der bewegten Punkte (≥ 0,3 px).
  4. Signal integrieren (Lage in px), glätten (gleitendes Mittel 0,2 s),
     Richtungswechsel mit Hysterese (Zickzack): eine Auslenkung zählt, wenn sie
     ≥ max(5 % der Bereichshöhe, 30 % der Signalspanne) ist. Zyklen = ⌊Auslenkungen / 2⌋.
     Die Schwellen sind a priori gesetzt (nicht an MyDeadlift angepasst).
  5. Periodizität: Autokorrelation und FFT der Geschwindigkeit (nur aussagekräftig ab ≥ 2 Zyklen).

Aufruf:
  nice -n 15 /home/user/kydon-daten/_venv-altpose/bin/python -I optflow.py --datensatz mydeadlift [--pilot 10 | --alle]

Ausgabe: <KYDON_DATEN>/_ergebnisse/<ds>/optflow/<videohash>.json. Die Testgruppe ist gesperrt.
"""
import argparse
import json
import os
import resource
import subprocess
import sys
import time
from pathlib import Path

os.environ.setdefault('OMP_NUM_THREADS', '1')
import cv2  # noqa: E402
import numpy as np  # noqa: E402

DATEN = Path(os.environ.get('KYDON_DATEN', '/home/user/kydon-daten'))
GESPERRT_PERSONEN = {'S04', 'S07'}
FORMAT = 'kydon.optflow.video.v1'
BREITE = 180  # Analysebreite in px (Rechenlast begrenzen)
MIN_FLUSS_PX = 0.5
MIN_LK_PX = 0.3
AUSLENKUNG_REL_HOEHE = 0.05
AUSLENKUNG_REL_SPANNE = 0.30
GLAETTUNG_S = 0.2


def bildzeiten(datei):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=best_effort_timestamp_time',
                        '-of', 'csv=p=0', str(datei)], capture_output=True, text=True, check=True)
    aus = []
    for z in r.stdout.splitlines():
        f = z.split(',')[0].strip()
        if f and f != 'N/A':
            aus.append(float(f))
    return aus


def lese(datei):
    cap = cv2.VideoCapture(str(datei))
    bilder = []
    while True:
        ok, b = cap.read()
        if not ok:
            break
        h, w = b.shape[:2]
        hh = int(round(h * BREITE / w))
        bilder.append(cv2.cvtColor(cv2.resize(b, (BREITE, hh), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY))
    cap.release()
    return bilder


def bewegungsbereich(bilder):
    """Box (x0, y0, x1, y1) aus der zeitlichen Standardabweichung – ohne Posenmodell."""
    st = np.std(np.stack(bilder).astype(np.float32), axis=0)
    st8 = cv2.normalize(st, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
    st8 = cv2.GaussianBlur(st8, (5, 5), 0)
    _, m = cv2.threshold(st8, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k, iterations=2)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    H, W = m.shape
    if n <= 1:
        return [0, 0, W, H], 0.0
    i = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    x, y, w, h, a = stats[i]
    dx, dy = int(0.1 * w), int(0.1 * h)
    return [max(0, x - dx), max(0, y - dy), min(W, x + w + dx), min(H, y + h + dy)], float(a) / (W * H)


def bereich_altpose(sha, ds, modell, W, H):
    p = DATEN / '_ergebnisse' / ds / 'altpose' / modell / f'{sha}.json'
    if not p.exists():
        return None
    d = json.loads(p.read_text())
    bx = [b['box'] for b in d['ergebnis']['bilder'] if b.get('box')]
    if not bx:
        return None
    a = np.array(bx)
    return [int(a[:, 0].min() * W), int(a[:, 1].min() * H), int(np.ceil(a[:, 2].max() * W)), int(np.ceil(a[:, 3].max() * H))]


def farneback(bilder, box):
    x0, y0, x1, y1 = box
    vy, vx, anteil = [], [], []
    for a, b in zip(bilder[:-1], bilder[1:]):
        f = cv2.calcOpticalFlowFarneback(a[y0:y1, x0:x1], b[y0:y1, x0:x1], None, 0.5, 3, 15, 3, 5, 1.2, 0)
        mag = np.hypot(f[..., 0], f[..., 1])
        m = mag >= MIN_FLUSS_PX
        anteil.append(float(m.mean()))
        if m.any():
            vx.append(float(f[..., 0][m].mean()))
            vy.append(float(f[..., 1][m].mean()))
        else:
            vx.append(0.0)
            vy.append(0.0)
    return np.array(vx), np.array(vy), np.array(anteil)


def lucas_kanade(bilder, box):
    x0, y0, x1, y1 = box
    maske = np.zeros_like(bilder[0])
    maske[y0:y1, x0:x1] = 255
    lk = dict(winSize=(15, 15), maxLevel=2, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 20, 0.03))
    p = None
    vx, vy, anzahl = [], [], []
    for i, (a, b) in enumerate(zip(bilder[:-1], bilder[1:])):
        if p is None or len(p) < 20 or i % 15 == 0:
            p = cv2.goodFeaturesToTrack(a, maxCorners=150, qualityLevel=0.01, minDistance=4, mask=maske)
        if p is None or len(p) == 0:
            vx.append(0.0)
            vy.append(0.0)
            anzahl.append(0)
            p = None
            continue
        q, st, _err = cv2.calcOpticalFlowPyrLK(a, b, p, None, **lk)
        ok = st.reshape(-1) == 1
        d = (q - p).reshape(-1, 2)[ok]
        bew = d[np.hypot(d[:, 0], d[:, 1]) >= MIN_LK_PX] if len(d) else d
        anzahl.append(int(ok.sum()))
        if len(bew):
            vx.append(float(bew[:, 0].mean()))
            vy.append(float(bew[:, 1].mean()))
        else:
            vx.append(0.0)
            vy.append(0.0)
        p = q[ok].reshape(-1, 1, 2)
    return np.array(vx), np.array(vy), np.array(anzahl)


def glaette(x, n):
    if n <= 1 or len(x) < n:
        return x
    k = np.ones(n) / n
    return np.convolve(np.pad(x, (n // 2, n - 1 - n // 2), mode='edge'), k, mode='valid')


def zickzack(lage, zeit, schwelle):
    """Richtungswechsel mit Hysterese (Zickzack). Liefert bestätigte Umkehrpunkte [(i, t, art)].

    Ein Umkehrpunkt gilt erst, wenn sich die Lage danach um ≥ schwelle in die
    Gegenrichtung bewegt hat; der letzte Extremwert zählt am Videoende, weil
    seine Auslenkung vom vorigen Umkehrpunkt bereits ≥ schwelle ist.
    """
    if len(lage) < 3:
        return []
    punkte = []
    richtung = 0
    lo = hi = ext = 0
    for i in range(1, len(lage)):
        if richtung == 0:
            if lage[i] < lage[lo]:
                lo = i
            if lage[i] > lage[hi]:
                hi = i
            if lage[i] - lage[lo] >= schwelle:
                punkte.append((lo, 'tief'))
                richtung, ext = 1, i
            elif lage[hi] - lage[i] >= schwelle:
                punkte.append((hi, 'hoch'))
                richtung, ext = -1, i
        elif richtung == 1:
            if lage[i] >= lage[ext]:
                ext = i
            elif lage[ext] - lage[i] >= schwelle:
                punkte.append((ext, 'hoch'))
                richtung, ext = -1, i
        else:
            if lage[i] <= lage[ext]:
                ext = i
            elif lage[i] - lage[ext] >= schwelle:
                punkte.append((ext, 'tief'))
                richtung, ext = 1, i
    if richtung != 0:
        punkte.append((ext, 'hoch' if richtung == 1 else 'tief'))
    return [(int(i), round(float(zeit[i]), 3), art) for i, art in punkte]


def zyklen(v, zeit, hoehe):
    """v: Geschwindigkeit je Bildpaar (px/Bild, y nach unten). Lage = -kumulierte Summe (oben = größer)."""
    lage = -np.concatenate([[0.0], np.cumsum(v)])
    dt = np.median(np.diff(zeit)) if len(zeit) > 1 else 1 / 30
    lage_g = glaette(lage, max(1, int(round(GLAETTUNG_S / dt))))
    spanne = float(lage_g.max() - lage_g.min())
    schwelle = max(AUSLENKUNG_REL_HOEHE * hoehe, AUSLENKUNG_REL_SPANNE * spanne)
    up = zickzack(lage_g, zeit, schwelle)
    auslenkungen = max(0, len(up) - 1)
    return {'zyklen': auslenkungen // 2, 'auslenkungen': auslenkungen, 'umkehrpunkte': up, 'schwellePx': round(schwelle, 2),
            'spannePx': round(spanne, 2), 'spanneRelHoehe': round(spanne / hoehe, 3), 'lage': [round(float(x), 2) for x in lage_g]}


def periodizitaet(v, dt):
    v = v - v.mean()
    n = len(v)
    if n < 8 or not np.any(v):
        return None
    ac = np.correlate(v, v, mode='full')[n - 1:]
    ac = ac / ac[0]
    # erstes lokales Maximum nach dem ersten Nulldurchgang
    null = np.where(ac < 0)[0]
    per = None
    if len(null):
        rest = ac[null[0]:]
        j = int(np.argmax(rest)) + null[0]
        if ac[j] > 0.2:
            per = {'periodeS': round(j * dt, 3), 'ac': round(float(ac[j]), 3)}
    spek = np.abs(np.fft.rfft(v * np.hanning(n)))
    fr = np.fft.rfftfreq(n, dt)
    k = int(np.argmax(spek[1:])) + 1
    return {'autokorrelation': per, 'fftHz': round(float(fr[k]), 3), 'fftPeriodeS': round(1 / fr[k], 3), 'dauerS': round(n * dt, 3)}


def hauptkomponente(vx, vy):
    m = np.stack([vx, vy], 1)
    m = m - m.mean(0)
    if not np.any(m):
        return vy, [0.0, 1.0]
    _, _, vt = np.linalg.svd(m, full_matrices=False)
    r = vt[0]
    if r[1] < 0:
        r = -r  # Vorzeichen: Richtung mit positiver y-Komponente (nach unten), wie vy
    return m @ r, [round(float(r[0]), 3), round(float(r[1]), 3)]


def verarbeite(e, ds, region, modell):
    t0 = time.perf_counter()
    zeiten = bildzeiten(e['datei'])
    bilder = lese(e['datei'])
    t_lesen = time.perf_counter()
    n = len(bilder)
    zeit = np.array([(zeiten[i] - zeiten[0]) if i < len(zeiten) else i / 30 for i in range(n)])
    H, W = bilder[0].shape
    abhaengig = False
    anteil = None
    if region == 'altpose':
        box = bereich_altpose(e['sha256'], ds, modell, W, H)
        abhaengig = box is not None
        if box is None:
            box, anteil = bewegungsbereich(bilder)
    else:
        box, anteil = bewegungsbereich(bilder)
    hoehe = max(1, box[3] - box[1])
    t_reg = time.perf_counter()
    fvx, fvy, fant = farneback(bilder, box)
    t_fb = time.perf_counter()
    lvx, lvy, lanz = lucas_kanade(bilder, box)
    t_lk = time.perf_counter()
    fpc, frichtung = hauptkomponente(fvx, fvy)
    dt = float(np.median(np.diff(zeit))) if n > 1 else 1 / 30
    erg = {
        'farnebackVertikal': zyklen(fvy, zeit, hoehe),
        'farnebackHauptkomponente': {**zyklen(fpc, zeit, hoehe), 'richtung': frichtung},
        'lucasKanadeVertikal': zyklen(lvy, zeit, hoehe),
    }
    zahlen = [v['zyklen'] for v in erg.values()]
    return {
        'format': FORMAT,
        'herkunft': 'optflow:farneback+lucas-kanade',
        'unabhaengigVomPosenmodell': not abhaengig,
        'region': {'art': 'altpose-box' if abhaengig else 'bewegungsmaske', 'box': [int(x) for x in box], 'analyse': [W, H], 'maskenAnteil': anteil},
        'videohash': e['sha256'],
        'erstellt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'bilder': n,
        'zeitenAusFfprobe': len(zeiten) == n,
        'verfahren': erg,
        'einig': len(set(zahlen)) == 1,
        'zyklen': int(np.median(zahlen)),
        'periodizitaet': {'farnebackVertikal': periodizitaet(fvy, dt), 'lucasKanadeVertikal': periodizitaet(lvy, dt)},
        'qualitaet': {'farnebackBewegterAnteilMedian': round(float(np.median(fant)), 4), 'lkPunkteMedian': int(np.median(lanz)) if len(lanz) else 0},
        'parameter': {'breite': BREITE, 'minFlussPx': MIN_FLUSS_PX, 'minLkPx': MIN_LK_PX, 'auslenkungRelHoehe': AUSLENKUNG_REL_HOEHE,
                      'auslenkungRelSpanne': AUSLENKUNG_REL_SPANNE, 'glaettungS': GLAETTUNG_S},
        'leistung': {'lesenMs': (t_lesen - t0) * 1000, 'regionMs': (t_reg - t_lesen) * 1000, 'farnebackMs': (t_fb - t_reg) * 1000,
                     'lucasKanadeMs': (t_lk - t_fb) * 1000, 'gesamtMs': (time.perf_counter() - t0) * 1000},
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--datensatz', required=True)
    ap.add_argument('--pilot', type=int, default=10)
    ap.add_argument('--alle', action='store_true')
    ap.add_argument('--nur', default=None)
    ap.add_argument('--region', default='bewegung', choices=['bewegung', 'altpose'])
    ap.add_argument('--modell', default='rtmpose-m-halpe26')
    ap.add_argument('--neu', action='store_true')
    a = ap.parse_args()
    cv2.setNumThreads(1)
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'altpose'))
    from altpose import auswahl  # gleiche Auswahl (Pilot) wie die Posenläufe
    manifest = json.loads((DATEN / '_manifeste' / f'{a.datensatz}.json').read_text())
    liste = auswahl(manifest, a.pilot, a.alle, a.nur.split(',') if a.nur else None)
    aus = DATEN / '_ergebnisse' / a.datensatz / ('optflow' if a.region == 'bewegung' else 'optflow-altposebox')
    aus.mkdir(parents=True, exist_ok=True)
    bericht = {'start': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'region': a.region, 'videos': []}
    for k, e in enumerate(liste):
        assert e['gruppe'] == 'entwicklung' and e.get('person') not in GESPERRT_PERSONEN, 'Testgruppe gesperrt'
        ziel = aus / f"{e['sha256']}.json"
        if ziel.exists() and not a.neu:
            continue
        try:
            erg = verarbeite(e, a.datensatz, a.region, a.modell)
        except Exception as x:
            bericht['videos'].append({'id': e['id'], 'status': 'fehler', 'fehler': str(x)[:300]})
            continue
        ziel.write_text(json.dumps(erg))
        bericht['videos'].append({'id': e['id'], 'status': 'neu', 'zyklen': erg['zyklen'], 'einig': erg['einig'], 'ms': erg['leistung']['gesamtMs'], 'bilder': erg['bilder']})
        print(f"[{k + 1}/{len(liste)}] {e['id']} Zyklen {erg['zyklen']} ({[v['zyklen'] for v in erg['verfahren'].values()]}) {erg['leistung']['gesamtMs']:.0f} ms", flush=True)
    bericht['ende'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    bericht['maxRssMb'] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    (aus / f"_lauf-{bericht['start'].replace(':', '-')}.json").write_text(json.dumps(bericht, indent=1))


if __name__ == '__main__':
    main()
