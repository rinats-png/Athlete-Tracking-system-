"""5 km, 10 km, Marathon und Ruffier-Dickson aus zwei offenen Studiendaten. Plan: Nachtrag 14."""
from types import SimpleNamespace

import gemeinsam as g
from sprung_sprint import KEIN_LEISTUNGSSPORT, Rechnung, tabelle, zu_ungenau

MEHRERE = []
VICKERS = {'id': 'vickers-laufzeiten-freizeit', 'ordner': 'figshare-4442066', 'dateien': [
    {'name': '13102_2016_52_MOESM2_ESM.xlsx', 'url': 'https://ndownloader.figshare.com/files/7169801',
     'sha256': 'efee4d95613f10280082ebe4b44bbfce327594c0d7552b10995e51c39088ff22'}]}
RUFFIER = {'id': 'ruffier-dryad-vh610', 'ordner': 'dryad-vh610', 'dateien': [
    {'name': 'data.xlsx', 'url': 'https://zenodo.org/api/records/4991057/files/Sartor_F_RD_Data_2016.xlsx/content',
     'sha256': '0aa53c5ba0b073b96260bf312f532484dd680c999545957ad538aa7a28468d8b'}]}
# Kennung im Test, Spaltenanfang, Grenzen in s, Passung
LAEUFE = (('run_5k', 'k5', 720, 5400, 'variante'), ('run_10k', 'k10', 1560, 10800, 'variante'),
          ('marathon_finish_time', 'mf', 7200, 28800, 'wettkampffeld'))

INSELN = 'Unabhängige Prüfung: ganz zurück; die Auswahl ist stark verzerrt und nur einzelne, nicht zusammenhängende Altersgruppen halten die Regeln ein.'
GRUND = {'run_5k': 'KYDON hat beim 5-km-Test kein Merkmal «Rennen»; ohne eigene, benannte Variante kein Vergleich.', 'run_10k': INSELN,
         'marathon_finish_time': 'Entscheid der Koordination: Zielzeiten aus Wettkämpfen sind keine Testwerte. ' + INSELN}


def laufzeiten(ordner):
    r = Rechnung(VICKERS['id'])
    alle = tabelle(g.datei(ordner, VICKERS), 'Sheet1')
    einmal = list({tuple(sorted((k, w) for k, w in z.items() if k != 'id')): z for z in alle}.values())
    r.aus['vollständig gleiche Zeile'] = len(alle) - len(einmal)
    for test, kurz, unten, oben, passung in LAEUFE:
        zeilen = []
        for z in einmal:
            zeit = g.zahl(z.get(kurz + '_ti'))
            if zeit is not None and r.innerhalb(zeit, unten, oben, test):
                zeilen.append((z['female'], int(g.zahl(z['age'])), zeit, z.get(kurz + '_di')))
        r.aus[f'{test}: unter 18 oder ab 70 Jahren'] = sum(not 18 <= a < 70 for _, a, _, _ in zeilen)
        for code, ge in (('0', 'm'), ('1', 'w')):
            for von in (18, 30, 40, 50, 60):
                bis = max(29, von + 9)
                da = [(t, s) for f, a, t, s in zeilen if f == code and von <= a <= bis]
                x = r.gruppe(test, [t for t, _ in da], ge=ge, alter=(von, bis), einheit='s', schritt=1, kennzahl='zeit', besser='niedrig',
                             passung=passung, grund=GRUND[test], bedingungen=[
                                 'Selbst angegebene Zeiten von Freizeitläufern.', 'Onlineumfrage 2014 auf einer US-Nachrichtenseite; nicht gegen Ergebnislisten geprüft.',
                                 'Rennen auf unterschiedlich schweren Strecken; einzelne Zeiten sind Mittel aus zwei Rennen.', KEIN_LEISTUNGSSPORT])
                if x['n'] >= g.MINDEST_ANZEIGE:
                    r.probe(x, 'ohne sehr schwere und sehr schnelle Strecken', [t for t, s in da if s not in ('1', '5')], 0.02)
                    r.probe(x, 'ohne Zeiten auf volle Minuten', [t for t, _ in da if t % 60], 0.02)
                    zu_ungenau(x)
    return r.fertig('Vickers A.J., Vertosick E.A. (2016): An empirical study of race times in recreational endurance runners. '
                    'BMC Sports Science, Medicine and Rehabilitation 8:26, doi 10.1186/s13102-016-0052-y.',
                    'Verglichen wird mit Läufern, die 2014 bei einer Onlineumfrage in den USA ihre Rennzeiten selbst eingetragen haben, jeweils über mindestens zwei Strecken. '
                    'Sie sind schneller als der Durchschnitt: Im Marathon lagen sie rund 40 Minuten vor den Teilnehmern des New York Marathon. '
                    'Langsamer als die Mitte hier heisst deshalb nicht langsam.')


def ruffier(ordner):
    r = Rechnung(RUFFIER['id'])
    alle = tabelle(g.datei(ordner, RUFFIER), 'Blad1')
    einmal = list({tuple(sorted(z.items())): z for z in alle}.values())
    r.aus['vollständig gleiche Zeile'] = len(alle) - len(einmal)
    werte = [(z['Gender'], int(g.zahl(z['Age'])), x) for z in einmal if r.innerhalb(x := g.zahl(z.get('RDI')), -10, 30, 'Index')]
    r.aus['Frauen und Männer ab 40 Jahren: je Altersgruppe unter 30 Personen'] = sum(f != '1' or a >= 40 for f, a, _ in werte)
    for von, bis in ((18, 29), (30, 39)):
        x = r.gruppe('ruffier_dickson_test', [w for f, a, w in werte if f == '1' and von <= a <= bis], ge='m', alter=(von, bis), einheit='', schritt=0.1,
                     kennzahl='dickson_index', besser='niedrig', grund=None, bedingungen=[
                         'Eigene Variante: Puls nach der Belastung im Liegen gemessen, Höchstwert der ersten 15 Sekunden.',
                         'Vor den Kniebeugen aufgestanden; Knie nur bis 90 Grad gebeugt; Takt vom Metronom; Brustgurt.',
                         'Der Index teilt die Ausdauer schlecht ein und ist kein Fitnessurteil.', KEIN_LEISTUNGSSPORT])
        zu_ungenau(x)
    e = r.fertig('Sartor F. et al. (2016): A 45-Second Self-Test for Cardiorespiratory Fitness: Heart Rate-Based Estimation in Healthy Individuals. '
                 'PLOS ONE 11(12):e0168154, doi 10.1371/journal.pone.0168154; Daten: Dryad, doi 10.5061/dryad.vh610.',
                 'Verglichen wird mit gesunden Freiwilligen aus Grossbritannien, den Niederlanden und Italien, geworben über Aushänge und Rundbriefe.')
    e['lizenz'] = 'CC0-1.0'
    e['zuschreibung'] = e['zuschreibung'].split(' Lizenz: ')[0] + ' Lizenz: https://creativecommons.org/publicdomain/zero/1.0/'
    return e


MEHRERE += [SimpleNamespace(DATENSATZ=VICKERS, rechnen=laufzeiten), SimpleNamespace(DATENSATZ=RUFFIER, rechnen=ruffier)]
