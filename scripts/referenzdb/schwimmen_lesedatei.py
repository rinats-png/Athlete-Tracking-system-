"""Erzeugt die Lesedatei der Schwimm-Perzentile Kurzbahn neu (Born u. a. 2022).

GESPERRT bis zu einem Ja des Rechteinhabers der Ausgangsdatenbank: Weder die Lesedatei
noch die Werte liegen im Stand. Nach der Freigabe:

  python3 -I scripts/referenzdb/schwimmen_lesedatei.py <41598_2022_13837_MOESM1_ESM.xlsx>
  danach in scripts/buildReferenceBaseForschung.mjs SCHWIMMEN_FREIGEGEBEN auf true setzen.

Adresse der Zusatzdatei: schwimmen.py. Eine andere Datei wird am Fingerabdruck erkannt.
"""
import csv
import hashlib
import sys
from pathlib import Path

ORDNER = Path(__file__).resolve().parent
sys.path.insert(0, str(ORDNER))
import gemeinsam as g  # noqa: E402
import schwimmen  # noqa: E402

ZIEL = ORDNER.parents[1] / 'docs/forschung/welle2/werte/schwimmen_kurzbahn.csv'
PERZENTILE = (5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 95)
BLAETTER = ('FR_50', 'FR_100', 'FR_400', 'BA_100', 'BR_100', 'BU_100')


def main(quelle, ziel=ZIEL):
    soll = schwimmen.DATENSATZ['dateien'][0]['sha256']
    if hashlib.sha256(Path(quelle).read_bytes()).hexdigest() != soll:
        raise SystemExit('Andere Datei als die geprüfte Fassung.')
    alle = schwimmen.tabellen(g.xlsx(Path(quelle)))
    fehler = schwimmen.nachpruefen(alle)
    if fehler['abweichend'] or fehler['richtung_verletzt']:
        raise SystemExit('Die Tabellen gehen nicht auf.')
    with open(ziel, 'w', newline='', encoding='utf-8') as datei:
        aus = csv.writer(datei, lineterminator='\n')
        aus.writerow(['quelle_doi', 'blatt', 'alter', 'statistik', 'wert'])
        for geschlecht in 'MF':
            for strecke in BLAETTER:
                blatt = f'{geschlecht}_{strecke}_cross'
                for alter, t in alle[blatt].items():
                    for p in PERZENTILE:
                        aus.writerow(['10.1038/s41598-022-13837-3', blatt, alter, f'p{p}', f"{t['C'][p]:.2f}"])


if __name__ == '__main__':
    main(*sys.argv[1:])
