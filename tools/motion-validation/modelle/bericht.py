"""Auswertung Modellvergleich und Hybride (R13.20-H) – liest nur Zwischenspeicher, rechnet keine Posen.

Eingaben (alle unter <KYDON_DATEN>/_ergebnisse/r13-20h/): punkte/<modell>/…, zaehlung/<quelle>/…,
hybrid/_zusammenfassung.json; Katalog tools/motion-validation/modelle/katalog.json.

Ausgaben:
  docs/r13/r13-20-modelle.json                         art «verfahrensvergleich» (nur aggregiert, Personen pseudonym)
  <KYDON_DATEN>/_ergebnisse/berichte/r13-20-modelle-*.json  weitere Dashboard-Berichte (Matrizen, Geräteklassen)
  <r13-20h>/bericht-detail.json                        alles inkl. je Video (bleibt außerhalb des Repos)

  /home/user/kydon-daten/_venv-modelle/bin/python -I bericht.py [--datensatz mydeadlift]

Statistik: Anteil exakt gezählter Videos mit Wilson-95-%-Intervall; gepaarter Vergleich gegen
mediapipe-lite mit exaktem McNemar-Test (zweiseitig, Binomial auf den ungleichen Paaren). Keine
Ursachenaussage aus Quoten allein; je Video liegen die Gründe (Regel/Pose) im Detailbericht.
"""
import argparse
import json
import math
import statistics as st
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
import gemeinsam as g  # noqa: E402
import hybride as h  # noqa: E402

REPO = HIER.parents[2]
UEBUNG = 'Kreuzheben seitlich (MyDeadlift)'
GELENKE = {'Schulter L': 11, 'Schulter R': 12, 'Ellbogen L': 13, 'Ellbogen R': 14, 'Handgelenk L': 15, 'Handgelenk R': 16,
           'Hüfte L': 23, 'Hüfte R': 24, 'Knie L': 25, 'Knie R': 26, 'Sprunggelenk L': 27, 'Sprunggelenk R': 28,
           'Ferse L': 29, 'Ferse R': 30, 'Fußspitze L': 31, 'Fußspitze R': 32}
REFERENZEN = ['mediapipe-lite', 'mediapipe-heavy']


def wilson(k, n, z=1.96):
    if n == 0:
        return (None, None)
    p = k / n
    m = (p + z * z / (2 * n)) / (1 + z * z / n)
    r = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return (round(m - r, 3), round(m + r, 3))


def mcnemar(b, c):
    """Exakter zweiseitiger McNemar-Test: b = nur A richtig, c = nur B richtig."""
    n = b + c
    if n == 0:
        return 1.0
    k = min(b, c)
    p = sum(math.comb(n, i) for i in range(k + 1)) / 2 ** n
    return round(min(1.0, 2 * p), 4)


def zaehlungen(ds):
    """{quelle: {variante: {sha: {'wdh': n, 'grund': str|None, 'ms': ..}}}}"""
    aus = defaultdict(lambda: defaultdict(dict))
    z = g.AUS / 'zaehlung'
    if not z.exists():
        return aus
    for q in sorted(z.iterdir()):
        for f in q.glob('[0-9a-f]*.json'):
            d = json.loads(f.read_text())
            for art, v in d['varianten'].items():
                r = next((x for x in v['auswertung']['regeln'] if x['regel'] == 'deadlift'), None)
                if r is None:
                    continue
                s = r['summary']
                n = len(s['reps'])
                grund = None
                if n == 0:
                    if s.get('rejected'):
                        grund = 'Regel: ' + ','.join(sorted(s['rejected']))
                    elif s.get('unassessable'):
                        grund = 'Pose: ' + ','.join(sorted(s['unassessable']))
                    else:
                        grund = 'kein Bewegungskandidat'
                ansicht = next(((x.get('assessment') or x).get('quality', {}).get('view') for x in [*s['reps'], *s.get('skipped', [])]
                                if (x.get('assessment') or x).get('quality')), None)
                aus[q.name][art][d['videohash']] = {'wdh': n, 'grund': grund, 'ansicht': ansicht,
                                                    'reps': [(x.get('startT'), x.get('endT')) for x in s['reps']]}
    return aus


_FLUSS = {}


