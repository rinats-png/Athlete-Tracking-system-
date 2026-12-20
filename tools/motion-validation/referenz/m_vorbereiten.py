"""R13-B: Ermüdungs-Kniebeugen (Zenodo 23979972) für den Referenzvergleich vorbereiten.

Liest je Satz die Markerbahnen (37 Marker, 100 Hz, Laborsystem, z nach oben),
die Kraftmessplatten (2 Platten, 100 Hz, ungefiltert) und die Wiederholungs-
marken der Autoren (Beginn, tiefster Punkt, Ende). Schreibt je Satz:

  <ziel>/<person>_<versuch>.f32   33 Punkte im MediaPipe-Schema (x, y, z in m,
                                  Laborsystem), 100 Hz, float32, Bild für Bild
  <ziel>/<person>_<versuch>.json  Metadaten, Körperachsen, Wiederholungsmarken
                                  und unabhängige Referenzwerte je Wiederholung
                                  (Becken aus Markern, Körperschwerpunkt aus
                                  der Kraftmessplatte)

Keine Bilder, keine Videos: der Datensatz enthält keine. Die 33 Punkte sind
eine ANNÄHERUNG an das Punktschema der Posenerkennung aus anatomischen
Markern (Zuordnung in PUNKTE unten, Begründung in docs/r13/ermuedung-kniebeuge.md);
sie sind keine Ausgabe einer Posenerkennung.

Aufruf (nur lesend auf den Datensatz, Ausgabe außerhalb des Repositorys):
  python -I m_vorbereiten.py <datensatz-ordner> <ziel-ordner> S01 S02 …
Nur die übergebenen Personen werden gelesen (Testpersonen erst nach Festlegung
des Verfahrens).
"""
import json
import os
import sys

import numpy as np
import pandas as pd
from scipy.signal import butter, filtfilt

G = 9.81
FS = 100.0
FILTER_HZ = 20.0  # Tiefpass der Kraftmessplatte (Butterworth 4. Ordnung, phasenfrei)

# MediaPipe-Index -> Marker (Seite: Left/Right). Kopfpunkte werden konstruiert.
PUNKTE = {
    11: 'Left_acromioclavicular_joint', 12: 'Right_acromioclavicular_joint',
    13: 'Left_olecranon', 14: 'Right_olecranon',
    15: 'Left_ulna_head', 16: 'Right_ulna_head',
    17: 'Left_5th_metacarpal_head', 18: 'Right_5th_metacarpal_head',
    19: 'Left_2nd_metacarpal_head', 20: 'Right_2nd_metacarpal_head',
    21: 'Left_2nd_metacarpal_head', 22: 'Right_2nd_metacarpal_head',
    23: 'Left_greater_trochanter', 24: 'Right_greater_trochanter',
    25: 'Left_lateral_epicondyle', 26: 'Right_lateral_epicondyle',
    27: 'Left_lateral_malleolus', 28: 'Right_lateral_malleolus',
    29: 'Left_calcaneal_tuberosity', 30: 'Right_calcaneal_tuberosity',
    31: 'Left_toe_distal_phalanx', 32: 'Right_toe_distal_phalanx',
}


def marker(df, name):
    return df[[f'{name}_x', f'{name}_y', f'{name}_z']].to_numpy(dtype=np.float64)


def achsen(df):
    """Körperachsen aus dem Becken in den ersten 0,2 s: vorn (waagerecht), links, oben."""
    n = min(20, len(df))
    asis = (marker(df, 'Right_ASIC')[:n] + marker(df, 'Left_ASIC')[:n]) / 2
    sak = (marker(df, 'Right_sacral_crest')[:n] + marker(df, 'Left_sacral_crest')[:n]) / 2
    vorn = (asis - sak).mean(axis=0)
    vorn[2] = 0
    vorn /= np.linalg.norm(vorn)
    oben = np.array([0.0, 0.0, 1.0])
    links = np.cross(oben, vorn)
    links /= np.linalg.norm(links)
    mitte = ((asis + sak) / 2).mean(axis=0)
    return vorn, links, oben, mitte


