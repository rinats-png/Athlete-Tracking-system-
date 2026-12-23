"""Sucht in den Rohdateien Zeilen, die in fast allen Messwerten gleich sind (Statistikplan, Nachtrag 15).

    python3 -I scripts/referenzdb/fastgleich.py [--ordner PFAD]

Treffer: zwei Zeilen stimmen in mindestens 80 % der bei beiden gefüllten Messspalten überein, bei mindestens fünf
solchen Spalten. Kennung, Alter, Geschlecht, Gruppe und aus anderen Spalten Gerechnetes zählen nicht als Messspalte.
Daneben steht zum Vergleich, wie viele Treffer der Zufall liefert: dieselbe Suche, nachdem jede Spalte je Geschlecht
für sich gemischt wurde. Bei nur einer Messspalte wird die längste Folge gleicher Werte an zwei Stellen gesucht.
Gibt nur Anzahlen aus, nie Zeilen. Der Kraftdreikampf hat eine eigene Suche (fastgleich_opl.py).
"""
import argparse
import csv
import random
import sys
import zipfile
from collections import Counter
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
sys.dont_write_bytecode = True
import gemeinsam as g  # noqa: E402
import spss  # noqa: E402

ANTEIL, MINDESTENS = 0.8, 5


def blatt(pfad, name=None):
    alle = g.xlsx(pfad)
    kopf, *zeilen = alle[name] if name else next(iter(alle.values()))
    return [{kopf[i].strip(): w for i, w in z.items() if i in kopf} for z in zeilen if z]


def treffer(zeilen, spalten):
    """[(i, j)]: Paare nach der Regel oben. Verglichen wird nur, was mindestens eine nicht häufige Messung teilt."""
    satz = [{s: w for s in spalten if (w := g.zahl(z.get(s))) is not None} for z in zeilen]
    satz = [{k: round(w, 6) for k, w in x.items()} for x in satz]
    # Zwei Spalten zusammen als Schlüssel: Bei 80 % Übereinstimmung aus fünf oder mehr teilen Treffer immer ein Nachbarpaar.
    index = {}
    for i, x in enumerate(satz):
        k = [s for s in spalten if s in x]
        for a, b in zip(k, k[1:]):
            index.setdefault((a, b, x[a], x[b]), []).append(i)
    geprueft, gefunden = set(), []
    for liste in index.values():
        for n, i in enumerate(liste):
            for j in liste[n + 1:]:
                if (i, j) in geprueft:
                    continue
                geprueft.add((i, j))
                gemeinsam = satz[i].keys() & satz[j].keys()
                if len(gemeinsam) >= MINDESTENS and sum(satz[i][s] == satz[j][s] for s in gemeinsam) >= ANTEIL * len(gemeinsam):
                    gefunden.append((i, j))
    return gefunden


def gemischt(zeilen, spalten, geschlecht):
    zufall, aus = random.Random(g.STARTWERT), [dict(z) for z in zeilen]
    for ge in {z.get(geschlecht) for z in zeilen}:
        teil = [i for i, z in enumerate(zeilen) if z.get(geschlecht) == ge]
        for s in spalten:
            werte = [zeilen[i].get(s) for i in teil]
            zufall.shuffle(werte)
            for i, w in zip(teil, werte):
                aus[i][s] = w
    return aus


def laengste_folge(werte):
    """Längste Folge gleicher Werte an zwei verschiedenen Stellen."""
    beste, vorher = 0, {}
    stellen = {}
    for i, w in enumerate(werte):
        jetzt = {j: vorher.get(j - 1, 0) + 1 for j in stellen.get(w, ())}
        beste = max(beste, max(jetzt.values(), default=0))
        stellen.setdefault(w, []).append(i)
        vorher = jetzt
    return beste


