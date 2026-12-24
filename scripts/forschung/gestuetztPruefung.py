#!/usr/bin/env python3
"""VER-3: unabhaengige Gegenrechnung zu «Veraenderung haelt an» (docs/sprint/GESTUETZTE-VERAENDERUNG.md).

Eigene Umsetzung der Regel aus src/domain/change.ts, ohne deren Code. Aufruf: python3 scripts/forschung/gestuetztPruefung.py
Massstaebe, vor dem Rechnen festgelegt:
  M1 ohne echte Aenderung hoechstens 2,5 % falsche Angaben je Messung
  M2 nach voller Rueckkehr zum alten Niveau hoechstens 5 %
  M3 falsche Richtung bei echter Aenderung hoechstens 0,5 %
"""
import sys
import numpy as np
from scipy.stats import t as T

N = 40000
rng = np.random.default_rng(20261223)

def judge(x, step=0.0, sem=None):
    """Urteil je Messung j gegen das Mittel der bis zu vier davor: Richtung, Vergleichswert, Grenze."""
    n, L = x.shape
    d = np.zeros((n, L), int); base = np.full((n, L), np.nan); lim = np.full((n, L), np.nan)
    q = np.cumsum(np.concatenate([np.zeros((n, 1)), np.diff(x, axis=1) ** 2], axis=1), axis=1)
    for j in range(1 if sem else 4, L):
        if j >= 4:
            s = np.sqrt(q[:, j - 1] / (2 * (j - 1))); df = 2 * (j - 1) ** 2 / (3 * j - 4)
            b = x[:, j - 4:j].mean(axis=1); g = T.ppf(.975, df) * s * np.sqrt(1.25)
        else:
            b = x[:, j - 1]; g = np.full(n, 1.96 * sem * np.sqrt(2))
        g = np.maximum(g, step); base[:, j] = b; lim[:, j] = g
        e = x[:, j] - b
        d[:, j] = np.where((np.abs(e) > g * (1 + 1e-9)) & (g > 0), np.sign(e), 0)
    return d, base, lim

def over(x, k, j, base, lim, d):
    return (x[:, k] - base[:, j]) * d[:, j] > lim[:, j] * (1 + 1e-9)

def rules(x, step=0.0, sem=None):
    d, base, lim = judge(x, step, sem); n, L = x.shape
    out = {r: np.zeros((n, L), int) for r in ('Vorschlag', 'Fenster3', 'Luekenlos', 'NurZweite', 'Empfehlung')}
    clash = np.zeros((n, L), bool)
    for k in range(1, L):
        for j in range(max(0, k - 4), k):   # aeltere zuerst, juengste Meldung gewinnt
            a = d[:, j] != 0
            if not a.any(): continue
            ok = a & over(x, j + 1, j, base, lim, d) & over(x, k, j, base, lim, d)
            allo = ok.copy()
            for m in range(j + 1, k): allo &= over(x, m, j, base, lim, d)
            clash[:, k] |= ok & (out['Vorschlag'][:, k] == -d[:, j])
            out['Vorschlag'][ok, k] = d[ok, j]
            if k - j <= 3: out['Fenster3'][ok, k] = d[ok, j]
            out['Luekenlos'][allo, k] = d[allo, j]
            if k - j == 1: out['NurZweite'][ok, k] = d[ok, j]
        e = out['Luekenlos'][:, k]
        out['Empfehlung'][:, k] = np.where(d[:, k] == -e, 0, e)
    return d, out, clash

def linked(x):
    """Von-Neumann-Pruefung wie `dayToDayLinked`: haengen die Werte einer Reihe belegbar zusammen?"""
    n = x.shape[1]; v = x.var(axis=1, ddof=1)
    r = np.divide((np.diff(x, axis=1) ** 2).sum(1) / (n - 1), v, out=np.full(len(x), 2.0), where=v > 0)
    return r < 2 - 1.645 * 2 * np.sqrt((n - 2) / (n * n - 1))

def final(x, k, ausnahme=False):
    """Die empfohlene Regel fuer Messung k: juengste Meldung der vier Messungen davor, alle seither ueber
    ihrer Grenze, kein Gegenurteil heute. `ausnahme`: geprueft und verworfen, keine Angabe, wenn die Reihe
    vor der Meldung belegbar zusammenhaengt."""
    d, base, lim = judge(x); out = np.zeros(len(x), int)
    for j in range(max(4, k - 4), k):
        ok = d[:, j] != 0
        for m in range(j + 1, k + 1): ok &= over(x, m, j, base, lim, d)
        if ausnahme: ok &= ~linked(x[:, :j])
        out[ok] = d[ok, j]
    return np.where(d[:, k] == -out, 0, out), d

