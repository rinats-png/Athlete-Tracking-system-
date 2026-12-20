"""Multivariates DTW (Verfahren D): Referenzbibliothek, Zählung per Teilsequenzsuche, Zuordnung zur Übung.

Merkmale: `fusion.merkmale.merkmale_dtw` (3 Gelenkwinkel + relative Punkte der sichtbaren Seite, normiert nach
Rumpflänge, Blickrichtung vereinheitlicht), 15 Bilder/s, je Kanal z-normiert mit Kennwerten der Trainingsmenge.

Teilsequenzsuche: SPRING (Sakurai, Faloutsos, Yamamuro 2007, «Stream Monitoring under the Time Warping
Distance»): Start beliebig, je Endbild beste Kosten und zugehöriger Start; Kosten je Schritt euklidisch,
normiert durch die Pfadlänge. Kandidaten aller Vorlagen (Kreuzheben und fremde Übungen) werden gierig nach
Kosten ausgewählt, ohne Überlappung; gezählt werden nur Treffer der Klasse «kreuzheben» unter der Schwelle θ.

Referenzbibliothek je Falte: Medoide (DTW-Abstand) der Bewegungsintervalle der Trainingspersonen;
fremde Klassen aus synthetischen Übungen und realen Kniebeugen (Datensatz C) der Trainingsgruppen.
"""

from __future__ import annotations

import numpy as np
from numba import njit

from fusion import merkmale as M


@njit(cache=True)
def dtw_abstand(a, b):
    n, m = a.shape[0], b.shape[0]
    D = np.full((n + 1, m + 1), np.inf)
    L = np.zeros((n + 1, m + 1))
    D[0, 0] = 0.0
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            c = 0.0
            for k in range(a.shape[1]):
                d = a[i - 1, k] - b[j - 1, k]
                c += d * d
            c = np.sqrt(c)
            best = D[i - 1, j - 1]
            l = L[i - 1, j - 1]
            if D[i - 1, j] < best:
                best = D[i - 1, j]
                l = L[i - 1, j]
            if D[i, j - 1] < best:
                best = D[i, j - 1]
                l = L[i, j - 1]
            D[i, j] = best + c
            L[i, j] = l + 1
    return D[n, m] / L[n, m]


@njit(cache=True)
def spring(x, y):
    """Teilsequenz-DTW: für jedes Endbild t beste normierte Kosten des ganzen Musters y und Startbild."""
    T, Lm, F = x.shape[0], y.shape[0], x.shape[1]
    vorD = np.full(Lm + 1, np.inf)
    vorS = np.zeros(Lm + 1, np.int64)
    vorL = np.zeros(Lm + 1)
    kosten = np.full(T, np.inf)
    start = np.zeros(T, np.int64)
    for t in range(T):
        D = np.full(Lm + 1, np.inf)
        S = np.zeros(Lm + 1, np.int64)
        Ln = np.zeros(Lm + 1)
        D[0] = 0.0
        S[0] = t
        for j in range(1, Lm + 1):
            c = 0.0
            for k in range(F):
                d = x[t, k] - y[j - 1, k]
                c += d * d
            c = np.sqrt(c)
            # Vorgänger: (t−1, j−1), (t−1, j), (t, j−1); Startzeile j=0 erlaubt Beginn bei t
            b = vorD[j - 1] if j > 1 else 0.0
            s = vorS[j - 1] if j > 1 else t
            l = vorL[j - 1] if j > 1 else 0.0
            if vorD[j] < b:
                b = vorD[j]
                s = vorS[j]
                l = vorL[j]
            if D[j - 1] < b and j > 1:
                b = D[j - 1]
                s = S[j - 1]
                l = Ln[j - 1]
            D[j] = b + c
            S[j] = s
            Ln[j] = l + 1
        kosten[t] = D[Lm] / Ln[Lm]
        start[t] = S[Lm]
        vorD, vorS, vorL = D, S, Ln
    return kosten, start


