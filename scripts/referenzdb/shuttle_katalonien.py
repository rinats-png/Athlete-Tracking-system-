"""20-m-Shuttle-Run, Barcelona (PeerJ 10365, CC-BY-4.0). Plan: Nachtrag 7."""
import gemeinsam as g

DATENSATZ = {'id': 'katalonien-20m-shuttle', 'ordner': 'peerj-10365', 'dateien': [{
    'name': 'peerj-08-10365-s001.xlsx',
    'url': 'https://www.ebi.ac.uk/europepmc/webservices/rest/PMC7680048/supplementaryFiles',
    'im_archiv': True,
    'sha256': '8d2b83f42c919821c5438d465ff6eaba80685c4d7c4a9d03a0ced5cd75ea94e3',
}]}


def rechnen(ordner):
    zeilen = next(iter(g.xlsx(g.datei(ordner, DATENSATZ)).values()))[1:]
    daten = [(z.get(0), g.zahl(z.get(1)), z.get(2)) for z in zeilen if z.get(0) in ('1', '2')]
    mit = [z for z in daten if z[1] is not None]
    kern = [z for z in mit if z[2] in ('3', '4')]
    gruppen = []
    for code, ge in (('1', 'm'), ('2', 'w')):
        x = g.gruppe([z[1] for z in kern if z[0] == code], schritt=0.5, schluessel=f'katalonien|{ge}', test='beep_test_20m',
                     passung='nicht',
                     bedingungen=['Fassung nach Léger: Start 8,5 km/h, je Minute 0,5 km/h schneller. Andere Fassungen sind nicht vergleichbar.',
                                  'Mehrere Schulen, in der Datei nicht erkennbar; die Intervalle sind deshalb zu schmal.'],
                     kennzahl='stufe', einheit='Stufe', besser='hoch', geschlecht=ge, alter_von=15, alter_bis=16)
        x['zurueck_grund'] = ('Ungeklärt, ob die begonnene oder die letzte vollständige Stufe zählt und was eine halbe Stufe bedeutet; '
                              'das Niveau liegt auffällig hoch.')
        gruppen.append(x)
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Arboix-Alió J. et al. (2020): Temporal trend of cardiorespiratory endurance in urban Catalan high school students '
                     'over a 20 year period. PeerJ 8:e10365, doi 10.7717/peerj.10365. '
                     'Eigene Auswertung durch KYDON. Lizenz: https://creativecommons.org/licenses/by/4.0/',
        lizenz='CC-BY-4.0',
        auswahl='Schülerinnen und Schüler von 15 bis 16 Jahren aus mehreren Schulen in Barcelona, 2010 bis 2019, eher aus '
                'wohlhabenderen Gegenden; keine Zufallsauswahl.',
        ausschluesse=[{'grund': 'ohne Ergebnis', 'zeilen': len(daten) - len(mit)},
                      {'grund': 'Zeitraum 1999 bis 2009', 'zeilen': len(mit) - len(kern)}],
        gruppen=gruppen)
