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
# Betreiberentscheid 22.12.2026; «orientierung» heisst ohne Note und Rang, unter 50 Personen mit Hinweis auf die kleine Stichprobe
ANZEIGE = {'keine': 1, 'orientierung': 30, 'median': 50, 'quartile': 120, 'p10p90': 200, 'p5p95': 400}
ALTER_MOEGLICH = range(3, 111)  # ausserhalb ist es ein Tippfehler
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


def pruefe_gruppe(ort, g, art, tests, gesperrt=False):
    n = g.get('n')
    if type(n) is not int or n < 1:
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
    for feld in ('kennzahl', 'einheit', 'merkmale'):
        if not g.get(feld) and not (gesperrt and feld == 'einheit'):  # wartet gerade auf die Einheit
            yield f'{ort}: {feld} fehlt'
    von, bis = g.get('alter_von'), g.get('alter_bis')
    if type(von) is int and type(bis) is int and von > bis:
        yield f'{ort}: Altersgrenzen verdreht'
    z = g.get('zeigen_alter')
    for feld, x in [('alter_von', von), ('alter_bis', bis), *(('zeigen_alter', x) for x in (z if isinstance(z, list) else []))]:
        if x is not None and (type(x) is not int or x not in ALTER_MOEGLICH):
            yield f'{ort}: {feld} = {x!r} ist kein mögliches Alter'
    if 'zeigen_alter' in g:
        if art != 'publiziert':
            yield f'{ort}: zeigen_alter nur bei publizierten Werten'
        elif not (isinstance(z, list) and len(z) == 2 and all(x is None or type(x) is int for x in z) and z != [None, None]):
            yield f'{ort}: zeigen_alter ist keine Liste [von, bis] in ganzen Jahren'
        elif any(x is not None and type(x) is not int for x in (von, bis)):
            pass  # schon gemeldet, Vergleich nicht möglich
        elif None not in z and z[0] > z[1]:
            yield f'{ort}: zeigen_alter verdreht'
        elif (von is not None and (z[0] is None or z[0] < von)) or (bis is not None and (z[1] is None or z[1] > bis)):
            yield f'{ort}: zeigen_alter ausserhalb der Gruppe'
    for mitte, (unten, oben) in [(g.get(p), i) for p, i in (g.get('ki95') or {}).items() if i] + [
            (o.get('median'), o['ki95']) for o in [g.get('orientierung') or {}] if o.get('ki95')]:
        if mitte is not None and not unten <= mitte <= oben:
            yield f'{ort}: Wert {mitte} liegt ausserhalb seines Intervalls'
    if g.get('orientierung') and not (art == 'empirisch' and 30 <= n < 50):
        yield f'{ort}: Block orientierung nur bei 30 bis 49 Personen'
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
        if 'hausvorschlag' in g:
            yield f'{ort}: hausvorschlag steht noch da'
    zeigen = g.get('publiziert_zeigen' if art == 'publiziert' else 'hausvorschlag')
    if zeigen not in ANZEIGE:
        yield f'{ort}: Anzeige {zeigen!r} ungültig'
        return
    if n < ANZEIGE[zeigen] or (zeigen != 'keine' and g.get('n_art') != 'personen'):
        yield f'{ort}: Anzeige {zeigen} bei n = {n} nicht erlaubt'
    if zeigen != 'keine':
        if not g.get('bedingungen'):
            yield f'{ort}: gezeigte Gruppe ohne Bedingungen'
        if not g.get('test'):
            yield f'{ort}: gezeigte Gruppe ohne Test'
        if art == 'empirisch' and (von is None or bis is None):
            yield f'{ort}: gezeigte empirische Gruppe braucht beide Altersgrenzen'
        if art == 'publiziert' and (von is None) != (bis is None) and 'zeigen_alter' not in g:
            yield f'{ort}: Gruppe mit nur einer Altersgrenze braucht zeigen_alter'
        if g.get('zurueck_grund'):
            yield f'{ort}: zurückgehaltene Gruppe darf nichts zeigen'
        if g.get('passung') == 'nicht':
            yield f'{ort}: unpassender Test darf nichts zeigen'
        if art == 'publiziert' and von is None and bis is None and 'zeigen_alter' not in g and not (g.get('merkmale') or {}).get('alter_mittel_sd'):
            yield f'{ort}: gezeigte Gruppe ohne Altersgrenze, zeigen_alter oder gedrucktes mittleres Alter'
    noetig = {'median': ['p50'], 'quartile': PERZENTILE[2:5], 'p10p90': PERZENTILE[1:6], 'p5p95': PERZENTILE}.get(zeigen, [])
    if any(g.get(p) is None for p in noetig):
        yield f'{ort}: Anzeige {zeigen} ohne die nötigen Perzentile'
    if art == 'empirisch' and zeigen == 'orientierung' and not ((g.get('orientierung') or {}).get('median') and g['orientierung'].get('ki95')):
        yield f'{ort}: Orientierung ohne Mittelpunkt oder Intervall'
    if zeigen != 'keine' and g.get('geschlecht') == 'alle':
        yield f'{ort}: Geschlechter gemischt, darf nichts zeigen'
    if art == 'publiziert' and zeigen != 'keine' and any(n < MINDEST[p] for p, _ in kurve if p != 'p50'):
        yield f'{ort}: gedruckte Perzentile unter der Mindestzahl'
    if gesperrt and zeigen != 'keine':
        yield f'{ort}: gesperrte Gruppe darf nichts zeigen'
    if not kurve and g.get('mittel') is None and not g.get('perzentile') and not (art == 'empirisch' and n < MINDEST['p50']):
        yield f'{ort}: Gruppe ohne Wert'