def fluss_zyklus(sha, ds='mydeadlift'):
    """Vom Posenmodell unabhängiger Ereignisbezug: Zeitspanne des einen Flusszyklus (R13-X1, erster bis letzter
    Umkehrpunkt), nur wenn die drei Flusssignale einig sind und genau 1 Zyklus finden; sonst None."""
    if sha not in _FLUSS:
        f = g.ERGEBNISSE / ds / 'optflow' / f'{sha}.json'
        z = None
        if f.exists():
            d = json.loads(f.read_text())
            u = d['verfahren']['farnebackVertikal']['umkehrpunkte']
            if d.get('einig') and d.get('zyklen') == 1 and len(u) >= 3:
                z = (float(u[0][1]), float(u[-1][1]))
        _FLUSS[sha] = z
    return _FLUSS[sha]


EREIGNIS_UEBERLAPP = 0.5  # vor der Auswertung festgelegt: mind. die Hälfte der gezählten Wiederholung im Flusszyklus


def ereignis(w, sha):
    """'erkannt' | 'zufaellig' (Zahl stimmt, gezählte Bewegung liegt nicht im Flusszyklus) | 'ungeprueft' | None (Zahl ≠ 1)."""
    if w['wdh'] != 1:
        return None
    z = fluss_zyklus(sha)
    if z is None or not w.get('reps') or w['reps'][0][0] is None:
        return 'ungeprueft'
    a, b = w['reps'][0]
    ueber = max(0.0, min(b, z[1]) - max(a, z[0]))
    return 'erkannt' if ueber >= EREIGNIS_UEBERLAPP * max(b - a, 1e-6) else 'zufaellig'


def kennzahlen(werte, videos, personen):
    n = len(videos)
    k = sum(1 for v in videos if werte[v]['wdh'] == 1)
    je_person = defaultdict(lambda: [0, 0])
    for v in videos:
        je_person[personen[v]][1] += 1
        je_person[personen[v]][0] += werte[v]['wdh'] == 1
    lo, hi = wilson(k, n)
    ev = Counter(ereignis(werte[v], v) for v in videos)
    erkannt = ev.get('erkannt', 0) + ev.get('ungeprueft', 0)  # ungeprüft zählt nicht als falsch, wird aber ausgewiesen
    anteile = {p: a / b for p, (a, b) in je_person.items() if b}
    auswertbar = sum(1 for v in videos if not (werte[v]['grund'] or '').startswith('Pose:'))
    je_kat, je_ansicht = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0])
    for v in videos:
        for tab, schl in ((je_kat, KATEGORIE.get(v, '?')), (je_ansicht, werte[v].get('ansicht') or 'unbekannt')):
            tab[schl][1] += 1
            tab[schl][0] += werte[v]['wdh'] == 1
    return {'n': n, 'exakt': k, 'exakt_anteil': round(k / n, 3) if n else None, 'ci_unten': lo, 'ci_oben': hi,
            'null': sum(1 for v in videos if werte[v]['wdh'] == 0), 'mehr': sum(1 for v in videos if werte[v]['wdh'] > 1),
            'ereignis': {'erkannt': ev.get('erkannt', 0), 'zufaellig_richtig': ev.get('zufaellig', 0), 'ungeprueft': ev.get('ungeprueft', 0),
                         'erkannt_anteil': round(erkannt / n, 3) if n else None, 'ci': wilson(erkannt, n)},
            'auswertbar_anteil': round(auswertbar / n, 3) if n else None,
            'personen': {'median': round(st.median(anteile.values()), 3) if anteile else None,
                         'schlechteste': min(anteile, key=anteile.get) if anteile else None,
                         'schlechteste_anteil': round(min(anteile.values()), 3) if anteile else None,
                         'spanne': round(max(anteile.values()) - min(anteile.values()), 3) if anteile else None,
                         'sd': round(st.pstdev(anteile.values()), 3) if len(anteile) > 1 else None},
            'je_ausfuehrung': {kk: {'exakt': a, 'n': b, 'ci': wilson(a, b)} for kk, (a, b) in sorted(je_kat.items())},
            'je_ansicht_geschaetzt': {kk: {'exakt': a, 'n': b} for kk, (a, b) in sorted(je_ansicht.items())},
            'gruende': dict(Counter(werte[v]['grund'] for v in videos if werte[v]['grund'])),
            'je_person': {p: {'exakt': a, 'n': b, 'anteil': round(a / b, 3), 'ci': wilson(a, b)} for p, (a, b) in sorted(je_person.items())}}


KATEGORIE = {}  # sha → Ausführung (GB richtig, LLK Knie über Zehen, PB runder Rücken), aus dem Manifest


