"""Sprung, Sprint, Wurf und Unterarmstütz aus sieben offenen Studiendaten. Plan: Nachträge 8 und 9."""
import zipfile
from types import SimpleNamespace

import gemeinsam as g
import spss

PMC = 'https://pmc-oa-opendata.s3.amazonaws.com/'
VARIANTE = 'KYDON führt diese Messvariante nicht.'
KLUMPEN_FEHLT = 'Die Intervalle sind zu schmal, weil Schule oder Verein in der Datei fehlt.'
SEKUNDEN_FEHLEN = ('Fehler in der Quelle: Zeiten mit 10, 20, 30, 40 oder 50 Sekunden kommen nie vor, 1 bis 5 Sekunden mehr als doppelt so oft wie üblich. '
                   'Vermutlich wurde aus 4:10 beim Speichern 4:01; nicht rückrechenbar.')
KEIN_LEISTUNGSSPORT = 'Kein Vergleich für Kampfsportler oder Leistungssportler.'
SCHRITT = {'cm': 0.1, 'm': 0.01, 's': 0.01, 'kg': 0.1}
MEHRERE = []
# Unabhängige Prüfung, PRUEFUNG.md §6
MESSBRUCH = ('Die Saison 2005/06 stammt offenbar aus einem anderen Messverfahren, und auch später springen die Werte zwischen Testterminen.',
             'KYDON kann die Altersklassen eines Verbands nicht zuordnen.')
# Calero-Morales u. a. 2024, Tabelle 1: P25, Median, P75
GEDRUCKT = {('w', '13_14'): (22, 26, 32), ('w', '15_16'): (22.9, 28, 33), ('m', '13_14'): (23, 30, 37), ('m', '15_16'): (27.65, 39, 47)}


def median(werte):
    return g.quantil(sorted(werte), 0.5)


def tabelle(pfad, blatt):
    """Zeilen als {Spaltenname: Text}; Leerzeichen am Rand der Namen entfallen."""
    zeilen = g.xlsx(pfad)[blatt]
    kopf = {i: n.strip() for i, n in zeilen[0].items()}
    return [{kopf[i]: w for i, w in z.items() if i in kopf} for z in zeilen[1:] if z]


