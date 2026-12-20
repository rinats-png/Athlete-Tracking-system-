"""R13-B: Niedersprünge (Drop Vertical Jump, Zenodo 25172972) für den Referenzvergleich vorbereiten.

Liest je Versuch die Vicon-ASCII-Datei (Abschnitt «Devices»: Kraftmessplatten 1000 Hz,
Abschnitt «Trajectories»: Marker 100 Hz, beide aus derselben Aufnahme, Bildnummer +
Unterbild gemeinsam). Schreibt je Versuch:

  <ziel>/<person>_<bedingung>_<nr>.f32   33 Punkte (MediaPipe-Schema, m, z nach oben), 100 Hz
  <ziel>/<person>_<bedingung>_<nr>.json  Achsen, Referenzereignisse der Kraftmessplatte

Referenz (Kraftmessplatte, kombinierte senkrechte Kraft beider Platten): Kontakt, wenn
|Fz| über 20 N liegt (Schwelle der Auswertung, gesetzt; übliche Größenordnung 10–20 N).
Erste Landung vom Kasten, Absprung, zweite Landung -> Bodenkontaktzeit und Flugzeit.

Punktzuordnung (Annäherung, keine Posenerkennung): Hüfte = Hüftgelenkzentrum nach
Harrington et al. 2007 aus LASI/RASI/LPSI/RPSI; Knie = LKNE/RKNE (lateral);
Knöchel = LANK/RANK; Ferse = LHEE/RHEE; Fußspitze = LTOE/RTOE; Schultern =
shoulder1/shoulder2 (Seite nach Lage zum Becken); Kopf = Head1. Arme fehlen im
Markersatz: Ellbogen und Hand werden aus der Schulter nach unten gesetzt (nur damit
die Punktliste vollständig ist; die Sprunglogik nutzt sie nicht).

Aufruf: python -I o_vorbereiten.py <Kinematic-Data-Ordner> <ziel> Subject1 Subject2 …
Die Teilnehmerliste (Gesundheitsdaten) wird nicht gelesen.
"""
import json
import os
import sys

import numpy as np

KONTAKT_N = 20.0
MIN_ABSCHNITT_S = 0.02  # kürzere Kontakt- oder Flugabschnitte gelten als Störung (Spitzen im Kraftsignal)


def lies_ascii(pfad):
    with open(pfad, encoding='utf-8-sig') as fh:
        zeilen = fh.read().splitlines()
    i_traj = zeilen.index('Trajectories')
    # Devices: Zeile 0 «Devices», 1 Rate, 2 Gerätenamen, 3 Spalten, 4 Einheiten, dann Daten bis Leerzeile
    dev = []
    for z in zeilen[5:i_traj]:
        if not z.strip():
            break
        dev.append(z.split(','))
    rate = float(zeilen[1].split(',')[0])
    dev = [r for r in dev if r[0].strip() and r[1].strip()]
    unter = round(rate / 100.0)
    fz = np.array([float(r[38]) if len(r) > 38 and r[38] != '' else np.nan for r in dev])
    t_dev = np.array([(int(r[0]) - 1) / 100.0 + int(r[1]) / (100.0 * unter) for r in dev])
    namen_zeile = zeilen[i_traj + 2].split(',')
    namen = {}
    for k, n in enumerate(namen_zeile):
        if n:
            namen[n.split(':')[-1]] = k
    traj = []
    for z in zeilen[i_traj + 5:]:
        if not z.strip():
            break
        r = z.split(',')
        if r[0].strip():
            traj.append(r)
    t_traj = np.array([(int(r[0]) - 1) / 100.0 for r in traj])

    def marker(name):
        k = namen[name]
        out = np.full((len(traj), 3), np.nan)
        for j, r in enumerate(traj):
            try:
                out[j] = [float(r[k]), float(r[k + 1]), float(r[k + 2])]
            except (ValueError, IndexError):
                pass
        return out / 1000.0

    return t_dev, fz, t_traj, marker, namen


