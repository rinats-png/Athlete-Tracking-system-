"""40-m-Sprint norwegischer Athleten (DataverseNO, 10.18710/PJONBM, CC0-1.0)."""
from collections import Counter

import gemeinsam as g

DATENSATZ = {'id': 'sprint-pjonbm',
    'zurueckgehalten': 'Rechte widersprüchlich (Ablage CC0, Artikel: Daten des Verbands, nicht teilbar)',
    'dateien': [{
    'name': 'original.xlsx',
    'url': 'https://dataverse.no/api/access/datafile/7965?format=original',
    'sha256': '4fe2b7e2c677d4c610118dadc079fe0cae8bf1c25a7ca206670b1bf054b73373',
}]}

SPORT = {  # nur zur Prüfung des Pflichtmerkmals
    'Alpine skiing': 'ski_alpin', 'Athletics jumping': 'leichtathletik_sprung',
    'Athletics sprinting': 'leichtathletik_sprint', 'Athletics throwing': 'leichtathletik_wurf',
    'Bandy': 'bandy', 'Basket': 'basketball', 'Beach/volleyball': 'volleyball_beachvolleyball',
    'Bobsleigh': 'bob', 'Combat sports': 'kampfsport', 'Cross country skiing': 'skilanglauf',
    'Fencing': 'fechten', 'Handball': 'handball', 'Ice hockey': 'eishockey',
    'Mogul skiing': 'ski_buckelpiste', 'Nordic combined': 'nordische_kombination',
    'Ski jumping': 'skispringen', 'Snowboard': 'snowboard', 'Soccer': 'fussball',
    'Speed skating': 'eisschnelllauf', 'Table tennis': 'tischtennis',
    'Telemark skiing': 'telemark', 'Tennis': 'tennis',
    'Weight/powerlifting': 'gewichtheben_kraftdreikampf',
}

# Die Autoren haben zu jeder Zeit 0,5 s addiert (10.1371/journal.pone.0215551, Methods).
ZUSCHLAG = 0.5

_LICHT = ['Lichtschranken, erste Schranke 0,5 m vor der Startlinie, Start aus dem Stand ohne Anlauf.',
          'Feste, ebene Hallenbahn; bester Versuch.',
          'Von den Quellzeiten sind die 0,5 s abgezogen, die die Autoren addiert hatten.',
          'Die Quelle startete 60 cm statt 50 cm hinter der Schranke und wechselte 2011 das Messsystem (vorher Matte).']
# Kennzahl, Test-ID, Passung, Bedingungen
GROESSEN = [
    ('zeit_10m', 'sprint_10m', 'variante', _LICHT),
    ('zeit_20m', 'sprint_20m', 'variante', _LICHT),
    ('zeit_30m', 'sprint_30m', 'variante', _LICHT),
    ('zeit_40m', None, 'nicht', _LICHT),
    ('abschnitt_20_40m', 'flying_sprint_20m', 'variante',
     ['Genau 20 m Anlauf aus dem Stand, Lichtschranken an beiden Enden.',
      'Abschnitt aus einem 40-m-Lauf; nicht als Höchstgeschwindigkeit bezeichnen.']),
]
ALTER = [(None, 19), (20, 29), (30, 39)]


def _lesen(ordner):
    zeilen = next(iter(g.xlsx(g.datei(ordner, DATENSATZ)).values()))
    kopf = {name: i for i, name in zeilen[0].items()}
    personen, gruende = [], Counter()
    for z in zeilen[2:]:  # Zeile 2 nennt die Einheiten
        if not z:
            continue
        wert = {k: z.get(i) for k, i in kopf.items()}
        zeiten = [g.zahl(wert[f'{m} m']) for m in (10, 20, 30, 40)]
        alter = g.zahl(wert['Age'])
        if None in zeiten or alter is None or wert['Sex'] not in ('M', 'W', 'F') or not wert['Sport']:
            gruende['Pflichtmerkmal fehlt (Zeit, Alter, Geschlecht oder Sportart)'] += 1
        elif not 0 < zeiten[0] < zeiten[1] < zeiten[2] < zeiten[3]:
            gruende['Zwischenzeiten nicht streng steigend (10 < 20 < 30 < 40 m)'] += 1
        else:
            t10, t20, t30, t40 = (t - ZUSCHLAG for t in zeiten)
            personen.append({
                'geschlecht': 'm' if wert['Sex'] == 'M' else 'w',
                'alter': int(alter), 'sport': SPORT[wert['Sport']],
                'zeit_10m': t10, 'zeit_20m': t20, 'zeit_30m': t30, 'zeit_40m': t40,
                'abschnitt_20_40m': t40 - t20,
            })
    return personen, [{'grund': k, 'zeilen': v} for k, v in gruende.items()]


def rechnen(ordner):
    personen, ausschluesse = _lesen(ordner)
    gruppen = []

    def dazu(auswahl, geschlecht, von=None, bis=None, merkmale=None):
        for kennzahl, test, passung, bedingungen in GROESSEN:
            gruppen.append(g.gruppe(
                [p[kennzahl] for p in auswahl], schritt=0.01,
                schluessel=f'sprint|{geschlecht}|{von}|{bis}|{merkmale}|{kennzahl}',
                test=test, passung=passung, bedingungen=bedingungen, kennzahl=kennzahl,
                einheit='s', besser='niedrig', geschlecht=geschlecht,
                alter_von=von, alter_bis=bis, merkmale=merkmale))

    for geschlecht in ('m', 'w'):
        alle = [p for p in personen if p['geschlecht'] == geschlecht]
        dazu(alle, geschlecht)
        for von, bis in ALTER:
            dazu([p for p in alle if (von or 0) <= p['alter'] <= bis], geschlecht, von, bis)

    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Haugen, T., Seiler, S., Breitschädel, F. (2019): 40m sprint mechanics dataset '
                     'male and female athletes UiA/Olympiatoppen. DataverseNO, doi 10.18710/PJONBM.',
        lizenz='ungeklaert',
        auswahl='Verglichen wird mit norwegischen Nationalmannschaftsathleten bei ihrem besten Lauf; eine '
                'langsamere Zeit als die meisten dieser Gruppe heisst noch lange nicht langsam.',
        ausschluesse=ausschluesse, gruppen=gruppen)