def schluessel(w, g):
    return json.dumps([w.get('datensatz'), *(g.get(k) for k in ('test', 'kennzahl', 'geschlecht', 'n', 'alter_von', 'merkmale'))], sort_keys=True)


def doppelte(ort, w):
    """Dieselbe Gruppe zweimal in einer Datei, auch wenn sich nur Zahlen oder Personenzahl unterscheiden."""
    gesehen = set()
    for i, g in enumerate(w['gruppen'], 1):
        k = json.dumps([g.get(f) for f in ('test', 'kennzahl', 'einheit', 'geschlecht', 'alter_von', 'alter_bis', 'merkmale', 'bedingungen')], sort_keys=True)
        if k in gesehen:
            yield f'{ort}#{i}: Gruppe doppelt'
        gesehen.add(k)


def main(wurzel, quellcode):
    fehler, gruppen = [], 0
    benannt, offen_gruppen = set(), set()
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
            benannt.add(name)
            fehler += doppelte(name, w)
            fehlt = {g['test'] for g in w['gruppen'] if g.get('test')} - set(e.get('tests') or [])
            if fehlt:
                fehler.append(f"{e['id']}: Tests fehlen im Verzeichnis: {', '.join(sorted(fehlt))}")
            for i, g in enumerate(w['gruppen'], 1):
                gruppen += 1
                offen_gruppen.add(schluessel(w, g))
                fehler += pruefe_gruppe(f'{name}#{i}', g, w['art'], tests)
    gesperrt = [*sorted((wurzel / 'wartend').glob('bw-*.json')), *sorted((wurzel / 'ohne-vergleich').glob('bw-*.json'))]
    for pfad in gesperrt:
        w = json.loads(pfad.read_text(encoding='utf-8'))
        fehler += doppelte(f'{pfad.parent.name}/{pfad.name}', w)
        for i, g in enumerate(w['gruppen'], 1):
            fehler += pruefe_gruppe(f'{pfad.parent.name}/{pfad.name}#{i}', g, w['art'], tests, gesperrt=True)
            if schluessel(w, g) in offen_gruppen:
                fehler.append(f'{pfad.parent.name}/{pfad.name}#{i}: steht auch unter werte/')
    for pfad in (wurzel / 'werte').glob('bw-*'):
        if pfad.name not in benannt:
            fehler.append(f'werte/{pfad.name}: kein Verzeichniseintrag')
    for pfad in [wurzel / 'verzeichnis-bewegung.json', *gesperrt, *(wurzel / 'werte').glob('bw-*')]:
        if MAIL.search(pfad.read_text(encoding='utf-8')):
            fehler.append(f'{pfad.name}: E-Mail-Adresse enthalten')
    print(f'{len(eintraege)} Einträge, davon {len(nummern)} aus der Projektliste; {gruppen} Gruppen; {len(tests)} bekannte Kennungen')
    for f in fehler:
        print('FEHLER', f)
    return 1 if fehler else 0


if __name__ == '__main__':
    sys.exit(main(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None))
