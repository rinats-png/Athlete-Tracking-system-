"""R13-B2: ARKit gegen Vicon (Zenodo 6527283) für den Referenzvergleich vorbereiten.

Datensatz: 10 Personen (Sub0 … Sub9), 8 Übungen, je Übung eine Vicon-Aufnahme
(Plug-in Gait «Model Outputs», 250 Hz, mm, Laborsystem z nach oben) und je
iPad (frontal, 30° links = «Side») eine ARKit-Datei mit allen Übungen
(60 Hz, m, Gelenke relativ zum Wurzelgelenk «root», das immer 0/0/0 ist).
Keine Videos, keine Kraftmessplatten, keine Wiederholungsmarken.

Je Aufnahme (Person × Übung × iPad) entsteht eine Probe auf der Zeitachse des
iPads (echte ARKit-Zeitstempel, nur das Fenster, in dem auch Vicon läuft):

  <ziel>/<person>_<uebung>_<geraet>.json   Metadaten, Synchronisation,
                                          Körperachsen, Referenzwiederholungen
  <ziel>/<…>.vicon.f32                    33 Punkte (MediaPipe-Schema) aus den
                                          Vicon-Gelenkzentren, Laborsystem, m
  <ziel>/<…>.arkit.f32                    33 Punkte aus ARKit, je Bild starr auf
                                          den Vicon-Rumpf gelegt (Kabsch über
                                          beide Schultern und Hüften), m
  <ziel>/<…>.arkitpur.f32                 33 Punkte aus ARKit OHNE Vicon: Wurzel
                                          fest, Achsen des ARKit-Körpersystems

ZEITABGLEICH: grob über die Uhrzeit (Vicon-Kopf «Capture START_TIME», Ortszeit
mit Sommerzeit = UTC+2, gegen die Unix-Zeitstempel von ARKit; bei einer Person
springt die Vicon-Startzeit je Aufnahme um Sekunden), fein über die
Kreuzkorrelation einer lageunabhängigen Größe (Summe der Knie- und Hüftwinkel bzw. bei
Armübungen der Ellbogen- und Schulterwinkel beider Seiten im Raum) auf einem 60-Hz-Raster, Suchfenster
±5 s, Parabel um das Maximum. Je Aufnahme werden beide iPads über ihre feste
Uhrdifferenz gekoppelt (siehe `main`); die Einzelversätze und der Rest der
Kopplung werden mit ausgegeben. Eine Latenz von ARKit ist damit nicht messbar.

REFERENZWIEDERHOLUNGEN: Der Datensatz hat keine. Sie werden aus Vicon mit einem
von KYDON unabhängigen, festen Verfahren abgeleitet (SIGNAL je Übung,
Butterworth 2. Ordnung 1,5 Hz phasenfrei, Extrema mit Mindestprominenz 35 %
der Spanne P2–P98 und Mindestabstand 0,8 s; Beginn/Ende = Gegenextrema davor
und danach). Herkunft «auto_einzelmodell», nicht menschlich geprüft, nicht
referenztauglich im Sinne von docs/r13/annotation.md.

Aufruf (nur lesend, Ausgabe außerhalb des Repositorys):
  python -I n_vorbereiten.py <ARKit-Vicon-Ordner> <ziel> Sub0 Sub3 …
"""
import csv
import datetime as dt
import json
import os
import re
import sys

import numpy as np
from scipy.signal import butter, filtfilt, find_peaks

UTC_VERSATZ_S = 7200  # «DST» im Vicon-Kopf: Mitteleuropäische Sommerzeit
SUCHE_S = 6.0
RASTER_HZ = 60.0