class Rechnung:
    """Sammelt Gruppen, Ausschlüsse und Prüfrechnungen eines Datensatzes."""

    def __init__(self, kennung):
        self.kennung, self.gruppen, self.aus, self.proben = kennung, [], {}, []

    def innerhalb(self, x, unten, oben, name):
        if x is None:
            self.aus[f'{name}: ohne Wert'] = self.aus.get(f'{name}: ohne Wert', 0) + 1
            return False
        if not unten <= x <= oben:
            self.aus[f'{name}: ausserhalb der Grenzen'] = self.aus.get(f'{name}: ausserhalb der Grenzen', 0) + 1
            return False
        return True

    def gruppe(self, test, werte, *, ge, einheit, bedingungen, kennzahl, passung='variante', grund=VARIANTE, alter=(None, None),
               klasse=None, schritt=None, besser=None, **mehr):
        merkmale = {'altersklasse': klasse} if klasse else {}
        merkmale.update(mehr.pop('merkmale', {}))
        x = g.gruppe(werte, schritt=schritt or SCHRITT[einheit], schluessel=f'{self.kennung}|{test}|{ge}|{alter[0]}|{klasse}', test=test,
                     passung=passung, bedingungen=bedingungen, kennzahl=kennzahl, einheit=einheit,
                     besser=besser or ('niedrig' if test.startswith('sprint') else 'hoch'), geschlecht=ge, alter_von=alter[0], alter_bis=alter[1],
                     merkmale=merkmale, **mehr)
        gruende = [grund] if grund else []
        if x['n'] < g.MINDEST_ANZEIGE:
            gruende.append('Zu wenige Personen.')
        x['zurueck_grund'] = ' '.join(gruende) or g.AUSSTEHEND
        x['_werte'] = sorted(werte)
        self.gruppen.append(x)
        return x

    def probe(self, x, art, werte, grenze, prozente=(50,), gegen=None):
        """Weicht ein Perzentil um mehr als die Grenze ab, wird die Gruppe zurückgestellt."""
        haupt = x['_werte']
        basis = sorted(gegen) if gegen is not None else haupt
        neu = sorted(werte)
        ab = {p: abs(g.quantil(neu, p / 100) - g.quantil(basis, p / 100)) / g.quantil(haupt, p / 100) for p in prozente}
        p = max(ab, key=ab.get)
        verletzt = ab[p] >= grenze if gegen is not None else ab[p] > grenze
        self.proben.append({'test': x['test'], 'geschlecht': x['geschlecht'], 'alter_von': x['alter_von'], **x['merkmale'], 'art': art,
                            'n': len(neu), 'median': round(median(neu), 4), 'groesste_abweichung_prozent': round(100 * ab[p], 2),
                            'grenze_prozent': 100 * grenze, 'verletzt': verletzt})
        if verletzt:
            text = f'Prüfrechnung «{art}» weicht um {100 * ab[p]:.1f} % ab (Grenze {100 * grenze:.0f} %).'.replace('.', ',', 1)
            alt = x['zurueck_grund']
            x['zurueck_grund'] = text if alt == g.AUSSTEHEND else f'{alt} {text}'

    def fertig(self, zuschreibung, auswahl):
        for x in self.gruppen:
            x.pop('_werte')
        e = g.ergebnis(self.kennung, art='empirisch',
                       zuschreibung=zuschreibung + ' Eigene Auswertung durch KYDON. Lizenz: https://creativecommons.org/licenses/by/4.0/',
                       lizenz='CC-BY-4.0', auswahl=auswahl,
                       ausschluesse=[{'grund': k, 'zeilen': v} for k, v in self.aus.items()], gruppen=self.gruppen)
        e['pruefrechnungen'] = self.proben
        return e


def zu_ungenau(x):
    """Halbes Intervall über 15 % der Mitte: kein Wert (Nachtrag 12 und 14)."""
    if x.get('orientierung'):
        mitte, (u, o) = x['orientierung']['median'], x['orientierung']['ki95']
    elif x['p50'] is not None:
        mitte, (u, o) = x['p50'], x['ki95']['p50']
    else:
        return
    if (o - u) / 2 > 0.15 * abs(mitte):
        text = 'Zu unsicher: Das halbe Intervall liegt über 15 % der Mitte.'
        x['zurueck_grund'] = text if x['zurueck_grund'] == g.AUSSTEHEND else f"{x['zurueck_grund']} {text}"


def datensatz(kennung, dateien, **mehr):
    def eintragen(f):
        d = {'id': kennung, 'dateien': [dict(zip(('name', 'url', 'sha256'), x)) for x in dateien], **mehr}
        MEHRERE.append(SimpleNamespace(DATENSATZ=d, rechnen=lambda ordner: f(ordner, d, Rechnung(kennung))))
        return f
    return eintragen


@datensatz('sprung-untrainiert-17298', [('peerj-12-17298-s001.zip', PMC + 'PMC11188930.1/peerj-12-17298-s001.zip',
                                         'ad20e31cf9cc40c63adb8faa65b0c7c5211a6aa12b6096275124743e6a733780')])