def punkte33(df, vorn, oben):
    """33 Punkte je Bild (MediaPipe-Schema) aus den Markern; Kopf konstruiert."""
    t = len(df)
    p = np.full((t, 33, 3), np.nan)
    for i, name in PUNKTE.items():
        p[:, i] = marker(df, name)
    ohr_l = marker(df, 'Left_temporal_bone')
    ohr_r = marker(df, 'Right_temporal_bone')
    kopf = (ohr_l + ohr_r) / 2
    # Nase: 0,10 m vor der Ohrmitte (Annahme, Kopf nach vorn wie das Becken; nur für Ansicht/Kopfmerkmale).
    nase = kopf + 0.10 * vorn
    p[:, 0] = nase
    p[:, 7] = ohr_l
    p[:, 8] = ohr_r
    for i, (seite, hoch) in {1: (1, 0.03), 2: (1, 0.035), 3: (1, 0.03), 4: (-1, 0.03), 5: (-1, 0.035), 6: (-1, 0.03)}.items():
        quer = ohr_l - ohr_r
        quer /= np.linalg.norm(quer, axis=1, keepdims=True)
        p[:, i] = nase - 0.03 * vorn + seite * 0.03 * quer + hoch * oben
    quer = ohr_l - ohr_r
    quer /= np.linalg.norm(quer, axis=1, keepdims=True)
    p[:, 9] = nase - 0.05 * oben + 0.025 * quer
    p[:, 10] = nase - 0.05 * oben - 0.025 * quer
    return p


def hueftzentren(df):
    """Hüftgelenkzentren nach Harrington et al. (J Biomech 2007; 40:595-602) aus ASIS und
    Kreuzbeinmarkern (als PSIS-Ersatz). Zur Prüfung, ob Befunde an der Wahl des Hüftpunkts
    (Trochanter major) hängen. Ergebnis (n, 2, 3): [links, rechts]."""
    ra, la = marker(df, 'Right_ASIC'), marker(df, 'Left_ASIC')
    rp, lp = marker(df, 'Right_sacral_crest'), marker(df, 'Left_sacral_crest')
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


def tiefpass(x, hz=FILTER_HZ):
    b, a = butter(4, hz / (FS / 2))
    return filtfilt(b, a, x)


