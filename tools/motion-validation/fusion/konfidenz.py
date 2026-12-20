"""Konfidenz der kombinierten Zählung (Nachtrag Punkt 8).

Merkmale je Folge (alle ohne Referenz berechenbar):
  zustimmung     Anteil der Verfahren (A, C, D), die mit E übereinstimmen
  spreizung      max − min der Zählungen
  sicht          mittlere Sichtbarkeit von Schultern, Hüften, Knien, Knöcheln (Bilder mit Person)
  praesenz       Anteil der Bilder mit erkannter Person
  rauschen       Median |2. Differenz| des Hüftwinkels (Grad, 15/s) – Zittern der Punkte
  seitenansicht  1 − Median(|Schulterabstand x| / Rumpflänge) – 1 = rein seitlich
  vollstaendig   1, wenn keine gezählte Wiederholung den Folgenrand (±0,2 s) berührt
  zeitlich       mittlere beste Überlappung (IoU) der A-Wiederholungen mit C- oder D-Wiederholungen

GEMEINSAME FEHLERQUELLEN: A, C und D rechnen auf denselben MediaPipe-Punkten. Ihre Übereinstimmung ist darum
keine unabhängige Bestätigung: Ein falsch erkannter Punktverlauf täuscht alle drei gleich. Modelliert wird das
so: (1) `unabhaengige_quellen` zählt Verfahrensfamilien, nicht Verfahren (MediaPipe-Familie = 1; alternative
Posen und optischer Fluss aus R13-X1 kämen hinzu); (2) die Stufe «hoch» verlangt ≥ 2 unabhängige Quellen –
solange nur die MediaPipe-Familie vorliegt, ist die höchste Stufe «mittel (eine Quelle)»; (3) die Wirkung der
Zustimmung auf die Wahrscheinlichkeit wird aus Daten gelernt, nicht angenommen.

Kalibrierung: logistische Regression (numpy, L2) je Falte auf den Trainingsfalten aller Folgen MIT Referenz,
vorhergesagt für die herausgehaltene Falte; Zuverlässigkeitskurve, Brier-Wert und ECE getrennt je Herkunft.
Ohne Referenz: nur Rangordnung (keine Wahrscheinlichkeit).
"""

from __future__ import annotations

import numpy as np

from . import merkmale as M
from .bewertung import wilson

MERKMALE = ["zustimmung", "spreizung", "sicht", "praesenz", "rauschen", "seitenansicht", "vollstaendig", "zeitlich"]


def _iou(a, b):
    i = max(0.0, min(a[1], b[1]) - max(a[0], b[0]))
    u = max(a[1], b[1]) - min(a[0], b[0])
    return i / u if u > 0 else 0.0


def merkmale_folge(f, zaehl: dict, E: int, reps: dict) -> dict:
    lm = f.lm
    da = ~np.isnan(lm[:, 0, 0])
    sicht = float(np.nanmean(lm[da][:, [11, 12, 23, 24, 25, 26, 27, 28], 3])) if da.any() else 0.0
    ts, lm15 = M.resample(f.t, f.lm)
    r = M.rohmerkmale(lm15, f.aspect)
    h = r["winkel"][:, 0]
    d2 = np.abs(np.diff(h, 2))
    rauschen = float(np.nanmedian(d2)) if np.isfinite(d2).any() else 10.0
    xy = lm15[:, :, :2].astype(float).copy()
    xy[:, :, 0] *= f.aspect
    sb = np.abs(xy[:, 11, 0] - xy[:, 12, 0])
    rumpf = np.linalg.norm(xy[:, [11, 12]].mean(1) - xy[:, [23, 24]].mean(1), axis=1)
    sa = 1 - np.nanmedian(sb / np.maximum(rumpf, 1e-6)) if np.isfinite(sb).any() else 0.0
    werte = [v for v in zaehl.values() if v is not None]
    ende = float(f.t[-1]) if len(f.t) else 0.0
    alle_reps = [x for k in ("C", "D") for x in reps.get(k) or []]
    vollst = 1.0 if all(s > 0.2 and e < ende - 0.2 for s, e in alle_reps) else 0.0
    a_reps = reps.get("A") or []
    if a_reps:
        zeit = float(np.mean([max([_iou(a, b) for b in alle_reps] or [0.0]) for a in a_reps]))
    else:
        zeit = 1.0 if not alle_reps else 0.0
    return {
        "zustimmung": float(np.mean([v == E for v in werte])) if werte else 0.0,
        "spreizung": float(max(werte) - min(werte)) if werte else 0.0,
        "sicht": sicht,
        "praesenz": float(da.mean()) if len(da) else 0.0,
        "rauschen": min(rauschen, 10.0),
        "seitenansicht": float(np.clip(sa, -1, 1)) if np.isfinite(sa) else 0.0,
        "vollstaendig": vollst,
        "zeitlich": zeit,
    }


class Logit:
    def __init__(self, l2: float = 1.0):
        self.l2 = l2

    def fit(self, X, y, iters: int = 400, lr: float = 0.3):
        self.mu = X.mean(0)
        self.sd = X.std(0) + 1e-6
        Z = (X - self.mu) / self.sd
        Z = np.c_[np.ones(len(Z)), Z]
        w = np.zeros(Z.shape[1])
        for _ in range(iters):
            p = 1 / (1 + np.exp(-Z @ w))
            g = Z.T @ (p - y) / len(y) + self.l2 * np.r_[0, w[1:]] / len(y)
            w -= lr * g
        self.w = w
        return self

    def p(self, X):
        Z = np.c_[np.ones(len(X)), (X - self.mu) / self.sd]
        return 1 / (1 + np.exp(-Z @ self.w))


def stufe(p: float | None, quellen: int) -> str:
    if p is None:
        return "rang"
    if p >= 0.9:
        return "hoch" if quellen >= 2 else "mittel (eine Quelle)"
    if p >= 0.6:
        return "mittel"
    return "unsicher"


def kalibrierung(p: np.ndarray, y: np.ndarray, grenzen=(0, 0.5, 0.7, 0.8, 0.9, 0.95, 1.0001)) -> dict:
    bins = []
    ece = 0.0
    for lo, hi in zip(grenzen[:-1], grenzen[1:]):
        m = (p >= lo) & (p < hi)
        n = int(m.sum())
        if n == 0:
            bins.append({"von": lo, "bis": min(hi, 1.0), "n": 0})
            continue
        k = int(y[m].sum())
        ci = wilson(k, n)
        bins.append({"von": lo, "bis": min(hi, 1.0), "n": n, "vorhergesagt": float(p[m].mean()), "beobachtet": k / n,
                     "ki95": ci})
        ece += n / len(p) * abs(p[m].mean() - k / n)
    auc = None
    pos, neg = p[y == 1], p[y == 0]
    if len(pos) and len(neg):
        auc = float((np.sum(pos[:, None] > neg[None, :]) + 0.5 * np.sum(pos[:, None] == neg[None, :])) / (len(pos) * len(neg)))
    return {"n": int(len(p)), "richtig": int(y.sum()), "brier": float(np.mean((p - y) ** 2)) if len(p) else None,
            "ece": float(ece), "auroc": auc, "bins": bins}
