"""Gemeinsame Hilfen für den Modellvergleich R13.20-H (nur Prüfstand, NICHT Produkt).

- Pfade (Zwischenspeicher je Modell und Video unter `<KYDON_DATEN>/_ergebnisse/r13-20h/`).
- Sperre der MyDeadlift-Testgruppe (S04, S07; Gruppe ≠ entwicklung → hart abgelehnt).
- Geschichtete Stichprobe: je Person gleich viele Videos, innerhalb der Person über die
  Kategorien (GB, LLK, PB) verteilt, deterministisch nach Pfad.

Aufruf als Werkzeug (für modelle.mjs und die Lenovo-Skripte):
  python -I gemeinsam.py stichprobe --datensatz mydeadlift [--je-person 6 | --alle]
  → JSON-Liste der Einträge {id, sha256, person, kategorie} auf stdout.
"""
import argparse
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

DATEN = Path(os.environ.get('KYDON_DATEN', '/home/user/kydon-daten'))
ERGEBNISSE = DATEN / '_ergebnisse'
AUS = ERGEBNISSE / 'r13-20h'
MODELLE = DATEN / '_modelle'
GESPERRT_PERSONEN = {'S04', 'S07'}  # MyDeadlift-Testgruppe, bis zur Endbewertung gesperrt
HIER = Path(__file__).resolve().parent


def katalog():
    return {m['id']: m for m in json.loads((HIER / 'katalog.json').read_text())['modelle']}


def manifest(datensatz):
    return json.loads((DATEN / '_manifeste' / f'{datensatz}.json').read_text())


def entwicklung(man):
    """Nur Entwicklungsgruppe; gesperrte Personen und unbekannte Gruppen fallen heraus."""
    aus = [e for e in man['eintraege'] if e.get('gruppe') == 'entwicklung' and e.get('person') not in GESPERRT_PERSONEN]
    aus.sort(key=lambda e: e['rel'])
    return aus


def pruefe_sperre(e):
    if e.get('gruppe') != 'entwicklung' or e.get('person') in GESPERRT_PERSONEN:
        raise SystemExit(f"Testgruppe gesperrt: {e.get('id')}")


def stichprobe(man, je_person=6):
    """Geschichtet: je Person `je_person` Videos, reihum über die Kategorien, je Kategorie
    gleichmäßig über die nach Pfad sortierte Liste. Hat eine Person weniger Videos, alle."""
    nach_person = defaultdict(lambda: defaultdict(list))
    for e in entwicklung(man):
        nach_person[e['person']][e.get('labels', {}).get('kategorie', '?')].append(e)
    aus = []
    for person in sorted(nach_person):
        kat = nach_person[person]
        namen = sorted(kat)
        # Anzahl je Kategorie: reihum verteilen, nie mehr als vorhanden
        soll = {k: 0 for k in namen}
        rest = min(je_person, sum(len(v) for v in kat.values()))
        while rest > 0:
            for k in namen:
                if rest > 0 and soll[k] < len(kat[k]):
                    soll[k] += 1
                    rest -= 1
        for k in namen:
            liste, n = kat[k], soll[k]
            if n == 0:
                continue
            schritt = len(liste) / n
            aus.extend(liste[int(i * schritt)] for i in range(n))
    for e in aus:
        pruefe_sperre(e)
    return aus


def kurz(e):
    return {'id': e['id'], 'sha256': e['sha256'], 'person': e.get('person'), 'kategorie': e.get('labels', {}).get('kategorie')}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('befehl', choices=['stichprobe'])
    ap.add_argument('--datensatz', default='mydeadlift')
    ap.add_argument('--je-person', type=int, default=6)
    ap.add_argument('--alle', action='store_true')
    a = ap.parse_args()
    man = manifest(a.datensatz)
    liste = entwicklung(man) if a.alle else stichprobe(man, a.je_person)
    json.dump([kurz(e) for e in liste], sys.stdout)


if __name__ == '__main__':
    main()
