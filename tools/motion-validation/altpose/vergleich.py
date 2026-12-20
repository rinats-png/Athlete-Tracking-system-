"""Vergleich MediaPipe (R13-P) ↔ Alternativmodell ↔ optischer Fluss je Video (R13-X1).

Liest nur Ergebnisdateien (keine Videos, keine Bilder):
  <ds>/<hash>.json                          MediaPipe-Punkte (R13-P)
  <ds>/altpose/<modell>/<hash>.json         Punkte des Alternativmodells
  <ds>/altpose/<modell>/zaehlung/<hash>.json produktiver Zähler auf beiden Punktfolgen (zaehlen.mjs)
  <ds>/optflow/<hash>.json                  Zyklen aus optischem Fluss

Schreibt <ds>/altpose/<modell>/_vergleich-<n>.json und druckt Markdown-Tabellen.

WICHTIG: Übereinstimmung zweier Posenmodelle ist KEINE biomechanische Referenz.
Abweichungen sind Unterschiede zwischen Modellen, keine Fehler eines der beiden.
"""
import argparse
import json
import math
import os
from pathlib import Path

import numpy as np

DATEN = Path(os.environ.get('KYDON_DATEN', '/home/user/kydon-daten'))
GELENKE = {11: 'Schulter L', 12: 'Schulter R', 13: 'Ellbogen L', 14: 'Ellbogen R', 15: 'Handgelenk L', 16: 'Handgelenk R',
           23: 'Hüfte L', 24: 'Hüfte R', 25: 'Knie L', 26: 'Knie R', 27: 'Sprunggelenk L', 28: 'Sprunggelenk R',
           29: 'Ferse L', 30: 'Ferse R', 31: 'Zehe L', 32: 'Zehe R'}
PAARE = [(11, 12), (13, 14), (15, 16), (23, 24), (25, 26), (27, 28)]


def lade(p):
    return json.loads(Path(p).read_text()) if Path(p).exists() else None


def winkel(a, b, c):
    v1, v2 = a - b, c - b
    n = np.linalg.norm(v1) * np.linalg.norm(v2)
    if n == 0:
        return math.nan
    return math.degrees(math.acos(max(-1.0, min(1.0, float(v1 @ v2) / n))))


def pkt(raw, i, asp):
    x, y = raw[i][0], raw[i][1]
    return np.array([x * asp, y])


def seitenwinkel(raw, seite, asp):
    """Hüft- und Kniewinkel einer festen Seite (0 = links, 1 = rechts), Rumpf zur Vertikalen."""
    s, h, k, f = (11, 23, 25, 27) if seite == 0 else (12, 24, 26, 28)
    S, H, K, F = (pkt(raw, j, asp) for j in (s, h, k, f))
    d = S - H
    rumpf = math.degrees(math.atan2(abs(d[0]), -d[1])) if np.any(d) else math.nan
    return winkel(S, H, K), winkel(H, K, F), rumpf


def statistik(d):
    d = np.asarray([x for x in d if np.isfinite(x)])
    if len(d) == 0:
        return None
    return {'n': int(len(d)), 'mae': round(float(np.mean(np.abs(d))), 2), 'bias': round(float(np.mean(d)), 2),
            'p95': round(float(np.percentile(np.abs(d), 95)), 2), 'sd': round(float(np.std(d)), 2)}


def wiederholungen(aw, regel):
    for r in aw['regeln']:
        if r['regel'] == regel:
            return r
    return None


