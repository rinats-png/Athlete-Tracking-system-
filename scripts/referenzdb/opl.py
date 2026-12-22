"""OpenPowerlifting: Perzentile der Wettkampflasten (STATISTIKPLAN.md §7).

    python3 -I scripts/referenzdb/opl.py [--ordner PFAD]

Liest zeilenweise aus der ZIP-Datei. Namen dienen nur im Speicher zum
Zusammenführen je Person und werden weder ausgegeben noch geschrieben.
Die Gegenproben landen als Gruppenzahlen in <ordner>/gegenproben.json.
"""
import io
import json
import os
import random
import re
import secrets
import sys
import zipfile
from bisect import bisect_left
from collections import Counter
from math import ceil
from multiprocessing import Pool
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))  # mit -I fehlt das Skriptverzeichnis
import gemeinsam as g  # noqa: E402

DATENSATZ = {
    'id': 'openpowerlifting',
    'ordner': 'opl',
    'veraenderlich': True,  # die Datei hinter dem Link ändert sich täglich
    'dateien': [{
        'name': 'openpowerlifting-latest.zip',
        'url': 'https://openpowerlifting.gitlab.io/opl-csv/files/openpowerlifting-latest.zip',
        'sha256': '1e158f9ba6c2840cc7ac432c6d28d603c32d5a775e12da625681651409d526f2',
    }],
}

AB = '2020-01-01'
GROSS = 1000  # darüber Ziehung über Ordnungsstatistiken (Plan §5)
ALTER = ((14, 17), (18, 19), (20, 29), (30, 39), (40, 49), (50, 59), (60, 69), (70, 79))
KLASSEN = {'F': (43, 47, 52, 57, 63, 69, 76, 84), 'M': (53, 59, 66, 74, 83, 93, 105, 120)}
GESCHLECHT = {'M': 'm', 'F': 'w'}
AUSRUESTUNG = {'Raw': 'raw', 'Wraps': 'wraps', 'Single-ply': 'single-ply', 'Multi-ply': 'multi-ply'}
UEBUNGEN = (('back_squat_1rm', 'Best3SquatKg'), ('bench_press_1rm', 'Best3BenchKg'),
            ('deadlift_1rm', 'Best3DeadliftKg'))
VERSUCHE = {'back_squat_1rm': 'Squat', 'bench_press_1rm': 'Bench', 'deadlift_1rm': 'Deadlift'}
EINZEL = {'B': 'bench_press_1rm', 'D': 'deadlift_1rm'}
KENNZAHLEN = (('last', 'kg', 0.5), ('last_je_koerpergewicht', 'kg/kg', 0.01))
HAUPT = ('raw', 'dreikampf', 'geprueft')


def altersgruppe(text):
    """Gruppe zu «23» oder «23.5» (= 23 oder 24); None, wenn nicht eindeutig."""
    x = float(text)
    moeglich = {int(x), int(x) + 1} if x != int(x) else {int(x)}
    treffer = {next((a for a in ALTER if a[0] <= j <= a[1]), None) for j in moeglich}
    return treffer.pop() if len(treffer) == 1 else None


def klasse(geschlecht, gewicht):
    grenzen = KLASSEN[geschlecht]
    i = bisect_left(grenzen, gewicht)
    return f'-{grenzen[i]}' if i < len(grenzen) else f'{grenzen[-1]}+'


def juengste(ziel, person, wert):
    """Jüngster Wettkampf; am selben Tag die höhere Last."""
    alt = ziel.get(person)
    if alt is None or wert > alt:
        ziel[person] = wert


def erste(ziel, person, wert):
    alt = ziel.get(person)
    if alt is None or wert[0] < alt[0] or (wert[0] == alt[0] and wert[1:] > alt[1:]):
        ziel[person] = wert


def namensteile(name):
    """(Teile sortiert, Teile in Reihenfolge) ohne Unterscheidungsnummer «#n»."""
    teile = tuple(re.sub(r'\s*#\d+$', '', name).casefold().split())
    return tuple(sorted(teile)), teile


