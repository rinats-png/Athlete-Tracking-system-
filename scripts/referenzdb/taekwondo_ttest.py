"""T-Test bei Taekwondo-Sportlern (Taati u. a. 2022, PLoS ONE, Datei S3, CC-BY-4.0).

Läuft über laden.py. Nur die regionalen Sportler ab 18 Jahren: Die 9 nationalen sind ein anderes Niveau
und zu wenige, und der Artikel nennt 18 bis 35 Jahre als Einschluss, die Datei enthält aber auch Jüngere.
Dieselben Personen stehen hinter dem TAAA-Wert der App: nie addieren.
"""
import gemeinsam as g

DATENSATZ = {'id': 'bw-taekwondo-iran-ttest', 'dateien': [{
    'name': 'pone.0264910.s004.xlsx',
    'url': 'https://pmc-oa-opendata.s3.amazonaws.com/PMC8926267.1/pone.0264910.s004.xlsx',
    'sha256': '3775b366108df8aeaf26a7ebd819a1ebc1b57d4b7618bb80c7a696383c2caa4e',
}]}


def rechnen(ordner):
    kopf, *zeilen = next(iter(g.xlsx(g.datei(ordner, DATENSATZ)).values()))
    spalte = {name: i for i, name in kopf.items()}
    paare = [(g.zahl(z.get(spalte['T_test'])), g.zahl(z.get(spalte['Age'])))
             for z in zeilen if z.get(spalte['Level']) == 'Regional']
    gut = [(w, int(a)) for w, a in paare if w is not None and a is not None and 8 <= w <= 16]
    jung = sum(a < 18 for _, a in gut)
    werte = sorted(w for w, a in gut if 18 <= a <= 35)
    schluessel = 'taekwondo|ttest|m|regional'
    x = g.gruppe(werte, schritt=0.01, schluessel=schluessel, test='t_test_agility', passung='variante',
                 bedingungen=['Strecken 9,14 m und je 4,57 m, zuerst nach links.',
                              'Start mit beiden Füssen hinter der Linie, jede Markierung am Fuss mit der Hand berühren.',
                              'Mit der Stoppuhr von Hand gemessen, nicht mit einer Lichtschranke vergleichen.',
                              'Zwei Versuche mit 3 Minuten Pause, der schnellere zählt.'],
                 kennzahl='T-Test', einheit='s', besser='niedrig', geschlecht='m',
                 alter_von=18, alter_bis=35,  # Einschluss laut Artikel
                 merkmale={'sport': 'Taekwondo', 'land': 'Iran', 'niveau': 'regional, Rot- und Schwarzgurt',
                           'zeitnahme': 'Handstoppuhr'})
    if 30 <= len(werte) < 50:  # Betreiberentscheid 22.12.2026: nur Orientierung, p50 bleibt leer
        (u, o), = g.bootstrap(werte, [0.5], schluessel)
        x['orientierung'] = {'median': g.runden(g.quantil(werte, 0.5), 0.01), 'ki95': [g.runden(u, 0.01), g.runden(o, 0.01)]}
        x['hausvorschlag'] = 'orientierung'
    x['zurueck_grund'] = None
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Taati u. a. (2022), PLoS ONE, doi 10.1371/journal.pone.0264910, Datei S3. Eigene Auswertung durch KYDON. '
                     'Lizenz: https://creativecommons.org/licenses/by/4.0/',
        lizenz='CC-BY-4.0',
        auswahl=f'Verglichen wird mit {len(werte)} regionalen Taekwondo-Sportlern ab 18 Jahren aus dem Iran: eine kleine Stichprobe, nicht mit anderen Sportarten. '
                'Dieselben Personen stehen hinter dem Wert des TAAA-Tests.',
        ausschluesse=[{'grund': 'nationales Niveau, nur 9 Personen', 'anzahl': sum(z.get(spalte['Level']) == 'National' for z in zeilen)},
                      {'grund': 'regional, aber unter 18 und damit ausserhalb des Einschlusses im Artikel', 'anzahl': jung}], gruppen=[x])