def ecuador(ordner, d, r):
    with zipfile.ZipFile(g.datei(ordner, d)) as z:
        s = spss.lesen(z.read('Percentiles-Gender/jumpData.sav'))
    for ge, kurz, oben in (('w', 'FEM', 60), ('m', 'MAS', 70)):
        for paar, code, jahr in (('13_14', 1, 13), ('13_14', 2, 14), ('15_16', 3, 15), ('15_16', 4, 16)):
            werte = [x for x, c in zip(s[f'{kurz}.Jump.{paar}'], s[f'{kurz}.Strata.{paar}']) if c == code and r.innerhalb(x, 5, 120, 'Sprung')]
            x = r.gruppe('vertical_jump_reach', werte, ge=ge, einheit='cm', kennzahl='sprunghoehe', alter=(jahr, jahr),
                         grund='Erhebungszeitraum nicht genannt; Anlauf nicht beschrieben.',
                         bedingungen=['An der Wand gemessen: Differenz zwischen Reichhöhe und Sprunghöhe.',
                                      'Mit Arm- und Beinschwung, bester von drei Versuchen; ein Anlauf ist nicht erwähnt.', KLUMPEN_FEHLT])
            r.probe(x, 'ohne kaum glaubhafte Höhen', [w for w in werte if 10 <= w <= oben], 0.02,
                    [p for p in (10, 25, 50, 75, 90) if x[f'p{p}'] is not None])
    for ge, kurz in (('w', 'FEM'), ('m', 'MAS')):
        for paar in ('13_14', '15_16'):
            s_ = sorted(x for x in s[f'{kurz}.Jump.{paar}'] if x is not None)
            r.proben.append({'test': 'vertical_jump_reach', 'geschlecht': ge, 'altersgruppe': paar.replace('_', '–'), 'art': 'Vergleich mit dem Artikel',
                             'n': len(s_), **{f'p{p}': [round(g.quantil(s_, p / 100), 2), a] for p, a in zip((25, 50, 75), GEDRUCKT[ge, paar])},
                             'verletzt': any(abs(g.quantil(s_, p / 100) - a) > 1 for p, a in zip((25, 50, 75), GEDRUCKT[ge, paar]))})
    return r.fertig('Calero-Morales S. et al. (2024): Pedagogical control scales of vertical jumping performance in untrained adolescents '
                    '(13–16 years): research by strata. PeerJ 12:e17298, doi 10.7717/peerj.17298.',
                    'Verglichen wird mit Schülerinnen und Schülern aus Ecuador, die nicht systematisch trainieren.')


@datensatz('laas-fussball-laengsschnitt-15542515', [('Study data.xlsx', 'https://zenodo.org/api/records/15542515/files/Study%20data.xlsx/content',
                                                     'da8d8416ba52cc89814c0c84f8beb5c0ba0d71d991ba1d9fa59f2a94e41eb85d')], ordner='fussball-laengs-15542515')