def geburtsjahre(tag, alter):
    """Mögliche Geburtsjahre; «23.5» heisst 23 oder 24."""
    x, jahr = float(alter), int(tag[:4])
    return tuple(range(jahr - ceil(x) - 1, jahr - int(x) + 1))


def zusammenfuehren(personen, namen):
    """Nachtrag 13: vertauschte Vor- und Nachnamen als eine Person zählen.

    personen: {person: (tag, last, je_kg, gewicht, land, geburtsjahre, wettkampfland)}
    """
    gleiche = {}
    for person in personen:
        gleiche.setdefault(namen[person][0], []).append(person)
    aus = dict(personen)
    for liste in gleiche.values():
        if len({namen[x][1] for x in liste}) < 2:
            continue
        behalten = []
        for x in sorted(liste, key=personen.get, reverse=True):  # jüngster Start zuerst
            a = personen[x]
            if any(namen[x][1] != namen[y][1] and a[4] and a[4] == b[4] and set(a[5]) & set(b[5])
                   and max(a[3], b[3]) <= 1.10 * min(a[3], b[3])
                   for y, b in ((y, personen[y]) for y in behalten)):
                del aus[x]
            else:
                behalten.append(x)
    return aus


def intervalle(s, anteile, schluessel):
    """Wie g.bootstrap, für grosse Gruppen über die Beta-Verteilung der Ränge."""
    n = len(s)
    if n <= GROSS:
        return g.bootstrap(s, anteile, schluessel)
    zufall = random.Random(f'{g.STARTWERT}|{schluessel}')
    grenzen = []
    for p in anteile:
        h = (n - 1) * p
        k = int(h) + 1  # Rang (ab 1) der unteren Ordnungsstatistik
        rest = h - int(h)
        ziehungen = []
        for _ in range(g.ZIEHUNGEN):
            u = zufall.betavariate(k, n - k + 1)
            x = s[min(n, max(1, ceil(u * n))) - 1]
            if rest:
                v = u + (1 - u) * zufall.betavariate(1, n - k)
                x += rest * (s[min(n, max(1, ceil(v * n))) - 1] - x)
            ziehungen.append(x)
        ziehungen.sort()
        grenzen.append((g.quantil(ziehungen, 0.025), g.quantil(ziehungen, 0.975)))
    return grenzen


def kennwerte(werte, schritt, schluessel):
    s = sorted(werte)
    n = len(s)
    zulaessig = [p for p, mindest in g.MINDESTZAHL.items() if n >= mindest]
    k = {'n': n, 'n_art': 'personen'}
    for p in g.MINDESTZAHL:
        k[f'p{p}'] = g.runden(g.quantil(s, p / 100), schritt) if p in zulaessig else None
    k['ki95'] = {}
    if zulaessig:
        for p, (u, o) in zip(zulaessig, intervalle(s, [p / 100 for p in zulaessig], schluessel)):
            k['ki95'][f'p{p}'] = [g.runden(u, schritt), g.runden(o, schritt)]
    if g.hausvorschlag(n) == 'orientierung':
        k['orientierung'] = g.orientierung(s, schritt, lambda w, a: intervalle(w, a, schluessel))
    k['hausvorschlag'] = g.hausvorschlag(n)
    return k


