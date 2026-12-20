"""R13.20-V: UI-PRMD (Datensatz F, Vicon) für den Mehrfach-Prüfsatz vorbereiten.

UI-PRMD (Vakanski et al. 2018, PDDL 1.0) enthält je Person und Bewegung eine
durchgehende Folge von 10 Wiederholungen («Movements», Vicon 100 Hz, 39 Marker
nach Plug-in Gait, mm, z nach oben) und dieselben Wiederholungen einzeln
ausgeschnitten («Segmented Movements»; Segmentierung durch die Autoren).

Die Grenzen der Wiederholungen stehen nicht als Zeitpunkte im Datensatz. Sie
werden hier ZURÜCKGEFUNDEN: Jede ausgeschnittene Episode wird Zeile für Zeile
in der durchgehenden Folge gesucht (exakte Übereinstimmung aller 117 Werte).
Beginn und Ende einer Wiederholung sind damit die Grenzen der Autoren, nicht
von KYDON. Der Umkehrpunkt (tiefste Beckenhöhe in der Episode) wird aus den
Markern bestimmt und ist als solcher gekennzeichnet. Folgen, in denen nicht
alle Episoden gefunden werden, werden verworfen (Grund im Protokoll).

Ausgabe je Folge (außerhalb des Repositorys):
  <ziel>/<Fnn>_<mNN><k|i>.f32   33 Punkte im MediaPipe-Schema (x, y, z in m, Laborsystem), 100 Hz
  <ziel>/<Fnn>_<mNN><k|i>.json  Metadaten, Körperachsen, Wiederholungsgrenzen

Punktzuordnung (Plug-in Gait, Reihenfolge der 39 Marker an Starrkörper-
abständen geprüft, siehe docs/r13/r13-20-mehrfach.md):
  Schulter LSHO/RSHO, Ellbogen LELB/RELB, Handgelenk Mitte WRA/WRB, Hand FIN,
  Hüfte = Hüftgelenkzentrum nach Harrington 2007 aus ASI/PSI (kein
  Trochantermarker vorhanden), Knie KNE, Sprunggelenk ANK, Ferse HEE, Fuß TOE,
  Kopfpunkte aus den vier Kopfmarkern konstruiert.

Aufruf (nur lesend; nur die übergebenen Personen):
  python -I f_vorbereiten.py <F-ui-prmd/extracted> <ziel> F01 F03 …
"""
import json
import os
import sys

import numpy as np

FS = 100.0
# Plug-in-Gait-Reihenfolge der 39 Marker in UI-PRMD (Vicon)
M = {n: i for i, n in enumerate(
    'LFHD RFHD LBHD RBHD C7 T10 CLAV STRN RBAK LSHO LUPA LELB LFRM LWRA LWRB LFIN RSHO RUPA RELB RFRM RWRA RWRB RFIN '
    'LASI RASI LPSI RPSI LTHI LKNE LTIB LANK LHEE LTOE RTHI RKNE RTIB RANK RHEE RTOE'.split())}

BEWEGUNGEN = {
    'm01': 'deep_squat', 'm02': 'hurdle_step', 'm03': 'inline_lunge', 'm04': 'side_lunge', 'm05': 'sit_to_stand',
    'm06': 'standing_leg_raise', 'm07': 'shoulder_abduction', 'm08': 'shoulder_extension',
    'm09': 'shoulder_rotation', 'm10': 'shoulder_scaption',
}


def lade(pfad, trenner=None):
    a = np.loadtxt(pfad, delimiter=trenner)
    if a.ndim != 2 or a.shape[1] != 117:
        raise ValueError(f'{os.path.basename(pfad)}: {a.shape} statt n × 117')
    return a.reshape(len(a), 39, 3) / 1000.0


