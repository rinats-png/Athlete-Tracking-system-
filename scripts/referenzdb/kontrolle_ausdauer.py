#!/usr/bin/env python3
"""Kontrollrechnung der Ausdauerdatensätze (Statistikplan §4–6, Nachträge 6 und 7).

Unabhängig von der ersten Rechnung; nur Standardbibliothek. Aufruf: python3 -I -B kontrolle_ausdauer.py
Ausgegeben werden nur Gruppenwerte, keine Einzelwerte. Die Spalte «Transcriber» wird nicht verwendet.
"""
import csv
import json
import math
import random
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

DATEN = Path('/home/user/forschungsdaten')
ZIEL = DATEN / 'kontrolle' / 'ausdauer.json'
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ZIEHUNGEN = 2000
STARTWERT = 7_314_159
STUFEN = ((50, (50,)), (120, (25, 75)), (200, (10, 90)), (400, (5, 95)))


def quantil(s, p):
    """Typ 7 auf sortierter Liste."""
    h = (len(s) - 1) * p / 100
    u = math.floor(h)
    o = min(u + 1, len(s) - 1)
    return s[u] + (h - u) * (s[o] - s[u])


def zahl(text):
    try:
        x = float(str(text).strip())
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def gruppe(datensatz, test, geschlecht, von, bis, werte, einheit, zurueck=None):
    s = sorted(werte)
    n = len(s)
    ps = sorted(p for mindest, liste in STUFEN if n >= mindest for p in liste)
    zufall = random.Random(f'{STARTWERT}|{datensatz}|{geschlecht}|{von}|{bis}')
    boot = {p: [] for p in ps}
    if ps:
        for _ in range(ZIEHUNGEN):
            z = sorted(zufall.choices(s, k=n))
            for p in ps:
                boot[p].append(quantil(z, p))
    perzentile = {}
    for p in ps:
        b = sorted(boot[p])
        perzentile[f'p{p}'] = {'wert': quantil(s, p), 'ki95': [quantil(b, 2.5), quantil(b, 97.5)]}
    # Nachtrag 6: Übergabe erst ab 120, P10/P90 erst ab 400.
    uebergabe = [f'p{p}' for p in ps if n >= 120 and (p not in (10, 90) or n >= 400)]
    if zurueck:
        uebergabe = []
    return {'datensatz': datensatz, 'test': test, 'geschlecht': geschlecht, 'alter_von': von,
            'alter_bis': bis, 'einheit': einheit, 'n': n, 'perzentile': perzentile,
            'uebergabe': uebergabe, 'zurueck_grund': zurueck or (None if n >= 120 else 'unter 120')}


def conte():
    pfad = DATEN / 'figshare-25139216' / 'Historical 1.5 Mile Field Test Times.csv'
    spalten = ('Semester', 'CRN.CLASS', 'Mode', 'Time (s)', 'M/F', 'Age', 'Classification', 'Year')
    zeilen = []
    with open(pfad, encoding='utf-8-sig', newline='') as f:
        leser = csv.reader(f)
        kopf = next(leser)
        stellen = [kopf.index(s) for s in spalten]  # SID und Transcriber bleiben draussen
        for roh in leser:
            zeilen.append(tuple(roh[i] for i in stellen))

    def auswahl(quelle, g, mit_alter=True):
        werte, treffer = [], []
        for z in quelle:
            d = dict(zip(spalten, z))
            jahr, alter, zeit = zahl(d['Year']), zahl(d['Age']), zahl(d['Time (s)'])
            if d['Mode'].strip() != 'R' or d['M/F'].strip() != g or jahr is None or jahr < 2010:
                continue
            if mit_alter and (alter is None or not 18 <= alter <= 24):
                continue
            if zeit is None:
                continue
            werte.append(zeit)
            treffer.append(z)
        return werte, treffer

    gruppen, proben = [], []
    for g, kurz in (('M', 'm'), ('F', 'w')):
        werte, treffer = auswahl(zeilen, g)
        haupt = quantil(sorted(werte), 50)
        einmal = list(dict.fromkeys(treffer))
        a, _ = auswahl(einmal, g)
        anzahl = {}
        for z in treffer:
            anzahl[z] = anzahl.get(z, 0) + 1
        a2, _ = auswahl([z for z in treffer if anzahl[z] == 1], g)  # andere Lesart
        b, _ = auswahl(zeilen, g, mit_alter=False)
        zurueck = None
        for name, w in (('a_doppelte_einmal', a), ('a2_doppelte_ganz_weg', a2), ('b_ohne_alter', b)):
            med = quantil(sorted(w), 50)
            abw = (med - haupt) / haupt * 100
            proben.append({'datensatz': 'conte-college-15-meilen', 'geschlecht': kurz, 'probe': name,
                           'n': len(w), 'median': med, 'abweichung_prozent': abw})
            if name != 'a2_doppelte_ganz_weg' and abs(abw) > 2:
                zurueck = 'Prüfrechnung weicht um mehr als 2 % ab'
        gruppen.append(gruppe('conte-college-15-meilen', 'run_1_5_mile', kurz, 18, 24, werte, 's', zurueck))
    return gruppen, proben


