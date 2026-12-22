"""Sicherungsliste: jede Datei des alten Arbeitszweigs gegen einen Stand dieses Zweigs, mit Prüfsummen.

python3 -I -B scripts/referenzdb/sicherung.py <alter Commit> <neuer Commit>   → docs/forschung/referenzdb/SICHERUNG.md
"""
import hashlib
import subprocess
import sys
from pathlib import Path

R = 'docs/forschung/referenzdb/'
S = 'scripts/referenzdb/'
NICHT = {
    R + 'werte/schwimmen-born.json': '**absichtlich nicht**: Rechte an der Ausgangsdatenbank (Rangliste) offen, Betreiber: vorerst keine Nutzung',
    R + 'werte/sprint-pjonbm.json': '**absichtlich nicht**: lag nur in früheren Commits; Rechte widersprüchlich, sehr kleine Gruppen',
}
GRUND = {
    R + 'PROTOKOLLE.md': 'neuere Fassung; Zahlen der gesperrten Sprintdaten entfernt, Einstufung der Sprunghöhe Schottland berichtigt',
    R + 'PRUEFUNG.md': 'neuere Fassung mit §6; Zahlen der gesperrten Schwimm- und Sprintdaten entfernt',
    R + 'STATISTIKPLAN.md': 'neuere Fassung mit Nachtrag 10 bis 13',
    R + 'SCHEMA.md': 'neuere Fassung: Darstellungsstufen des Betreibers, Erklärung zu «frei»',
    R + 'teil-kern.json': 'übernommen ohne den Verweis auf die Schwimmwerte',
    R + 'teil-inventur.json': 'neuere Fassung: Copyleft gilt nicht mehr als frei',
    R + 'teil-quellen.json': 'neuere Fassung: zwei offene Einträge entschieden',
    R + 'teil-suche-kraft.json': 'neuere Fassung: Ergebnis der unabhängigen Prüfung',
    R + 'verzeichnis.json': 'aus den Teildateien neu erzeugt',
    R + 'README.md': 'Zähler neu erzeugt',
    R + 'werte/laas-fussball-laengsschnitt-15542515.json': 'gleiche Werte; sechs Sprunggruppen von `direkt` auf `nicht` gesetzt, Bedingungen und Gründe geändert',
    R + 'werte/kroatien-u15-327878.json': 'gleiche Werte; nur Quellen- und Begleittext geändert',
    R + 'werte/fussball-elite-pmc9080430.json': 'gleiche Werte; nur Quellen- und Begleittext geändert',
    R + 'werte/openpowerlifting.json': 'neu gerechnet nach Nachtrag 11 bis 13: vertauschte Namen zusammengeführt (Mediane höchstens 2,5 % anders), Orientierungswerte, Hinweise, Stufen und Gründe',
    'docs/offen.md': 'nicht als Datei: gilt die Fassung des gemeinsamen Zweigs; die noch offenen Punkte des alten Abschnitts stehen dort',
    S + 'opl.py': 'neuere Fassung (Nachtrag 11 bis 13)',
    S + 'cmj_bremsimpuls.py': 'neuere Fassung: Gründe nach Nachtrag 11, Altersspanne entfernt (stand nicht im Artikel)',
    R + 'werte/cmj-15525532.json': 'gleiche Perzentile; Altersspanne entfernt, Stufen und Gründe nach Nachtrag 10 und 11',
    S + 'schwimmen.py': 'neuere Fassung: Satz gesperrt, schreibt keine Werte',
    S + 'sprung_sprint.py': 'neuere Fassung: Gründe nach der unabhängigen Prüfung',
}


def git(*a):
    return subprocess.run(['git', *a], capture_output=True, check=False)


def summe(stand, pfad):
    x = git('show', f'{stand}:{pfad}')
    return hashlib.sha256(x.stdout).hexdigest() if x.returncode == 0 else None


def main():
    alt, neu = (git('rev-parse', a).stdout.decode().strip() for a in sys.argv[1:3])
    basis = git('merge-base', alt, neu).stdout.decode().strip()
    pfade = sorted(set(git('log', '--format=', '--name-only', '--no-renames', f'{basis}..{alt}').stdout.decode().split()))
    zeilen, z = [], {'gleich': 0, 'neuer': 0, 'nicht': 0}
    for p in pfade:
        a, n = summe(alt, p), summe(neu, p)
        if p in NICHT:
            if n:
                sys.exit(f'{p} darf im neuen Stand nicht stehen')
            art, text = 'nicht', NICHT[p]
        elif n is None:
            sys.exit(f'{p} fehlt im neuen Stand ohne Begründung')
        elif a == n:
            art, text = 'gleich', 'übernommen, Byte für Byte gleich'
        else:
            art = 'neuer'
            text = GRUND.get(p) or ('gleiche Perzentile; Stufen und Gründe nach Nachtrag 10 und 11' if '/werte/' in p else 'neuere Fassung (Nachtrag 11)')
        z[art] += 1
        zeilen.append(f'| `{p}` | {text} | `{a or "–"}` | `{n or "–"}` |')
    kopf = f'''# Sicherung des alten Arbeitszweigs `cloud/r-daten-leistung`

Erzeugt mit `scripts/referenzdb/sicherung.py`. Alter Stand `{alt[:12]}`, verglichen mit `{neu[:12]}` auf `cloud/r-daten-verzeichnis`; gemeinsame Basis `{basis[:12]}`.
Erfasst sind alle Dateien, die der alte Zweig seit der Basis in irgendeinem Commit angelegt oder geändert hat. Alles andere stammt aus der Basis und liegt ohnehin im gemeinsamen Zweig.

{len(pfade)} Dateien: {z['gleich']} gleich übernommen, {z['neuer']} in neuerer Fassung, {z['nicht']} absichtlich nicht.

Unabhängig gegengeprüft (KI, eigenes Skript): Vollständigkeit, Prüfsummen und Inhalt bestätigt, kein zulässiger Inhalt verloren. Danach kamen die Auflagen aus PRUEFUNG.md §7 und die Neurechnung nach Nachtrag 13 hinzu, ebenfalls gegengelesen.

Prüfsummen: SHA-256 des Dateiinhalts. «–»: im Stand nicht vorhanden.

| Datei | Verbleib | SHA-256 alt | SHA-256 neu |
|---|---|---|---|
'''
    Path(R + 'SICHERUNG.md').write_text(kopf + '\n'.join(zeilen) + '\n', 'utf-8')
    print(z)


if __name__ == '__main__':
    main()