def hueftzentren(p):
    """Harrington et al. 2007 aus ASI und PSI. Ergebnis (n, 2, 3): [links, rechts]."""
    ra, la, rp, lp = p[:, M['RASI']], p[:, M['LASI']], p[:, M['RPSI']], p[:, M['LPSI']]
    o = (ra + la) / 2
    z = ra - la
    pw = np.linalg.norm(z, axis=1, keepdims=True)
    z = z / pw
    tmp = o - (rp + lp) / 2
    pd_ = np.linalg.norm(tmp, axis=1, keepdims=True)
    x = tmp - (tmp * z).sum(axis=1, keepdims=True) * z
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    y = np.cross(z, x)
    basis = o + x * (-0.24 * pd_ - 0.0099) + y * (-0.30 * pw - 0.0109)
    seit = z * (0.33 * pw + 0.0073)
    return np.stack([basis - seit, basis + seit], axis=1)


def achsen(p):
    n = min(20, len(p))
    asis = (p[:n, M['LASI']] + p[:n, M['RASI']]) / 2
    psis = (p[:n, M['LPSI']] + p[:n, M['RPSI']]) / 2
    vorn = (asis - psis).mean(axis=0)
    vorn[2] = 0
    vorn /= np.linalg.norm(vorn)
    oben = np.array([0.0, 0.0, 1.0])
    links = np.cross(oben, vorn)
    links /= np.linalg.norm(links)
    mitte = ((asis + psis) / 2).mean(axis=0)
    # Prüfung der Seitenzuordnung: linke Marker müssen links liegen
    if float(((p[:n, M['LASI']] - p[:n, M['RASI']]).mean(axis=0) @ links)) <= 0:
        raise ValueError('Seitenzuordnung widersprüchlich (LASI nicht links)')
    return vorn, links, oben, mitte


def punkte33(p, vorn, oben):
    n = len(p)
    q = np.full((n, 33, 3), np.nan)
    hjc = hueftzentren(p)
    paar = {11: 'LSHO', 12: 'RSHO', 13: 'LELB', 14: 'RELB', 25: 'LKNE', 26: 'RKNE', 27: 'LANK', 28: 'RANK',
            29: 'LHEE', 30: 'RHEE', 31: 'LTOE', 32: 'RTOE', 17: 'LFIN', 18: 'RFIN', 19: 'LFIN', 20: 'RFIN', 21: 'LFIN', 22: 'RFIN'}
    for i, name in paar.items():
        q[:, i] = p[:, M[name]]
    q[:, 15] = (p[:, M['LWRA']] + p[:, M['LWRB']]) / 2
    q[:, 16] = (p[:, M['RWRA']] + p[:, M['RWRB']]) / 2
    q[:, 23] = hjc[:, 0]
    q[:, 24] = hjc[:, 1]
    # Kopf: Ohren = Mitte aus Vorder- und Hinterkopfmarker je Seite, etwas tiefer; Nase vor der Stirnmitte.
    ohr_l = (p[:, M['LFHD']] + p[:, M['LBHD']]) / 2 - 0.03 * oben
    ohr_r = (p[:, M['RFHD']] + p[:, M['RBHD']]) / 2 - 0.03 * oben
    stirn = (p[:, M['LFHD']] + p[:, M['RFHD']]) / 2
    nase = stirn - 0.05 * oben + 0.03 * vorn
    q[:, 0] = nase
    q[:, 7] = ohr_l
    q[:, 8] = ohr_r
    quer = ohr_l - ohr_r
    quer /= np.linalg.norm(quer, axis=1, keepdims=True)
    for i, (seite, hoch) in {1: (1, 0.03), 2: (1, 0.035), 3: (1, 0.03), 4: (-1, 0.03), 5: (-1, 0.035), 6: (-1, 0.03)}.items():
        q[:, i] = nase - 0.03 * vorn + seite * 0.03 * quer + hoch * oben
    q[:, 9] = nase - 0.05 * oben + 0.025 * quer
    q[:, 10] = nase - 0.05 * oben - 0.025 * quer
    return q


def finde(folge, episode):
    """Startindex der Episode in der Folge (exakte Übereinstimmung) oder None."""
    erste = episode[0].reshape(-1)
    flach = folge.reshape(len(folge), -1)
    kand = np.where(np.abs(flach - erste).max(axis=1) < 1e-6)[0]
    for k in kand:
        if k + len(episode) <= len(folge) and np.abs(flach[k:k + len(episode)] - episode.reshape(len(episode), -1)).max() < 1e-6:
            return int(k)
    return None