# Übungen: kanonischer Schlüssel ← Name in ARKit (exerciseName) / Muster im Vicon-Dateinamen
UEBUNGEN = {
    'squat': ('Squat', r'^squat'),
    'front_lunge': ('Front Lunge', r'^front lunge'),
    'single_leg_deadlift': ('Single Leg Deadlift', r'^single leg deadlift'),
    'lateral_arm_raise': ('Lateral Arm Raise', r'^lateral arm raise'),
    'reverse_fly': ('Reverse Fly', r'^rev[a-z]* fly'),
    'jumping_jacks': ('Jumping Jacks', r'^jumping jack'),
    'side_squat': ('Side Squat', r'^side squat'),
    'leg_extension_crunch': ('Leg Extension Crunch', r'^leg extension c'),
}
# Signal für die Referenzwiederholungen: (Größe, Extremum der Wiederholung)
SIGNAL = {
    'squat': ('beckenHoehe', 'min'),
    'front_lunge': ('beckenHoehe', 'min'),
    'side_squat': ('beckenHoehe', 'min'),
    'single_leg_deadlift': ('kopfHoehe', 'min'),
    'lateral_arm_raise': ('handHoehe', 'max'),
    'jumping_jacks': ('handHoehe', 'max'),
    'reverse_fly': ('handAbstand', 'max'),
    'leg_extension_crunch': ('knieHoehe', 'max'),
}

# MediaPipe-Index -> (Vicon-Gelenkzentrum, ARKit-Gelenk). Kopf: Vicon-Kopfsegment (Ursprung), ARKit «head».
PUNKTE = {
    0: ('HED', 'head'),
    11: ('LSJC', 'leftShoulder'), 12: ('RSJC', 'rightShoulder'),
    13: ('LEJC', 'leftElbow'), 14: ('REJC', 'rightElbow'),
    15: ('LWJC', 'leftHand'), 16: ('RWJC', 'rightHand'),
    23: ('LHJC', 'leftHip'), 24: ('RHJC', 'rightHip'),
    25: ('LKJC', 'leftKnee'), 26: ('RKJC', 'rightKnee'),
    27: ('LAJC', 'leftFoot'), 28: ('RAJC', 'rightFoot'),
}
# Punkte ohne Gegenstück in beiden Systemen: Kopie des nächsten Punkts, Sichtbarkeit später 0
FUELLER = {**{i: 0 for i in range(1, 11)}, 17: 15, 19: 15, 21: 15, 18: 16, 20: 16, 22: 16, 29: 27, 31: 27, 30: 28, 32: 28}
RUMPF = [11, 12, 23, 24]
ECHT = sorted(PUNKTE)


def lies_vicon(datei):
    """Gelenkzentren (erste Spaltengruppe je Name) und Kopfsegment in m; NaN bei Lücken."""
    with open(datei, newline='') as fh:
        r = csv.reader(fh)
        next(r)
        fs = float(next(r)[0])
        namen = next(r)
        komp = next(r)
        next(r)
        spalten = {}
        cur = None
        for i, (n, c) in enumerate(zip(namen, komp)):
            if n:
                cur = n.split(':')[-1]
                if cur in spalten:
                    cur = None
                    continue
                spalten[cur] = i
        idx = {}
        fehlt = []
        for code, _ in PUNKTE.values():
            if code not in spalten:
                fehlt.append(code)  # z. B. Kopfsegment in einzelnen Exporten nicht enthalten
                continue
            i = spalten[code]
            idx[code] = i + 3 if code == 'HED' else i  # HED: RX RY RZ TX TY TZ …; Ursprung = TX TY TZ
        zeilen = []
        for row in r:
            if not row or not row[0]:
                continue
            zeilen.append([row[idx[c] + k] if idx[c] + k < len(row) else '' for c in idx for k in range(3)])
    a = np.array([[float(x) if x else np.nan for x in z] for z in zeilen]) / 1000.0
    out = {c: a[:, 3 * k:3 * k + 3] for k, c in enumerate(idx)}
    for c in fehlt:
        out[c] = np.full((len(a), 3), np.nan)
    return fs, out


def vicon_start(xcp):
    s = re.findall(r'<Capture [^>]*START_TIME="([^"]+)"', open(xcp).read())[0]
    t = dt.datetime.strptime(s.replace(' DST', ''), '%Y-%m-%d %H:%M:%S.%f').replace(tzinfo=dt.timezone.utc)
    return t.timestamp() - UTC_VERSATZ_S