def noise(shape, kind):
    if kind == 'normal': return rng.standard_normal(shape)
    if kind == 't3': return rng.standard_t(3, shape) / np.sqrt(3)
    if kind == 'schief': return (rng.gamma(2, 1, shape) - 2) / np.sqrt(2)
    if kind == 'schlechteTage':
        return rng.standard_normal(shape) - 3 * (rng.random(shape) < .1)
    if kind.startswith('ar'):
        r = float(kind[2:]); e = rng.standard_normal(shape); z = e.copy()
        for i in range(1, shape[1]): z[:, i] = r * z[:, i - 1] + np.sqrt(1 - r * r) * e[:, i]
        return z
    raise ValueError(kind)

p = lambda a: f'{100 * np.mean(a):5.1f}'
NAMES = ('Vorschlag', 'Fenster3', 'Luekenlos', 'NurZweite', 'Empfehlung')

def null():
    print('\n1 KEINE ECHTE AENDERUNG: % der Messungen mit Angabe (heute = Urteil besser/schlechter); «je Reihe» = irgendwann in 20 Messungen')
    print('Streuung        | Mess.nr | heute |', ' | '.join(NAMES), '| Vorschlag je Reihe | heute je Reihe')
    for kind in ('normal', 't3', 'schief', 'schlechteTage', 'ar0.3', 'ar0.6'):
        x = noise((N, 20), kind); d, o, c = rules(x)
        for k in (5, 6, 8, 12, 19):
            e = f"| {p((o['Vorschlag'] != 0).any(1))} | {p((d != 0).any(1))}" if k == 19 else ''
            print(f'{kind:15} | {k + 1:7} | {p(d[:, k] != 0)} |', ' | '.join(p(o[r][:, k] != 0) for r in NAMES), e)
    for st in (1, 2):
        x = np.round(noise((N, 20), 'normal') / st) * st; d, o, c = rules(x, step=st)
        for k in (5, 8, 19): print(f'Schritt {st} SD    | {k + 1:7} | {p(d[:, k] != 0)} |', ' | '.join(p(o[r][:, k] != 0) for r in NAMES))

def published():
    print('\n2 VEROEFFENTLICHTER MESSFEHLER, keine echte Aenderung: tatsaechliche Schwankung / angegebener Messfehler')
    for f in (1.0, 1.5, 2.0):
        x = noise((N, 6), 'normal') * f; d, o, c = rules(x, sem=1.0)
        for k in (2, 3): print(f'Faktor {f} | {k + 1}. Messung | heute {p(d[:, k] != 0)} |', ' | '.join(f'{r} {p(o[r][:, k] != 0)}' for r in NAMES))

def step_change():
    print('\n3 SPRUNG, DER BLEIBT: % richtige Richtung (falsche Richtung in Klammern)')
    print('Sprung | davor | neue | heute |', ' | '.join(NAMES), '| heute oder Vorschlag | heute oder Empfehlung | falsche Richtung Vorschlag')
    for s in (2, 3, 5, -3, -5):
        for b in (5, 8, 12):
            x = noise((N, b + 7), 'normal'); x[:, b:] += s; d, o, c = rules(x); g = np.sign(s)
            for i in (0, 1, 2, 3, 4, 5, 6):
                if b != 8 and i not in (1, 3): continue
                k = b + i
                print(f'{s:6} | {b:5} | {i + 1:4} | {p(d[:, k] == g)} |', ' | '.join(p(o[r][:, k] == g) for r in NAMES), f"| {p((d[:, k] == g) | (o['Vorschlag'][:, k] == g))} | {p((d[:, k] == g) | (o['Empfehlung'][:, k] == g))} | {p(o['Vorschlag'][:, k] == -g)}")

def back():
    print('\n4 VORUEBERGEHEND: Sprung, dann volle oder halbe Rueckkehr; % mit Angabe in Sprungrichtung')
    print('Sprung | Dauer | Rueckkehr auf | Messung danach |', ' | '.join(NAMES), '| Gegenurteil heute zugleich mit Vorschlag | mit Empfehlung')
    for s in (3, 5, -5):
        for dur in (1, 2, 3):
            for rest in (0, .5):
                x = noise((N, 8 + dur + 4), 'normal'); x[:, 8:8 + dur] += s; x[:, 8 + dur:] += s * rest
                d, o, c = rules(x); g = np.sign(s)
                for i in (0, 1):
                    k = 8 + dur + i
                    print(f'{s:6} | {dur:5} | {rest:4} | {i + 1} |', ' | '.join(p(o[r][:, k] == g) for r in NAMES), f"| {p((o['Vorschlag'][:, k] == g) & (d[:, k] == -g))} | {p((o['Empfehlung'][:, k] == g) & (d[:, k] == -g))}")

def slow():
    print('\n5 ALLMAEHLICH: Anstieg je Messung in SD, 20 Messungen; und Uebungseffekt (Anlauf ueber die ersten Messungen, danach stabil)')
    for t in (.1, .25, .5):
        x = noise((N, 20), 'normal') + t * np.arange(20); d, o, c = rules(x); k = 19
        print(f'Anstieg {t} | heute {p(d[:, k] == 1)} |', ' | '.join(f'{r} {p(o[r][:, k] == 1)}' for r in NAMES), f"| falsche Richtung {p(o['Vorschlag'][:, k] == -1)}")
    for a in (2, 4):
        x = noise((N, 14), 'normal') - a * np.exp(-np.arange(14) / 1.5); d, o, c = rules(x)
        for k in (5, 7, 10): print(f'Uebung {a} SD | {k + 1}. Messung | heute besser {p(d[:, k] == 1)} | Vorschlag besser {p(o["Vorschlag"][:, k] == 1)} schlechter {p(o["Vorschlag"][:, k] == -1)}')