def folge_merkmale(f) -> tuple[np.ndarray, np.ndarray]:
    ts, lm = M.resample(f.t, f.lm)
    x = M.merkmale_dtw(lm, f.aspect)
    # Lücken: letztes gültiges Bild halten (Streaming-tauglich), Anfang mit erstem gültigen
    ok = ~np.isnan(x[:, 0])
    if not ok.any():
        return ts, np.zeros_like(x)
    idx = np.where(ok, np.arange(len(x)), 0)
    np.maximum.accumulate(idx, out=idx)
    idx[: np.argmax(ok)] = np.argmax(ok)
    return ts, x[idx]


class Bibliothek:
    def __init__(self, vorlagen: list[tuple[str, np.ndarray]], mu: np.ndarray, sd: np.ndarray, gewichte: np.ndarray):
        self.vorlagen = vorlagen
        self.mu, self.sd, self.w = mu, sd, gewichte

    def norm(self, x):
        return ((x - self.mu) / self.sd * self.w).astype(np.float64)

    def kandidaten(self, x: np.ndarray):
        xn = self.norm(x)
        aus = []
        for klasse, y in self.vorlagen:
            k, s = spring(xn, y)
            L = len(y)
            # lokale Minima je Endbild (Kandidaten), Länge plausibel
            for t in range(len(k)):
                if not np.isfinite(k[t]):
                    continue
                lo, hi = max(0, t - 3), min(len(k), t + 4)
                if k[t] > k[lo:hi].min():
                    continue
                laenge = t - s[t] + 1
                if not (0.4 * L <= laenge <= 2.5 * L):
                    continue
                aus.append((float(k[t]), int(s[t]), int(t), klasse))
        return aus


def waehle(kandidaten, theta: float, ueberlappung: float = 0.25, klasse_ziel: str = "kreuzheben"):
    """Gierig nach Kosten ohne (wesentliche) Überlappung; gezählt werden Zielklasse-Treffer unter θ."""
    genommen = []
    for c, s, e, k in sorted(kandidaten):
        if c > theta * 1.6:
            break
        ok = True
        for _, s2, e2, _ in genommen:
            inter = min(e, e2) - max(s, s2) + 1
            if inter > ueberlappung * min(e - s + 1, e2 - s2 + 1):
                ok = False
                break
        if ok:
            genommen.append((c, s, e, k))
    return sorted([g for g in genommen if g[3] == klasse_ziel and g[0] <= theta], key=lambda g: g[1]), genommen


def intervall_15(f, ts) -> list[tuple[int, int]]:
    """Bewegungsintervalle (Bildindex bei 15/s) einer Trainingsfolge: Hilfsetikett aktiv bzw. reps.csv."""
    if f.aktiv is None:
        return []
    idx = np.clip(np.searchsorted(f.t, ts), 0, len(f.t) - 1)
    a = f.aktiv[idx] > 0.5
    aus, s = [], None
    for i, v in enumerate(a):
        if v and s is None:
            s = i
        if (not v or i == len(a) - 1) and s is not None:
            e = i if v else i - 1
            if e - s >= 5:
                aus.append((s, e))
            s = None
    return aus


def medoide(segmente: list[np.ndarray], k: int, rng) -> list[np.ndarray]:
    if len(segmente) <= k:
        return segmente
    if len(segmente) > 60:
        segmente = [segmente[i] for i in rng.choice(len(segmente), 60, replace=False)]
    n = len(segmente)
    D = np.zeros((n, n))
    for i in range(n):
        for j in range(i + 1, n):
            D[i, j] = D[j, i] = dtw_abstand(segmente[i], segmente[j])
    # k-Medoide (einfaches PAM-artiges Verfahren)
    med = [int(np.argmin(D.sum(1)))]
    while len(med) < k:
        dmin = D[:, med].min(1)
        med.append(int(np.argmax(dmin)))
    for _ in range(10):
        zu = np.argmin(D[:, med], axis=1)
        neu = []
        for c in range(len(med)):
            g = np.where(zu == c)[0]
            neu.append(int(g[np.argmin(D[np.ix_(g, g)].sum(1))]) if len(g) else med[c])
        if neu == med:
            break
        med = neu
    return [segmente[i] for i in med]