def quellen(o):
    """(Kennung, Teil, Zeilen, Messspalten, Geschlecht, Person)"""
    def sp(z, *ohne):
        return [s for s in dict.fromkeys(k for x in z for k in x) if s not in ohne]
    z = blatt(o / 'bw-taekwondo-iran-ttest/pone.0264910.s004.xlsx')
    yield 'bw-taekwondo-iran-ttest', '', z, ['Height', 'Weight', 'BFP', 'T_test', 'TA_test'], None, 'ID'
    with open(o / 'bw-sportstudierende-valencia/CF_dataset_final.csv', encoding='utf-8-sig', newline='') as f:
        z = list(csv.DictReader(f))
    yield 'bw-sportstudierende-valencia', '', z, sp(z, 'ID', 'Sex', 'BMI', 'Age', 'IE'), 'Sex', 'ID'
    z = blatt(o / 'cmj-15525532/data.xlsx', 'RawData')
    yield 'cmj-15525532', '', z, [s for s in sp(z) if s.startswith(('CMJ_', 'BodyMass'))], 'Gender (1 = men; 2 = women)', None
    z = blatt(o / 'jugend-14518979/data.xlsx')
    yield 'jugend-14518979', '', z, [s for s in sp(z) if s.endswith('PRE') and s != 'V10-20PRE'], None, None
    z = blatt(o / 'figshare-4442066/13102_2016_52_MOESM2_ESM.xlsx', 'Sheet1')
    yield 'vickers-laufzeiten-freizeit', '', z, ['bmi', 'k5_ti', 'k10_ti', 'm5_ti', 'm10_ti', 'mh_ti', 'mf_ti', 'max', 'typical'], 'female', 'id'
    z = blatt(o / 'dryad-vh610/data.xlsx', 'Blad1')
    yield 'ruffier-dryad-vh610', '', z, ['ABS_VO2max', 'Height', 'Weight', 'Hrmax', 'FMM_perc', 'Rest_mean', 'Rest_SD', 'Squat_Peak',
                                         'Squat_end', 'Rec_Start', 'Rec_end', 'RDI'], 'Gender', None
    z = blatt(o / 'bw-sit-and-reach-norwegen/13102_2016_59_MOESM2_ESM.xlsx', 'Data')
    yield 'bw-sit-and-reach-norwegen', '', z, [s for s in sp(z, 'Age years', 'BMI', 'SBE 8sec)') if s.endswith(')') and 'groups' not in s
                                               and s != 'Waist'], 'Gender F=0, M=1', 'ID number'
    z = blatt(o / 'figshare-19945802/Dataset_Figshare_reduced.xlsx')
    yield 'rubin-tschechien-fitness-jugend', '', z, ['Height', 'Body mass', 'Triceps', 'Calf', 'Body fat', '20mSRT', 'Modified push-ups',
                                                     'V sit-and-reach'], 'Sex', 'ID'
    z = blatt(o / 'fussball-laengs-15542515/Study data.xlsx', 'Seasonal Test Data')
    yield 'laas-fussball-laengsschnitt-15542515', '', z, ['Height(cm)', 'Weight(kg)', '5mbest', '10mbest', '20mbest', 'CMJwithoutArms',
                                                          'Distance'], None, 'SubjectId'
    z = blatt(o / 'kroatien-u15-327878/pone.0327878.s001.xlsx', 'doktorat')
    yield 'kroatien-u15-327878', '', z, [s for s in sp(z) if s[-1] in '123' and 'Position' not in s and 'x' not in s[-2:]], None, 'Number'
    z = blatt(o / 'fussball-elite-pmc9080430/peerj-10-13282-s001.xlsx')
    yield 'fussball-elite-pmc9080430', '', z, ['height', 'body mass', 'C thigh', '%Fat', '5*25RSA', 'Left T', 'Right T', 'SLJ', '10m',
                                               '30m', 'YYIR1'], None, 'serial number'
    s = spss.lesen((o / 'irland-plank-235293/pone.0235293.s001.sav').read_bytes())
    z = [{k: v for k, v in zip(s, w) if v is not None} for w in zip(*s.values())]
    yield 'irland-plank-235293', '', z, ['Height', 'Bodymass', 'Sit_Reach_Avg', 'Systolic_BP', 'Diastolic_BP', 'SBJ', 'Handgrip_Avg',
                                         'Push_Up', 'Plank_Hold', '@4x10m', 'Total_shuttles_20mSRT'], 'Gender', None
    for name in ('Y2019', 'Y2020', 'Y2021'):
        z = blatt(o / 'china-studierende-20293/peerj-13-20293-s002.xlsx', name)
        yield 'china-studierende-20293', name, z, ['Height (cm)', 'Weight (kg)', 'Vital capacity (ml)', '50-m dash (s)', 'Standing long jump (cm)',
                                                   'Sit-and-reach (cm)', '800 m (s)', '1000 m(s)', 'Sit-ups (count)', 'Pull-ups (count)'], 'Gender', None
    z = blatt(o / 'rugby-league-u15-155047/pone.0155047.s001.xlsx') + blatt(o / 'rugby-league-u15-155047/pone.0155047.s002.xlsx')
    yield 'rugby-league-u15-155047', 'beide Dateien', z, sp(z, 'Player_ID', 'Age', 'Career Attainment Level', 'Years from PHV'), None, 'Player_ID'


