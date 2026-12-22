"""20-m-Shuttle-Run in der FitnessGram-Fassung, Tschechien (figshare 19945802, CC-BY-4.0). Plan: Nachtrag 7."""
import gemeinsam as g

DATENSATZ = {'id': 'rubin-tschechien-fitness-jugend', 'ordner': 'figshare-19945802', 'dateien': [{
    'name': 'Dataset_Figshare_reduced.xlsx',
    'url': 'https://ndownloader.figshare.com/files/35495006',
    'sha256': 'dbbbbf93cb8353df7e83c31c0373d9921b5a8ff27ef7cc60e98fc733f735d3b9',
}]}


def rechnen(ordner):
    zeilen = next(iter(g.xlsx(g.datei(ordner, DATENSATZ)).values()))
    kopf = {name: i for i, name in zeilen[0].items()}
    daten = [(z.get(kopf['Sex']), g.zahl(z.get(kopf['Age'])), g.zahl(z.get(kopf['20mSRT']))) for z in zeilen[1:] if z]
    mit = [z for z in daten if z[1] is not None and z[2] is not None]
    gruppen = []
    for code, ge in (('1', 'm'), ('2', 'w')):
        for von, bis in ((12, 14), (15, 16), (17, 18)):
            x = g.gruppe([z[2] for z in mit if z[0] == code and von <= z[1] <= bis], schritt=1,
                         schluessel=f'rubin|{ge}|{von}', test='beep_test_20m', passung='variante',
                         bedingungen=['FitnessGram-Fassung: Start 8,0 km/h, zweite Stufe 9,0 km/h, danach je Stufe 0,5 km/h schneller; gezählt werden Bahnen.'],
                         kennzahl='bahnen', einheit='Bahnen', besser='hoch', geschlecht=ge, alter_von=von, alter_bis=bis)
            x['zurueck_grund'] = 'Andere Fassung als der KYDON-Test; bräuchte eine eigene Variante.'
            gruppen.append(x)
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Rubín L. (2022): Article dataset: "Normative-referenced values for health-related fitness among Czech youth". '
                     'figshare, doi 10.6084/m9.figshare.19945802.v1. '
                     'Eigene Auswertung durch KYDON. Lizenz: https://creativecommons.org/licenses/by/4.0/',
        lizenz='CC-BY-4.0',
        auswahl='Jugendliche aus 32 Schulen in acht tschechischen Städten, 2013 bis 2016; freiwillige Teilnahme, keine Sportschulen.',
        ausschluesse=[{'grund': 'ohne Alter oder Ergebnis', 'zeilen': len(daten) - len(mit)}],
        gruppen=gruppen)