def start():
    print('\n6 VERGLEICH MIT DER ERSTEN MESSUNG: erst Aufbau, dann Rueckgang, letzte Messung noch ueber der ersten')
    for up, down in ((6, 3), (6, 5), (3, 5)):
        x = noise((N, 14), 'normal') + np.concatenate([np.linspace(0, up, 6), np.full(5, up), np.full(3, up - down)]); d, o, c = rules(x); k = 12
        a = o['Vorschlag'][:, k] == -1
        print(f'Aufbau {up}, Rueckgang {down} | Angabe «gesunken» {p(a)} | davon letzte Messung HOEHER als die erste {p(x[a, k] > x[a, 0])}')

def conflict():
    print('\n7 MEHRDEUTIG: zwei Meldungen mit Gegenrichtung im Fenster, und Luecken (eine Messung dazwischen nicht ueber der Grenze)')
    for name, prof in (('stabil', np.zeros(16)), ('Sprung 5', np.r_[np.zeros(8), np.full(8, 5)]), ('Sprung 5, zurueck nach 3', np.r_[np.zeros(8), np.full(3, 5), np.zeros(5)])):
        x = noise((N, 16), 'normal') + prof; d, o, c = rules(x)
        v = o['Vorschlag'][:, 9:]; g = (v != 0) & (o['Luekenlos'][:, 9:] == 0)
        print(f'{name:26} | Gegenrichtungen je Messung {100 * c[:, 9:].mean():.2f} | Angabe trotz Luecke {100 * g.mean():.2f}')

def recommended():
    print('\n8 EMPFOHLENE REGEL (final): ohne Aenderung, % mit Angabe bei Messung 6, 9, 13, 20')
    for kind in ('normal', 't3', 'schief', 'schlechteTage', 'ar0.3', 'ar0.6'):
        x = noise((N, 20), kind); print(f'{kind:14}', [p(final(x, k)[0] != 0) for k in (5, 8, 12, 19)], 'mit Ausnahme', [p(final(x, k, True)[0] != 0) for k in (5, 8, 12, 19)])
    print('bleibender Sprung nach 8 bzw. 12 Messungen: richtige Angabe bei der 2. bis 6. neuen | heute oder Angabe | falsche Richtung')
    for b in (8, 12):
        for s in (2, 3, 5, -3, -5):
            x = noise((N, b + 6), 'normal'); x[:, b:] += s; g = np.sign(s); r = [final(x, b + i) for i in range(1, 6)]
            print(b, s, [p(f == g) for f, _ in r], '|', [p((f == g) | (d[:, b + i + 1] == g)) for i, (f, d) in enumerate(r)], '|', p(np.any([f == -g for f, _ in r], axis=0)))
    print('volle Rueckkehr nach 1, 2, 3 erhoehten Messungen (Sprung 5): Angabe bei der 1. und 2. danach')
    for u in (1, 2, 3):
        x = noise((N, 8 + u + 2), 'normal'); x[:, 8:8 + u] += 5; print(u, [p(final(x, 8 + u + i)[0] == 1) for i in (0, 1)])
    print('Aufbau, dann Rueckgang: Angabe «gesunken» | davon letzte Messung hoeher als die erste')
    for up, down in ((6, 3), (6, 5), (3, 5)):
        x = noise((N, 14), 'normal') + np.concatenate([np.linspace(0, up, 6), np.full(5, up), np.full(3, up - down)]); a = final(x, 12)[0] == -1
        print(up, down, p(a), '|', p(x[a, 12] > x[a, 0]), '| mit Ausnahme', p(final(x, 12, True)[0] == -1))

if __name__ == '__main__':
    if len(sys.argv) > 1:   # Abgleich mit dem Code der App: Reihen und eigenes Ergebnis ausgeben
        import json
        n = 600; x = np.round(100 + 3 * noise((n, 12), 'normal') + np.where(np.arange(12) >= 7, 12, 0) * rng.integers(-1, 2, (n, 1)), 1)
        d, base, lim = judge(x, 0.0)
        conf = [[None if d[i, j] == 0 else ('pending' if j == 11 else ('confirmed' if (x[i, j + 1] - base[i, j]) * d[i, j] > lim[i, j] * (1 + 1e-9) else 'not_confirmed')) for j in range(12)] for i in range(n)]
        json.dump({'x': x.tolist(), 'd': d.tolist(), 'conf': conf}, open(sys.argv[1], 'w'))
    else:
        null(); published(); step_change(); back(); slow(); start(); conflict(); recommended()
