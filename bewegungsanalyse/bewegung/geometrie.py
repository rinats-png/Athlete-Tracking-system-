"""Winkel mit ausdrücklichen Vorzeichen (WICHTIG 4).

Alle Funktionen arbeiten im *normierten* System:
  X zeigt in Bewegungsrichtung (vorn), Y zeigt nach oben.
Aus Bildpunkten (x nach rechts, y nach unten) wird das mit `normiere` erzeugt:
  X = richtung * x,  Y = -y,   richtung = +1 (Bewegung nach rechts) oder -1.
Damit gibt es genau eine Stelle, an der die Laufrichtung eingeht (WICHTIG 5).

Bodenrichtung g: Einheitsvektor entlang des Bodens, nach vorn.
Bodennormale n: g um +90° gedreht, zeigt nach oben.
"""

from __future__ import annotations

import numpy as np


def normiere(punkte_bild: np.ndarray, richtung: int) -> np.ndarray:
    """Bildkoordinaten (..., 2) -> normiertes System (vorn, oben)."""
    p = np.asarray(punkte_bild, dtype=float)
    out = np.empty_like(p)
    out[..., 0] = richtung * p[..., 0]
    out[..., 1] = -p[..., 1]
    return out


def zurueck_ins_bild(punkte_norm: np.ndarray, richtung: int) -> np.ndarray:
    p = np.asarray(punkte_norm, dtype=float)
    out = np.empty_like(p)
    out[..., 0] = richtung * p[..., 0]
    out[..., 1] = -p[..., 1]
    return out


def normale(g: np.ndarray) -> np.ndarray:
    """Bodennormale: g um +90° gedreht (zeigt nach oben, wenn g nach vorn zeigt)."""
    g = np.asarray(g, dtype=float)
    return np.stack([-g[..., 1], g[..., 0]], axis=-1)


def richtung_aus_winkel(winkel_grad: float) -> np.ndarray:
    w = np.deg2rad(winkel_grad)
    return np.array([np.cos(w), np.sin(w)])


def winkel_gegen_boden(v: np.ndarray, g: np.ndarray) -> np.ndarray:
    """Winkel eines Vektors gegen die Bodenrichtung, Grad.

    Positiv = Vektor zeigt über den Boden (nach oben gedreht).
    Für den Fußvektor Ferse->Zehe heißt positiv: Zehe hoch (Fersenaufsatz,
    Altman & Davis 2012: positiv = dorsalflektiert).
    """
    v = np.asarray(v, dtype=float)
    n = normale(g)
    return np.degrees(np.arctan2(np.sum(v * n, axis=-1), np.sum(v * g, axis=-1)))


def winkel_gegen_senkrechte_nach_unten(v: np.ndarray, g: np.ndarray) -> np.ndarray:
    """Winkel eines nach unten zeigenden Vektors gegen die Lotrechte, Grad.

    Schienbein (Knie->Knöchel): positiv = Knöchel vor dem Knie.
    """
    v = np.asarray(v, dtype=float)
    n = normale(g)
    return np.degrees(np.arctan2(np.sum(v * g, axis=-1), -np.sum(v * n, axis=-1)))


def winkel_gegen_senkrechte_nach_oben(v: np.ndarray, g: np.ndarray) -> np.ndarray:
    """Winkel eines nach oben zeigenden Vektors gegen die Lotrechte, Grad.

    Rumpf (Hüfte->Hals): positiv = nach vorn geneigt.
    """
    v = np.asarray(v, dtype=float)
    n = normale(g)
    return np.degrees(np.arctan2(np.sum(v * g, axis=-1), np.sum(v * n, axis=-1)))


def beugung(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> np.ndarray:
    """Beugung am Gelenk b in Grad: 0 = gestreckt, wächst mit der Beugung."""
    u = np.asarray(a, float) - np.asarray(b, float)
    w = np.asarray(c, float) - np.asarray(b, float)
    cosw = np.sum(u * w, axis=-1) / (
        np.linalg.norm(u, axis=-1) * np.linalg.norm(w, axis=-1) + 1e-12
    )
    return 180.0 - np.degrees(np.arccos(np.clip(cosw, -1.0, 1.0)))


def entlang(v: np.ndarray, g: np.ndarray) -> np.ndarray:
    """Komponente von v entlang g (Skalarprodukt)."""
    return np.sum(np.asarray(v, float) * np.asarray(g, float), axis=-1)


def gerade_tls(punkte: np.ndarray) -> tuple[np.ndarray, np.ndarray, float]:
    """Gerade nach kleinsten senkrechten Abständen (Hauptachse).

    Gibt (Richtung mit positiver X-Komponente, Schwerpunkt, RMS-Abstand) zurück.
    """
    p = np.asarray(punkte, float)
    p = p[np.all(np.isfinite(p), axis=1)]
    m = p.mean(axis=0)
    _, s, vt = np.linalg.svd(p - m, full_matrices=False)
    d = vt[0]
    if d[0] < 0:
        d = -d
    rest = s[1] / np.sqrt(len(p)) if len(s) > 1 else 0.0
    return d, m, float(rest)
