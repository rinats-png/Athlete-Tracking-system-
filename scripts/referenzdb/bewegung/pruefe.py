#!/usr/bin/env python3
"""Prüft Verzeichnis und Gruppenwerte des Teils Bewegung gegen SCHEMA.md und STATISTIKPLAN.md.

Aufruf:  python3 -I scripts/referenzdb/bewegung/pruefe.py docs/forschung/referenzdb [src/data]
Nur Standardbibliothek, kein Netz. Endet mit Code 1, sobald etwas nicht stimmt.
"""
import json
import re
import sys
from pathlib import Path

PFLICHT = ['id', 'titel', 'paket_nr', 'feld', 'art', 'quelle', 'doi', 'url', 'version', 'abruf', 'lizenz', 'lizenz_fundstelle',
           'lizenz_urteil', 'dateien', 'zeilen', 'personen', 'messungen_verwertbar', 'entscheidung', 'grund', 'tests', 'werte',
           'geprueft_von']
ERLAUBT = {
    'art': {'datensatz', 'supplement', 'code', 'rangliste', 'publikation', 'dienst'},
    'lizenz_urteil': {'frei', 'ausgeschlossen', 'ungeklaert'},
    'entscheidung': {'verwendet', 'geladen_nicht_verwendet', 'lizenz_ausgeschlossen', 'fachlich_ausgeschlossen', 'keine_daten',
                     'nicht_erreichbar', 'betreiber', 'offen'},
    'geprueft_von': {'ki_einfach', 'ki_doppelt', 'ki_doppelt_und_unabhaengig'},
}
PERZENTILE = ['p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95']
MINDEST = {'p50': 50, 'p25': 120, 'p75': 120, 'p10': 200, 'p90': 200, 'p5': 400, 'p95': 400}
MAIL = re.compile(r'[\w.+-]+@[\w-]+\.[a-z]{2,}', re.I)


def pruefe_eintrag(e):
    ort = e.get('id', '?')
    for feld in PFLICHT:
        if feld not in e:
            yield f'{ort}: Feld {feld} fehlt'
    if not re.fullmatch(r'bw-[a-z0-9-]+', ort):
        yield f'{ort}: Id nicht in der Form bw-…'
    for feld, werte in ERLAUBT.items():
        if e.get(feld) not in werte:
            yield f'{ort}: {feld} = {e.get(feld)!r}'
    if e.get('entscheidung') == 'verwendet' and (e.get('lizenz_urteil') != 'frei' or not e.get('werte')):
        yield f'{ort}: verwendet ohne freie Lizenz oder ohne Werte'
    if e.get('werte') and e.get('entscheidung') != 'verwendet':
        yield f'{ort}: Werte vorhanden, aber nicht verwendet'
    if not e.get('grund'):
        yield f'{ort}: Grund fehlt'
    for d in e.get('dateien') or []:
        if not re.fullmatch(r'[0-9a-f]{64}', d.get('sha256') or '') or not d.get('bytes'):
            yield f"{ort}: Prüfsumme oder Grösse fehlt bei {d.get('name')}"