def xlsx(pfad):
    """Erstes Blatt als Liste von {Spaltenbuchstabe: Text}."""
    with zipfile.ZipFile(pfad) as z:
        texte = []
        if 'xl/sharedStrings.xml' in z.namelist():
            texte = [''.join(t.text or '' for t in si.iter(NS + 't'))
                     for si in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        blatt = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    aus = []
    for zeile in blatt.iter(NS + 'row'):
        d = {}
        for c in zeile.findall(NS + 'c'):
            spalte = re.match('[A-Z]+', c.get('r')).group()
            v, art = c.find(NS + 'v'), c.get('t')
            if art == 'inlineStr':
                d[spalte] = ''.join(t.text or '' for t in c.iter(NS + 't'))
            elif v is not None:
                d[spalte] = texte[int(v.text)] if art == 's' else v.text
        aus.append(d)
    return aus


def katalonien():
    zeilen = xlsx(DATEN / 'peerj-10365' / 'peerj-08-10365-s001.xlsx')
    kopf = zeilen[0]
    assert kopf['A'] == 'Gender' and kopf['B'].startswith('Final result') and kopf['C'] == 'Group'
    gruppen, proben = [], []
    for g, kurz in ((1, 'm'), (2, 'w')):
        def werte(zeitraeume):
            return [zahl(d.get('B')) for d in zeilen[1:]
                    if zahl(d.get('A')) == g and zahl(d.get('C')) in zeitraeume
                    and zahl(d.get('B')) is not None]
        # Die Datei hat keine Altersspalte; die Stichprobe ist laut Studie 15–16 Jahre alt.
        gruppen.append(gruppe('katalonien-20m-shuttle', 'beep_test_20m', kurz, 15, 16, werte((3, 4)), 'stufe'))
        alle = werte((1, 2, 3, 4))
        proben.append({'datensatz': 'katalonien-20m-shuttle', 'geschlecht': kurz,
                       'probe': 'alle_zeitraeume', 'n': len(alle), 'median': quantil(sorted(alle), 50)})
    return gruppen, proben


def rubin():
    zeilen = xlsx(DATEN / 'figshare-19945802' / 'Dataset_Figshare_reduced.xlsx')
    spalte = {name: s for s, name in zeilen[0].items()}
    gruppen = []
    for g, kurz in ((1, 'm'), (2, 'w')):
        for von, bis in ((12, 14), (15, 16), (17, 18)):
            werte = []
            for d in zeilen[1:]:
                alter = zahl(d.get(spalte['Age']))
                bahnen = zahl(d.get(spalte['20mSRT']))
                if zahl(d.get(spalte['Sex'])) == g and alter is not None and von <= alter < bis + 1 \
                        and bahnen is not None:
                    werte.append(bahnen)
            gruppen.append(gruppe('rubin-tschechien-fitness-jugend', 'beep_test_20m', kurz, von, bis,
                                  werte, 'bahnen', 'Variante (FitnessGram) fehlt in KYDON'))
    return gruppen, []


def main():
    gruppen, proben = [], []
    for rechnung in (conte, katalonien, rubin):
        g, p = rechnung()
        gruppen += g
        proben += p
    ZIEL.parent.mkdir(parents=True, exist_ok=True)
    ZIEL.write_text(json.dumps({'ziehungen': ZIEHUNGEN, 'startwert': STARTWERT, 'gruppen': gruppen,
                                'pruefrechnungen': proben}, ensure_ascii=False, indent=1) + '\n',
                    encoding='utf-8')
    for g in gruppen:
        print(g['datensatz'], g['geschlecht'], g['alter_von'], g['alter_bis'], 'n', g['n'],
              ' '.join(f"{k}={v['wert']!r} [{v['ki95'][0]:.3f};{v['ki95'][1]:.3f}]"
                       for k, v in g['perzentile'].items()), '|', g['zurueck_grund'])
    for p in proben:
        print(p)


if __name__ == '__main__':
    main()
