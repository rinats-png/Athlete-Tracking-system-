"""R13-B2: FreeMoCap gegen Qualisys (Zenodo 23041223) für den Referenzvergleich vorbereiten.

Datensatz: 6 Personen × (2 Laufband-Gehversuche + 2 Gleichgewichtsversuche) =
24 Versuche; je Versuch vier Systeme als Parquet (`aligned_3d_data/
freemocap_data_by_frame.parquet`): MediaPipe, RTMPose, ViTPose (markerlos)
und Qualisys (Marker, Gelenkzentren). Geprüft, nicht angenommen:

  - Es sind TRIANGULIERTE 3D-PUNKTE aus mehreren Kameras (Spalte
    `trajectory` = «3d_xyz», mm, ein gemeinsames Laborsystem), KEINE 2D-
    Bildpunkte einer Kamera. Die markerlosen Daten sind von den Autoren je
    Versuch räumlich (RANSAC, starr + Maßstab) und zeitlich
    (Kreuzkorrelation) auf Qualisys ausgerichtet; Qualisys ist auf die
    Kamerabilder (30 Hz) gemittelt und laut Repository mit 6 Hz tiefpass-
    gefiltert. Bildrate 30 Hz laut Versuchskonfiguration des Repositorys.
  - Keine Videos, keine 2D-Ausgaben, keine Kraftmessplatten, keine
    Schrittmarken.

Je Versuch entsteht:

  <ziel>/<person>_<versuch>.json            Metadaten, Bedingungsfenster,
                                            Achsen, Referenzereignisse (Gehen)
  <ziel>/<person>_<versuch>.<system>.f32    33 Punkte (MediaPipe-Schema), m

Punktzuordnung: nur Punkte, die ALLE vier Systeme haben (Ohren, Schultern,
Ellbogen, Handgelenke, Hüften, Knie, Sprunggelenke, Fersen, Fußspitzen).
Index 0 («Nase») ist bei allen Systemen die Ohrmitte, weil Qualisys keine
Nase hat (gleiche Definition für alle). Übrige Indizes: Füller, unsichtbar.

REFERENZEREIGNISSE (nur Laufband): aus Qualisys mit einem von KYDON
unabhängigen Verfahren — Fersenaufsatz = Unterschreiten der Fersenhöhe
P5 + 20 % (P5…P95) von oben, Abdruck = Überschreiten der Fußspitzenhöhe
P5 + 20 % von unten, linear zwischen den Bildern; Höhe entlang der
Körperlängsachse. Herkunft «auto_einzelmodell», nicht menschlich geprüft.
KYDON sucht Aufsätze anders (Ferse am weitesten vorn relativ zum Becken,
Zeni 2008, im Bild).

Aufruf (nur lesend, Ausgabe außerhalb des Repositorys):
  python -I p_vorbereiten.py <extracted-Ordner> <config-Ordner> <ziel> sub-002 …
"""
import json
import os
import re
import sys

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq

FS = 30.0
SYSTEME = ['qualisys', 'mediapipe', 'rtmpose', 'vitpose']
NAMEN = {
    7: 'left_ear', 8: 'right_ear', 11: 'left_shoulder', 12: 'right_shoulder', 13: 'left_elbow', 14: 'right_elbow',
    15: 'left_wrist', 16: 'right_wrist', 23: 'left_hip', 24: 'right_hip', 25: 'left_knee', 26: 'right_knee',
    27: 'left_ankle', 28: 'right_ankle', 29: 'left_heel', 30: 'right_heel', 31: 'left_foot_index', 32: 'right_foot_index',
}
ECHT = [0] + sorted(NAMEN)
FUELLER = {**{i: 0 for i in (1, 2, 3, 4, 5, 6, 9, 10)}, 17: 15, 19: 15, 21: 15, 18: 16, 20: 16, 22: 16}
SCHWELLE = 0.2


def lies(datei):
    t = pq.read_table(datei, columns=['frame', 'keypoint', 'x', 'y', 'z', 'trajectory'])
    t = t.filter(pc.equal(t['trajectory'], '3d_xyz'))
    fr = t['frame'].to_numpy()
    n = int(fr.max()) + 1
    kp = t['keypoint'].to_pylist()
    xyz = np.stack([t['x'].to_numpy(zero_copy_only=False), t['y'].to_numpy(zero_copy_only=False), t['z'].to_numpy(zero_copy_only=False)], 1) / 1000.0
    p = np.full((n, 33, 3), np.nan)
    pos = {v: k for k, v in NAMEN.items()}
    for i, name in enumerate(kp):
        j = pos.get(name)
        if j is not None:
            p[fr[i], j] = xyz[i]
    p[:, 0] = (p[:, 7] + p[:, 8]) / 2
    for i, j in FUELLER.items():
        p[:, i] = p[:, j]
    return p


def bedingungen(config):
    """Bedingungsfenster (Bildnummern) aus der Versuchskonfiguration des Validierungs-Repositorys (nur gelesen)."""
    text = open(config).read()
    out = {}
    for m in re.finditer(r'\n\s+(\w+):\s*\n\s+frames:\s*\[(\d+),\s*(\d+)\]', text):
        out[m.group(1)] = [int(m.group(2)), int(m.group(3))]
    fs = re.findall(r'sampling_rate:\s*([\d.]+)', text)
    return out, float(fs[0]) if fs else None