def schottland(ordner, d, r):
    alle = tabelle(g.datei(ordner, d), 'Seasonal Test Data')
    alle = [z for z in alle if z.get('AgeGroup') and z.get('SubjectId')]
    # Zahlen als Zahl ordnen; die Sortierung ist stabil, also entscheidet zuletzt die Zeilenfolge.
    alle.sort(key=lambda z: (z['Season'], g.zahl(z['TestSeason']) or 0, z['TestSeason'], g.zahl(z['TestNUmberInSeason'])))

    def auswahl(zeilen, klasse):
        erste, letzte = {}, {}
        for z in zeilen:
            if 'U' + z['AgeGroup'] == klasse:
                erste.setdefault(z['SubjectId'], z)
                letzte[z['SubjectId']] = z
        return list(erste.values()), list(letzte.values())

    def rechne(test, spalte, zeilen, **mehr):
        for klasse in ('U11', 'U12', 'U13', 'U14', 'U15', 'U17'):
            erste, letzte = auswahl(zeilen, klasse)
            w = [g.zahl(z[spalte]) for z in erste]
            x = r.gruppe(test, w, ge='m', klasse=klasse, **mehr)
            frueh = [g.zahl(z[spalte]) for z in erste if z['Season'] < '2010-2011']
            spaet = [g.zahl(z[spalte]) for z in erste if z['Season'] > '2010-2011']
            r.probe(x, 'Zeithälften', spaet, 0.05, gegen=frueh)
            r.probe(x, 'letzter statt erster Test', [g.zahl(z[spalte]) for z in letzte], 0.05)
    rechne('countermovement_jump', 'CMJwithoutArms', [z for z in alle if r.innerhalb(g.zahl(z.get('CMJwithoutArms')), 5, 120, 'CMJ')],
           einheit='cm', kennzahl='sprunghoehe', passung='nicht', grund=MESSBRUCH[0],
           bedingungen=['Mit optischem System (Infrarot-Sprungmatte) gemessen.', 'Hände an der Hüfte, Tiefe frei gewählt, bester von drei Sprüngen.',
                        'Ein einziger Verein, 2005 bis 2016.',
                        'Altersklassen nach Stichtag 1. Januar; ' + MESSBRUCH[1]])
    sprint = []
    for z in alle:
        t5, t10, t20 = (g.zahl(z.get(k)) for k in ('5mbest', '10mbest', '20mbest'))
        if t10 is not None and t20 is not None and ((t5 is not None and t5 >= t10) or t10 >= t20 or t10 < 1.5 or t20 - t10 < 1.0):
            t10 = -1  # Widerspruch oder schneller als Weltklasse
        if t20 is None:
            t10 = None
        z['t'] = t10
        if r.innerhalb(t10, 0, 99, 'Sprint'):
            sprint.append(z)
    for test, spalte in (('sprint_10m', '10mbest'), ('sprint_20m', '20mbest')):
        rechne(test, spalte, sprint, einheit='s', kennzahl='zeit',
               bedingungen=['Start aus dem Stand 1 m hinter der ersten Lichtschranke, schnellster von drei Läufen, Halle.', 'Ein einziger Verein, 2005 bis 2016.'])
    return r.fertig('Laas M. (2025): The longitudinal correlation between short sprint and counter movement jump performance in youth male '
                    'soccer players. Datensatz, Zenodo, doi 10.5281/zenodo.15542515.',
                    'Verglichen wird mit Jungen aus der Nachwuchsakademie eines schottischen Profivereins. Sie wurden für den Fussball ausgewählt '
                    'und sind eher früh im Jahr geboren.')


@datensatz('kroatien-u15-327878', [('pone.0327878.s001.xlsx', PMC + 'PMC12258587.1/pone.0327878.s001.xlsx',
                                    '3d1f90de74f250cb43003685ad3842e8d16aecaf37fa236d626229fca96b592c')])
def kroatien(ordner, d, r):
    alle = tabelle(g.datei(ordner, d), 'doktorat')
    wenige = 'Nur sechs Vereine; die Intervalle sind unsicher.'
    lauf = [z for z in alle if None not in (t := [g.zahl(z.get(f'T{m}m-uk')) for m in (5, 10, 20, 30)]) and t[0] < t[1] < t[2] < t[3]]
    r.aus['Sprint: Zeiten fehlen oder steigen nicht'] = len(alle) - len(lauf)
    for test, spalte, zeilen, grenzen, mehr in (
            ('vertical_jump_reach', 'Sargent test', alle, (5, 120), dict(einheit='cm', schritt=1, kennzahl='sprunghoehe', bedingungen=[
                'An der Wand gemessen, beidbeiniger Absprung, bester von drei.', 'Armschwung und Anlauf nennt die Quelle nicht.', wenige])),
            *[(f'sprint_{m}m', f'T{m}m-uk', lauf, (0, 99), dict(einheit='s', kennzahl='zeit', bedingungen=[
                'Start 0,5 m hinter der Lichtschranke, schnellster von drei Läufen; die Starthaltung nennt die Quelle nicht.', wenige])) for m in (10, 20, 30)],
            ('standing_broad_jump', 'Standing long jump', alle, (0.5, 3.8), dict(einheit='m', kennzahl='sprungweite', bedingungen=[
                'Bester von drei Versuchen; Messpunkt und Armschwung nennt die Quelle nicht.', wenige]))):
        teil = [(z['Club'], w) for z in zeilen if r.innerhalb(w := g.zahl(z.get(spalte)), *grenzen, spalte)]
        x = r.gruppe(test, [w for _, w in teil], ge='m', klasse='U15', einheiten=[c for c, _ in teil], **mehr)
        namen = [c for c, _ in teil]
        gross = max(sorted(set(namen)), key=namen.count)
        r.probe(x, 'ohne den grössten Verein', [w for c, w in teil if c != gross], 0.05)
    return r.fertig('Rađa A. et al. (2025): Relative age effect, morphological status and physical performance of U-15 Croatian football '
                    'players. PLOS ONE, doi 10.1371/journal.pone.0327878.',
                    'Verglichen wird mit Fussballern der U15 aus Vereinen in Dalmatien, die regelmässig trainieren. Es ist keine Zufallsauswahl.')