def laufzeit(modell, ds, videos):
    proc, lade, rss, heap = [], [], [], []
    for sha in videos:
        f = h.ordner_punkte(modell, ds) / f'{sha}.json'
        if not f.exists():
            continue
        d = json.loads(f.read_text())
        E = d['ergebnis']
        proc += [b['procMs'] for b in E['bilder'] if b.get('procMs')]
        L = E['leistung']
        lm = L.get('ladeMs') or (E.get('erkennung') or {}).get('loadMs')
        if lm:
            lade.append(lm)
        if L.get('maxRssMb'):
            rss.append(L['maxRssMb'])
        sp = L.get('speicherMb')
        if isinstance(sp, dict):
            sp = sp.get('jsHeapUsed') or sp.get('used') or None
        if isinstance(sp, (int, float)):
            heap.append(sp)
    if not proc:
        return None
    a = np.asarray(proc)
    return {'bilder': len(a), 'ms_median': round(float(np.median(a)), 1), 'ms_mittel': round(float(a.mean()), 1),
            'ms_p95': round(float(np.percentile(a, 95)), 1), 'lade_ms_median': round(float(np.median(lade)), 0) if lade else None,
            'rss_mb_max': round(max(rss), 0) if rss else None, 'heap_mb_max': round(max(heap), 1) if heap else None}


def gelenkqualitaet(modell, referenz, ds, videos):
    """Normierter Punktabstand (Rumpflänge der Referenz, seitenverhältnisgerecht) je Gelenk; nur Bilder, in
    denen beide das Gelenk sichtbar haben. Median der Videomediane. Dazu Sichtbarkeitsanteil des Modells."""
    je = defaultdict(list)
    sicht = defaultdict(list)
    for sha in videos:
        M, R = h.lade(modell, sha, ds), h.lade(referenz, sha, ds)
        if M is None or R is None:
            continue
        idx = h.ausrichten(R, M)
        m = M['raw'][idx]
        t = h.rumpf(R['raw'], R['aspect'])
        for name, j in GELENKE.items():
            vm = np.nan_to_num(m[:, j, 3]) >= 0.5
            sicht[name].append(float(vm.mean()))
            ok = vm & (np.nan_to_num(R['raw'][:, j, 3]) >= 0.5) & (t > 1e-6)
            if ok.sum() < 5:
                continue
            d = m[ok, j, :2] - R['raw'][ok, j, :2]
            d[:, 0] *= R['aspect'][ok]
            je[name].append(float(np.median(np.linalg.norm(d, axis=1) / t[ok])))
    return {name: {'abstand_median': round(st.median(je[name]), 3) if je[name] else None,
                   'abstand_p90_videos': round(float(np.percentile(je[name], 90)), 3) if je[name] else None,
                   'videos': len(je[name]), 'sichtbar_anteil': round(st.mean(sicht[name]), 3) if sicht[name] else None}
            for name in GELENKE}


def gleichheit(a, b, ds, videos, ordner_b=None):
    """Größte Punktabweichung zweier Läufe desselben Modells (Wiederholbarkeit)."""
    mx, n = 0.0, 0
    for sha in videos:
        A = h.lade(a, sha, ds)
        fb = (ordner_b / f'{sha}.json') if ordner_b else None
        if A is None or fb is None or not fb.exists():
            continue
        B = json.loads(fb.read_text())['ergebnis']['bilder']
        if len(B) != len(A['raw']):
            mx = float('inf')
            continue
        for i, bb in enumerate(B):
            if bb.get('raw') is None:
                continue
            r = np.asarray([p[:3] for p in bb['raw']], dtype=float)
            mx = max(mx, float(np.nanmax(np.abs(r[:, :2] - A['raw'][i, :, :2]))))
        n += 1
    return {'videos': n, 'max_abweichung_normiert': mx}


def kombiniere(pose, grund, fluss, regel):
    """K1 «min» und K2 «ersatz» (fluss.py); rein."""
    if regel == 'min':
        return min(pose, fluss)
    if regel == 'ersatz':
        pose_fehlt = pose == 0 and (grund is None or grund.startswith('Pose') or grund == 'kein Bewegungskandidat')
        return fluss if pose_fehlt else pose
    raise ValueError(regel)