def satz(ordner, person, versuch, reps, koerper):
    m = pd.read_csv(os.path.join(ordner, f'{versuch}_markers.csv.gz'))
    f = pd.read_csv(os.path.join(ordner, f'{versuch}_force_plates.csv.gz'))
    if len(m) != len(f) or not np.allclose(m.time.values, f.time.values):
        raise ValueError(f'{person} {versuch}: Zeitachsen von Markern und Platten verschieden')
    t = m.time.to_numpy()
    vorn, links, oben, mitte = achsen(m)
    p = punkte33(m, vorn, oben)
    if np.isnan(p).any():
        raise ValueError(f'{person} {versuch}: fehlende Markerwerte')

    # Becken: Mittel aus beiden ASIS und beiden Kreuzbeinmarkern (Höhe in m).
    becken = (marker(m, 'Right_ASIC') + marker(m, 'Left_ASIC') + marker(m, 'Right_sacral_crest') + marker(m, 'Left_sacral_crest')) / 4
    bz = tiefpass(becken[:, 2], 6.0)
    bv = np.gradient(bz, t)

    # Kraftmessplatte: senkrechte Summe, Systemmasse = Mittel/g über den Satz
    # (von Stand zu Stand ist die mittlere Beschleunigung null).
    fz = tiefpass((f.PLATE_1_Fz + f.PLATE_2_Fz).to_numpy())
    masse = float(fz.mean() / G)
    a = fz / masse - G

    def idx(x):
        return int(round((x - t[0]) * FS))

    wdh = []
    for _, r in reps.iterrows():
        i0, ib, i1 = idx(r.t_start), idx(r.t_bottom), idx(r.t_end)
        i1 = min(i1, len(t) - 1)
        seg = slice(i0, i1 + 1)
        # Geschwindigkeit des Körperschwerpunkts: integriert ab Beginn (v = 0 im Stand),
        # lineare Driftkorrektur, damit auch am Ende v = 0 gilt.
        v = np.concatenate([[0.0], np.cumsum((a[seg][1:] + a[seg][:-1]) / 2) / FS])
        v = v - np.linspace(0, v[-1], len(v))
        weg = np.concatenate([[0.0], np.cumsum((v[1:] + v[:-1]) / 2) / FS])
        # tiefster Punkt nach Platte: Nulldurchgang v von − nach +, am nächsten zur Marke der Autoren
        nd = [k for k in range(1, len(v)) if v[k - 1] < 0 <= v[k]]
        kb = min(nd, key=lambda k: abs(k - (ib - i0))) if nd else int(np.argmin(weg))
        con = v[kb:]
        ecc = v[:kb]
        jb = int(np.argmin(bz[seg]))
        bcon = bv[seg][jb:]
        wdh.append({
            'nr': int(r.rep),
            'beginn': float(r.t_start), 'tief': float(r.t_bottom), 'ende': float(r.t_end),
            'platte': {
                'tief': float(t[i0 + kb]),
                'mittlereKonzGeschw': float(con.mean()) if len(con) else None,
                'spitzeKonzGeschw': float(con.max()) if len(con) else None,
                'spitzeExzGeschw': float(-ecc.min()) if len(ecc) else None,
                'weg': float(-weg.min()),
                'exzS': float(kb / FS), 'konzS': float((len(v) - 1 - kb) / FS),
            },
            'becken': {
                'tief': float(t[i0 + jb]),
                'absenkung': float(bz[i0] - bz[i0 + jb]),
                'mittlereKonzGeschw': float(bcon.mean()) if len(bcon) else None,
                'spitzeKonzGeschw': float(bcon.max()) if len(bcon) else None,
            },
        })
    return t, p, {
        'person': person, 'versuch': versuch, 'fs': FS, 'bilder': int(len(t)), 't0': float(t[0]), 't1': float(t[-1]),
        'achsen': {'vorn': vorn.tolist(), 'links': links.tolist(), 'oben': oben.tolist(), 'beckenMitte': mitte.tolist()},
        'masse': {'ausPlatte': masse, 'koerperPlusHantel': koerper},
        'wiederholungen': wdh,
    }


def main():
    quelle, ziel, *personen = sys.argv[1:]
    if not personen:
        sys.exit('Personen angeben (z. B. S01 S02)')
    os.makedirs(ziel, exist_ok=True)
    teiln = pd.read_csv(os.path.join(quelle, 'participants.csv')).set_index('participant')
    for person in personen:
        ordner = os.path.join(quelle, 'participants', person)
        reps = pd.read_csv(os.path.join(ordner, 'squat_repetitions.csv'))
        koerper = float(teiln.loc[person, 'body_mass_kg'] + teiln.loc[person, 'dumbbell_kg'])
        for versuch, g in reps.groupby('trial'):
            t, p, meta = satz(ordner, person, versuch, g, koerper)
            meta['zeit'] = {'erstes': float(t[0]), 'schritt': 1 / FS}
            p.astype('<f4').tofile(os.path.join(ziel, f'{person}_{versuch}.f32'))
            m = pd.read_csv(os.path.join(ordner, f'{versuch}_markers.csv.gz'))
            hueftzentren(m).astype('<f4').tofile(os.path.join(ziel, f'{person}_{versuch}.hjc.f32'))
            with open(os.path.join(ziel, f'{person}_{versuch}.json'), 'w') as fh:
                json.dump(meta, fh)
            print(person, versuch, len(g), 'Wdh', f"Masse Platte {meta['masse']['ausPlatte']:.1f} kg / Körper+Hantel {koerper:.1f} kg")


if __name__ == '__main__':
    main()