@datensatz('fussball-elite-pmc9080430', [('peerj-10-13282-s001.xlsx', PMC + 'PMC9080430.1/peerj-10-13282-s001.xlsx',
                                          'f6253a0695bda9d9b5a8db4a45ae3f1cb07b8a8ff2495f03b43431c232e3952a')])
def fussballschulen(ordner, d, r):
    alle = tabelle(g.datei(ordner, d), 'Sheet1')
    lauf = [z for z in alle if None not in (t := [g.zahl(z.get(k)) for k in ('10m', '30m')]) and t[0] < t[1]]
    r.aus['Sprint: Zeiten fehlen oder widersprechen sich'] = len(alle) - len(lauf)
    for test, spalte in (('sprint_10m', '10m'), ('sprint_30m', '30m')):
        r.gruppe(test, [g.zahl(z[spalte]) for z in lauf], ge='m', alter=(12, 15), einheit='s', kennzahl='zeit',
                 bedingungen=['Start 0,5 m hinter der Lichtschranke, besserer von zwei Läufen.', KLUMPEN_FEHLT])
    r.gruppe('standing_broad_jump', [w for z in alle if r.innerhalb(w := teile(z.get('SLJ')), 0.5, 3.8, 'Weitsprung')], ge='m', alter=(12, 15),
             einheit='m', kennzahl='sprungweite', bedingungen=['Bis zur nächsten Ferse, besserer von zwei Versuchen.', KLUMPEN_FEHLT])
    return r.fertig('Yang S., Chen H. (2022): Physical characteristics of elite youth male football players aged 13–15 are based upon '
                    'biological maturity. PeerJ 10:e13282, doi 10.7717/peerj.13282.',
                    'Verglichen wird mit ausgewählten Nachwuchsfussballern aus drei chinesischen Fussballschulen, 12,9 bis 15,9 Jahre alt, ohne Torhüter.')


def teile(text):
    """Zentimeter in Meter."""
    x = g.zahl(text)
    return None if x is None else x / 100


@datensatz('irland-plank-235293', [('pone.0235293.s001.sav', PMC + 'PMC7323969.1/pone.0235293.s001.sav',
                                    'd96fe186cf7ee49cc9ed547ce55c12996c674300907f3c60f32bccc90573636f')])
