#!/usr/bin/env python3
"""Rechnet die Gruppenwerte des Datensatzes 10.5281/zenodo.18190244 (Sportstudierende, Spanien).

Aufruf:  python3 -I scripts/referenzdb/bewegung/rechne_sportstudierende.py <CF_dataset_final.csv> <zielordner werte/>
Regeln: STATISTIKPLAN.md und PLAN-BEWEGUNG.md. Nur Standardbibliothek; die Rohdatei bleibt ausserhalb des Repositorys.
"""
import csv
import hashlib
import json
import random
import sys
from pathlib import Path

SHA256 = '93fafbe8a3c8f9f3cd1f227fc1bf35eeebac14f49bfe50ba5ea6b8d9eb1cdc2e'
MINDEST = {'p5': 400, 'p10': 200, 'p25': 120, 'p50': 50, 'p75': 120, 'p90': 200, 'p95': 400}
ZIEHUNGEN = 2000
SPORT = 'Mindestens dreimal je Woche körperlich aktiv, seit drei Monaten unverletzt'
TESTS = [
    ('CMJ', 'countermovement_jump', 'Sprunghöhe', 'cm', 90, [
        'Gemessen mit einer Kontaktmatte',
        'Hände an der Hüfte (in der Quelle nur über «gleiche Ausgangsstellung» wie beim Squat Jump beschrieben)',
        'Zwei Versuche mit 30 s Pause; dass der bessere zählt, sagt die Quelle nicht ausdrücklich']),
    ('SJ', 'squat_jump', 'Sprunghöhe', 'cm', 90, [
        'Gemessen mit einer Kontaktmatte',
        'Hocke bei 90 Grad vier Sekunden gehalten; KYDON kennt bisher nur zwei oder drei Sekunden',
        'Hände an der Hüfte, zwei Versuche']),
    ('Biering_Sorensen', 'trunk_extension_endurance', 'Haltezeit', 's', None, [
        'Rumpf waagrecht über der Liegenkante, Arme vor der Brust gekreuzt, Beine mit Gurten fixiert',
        'Zwei Versuche mit zwei Minuten Pause; welcher zählt, sagt die Quelle nicht',
        'Ohne genannte Höchstzeit']),
]


def quantil(sortiert, p):
    """Quantil Typ 7."""
    h = (len(sortiert) - 1) * p
    u = int(h)
    o = min(u + 1, len(sortiert) - 1)
    return sortiert[u] + (h - u) * (sortiert[o] - sortiert[u])


def gruppe(werte, zufall):
    n = len(werte)
    s = sorted(werte)
    punkte = {k: float(k[1:]) / 100 for k, m in MINDEST.items() if n >= m}
    ziehungen = {k: [] for k in punkte}
    for _ in range(ZIEHUNGEN if punkte else 0):
        z = sorted(zufall.choices(werte, k=n))
        for k, p in punkte.items():
            ziehungen[k].append(quantil(z, p))
    aus = {k: round(quantil(s, punkte[k]), 1) if k in punkte else None for k in MINDEST}
    aus['ki95'] = {k: [round(quantil(sorted(z), q), 1) for q in (0.025, 0.975)] for k, z in ziehungen.items()}
    return aus


def main(quelle, ziel):
    roh = quelle.read_bytes()
    if hashlib.sha256(roh).hexdigest() != SHA256:
        sys.exit('Prüfsumme weicht ab: Quelle geändert, Regeln und Werte neu prüfen')
    zeilen = list(csv.DictReader(roh.decode('utf-8-sig').splitlines()))
    zufall = random.Random(20261222)
    gruppen, verworfen = [], 0
    for spalte, test, kennzahl, einheit, hoechst, bedingungen in TESTS:
        for sex, kurz in (('Male', 'm'), ('Female', 'w')):
            paare = [(float(z[spalte]), int(z['Age'])) for z in zeilen if z['Sex'] == sex and z[spalte] not in ('', 'NA')]
            gut = [(w, a) for w, a in paare if w > 0 and (hoechst is None or w <= hoechst)]
            verworfen += len(paare) - len(gut)
            if len(gut) < MINDEST['p50']:
                print(f'{test} {kurz}: n = {len(gut)}, unter der Mindestzahl, kein Wert')
                continue
            alter = [a for _, a in gut]
            gruppen.append({'test': test, 'passung': 'variante', 'bedingungen': bedingungen, 'kennzahl': kennzahl, 'einheit': einheit,
                            'besser': 'hoch', 'geschlecht': kurz, 'alter_von': min(alter), 'alter_bis': max(alter),
                            'merkmale': {'gruppe': 'sportstudierende', 'land': 'Spanien', 'aktivitaet': SPORT},
                            'n': len(gut), 'n_art': 'personen', **gruppe([w for w, _ in gut], zufall), 'hausvorschlag': 'quartile'})
    aus = {'schema': 1, 'datensatz': 'bw-sportstudierende-valencia', 'art': 'empirisch',
           'zuschreibung': 'Datensatz 10.5281/zenodo.18190244 (Zenodo), CC BY 4.0; eigene Auswertung, zusammengefasst',
           'lizenz': 'CC-BY-4.0',
           'auswahl': 'Junge Männer in einem Sportstudium an einer spanischen Universität: im Schnitt aktiver als Gleichaltrige, keine Auswahl nach Sportart.',
           'plan': 'STATISTIKPLAN.md Fassung 1; PLAN-BEWEGUNG.md',
           'ausschluesse': [{'grund': 'leer, 0 oder unmöglich hoch', 'zeilen': verworfen}], 'gruppen': gruppen}
    (ziel / 'bw-sportstudierende-valencia.json').write_text(json.dumps(aus, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    for g in gruppen:
        print(g['test'], g['n'], g['alter_von'], g['alter_bis'], g['p25'], g['p50'], g['p75'], g['ki95'])


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