def luecken_fuellen(x, max_luecke=10):
    """Lineare Interpolation kurzer Lücken (≤ 0,1 s); längere bleiben NaN."""
    x = x.copy()
    n = len(x)
    for a in range(3):
        v = x[:, a]
        ok = ~np.isnan(v)
        if ok.sum() < 2:
            continue
        i = 0
        while i < n:
            if not ok[i]:
                j = i
                while j < n and not ok[j]:
                    j += 1
                if i > 0 and j < n and j - i <= max_luecke:
                    v[i:j] = np.interp(np.arange(i, j), [i - 1, j], [v[i - 1], v[j]])
                i = j
            else:
                i += 1
    return x


def hueftzentren(la, ra, lp, rp):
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
    return basis - seit, basis + seit


def ereignisse(t, fz):
    kontakt = np.abs(np.nan_to_num(fz)) > KONTAKT_N
    # Entprellen: Abschnitte kürzer als MIN_ABSCHNITT_S dem Nachbarzustand zuschlagen
    dt = np.median(np.diff(t))
    mindest = max(1, int(round(MIN_ABSCHNITT_S / dt)))
    i = 0
    while i < len(kontakt):
        j = i
        while j < len(kontakt) and kontakt[j] == kontakt[i]:
            j += 1
        if j - i < mindest and i > 0:
            kontakt[i:j] = kontakt[i - 1]
        i = j
    wechsel = np.flatnonzero(np.diff(kontakt.astype(int)))
    an = [t[i + 1] for i in wechsel if kontakt[i + 1]]
    ab = [t[i + 1] for i in wechsel if not kontakt[i + 1]]
    if np.nanmax(np.abs(np.nan_to_num(fz))) < 300:
        return None, 'Kraftmessplatte ohne Körpergewicht (Kombikanal < 300 N)'
    if kontakt[0]:
        return None, 'Platte zu Beginn belastet'
    if len(an) < 2 or not ab:
        return None, 'keine zwei Landungen'
    l1 = an[0]
    to = next((x for x in ab if x > l1), None)
    l2 = next((x for x in an if to is not None and x > to), None)
    if to is None or l2 is None:
        return None, 'Absprung oder zweite Landung fehlt'
    return {'landung1': l1, 'absprung': to, 'landung2': l2, 'kontaktS': to - l1, 'flugS': l2 - to}, None