def gedruckt(o):
    """Beilagen zu Arbeiten, deren gedruckte Werte die App zeigt (alle CC BY 4.0). Liegen unter gedruckt/, geladen aus dem offenen
    PMC-Bestand https://pmc-oa-opendata.s3.amazonaws.com/. Kjær 2016 ist dieselbe Datei wie bw-sit-and-reach-norwegen oben."""
    z = blatt(o / 'gedruckt/lesinski/a.xlsx', 'Tabelle1')  # PMC7425964.1/pone.0237423.s001.xlsx
    z = [{' '.join(k.split()): w for k, w in x.items()} for x in z]
    anfang = ('standing height [cm]', 'sitting', 'body', 't-test', 'grip strength_r', 'grip strength_l', 'Bourban', 'CMJ', 'DJ [cm]', 'YBT_standing')
    yield 'lesinski-2020', '', z, sorted({k for x in z for k in x if k.startswith(anfang)}), 'Sex (1=f, 2=m)', None
    # PMC6238764.1/peerj-06-5937-s001.xlsx; zwei Kopfzeilen, daher nach Spaltennummer: gemessen oder direkt aus den Läufen geschätzt
    z = [{str(k): w for k, w in x.items()} for x in g.xlsx(o / 'gedruckt/jimenez/a.xlsx')['ALL'] if g.zahl(x.get(20)) is not None]
    yield 'jimenez-reyes-2018', '', z, ['2', '3', '5', '9', '10', '11', '15', '16', '20'], None, '0'


def folgen(o):
    """(Kennung, Teil, Werte) für Dateien mit nur einer Messspalte."""
    with open(o / 'figshare-25139216/Historical 1.5 Mile Field Test Times.csv', encoding='utf-8-sig', errors='replace', newline='') as f:
        yield 'conte-college-15-meilen', 'Zeit', [w for z in csv.DictReader(f) if (w := g.zahl(z.get('Time (s)'))) is not None]
    with zipfile.ZipFile(o / 'sprung-untrainiert-17298/peerj-12-17298-s001.zip') as z:
        s = spss.lesen(z.read('Percentiles-Gender/jumpData.sav'))
    for k in ('FEM.Jump.13_14', 'MAS.Jump.13_14', 'FEM.Jump.15_16', 'MAS.Jump.15_16'):
        yield 'sprung-untrainiert-17298', k, [w for w in s[k] if w is not None]
    z = blatt(o / 'peerj-10365/peerj-08-10365-s001.xlsx')
    yield 'katalonien-20m-shuttle', 'Stufe', [w for x in z if (w := g.zahl(x.get('Final result in 20m SRT ( stages)'))) is not None]


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--ordner', type=Path, default=HIER.parents[2] / 'forschungsdaten')
    o = p.parse_args().ordner
    for kennung, teil, z, spalten, geschlecht, person in [*quellen(o), *gedruckt(o)]:
        fehlen = [s for s in spalten if not any(s in x for x in z)]
        if fehlen or len(spalten) < MINDESTENS:
            print(f'{kennung} {teil}: NICHT GEPRÜFT, Spalten {fehlen or spalten}')
            continue
        t = treffer(z, spalten)
        gleich = sum(person is not None and z[i].get(person) == z[j].get(person) for i, j in t)
        abstand = Counter(j - i for i, j in t).most_common(1)
        print(f'{kennung} {teil}: {len(z)} Zeilen, {len(spalten)} Messspalten, {len(t)} Treffer '
              f'({gleich} mit gleicher Kennung), Zufall {len(treffer(gemischt(z, spalten, geschlecht), spalten))}, häufigster Abstand {abstand}')
    for kennung, teil, w in folgen(o):
        zufall = random.Random(g.STARTWERT)
        misch = max(laengste_folge(zufall.sample(w, len(w))) for _ in range(3))
        print(f'{kennung} {teil}: {len(w)} Werte, längste wiederholte Folge {laengste_folge(w)}, gemischt {misch}')


if __name__ == '__main__':
    main()
