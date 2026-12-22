#!/usr/bin/env python3
"""Baut Fehler in Kopien der Wertedateien ein und verlangt, dass pruefe.py jeden meldet.

Aufruf:  python3 -I scripts/referenzdb/bewegung/negativproben.py
Ändert nichts im Repository. Endet mit Code 1, wenn eine Probe still bleibt oder der unveränderte Bestand Fehler meldet.
"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
PRUEFE = Path(__file__).with_name('pruefe.py')
WEG = object()
TKD, BOX, VAL, TENNIS = 'bw-taekwondo-iran-ttest', 'bw-boxen-jugend-mexiko', 'bw-sportstudierende-valencia', 'bw-schulter-tennis-jugend'
YB = 'bw-y-balance-kader'

# Datei, geänderte Felder der ersten gezeigten Gruppe, erwartete Meldung
PROBEN = [
    (BOX, {'zeigen_alter': [16, 15]}, 'zeigen_alter verdreht'),
    (BOX, {'zeigen_alter': '15'}, 'zeigen_alter ist keine Liste'),
    (BOX, {'zeigen_alter': None}, 'zeigen_alter ist keine Liste'),
    (BOX, {'zeigen_alter': [None, None]}, 'zeigen_alter ist keine Liste'),
    (BOX, {'zeigen_alter': WEG}, 'ohne Altersgrenze'),
    (BOX, {'zeigen_alter': [-5, 17]}, 'kein mögliches Alter'),
    (BOX, {'zeigen_alter': [0, 150]}, 'kein mögliches Alter'),
    (BOX, {'zeigen_alter': [10, None]}, 'beide Grenzen'),
    (BOX, {'zeigen_alter': [None, 17]}, 'beide Grenzen'),
    (YB, {'beobachtungswert': WEG}, 'beobachtungswert fehlt'),
    (YB, {'beobachtungswert': False}, 'nur als true'),
    (TENNIS, {'beobachtungswert': WEG}, 'beobachtungswert fehlt'),
    (TKD, {'beobachtungswert': True}, 'der Test ist aber keiner'),
    (YB, {'merkmale': {'alter_mittel_sd': 'x'}}, 'ohne Altersgrenze'),
    (TENNIS, {'zeigen_alter': WEG}, 'nur einer Altersgrenze'),
    (TENNIS, {'zeigen_alter': [5, 99]}, 'ausserhalb der Gruppe'),
    (TKD, {'zeigen_alter': [18, 20]}, 'nur bei publizierten'),
    (TKD, {'alter_von': 40}, 'Altersgrenzen verdreht'),
    (TKD, {'alter_von': -1}, 'kein mögliches Alter'),
    (TKD, {'alter_bis': 150}, 'kein mögliches Alter'),
    (TKD, {'alter_von': '18'}, 'kein mögliches Alter'),
    (TKD, {'alter_bis': None}, 'beide Altersgrenzen'),
    (VAL, {'alter_von': None, 'alter_bis': None}, 'beide Altersgrenzen'),
    (VAL, {'test': None}, 'ohne Test'),
    (BOX, {'test': WEG}, 'ohne Test'),
    (TKD, {'bedingungen': []}, 'ohne Bedingungen'),
    (TKD, {'bedingungen': WEG}, 'ohne Bedingungen'),
    (TKD, {'merkmale': WEG}, 'merkmale fehlt'),
    (TKD, {'einheit': WEG}, 'einheit fehlt'),
    (TKD, {'kennzahl': WEG}, 'kennzahl fehlt'),
    (TKD, {'zurueck_grund': 'x'}, 'zurückgehaltene Gruppe'),
    (TKD, {'passung': 'nicht'}, 'unpassender Test'),
    (TKD, {'geschlecht': 'alle'}, 'Geschlechter gemischt'),
    (TKD, {'orientierung': {'median': 20, 'ki95': [11, 12]}}, 'ausserhalb seines Intervalls'),
    (TKD, {'n': True}, 'n fehlt'),
    (TKD, {'n': 28}, 'nicht erlaubt'),
    (TKD, {'n': 60}, 'Block orientierung nur bei'),
    (TKD, {'bedingungen': 'ein Satz'}, 'keine Liste von Sätzen'),
    (TKD, {'merkmale': ['x']}, 'merkmale ist kein Objekt'),
    (TKD, {'publiziert_zeigen': 'median'}, 'nur bei publizierten'),
    (TKD, {'test': ['x']}, 'test ist kein Text'),
    (VAL, {'ki95': {'p25': None, 'p50': None, 'p75': None}}, 'Intervall zu p50 fehlt'),
    (VAL, {'ki95': [1, 2]}, 'nicht prüfbar'),
    (VAL, {'p50': '35'}, 'nicht prüfbar'),
    (VAL, {'p50': 99}, 'nicht steigend'),
    (VAL, {'n': 100}, 'unter der Mindestzahl'),
    (VAL, {'hausvorschlag': 'p5p95'}, 'nicht erlaubt'),
]


def lauf(wurzel):
    r = subprocess.run([sys.executable, '-I', str(PRUEFE), str(wurzel), str(REPO / 'src' / 'data')], capture_output=True, text=True)
    return r.returncode, [z for z in r.stdout.splitlines() if z.startswith('FEHLER')], r.stderr


def gezeigt(g):
    return (g.get('publiziert_zeigen') or g.get('hausvorschlag')) != 'keine'


def main():
    still = 0
    with tempfile.TemporaryDirectory() as ordner:
        wurzel = Path(ordner) / 'forschung' / 'referenzdb'
        shutil.copytree(REPO / 'docs' / 'forschung' / 'referenzdb', wurzel)
        shutil.copy(REPO / 'docs' / 'forschung' / 'teststatus.json', wurzel.parent)
        code, fehler, absturz = lauf(wurzel)
        if code or fehler or absturz:
            print('Bestand nicht fehlerfrei', *fehler, absturz, sep='\n')
            return 1

        def probe(datei, aendern, erwartet, name):
            pfad = wurzel / 'werte' / f'{datei}.json'
            alt = pfad.read_text(encoding='utf-8')
            w = json.loads(alt)
            aendern(w['gruppen'])
            pfad.write_text(json.dumps(w), encoding='utf-8')
            code, fehler, absturz = lauf(wurzel)
            pfad.write_text(alt, encoding='utf-8')
            gut = code == 1 and not absturz and any(erwartet in f for f in fehler)
            print('schlägt an' if gut else 'STILL     ', datei, name)
            return not gut

        for datei, felder, erwartet in PROBEN:
            def aendern(gruppen, felder=felder):
                g = next(g for g in gruppen if gezeigt(g))
                for k, v in felder.items():
                    if v is WEG:
                        g.pop(k)
                    else:
                        g[k] = v
            still += probe(datei, aendern, erwartet, {k: 'fehlt' if v is WEG else v for k, v in felder.items()})
        for zusatz in ({}, {'n': 34}, {'bedingungen': ['anders formuliert']}, {'alter_von': 20, 'alter_bis': 40}):
            still += probe(TKD, lambda gr, z=zusatz: gr.append({**gr[0], **z}), 'Gruppe doppelt', f'Gruppe doppelt {zusatz}')
        still += probe(TKD, lambda gr: gr.clear(), 'keine Gruppen', 'keine Gruppen')
        still += probe(TKD, lambda gr: gr.insert(0, None), 'nicht prüfbar', 'leerer Eintrag')
        pfad = wurzel / 'werte' / f'{TKD}.json'
        for inhalt in (b'', b'{', b'\xff\xfe', b'{}', None):  # defekte oder fehlende Datei
            pfad.write_bytes(inhalt) if inhalt is not None else pfad.unlink()
            code, fehler, absturz = lauf(wurzel)
            gut = code == 1 and not absturz and any('nicht prüfbar' in f for f in fehler)
            still += not gut
            print('schlägt an' if gut else 'STILL     ', TKD, 'Dateiinhalt', inhalt)
    print(f'{len(PROBEN) + 11} Proben, {still} still')
    return 1 if still else 0


if __name__ == '__main__':
    sys.exit(main())