def video(sha, ds, modell):
    mp = lade(DATEN / '_ergebnisse' / ds / f'{sha}.json')
    alt = lade(DATEN / '_ergebnisse' / ds / 'altpose' / modell / f'{sha}.json')
    z = lade(DATEN / '_ergebnisse' / ds / 'altpose' / modell / 'zaehlung' / f'{sha}.json')
    of = lade(DATEN / '_ergebnisse' / ds / 'optflow' / f'{sha}.json')
    v = {'videohash': sha}
    if z:
        for art, var in z['varianten'].items():
            for regel in ('deadlift', 'hip_hinge'):
                r = wiederholungen(var['auswertung'], regel)
                if r is None:
                    continue
                reps = r['summary']['reps']
                v.setdefault('zaehlung', {}).setdefault(art, {})[regel] = {
                    'n': len(reps), 'ereignisse': r['ereignisse'],
                    'reps': [{k: rp.get(k) for k in ('startT', 'turnT', 'endT', 'romDeg', 'speed', 'upS', 'concentricS', 'eccentricS')} for rp in reps],
                    'abgelehnt': r['summary'].get('rejected'), 'fehlendAnteil': round(sum(1 for b in r['bilder'] if b['fehlend']) / max(1, len(r['bilder'])), 3),
                    'seiten': [b['seite'] for b in r['bilder']], 'hueft': [b['hueft'] for b in r['bilder']], 'knie': [b['knie'] for b in r['bilder']], 'rumpf': [b['rumpf'] for b in r['bilder']],
                }
    if of:
        v['optflow'] = {'zyklen': of['zyklen'], 'einig': of['einig'], 'je': {k: x['zyklen'] for k, x in of['verfahren'].items()},
                        'umkehr': of['verfahren']['farnebackVertikal']['umkehrpunkte'], 'ms': of['leistung']['gesamtMs'], 'bilder': of['bilder']}
    if not (mp and alt):
        return v
    bm, ba = mp['ergebnis']['bilder'], alt['ergebnis']['bilder']
    n = min(len(bm), len(ba))
    v['bilder'] = {'mediapipe': len(bm), 'altpose': len(ba)}
    # Zeitliche Zuordnung über Bildnummer; Zeitstempel prüfen.
    dt = [abs(bm[i]['ms'] - ba[i]['ms']) for i in range(n)]
    v['zeitabweichungMsMax'] = round(max(dt), 2) if dt else None
    asp = ba[0]['aspect']
    abst = {j: [] for j in GELENKE}
    vis_mp = {j: [] for j in GELENKE}
    vis_alt = {j: [] for j in GELENKE}
    tausch = []
    winkeldiff = {'hueft': [], 'knie': [], 'rumpf': []}
    wmp = {'hueft': [], 'knie': []}
    walt = {'hueft': [], 'knie': []}
    verlust_mp = verlust_alt = 0
    for i in range(n):
        rm, ra = bm[i]['raw'], ba[i]['raw']
        if rm is None:
            verlust_mp += 1
        if ra is None:
            verlust_alt += 1
        if rm is None or ra is None:
            continue
        # Rumpflänge aus MediaPipe (Mitte Schultern – Mitte Hüften), seitenverhältnisgerecht.
        sm = (pkt(rm, 11, asp) + pkt(rm, 12, asp)) / 2
        hm = (pkt(rm, 23, asp) + pkt(rm, 24, asp)) / 2
        rl = float(np.linalg.norm(sm - hm))
        if rl <= 1e-6:
            continue
        for j in GELENKE:
            vis_mp[j].append(rm[j][3])
            if ra[j][3] > 0:
                vis_alt[j].append(ra[j][3])
                abst[j].append(float(np.linalg.norm(pkt(rm, j, asp) - pkt(ra, j, asp))) / rl)
        # Seitentausch: liegt links des Alternativmodells näher an rechts von MediaPipe? (Hüfte, Knie, Sprunggelenk)
        stimmen = 0
        for l, r in [(23, 24), (25, 26), (27, 28)]:
            gleich = np.linalg.norm(pkt(rm, l, asp) - pkt(ra, l, asp)) + np.linalg.norm(pkt(rm, r, asp) - pkt(ra, r, asp))
            getauscht = np.linalg.norm(pkt(rm, l, asp) - pkt(ra, r, asp)) + np.linalg.norm(pkt(rm, r, asp) - pkt(ra, l, asp))
            stimmen += 1 if getauscht < gleich else 0
        tausch.append(stimmen >= 2)
        # Winkel der Seite, die MediaPipe besser sieht (feste Seite für beide Modelle).
        seite = 0 if rm[23][3] + rm[25][3] >= rm[24][3] + rm[26][3] else 1
        a_mp = seitenwinkel(rm, seite, asp)
        a_alt = seitenwinkel(ra, seite, asp)
        for k, x, y in zip(('hueft', 'knie', 'rumpf'), a_mp, a_alt):
            winkeldiff[k].append(y - x)
        wmp['hueft'].append(a_mp[0])
        walt['hueft'].append(a_alt[0])
        wmp['knie'].append(a_mp[1])
        walt['knie'].append(a_alt[1])
    v['punktabstandRumpf'] = {GELENKE[j]: round(float(np.median(abst[j])), 3) for j in GELENKE if abst[j]}
    v['punktabstandRumpfP95'] = {GELENKE[j]: round(float(np.percentile(abst[j], 95)), 3) for j in GELENKE if abst[j]}
    v['sichtbarkeit'] = {GELENKE[j]: {'mp': round(float(np.mean(vis_mp[j])), 3), 'alt': round(float(np.mean(vis_alt[j])), 3) if vis_alt[j] else None,
                                      'mpAb05': round(float(np.mean(np.array(vis_mp[j]) >= 0.5)), 3),
                                      'altAb05': round(float(np.mean(np.array(vis_alt[j]) >= 0.5)), 3) if vis_alt[j] else None} for j in GELENKE if vis_mp[j]}
    v['winkelGleicheSeite'] = {k: statistik(d) for k, d in winkeldiff.items()}
    v['winkelRoh'] = {k: [round(x, 2) if np.isfinite(x) else None for x in d] for k, d in winkeldiff.items()}
    v['umfang'] = {k: {'mp': round(float(np.nanmax(wmp[k]) - np.nanmin(wmp[k])), 1), 'alt': round(float(np.nanmax(walt[k]) - np.nanmin(walt[k])), 1)} for k in wmp if wmp[k]}
    v['seitentauschAnteil'] = round(float(np.mean(tausch)), 3) if tausch else None
    v['trackingverlust'] = {'mp': verlust_mp, 'alt': verlust_alt, 'bilder': n}
    v['laufzeit'] = {'altMsJeBild': alt['ergebnis']['leistung']['gesamtMs'] / max(1, len(ba)),
                     'altPoseMsMedian': float(np.median([x for x in alt['ergebnis']['leistung']['poseMs'] if x > 0] or [0])),
                     'altDetMsMedian': float(np.median(alt['ergebnis']['leistung']['detMs'] or [0])),
                     'mpMsJeBild': float(np.mean(mp['ergebnis']['leistung']['procMs'])) if mp['ergebnis']['leistung']['procMs'] else None,
                     'altMaxRssMb': alt['ergebnis']['leistung'].get('maxRssMb')}
    return v