def versuch(pfad):
    t_dev, fz, t, marker, namen = lies_ascii(pfad)
    pflicht = ['LASI', 'RASI', 'LPSI', 'RPSI', 'LKNE', 'RKNE', 'LANK', 'RANK', 'LHEE', 'RHEE', 'LTOE', 'RTOE', 'shoulder1', 'shoulder2', 'Head1']
    # Fußspitze fehlt im Markersatz mancher Versuche: Ersatz durch den 1. bzw. 2. Mittelfußkopf
    for seite in 'LR':
        if f'{seite}TOE' not in namen:
            ersatz = next((e for e in (f'{seite}FMH', f'{seite}SMH') if e in namen), None)
            if ersatz:
                namen[f'{seite}TOE'] = namen[ersatz]
    fehlt = [m for m in pflicht if m not in namen]
    if fehlt:
        return None, f'Marker fehlen: {fehlt}'
    m = {k: luecken_fuellen(marker(k)) for k in pflicht}
    lh, rh = hueftzentren(m['LASI'], m['RASI'], m['LPSI'], m['RPSI'])
    becken = (m['LASI'] + m['RASI'] + m['LPSI'] + m['RPSI']) / 4
    quer = np.nanmean(m['LASI'] - m['RASI'], axis=0)
    s1_links = np.nanmean((m['shoulder1'] - m['shoulder2']) @ quer) > 0
    ls, rs = (m['shoulder1'], m['shoulder2']) if s1_links else (m['shoulder2'], m['shoulder1'])
    n = len(t)
    p = np.full((n, 33, 3), np.nan)
    p[:, 11], p[:, 12] = ls, rs
    unten = np.array([0, 0, 0.28])
    p[:, 13], p[:, 14] = ls - unten, rs - unten
    for i, (q, s) in {15: (ls, 1), 16: (rs, 1), 17: (ls, 1), 18: (rs, 1), 19: (ls, 1), 20: (rs, 1), 21: (ls, 1), 22: (rs, 1)}.items():
        p[:, i] = q - 2 * unten
    p[:, 23], p[:, 24] = lh, rh
    p[:, 25], p[:, 26] = m['LKNE'], m['RKNE']
    p[:, 27], p[:, 28] = m['LANK'], m['RANK']
    p[:, 29], p[:, 30] = m['LHEE'], m['RHEE']
    p[:, 31], p[:, 32] = m['LTOE'], m['RTOE']
    for i in range(0, 11):
        p[:, i] = m['Head1']
    ok = ~np.isnan(p).any(axis=(1, 2))
    ev, grund = ereignisse(t_dev, fz)
    if ev is None:
        return None, grund
    # Achsen: vorn = waagerechte Verschiebung des Beckens vom Anfang zum Ende (Sprung vom Kasten nach vorn)
    gut = np.flatnonzero(ok)
    if len(gut) < 0.5 * n:
        return None, f'zu viele Bilder ohne Marker ({n - len(gut)} von {n})'
    vorn = becken[gut[-1]] - becken[gut[0]]
    vorn[2] = 0
    if np.linalg.norm(vorn) < 0.1:
        return None, 'keine Vorwärtsbewegung vom Kasten'
    vorn /= np.linalg.norm(vorn)
    oben = np.array([0.0, 0.0, 1.0])
    links = np.cross(oben, vorn)
    mitte = (becken[gut[0]] + becken[gut[-1]]) / 2
    return (t, p, ok), {'achsen': {'vorn': vorn.tolist(), 'links': links.tolist(), 'oben': oben.tolist(), 'beckenMitte': mitte.tolist()}, 'referenz': ev, 'fs': 100.0, 'bilder': int(n), 't0': float(t[0]), 'bilderOhneMarker': int(n - ok.sum())}


def main():
    quelle, ziel, *personen = sys.argv[1:]
    os.makedirs(ziel, exist_ok=True)
    protokoll = []
    for person in personen:
        basis = os.path.join(quelle, person, 'ASCII')
        for bed in sorted(os.listdir(basis)):
            if not os.path.isdir(os.path.join(basis, bed)):
                continue
            for datei in sorted(os.listdir(os.path.join(basis, bed))):
                if not datei.endswith('.csv'):
                    continue
                nr = datei[:-4]
                kennung = f'{person}_{bed}_{nr}'
                try:
                    daten, meta = versuch(os.path.join(basis, bed, datei))
                except (ValueError, IndexError) as e:
                    daten, meta = None, f'nicht lesbar: {type(e).__name__}: {str(e)[:80]}'
                if daten is None:
                    protokoll.append({'versuch': kennung, 'ausgeschlossen': meta})
                    continue
                t, p, ok = daten
                p = np.where(np.isnan(p), 0.0, p)
                p.astype('<f4').tofile(os.path.join(ziel, f'{kennung}.f32'))
                np.asarray(ok, dtype='u1').tofile(os.path.join(ziel, f'{kennung}.ok'))
                meta.update({'person': person, 'bedingung': bed, 'nr': nr})
                with open(os.path.join(ziel, f'{kennung}.json'), 'w') as fh:
                    json.dump(meta, fh)
                protokoll.append({'versuch': kennung, 'kontaktS': round(meta['referenz']['kontaktS'], 3), 'flugS': round(meta['referenz']['flugS'], 3)})
    with open(os.path.join(ziel, f'protokoll-{personen[0]}-{personen[-1]}.json'), 'w') as fh:
        json.dump(protokoll, fh, indent=1)
    aus = [x for x in protokoll if 'ausgeschlossen' in x]
    print(len(protokoll), 'Versuche,', len(aus), 'ausgeschlossen')
    for x in aus[:20]:
        print(' ', x)


if __name__ == '__main__':
    main()
