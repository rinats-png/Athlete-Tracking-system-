"""Fast gleiche Starts im Kraftdreikampf (OpenPowerlifting, Statistikplan Nachtrag 15).

    python3 -I scripts/referenzdb/fastgleich_opl.py ZIP [ZIEL_ZIP]

Gesucht wird unter den Starts, die in die übergebenen Werte eingehen (Raw, ab 2020, Dreikampf oder nur Bankdrücken oder nur Kreuzheben): gleiches Geschlecht,
gleiches Körpergewicht und dieselben Versuche (mindestens sechs von neun eingetragen) unter verschiedenen Namen. Bei weniger Einträgen
und bei Einzelwettkämpfen zählen dieselben Versuche und Bestwerte im selben Wettkampf. Mit ZIEL_ZIP entsteht eine Fassung, in der je Treffer nur der jüngste
Start bleibt; opl.py rechnet damit die Wirkung. Namen bleiben im Speicher, ausgegeben werden nur Anzahlen.
"""
import io
import re
import sys
import zipfile
from collections import Counter

VERSUCHE = [f'{v}{n}Kg' for v in ('Squat', 'Bench', 'Deadlift') for n in (1, 2, 3)]


def main(quelle, ziel=None):
    gruppen, starts, ohne = {}, 0, 0
    with zipfile.ZipFile(quelle) as z:
        name = next(n for n in z.namelist() if n.endswith('.csv'))
        with io.TextIOWrapper(z.open(name), encoding='utf-8', newline='') as f:
            kopf = f.readline().rstrip('\r\n').split(',')
            sp = {n: i for i, n in enumerate(kopf)}
            v = [sp[x] for x in VERSUCHE]
            for nr, zeile in enumerate(f):
                r = zeile.rstrip('\r\n').split(',')
                if (r[sp['Date']] < '2020-01-01' or r[sp['Equipment']] != 'Raw' or r[sp['Event']] not in ('SBD', 'B', 'D')
                        or r[sp['Sanctioned']] != 'Yes' or not (r[sp['Place']].isdigit() or r[sp['Place']] == 'G')
                        or r[sp['Sex']] not in 'MF' or not r[sp['Age']] or not r[sp['BodyweightKg']]):
                    continue
                starts += 1
                if sum(bool(r[i]) for i in v) >= 6:
                    k = (r[sp['Sex']], r[sp['BodyweightKg']], *(r[i] for i in v))
                else:
                    ohne += 1
                    k = (r[sp['Sex']], r[sp['BodyweightKg']], r[sp['Date']], r[sp['Federation']], r[sp['MeetName']],
                         *(r[i] for i in v), *(r[sp[f'Best3{u}Kg']] for u in ('Squat', 'Bench', 'Deadlift')))
                gruppen.setdefault(k, []).append((r[sp['Date']], nr, re.sub(r'\s*#\d+$', '', r[sp['Name']]).casefold(),
                                                  (r[sp['Federation']], r[sp['MeetName']]), r[sp['Age']], r[sp['Country']]))
    arten, weg = Counter(), set()
    for liste in gruppen.values():
        if len({x[2] for x in liste}) < 2:
            continue
        arten['Gruppen'] += 1
        arten['Starts'] += len(liste)
        tage, treffen = {x[0] for x in liste}, {(x[0], x[3]) for x in liste}
        arten['derselbe Wettkampf' if len(treffen) == 1 else 'derselbe Tag, anderer Wettkampf' if len(tage) == 1 else 'verschiedene Tage'] += 1
        gleiche_teile = len({tuple(sorted(x[2].split())) for x in liste}) == 1
        teilname = bool(set.intersection(*(set(x[2].split()) for x in liste)))
        arten['Name nur vertauscht' if gleiche_teile else 'ein Namensteil gleich' if teilname else 'Namen ganz verschieden'] += 1
        weg |= {x[1] for x in sorted(liste)[:-1]}
    print(f'{starts} Starts, davon {ohne} mit weniger als sechs eingetragenen Versuchen; {dict(arten)}; entfernt würden {len(weg)}')
    if ziel:
        with zipfile.ZipFile(quelle) as z, zipfile.ZipFile(ziel, 'w', zipfile.ZIP_DEFLATED, compresslevel=1) as aus:
            with z.open(name) as f, aus.open(zipfile.ZipInfo(name), 'w', force_zip64=True) as h:
                h.write(f.readline())
                for nr, zeile in enumerate(f):
                    if nr not in weg:
                        h.write(zeile)


if __name__ == '__main__':
    main(*sys.argv[1:3])