def lies_arkit(datei):
    """Je Übung: Zeitstempel (Unix, s) und Gelenke (m, Körpersystem: x links, y oben, z vorn)."""
    with open(datei, newline='') as fh:
        r = csv.reader(fh)
        kopf = next(r)
        # Fehlende Spalten (Seiten-iPad: bei 7 von 10 Personen ohne Ellbogen) bleiben NaN
        idx = {j: kopf.index(j + 'X') if j + 'X' in kopf else None for _, j in PUNKTE.values()}
        it = kopf.index('timestamp')
        iu = kopf.index('exerciseName')
        out = {}
        for row in r:
            out.setdefault(row[iu], []).append([float(row[it])] + [float(row[idx[j] + k]) if idx[j] is not None else np.nan for _, j in PUNKTE.values() for k in range(3)])
    res = {}
    for ex, z in out.items():
        a = np.array(z)
        o = np.argsort(a[:, 0], kind='stable')
        a = a[o]
        res[ex] = (a[:, 0], {j: a[:, 1 + 3 * k:4 + 3 * k] for k, (_, j) in enumerate(PUNKTE.values())})
    return res


def winkel(a, b, c):
    u = a - b
    v = c - b
    cos = np.sum(u * v, axis=1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1))
    return np.degrees(np.arccos(np.clip(cos, -1, 1)))


SYNC_WINKEL = {
    'beine': ((23, 25, 27), (24, 26, 28), (11, 23, 25), (12, 24, 26)),
    'arme': ((11, 13, 15), (12, 14, 16), (23, 11, 13), (24, 12, 14)),
}
# Welche Winkel den Zeitabgleich tragen: die, die sich in der Übung bewegen
SYNC_GRUPPE = {'squat': 'beine', 'front_lunge': 'beine', 'single_leg_deadlift': 'beine', 'side_squat': 'beine', 'leg_extension_crunch': 'beine', 'lateral_arm_raise': 'arme', 'reverse_fly': 'arme', 'jumping_jacks': 'arme'}


def winkelsumme(P, gruppe):
    """Lageunabhängige Größe für den Zeitabgleich: Summe der Gelenkwinkel im Raum (Grad)."""
    s = 0
    for h, k, a in SYNC_WINKEL[gruppe]:
        s = s + winkel(P[:, h], P[:, k], P[:, a])
    return s


def zu33(quelle, schluessel, n):
    p = np.full((n, 33, 3), np.nan)
    for i, (vc, ak) in PUNKTE.items():
        p[:, i] = quelle[vc if schluessel == 'vicon' else ak]
    return p


def fuelle(p):
    for i, j in FUELLER.items():
        p[:, i] = p[:, j]
    return p


def interp(t, tq, y):
    """Lineare Interpolation je Spalte; Lücken (NaN) bis 0,2 s werden überbrückt, längere bleiben NaN."""
    out = np.full((len(tq),) + y.shape[1:], np.nan)
    flach = y.reshape(len(t), -1)
    o = out.reshape(len(tq), -1)
    for k in range(flach.shape[1]):
        m = np.isfinite(flach[:, k])
        if m.sum() < 2:
            continue
        o[:, k] = np.interp(tq, t[m], flach[m, k], left=np.nan, right=np.nan)
        # lange Lücken wieder öffnen
        tt = t[m]
        luecke = np.diff(tt) > 0.2
        for a, b in zip(tt[:-1][luecke], tt[1:][luecke]):
            o[(tq > a) & (tq < b), k] = np.nan
    return out


def kabsch(a, b):
    """Starre Abbildung (R, t) mit R·a + t ≈ b (Punkte als Zeilen), ohne Skalierung."""
    ca = a.mean(0)
    cb = b.mean(0)
    h = (a - ca).T @ (b - cb)
    u, _, vt = np.linalg.svd(h)
    d = np.sign(np.linalg.det(vt.T @ u.T))
    R = vt.T @ np.diag([1, 1, d]) @ u.T
    return R, cb - R @ ca


