"""Negativ- und Vergleichskontrollen für den Flusszähler (R13-X1).

MyDeadlift enthält je Video genau eine Wiederholung: eine konstante Ausgabe «1» wäre dort scheinbar perfekt.
Diese Kontrollen prüfen, ob das Verfahren auch 0 und 2 findet. Die Bildfolgen werden NUR im Speicher verändert
(kein Video wird geschrieben) und sind als **künstlich verändert** getrennt von den unveränderten Aufnahmen
ausgewiesen.

  eingefroren  erstes Bild n-mal, Gauß-Rauschen σ = 2 Grauwerte   erwartet 0
  doppelt      Bildfolge zweimal hintereinander (Sprung an der Naht) erwartet 2
  zeitlupe     jedes Bild doppelt bei 30 B/s → halbe Geschwindigkeit   erwartet 1
  rueckwaerts  Bildfolge rückwärts                                  erwartet 1

Aufruf: nice -n 15 <venv>/python -I kontrollen.py --datensatz mydeadlift [--jedes 3]
Ausgabe: <KYDON_DATEN>/_ergebnisse/<ds>/optflow/_kontrollen.json (nur Zahlen).
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'altpose'))
import optflow as O  # noqa: E402
from altpose import auswahl  # noqa: E402

ERWARTET = {'eingefroren': 0, 'doppelt': 2, 'zeitlupe': 1, 'rueckwaerts': 1, 'unveraendert': 1}


def zaehle(bilder, zeit):
    box, _ = O.bewegungsbereich(bilder)
    hoehe = max(1, box[3] - box[1])
    fvx, fvy, _ = O.farneback(bilder, box)
    lvx, lvy, _ = O.lucas_kanade(bilder, box)
    fpc, _ = O.hauptkomponente(fvx, fvy)
    z = [O.zyklen(s, zeit, hoehe)['zyklen'] for s in (fvy, fpc, lvy)]
    return int(np.median(z)), z


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--datensatz', default='mydeadlift')
    ap.add_argument('--jedes', type=int, default=3)
    a = ap.parse_args()
    O.cv2.setNumThreads(1)
    manifest = json.loads((O.DATEN / '_manifeste' / f'{a.datensatz}.json').read_text())
    liste = auswahl(manifest, 0, True, None)[::a.jedes]
    rng = np.random.default_rng(7)
    erg = []
    for e in liste:
        assert e['gruppe'] == 'entwicklung' and e.get('person') not in O.GESPERRT_PERSONEN
        b = O.lese(e['datei'])
        n = len(b)
        z30 = np.arange(n) / 30.0
        var = {
            'unveraendert': (b, z30),
            'eingefroren': ([np.clip(b[0].astype(np.float32) + rng.normal(0, 2, b[0].shape), 0, 255).astype(np.uint8) for _ in range(n)], z30),
            'doppelt': (b + b, np.arange(2 * n) / 30.0),
            'zeitlupe': ([x for x in b for _ in (0, 1)], np.arange(2 * n) / 30.0),
            'rueckwaerts': (b[::-1], z30),
        }
        zeile = {'id': e['id']}
        for k, (bb, zz) in var.items():
            zeile[k] = zaehle(bb, zz)
        erg.append(zeile)
        print(e['id'], {k: v[0] for k, v in zeile.items() if k != 'id'}, flush=True)
    zus = {}
    for k, soll in ERWARTET.items():
        werte = [z[k][0] for z in erg]
        zus[k] = {'erwartet': soll, 'richtig': sum(1 for w in werte if w == soll), 'n': len(werte),
                  'verteilung': {str(x): werte.count(x) for x in sorted(set(werte))}}
    aus = O.DATEN / '_ergebnisse' / a.datensatz / 'optflow' / '_kontrollen.json'
    aus.write_text(json.dumps({'hinweis': 'künstlich verändert (außer unveraendert); nicht mit realen Aufnahmen vermischen', 'zusammenfassung': zus, 'videos': erg}, indent=1))
    print(json.dumps(zus, indent=1))


if __name__ == '__main__':
    main()