def bedingungen(ausruestung, art, doping, test, ohne_alter, einheit):
    ausr = {'raw': 'Ohne Kniebandagen und ohne Stützanzug (Raw; Kniehülsen (Sleeves) erlaubt).',
            'wraps': 'In einer Klasse, in der Kniebandagen erlaubt sind (Wraps).',
            'single-ply': 'In einlagiger Stützausrüstung (Single-ply).',
            'multi-ply': 'In mehrlagiger Stützausrüstung (Multi-ply).'}[ausruestung]
    return [
        'Gültiger Versuch in einem Wettkampf nach Verbandsregeln; bester von drei Versuchen.',
        'Genau eine Wiederholung, nicht aus mehreren geschätzt.',
        'Körpergewicht von der Wettkampfwaage, Alter am Wettkampftag.',
        ausr,
        'Im Dreikampf (Kniebeuge, Bankdrücken, Kreuzheben am selben Tag).' if art == 'dreikampf'
        else 'In einem Wettkampf nur in dieser Übung.',
        'Start in einer als dopinggeprüft geführten Kategorie.' if doping == 'geprueft'
        else 'Start in einer Kategorie, die nicht als dopinggeprüft vermerkt ist.',
    ] + (['Konventionell und Sumo sind in der Quelle nicht getrennt.'] if test == 'deadlift_1rm' else []) + [
        f'Bei {ohne_alter:.0f} von 100 Starts dieser Wertung und dieses Geschlechts fehlt das Alter; sie zählen hier nicht mit. '
        + ('Im Mittel hoben sie weniger.' if doping == 'geprueft' else 'In Kilogramm hoben sie im Mittel weniger.' if einheit == 'kg'
           else 'Je Körpergewicht war keine klare Richtung zu sehen.')]


LAENDER = {'USA': 'in den USA', 'Russia': 'in Russland', 'Australia': 'in Australien', 'France': 'in Frankreich', 'Finland': 'in Finnland',
           'England': 'in England', 'Germany': 'in Deutschland', 'Canada': 'in Kanada', 'Poland': 'in Polen', 'Hungary': 'in Ungarn',
           'Italy': 'in Italien', 'Sweden': 'in Schweden', 'UK': 'im Vereinigten Königreich', 'Japan': 'in Japan', 'India': 'in Indien',
           'New Zealand': 'in Neuseeland', 'Slovakia': 'in der Slowakei', 'Norway': 'in Norwegen', 'Ukraine': 'in der Ukraine',
           'South Africa': 'in Südafrika', 'Brazil': 'in Brasilien', 'Czechia': 'in Tschechien'}


def herkunft(wettkampforte):
    """Ein oder zwei häufigste Länder des Wettkampforts (Nachtrag 13)."""
    n = len(wettkampforte)
    erste_zwei = sorted(Counter(wettkampforte).items(), key=lambda x: (-x[1], x[0]))[:2]
    teile = [f'{100 * z / n:.0f} {LAENDER[land]}' for i, (land, z) in enumerate(erste_zwei) if i == 0 or z / n >= 0.1]
    return f'Von 100 Personen dieser Gruppe starteten rund {" und ".join(teile)}.'


def hinweise(ausruestung, geschlecht, klasse_, alter, wettkampforte):
    """Auflagen aus PRUEFUNG.md §7 und Nachtrag 13."""
    aus = []
    if alter[0] >= 70:
        aus.append('Die Gruppe reicht von 70 bis 79 Jahren; ab 75 liegen die Werte meist tiefer.')
    if klasse_ == {'F': '-47', 'M': '-59'}[geschlecht]:
        aus.append(f'Diese Klasse beginnt hier über {43 if geschlecht == "F" else 53} kg Körpergewicht; Leichtere sind nicht enthalten.')
    if klasse_ in ('84+', '120+'):
        aus.append('Offene Klasse ohne Obergrenze des Körpergewichts.')
    if ausruestung == 'raw' and 30 <= len(wettkampforte) < 120:
        aus.append(herkunft(wettkampforte))
    return aus


def zu_unsicher(k):
    """Nachtrag 12: Halbbreite des Intervalls über 15 % des Medians."""
    o = k.get('orientierung') or {'median': k['p50'], 'ki95': k['ki95'].get('p50')}
    return o['median'] is not None and (o['ki95'][1] - o['ki95'][0]) / 2 > 0.15 * o['median']


def zurueck(ausruestung, geschlecht, klasse_, alter, n):
    """Auflagen aus PRUEFUNG.md; None heisst: übergeben."""
    if ausruestung != 'raw':
        return 'Ausrüstung: in der Prüfung nicht freigegeben, bei Single-ply fehlt das Alter meist.'
    if alter[0] < 20:
        return 'Unter 20 Jahren fehlt das Alter vor allem bei schwächeren Startenden; das Feld ist nach oben verzerrt.'
    if klasse_ == {'F': '-43', 'M': '-53'}[geschlecht]:
        return 'Diese Klasse gibt es nach IPF-Regeln nur für Sub-Junioren und Junioren.'
    if n < g.MINDEST_ANZEIGE:
        return 'Zu wenige Personen.'
    return None