def achsen(v):
    """Körperachsen aus Vicon in der ersten Sekunde mit beiden Hüftpunkten: links (Hüftachse waagerecht), oben (Labor z), vorn = links × oben."""
    ok = np.where(np.isfinite(v[:, 23]).all(1) & np.isfinite(v[:, 24]).all(1))[0][:60]
    v = v[ok]
    n = len(v)
    links = np.nanmedian(v[:n, 23] - v[:n, 24], axis=0)
    links[2] = 0
    links /= np.linalg.norm(links)
    oben = np.array([0.0, 0.0, 1.0])
    vorn = np.cross(links, oben)
    mitte = np.nanmedian((v[:n, 23] + v[:n, 24]) / 2, axis=0)
    return {'vorn': vorn.tolist(), 'links': links.tolist(), 'oben': oben.tolist(), 'beckenMitte': mitte.tolist()}


# ARKit-Körpersystem (x links, y oben, z vorn) → «Labor» der reinen ARKit-Variante (x vorn, y links, z oben)
ARKIT_PUR = np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]], dtype=float)
PUR_HOEHE = 1.0


def signal(v, art):
    if art == 'beckenHoehe':
        return (v[:, 23, 2] + v[:, 24, 2]) / 2
    if art == 'kopfHoehe':
        return v[:, 0, 2]
    if art == 'handHoehe':
        return (v[:, 15, 2] + v[:, 16, 2]) / 2
    if art == 'handAbstand':
        return np.linalg.norm(v[:, 15] - v[:, 16], axis=1)
    if art == 'knieHoehe':
        return (v[:, 25, 2] + v[:, 26, 2]) / 2
    raise ValueError(art)


def referenz_wdh(t, v, uebung):
    """Wiederholungen aus Vicon (unabhängig von KYDON): Extrema des Übungssignals."""
    art, ext = SIGNAL[uebung]
    s = signal(v, art)
    ok = np.isfinite(s)
    if ok.sum() < 60:
        return [], art
    s = np.interp(t, t[ok], s[ok])
    fs = 1 / np.median(np.diff(t))
    b, a = butter(2, 1.5 / (fs / 2))
    f = filtfilt(b, a, s)
    spanne = np.percentile(f, 98) - np.percentile(f, 2)
    x = -f if ext == 'min' else f
    pk, _ = find_peaks(x, prominence=0.35 * spanne, distance=int(0.8 * fs))
    gg, _ = find_peaks(-x, prominence=0.1 * spanne, distance=int(0.3 * fs))
    wdh = []
    for p in pk:
        vor = gg[gg < p]
        nach = gg[gg > p]
        if not len(vor) or not len(nach):
            continue  # unvollständig am Rand
        a0, a1 = vor[-1], nach[0]
        wdh.append({'beginn': float(t[a0]), 'extrem': float(t[p]), 'ende': float(t[a1]), 'amplitude': float(abs(f[p] - (f[a0] + f[a1]) / 2))})
    # Wiederholungen, die sich überlappen (Gegenextrema geteilt), bleiben; Amplituden unter 35 % der Spanne verworfen
    wdh = [w for w in wdh if w['amplitude'] >= 0.35 * spanne]
    return wdh, art


def lag_kreuz(tv, wv, ta, wa, grob):
    """Versatz L (ARKit-Zeit = Vicon-Zeit + L) per Kreuzkorrelation um den Uhrzeit-Schätzwert."""
    raster = np.arange(tv[0], tv[-1], 1 / RASTER_HZ)
    okv = np.isfinite(wv)
    gv = np.interp(raster, tv[okv], wv[okv])
    best = (None, -2.0, 0)
    werte = []
    for lag in np.arange(grob - SUCHE_S, grob + SUCHE_S, 1 / RASTER_HZ):
        ga = np.interp(raster + lag, ta, wa, left=np.nan, right=np.nan)
        m = np.isfinite(ga)
        if m.sum() < 0.4 * len(raster):
            werte.append(np.nan)
            continue
        c = np.corrcoef(gv[m], ga[m])[0, 1]
        werte.append(c)
        if c > best[1]:
            best = (lag, c, int(m.sum()))
    if best[0] is None:
        return None
    w = np.array(werte)
    k = int(np.nanargmax(w))
    lag = best[0]
    if 0 < k < len(w) - 1 and np.all(np.isfinite(w[k - 1:k + 2])):
        d = w[k - 1] - 2 * w[k] + w[k + 1]
        if d < 0:
            lag += 0.5 * (w[k - 1] - w[k + 1]) / d / RASTER_HZ
    return {'lag': float(lag), 'r': float(best[1]), 'n': best[2]}


