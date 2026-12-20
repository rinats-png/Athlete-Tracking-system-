"""Kennzahlen für Zählverfahren (R13.15) und triviale Baselines (methodischer Nachtrag).

Zählbasiert je Folge: TP = min(n, m), FP = max(n − m, 0), FN = max(m − n, 0) mit n = gezählt, m = Referenz.
Precision = ΣTP/Σn, Recall = ΣTP/Σm, F1; exakte Sätze = Anteil n = m; MAE = mittlerer |n − m|.
Zeitbasiert (wo das Verfahren Zeiten liefert): eine gezählte Wiederholung ist ein Treffer, wenn ihre Mitte in
einem noch nicht belegten wahren Intervall liegt (±0,25 s). Doppelt = zweite Zählung im selben Intervall.

Baselines (aus der Trainingsmenge der jeweiligen Falte): konstant 1, konstant Median, zufällig nach der
Trainingsverteilung (Erwartungswert über 500 Ziehungen, fester Keim).
"""

from __future__ import annotations

import numpy as np


def zaehlmetriken(n: list[int], m: list[int]) -> dict:
    n = np.asarray(n, int)
    m = np.asarray(m, int)
    if len(n) == 0:
        return {"folgen": 0}
    tp = np.minimum(n, m).sum()
    fp = np.maximum(n - m, 0).sum()
    fn = np.maximum(m - n, 0).sum()
    p = tp / (tp + fp) if tp + fp else (1.0 if fn == 0 else 0.0)
    r = tp / (tp + fn) if tp + fn else 1.0
    f1 = 2 * p * r / (p + r) if p + r else 0.0
    return {"folgen": int(len(n)), "precision": float(p), "recall": float(r), "f1": float(f1),
            "exakt": float(np.mean(n == m)), "mae": float(np.mean(np.abs(n - m))), "tp": int(tp), "fp": int(fp),
            "fn": int(fn), "zuviel": int(np.sum(n > m)), "zuwenig": int(np.sum(n < m)), "summe_ref": int(m.sum()),
            "summe_gezaehlt": int(n.sum())}


def zeitabgleich(reps: list[tuple[float, float]], wahr: list[tuple[float, float]], toleranz: float = 0.25) -> dict:
    belegt = [0] * len(wahr)
    treffer = doppelt = fremd = 0
    for s, e in reps:
        mitte = 0.5 * (s + e)
        hit = [i for i, (a, b) in enumerate(wahr) if a - toleranz <= mitte <= b + toleranz]
        if not hit:
            fremd += 1
            continue
        frei = [i for i in hit if belegt[i] == 0]
        if frei:
            belegt[frei[0]] += 1
            treffer += 1
        else:
            belegt[hit[0]] += 1
            doppelt += 1
    return {"treffer": treffer, "doppelt": doppelt, "ohne_bezug": fremd, "uebersehen": sum(1 for b in belegt if b == 0)}


def baselines(train_ref: list[int], test_ref: list[int], seed: int = 0, ziehungen: int = 500) -> dict:
    tr = np.asarray(train_ref, int)
    te = np.asarray(test_ref, int)
    aus = {"konstant_1": zaehlmetriken([1] * len(te), te)}
    med = int(np.median(tr)) if len(tr) else 1
    aus["konstant_median"] = zaehlmetriken([med] * len(te), te) | {"wert": med}
    rng = np.random.default_rng(seed)
    acc = []
    for _ in range(ziehungen):
        acc.append(zaehlmetriken(rng.choice(tr, size=len(te)).tolist() if len(tr) else [1] * len(te), te))
    aus["zufall_trainingsverteilung"] = {k: float(np.mean([a[k] for a in acc])) for k in ("precision", "recall", "f1", "exakt", "mae")} | {"folgen": int(len(te))}
    return aus


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return (float("nan"), float("nan"))
    p = k / n
    d = 1 + z * z / n
    c = p + z * z / (2 * n)
    r = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return (float((c - r) / d), float((c + r) / d))
