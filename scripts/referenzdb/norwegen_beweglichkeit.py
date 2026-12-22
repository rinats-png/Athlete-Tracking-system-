"""Sit-and-Reach Erwachsener in Norwegen (Kjær u. a. 2016, Zusatzdatei 2, CC0).

Läuft über laden.py, nur mit --nur: Die App legt noch nicht fest, welche Zahl an der Fusssohle gilt.
Einige Werte sind negativ, also mehr als 23 cm vor der Fusssohle; sie stecken auch in der gedruckten Tabelle 2, erklärt sind sie nicht.
Bis dahin liegt das Ergebnis unter docs/forschung/referenzdb/wartend und zeigt nichts an.
"""
import gemeinsam as g

DATENSATZ = {'id': 'bw-sit-and-reach-norwegen',
             'zurueckgehalten': 'Nullpunkt des Sit-and-Reach in der App nicht festgelegt', 'dateien': [{
                 'name': '13102_2016_59_MOESM2_ESM.xlsx',
                 'url': 'https://pmc-oa-opendata.s3.amazonaws.com/PMC5116214.1/13102_2016_59_MOESM2_ESM.xlsx',
                 'sha256': '9438d145c85de42a517cd60096e13561e4cc3d9cd1a33e3eea3a5433b0811ab4',
             }]}
# Spaltenkopf und gedruckte Tabelle 2; das Blatt «labels» nennt andere Zahlen, passt aber nicht zu den Daten
GESCHLECHT = {0: 'w', 1: 'm'}
STUFEN = [(20, 29), (30, 39), (40, 49), (50, 59), (60, 64)]  # wie im Artikel


def rechnen(ordner):
    kopf, *zeilen = g.xlsx(g.datei(ordner, DATENSATZ))['Data']
    spalte = {name: i for i, name in kopf.items()}
    personen = [tuple(g.zahl(z.get(spalte[s])) for s in ('Gender F=0, M=1', 'Age years', 'SR (cm)')) for z in zeilen]
    personen = [p for p in personen if p[0] in GESCHLECHT and p[1] is not None and 20 <= p[1] < 65]
    gruppen = []
    for code, geschlecht in GESCHLECHT.items():
        for von, bis in STUFEN:
            werte = [w for c, a, w in personen if c == code and von <= a < bis + 1 and w is not None]
            x = g.gruppe(werte, schritt=0.1, schluessel=f'norwegen|sitandreach|{geschlecht}|{von}', test='sit_and_reach_cm', passung='variante',
                         bedingungen=['Die Fusssohle liegt bei 23 cm: Wer genau bis zur Sohle reicht, hat 23 cm.',
                                      'Beine und Rücken gestreckt, Fersen am Kasten, eine Hand auf der anderen, 2 Sekunden gehalten, nach 10 bis 15 Minuten Aufwärmen.',
                                      'Schuhe und Zahl der Versuche nennt die Quelle nicht.'],
                         kennzahl='Reichweite', einheit='cm', besser='hoch', geschlecht=geschlecht, alter_von=von, alter_bis=bis,
                         merkmale={'population': 'Erwachsene, Zufallsauswahl', 'land': 'Norwegen', 'nullpunkt': 'Fusssohle = 23 cm'})
            x = {'test': x.pop('test'), 'beobachtungswert': True, **x}
            x['groesse_erlaubt'] = x['hausvorschlag']
            x['hausvorschlag'] = 'keine'
            x['zurueck_grund'] = DATENSATZ['zurueckgehalten']
            gruppen.append(x)
    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung='Kjær u. a. (2016), BMC Sports Science, Medicine and Rehabilitation, doi 10.1186/s13102-016-0059-4, Zusatzdatei 2. '
                     'Eigene Auswertung durch KYDON. Daten: https://creativecommons.org/publicdomain/zero/1.0/',
        lizenz='CC0-1.0',
        auswahl='Verglichen wird mit Erwachsenen aus Norwegen. Die Teilnahme war freiwillig; laut Quelle sind die Teilnehmenden möglicherweise fitter als die Bevölkerung.',
        ausschluesse=[{'grund': 'kein Wert im Sit-and-Reach', 'anzahl': sum(w is None for _, _, w in personen)}], gruppen=gruppen)
