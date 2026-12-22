#!/usr/bin/env python3
"""Prüft Verzeichnis und Werte der Referenzdatenbank, Teil Bewegung.

Aufruf:  python3 -I scripts/referenzdb/bewegung/pruefe.py docs/forschung/referenzdb
Nur Standardbibliothek, kein Netz. Bricht mit Code 1 ab, sobald etwas nicht stimmt.
"""
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

SPALTEN = ['quelle_doi', 'tabelle', 'test', 'variante', 'kennzahl', 'einheit', 'geschlecht', 'alter_von',
           'alter_bis', 'gruppe', 'n', 'statistik', 'wert', 'lesestand', 'art']
LIZENZ = {'frei', 'share_alike', 'nc', 'nd', 'ungeklaert', 'vorbehalt'}
ART = {'empirisch', 'modelliert', 'publiziert'}
GESCHLECHT = {'m', 'w', 'gemischt'}
LESESTAND = {'eins', 'zwei', 'zwei_geprueft'}
MIN_N_PERZENTIL, MIN_N_RAND = 30, 100
MAIL = re.compile(r'[\w.+-]+@[\w-]+\.[a-z]{2,}', re.I)


def perzentil(statistik):
    if statistik == 'median':
        return 50.0
    m = re.fullmatch(r'p(\d+(?:\.\d+)?)', statistik)
    return float(m.group(1)) if m else None


def main(wurzel):
    fehler = []
    verzeichnis = json.loads((wurzel / 'verzeichnis-bewegung.json').read_text(encoding='utf-8'))
    frei, nummern = set(), []
    for e in verzeichnis['eintraege']:
        ort = f"Verzeichnis «{e.get('name')}»"
        if e.get('lizenz_entscheid') not in LIZENZ:
            fehler.append(f'{ort}: Lizenzentscheid fehlt oder unbekannt')
        if e.get('nr') is not None:
            nummern.append(e['nr'])
        if e.get('lizenz_entscheid') == 'frei' and e.get('doi'):
            frei.add(e['doi'].lower())
        if e.get('geladen') and not all(d.get('sha256') for d in e.get('dateien') or [{}]):
            fehler.append(f'{ort}: geladen, aber Prüfsumme fehlt')
        if e.get('verwertbar') and e.get('lizenz_entscheid') != 'frei':
            fehler.append(f'{ort}: verwertbar ohne freie Lizenz')
        if not e.get('entscheid') or not e.get('grund'):
            fehler.append(f'{ort}: Entscheid oder Grund fehlt')
    if len(nummern) != len(set(nummern)):
        fehler.append('Verzeichnis: Listennummer doppelt')
    zeilen = 0
    for datei in verzeichnis.get('wertedateien', []):
        pfad = wurzel / 'werte' / datei
        with pfad.open(encoding='utf-8', newline='') as f:
            leser = csv.DictReader(f)
            if leser.fieldnames != SPALTEN:
                fehler.append(f'{datei}: Spalten {leser.fieldnames}')
                continue
            kurven, gesehen = defaultdict(dict), set()
            for nr, z in enumerate(leser, 2):
                zeilen += 1
                ort = f'{datei}:{nr}'
                schluessel = tuple(z[s] for s in SPALTEN if s not in ('wert', 'lesestand'))
                if schluessel in gesehen:
                    fehler.append(f'{ort}: Zeile doppelt')
                gesehen.add(schluessel)
                if z['quelle_doi'].lower() not in frei:
                    fehler.append(f"{ort}: Quelle {z['quelle_doi']} nicht als frei im Verzeichnis")
                if z['art'] not in ART or z['geschlecht'] not in GESCHLECHT or z['lesestand'] not in LESESTAND:
                    fehler.append(f'{ort}: Art, Geschlecht oder Lesestand ungültig')
                try:
                    n, wert = int(z['n']), float(z['wert'])
                except ValueError:
                    fehler.append(f'{ort}: n oder Wert keine Zahl')
                    continue
                p = perzentil(z['statistik'])
                if p is not None:
                    kurven[tuple(z[s] for s in SPALTEN if s not in ('wert', 'lesestand', 'statistik'))][p] = wert
                    if z['art'] == 'empirisch' and n < (MIN_N_RAND if p < 10 or p > 90 else MIN_N_PERZENTIL):
                        fehler.append(f'{ort}: n = {n} zu klein für {z["statistik"]}')
            for k, kurve in kurven.items():
                werte = [kurve[p] for p in sorted(kurve)]
                if werte != sorted(werte) and werte != sorted(werte, reverse=True):
                    fehler.append(f'{datei}: Perzentile nicht monoton bei {k[7:11]}')
    for pfad in wurzel.rglob('*'):
        if pfad.is_file() and MAIL.search(pfad.read_text(encoding='utf-8', errors='ignore')):
            fehler.append(f'{pfad.name}: E-Mail-Adresse enthalten')
    print(f"{len(verzeichnis['eintraege'])} Einträge, {len(verzeichnis.get('wertedateien', []))} Wertedateien, {zeilen} Zeilen")
    for f in fehler:
        print('FEHLER', f)
    return 1 if fehler else 0


if __name__ == '__main__':
    sys.exit(main(Path(sys.argv[1])))
