"""1,5-Meilen-Lauf, Studierende einer US-Hochschule (figshare 25139216, CC0). Plan: Nachtrag 7."""
import csv

import gemeinsam as g

DATENSATZ = {'id': 'conte-college-15-meilen', 'ordner': 'figshare-25139216', 'dateien': [{
    'name': 'Historical 1.5 Mile Field Test Times.csv',
    'url': 'https://ndownloader.figshare.com/files/44388950',
    'sha256': '755b180b8d4b12297d7dc47beb69e11d04b7953dd47b7f0ba9bfce0d16119c2c',
}]}
GRENZE = 0.02  # Prüfrechnungen: grössere Abweichung des Medians stellt die Gruppe zurück


def lesen(pfad):
    """Nur die nötigen Spalten; die Namen der Erfassenden werden verworfen."""
    with open(pfad, encoding='utf-8-sig', errors='replace', newline='') as f:
        for z in csv.DictReader(f):
            z.pop('Transcriber', None)
            z.pop('SID', None)
            yield {'g': {'M': 'm', 'F': 'w'}.get(z['M/F'].strip()), 'mode': z['Mode'].strip(), 'jahr': g.zahl(z['Year']),
                   'alter': g.zahl(z['Age']), 'zeit': g.zahl(z['Time (s)']), 'zeile': tuple(z.values())}


def median(werte):
    return g.quantil(sorted(werte), 0.5)


def rechnen(ordner):
    alle = list(lesen(g.datei(ordner, DATENSATZ)))
    lauf = [z for z in alle if z['mode'] == 'R' and z['g'] and z['zeit'] is not None]
    neu = [z for z in lauf if z['jahr'] is not None and z['jahr'] >= 2010]
    kern = [z for z in neu if z['alter'] is not None and 18 <= z['alter'] <= 24]
    gruppen = []
    for ge in ('m', 'w'):
        teil = [z for z in kern if z['g'] == ge]
        x = g.gruppe([z['zeit'] for z in teil], schritt=1, schluessel=f'conte|{ge}', test='run_1_5_mile', passung='direkt',
                     bedingungen=['Pflichtkurs einer Hochschule in den USA, 2012 bis 2023; Strecke und Zeitmessung sind nicht beschrieben.',
                                  'Einzelne Personen können mehrfach vorkommen.'],
                     kennzahl='zeit', einheit='s', besser='niedrig', geschlecht=ge, alter_von=18, alter_bis=24, n_art='messungen')
        mitte = median([z['zeit'] for z in teil])
        proben = {'ohne gleichlautende Zeilen': [k[1] for k in {(z['zeile'], z['zeit']) for z in teil}],
                  'ohne Altersbedingung': [z['zeit'] for z in neu if z['g'] == ge]}
        gruende = []
        for name, werte in proben.items():
            ab = median(werte) / mitte - 1
            if abs(ab) > GRENZE:
                gruende.append(f'Prüfrechnung «{name}»: Median weicht um {100 * ab:.1f} % ab (Grenze 2 %).'.replace('.', ',', 1))
        x['zurueck_grund'] = ' '.join(gruende) or g.AUSSTEHEND
        gruppen.append(x)
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Dataset: Fitness in Flux: A 50-Year Chronicle of the Steady Decline in Physical Fitness of College Students (2024). '
                     'figshare, doi 10.6084/m9.figshare.25139216.v1.',
        lizenz='CC0-1.0',
        auswahl='Studierende einer einzigen privaten Hochschule in den USA, die den Lauf im Pflichtkurs absolvierten; '
                'weder Leistungssportler noch ein Querschnitt der Bevölkerung.',
        ausschluesse=[{'grund': 'gegangen statt gelaufen oder Angabe fehlt', 'zeilen': len(alle) - len(lauf)},
                      {'grund': 'vor 2010', 'zeilen': len(lauf) - len(neu)},
                      {'grund': 'Alter fehlt oder nicht 18 bis 24', 'zeilen': len(neu) - len(kern)}],
        gruppen=gruppen)