def irland(ordner, d, r):
    s = spss.lesen(g.datei(ordner, d).read_bytes())
    zeilen = [z for z in zip(s['Gender'], s['Age'], s['School_Number'], s['Plank_Hold'], s['SBJ']) if z[1] is not None and 13 <= z[1] < 14]
    r.aus['nicht 13 Jahre alt'] = len(s['Age']) - len(zeilen)
    for code, ge in ((1, 'm'), (2, 'w')):
        teil = [z for z in zeilen if z[0] == code]
        ohne = [z for z in teil if z[3] not in (None, 999)]
        kern = [z for z in ohne if z[3] > 0]
        r.aus[f'Unterarmstütz {ge}: ohne Wert'] = len(teil) - len(ohne)
        r.aus[f'Unterarmstütz {ge}: 0 s, Haltung nicht erreicht'] = len(ohne) - len(kern)
        x = r.gruppe('plank_hold', [z[3] for z in kern], ge=ge, alter=(13, 13), einheit='s', schritt=1, kennzahl='haltezeit',
                     einheiten=[z[2] for z in kern], bedingungen=['Unterarme und Zehen; eine Korrektur der Haltung war erlaubt, Ende bei der zweiten Abweichung.'])
        x['bedingungen'].append('Auffällig viele Werte bei genau 180 s; womöglich haben einzelne Schulen dort beendet.')
        x['zurueck_grund'] += ' Häufung bei 180 s ungeklärt; P75, P90 und P95 sind nicht belastbar.'
        r.probe(x, 'mit den Werten von 0 s', [z[3] for z in ohne], 0.02)
        weit = [z for z in teil if r.innerhalb(None if z[4] == 999 else z[4], 0.5, 3.8, 'Weitsprung')]
        r.gruppe('standing_broad_jump', [z[4] for z in weit], ge=ge, alter=(13, 13), einheit='m', kennzahl='sprungweite',
                 einheiten=[z[2] for z in weit], bedingungen=['Von den Zehen bis zur Ferse, besserer von zwei Versuchen nach drei Proben.'])
    return r.fertig('O’Keeffe B. T. et al. (2020): Profiling the health-related physical fitness of Irish adolescents: A school-level '
                    'sociodemographic divide. PLOS ONE, doi 10.1371/journal.pone.0235293.',
                    'Verglichen wird mit 13-Jährigen aus 20 zufällig gezogenen Schulen im Mittleren Westen und Südwesten Irlands, nicht mit Sportlern. Die Teilnahme war freiwillig.')


@datensatz('china-studierende-20293', [('peerj-13-20293-s002.xlsx', PMC + 'PMC12554305.1/peerj-13-20293-s002.xlsx',
                                        '93b665a82dfab434eaf1f2980ab6ab68f036c5536524c788f698d43eb3bfafb5')])
def studierende_china(ordner, d, r):
    blaetter = {}
    pfad = g.datei(ordner, d)
    for blatt in ('Y2019', 'Y2020', 'Y2021'):
        blaetter[blatt] = [(z.get('Gender', ''), g.zahl(z.get('Age')), teile(z.get('Standing long jump (cm)'))) for z in tabelle(pfad, blatt)]
    codes = sorted({z[0] for b in blaetter.values() for z in b})
    zu = {'Male': 'm', 'male': 'm', 'M': 'm', 'Female': 'w', 'female': 'w', 'F': 'w'}
    if set(codes) - set(zu) - {''}:
        raise ValueError(f'unbekannte Geschlechtscodes: {codes}')

    def werte(blatt, ge, jahr, ab=0.5):
        return [w for c, a, w in blaetter[blatt] if zu.get(c) == ge and a is not None and jahr <= a < jahr + 1 and w is not None and ab < w <= 3.8]
    for ge, jahre in (('w', range(18, 23)), ('m', range(18, 23))):
        for jahr in jahre:
            x = r.gruppe('standing_broad_jump', werte('Y2019', ge, jahr), ge=ge, alter=(jahr, jahr), einheit='m', kennzahl='sprungweite',
                         bedingungen=['Elektronische Matte, bis zur nächsten Ferse, besserer von zwei Versuchen.', 'Die Intervalle sind zu schmal, weil der Kurs in der Datei fehlt.'])
            for blatt in ('Y2020', 'Y2021'):
                r.probe(x, f'Jahrgang {blatt[1:]}', werte(blatt, ge, jahr), 0.02)
            r.probe(x, 'mit Einträgen von 50 cm und weniger', werte('Y2019', ge, jahr, ab=0), 0.02)
    laeufe = {}
    for blatt in ('Y2019', 'Y2020', 'Y2021'):  # Nachtrag 14
        alle = [z for z in tabelle(pfad, blatt) if zu.get(z.get('Gender', '')) == 'm']
        einmal = list({tuple(sorted(z.items())): z for z in alle}.values())
        laeufe[blatt] = [(g.zahl(z.get('Age')), g.zahl(z.get('1000 m(s)'))) for z in einmal]
        if blatt == 'Y2019':
            r.aus['1000 m 2019: vollständig gleiche Zeile'] = len(alle) - len(einmal)
            r.aus['1000 m 2019: ohne Wert oder nicht zwischen 140 und 600 s'] = sum(w is None or not 140 <= w <= 600 for _, w in laeufe[blatt])

    def zeiten(blatt, jahr):
        return [w for a, w in laeufe[blatt] if a == jahr and w is not None and 140 <= w <= 600]
    for jahr in range(18, 23):
        x = r.gruppe('run_1000m', zeiten('Y2019', jahr), ge='m', alter=(jahr, jahr), einheit='s', schritt=1, kennzahl='zeit', besser='niedrig', grund=SEKUNDEN_FEHLEN,
                     bedingungen=['Studierende in China, Pflichttest, keine Sportler.', 'Gemessen im Oktober 2019; in ganzen Sekunden.',
                                  'Die Intervalle sind zu schmal, weil der Kurs in der Datei fehlt.', KEIN_LEISTUNGSSPORT])
        for blatt in ('Y2020', 'Y2021'):
            r.probe(x, f'Jahrgang {blatt[1:]}', zeiten(blatt, jahr), 0.02)
    r.aus['Weitsprung 2019: ohne Wert, höchstens 0,50 m oder über 3,80 m'] = sum(w is None or not 0.5 < w <= 3.8 for _, _, w in blaetter['Y2019'])
    return r.fertig('Sun J., Qiao B., Lin C. (2025): The profound impact of COVID-19 on college students’ physical fitness. PeerJ 13:e20293, doi 10.7717/peerj.20293.',
                    'Verglichen wird mit Studierenden einer medizinischen Fachhochschule in Wenzhou (China) im jährlichen Pflichttest, nicht mit Sportlern.')


