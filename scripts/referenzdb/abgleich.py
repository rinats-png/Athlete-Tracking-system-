"""Vergleicht die erste Rechnung ungerundet mit der unabhängigen zweiten (Plan §8).

Aufruf: python3 -I scripts/referenzdb/abgleich.py <datensatz-id>
Die zweite Rechnung liegt ausserhalb des Repositorys unter forschungsdaten/kontrolle/.
Rückkehrcode 1 bei jeder Abweichung.
"""
import importlib
import json
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
import gemeinsam as g  # noqa: E402

DATEN = Path('/home/user/forschungsdaten')
PROZENTE = ('p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95')


def modul(datensatz_id):
    for pfad in sorted(HIER.glob('*.py')):
        if pfad.stem in ('gemeinsam', 'laden', 'abgleich', 'verzeichnis') or pfad.stem.startswith('kontrolle'):
            continue
        m = importlib.import_module(pfad.stem)
        if getattr(m, 'DATENSATZ', {}).get('id') == datensatz_id:
            return m
        for eintrag in getattr(m, 'MEHRERE', []):
            if eintrag.DATENSATZ['id'] == datensatz_id:
                return eintrag
    raise SystemExit(f'kein Modul für {datensatz_id}')


def sprint(m, erste, zweite):
    kz = {'zeit_10m': 't10', 'zeit_20m': 't20', 'zeit_30m': 't30', 'zeit_40m': 't40', 'abschnitt_20_40m': 't20_40'}
    alter = {'unter20': (None, 19), '20-29': (20, 29), '30-39': (30, 39)}
    for x in erste:  # Die zweite Rechnung enthält den Zuschlag der Autoren noch, der Abschnitt hebt ihn auf.
        if x['kennzahl'] != 'abschnitt_20_40m':
            for p in PROZENTE:
                if x[p] is not None:
                    x[p] += m.ZUSCHLAG
                    x['ki95'][p] = [u + m.ZUSCHLAG for u in x['ki95'][p]]
    a = {(kz[x['kennzahl']], x['geschlecht'], x['alter_von'], x['alter_bis'], x['merkmale'].get('sport')): x for x in erste}
    b = {(x['kennzahl'], x['geschlecht'], *alter.get(x['merkmale'].get('alter'), (None, None)),
          None): x for x in zweite['gruppen'] if 'sport' not in x['merkmale']}
    return a, b


def cmj(m, erste, zweite):
    """Nur Kennzahlen, die die erste Rechnung ausgibt; die zweite hat weitere Spalten."""
    def name(k):
        for text, kurz in (('from Take Off V', 'absprunggeschwindigkeit'), ('from Flight T', 'flugzeit'), ('Eccentric Deceleration', 'kraftmessplatte')):
            if text in k:
                return ('bremsimpuls' if kurz == 'kraftmessplatte' else 'sprunghoehe', kurz, 'beidbeinig' if 'BILATERAL' in k else 'links')
        return None
    a = {(x['kennzahl'], x['merkmale'].get('verfahren'), x['merkmale']['sprung'], x['merkmale']['population'], x['geschlecht']): x
         for x in erste if x['merkmale']['sprung'] in ('beidbeinig', 'links')}
    b = {(*name(x['kennzahl']), x['merkmale']['gruppe'], x['geschlecht']): x for x in zweite['gruppen'] if name(x['kennzahl'])}
    return a, b


def opl(m, erste, zweite):
    uebung = {'back_squat_1rm': 'kniebeuge', 'bench_press_1rm': 'bankdruecken', 'deadlift_1rm': 'kreuzheben'}
    kz = {'last': 'last_kg', 'last_je_koerpergewicht': 'last_je_kg'}
    a = {(x['merkmale']['ausruestung'], x['merkmale']['wettkampfart'], x['merkmale']['doping'] == 'geprueft', uebung[x['test']],
          x['geschlecht'], x['merkmale'].get('gewichtsklasse', '').lstrip('-') or None, x['alter_von'], x['alter_bis'],
          kz[x['kennzahl']]): x for x in erste}
    # Einzelwettkämpfe in Stützausrüstung verlangt der Plan nicht; nur die zweite Rechnung hat sie.
    b = {(x['ausruestung'].lower(), x['art'], x['geprueft'], x['uebung'], x['geschlecht'], x['klasse'], x['alter_von'], x['alter_bis'],
          x['kennzahl']): x for x in zweite['gruppen'] if x['art'] == 'dreikampf' or x['ausruestung'] == 'Raw'}
    return a, b


def schwimmen(m, erste, zweite):
    lage = {'FR': 'freistil', 'BA': 'ruecken', 'BR': 'brust', 'BU': 'schmetterling'}
    b = {(t['geschlecht'], lage.get(t['lage']), t['strecke'], 'querschnitt' if t['art'] == 'cross' else 'laengsschnitt',
          str(t['alter']).split('-')[0]): t for t in zweite['tabellen']}
    fehler = 0
    for x in erste:
        me = x['merkmale']
        t = b[(x['geschlecht'], me['lage'], me['strecke_m'], me['analyse'], str(x['alter_von']))]
        for p, wert in x['perzentile'].items():
            if abs(wert - t['perzentile'][p]) > 1e-6:
                fehler += 1
                print('  Abweichung', x['test'], x['geschlecht'], x['alter_von'], me['analyse'], p, wert, t['perzentile'][p])
    print(f'{len(erste)} Tabellenzeilen verglichen, {fehler} Abweichungen')
    return fehler


