"""Jugendfussball, Eingangswerte (Zenodo 14518979, CC-BY-4.0)."""
import gemeinsam as g

DATENSATZ = {'id': 'jugend-14518979', 'dateien': [{
    'name': 'data.xlsx',
    'url': 'https://zenodo.org/api/records/14518979/files/DATA%20TEST.xlsx/content',
    'sha256': '6774b6e3294dccc6e65d2f1bc0dcd553a18033516d6050b13e258ea316eb836d',
}]}

# Spalte, Kennzahl, Einheit, Auflösung, besser, Test-ID, Seite.
# «D»/«I» sind in der Quelle nicht erklärt (vermutlich rechts/links).
GROESSEN = [
    ('CMJPRE', 'sprunghoehe_beidbeinig', 'cm', 0.1, 'hoch', 'countermovement_jump', None),
    ('DCMJPRE', 'sprunghoehe_einbeinig', 'cm', 0.1, 'hoch', None, 'D'),
    ('ICMJPRE', 'sprunghoehe_einbeinig', 'cm', 0.1, 'hoch', None, 'I'),
    ('D505PRE', 'zeit_505', 's', 0.01, 'niedrig', None, 'D'),
    ('I505PRE', 'zeit_505', 's', 0.01, 'niedrig', None, 'I'),
    ('V10PRE', 'tempo_0_10m', 'm/s', 0.01, 'hoch', None, None),
    ('V20PRE', 'tempo_0_20m', 'm/s', 0.01, 'hoch', None, None),
    ('V10-20PRE', 'tempo_10_20m', 'm/s', 0.01, 'hoch', None, None),
]


def rechnen(ordner):
    zeilen = next(iter(g.xlsx(g.datei(ordner, DATENSATZ)).values()))
    kopf = {name: i for i, name in zeilen[0].items()}
    # Unter der Tabelle stehen Textnotizen; Datenzeilen haben eine Gruppe.
    daten = [z for z in zeilen[1:] if z.get(kopf['GURPO']) in ('1', '2')]
    rest = sum(1 for z in zeilen[1:] if z) - len(daten)
    gruppen = []
    for nr in ('1', '2'):
        teil = [z for z in daten if z[kopf['GURPO']] == nr]
        for spalte, kennzahl, einheit, schritt, besser, test, seite in GROESSEN:
            werte = [x for x in (g.zahl(z.get(kopf[spalte])) for z in teil) if x is not None and x > 0]
            merkmale = {'gruppe': nr, 'sportart': 'fussball'}
            if seite:
                merkmale['seite'] = seite
            gruppen.append(g.gruppe(
                werte, schritt=schritt, schluessel=f'jugend|{nr}|{spalte}', test=test,
                passung='variante' if test else 'nicht',
                bedingungen=['Protokoll und Messgerät der Quelle sind nicht beschrieben.'],
                kennzahl=kennzahl, einheit=einheit, besser=besser, geschlecht='alle',
                merkmale=merkmale))
    for x in gruppen:
        x['zurueck_grund'] = 'Zu wenige Personen; Geschlecht, Alter und Protokoll nicht angegeben.'
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Núñez Fernández, D., García García, O. (2024): Dataset and Statistical Analysis '
                     'Results Using SPSS. Zenodo, doi 10.5281/zenodo.14518979.',
        lizenz='CC-BY-4.0',
        auswahl='Sehr kleine Stichprobe aus Nachwuchs-Elitefussballern einer Studie; daraus lässt '
                'sich keine Einordnung ableiten.',
        ausschluesse=[{'grund': 'Zeile ohne Gruppenangabe (Notizen unter der Tabelle)', 'zeilen': rest}],
        gruppen=gruppen)
