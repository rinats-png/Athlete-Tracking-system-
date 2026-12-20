"""Posen + optischer Fluss (R13.21, Paket H, P1) – nur Prüfstand, keine neue Erkennung.

Problem: In MyDeadlift hat jedes Video genau 1 Wiederholung; der Flusszähler von R13-X1 trifft dort 131/131 wie
eine konstante «1». Der Mehrfach-/Negativprüfsatz von R13.20-V enthält KEINE Videos (Markerprojektionen), also
weder Bilder für ein Posenmodell noch für den Fluss. Trennscharf auswertbar ist deshalb hier nur:

  1. die realen Videos (Stichprobe und Kontrollvideos, je 1 Wdh.) – zeigt nur Verluste, keine Gewinne bei 0/2;
  2. die KÜNSTLICH VERÄNDERTEN Kontrollen von R13-X1 (optflow/kontrollen.py, jedes 3. Video, n = 44), für die
     der Fluss schon gezählt hat: eingefroren (0), doppelt (2), Zeitlupe (1), rückwärts (1). Dieselben
     Veränderungen werden hier auf die GESPEICHERTEN Punktfolgen jedes Modells angewandt (nur im Speicher
     der Rechnung, nur Punkte), dann zählt der App-Zähler (zaehlen.mjs, Quelle «kontrolle-…»).

«eingefroren» bei Punkten: erstes Bild n-mal mit Gauß-Rauschen σ = 0,002 (≈ 1,7 px bei 848 px Höhe), weil
identische Punkte unrealistisch ruhig wären (Fluss-Kontrolle: σ = 2 Grauwerte). Getrennt ausgewiesen.

Kombinationsregeln (VOR der Auswertung festgelegt, in bericht.py):
  K1 «min»        Zahl = min(Posen, Fluss): Fluss bestätigt (unterdrückt Zählungen ohne Bildbewegung)
  K2 «ersatz»     Posen; nur wenn die Posen 0 zählen, weil Punkte fehlen (Grund «Pose: …» oder kein Kandidat),
                  gilt der Fluss. Regelablehnungen (z. B. hipDominant) bleiben bestehen – der Fluss kennt die
                  Übung nicht und darf eine Regelentscheidung nicht überstimmen.

  /home/user/kydon-daten/_venv-modelle/bin/python -I fluss.py [--datensatz mydeadlift]
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
import gemeinsam as g  # noqa: E402
import hybride as h  # noqa: E402

VERAENDERUNGEN = ['unveraendert', 'eingefroren', 'doppelt', 'zeitlupe', 'rueckwaerts']
ERWARTET = {'unveraendert': 1, 'eingefroren': 0, 'doppelt': 2, 'zeitlupe': 1, 'rueckwaerts': 1}
RAUSCHEN = 0.002


def quellen(ds):
    """Modell → (Ordner, MP-Skala). MediaPipe lite und RTMPose-m aus den Volläufen (R13-P, R13-X1)."""
    return {
        'mediapipe-lite': (g.ERGEBNISSE / ds, True),
        'rtmpose-m': (g.ERGEBNISSE / ds / 'altpose' / 'rtmpose-m-halpe26', False),
        'movenet-lightning': (g.AUS / 'punkte' / 'movenet-lightning', False),
        'movenet-thunder': (g.AUS / 'punkte' / 'movenet-thunder', False),
    }


def veraendere(M, art, keim=20261220):
    """Punktfolge verändern; Zeiten danach gleichmäßig mit dem mittleren Bildabstand."""
    raw = M['raw']
    n = len(raw)
    if art == 'unveraendert':
        r = raw.copy()
    elif art == 'eingefroren':
        rng = np.random.default_rng(keim)
        r = np.repeat(raw[:1], n, axis=0).copy()
        r[:, :, :2] += rng.normal(0, RAUSCHEN, size=r[:, :, :2].shape)
    elif art == 'doppelt':
        r = np.concatenate([raw, raw])
    elif art == 'zeitlupe':
        r = np.repeat(raw, 2, axis=0)
    elif art == 'rueckwaerts':
        r = raw[::-1].copy()
    else:
        raise ValueError(art)
    dt = float(np.median(np.diff(M['ms']))) if n > 1 else 1000 / 30
    asp = float(M['aspect'][0])
    return r, np.arange(len(r)) * dt, asp


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--datensatz', default='mydeadlift')
    a = ap.parse_args()
    ds = a.datensatz
    man = g.manifest(ds)
    nach_id = {e['id']: e for e in g.entwicklung(man)}
    kontrolle = json.loads((g.ERGEBNISSE / ds / 'optflow' / '_kontrollen.json').read_text())
    n = 0
    for v in kontrolle['videos']:
        e = nach_id.get(v['id'])
        if e is None:
            continue
        g.pruefe_sperre(e)
        for modell, (ordner, mp) in quellen(ds).items():
            M = h.lade_datei(ordner / f"{e['sha256']}.json", mp)
            if M is None:
                continue
            for art in VERAENDERUNGEN:
                raw, ms, asp = veraendere(M, art)
                basis = {'ms': ms, 'aspect': np.full(len(ms), asp), 'erstellt': M['erstellt'], 'meta': None}
                d = h.datei(basis, raw, np.zeros(len(ms)), {'variante': f'{modell}-{art}', 'architektur': 'Kontrolle', 'veraenderung': art,
                                                             'erwartet': ERWARTET[art], 'kuenstlichVeraendert': art != 'unveraendert'})
                d['videohash'] = e['sha256']
                o = g.AUS / 'kontrolle' / f'{modell}-{art}'
                o.mkdir(parents=True, exist_ok=True)
                (o / f"{e['sha256']}.json").write_text(json.dumps(d))
            n += 1
    print(f'fluss: {n} Punktfolgen × {len(VERAENDERUNGEN)} Veränderungen')


if __name__ == '__main__':
    main()
