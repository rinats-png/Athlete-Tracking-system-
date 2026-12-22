"""Feldtests bei Sportstudierenden (Martín-Ruiz und Ruiz-Sanchis 2026, Zenodo 18190244, CC-BY-4.0).

Läuft über laden.py. Regeln: PLAN-BEWEGUNG.md. Beugehang und Abalakov bleiben draussen,
weil Protokoll oder Messweg nicht zur App passen. Gerechnet wird nur die feste Stufe 18 bis 24 Jahre (PLAN-BEWEGUNG.md).
"""
import csv

import gemeinsam as g

DATENSATZ = {'id': 'bw-sportstudierende-valencia', 'dateien': [{
    'name': 'CF_dataset_final.csv',
    'url': 'https://zenodo.org/api/records/18190244/files/CF_dataset_final.csv/content',
    'sha256': '93fafbe8a3c8f9f3cd1f227fc1bf35eeebac14f49bfe50ba5ea6b8d9eb1cdc2e',
}]}

# Spalte, Test, Kennzahl, Einheit, Auflösung, höchster möglicher Wert, Bedingungen
TESTS = [
    ('CMJ', 'countermovement_jump', 'sprunghoehe', 'cm', 0.1, 90, [
        'Mit einer Kontaktmatte gemessen.',
        'Hände an der Hüfte; die Quelle sagt das nur für den Squat Jump und nennt hier «gleiche Ausgangsstellung».',
        'Zwei Versuche mit 30 s Pause. Dass der bessere zählt, sagt die Quelle nicht ausdrücklich.']),
    ('SJ', 'squat_jump', 'sprunghoehe', 'cm', 0.1, 90, [
        'Mit einer Kontaktmatte gemessen.',
        'Hocke bei 90 Grad vier Sekunden gehalten; KYDON kennt bisher nur zwei oder drei Sekunden.',
        'Hände an der Hüfte, zwei Versuche.']),
    ('Biering_Sorensen', 'trunk_extension_endurance', 'haltezeit', 's', 1, None, [
        'Rumpf waagrecht über der Liegenkante, Arme vor der Brust gekreuzt, Beine mit Gurten fixiert.',
        'Zwei Versuche mit zwei Minuten Pause; welcher zählt, sagt die Quelle nicht.',
        'Keine Höchstzeit genannt.']),
]
GESCHLECHT = {'Male': 'm', 'Female': 'w'}
ALTER = (18, 24)  # von uns gesetzt, bevor die Werte dieser Stufe gerechnet waren


def rechnen(ordner):
    with open(g.datei(ordner, DATENSATZ), encoding='utf-8-sig', newline='') as f:
        alle = list(csv.DictReader(f))
    zeilen = [z for z in alle if ALTER[0] <= g.zahl(z['Age']) <= ALTER[1]]
    gruppen, unmoeglich = [], 0
    for spalte, test, kennzahl, einheit, schritt, hoechst, bedingungen in TESTS:
        for code, geschlecht in GESCHLECHT.items():
            paare = [g.zahl(z[spalte]) for z in zeilen if z['Sex'] == code]
            paare = [w for w in paare if w is not None]
            gut = [w for w in paare if w > 0 and (hoechst is None or w <= hoechst)]
            unmoeglich += len(paare) - len(gut)
            x = g.gruppe(gut, schritt=schritt, schluessel=f'sportstudierende|{spalte}|{geschlecht}',
                         test=test, passung='variante', bedingungen=bedingungen, kennzahl=kennzahl, einheit=einheit,
                         besser='hoch', geschlecht=geschlecht, alter_von=ALTER[0], alter_bis=ALTER[1],
                         merkmale={'population': 'sportstudierende', 'land': 'Spanien',
                                   'alter_herkunft': 'Einzelangaben der Quelle, Altersstufe von uns gesetzt'})
            x['zurueck_grund'] = 'Zu wenige Personen.' if x['p50'] is None else None
            gruppen.append(x)
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Martín-Ruiz, J., Ruiz-Sanchis, L. (2026): Physical fitness field-test dataset in sport sciences '
                     'university students. Zenodo, doi 10.5281/zenodo.18190244. Eigene Auswertung durch KYDON. '
                     'Lizenz: https://creativecommons.org/licenses/by/4.0/',
        lizenz='CC-BY-4.0',
        auswahl='Verglichen wird mit 18- bis 24-jährigen Sportstudierenden einer spanischen Universität, die mindestens dreimal je Woche '
                'aktiv sind (18-Jährige kommen darin nicht vor), nicht mit der Bevölkerung und nicht mit einer bestimmten Sportart.',
        ausschluesse=[{'grund': 'ausserhalb der Altersstufe 18 bis 24', 'anzahl': len(alle) - len(zeilen)}] +
                     ([{'grund': 'Einzelwert nicht grösser als null oder unmöglich hoch (nur dieser Wert)', 'zeilen': unmoeglich}] if unmoeglich else []), gruppen=gruppen)