def pruefe_gruppe(ort, g, art, tests, wartet=False):
    n = g.get('n')
    if not isinstance(n, int) or n < 1:
        yield f'{ort}: n fehlt'
        return
    if g.get('test') is not None and tests and g['test'] not in tests:
        yield f"{ort}: Test {g['test']} nicht im Katalog"
    if g.get('passung') not in {'direkt', 'variante', 'wettkampffeld', 'nicht'}:
        yield f'{ort}: Passung ungültig'
    if g.get('geschlecht') not in {'m', 'w', 'alle'} or g.get('besser') not in {'hoch', 'niedrig'}:
        yield f'{ort}: Geschlecht oder Richtung ungültig'
    if g.get('n_art') not in {'personen', 'messungen'}:
        yield f'{ort}: n_art ungültig'
    kurve = [(p, g[p]) for p in PERZENTILE if g.get(p) is not None]
    if [w for _, w in kurve] != sorted(w for _, w in kurve):
        yield f'{ort}: Perzentile nicht steigend'
    if art == 'empirisch':
        for p, _ in kurve:
            if n < MINDEST[p]:
                yield f'{ort}: {p} bei n = {n} unter der Mindestzahl'
            if p not in (g.get('ki95') or {}):
                yield f'{ort}: Intervall zu {p} fehlt'
    elif not g.get('fundstelle'):
        yield f'{ort}: Fundstelle fehlt'
    if art == 'publiziert':
        zeigen = g.get('publiziert_zeigen')
        if zeigen not in {'keine', 'orientierung', 'quartile', 'p10p90'} or 'hausvorschlag' in g:
            yield f'{ort}: publiziert_zeigen fehlt oder hausvorschlag steht noch da'
        if n < {'quartile': 120, 'p10p90': 400}.get(zeigen, 1) or (zeigen in {'quartile', 'p10p90'} and g.get('p50') is None):
            yield f'{ort}: publiziert_zeigen = {zeigen} bei n = {n} nicht erlaubt'
        if wartet and zeigen != 'keine':
            yield f'{ort}: wartende Gruppe darf nichts zeigen'
    if not kurve and g.get('mittel') is None and not g.get('perzentile') and not (art == 'empirisch' and n < MINDEST['p50']):
        yield f'{ort}: Gruppe ohne Wert'


def main(wurzel, quellcode):
    fehler, gruppen = [], 0
    tests = set()
    if quellcode:
        tests |= {t['test'] for t in json.loads((wurzel.parent / 'teststatus.json').read_text(encoding='utf-8'))}
        tests |= set(re.findall(r"\bkey: '([a-z0-9_]+)'", (quellcode / 'observations.ts').read_text(encoding='utf-8')))
    eintraege = json.loads((wurzel / 'verzeichnis-bewegung.json').read_text(encoding='utf-8'))['eintraege']
    ids = [e.get('id') for e in eintraege]
    andere = wurzel / 'verzeichnis.json'
    if andere.exists():
        ids += [e.get('id') for e in json.loads(andere.read_text(encoding='utf-8'))['eintraege']]
    nummern = [e['paket_nr'] for e in eintraege if e.get('paket_nr') is not None]
    if len(set(ids)) != len(ids) or len(set(nummern)) != len(nummern):
        fehler.append('Id oder Listennummer doppelt')
    for e in eintraege:
        fehler += pruefe_eintrag(e)
        for t in e.get('tests') or []:
            if tests and t not in tests:
                fehler.append(f"{e['id']}: Test {t} nicht im Katalog")
        for name in e.get('werte') or []:
            w = json.loads((wurzel / 'werte' / name).read_text(encoding='utf-8'))
            if w.get('datensatz') != e['id'] or w.get('art') not in {'empirisch', 'modelliert', 'publiziert'}:
                fehler.append(f'{name}: Datensatz oder Art ungültig')
            if not w.get('zuschreibung') or not w.get('auswahl') or w.get('lizenz') != e['lizenz']:
                fehler.append(f'{name}: Zuschreibung, Auswahl oder Lizenz fehlt oder weicht ab')
            for i, g in enumerate(w['gruppen'], 1):
                gruppen += 1
                fehler += pruefe_gruppe(f'{name}#{i}', g, w['art'], tests)
    for pfad in sorted((wurzel / 'wartend').glob('bw-*.json')):
        w = json.loads(pfad.read_text(encoding='utf-8'))
        for i, g in enumerate(w['gruppen'], 1):
            fehler += pruefe_gruppe(f'wartend/{pfad.name}#{i}', g, w['art'], tests, wartet=True)
    for pfad in [wurzel / 'verzeichnis-bewegung.json', *(wurzel / 'wartend').glob('bw-*'), *(wurzel / 'werte').glob('bw-*')]:
        if MAIL.search(pfad.read_text(encoding='utf-8')):
            fehler.append(f'{pfad.name}: E-Mail-Adresse enthalten')
    print(f'{len(eintraege)} Einträge, davon {len(nummern)} aus der Projektliste; {gruppen} Gruppen; {len(tests)} bekannte Kennungen')
    for f in fehler:
        print('FEHLER', f)
    return 1 if fehler else 0


if __name__ == '__main__':
    sys.exit(main(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None))