def gruppen_bauen(sammlung, alter_fehlt):
    """sammlung: {(merkmale, test, geschlecht, klasse, alter): {person: (tag, kg, je_kg)}}"""
    def ordnung(s):
        (ausr, art, dop), test, sex, kl, alter = s
        stelle = 0 if kl is None else 1 + [klasse(sex, x) for x in (*KLASSEN[sex], 999)].index(kl)
        return ((ausr, art, dop) != HAUPT, ausr, art, dop, test, sex, stelle, alter)

    gruppen, auftraege = [], []
    for schluessel in sorted(sammlung, key=ordnung):
        (ausr, art, dop), test, sex, kl, alter = schluessel
        fehlt, da = (alter_fehlt[((ausr, art, dop), test if art == 'einzel' else None, sex, x)] for x in (True, False))
        anteil = 100 * fehlt / (fehlt + da)
        for i, (kennzahl, einheit, schritt) in enumerate(KENNZAHLEN):
            merkmale = {'ausruestung': ausr, 'wettkampfart': art, 'doping': dop}
            if kl:
                merkmale['gewichtsklasse'] = kl
            seed = '|'.join(map(str, (ausr, art, dop, test, sex, kl, alter, kennzahl)))
            werte = [w[1 + i] for w in sammlung[schluessel].values()]
            auftraege.append((werte, schritt, seed))
            gruppen.append({'test': test, 'passung': 'wettkampffeld',
                            'bedingungen': bedingungen(ausr, art, dop, test, anteil, einheit)
                            + hinweise(ausr, sex, kl, alter, [w[6] for w in sammlung[schluessel].values()]), 'kennzahl': kennzahl,
                            'einheit': einheit, 'besser': 'hoch', 'geschlecht': GESCHLECHT[sex],
                            'alter_von': alter[0], 'alter_bis': alter[1], 'merkmale': merkmale,
                            'zurueck_grund': zurueck(ausr, sex, kl, alter, len(werte))})
    with Pool(min(4, os.cpu_count() or 1)) as pool:  # Startwert je Gruppe, Ergebnis unabhängig von der Aufteilung
        for x, k in zip(gruppen, pool.starmap(kennwerte, auftraege, chunksize=8)):
            grund = x.pop('zurueck_grund')
            x.update(k, zurueck_grund=grund or ('Unsicherheit zu gross: Das 95-%-Intervall reicht um mehr als 15 % um den Median.' if zu_unsicher(k) else None))
    return gruppen


def vergleichswerte(sammlung):
    """Ohne Intervalle: n, p10, p50, p90 je Gruppe und Kennzahl."""
    aus = {}
    for (test, sex, alter), personen in sorted(sammlung.items()):
        for i, (kennzahl, _, schritt) in enumerate(KENNZAHLEN):
            s = sorted(w[1 + i] for w in personen.values())
            z = {'n': len(s)}
            for p in (10, 50, 90):
                z[f'p{p}'] = (g.runden(g.quantil(s, p / 100), schritt)
                              if len(s) >= g.MINDESTZAHL[p] else None)
            aus[f'{test}|{GESCHLECHT[sex]}|{alter[0]}-{alter[1]}|{kennzahl}'] = z
    return aus