def achsen(q):
    """Oben = mittlere Richtung Sprunggelenkmitte → Schultermitte; links aus den Hüften (senkrecht zu oben); vorn = links × oben."""
    ok = np.isfinite(q[:, [11, 12, 23, 24, 27, 28]]).all(axis=(1, 2))
    v = q[ok]
    oben = np.nanmedian((v[:, 11] + v[:, 12]) / 2 - (v[:, 27] + v[:, 28]) / 2, axis=0)
    oben /= np.linalg.norm(oben)
    links = np.nanmedian(v[:, 23] - v[:, 24], axis=0)
    links -= links.dot(oben) * oben
    links /= np.linalg.norm(links)
    vorn = np.cross(links, oben)
    mitte = np.nanmedian((v[:, 23] + v[:, 24]) / 2, axis=0)
    return {'vorn': vorn.tolist(), 'links': links.tolist(), 'oben': oben.tolist(), 'beckenMitte': mitte.tolist()}


def kreuzungen(h, schwelle, richtung):
    """Zeitpunkte (Bild, gebrochen), an denen h die Schwelle nach unten (−1) bzw. oben (+1) kreuzt."""
    out = []
    for k in range(len(h) - 1):
        a, b = h[k], h[k + 1]
        if not (np.isfinite(a) and np.isfinite(b)):
            continue
        if richtung < 0 and a > schwelle >= b or richtung > 0 and a < schwelle <= b:
            out.append(k + (a - schwelle) / (a - b))
    return out


def ereignisse(q, oben, fenster):
    a, z = fenster
    res = {}
    for seite, (ferse, spitze) in (('L', (29, 31)), ('R', (30, 32))):
        hf = q[:, ferse] @ np.array(oben)
        hs = q[:, spitze] @ np.array(oben)
        w = slice(a, z)
        lf, uf = np.nanpercentile(hf[w], [5, 95])
        ls, us = np.nanpercentile(hs[w], [5, 95])
        auf = [t for t in kreuzungen(hf, lf + SCHWELLE * (uf - lf), -1) if a <= t < z]
        ab = [t for t in kreuzungen(hs, ls + SCHWELLE * (us - ls), +1) if a <= t < z]
        res[seite] = {'aufsatz': [round(t / FS, 4) for t in auf], 'abdruck': [round(t / FS, 4) for t in ab]}
    return res


def main():
    quelle, configs, ziel, *personen = sys.argv[1:]
    os.makedirs(ziel, exist_ok=True)
    for person in personen:
        basis = os.path.join(quelle, f'freemocap_validation_dataset_v1.0_{person}', person)
        for versuch in sorted(os.listdir(basis)):
            daten = {s: lies(os.path.join(basis, versuch, s, 'aligned_3d_data', 'freemocap_data_by_frame.parquet')) for s in SYSTEME}
            n = min(len(d) for d in daten.values())
            bed, fs = bedingungen(os.path.join(configs, person, f'{versuch}.yaml'))
            if fs != FS:
                raise ValueError(f'{person} {versuch}: Bildrate {fs} statt {FS}')
            q = daten['qualisys'][:n]
            ax = achsen(q)
            meta = {
                'person': person, 'versuch': versuch, 'aufgabe': 'laufband' if 'treadmill' in versuch else 'gleichgewicht',
                'bilder': n, 'fs': FS, 'bilderJeSystem': {s: len(d) for s, d in daten.items()}, 'bedingungen': bed, 'achsen': ax,
                'luecken': {s: float(np.mean(~np.isfinite(d[:n][:, ECHT]).any(axis=2))) for s, d in daten.items()},
                'echt': ECHT,
                'referenz': {'herkunft': 'auto_einzelmodell', 'referenzTauglich': False, 'menschlichGeprueft': False, 'verfahren': f'Höhenschwelle P5 + {SCHWELLE:.0%} (P5–P95) entlang der Körperlängsachse: Ferse von oben = Aufsatz, Fußspitze nach oben = Abdruck; linear zwischen Bildern', 'ereignisse': {}},
            }
            if meta['aufgabe'] == 'laufband':
                for name, f in bed.items():
                    meta['referenz']['ereignisse'][name] = ereignisse(q, ax['oben'], f)
            stamm = f'{person}_{versuch}'
            with open(os.path.join(ziel, stamm + '.json'), 'w') as fh:
                json.dump(meta, fh)
            for s, d in daten.items():
                d[:n].astype(np.float32).tofile(os.path.join(ziel, f'{stamm}.{s}.f32'))
            zahl = {k: sum(len(v[x]['aufsatz']) for x in v) for k, v in meta['referenz']['ereignisse'].items()}
            print(f'{stamm}: {n} Bilder, Lücken {json.dumps({k: round(v, 3) for k, v in meta["luecken"].items()})}, Aufsätze {zahl}')


if __name__ == '__main__':
    main()
