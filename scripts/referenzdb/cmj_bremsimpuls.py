"""CMJ mit Bremsimpuls (Kozinc und Šarabon 2025, Zenodo 15525532, CC-BY-4.0).

Zwei Verfahren der Sprunghöhe laut Spaltenüberschrift: «from Take Off V»
(Absprunggeschwindigkeit) und «from Flight T» (Flugzeit), beide in Metern.
"""
import gemeinsam as g

DATENSATZ = {'id': 'cmj-15525532', 'dateien': [{
    'name': 'data.xlsx',
    'url': 'https://zenodo.org/api/records/15525532/files/DataSetCMJ_ExploratoryStudy.xlsx/content',
    'sha256': '9db1e9cecdc131a6777d8536606ec6469351aafb1c4198324b74fc491561fe81',
}]}

SPRUNG = {'BILATERAL': 'beidbeinig', 'LEFT': 'links', 'RIGHT': 'rechts'}
# Spaltenende, Kennzahl, Merkmal Verfahren, Einheit, Faktor, Auflösung
GROESSEN = [
    ('General Parameters --- Jump Height from Flight T [m]', 'sprunghoehe', 'flugzeit', 'cm', 100, 0.1),
    ('General Parameters --- Jump Height from Take Off V [m]', 'sprunghoehe',
     'absprunggeschwindigkeit', 'cm', 100, 0.1),
    ('Force Impulse Parameters --- Eccentric Deceleration Phase FI [Ns/kg]', 'bremsimpuls',
     'kraftmessplatte', 'Ns/kg', 1, 0.01),
]
POPULATION = {'1': 'basketball', '2': 'studierende'}
GESCHLECHT = {'1': 'm', '2': 'w'}


def rechnen(ordner):
    blaetter = g.xlsx(g.datei(ordner, DATENSATZ))
    zeilen = blaetter['RawData']
    kopf = {name: i for i, name in zeilen[0].items()}
    daten = [z for z in zeilen[1:] if z]
    gueltig = [z for z in daten if z.get(0) in POPULATION and z.get(2) in GESCHLECHT]
    gruppen, unmoeglich = [], 0
    for pop, population in POPULATION.items():
        for code, geschlecht in GESCHLECHT.items():
            teil = [z for z in gueltig if z[0] == pop and z[2] == code]
            for prefix, sprung in SPRUNG.items():
                for ende, kennzahl, verfahren, einheit, faktor, schritt in GROESSEN:
                    spalte = f'CMJ_{prefix}_{ende}'
                    if spalte not in kopf:
                        continue
                    roh = [x for x in (g.zahl(z.get(kopf[spalte])) for z in teil) if x is not None]
                    werte = [x * faktor for x in roh if x > 0]
                    unmoeglich += len(roh) - len(werte)
                    basketball = population == 'basketball'
                    test = 'countermovement_jump' if kennzahl == 'sprunghoehe' and prefix == 'BILATERAL' else None
                    bedingungen = ([f'Sprunghöhe aus der {verfahren.capitalize()} berechnet.',
                                    'Kraftmessplatte, Hände an der Hüfte.',
                                    'Mittel aus drei Sprüngen, nicht der höchste.']
                                   + (['Hauptsportart Basketball.'] if basketball else [])
                                   + ['Alter in der Quelle nur als Mittel über alle 206 Personen: 17,5 ± 1,8 Jahre.']
                                   if kennzahl == 'sprunghoehe' else
                                   ['Kraftmessplatte mit gleicher Phasendefinition.'])
                    x = g.gruppe(
                        werte, schritt=schritt,
                        schluessel=f'cmj|{pop}|{code}|{prefix}|{kennzahl}|{verfahren}',
                        test=test, passung='variante' if test and verfahren != 'flugzeit' else 'nicht', bedingungen=bedingungen,
                        kennzahl=kennzahl, einheit=einheit, besser='hoch', geschlecht=geschlecht,
                        alter_von=None, alter_bis=None,
                        merkmale={'population': population, 'sprung': sprung, 'verfahren': verfahren})
                    gruende = ['Kein passender KYDON-Test oder anderes Verfahren.' if x['passung'] == 'nicht' else
                               'Die Quelle nennt das Mittel aus drei Sprüngen, KYDON wertet den besten.']
                    if x['n'] < g.MINDEST_ANZEIGE:
                        gruende.append('Zu wenige Personen.')
                    x['zurueck_grund'] = ' '.join(gruende)
                    gruppen.append(x)
    ausschluesse = []
    if len(daten) > len(gueltig):
        ausschluesse.append({'grund': 'Gruppe oder Geschlecht fehlt', 'zeilen': len(daten) - len(gueltig)})
    if unmoeglich:
        ausschluesse.append({'grund': 'Einzelwert nicht grösser als null (nur dieser Wert)', 'zeilen': unmoeglich})
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Kozinc, Ž., Šarabon, N. (2025): DATASET FOR STUDY: The Contribution of Braking Rate of '
                     'Force Development and Braking Impulse to Push-Off Force Distribution and Jump Performance: '
                     'An Exploratory Study. Zenodo, doi 10.5281/zenodo.15525532. Eigene Auswertung durch KYDON. '
                     'Lizenz: https://creativecommons.org/licenses/by/4.0/',
        lizenz='CC-BY-4.0',
        auswahl='Verglichen wird mit jungen slowenischen Auswahl-Basketballern und Sportstudierenden, nicht mit '
                'der Bevölkerung und nicht mit anderen Sportarten.',
        ausschluesse=ausschluesse, gruppen=gruppen)
