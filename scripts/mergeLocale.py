#!/usr/bin/env python3
"""Sprachdateien nach einem Merge-Konflikt JSON-weise zusammenführen (R12).

Aufruf mitten in einem `git merge` mit Konflikten:
    python3 scripts/mergeLocale.py src/i18n/de.json src/i18n/en.json …

Dreiwege-Zusammenführung je Schlüssel aus Basis (:1), unserer Seite (:2) und
der anderen Seite (:3): Was nur eine Seite geändert oder ergänzt hat, wird
übernommen; neue Schlüssel der anderen Seite werden hinten angefügt. Haben
beide Seiten denselben Text verschieden geändert, bricht das Skript ab und
nennt den Schlüssel (dann von Hand entscheiden). Format wie im Bestand:
zwei Leerzeichen Einzug, Umlaute unverändert, Zeilenende am Schluss.
"""
import json
import subprocess
import sys

FEHLT = object()


def stufe(pfad, n):
    r = subprocess.run(['git', 'show', f':{n}:{pfad}'], capture_output=True, text=True)
    return json.loads(r.stdout) if r.returncode == 0 else {}


def drei(basis, unser, ihr, weg, konflikte):
    if ihr == basis or ihr is FEHLT and basis is FEHLT:
        return unser
    if unser == basis:
        return ihr
    if unser == ihr:
        return unser
    if isinstance(unser, dict) and isinstance(ihr, dict):
        b = basis if isinstance(basis, dict) else {}
        aus = {}
        for k in list(unser.keys()) + [k for k in ihr.keys() if k not in unser]:
            v = drei(b.get(k, FEHLT), unser.get(k, FEHLT), ihr.get(k, FEHLT), weg + [k], konflikte)
            if v is not FEHLT:
                aus[k] = v
        return aus
    konflikte.append('.'.join(weg))
    return unser


def main(pfade):
    fehler = 0
    for p in pfade:
        konflikte = []
        aus = drei(stufe(p, 1), stufe(p, 2), stufe(p, 3), [], konflikte)
        if konflikte:
            print(f'{p}: beide Seiten ändern {", ".join(konflikte)} — bitte von Hand', file=sys.stderr)
            fehler += 1
            continue
        with open(p, 'w', encoding='utf-8') as f:
            f.write(json.dumps(aus, ensure_ascii=False, indent=2) + '\n')
        subprocess.run(['git', 'add', p], check=True)
        print(f'{p}: zusammengeführt')
    sys.exit(1 if fehler else 0)


if __name__ == '__main__':
    main(sys.argv[1:])