@datensatz('rugby-league-u15-155047', [('pone.0155047.s001.xlsx', PMC + 'PMC4880304.1/pone.0155047.s001.xlsx',
                                        'dd60c8c3b6a9f80b386d518102842d1abf78e5d46d7ec287bb556bea443ed2c9'),
                                       ('pone.0155047.s002.xlsx', PMC + 'PMC4880304.1/pone.0155047.s002.xlsx',
                                        'dfa133374830a636d352066588f741ac79cfb18045f21b84473f7fae3a066143')])
def rugby(ordner, d, r):
    alle = []
    for i in (0, 1):
        pfad = g.datei(ordner, d, i)
        alle += tabelle(pfad, next(iter(g.xlsx(pfad))))
    zeit = 'Gemessen im Juli 2005 bis 2007; das Jahr fehlt in der Datei.'
    for test, spalte, grenzen, mehr in (
            ('countermovement_jump', 'Vertical Jump', (5, 120), dict(einheit='cm', schritt=1, kennzahl='sprunghoehe', bedingungen=[
                'Sprungmesser mit Gurt, Hände an der Hüfte, bester von drei.', zeit, KLUMPEN_FEHLT])),
            ('seated_med_ball_throw', 'Medicine Ball throw', (1, 20), dict(einheit='m', kennzahl='wurfweite', bedingungen=[
                '2-kg-Ball, Rücken an der Wand, gemessen ab der Wand, bester von drei.', zeit, KLUMPEN_FEHLT])),
            ('sprint_10m', '10 m Sprint', (1.5, 99), dict(einheit='s', kennzahl='zeit', bedingungen=[
                'Bester von drei Läufen; den Startabstand nennt die Quelle nicht.', zeit, KLUMPEN_FEHLT]))):
        r.gruppe(test, [w for z in alle if r.innerhalb(w := g.zahl(z.get(spalte)), *grenzen, spalte)], ge='m', klasse='U15', **mehr)
    return r.fertig('Till K. et al. (2016): Identifying Talent in Youth Sport: A Novel Methodology Using Higher-Dimensional Analysis. '
                    'PLOS ONE, doi 10.1371/journal.pone.0155047.',
                    'Verglichen wird mit Jungen, die für ein englisches Förderprogramm im Rugby League ausgewählt wurden, gemessen 2005 bis 2007.')