def rechnen(ordner):
    ordner = Path(ordner)
    d = DATENSATZ['dateien'][0]
    pfad = ordner / d['name']
    neuer_stand = g.pruefsumme(pfad) != d['sha256']
    if neuer_stand:
        print('openpowerlifting: neuer Stand (Prüfsumme weicht ab), rechne trotzdem.',
              file=sys.stderr)

    nummern = {}       # Name → zufällige Laufnummer, verlässt die Funktion nie
    alle_namen = set()
    sammlung = {}
    haupt = {}         # (test, geschlecht, alter) → je Variante {person: wert}
    varianten = {k: {} for k in ('erster', 'bester_kg', 'bester_je_kg', 'ipf', 'andere')}
    treffen = {}       # person → erster Wettkampf, True bei einem zweiten
    haupt_zeilen = Counter()
    alter_fehlt = Counter()
    ohne_wert = Counter()
    dq_versucht = Counter()
    dq_ohne = Counter()
    aus = Counter()
    gewichte = [float('inf'), float('-inf')]
    lasten = {t: [float('inf'), float('-inf')] for t, _ in UEBUNGEN}
    zeilen = 0

    with zipfile.ZipFile(pfad) as z:
        name_csv = next(n for n in z.namelist() if n.endswith('.csv'))
        stand = re.search(r'\d{4}-\d{2}-\d{2}', name_csv).group()
        with io.TextIOWrapper(z.open(name_csv), encoding='utf-8', newline='') as f:
            kopf = f.readline().rstrip('\r\n').split(',')
            sp = {n: i for i, n in enumerate(kopf)}
            i_name, i_sex, i_event, i_equip = (sp[x] for x in ('Name', 'Sex', 'Event', 'Equipment'))
            i_alter, i_gew, i_platz = (sp[x] for x in ('Age', 'BodyweightKg', 'Place'))
            i_land, i_ort = sp['Country'], sp['MeetCountry']
            i_tested, i_fed, i_eltern = (sp[x] for x in ('Tested', 'Federation', 'ParentFederation'))
            i_tag, i_meet, i_san = (sp[x] for x in ('Date', 'MeetName', 'Sanctioned'))
            i_wert = {t: sp[s] for t, s in UEBUNGEN}
            i_versuche = {t: [sp[f'{v}{n}Kg'] for n in (1, 2, 3)] for t, v in VERSUCHE.items()}
            for zeile in f:
                r = zeile.rstrip('\r\n').split(',')
                if len(r) != len(kopf):
                    raise ValueError(f'Spaltenzahl in Datenzeile {zeilen + 1}')
                zeilen += 1
                alle_namen.add(r[i_name])
                tag = r[i_tag]
                if tag < AB:
                    aus['vor'] += 1
                    continue
                if tag > stand:
                    aus['nach'] += 1
                    continue
                if r[i_san] != 'Yes':
                    aus['san'] += 1
                    continue
                platz = r[i_platz]
                gewertet = platz == 'G' or platz.isdigit()
                sex, event, equip = r[i_sex], r[i_event], r[i_equip]
                if not gewertet:
                    aus[platz if platz in ('DQ', 'DD', 'NS') else 'platz'] += 1
                    # nur für die Gegenprobe: Fehlversuche im Hauptfeld
                    if (platz == 'DQ' and equip == 'Raw' and event == 'SBD' and r[i_tested] == 'Yes'
                            and sex in KLASSEN and r[i_alter] and r[i_gew]
                            and altersgruppe(r[i_alter])):
                        for test, spalten in i_versuche.items():
                            v = [float(r[i]) for i in spalten if r[i]]
                            if v:
                                dq_versucht[test] += 1
                                dq_ohne[test] += all(x <= 0 for x in v)
                    continue
                if sex not in KLASSEN:
                    aus['sex'] += 1
                    continue
                if equip in AUSRUESTUNG and (event == 'SBD' or event in EINZEL and equip == 'Raw'):
                    m = (AUSRUESTUNG[equip], 'dreikampf' if event == 'SBD' else 'einzel',
                         'geprueft' if r[i_tested] == 'Yes' else 'nicht_vermerkt')
                    alter_fehlt[(m, EINZEL.get(event), sex, not r[i_alter])] += 1
                if not r[i_alter]:
                    aus['ohne_alter'] += 1
                    continue
                gewicht = g.zahl(r[i_gew])
                if gewicht is None:
                    aus['ohne_gewicht'] += 1
                    continue
                if gewicht <= 0:
                    aus['gewicht_unmoeglich'] += 1
                    continue
                if equip not in AUSRUESTUNG:
                    aus['ausruestung'] += 1
                    continue
                ausr = AUSRUESTUNG[equip]
                if event == 'SBD':
                    art, uebungen = 'dreikampf', UEBUNGEN
                elif event in EINZEL and ausr == 'raw':
                    art, uebungen = 'einzel', [(EINZEL[event], None)]
                else:
                    aus['einzel_ausruestung' if event in EINZEL else 'event'] += 1
                    continue
                alter = altersgruppe(r[i_alter])
                if alter is None:
                    x = float(r[i_alter])
                    aus['alter_ungenau' if x != int(x) and 14 <= x <= 79 else 'alter_ausserhalb'] += 1
                    continue
                aus['verwertbar'] += 1
                doping = 'geprueft' if r[i_tested] == 'Yes' else 'nicht_vermerkt'
                merkmale = (ausr, art, doping)
                person = nummern.get(r[i_name])
                if person is None:
                    person = nummern[r[i_name]] = secrets.randbits(62)
                ist_haupt = merkmale == HAUPT
                if ist_haupt:
                    haupt_zeilen['zeilen'] += 1
                    kennung = hash((tag, r[i_fed], r[i_meet]))
                    frueher = treffen.get(person)
                    if frueher is None:
                        treffen[person] = kennung
                    elif frueher is not True and frueher != kennung:
                        treffen[person] = True
                    gewichte = [min(gewichte[0], gewicht), max(gewichte[1], gewicht)]
                    ipf = 'ipf' if 'IPF' in (r[i_eltern], r[i_fed]) else 'andere'
                    haupt_zeilen[ipf] += 1
                for test, _ in uebungen:
                    last = g.zahl(r[i_wert[test]])
                    if last is None or last <= 0:
                        ohne_wert[(merkmale, test)] += 1
                        continue
                    wert = (tag, last, last / gewicht, gewicht, r[i_land], geburtsjahre(tag, r[i_alter]), r[i_ort])
                    juengste(sammlung.setdefault((merkmale, test, sex, None, alter), {}),
                             person, wert)
                    if not ist_haupt:
                        continue
                    juengste(sammlung.setdefault(
                        (merkmale, test, sex, klasse(sex, gewicht), alter), {}), person, wert)
                    lasten[test] = [min(lasten[test][0], last), max(lasten[test][1], last)]
                    k = (test, sex, alter)
                    erste(varianten['erster'].setdefault(k, {}), person, wert)
                    juengste(varianten[ipf].setdefault(k, {}), person, wert)
                    for name, stelle in (('bester_kg', 1), ('bester_je_kg', 2)):
                        ziel = varianten[name].setdefault(k, {})
                        if person not in ziel or wert[stelle] > ziel[person][stelle]:
                            ziel[person] = wert

    personen_datei = len(alle_namen)
    personen = len(nummern)
    namen = {nummer: namensteile(name) for name, nummer in nummern.items()}
    vorher = sum(map(len, sammlung.values()))
    for k, v in sammlung.items():
        sammlung[k] = zusammenfuehren(v, namen)
    vertauscht = vorher - sum(map(len, sammlung.values()))
    del alle_namen, nummern, namen

    haupt = {(t, s, a): v for (m, t, s, kl, a), v in sammlung.items() if m == HAUPT and kl is None}
    bester = vergleichswerte(varianten['bester_kg'])
    bester.update({k: v for k, v in vergleichswerte(varianten['bester_je_kg']).items()
                   if k.endswith('je_koerpergewicht')})
    proben = {
        'stand': stand,
        'hinweis': 'Nur Gruppenzahlen der Hauptgruppe (Raw, Dreikampf, geprüft), Geschlecht × Alter.',
        'zeilen': zeilen, 'personen_datei': personen_datei, 'personen_verwertbar': personen,
        'hauptgruppe': {
            'zeilen': haupt_zeilen['zeilen'], 'personen': len(treffen),
            'personen_mit_mehr_als_einem_wettkampf': sum(v is True for v in treffen.values()),
            'zeilen_ipf': haupt_zeilen['ipf'], 'zeilen_andere': haupt_zeilen['andere'],
            'koerpergewicht_min_max': gewichte, 'last_min_max': lasten,
        },
        'ohne_gueltigen_wert': {'|'.join((*m, t)): n for (m, t), n in sorted(ohne_wert.items())},
        'disqualifiziert_hauptfeld': {
            t: {'zeilen_mit_versuch': dq_versucht[t], 'davon_ohne_gueltigen': dq_ohne[t]}
            for t, _ in UEBUNGEN},
        'vertauschte_namen_zusammengefuehrt_alle_gruppen': vertauscht,
        'juengster': vergleichswerte(haupt),
        'erster': vergleichswerte(varianten['erster']),
        'bester': bester,
        'ipf': vergleichswerte(varianten['ipf']),
        'andere_gepruefte': vergleichswerte(varianten['andere']),
    }
    (ordner / 'gegenproben.json').write_text(
        json.dumps(proben, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    del varianten, haupt

    ausschluesse = [{'grund': grund, 'zeilen': aus[k]} for k, grund in (
        ('vor', 'Wettkampf vor dem 01.01.2020'),
        ('nach', 'Wettkampfdatum nach dem Stand der Datei'),
        ('san', 'Nicht als sanktioniert geführt'),
        ('DQ', 'Disqualifiziert'),
        ('DD', 'Positiver Dopingbefund'),
        ('NS', 'Nicht angetreten'),
        ('platz', 'Sonstige Platzierung ohne Zahl oder G'),
        ('sex', 'Geschlecht weder M noch F'),
        ('ohne_alter', 'Alter fehlt'),
        ('ohne_gewicht', 'Körpergewicht fehlt'),
        ('gewicht_unmoeglich', 'Körpergewicht nicht grösser als 0'),
        ('ausruestung', 'Ausrüstung Unlimited oder Straps'),
        ('event', 'Wettkampfart weder Dreikampf noch Einzel Bank oder Kreuzheben'),
        ('einzel_ausruestung', 'Einzelwettkampf in anderer Ausrüstung als Raw'),
        ('alter_ungenau', 'Ungenaues Alter über eine Gruppengrenze oder den Rand'),
        ('alter_ausserhalb', 'Alter unter 14 oder ab 80 Jahren'))]
    for test, spalte in UEBUNGEN:
        ausschluesse.append({
            'grund': f'Nur {spalte}: kein gültiger Wert (zählt je Übung, Zeile bleibt für die übrigen)',
            'zeilen': sum(n for (_, t), n in ohne_wert.items() if t == test)})

    return g.ergebnis(
        DATENSATZ['id'], art='empirisch',
        zuschreibung=f'OpenPowerlifting (openpowerlifting.org), Datenstand {stand}. '
                     'Eigene Auswertung.',
        lizenz='gemeinfrei',
        auswahl='Verglichen wird nur mit Menschen, die an Kraftdreikampf- oder Einzelwettkämpfen '
                'teilgenommen und dort gültig gehoben haben, nicht mit der Allgemeinheit oder mit '
                'Trainierenden ohne Wettkampf. Viele sind nur einmal angetreten, fast die Hälfte in den USA. '
                'Starts ohne bekanntes Alter fehlen. Gezählt wird nach dem Namen in der Quelle; Einzelne können doppelt vorkommen.',
        ausschluesse=ausschluesse, gruppen=gruppen_bauen(sammlung, alter_fehlt))


def main():
    import argparse
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--ordner', type=Path, default=HIER.parents[2] / 'forschungsdaten' / 'opl')
    a = p.parse_args()
    ziel = HIER.parents[1] / 'docs' / 'forschung' / 'referenzdb' / 'werte' / 'openpowerlifting.json'
    daten = rechnen(a.ordner)
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_text(g.als_json(daten), 'utf-8')
    print(f'{len(daten["gruppen"])} Gruppen → {ziel}')


if __name__ == '__main__':
    sys.dont_write_bytecode = True
    main()