def verteilung(werte):
    w = [x for x in werte if x is not None]
    return {'0': sum(1 for x in w if x == 0), '1': sum(1 for x in w if x == 1), '>1': sum(1 for x in w if x > 1), 'n': len(w)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--datensatz', default='mydeadlift')
    ap.add_argument('--modell', default='rtmpose-m-halpe26')
    ap.add_argument('--name', default='alle')
    ap.add_argument('--pilot', type=int, default=0, help='nur die Pilotauswahl (wie altpose.py --pilot n)')
    a = ap.parse_args()
    ordner = DATEN / '_ergebnisse' / a.datensatz / 'altpose' / a.modell
    manifest = json.loads((DATEN / '_manifeste' / f'{a.datensatz}.json').read_text())
    ent = {e['sha256']: e for e in manifest['eintraege'] if e['gruppe'] == 'entwicklung'}
    shas = sorted(p.stem for p in ordner.glob('*.json') if not p.name.startswith('_') and p.stem in ent)
    if a.pilot:
        import sys
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from altpose import auswahl
        pilot = {e['sha256'] for e in auswahl(manifest, a.pilot, False, None)}
        shas = [s_ for s_ in shas if s_ in pilot]
    videos = [video(s, a.datensatz, a.modell) for s in shas]
    for v in videos:
        v['id'] = ent[v['videohash']]['id']
        v['kategorie'] = ent[v['videohash']]['labels']['kategorie']  # nur für die Aufschlüsselung, nie für die Zählung
        v['person'] = ent[v['videohash']]['person']
    gesamt = {'videos': len(videos), 'zaehlung': {}, 'optflow': {}}
    for art in ('mediapipe', 'roh', 'schwelle'):
        for regel in ('deadlift', 'hip_hinge'):
            gesamt['zaehlung'][f'{art}/{regel}'] = verteilung([v.get('zaehlung', {}).get(art, {}).get(regel, {}).get('n') for v in videos])
    gesamt['optflow']['median3'] = verteilung([v.get('optflow', {}).get('zyklen') for v in videos])
    for k in ('farnebackVertikal', 'farnebackHauptkomponente', 'lucasKanadeVertikal'):
        gesamt['optflow'][k] = verteilung([v.get('optflow', {}).get('je', {}).get(k) for v in videos])
    gesamt['optflow']['einig'] = sum(1 for v in videos if v.get('optflow', {}).get('einig'))
    # Gepoolte Winkel (alle Bilder aller Videos) und Video-Mittel
    gesamt['winkelGepoolt'] = {k: statistik([x for v in videos for x in v.get('winkelRoh', {}).get(k, []) if x is not None]) for k in ('hueft', 'knie', 'rumpf')}
    # App-Winkel (bestAngle) aus dem produktiven Code: MP gegen roh, je Bild
    app = {'hueft': [], 'knie': [], 'rumpf': []}
    seite_gleich = []
    for v in videos:
        z = v.get('zaehlung', {})
        if 'mediapipe' in z and 'roh' in z:
            m, r = z['mediapipe']['deadlift'], z['roh']['deadlift']
            for k in app:
                app[k] += [b - a_ for a_, b in zip(m[k], r[k]) if a_ is not None and b is not None]
            seite_gleich += [a_ == b for a_, b in zip(m['seiten'], r['seiten']) if a_ is not None and b is not None]
    gesamt['winkelApp'] = {k: statistik(d) for k, d in app.items()}
    gesamt['appSeiteGleichAnteil'] = round(float(np.mean(seite_gleich)), 3) if seite_gleich else None
    # Umkehrpunkt und Phasen (nur Videos, in denen beide genau 1 Wiederholung zählen, Regel deadlift)
    dturn, dstart, dend, dspeed, drom = [], [], [], [], []
    for v in videos:
        z = v.get('zaehlung', {})
        try:
            m, r = z['mediapipe']['deadlift']['reps'], z['roh']['deadlift']['reps']
        except KeyError:
            continue
        if len(m) == 1 and len(r) == 1:
            for lst, k in ((dturn, 'turnT'), (dstart, 'startT'), (dend, 'endT'), (dspeed, 'speed'), (drom, 'romDeg')):
                if m[0].get(k) is not None and r[0].get(k) is not None:
                    lst.append((r[0][k] - m[0][k]) * (1000 if k.endswith('T') else 1))
    gesamt['phasen'] = {'umkehrMs': statistik(dturn), 'beginnMs': statistik(dstart), 'endeMs': statistik(dend), 'geschwindigkeit': statistik(dspeed), 'umfangDeg': statistik(drom)}
    # Optischer Fluss: Umkehrpunkt (Farnebäck, erster 'hoch') gegen MediaPipe-Zähler (turnT), nur bei 1 Zyklus und 1 Wiederholung
    dof = []
    for v in videos:
        try:
            m = v['zaehlung']['mediapipe']['deadlift']['reps']
            u = [p for p in v['optflow']['umkehr'] if p[2] == 'hoch']
        except KeyError:
            continue
        if len(m) == 1 and v['optflow']['je']['farnebackVertikal'] == 1 and u and m[0].get('turnT') is not None:
            dof.append((u[0][1] - m[0]['turnT']) * 1000)
    gesamt['optflowUmkehrGegenMpMs'] = statistik(dof)
    pt = {}
    for v in videos:
        for g, x in v.get('punktabstandRumpf', {}).items():
            pt.setdefault(g, []).append(x)
    gesamt['punktabstandRumpfMedianDerVideos'] = {g: round(float(np.median(x)), 3) for g, x in pt.items()}
    sv = {}
    for v in videos:
        for g, x in v.get('sichtbarkeit', {}).items():
            sv.setdefault(g, {'mp': [], 'alt': [], 'mpAb05': [], 'altAb05': []})
            for k in sv[g]:
                if x.get(k) is not None:
                    sv[g][k].append(x[k])
    gesamt['sichtbarkeit'] = {g: {k: round(float(np.mean(x)), 3) if x else None for k, x in d.items()} for g, d in sv.items()}
    gesamt['seitentauschAnteilMittel'] = round(float(np.mean([v['seitentauschAnteil'] for v in videos if v.get('seitentauschAnteil') is not None])), 3) if videos else None
    gesamt['videosMitSeitentausch>50%'] = sum(1 for v in videos if (v.get('seitentauschAnteil') or 0) > 0.5)
    gesamt['trackingverlust'] = {'mp': sum(v.get('trackingverlust', {}).get('mp', 0) for v in videos), 'alt': sum(v.get('trackingverlust', {}).get('alt', 0) for v in videos),
                                 'bilder': sum(v.get('trackingverlust', {}).get('bilder', 0) for v in videos)}
    lz = [v['laufzeit'] for v in videos if 'laufzeit' in v]
    if lz:
        gesamt['laufzeit'] = {'altMsJeBildMedian': round(float(np.median([x['altMsJeBild'] for x in lz])), 1),
                              'altPoseMsMedian': round(float(np.median([x['altPoseMsMedian'] for x in lz])), 1),
                              'altDetMsMedian': round(float(np.median([x['altDetMsMedian'] for x in lz])), 1),
                              'mpMsJeBildMedian': round(float(np.median([x['mpMsJeBild'] for x in lz if x['mpMsJeBild']])), 1) if any(x['mpMsJeBild'] for x in lz) else None,
                              'altMaxRssMb': round(float(max(x['altMaxRssMb'] or 0 for x in lz)), 0)}
    ofm = [v['optflow']['ms'] / max(1, v['optflow']['bilder']) for v in videos if 'optflow' in v]
    if ofm:
        gesamt.setdefault('laufzeit', {})['optflowMsJeBildMedian'] = round(float(np.median(ofm)), 1)
    # Abweichende Fälle
    gesamt['abweichungen'] = []
    for v in videos:
        z = v.get('zaehlung', {})
        reihe = {art: z.get(art, {}).get('deadlift', {}).get('n') for art in ('mediapipe', 'roh', 'schwelle')}
        reihe['optflow'] = v.get('optflow', {}).get('zyklen')
        if len({x for x in reihe.values() if x is not None}) > 1 or any(x not in (1, None) for x in reihe.values()):
            gesamt['abweichungen'].append({'id': v['id'], 'person': v['person'], 'kategorie': v['kategorie'], **reihe,
                                           'hueftMAE': (v.get('winkelGleicheSeite', {}).get('hueft') or {}).get('mae'),
                                           'seitentausch': v.get('seitentauschAnteil'),
                                           'fehlendRoh': z.get('roh', {}).get('deadlift', {}).get('fehlendAnteil'),
                                           'fehlendMp': z.get('mediapipe', {}).get('deadlift', {}).get('fehlendAnteil')})
    # Aufschlüsselung nach Kategorie (nur Auswertung, nicht Zählung)
    kat = {}
    for v in videos:
        k = kat.setdefault(v['kategorie'], {'n': 0, 'hueft': [], 'mpEins': 0, 'rohEins': 0, 'ofEins': 0})
        k['n'] += 1
        k['hueft'] += [x for x in v.get('winkelRoh', {}).get('hueft', []) if x is not None]
        k['mpEins'] += 1 if v.get('zaehlung', {}).get('mediapipe', {}).get('deadlift', {}).get('n') == 1 else 0
        k['rohEins'] += 1 if v.get('zaehlung', {}).get('roh', {}).get('deadlift', {}).get('n') == 1 else 0
        k['ofEins'] += 1 if v.get('optflow', {}).get('zyklen') == 1 else 0
    gesamt['nachKategorie'] = {k: {**{x: y for x, y in d.items() if x != 'hueft'}, 'hueft': statistik(d['hueft'])} for k, d in kat.items()}
    for v in videos:
        v.pop('winkelRoh', None)
        for art in v.get('zaehlung', {}).values():
            for r in art.values():
                for k in ('seiten', 'hueft', 'knie', 'rumpf'):
                    r.pop(k, None)
    (ordner / f'_vergleich-{a.name}.json').write_text(json.dumps({'gesamt': gesamt, 'videos': videos}, indent=1))
    print(json.dumps(gesamt, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
