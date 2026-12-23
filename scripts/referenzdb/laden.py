"""Lädt die Quellen, prüft die Prüfsumme, rechnet und vergleicht mit den Wertedateien.

    python3 -I scripts/referenzdb/laden.py [--ordner PFAD] [--nur id,id] [--schreiben]

Jedes Modul in diesem Ordner mit DATENSATZ und rechnen(ordner) zählt mit, ebenso jeder Eintrag in MEHRERE.
Zurückgehaltene Datensätze (`zurueckgehalten` in DATENSATZ) laufen nur mit --nur und nur in den Rohdatenordner.
Rückkehrcode 1 bei Unterschieden oder Fehlern. Schaltet nichts frei.
"""
import argparse
import importlib
import json
import os
import shutil
import sys
import urllib.request
import zipfile
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))  # mit -I fehlt das Skriptverzeichnis
sys.dont_write_bytecode = True
import gemeinsam as g  # noqa: E402

REPO = HIER.parents[1]
WERTE = REPO / 'docs' / 'forschung' / 'referenzdb' / 'werte'
STANDARD = REPO.parent / 'forschungsdaten'
OHNE = ('gemeinsam', 'laden', 'abgleich', 'verzeichnis', 'fastgleich', 'fastgleich_opl')


def module():
    for pfad in sorted(HIER.glob('*.py')):
        name = pfad.stem
        if name in OHNE or name.startswith('kontrolle'):
            continue  # die zweite Rechnung bleibt unberührt
        m = importlib.import_module(name)
        if hasattr(m, 'DATENSATZ') and hasattr(m, 'rechnen'):
            yield m
        yield from getattr(m, 'MEHRERE', [])


def holen(ordner, datensatz):
    ordner.mkdir(parents=True, exist_ok=True)
    for d in datensatz['dateien']:
        ziel = ordner / d['name']
        if ziel.exists() and g.pruefsumme(ziel) == d['sha256']:
            continue
        teil = ziel.with_name(ziel.name + '.teil')
        anfrage = urllib.request.Request(d['url'], headers={'User-Agent': 'referenzdb-laden'})
        with urllib.request.urlopen(anfrage, timeout=120) as antwort, open(teil, 'wb') as f:
            shutil.copyfileobj(antwort, f)
        if d.get('im_archiv'):  # Quelle liefert ein Zip; nur die genannte Datei entnehmen
            with zipfile.ZipFile(teil) as z:
                inhalt = z.read(d['name'])
            teil.write_bytes(inhalt)
        summe = g.pruefsumme(teil)
        if summe != d['sha256'] and datensatz.get('veraenderlich'):
            print(f"{d['name']}: neuer Stand, SHA-256 {summe}. Vor dem Übernehmen neu abgleichen und prüfen.")
        elif summe != d['sha256']:
            teil.unlink()
            raise ValueError(f"{d['name']}: Prüfsumme {summe} statt {d['sha256']}")
        os.replace(teil, ziel)


def unterschiede(alt, neu, ort=''):
    if isinstance(alt, dict) and isinstance(neu, dict):
        for k in sorted(set(alt) | set(neu)):
            if k not in alt or k not in neu:
                yield f'{ort}.{k}: nur {"neu" if k in neu else "in der Datei"}'
            else:
                yield from unterschiede(alt[k], neu[k], f'{ort}.{k}')
    elif isinstance(alt, list) and isinstance(neu, list):
        if len(alt) != len(neu):
            yield f'{ort}: {len(alt)} Einträge in der Datei, {len(neu)} neu'
        for i, (a, b) in enumerate(zip(alt, neu)):
            yield from unterschiede(a, b, f'{ort}[{i}]')
    elif alt != neu:
        yield f'{ort}: {alt!r} → {neu!r}'


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--ordner', type=Path, default=STANDARD)
    p.add_argument('--nur', default='')
    p.add_argument('--schreiben', action='store_true')
    a = p.parse_args()
    ordner = a.ordner.resolve()
    if ordner == REPO or REPO in ordner.parents:
        p.error('Rohdaten gehören nicht ins Repository.')
    nur = {x for x in a.nur.split(',') if x}
    alle = {m.DATENSATZ['id']: m for m in module()}
    if nur - set(alle):
        p.error(f'unbekannt: {", ".join(sorted(nur - set(alle)))}; vorhanden: {", ".join(sorted(alle))}')
    fehler = 0
    for kennung, m in alle.items():  # nacheinander
        if nur and kennung not in nur:
            continue
        gesperrt = m.DATENSATZ.get('zurueckgehalten')
        if gesperrt and not nur:
            print(f'{kennung}: übersprungen, zurückgehalten: {gesperrt}')
            continue
        rohdaten = ordner / m.DATENSATZ.get('ordner', kennung)
        try:
            holen(rohdaten, m.DATENSATZ)
            text = g.als_json(m.rechnen(rohdaten))
        except Exception as e:  # ein Datensatz hält die übrigen nicht auf
            print(f'{kennung}: FEHLER {type(e).__name__}: {e}')
            fehler += 1
            continue
        werte = ordner / 'zurueckgehalten' if gesperrt else WERTE
        if gesperrt:
            print(f'{kennung}: zurückgehalten, nicht im Repository: {gesperrt}')
        ziel = werte / f'{kennung}.json'
        neu = json.loads(text)
        anders = (list(unterschiede(json.loads(ziel.read_text('utf-8')), neu))
                  if ziel.exists() else ['Wertedatei fehlt'])
        stand = f'{kennung}: {len(neu["gruppen"])} Gruppen'
        if not anders:
            print(f'{stand}, unverändert')
            continue
        print(f'{stand}, {len(anders)} Unterschied(e)' + (', geschrieben' if a.schreiben else ''))
        for zeile in anders[:10]:
            print('   ', zeile[:200])
        if a.schreiben:
            werte.mkdir(parents=True, exist_ok=True)
            ziel.write_text(text, 'utf-8')
        else:
            fehler += 1
    return 1 if fehler else 0


if __name__ == '__main__':
    sys.exit(main())
