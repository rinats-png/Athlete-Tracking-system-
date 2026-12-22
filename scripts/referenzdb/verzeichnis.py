"""Führt die Teilverzeichnisse zu verzeichnis.json zusammen, prüft sie und schreibt die Zähler ins README.

    python3 -I scripts/referenzdb/verzeichnis.py [--pruefen]

--pruefen schreibt nichts und meldet mit Rückkehrcode 1, wenn etwas fehlerhaft oder veraltet ist.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

ORT = Path(__file__).resolve().parents[2] / 'docs' / 'forschung' / 'referenzdb'
KATALOG = Path(__file__).resolve().parents[2] / 'src' / 'data'
FELDER = ('id', 'titel', 'paket_nr', 'feld', 'art', 'quelle', 'doi', 'url', 'version', 'abruf', 'lizenz', 'lizenz_fundstelle',
          'lizenz_urteil', 'dateien', 'zeilen', 'personen', 'messungen_verwertbar', 'entscheidung', 'grund', 'tests', 'werte', 'geprueft_von')
ENTSCHEIDUNGEN = {
    'verwendet': 'verwendet',
    'betreiber': 'wartet auf den Betreiber',
    'offen': 'offen',
    'geladen_nicht_verwendet': 'geladen, nicht verwendet',
    'lizenz_ausgeschlossen': 'lizenzbedingt ausgeschlossen',
    'fachlich_ausgeschlossen': 'fachlich ausgeschlossen',
    'keine_daten': 'enthält keine Leistungsdaten',
    'nicht_erreichbar': 'nicht erreichbar',
}
PRUEFUNG = ('ki_einfach', 'ki_doppelt', 'ki_doppelt_und_unabhaengig')
ANFANG, ENDE = '<!-- zaehler:anfang -->', '<!-- zaehler:ende -->'


def fehler_in(eintraege):
    katalog = ''.join(p.read_text('utf-8') for p in KATALOG.glob('testCatalog*.ts'))
    for kennung, n in Counter(e.get('id') for e in eintraege).items():
        if n > 1:
            yield f'{kennung}: {n}-mal vorhanden'
    for nr, n in Counter(e.get('paket_nr') for e in eintraege if e.get('paket_nr')).items():
        if n > 1:
            yield f'Paketzeile {nr}: {n}-mal vorhanden'
    for e in eintraege:
        k = e.get('id')
        if set(FELDER) != set(e):
            yield f'{k}: Felder {sorted(set(FELDER) ^ set(e))}'
            continue
        if e['entscheidung'] not in ENTSCHEIDUNGEN:
            yield f'{k}: Entscheidung {e["entscheidung"]}'
        if e['lizenz_urteil'] not in ('frei', 'ausgeschlossen', 'ungeklaert'):
            yield f'{k}: Lizenzurteil {e["lizenz_urteil"]}'
        if e['geprueft_von'] not in PRUEFUNG:
            yield f'{k}: geprueft_von {e["geprueft_von"]}'
        if e['entscheidung'] == 'verwendet' and (e['lizenz_urteil'] != 'frei' or not e['werte']):
            yield f'{k}: verwendet ohne freie Lizenz oder ohne Werte'
        if re.search(r'-NC|-ND|GPL|EPL', e['lizenz']) and e['lizenz_urteil'] == 'frei':
            yield f'{k}: {e["lizenz"]} gilt nicht als frei'
        for t in e['tests']:
            if not re.search(rf"['\"]{re.escape(t)}['\"]", katalog):
                yield f'{k}: Test {t} fehlt im Katalog'
        for w in e['werte']:
            if not (ORT / 'werte' / w).is_file():
                yield f'{k}: Wertedatei {w} fehlt'
    for p in (ORT / 'werte').glob('*.json'):
        ohne = sum('zurueck_grund' not in g for g in json.loads(p.read_text('utf-8'))['gruppen'])
        if ohne and not p.name.startswith('bw-'):
            yield f'{p.name}: {ohne} Gruppen ohne Feld zurueck_grund'
    genannt = {w for e in eintraege for w in e['werte']}
    for p in (ORT / 'werte').glob('*.json'):
        if p.name not in genannt and not p.name.startswith('bw-'):
            yield f'{p.name}: in keinem Eintrag genannt'
    if re.search(r'[\w.+-]+@[\w-]+\.[a-z]{2,}|drive\.google', json.dumps(eintraege, ensure_ascii=False)):
        yield 'E-Mail-Adresse oder Drive-Link im Verzeichnis'


def zaehler(eintraege):
    z = Counter(e['entscheidung'] for e in eintraege)
    paket = sum(e['paket_nr'] is not None for e in eintraege)
    aus = [f'{len(eintraege)} Einträge, davon {paket} aus der übergebenen Projektliste und {len(eintraege) - paket} eigene Funde. '
           f'{sum(bool(e["dateien"]) for e in eintraege)} Quellen wurden geladen.', '', '| Entscheidung | Einträge |', '|---|---|']
    aus += [f'| {text} | {z[k]} |' for k, text in ENTSCHEIDUNGEN.items() if z[k]]
    aus += ['', '| Wertedatei | Art | Gruppen | mit Median | mit Quartilen | mit P10 und P90 | übergeben | Tests | geprüft |', '|---|---|---|---|---|---|---|---|---|']
    for e in eintraege:
        for w in e['werte']:
            d = json.loads((ORT / 'werte' / w).read_text('utf-8'))
            g = d['gruppen']

            def mit(p):
                return sum((x.get('perzentile') or {}).get(str(p), x.get(f'p{p}')) is not None for x in g)
            tests = ', '.join(f'`{t}`' for t in sorted({x['test'] for x in g if x['test']})) or 'keine'
            aus.append(f'| [{w}](werte/{w}) | {d["art"]} | {len(g)} | {mit(50)} | {mit(25)} | {mit(10)} | {sum("zurueck_grund" in x and x["zurueck_grund"] is None for x in g)} | {tests} | {e["geprueft_von"]} |')
    aus += ['', '«Übergeben» heisst: nach Prüfung ohne Zurückstellungsgrund. Wie viel gezeigt werden darf, sagt `hausvorschlag` je Gruppe:', '',
            '| Personen | Stufe | übergebene Gruppen |', '|---|---|---|']
    frei = Counter(x['hausvorschlag'] for e in eintraege for w in e['werte'] for x in json.loads((ORT / 'werte' / w).read_text('utf-8'))['gruppen']
                   if x.get('zurueck_grund', '') is None)
    aus += [f'| {n} | `{s}` | {frei[s]} |' for n, s in (('30–49', 'orientierung'), ('50–119', 'median'), ('120–199', 'quartile'), ('200–399', 'p10p90'), ('ab 400', 'p5p95'))]
    aus += ['', 'Einträge, Zeilen, Personen, Gruppen und Tests sind verschiedene Dinge und werden nicht addiert.', '',
            '### Alle Einträge', '', '| Nr. | Quelle | Lizenz | Entscheidung | Grund |', '|---|---|---|---|---|']
    for e in eintraege:
        titel = e['titel'].replace('|', '/')
        grund = e['grund'].replace('|', '/').replace('\n', ' ')
        aus.append(f'| {e["paket_nr"] or "–"} | [{titel}]({e["url"]}) | {e["lizenz"]} | {ENTSCHEIDUNGEN[e["entscheidung"]]} | {grund} |')
    return '\n'.join(aus)


def main():
    eintraege = [e for p in sorted(ORT.glob('teil-*.json')) for e in json.loads(p.read_text('utf-8'))]
    eintraege.sort(key=lambda e: (e.get('paket_nr') is None, e.get('paket_nr') or 0, e.get('id')))
    fehler = list(fehler_in(eintraege))
    for f in fehler:
        print('FEHLER', f)
    if fehler:
        return 1
    stand = max(e['abruf'] for e in eintraege)
    verzeichnis = json.dumps({'schema': 1, 'stand': stand, 'eintraege': eintraege}, ensure_ascii=False, indent=1) + '\n'
    liesmich = (ORT / 'README.md').read_text('utf-8')
    kopf, rest = liesmich.split(ANFANG)
    liesmich = f'{kopf}{ANFANG}\n{zaehler(eintraege)}\n{ENDE}{rest.split(ENDE)[1]}'
    ergebnis = 0
    for name, text in (('verzeichnis.json', verzeichnis), ('README.md', liesmich)):
        ziel = ORT / name
        if ziel.exists() and ziel.read_text('utf-8') == text:
            continue
        if '--pruefen' in sys.argv:
            print(f'{name} ist veraltet')
            ergebnis = 1
        else:
            ziel.write_text(text, 'utf-8')
            print(f'{name} geschrieben')
    print(f'{len(eintraege)} Einträge, keine Fehler')
    return ergebnis


if __name__ == '__main__':
    sys.exit(main())
