#!/usr/bin/env python3
"""Bilanz aller Quellenangaben: je Angabe genau ein Status mit Grund.

Liest abgleich.csv (Vergleich mit dem Verzeichnis), bilanz-hand.json (von Hand
nachgewiesen), quellenprobe-40.csv und formeln.json (Inhaltspruefungen).
Schreibt bilanz.csv. Ohne Netz. Eine Angabe ohne Status ist ein Fehler.

    python3 -I scripts/referenzdb/quellenbilanz.py              # nur zaehlen
    python3 -I scripts/referenzdb/quellenbilanz.py --schreiben
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[2]
ORDNER = WURZEL / 'docs/forschung/quellenprobe'
STATUS = {
    'A': 'eindeutig belegt',
    'B': 'zugeordnet, Angabe allein nicht eindeutig',
    'C': 'kein Verzeichniseintrag, Dokument gelesen',
    'D': 'kein Verzeichniseintrag, Werk über Zweitnachweis belegt',
    'E': 'Angabe vermutlich falsch',
    'F': 'keine Quelle, nur ein Hinweis',
}


def lies(name):
    with open(ORDNER / name, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f, delimiter=';'))


def einstufen(z, hand):
    """Status und Grund einer Zeile aus abgleich.csv; (None, …) = offen."""
    h = hand['ohne_kennung'].get(f"{z['schluessel']}|{z['quelle']}")
    if not z['kennung']:
        return (h['status'], h['grund']) if h else (None, 'ohne Kennung und ohne Nachweis')
    if z['befund'] not in ('stimmt', 'beurteilt'):
        return None, f"Vergleich: {z['befund']}"
    if z['link'] and z['link_status'] in ('löst auf', 'erreichbar'):
        return 'A', 'Link der App führt zur Arbeit'
    if z['kennung_aus'] == 'Text' or 'PMC' in z['quelle']:
        return 'A', 'Kennung steht in der Angabe'
    if z['titel'] == 'stimmt' or z['band_seite'] == 'stimmt':
        return 'A', 'Titel oder Band und Seite stimmen'
    je = hand['treffer_je_angabe'].get(z['quelle'])
    zahlen = [je] if je is not None else [hand['treffer_pubmed'].get(k) for k in z['kennung'].split()]
    if None in zahlen:
        return None, 'Eindeutigkeit nicht geprüft'
    if all(isinstance(n, int) and n <= 1 for n in zahlen):
        return 'A', 'Namen und Jahr führen zu keiner zweiten Arbeit'
    if any(isinstance(n, str) for n in zahlen):
        return 'B', next(n for n in zahlen if isinstance(n, str))
    return 'B', f'nur Name und Jahr; damit {max(zahlen)} Treffer im Fachgebiet, Thema passt'


def inhalte():
    probe = {(p['ort'], p['schluessel'], p['quelle']): f"Quellenprobe Nr. {p['nr']}: {p['urteil']} ({p['gelesen']})" for p in lies('quellenprobe-40.csv')}
    daten = json.loads((WURZEL / 'docs/forschung/formeln/formeln.json').read_text(encoding='utf-8'))['formeln']
    formeln = {}
    for f in daten:
        formeln.setdefault(f['metricKey'], f"Formelprüfung (ganze Formel): {f['urteil'].replace('_', ' ')}")
    return probe, formeln


def bilanz():
    hand = json.loads((ORDNER / 'bilanz-hand.json').read_text(encoding='utf-8'))
    probe, formeln = inhalte()
    aus = []
    for z in lies('abgleich.csv'):
        s, grund = einstufen(z, hand)
        inhalt = probe.get((z['ort'], z['schluessel'], z['quelle'])) or (formeln.get(z['schluessel']) if z['ort'] == 'Formel' else None)
        aus.append({'nr': len(aus) + 1, 'ort': z['ort'], 'schluessel': z['schluessel'], 'quelle': z['quelle'], 'status': s or 'OFFEN',
                    'bedeutung': STATUS.get(s, ''), 'grund': grund, 'kennung': z['kennung'], 'inhalt': inhalt or 'in diesen Prüfungen nicht gelesen'})
    genutzt = {f"{z['schluessel']}|{z['quelle']}" for z in aus}
    return aus, sorted(set(hand['ohne_kennung']) - genutzt)


def main():
    zeilen, veraltet = bilanz()
    print(json.dumps({'angaben': len(zeilen), **dict(sorted(Counter(z['status'] for z in zeilen).items())),
                      'inhalt geprüft': sum(not z['inhalt'].startswith('in diesen') for z in zeilen)}, ensure_ascii=False))
    for z in zeilen:
        if z['status'] == 'OFFEN':
            print('OFFEN', z['ort'], z['schluessel'], z['quelle'], '—', z['grund'])
    for v in veraltet:
        print('VERALTET in bilanz-hand.json:', v)
    if '--schreiben' in sys.argv:
        with open(ORDNER / 'bilanz.csv', 'w', encoding='utf-8', newline='') as f:
            w = csv.DictWriter(f, list(zeilen[0]), delimiter=';', lineterminator='\n')
            w.writeheader()
            w.writerows(zeilen)
    return 1 if veraltet or any(z['status'] == 'OFFEN' for z in zeilen) else 0


if __name__ == '__main__':
    sys.exit(main())