def main():
    quelle, ziel, *personen = sys.argv[1:]
    os.makedirs(ziel, exist_ok=True)
    for person in personen:
        ordner = os.path.join(quelle, person)
        vdat = sorted(f for f in os.listdir(os.path.join(ordner, 'Vicon')) if f.endswith('.csv'))
        ark = {}
        for geraet, name in (('frontal', 'Frontal'), ('seite30', 'Side')):
            ark[geraet] = lies_arkit(os.path.join(ordner, 'ARKit', f'{person}_{name}.csv'))
        proben = []
        for uebung, (arkname, muster) in UEBUNGEN.items():
            treffer = [f for f in vdat if re.match(muster, f.replace(person + ' ', '').lower())]
            if len(treffer) != 1:
                print(f'{person} {uebung}: Vicon-Datei nicht eindeutig: {treffer}', file=sys.stderr)
                continue
            fs, V = lies_vicon(os.path.join(ordner, 'Vicon', treffer[0]))
            t0 = vicon_start(os.path.join(ordner, 'Vicon', treffer[0][:-4] + '.xcp'))
            nv = len(V['LHJC'])
            tv = t0 + np.arange(nv) / fs
            v33 = zu33(V, 'vicon', nv)
            wv = winkelsumme(v33, SYNC_GRUPPE[uebung])
            for geraet in ark:
                if arkname not in ark[geraet]:
                    continue
                ta, A = ark[geraet][arkname]
                a33 = zu33(A, 'arkit', len(ta))
                wa = winkelsumme(a33, SYNC_GRUPPE[uebung])
                s = lag_kreuz(tv, wv, ta, wa, 0.0)
                proben.append({'uebung': uebung, 'geraet': geraet, 'vicon': (tv, v33, treffer[0], fs), 'arkit': (ta, a33), 'sync': s})
        # Versatz je Aufnahme. Befund (Sub8): die Startzeit im Vicon-Kopf springt je Aufnahme um Sekunden,
        # die Uhren der beiden iPads stehen dagegen fest zueinander. Darum: Gerätedifferenz Δ je Person
        # (Median über Aufnahmen mit beiden Geräten, r ≥ 0,5); je Aufnahme das Mittel aus dem Frontal-
        # versatz und dem um Δ verschobenen Seitenversatz; nur ein Gerät gültig → dessen Versatz;
        # keins → Median der Person (gekennzeichnet).
        gut = lambda q: q is not None and q['sync'] and q['sync']['r'] >= 0.5
        je = {}
        for q in proben:
            je.setdefault(q['uebung'], {})[q['geraet']] = q
        deltas = [d['frontal']['sync']['lag'] - d['seite30']['sync']['lag'] for d in je.values() if gut(d.get('frontal')) and gut(d.get('seite30'))]
        delta = float(np.median(deltas)) if deltas else None
        for d in je.values():
            f, sd = d.get('frontal'), d.get('seite30')
            if gut(f) and gut(sd) and delta is not None:
                lf = (f['sync']['lag'] + sd['sync']['lag'] + delta) / 2
                art = 'beide Geräte'
                rest = f['sync']['lag'] - sd['sync']['lag'] - delta
            elif gut(f):
                lf, art, rest = f['sync']['lag'], 'nur frontal', None
            elif gut(sd) and delta is not None:
                lf, art, rest = sd['sync']['lag'] + delta, 'nur Seite', None
            else:
                lf, art, rest = None, 'keiner', None
            for q in (f, sd):
                if q is None:
                    continue
                if lf is None:
                    alle = [x['sync']['lag'] for x in proben if x['geraet'] == q['geraet'] and gut(x)]
                    q['lagAufnahme'] = float(np.median(alle)) if alle else None
                    q['lagArt'] = 'Median der Person (kein gültiger Einzelversatz)'
                else:
                    q['lagAufnahme'] = lf if q['geraet'] == 'frontal' else lf - delta
                    q['lagArt'] = art
                q['geraeteDelta'] = delta
                q['geraeteRestS'] = rest
        for p in proben:
            tv, v33, vname, fs = p['vicon']
            ta, a33 = p['arkit']
            lag = p['lagAufnahme']
            if lag is None:
                print(f"{person} {p['uebung']} {p['geraet']}: kein Zeitabgleich möglich", file=sys.stderr)
                continue
            # Fenster: ARKit-Bilder, deren Vicon-Zeit (t − lag) in der Vicon-Aufnahme liegt
            tvq = ta - lag
            m = (tvq >= tv[0]) & (tvq <= tv[-1])
            if m.sum() < 120:
                print(f"{person} {p['uebung']} {p['geraet']}: Überlappung zu kurz ({m.sum()} Bilder)", file=sys.stderr)
                continue
            tq = ta[m]
            vi = interp(tv, tvq[m], v33)
            ai = a33[m]
            n = len(tq)
            # ARKit starr auf den Vicon-Rumpf (je Bild Kabsch über Schultern und Hüften)
            aw = np.full_like(ai, np.nan)
            for k in range(n):
                b = vi[k, RUMPF]
                if not np.all(np.isfinite(b)):
                    continue
                R, tr = kabsch(ai[k, RUMPF], b)
                aw[k, ECHT] = ai[k, ECHT] @ R.T + tr
            ap = np.full_like(ai, np.nan)
            ap[:, ECHT] = ai[:, ECHT] @ ARKIT_PUR.T + np.array([0, 0, PUR_HOEHE])
            for x in (vi, aw, ap):
                fuelle(x)
            ax = achsen(vi)
            wdh, art = referenz_wdh(tq - tq[0], vi, p['uebung'])
            gaps = np.diff(tq)
            stamm = f"{person}_{p['uebung']}_{p['geraet']}"
            meta = {
                'person': person, 'uebung': p['uebung'], 'geraet': p['geraet'], 'viconDatei': vname,
                'bilder': n, 'fsArkit': float(1 / np.median(gaps)), 'fsVicon': fs,
                't': [round(float(x - tq[0]), 5) for x in tq],
                'tUnix0': float(tq[0]),
                'luecken': {'ueber100ms': int((gaps > 0.1).sum()), 'groessteS': float(gaps.max())},
                'sync': {'einzel': p['sync'], 'verwendet': lag, 'art': p['lagArt'], 'geraeteDeltaS': p['geraeteDelta'], 'geraeteRestS': p['geraeteRestS'], 'verfahren': 'Uhrzeit (UTC+2) + Kreuzkorrelation Winkelsumme je Aufnahme, beide Geräte über die feste Gerätedifferenz gekoppelt'},
                'achsen': ax, 'arkitPur': {'achsen': {'vorn': [1, 0, 0], 'links': [0, 1, 0], 'oben': [0, 0, 1], 'beckenMitte': [0, 0, PUR_HOEHE]}},
                'viconLueckenAnteil': float(np.mean(~np.isfinite(vi[:, ECHT]).any(axis=2))),
                'referenz': {'herkunft': 'auto_einzelmodell', 'referenzTauglich': False, 'menschlichGeprueft': False, 'signal': art, 'extremum': SIGNAL[p['uebung']][1], 'verfahren': 'Butterworth 2. Ordnung 1,5 Hz phasenfrei; Extrema Prominenz ≥ 35 % (P2–P98), Abstand ≥ 0,8 s; Beginn/Ende = Gegenextrema', 'wiederholungen': wdh},
            }
            with open(os.path.join(ziel, stamm + '.json'), 'w') as fh:
                json.dump(meta, fh)
            for name, arr in (('vicon', vi), ('arkit', aw), ('arkitpur', ap)):
                arr.astype(np.float32).tofile(os.path.join(ziel, f'{stamm}.{name}.f32'))
            print(f"{stamm}: {n} Bilder, einzel={(p['sync']['lag'] if p['sync'] else float('nan')):.3f}, r={(p['sync']['r'] if p['sync'] else float('nan')):.2f}, lag={lag:.3f} s, Wdh={len(wdh)}")


if __name__ == '__main__':
    main()