def folge(wurzel, ziel, person, mid, art, protokoll):
    s = 's' + person[1:]
    teil, seg, suffix = (('Movements', 'Segmented Movements', '') if art == 'k' else ('Incorrect Movements', 'Incorrect Segmented Movements', '_inc'))
    pfad = os.path.join(wurzel, teil, teil, 'Vicon', 'Positions', f'{mid}_{s}_positions{suffix}.txt')
    if not os.path.exists(pfad):
        protokoll.append({'folge': f'{person}_{mid}{art}', 'grund': 'Datei fehlt'})
        return
    p = lade(pfad)
    if np.isnan(p).any():
        protokoll.append({'folge': f'{person}_{mid}{art}', 'grund': 'fehlende Markerwerte'})
        return
    wdh = []
    becken = p[:, [M['LASI'], M['RASI'], M['LPSI'], M['RPSI']], 2].mean(axis=1)
    for e in range(1, 31):
        ep = os.path.join(wurzel, seg, seg, 'Vicon', 'Positions', f'{mid}_{s}_e{e:02d}_positions{suffix}.txt')
        if not os.path.exists(ep):
            break
        q = lade(ep, ',')
        k = finde(p, q)
        if k is None:
            protokoll.append({'folge': f'{person}_{mid}{art}', 'grund': f'Episode e{e:02d} nicht in der Folge gefunden'})
            return
        j = k + int(np.argmin(becken[k:k + len(q)]))
        wdh.append({'nr': e, 'beginn': k / FS, 'ende': (k + len(q) - 1) / FS, 'tief': j / FS, 'tiefHerkunft': 'Becken-Tiefpunkt aus Markern'})
    if not wdh:
        protokoll.append({'folge': f'{person}_{mid}{art}', 'grund': 'keine Episoden'})
        return
    for a, b in zip(wdh, wdh[1:]):
        if b['beginn'] < a['ende'] - 1e-9:
            protokoll.append({'folge': f'{person}_{mid}{art}', 'grund': 'Episoden überlappen'})
            return
    try:
        vorn, links, oben, mitte = achsen(p)
    except ValueError as ex:
        protokoll.append({'folge': f'{person}_{mid}{art}', 'grund': str(ex)})
        return
    q33 = punkte33(p, vorn, oben)
    name = f'{person}_{mid}{art}'
    q33.astype(np.float32).tofile(os.path.join(ziel, f'{name}.f32'))
    meta = {
        'person': person, 'versuch': f'{mid}{art}', 'bewegung': BEWEGUNGEN[mid], 'ausfuehrung': 'korrekt' if art == 'k' else 'inkorrekt',
        'fs': FS, 'bilder': int(len(p)), 't0': 0.0, 't1': (len(p) - 1) / FS,
        'achsen': {'vorn': vorn.tolist(), 'links': links.tolist(), 'oben': oben.tolist(), 'beckenMitte': mitte.tolist()},
        'wiederholungen': wdh,
        'segmentierung': 'Episoden der Autoren in der durchgehenden Folge wiedergefunden (exakt)',
    }
    with open(os.path.join(ziel, f'{name}.json'), 'w') as f:
        json.dump(meta, f)


def main():
    wurzel, ziel, *personen = sys.argv[1:]
    if not personen:
        sys.exit('Personen angeben (z. B. F01 F03)')
    os.makedirs(ziel, exist_ok=True)
    protokoll = []
    for person in personen:
        for mid in BEWEGUNGEN:
            folge(wurzel, ziel, person, mid, 'k', protokoll)
        for mid in ('m01', 'm03'):
            folge(wurzel, ziel, person, mid, 'i', protokoll)
    with open(os.path.join(ziel, f'_protokoll-{"-".join(personen)}.json'), 'w') as f:
        json.dump(protokoll, f, indent=1)
    print(f'{len(personen)} Personen, {len(protokoll)} Folgen verworfen')
    for x in protokoll:
        print(x)


if __name__ == '__main__':
    main()
