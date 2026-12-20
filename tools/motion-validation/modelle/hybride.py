"""Hybride Architekturen A–F als Simulation aus gespeicherten Punkten (R13.20-H) – nur Prüfstand.

Keine neue Posenerkennung: Jede Architektur wird aus den schon gerechneten Punktfolgen mehrerer
Modelle (erkennen.py, Benchmark-Seite) und deren GEMESSENEN Rechenzeiten je Bild zusammengesetzt.
Ergebnis je Video und Variante: `<r13-20h>/hybrid/<variante>/<videohash>.json` im Format
kydon.benchmark.video.v1 (Sichtbarkeit auf MediaPipe-Skala), die zaehlen.mjs durch den App-Zähler
schickt. Kosten stehen je Bild in `procMs` (Summe der Modelle, die in diesem Bild rechnen würden).

  A  Einzelmodell                         – direkt aus der Zählung der Modelle (keine Datei hier)
  B  schnell + Nachprüfung bei Bedarf     – lite; bei Auslöser (Sichtbarkeit/Sprung) zusätzlich das
                                            genauere Modell in DIESEM Bild, dessen Punkte ersetzen
  C  zwei Modelle parallel                – «ergaenzen» (lite, fehlende Gelenke vom zweiten Modell)
                                            und «mittel» (Mittel, wo beide sicher sind)
  D  Wechsel bei schlechter Sichtbarkeit  – Zustandsautomat mit Hysterese und Mindestverweildauer;
                                            «glatt»: Versatz zwischen den Modellen beim Wechsel
                                            ausgleichen und über 15 Bilder abbauen (gegen Scheinbewegung)
  E  Wahl nach Geräteleistung             – je Modell Auswertung bei 15/10/5 ausgewerteten Bildern je s
                                            (ausgelassene Bilder wie bei zu langsamer Erkennung)
  F  nachträgliche genauere Satzauswertung – aus A (lite live, genaueres Modell danach); hier nur
                                            Kennzahlen (bericht.py)

Alle Schwellen sind VOR dem Lauf festgelegt (unten, Konstanten) und nicht an den Ergebnissen
angepasst; die Empfindlichkeit von B wird über mehrere Schwellen nur BERICHTET, nicht ausgewählt.

  /home/user/kydon-daten/_venv-modelle/bin/python -I hybride.py [--datensatz mydeadlift]
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
import gemeinsam as g  # noqa: E402

PRIMAER = 'mediapipe-lite'
ZWEITE = ['mediapipe-heavy', 'movenet-thunder', 'rtmpose-m-halpe26']
E_MODELLE = ['mediapipe-lite', 'mediapipe-full', 'mediapipe-heavy', 'movenet-lightning', 'movenet-thunder',
             'litehrnet-18-coco', 'rtmpose-t-halpe26', 'rtmpose-s-halpe26', 'rtmpose-m-halpe26']
E_FPS = [15, 10, 5]
SCHWELLE_FREMD = 0.3      # Konfidenz → sichtbar (wie R13-X1, rtmlib/MMPose-Standard)
MP_SICHTBAR = 0.5         # MIN_VISIBILITY des App-Zählers
B_Q = 0.7                 # Auslöser B: mittlere Sichtbarkeit der besseren Seite darunter
B_Q_EMPF = [0.5, 0.6, 0.8, 0.9]  # nur berichtet
SPRUNG = 0.25             # Auslöser B: Gelenksprung > 0,25 Rumpflängen zum Vorbild
D_RUNTER, D_HOCH, D_ANZAHL, D_VERWEIL, D_ABBAU = 0.6, 0.75, 3, 30, 15
SEITE_L = [11, 23, 25, 27]  # Schulter, Hüfte, Knie, Sprunggelenk links
SEITE_R = [12, 24, 26, 28]


def ordner_punkte(modell, ds):
    p = g.AUS / 'punkte' / modell
    if modell == 'rtmpose-m-halpe26' and not p.exists():
        # gleicher Weg und gleiches Modell wie R13-X1 → dessen Zwischenspeicher (nichts neu rechnen)
        return g.ERGEBNISSE / ds / 'altpose' / 'rtmpose-m-halpe26'
    return p / ds if modell.startswith('mediapipe-') else p


def lade(modell, sha, ds):
    return lade_datei(ordner_punkte(modell, ds) / f'{sha}.json', modell.startswith('mediapipe-'))


def lade_datei(f, mp_skala):
    """Punktdatei (kydon.benchmark.video.v1) → Felder; Fremdmodelle auf MP-Skala («schwelle»)."""
    if not f.exists():
        return None
    d = json.loads(f.read_text())
    E = d['ergebnis']
    n = len(E['bilder'])
    raw = np.full((n, 33, 5), np.nan)
    ms = np.zeros(n)
    proc = np.zeros(n)
    asp = np.ones(n)
    for i, b in enumerate(E['bilder']):
        ms[i] = b['ms']
        proc[i] = b.get('procMs') or 0.0
        asp[i] = b.get('aspect') or 1.0
        if b.get('raw'):
            r = np.asarray([(p + [p[3]])[:5] if len(p) == 4 else p for p in b['raw']], dtype=float)
            raw[i] = r
    if not mp_skala:
        # Konfidenz → MP-Skala (wie zaehlen.mjs «schwelle»)
        v = np.where(raw[:, :, 3] >= SCHWELLE_FREMD, 1.0, 0.0)
        v[np.isnan(raw[:, :, 3])] = np.nan
        raw[:, :, 3] = v
        raw[:, :, 4] = v
    lade_ms = E['leistung'].get('ladeMs') or (E.get('erkennung') or {}).get('loadMs')
    return {'raw': raw, 'ms': ms, 'proc': proc, 'aspect': asp, 'ladeMs': lade_ms, 'erstellt': d['erstellt'], 'meta': d.get('videoMeta')}


def ausrichten(basis, andere):
    """Index der anderen Folge je Bild der Basis (gleiche Bildzahl und Zeiten → 1:1, sonst nächste Zeit)."""
    if len(basis['ms']) == len(andere['ms']) and np.max(np.abs(basis['ms'] - andere['ms'])) < 5:
        return np.arange(len(basis['ms']))
    return np.array([int(np.argmin(np.abs(andere['ms'] - t))) for t in basis['ms']])


def qualitaet(raw):
    """Mittlere Sichtbarkeit der besseren Seite (Schulter, Hüfte, Knie, Sprunggelenk) je Bild."""
    v = np.nan_to_num(raw[:, :, 3])
    return np.maximum(v[:, SEITE_L].mean(axis=1), v[:, SEITE_R].mean(axis=1))


def rumpf(raw, asp):
    sh = (raw[:, 11, :2] + raw[:, 12, :2]) / 2
    hp = (raw[:, 23, :2] + raw[:, 24, :2]) / 2
    d = sh - hp
    d[:, 0] *= asp
    return np.linalg.norm(d, axis=1)


def sprung(raw, asp):
    """Größter Sprung eines Pflichtgelenks zum Vorbild, in Rumpflängen (0 im ersten Bild)."""
    j = SEITE_L + SEITE_R
    p = raw[:, j, :2].copy()
    p[:, :, 0] *= asp[:, None]
    d = np.zeros(len(raw))
    d[1:] = np.nanmax(np.linalg.norm(np.diff(p, axis=0), axis=2), axis=1)
    t = rumpf(raw, asp)
    return np.nan_to_num(d / np.where(t > 1e-6, t, np.nan), nan=0.0)


def datei(basis, raw, proc, hybrid, ausgelassen=None):
    n = len(basis['ms'])
    bilder = []
    for i in range(n):
        weg = bool(ausgelassen[i]) if ausgelassen is not None else False
        r = None if weg or np.all(np.isnan(raw[i])) else [[round(float(x), 5) for x in np.nan_to_num(p)] for p in raw[i]]
        bilder.append({'ms': float(basis['ms'][i]), 'ausgelassen': weg, 'raw': r, 'welt': None, 'aspect': float(basis['aspect'][i]),
                       'luma': None, 'procMs': None if weg else float(proc[i])})
    return {'format': 'kydon.benchmark.video.v1', 'herkunft': f"hybrid:{hybrid['variante']}", 'erstellt': basis['erstellt'],
            'videoMeta': basis.get('meta'), 'hybrid': hybrid,
            'ergebnis': {'erkennung': {'model': f"hybrid:{hybrid['variante']}"}, 'leistung': {}, 'bilder': bilder, 'auswertung': None}}


def arch_b(P, S, idx, q_grenze, name):
    q = qualitaet(P['raw'])
    sp = sprung(P['raw'], P['aspect'])
    ausl = (q < q_grenze) | (sp > SPRUNG)
    raw = P['raw'].copy()
    raw[ausl] = S['raw'][idx][ausl]
    proc = P['proc'] + np.where(ausl, S['proc'][idx], 0.0)
    return raw, proc, {'variante': name, 'architektur': 'B', 'ausloeserAnteil': float(ausl.mean()), 'qGrenze': q_grenze, 'sprungGrenze': SPRUNG}


def arch_c(P, S, idx, art, name):
    a, b = P['raw'], S['raw'][idx]
    va = np.nan_to_num(a[:, :, 3]) >= MP_SICHTBAR
    vb = np.nan_to_num(b[:, :, 3]) >= 0.5
    raw = a.copy()
    nur_b = ~va & vb
    raw[nur_b] = b[nur_b]
    if art == 'mittel':
        beide = va & vb
        raw[beide, :2] = (a[beide, :2] + b[beide, :2]) / 2
        raw[beide, 3:] = 1.0
    proc = P['proc'] + S['proc'][idx]
    return raw, proc, {'variante': name, 'architektur': 'C', 'art': art, 'ergaenztAnteil': float(nur_b.mean()),
                       'latenzParallelMs': float(np.median(np.maximum(P['proc'], S['proc'][idx])))}


def arch_d(P, S, idx, glatt, name):
    """Zustandsautomat: lite, bis die Sichtbarkeit D_ANZAHL Bilder in Folge unter D_RUNTER liegt; dann das
    zweite Modell für mindestens D_VERWEIL Bilder, danach Probe mit lite (beide rechnen) und Rückkehr ab
    D_HOCH. Im ersten Bild nach jedem Wechsel rechnen beide Modelle (Überlappung) – daraus der Versatz
    zwischen den Modellen («Sprung am Wechsel», Rumpflängen). «glatt»: Versatz über D_ABBAU Bilder abbauen."""
    qa = qualitaet(P['raw'])
    n = len(qa)
    b = S['raw'][idx]
    bp = S['proc'][idx]
    raw = np.empty_like(P['raw'])
    proc = np.zeros(n)
    zustand, tief, verweil, ueberlapp = 'P', 0, 0, False
    wechsel, spruenge, im_s = 0, [], 0
    versatz, abbau = np.zeros((33, 2)), 0
    t = rumpf(P['raw'], P['aspect'])

    def sprungmass(i, d):
        dd = d[[23, 24, 25, 26]].copy()
        dd[:, 0] *= P['aspect'][i]
        return float(np.nanmedian(np.linalg.norm(dd, axis=1)) / t[i]) if t[i] > 1e-6 else 0.0

    for i in range(n):
        if zustand == 'P':
            raw[i] = P['raw'][i]
            proc[i] = P['proc'][i]
        else:
            im_s += 1
            raw[i] = b[i]
            proc[i] = bp[i]
            if ueberlapp:  # erstes Bild nach dem Wechsel: beide rechnen
                proc[i] += P['proc'][i]
                d = np.nan_to_num(P['raw'][i, :, :2] - b[i, :, :2])
                spruenge.append(sprungmass(i, d))
                versatz, abbau = (d if glatt else np.zeros((33, 2))), (D_ABBAU if glatt else 0)
                ueberlapp = False
        if abbau > 0:
            raw[i, :, :2] = raw[i, :, :2] + versatz * (abbau / D_ABBAU)
            abbau -= 1
        if zustand == 'P':
            tief = tief + 1 if qa[i] < D_RUNTER else 0
            if tief >= D_ANZAHL:
                zustand, verweil, tief, ueberlapp = 'S', 0, 0, True
                wechsel += 1
        else:
            verweil += 1
            if verweil >= D_VERWEIL:  # Probe: lite in diesem Bild zusätzlich
                proc[i] += P['proc'][i]
                verweil = 0
                if qa[i] >= D_HOCH:
                    zustand = 'P'
                    wechsel += 1
                    d = np.nan_to_num(b[i, :, :2] - P['raw'][i, :, :2])
                    spruenge.append(sprungmass(i, d))
                    versatz, abbau = (d if glatt else np.zeros((33, 2))), (D_ABBAU if glatt else 0)
    return raw, proc, {'variante': name, 'architektur': 'D', 'glatt': glatt, 'wechsel': wechsel,
                       'sprungAmWechselMedian': float(np.median(spruenge)) if spruenge else None,
                       'zweitesModellAnteil': im_s / n}


def arch_e(M, fps):
    """Nur jedes Bild auswerten, das nach dem Takt `fps` fällig ist (Rest: ausgelassen)."""
    ms = M['ms']
    weg = np.ones(len(ms), dtype=bool)
    faellig = ms[0]
    for i, t in enumerate(ms):
        if t + 1e-6 >= faellig:
            weg[i] = False
            faellig = t + 1000.0 / fps
    return weg


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--datensatz', default='mydeadlift')
    ap.add_argument('--alle', action='store_true', help='alle Entwicklungsvideos statt der Stichprobe (Lenovo)')
    a = ap.parse_args()
    ds = a.datensatz
    man = g.manifest(ds)
    liste = g.entwicklung(man) if a.alle else g.stichprobe(man)
    zusammenfassung = {'konstanten': {'B_Q': B_Q, 'B_Q_EMPF': B_Q_EMPF, 'SPRUNG': SPRUNG, 'D': [D_RUNTER, D_HOCH, D_ANZAHL, D_VERWEIL, D_ABBAU],
                                      'SCHWELLE_FREMD': SCHWELLE_FREMD}, 'videos': {}}
    for e in liste:
        g.pruefe_sperre(e)
        sha = e['sha256']
        P = lade(PRIMAER, sha, ds)
        if P is None:
            continue
        info = {}

        def schreibe(raw, proc, hyb, weg=None):
            o = g.AUS / 'hybrid' / hyb['variante']
            o.mkdir(parents=True, exist_ok=True)
            hyb['kostenMsJeBild'] = float(np.mean(proc[~weg] if weg is not None else proc))
            obj = datei(P, raw, proc, hyb, weg)
            obj['videohash'] = sha
            (o / f'{sha}.json').write_text(json.dumps(obj))
            info[hyb['variante']] = {k: v for k, v in hyb.items() if k != 'variante'}

        for s in ZWEITE:
            S = lade(s, sha, ds)
            if S is None:
                continue
            idx = ausrichten(P, S)
            k = s.replace('-halpe26', '')
            schreibe(*arch_b(P, S, idx, B_Q, f'B-lite+{k}'))
            if s == 'mediapipe-heavy':
                for q in B_Q_EMPF:
                    schreibe(*arch_b(P, S, idx, q, f'B-lite+{k}-q{int(q * 100)}'))
            schreibe(*arch_c(P, S, idx, 'ergaenzen', f'C-ergaenzen-lite+{k}'))
            schreibe(*arch_c(P, S, idx, 'mittel', f'C-mittel-lite+{k}'))
            schreibe(*arch_d(P, S, idx, False, f'D-lite+{k}'))
            schreibe(*arch_d(P, S, idx, True, f'D-glatt-lite+{k}'))
        for m in E_MODELLE:
            M = lade(m, sha, ds)
            if M is None:
                continue
            idx = ausrichten(P, M)
            for fps in E_FPS:
                weg = arch_e(P, fps)
                schreibe(M['raw'][idx], M['proc'][idx], {'variante': f"E-{m.replace('-halpe26', '')}-{fps}fps", 'architektur': 'E', 'modell': m, 'fps': fps}, weg)
        zusammenfassung['videos'][sha] = info
    (g.AUS / 'hybrid' / '_zusammenfassung.json').write_text(json.dumps(zusammenfassung, indent=1))
    print(f"hybride: {len(zusammenfassung['videos'])} Videos")


if __name__ == '__main__':
    main()