def fluss_auswertung(Z, ds, probe, personen):
    """Posen allein, Fluss allein, K1, K2 – real (Stichprobe ∪ Kontrollvideos) und künstlich verändert."""
    import fluss as F
    kon_datei = g.ERGEBNISSE / ds / 'optflow' / '_kontrollen.json'
    if not kon_datei.exists():
        return {}
    kon = {v['id']: v for v in json.loads(kon_datei.read_text())['videos']}
    id_von = {e['sha256']: e['id'] for e in g.entwicklung(g.manifest(ds))}
    aus = {'hinweis': 'künstlich veränderte Kontrollen getrennt von realen Aufnahmen lesen; Fluss = Median der drei Flusssignale (R13-X1)', 'real': {}, 'veraendert': {}}
    # real: Stichprobe, Fluss aus optflow/<hash>.json
    a_quelle = {'mediapipe-lite': ('mediapipe-lite', 'mp'), 'rtmpose-m': ('rtmpose-m-halpe26', 'schwelle'),
                'movenet-lightning': ('movenet-lightning', 'schwelle'), 'movenet-thunder': ('movenet-thunder', 'schwelle')}
    for modell, (q, art) in a_quelle.items():
        werte = Z.get(q, {}).get(art, {})
        zeilen = []
        for sha in probe:
            f = g.ERGEBNISSE / ds / 'optflow' / f'{sha}.json'
            if sha not in werte or not f.exists():
                continue
            fl = json.loads(f.read_text())['zyklen']
            w = werte[sha]
            zeilen.append((w['wdh'], fl, kombiniere(w['wdh'], w['grund'], fl, 'min'), kombiniere(w['wdh'], w['grund'], fl, 'ersatz')))
        if zeilen:
            n = len(zeilen)
            aus['real'][modell] = {'n': n, **{name: {'exakt': sum(1 for z in zeilen if z[i] == 1), 'ci': wilson(sum(1 for z in zeilen if z[i] == 1), n)}
                                              for i, name in enumerate(['posen', 'fluss', 'K1_min', 'K2_ersatz'])}}
    for modell in F.quellen(ds):
        je = {}
        for art in F.VERAENDERUNGEN:
            werte = Z.get(f'kontrolle-{modell}-{art}', {}).get('mp', {})
            zeilen = []
            for sha, w in werte.items():
                k = kon.get(id_von.get(sha))
                if not k:
                    continue
                fl = k[art][0]
                zeilen.append((w['wdh'], fl, kombiniere(w['wdh'], w['grund'], fl, 'min'), kombiniere(w['wdh'], w['grund'], fl, 'ersatz')))
            if not zeilen:
                continue
            soll, n = F.ERWARTET[art], len(zeilen)
            je[art] = {'erwartet': soll, 'n': n, **{name: {'richtig': sum(1 for z in zeilen if z[i] == soll),
                                                           'verteilung': dict(Counter(str(z[i]) for z in zeilen))}
                                                    for i, name in enumerate(['posen', 'fluss', 'K1_min', 'K2_ersatz'])}}
        if je:
            aus['veraendert'][modell] = je
    return aus


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--datensatz', default='mydeadlift')
    ap.add_argument('--alle', action='store_true', help='alle Entwicklungsvideos statt der Stichprobe (Lenovo)')
    a = ap.parse_args()
    ds = a.datensatz
    kat = g.katalog()
    man = g.manifest(ds)
    probe = [e['sha256'] for e in (g.entwicklung(man) if a.alle else g.stichprobe(man))]
    alle = [e['sha256'] for e in g.entwicklung(man)]
    personen = {e['sha256']: e['person'] for e in g.entwicklung(man)}
    KATEGORIE.update({e['sha256']: e.get('labels', {}).get('kategorie', '?') for e in g.entwicklung(man)})
    Z = zaehlungen(ds)
    if 'rtmpose-m-halpe26' not in Z and 'rtmpose-m-r13x1' in Z:
        Z['rtmpose-m-halpe26'] = Z['rtmpose-m-r13x1']  # gleiche Punkte (R13-X1-Zwischenspeicher, s. hybride.ordner_punkte)
    detail = {'datensatz': ds, 'stichprobe': len(probe), 'alle': len(alle), 'modelle': {}, 'hybride': {}, 'geraete': {}, 'nachtraeglich': {}}

    # ---------------------------------------------------------------- A: Einzelmodelle
    def bester_wert(q):
        """Variante «mp» bzw. für Fremdmodelle beide Varianten; Hauptwert «schwelle» (vor dem Lauf festgelegt)."""
        if q not in Z:
            return {}
        return {art: Z[q][art] for art in Z[q]}

    zeilen = []
    # Paarbezug MediaPipe lite: eigener Lauf (r13-20h); solange er fehlt, der R13-P-Lauf (gleiches Modell, gleiche Seite)
    lite = Z.get('mediapipe-lite', {}).get('mp') or Z.get('mediapipe-lite-r13p', {}).get('mp', {})
    detail['paarbezug_lite'] = 'mediapipe-lite (r13-20h)' if Z.get('mediapipe-lite', {}).get('mp') else 'mediapipe-lite-r13p (R13-P-Zwischenspeicher)'
    for mid, m in kat.items():
        if m['status'] != 'ausgefuehrt':
            continue
        varianten = bester_wert(mid)
        eintrag = {'katalog': {k: m.get(k) for k in ('familie', 'kommerziell', 'lizenzCode', 'lizenzGewichte', 'imProdukt')},
                   'groesse_mb': round(sum(d.get('bytes', 0) for d in m['dateien']) / 1e6, 1), 'zaehlung': {}}
        for art, werte in varianten.items():
            vids = [v for v in probe if v in werte]
            kz = kennzahlen(werte, vids, personen)
            gem = [v for v in vids if v in lite]
            b = sum(1 for v in gem if lite[v]['wdh'] == 1 and werte[v]['wdh'] != 1)
            c = sum(1 for v in gem if lite[v]['wdh'] != 1 and werte[v]['wdh'] == 1)
            kz['gegen_lite'] = {'n': len(gem), 'nur_lite_richtig': b, 'nur_dieses_richtig': c, 'mcnemar_p': mcnemar(b, c)}
            eintrag['zaehlung'][art] = kz
        eintrag['laufzeit'] = laufzeit(mid, ds, probe)
        eintrag['gelenke'] = {r: gelenkqualitaet(mid, r, ds, probe) for r in REFERENZEN if r != mid}
        detail['modelle'][mid] = eintrag
        haupt = eintrag['zaehlung'].get('mp') or eintrag['zaehlung'].get('schwelle')
        if haupt:
            L = eintrag['laufzeit'] or {}
            knie = (eintrag['gelenke'].get('mediapipe-lite') or {}).get('Knie L', {})
            zeilen.append({'verfahren': mid, 'architektur': 'A', 'uebung': UEBUNG, 'perspektive': 'seitlich', 'person': 'alle',
                           'variante': 'mp' if 'mp' in eintrag['zaehlung'] else 'schwelle',
                           'exakt_anteil': haupt['exakt_anteil'], 'ci_unten': haupt['ci_unten'], 'ci_oben': haupt['ci_oben'],
                           'erkannt_anteil': haupt['ereignis']['erkannt_anteil'], 'zufaellig_richtig': haupt['ereignis']['zufaellig_richtig'],
                           'auswertbar_anteil': haupt['auswertbar_anteil'], 'person_median': haupt['personen']['median'],
                           'person_schlechteste': haupt['personen']['schlechteste_anteil'],
                           'ms_bild': L.get('ms_median'), 'ms_bild_p95': L.get('ms_p95'), 'lade_ms': L.get('lade_ms_median'),
                           'groesse_mb': eintrag['groesse_mb'], 'knie_abstand_rumpf': knie.get('abstand_median'),
                           'kommerziell': m['kommerziell'], 'mcnemar_p_gegen_lite': haupt['gegen_lite']['mcnemar_p'], 'n': haupt['n']})
            for p, w in haupt['je_person'].items():
                zeilen.append({'verfahren': mid, 'architektur': 'A', 'uebung': f'{UEBUNG} · {p}', 'perspektive': 'seitlich', 'person': p,
                               'exakt_anteil': w['anteil'], 'ci_unten': wilson(w['exakt'], w['n'])[0], 'ci_oben': wilson(w['exakt'], w['n'])[1],
                               'ms_bild': L.get('ms_median'), 'kommerziell': m['kommerziell'], 'n': w['n']})

    # Vollläufe aller 131 Entwicklungsvideos (R13-P, R13-X1) zum Vergleich
    for q, art in [('mediapipe-lite-r13p', 'mp'), ('mediapipe-lite-r13p', 'schwelle'), ('rtmpose-m-r13x1', 'schwelle'), ('rtmpose-m-r13x1', 'roh'), ('rtmpose-m-r13x1', 'skaliert')]:
        werte = Z.get(q, {}).get(art)
        if werte:
            vids = [v for v in alle if v in werte]
            kz = kennzahlen(werte, vids, personen)
            detail['modelle'].setdefault(q, {'zaehlung': {}})['zaehlung'][art] = kz
            # dieselben Läufe auf der Stichprobe (gepaart mit den Einzelmodellen)
            vp = [v for v in probe if v in werte]
            kp = kennzahlen(werte, vp, personen)
            gem = [v for v in vp if v in lite]
            b = sum(1 for v in gem if lite[v]['wdh'] == 1 and werte[v]['wdh'] != 1)
            c = sum(1 for v in gem if lite[v]['wdh'] != 1 and werte[v]['wdh'] == 1)
            kp['gegen_lite'] = {'n': len(gem), 'nur_lite_richtig': b, 'nur_dieses_richtig': c, 'mcnemar_p': mcnemar(b, c)}
            detail['modelle'][q].setdefault('stichprobe', {})[art] = kp

    # Wiederholbarkeit: gleicher Code, gleiches Modell, zweiter Lauf
    detail['wiederholbarkeit'] = {
        'mediapipe-lite (r13-20h gegen R13-P)': gleichheit('mediapipe-lite', None, ds, probe, g.ERGEBNISSE / ds),
        'rtmpose-m (r13-20h gegen R13-X1)': (gleichheit('rtmpose-m-halpe26', None, ds, probe, g.ERGEBNISSE / ds / 'altpose' / 'rtmpose-m-halpe26')
                                             if (g.AUS / 'punkte' / 'rtmpose-m-halpe26').exists() else
                                             'nicht geprüft: hier nicht neu gerechnet, Punkte sind der R13-X1-Zwischenspeicher selbst'),
    }

    # ---------------------------------------------------------------- B, C, D: Hybride
    zus = json.loads((g.AUS / 'hybrid' / '_zusammenfassung.json').read_text()) if (g.AUS / 'hybrid' / '_zusammenfassung.json').exists() else {'videos': {}}
    lite_ms = (detail['modelle'].get('mediapipe-lite', {}).get('laufzeit') or {}).get('ms_mittel')
    je_var = defaultdict(list)
    for sha, info in zus['videos'].items():
        for var, w in info.items():
            je_var[var].append(w)
    for var, liste in sorted(je_var.items()):
        werte = Z.get(f'hybrid-{var}', {}).get('mp')
        if not werte:
            continue
        vids = [v for v in probe if v in werte]
        kz = kennzahlen(werte, vids, personen)
        b = sum(1 for v in vids if v in lite and lite[v]['wdh'] == 1 and werte[v]['wdh'] != 1)
        c = sum(1 for v in vids if v in lite and lite[v]['wdh'] != 1 and werte[v]['wdh'] == 1)
        kosten = st.mean(w['kostenMsJeBild'] for w in liste)
        zus_info = {k: (round(st.mean([w[k] for w in liste if w.get(k) is not None]), 3) if any(w.get(k) is not None for w in liste) else None)
                    for k in ('ausloeserAnteil', 'ergaenztAnteil', 'wechsel', 'sprungAmWechselMedian', 'zweitesModellAnteil', 'latenzParallelMs')}
        detail['hybride' if not var.startswith('E-') else 'geraete'][var] = {
            'zaehlung': kz, 'gegen_lite': {'nur_lite_richtig': b, 'nur_dieses_richtig': c, 'mcnemar_p': mcnemar(b, c)},
            'kosten_ms_bild': round(kosten, 1), 'kosten_relativ_lite': round(kosten / lite_ms, 2) if lite_ms else None,
            **{k: v for k, v in zus_info.items() if v is not None}, 'architektur': liste[0].get('architektur')}
        if not var.startswith('E-'):
            zeilen.append({'verfahren': var, 'architektur': liste[0].get('architektur'), 'uebung': UEBUNG, 'perspektive': 'seitlich', 'person': 'alle',
                           'exakt_anteil': kz['exakt_anteil'], 'ci_unten': kz['ci_unten'], 'ci_oben': kz['ci_oben'],
                           'ms_bild': round(kosten, 1), 'kosten_relativ_lite': detail['hybride'][var]['kosten_relativ_lite'],
                           'mcnemar_p_gegen_lite': mcnemar(b, c), 'n': kz['n']})

    # ---------------------------------------------------------------- E: Wahl nach Geräteleistung (Simulation)
    klassen = {'schnell (Faktor 0,5)': 0.5, 'wie Prüfrechner (1)': 1.0, 'langsam (2)': 2.0, 'sehr langsam (4)': 4.0}
    e_tab = {}
    for mid, e in detail['modelle'].items():
        if mid not in kat or not e.get('laufzeit'):
            continue
        art = 'mp' if 'mp' in e['zaehlung'] else 'schwelle'
        if art not in e['zaehlung']:
            continue  # Punkte da, Zählung noch nicht
        acc = {30: e['zaehlung'][art]['exakt_anteil']}
        for fps in h.E_FPS:
            v = detail['geraete'].get(f"E-{mid.replace('-halpe26', '')}-{fps}fps")
            if v:
                acc[fps] = v['zaehlung']['exakt_anteil']
        e_tab[mid] = {'ms': e['laufzeit']['ms_mittel'], 'genau': acc, 'kommerziell': kat[mid]['kommerziell']}
    wahl = {}
    for kname, f in klassen.items():
        kand = []
        for mid, w in e_tab.items():
            eff = 1000.0 / (w['ms'] * f)
            stufe = max([s for s in [30, 15, 10, 5] if s <= eff] or [0])
            if stufe == 0 or stufe not in w['genau']:
                continue
            kand.append({'modell': mid, 'fps': stufe, 'exakt_anteil': w['genau'][stufe], 'ms_geraet': round(w['ms'] * f, 1), 'kommerziell': w['kommerziell']})
        kand.sort(key=lambda x: (-(x['exakt_anteil'] or 0), -x['fps'], x['ms_geraet']))
        frei = [x for x in kand if x['kommerziell'] == 'ja']
        wahl[kname] = {'beste_zulaessig': frei[0] if frei else None, 'beste_alle': kand[0] if kand else None, 'kandidaten': kand}
    detail['geraeteklassen'] = {'annahme': 'Gerät = Prüfrechnerzeit × Faktor; reine Rechenzeit der Erkennung, ohne Kamera, Dekodierung und App; Schätzung, keine Messung am Gerät',
                                'tabelle': e_tab, 'wahl': wahl}

    # ---------------------------------------------------------------- F: nachträgliche genauere Satzauswertung
    for spaet, art in [('mediapipe-heavy', 'mp'), ('mediapipe-full', 'mp'), ('rtmpose-m-halpe26', 'schwelle'), ('movenet-thunder', 'schwelle')]:
        werte = Z.get(spaet, {}).get(art)
        if not werte or not lite:
            continue
        vids = [v for v in probe if v in werte and v in lite]
        tab = Counter(('richtig' if lite[v]['wdh'] == 1 else 'falsch', 'richtig' if werte[v]['wdh'] == 1 else 'falsch') for v in vids)
        geaendert = sum(1 for v in vids if lite[v]['wdh'] != werte[v]['wdh'])
        L = detail['modelle'][spaet]['laufzeit']
        bilder_je_video = [len(h.lade(spaet, v, ds)['ms']) for v in vids]
        detail['nachtraeglich'][f'lite live → {spaet} danach'] = {
            'n': len(vids), 'live_richtig': sum(1 for v in vids if lite[v]['wdh'] == 1), 'nachher_richtig': sum(1 for v in vids if werte[v]['wdh'] == 1),
            'paare': {f'{a}/{b}': n for (a, b), n in tab.items()}, 'anzeige_geaendert': geaendert,
            'rechenzeit_s_je_satz_median': round(L['ms_mittel'] * st.median(bilder_je_video) / 1000, 1),
            'rechenzeit_s_je_minute_satz': round(L['ms_mittel'] * 30 * 60 / 1000, 0),
            'puffer_mb_je_minute': {'30 fps, 480×848 I420': round(30 * 60 * 480 * 848 * 1.5 / 1e6), '10 fps, Ausschnitt 256×256 RGB': round(10 * 60 * 256 * 256 * 3 / 1e6)}}

    detail['fluss'] = fluss_auswertung(Z, ds, probe, personen)

    # ---------------------------------------------------------------- Codestand (R13.22 Punkt 4: gegen ae669ea kennzeichnen)
    import subprocess
    def git(*a):
        r = subprocess.run(['git', '-C', str(REPO), *a], capture_output=True, text=True)
        return r.stdout.strip() if r.returncode == 0 else None
    geaendert = git('diff', '--name-only', 'ae669ea', 'HEAD', '--', 'src/domain', 'src/data/cameraExercises.ts', 'src/lib/pose.ts')
    detail['codestand'] = {'head': git('rev-parse', '--short', 'HEAD'), 'bezug': 'ae669ea',
                           'zaehler_geaendert_gegen_bezug': geaendert.splitlines() if geaendert else [],
                           'hinweis': 'leer = Zähler (src/domain, Kamera-Regeln, pose.ts) identisch mit ae669ea, also vor R13.22-S/T'}

    # ---------------------------------------------------------------- Ausgabe
    (g.AUS / 'bericht-detail.json').write_text(json.dumps(detail, indent=1, ensure_ascii=False))
    metriken = ['exakt_anteil', 'ci_unten', 'ci_oben', 'erkannt_anteil', 'zufaellig_richtig', 'auswertbar_anteil', 'person_median', 'person_schlechteste', 'ms_bild', 'ms_bild_p95', 'lade_ms', 'groesse_mb', 'knie_abstand_rumpf', 'kosten_relativ_lite', 'mcnemar_p_gegen_lite']
    oeffentlich = {
        'art': 'verfahrensvergleich', 'titel': 'R13.20-H Modellvergleich und Hybride (MyDeadlift-Stichprobe, Prüfstand)',
        'quelle': 'real', 'stand': time.strftime('%Y-%m-%d'), 'stichprobe': f'{len(probe)} Entwicklungsvideos, je Person 6 (S02 nur GB), geschichtet',
        'hinweis': 'Rechenzeiten: geteilter Container (4 Kerne, wechselnde Fremdlast), MediaPipe im Browser (WASM, CPU), andere nativ (LiteRT/ONNX Runtime) – Laufzeiten nicht direkt vergleichbar und nicht auf Telefone übertragbar. Je Video genau 1 Wiederholung (Datensatzaufbau). Wärme/Akku nur über Rechenzeit geschätzt.',
        'metriken': metriken, 'eintraege': zeilen,
        'geraeteklassen': {k: {'zulaessig': v['beste_zulaessig'], 'alle': v['beste_alle']} for k, v in wahl.items()},
        'nachtraeglich': detail['nachtraeglich'], 'fluss': detail['fluss'], 'wiederholbarkeit': detail['wiederholbarkeit'],
        'codestand': detail['codestand'],
        'ereignisregel': f'gezählte Wiederholung gilt als erkannt, wenn ≥ {EREIGNIS_UEBERLAPP:.0%} ihrer Dauer im einzigen Flusszyklus (R13-X1, posenunabhängig) liegt; sonst «zufällig richtig» (= falsch)',
        'vollauf131': {q: detail['modelle'][q]['zaehlung'] for q in ('mediapipe-lite-r13p', 'rtmpose-m-r13x1') if q in detail['modelle']},
    }
    (REPO / 'docs' / 'r13' / 'r13-20-modelle.json').write_text(json.dumps(oeffentlich, indent=1, ensure_ascii=False) + '\n')
    berichte = g.ERGEBNISSE / 'berichte'
    berichte.mkdir(parents=True, exist_ok=True)
    for mid in ('mediapipe-lite', 'mediapipe-heavy', 'movenet-thunder', 'rtmpose-m-halpe26'):
        e = detail['modelle'].get(mid)
        if not e:
            continue
        art = 'mp' if 'mp' in e['zaehlung'] else 'schwelle'
        if art not in e['zaehlung']:
            continue
        kz = e['zaehlung'][art]
        zeile = [kz['null'], kz['exakt'], kz['mehr']]
        (berichte / f'r13-20-modelle-matrix-{mid}.json').write_text(json.dumps({
            'art': 'verwechslungsmatrix', 'titel': f'Wiederholungszahl {mid} ({art}) · MyDeadlift-Stichprobe', 'quelle': 'real',
            'klassen': ['0', '1', '≥2'], 'zeilen': [[0, 0, 0], zeile, [0, 0, 0]]}, ensure_ascii=False))
    (berichte / 'r13-20-modelle-geraete.json').write_text(json.dumps({
        'art': 'verfahrensvergleich', 'titel': 'R13.20-H E: Genauigkeit bei weniger ausgewerteten Bildern je s', 'quelle': 'real',
        'metriken': ['exakt_anteil', 'ms_bild'],
        'eintraege': [{'verfahren': mid, 'uebung': f'{fps} B/s', 'exakt_anteil': w['genau'].get(fps), 'ms_bild': w['ms'], 'n': len(probe)}
                      for mid, w in e_tab.items() for fps in [30, *h.E_FPS] if w['genau'].get(fps) is not None]}, ensure_ascii=False))
    print(json.dumps({k: (v['exakt_anteil'], v.get('ms_bild')) for k, v in ((z['verfahren'], z) for z in zeilen if z.get('person') == 'alle')}, indent=0, ensure_ascii=False))


if __name__ == '__main__':
    main()