def ausdauer(m, erste, zweite):
    def schluessel(x):
        return x['geschlecht'], x['alter_von'], x['alter_bis']
    b = {}
    for x in zweite['gruppen']:
        if x['datensatz'] == m.DATENSATZ['id']:
            b[schluessel(x)] = {'n': x['n'], **{p: v['wert'] for p, v in x['perzentile'].items()},
                                'ki95': {p: v['ki95'] for p, v in x['perzentile'].items()}}
    return {schluessel(x): x for x in erste}, b


def sprung(m, erste, zweite):
    def schluessel(x):
        klasse = x['merkmale'].get('altersklasse')
        return x['test'], x['geschlecht'], klasse or (None if x['alter_von'] != x['alter_bis'] else x['alter_von'])
    b = {(x['test'], x['geschlecht'], x['alter']): x for x in zweite['gruppen'] if x['datensatz'] == m.DATENSATZ['id']}
    return {schluessel(x): x for x in erste}, b


SPRUNG = ('sprung-untrainiert-17298', 'laas-fussball-laengsschnitt-15542515', 'kroatien-u15-327878', 'fussball-elite-pmc9080430',
          'irland-plank-235293', 'china-studierende-20293', 'rugby-league-u15-155047')
JE_EINHEIT = {'cm': 0.5, 'm': 0.01, 's': 0.01}
ARTEN = {'sprint-pjonbm': (sprint, 'sprint', 0.01), 'cmj-15525532': (cmj, 'cmj_bremsimpuls', 0.1),
         'openpowerlifting': (opl, 'openpowerlifting', None), 'schwimmen-born': (None, 'schwimmen', None),
         'conte-college-15-meilen': (ausdauer, 'ausdauer', 1), 'katalonien-20m-shuttle': (ausdauer, 'ausdauer', 0.5),
         'rubin-tschechien-fitness-jugend': (ausdauer, 'ausdauer', 1),
         **{i: (sprung, 'sprung', JE_EINHEIT) for i in SPRUNG}}


def main():
    datensatz_id = sys.argv[1]
    zuordnung, datei, schritt = ARTEN[datensatz_id]
    m = modul(datensatz_id)
    g.runden = lambda x, s: x
    erste = m.rechnen(DATEN / m.DATENSATZ.get('ordner', datensatz_id))['gruppen']
    zweite = json.loads((DATEN / 'kontrolle' / f'{datei}.json').read_text('utf-8'))
    if zuordnung is None:
        return 1 if schwimmen(m, erste, zweite) else 0
    a, b = zuordnung(m, erste, zweite)
    if len(a) != len(erste) and datensatz_id != 'cmj-15525532':
        raise SystemExit('Schlüssel der ersten Rechnung nicht eindeutig')
    nur_a, nur_b = [k for k in a if k not in b], [k for k in b if k not in a]
    print(f'Gruppen: erste {len(a)}, zweite {len(b)}, nur erste {len(nur_a)}, nur zweite {len(nur_b)}', nur_a[:4], nur_b[:4])
    n_ab = wert_ab = ki_ab = werte = kis = 0
    for k in a.keys() & b.keys():
        x, y = a[k], b[k]
        if x['n'] != y['n']:
            n_ab += 1
            if n_ab <= 8:
                print('  n', k, x['n'], y['n'])
        for p in PROZENTE:
            if (x.get(p) is None) != (y.get(p) is None):
                wert_ab += 1
            elif x.get(p) is not None:
                werte += 1
                if abs(x[p] - y[p]) > 1e-6:
                    wert_ab += 1
                    if wert_ab <= 8:
                        print('  Wert', k, p, x[p], y[p])
                (u1, o1), (u2, o2) = x['ki95'][p], y['ki95'][p]
                je = 1 if x['test'] == 'plank_hold' else schritt[x['einheit']] if isinstance(schritt, dict) else schritt
                grenze = max(je or (0.01 if 'je' in str(x['kennzahl']) else 0.5), 0.1 * max(o1 - u1, o2 - u2)) + 1e-9
                kis += 1
                if abs(u1 - u2) > grenze or abs(o1 - o2) > grenze:
                    ki_ab += 1
                    if ki_ab <= 8:
                        print('  KI', k, p, x['ki95'][p], y['ki95'][p])
    print(f'n abweichend {n_ab} | Perzentile {werte} verglichen, {wert_ab} abweichend | Intervalle {kis}, {ki_ab} ausserhalb der Toleranz')
    return 1 if nur_a or nur_b or n_ab or wert_ab or ki_ab else 0


if __name__ == '__main__':
    sys.exit(main())
