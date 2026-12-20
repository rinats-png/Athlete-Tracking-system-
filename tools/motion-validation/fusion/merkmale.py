"""Merkmale aus MediaPipe-Punkten (33 Punkte, Bildkoordinaten 0–1) für C (neuronal) und D (DTW).

- Gleichmäßige Abtastung mit 15 Bildern/s (wie devstar9981/pose-rep-counter); Lücken > 0,3 s bleiben leer.
- Normierung nach Körperproportionen: Ursprung Hüftmitte, Maßstab = Median der Rumpflänge
  (Schulter- bis Hüftmitte); Seitenverhältnis des Bildes wird aufgehoben.
- Blickrichtung vereinheitlicht (Person schaut nach +x), damit links/rechts gefilmte Aufnahmen gleich aussehen.
- Winkel der besser sichtbaren Seite: Hüfte (Schulter–Hüfte–Knie), Knie (Hüfte–Knie–Knöchel),
  Rumpfneigung zur Senkrechten.

Alles hier ist rein und ohne Zukunft pro Bild berechenbar bis auf den Maßstab (Median über die Folge);
`kausal=True` nimmt den laufenden Median der letzten 64 Bilder wie im Original.
"""

from __future__ import annotations

import warnings

import numpy as np

warnings.filterwarnings("ignore", message="All-NaN slice", category=RuntimeWarning)
warnings.filterwarnings("ignore", message="Mean of empty slice", category=RuntimeWarning)

RATE = 15.0
MAX_LUECKE = 0.3
JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
LINKS = {"schulter": 11, "ellbogen": 13, "hand": 15, "huefte": 23, "knie": 25, "knoechel": 27, "ferse": 29, "zeh": 31}
RECHTS = {"schulter": 12, "ellbogen": 14, "hand": 16, "huefte": 24, "knie": 26, "knoechel": 28, "ferse": 30, "zeh": 32}

# Merkmalsliste (Reihenfolge fest, wird mit Modellen gespeichert)
NAMEN_WINKEL = ["huefte", "knie", "rumpf"]
NAMEN_SEITE = ["schulter", "huefte", "knie", "knoechel", "hand"]


def resample(t: np.ndarray, lm: np.ndarray, rate: float = RATE, tempo: float = 1.0) -> tuple[np.ndarray, np.ndarray]:
    """[N] s, [N, 33, C] → gleichmäßig [M] s, [M, 33, C]; `tempo` > 1 spielt schneller ab."""
    if len(t) == 0:
        return np.zeros(0), np.zeros((0,) + lm.shape[1:], np.float32)
    t = t - t[0]
    src = np.arange(0.0, t[-1] + 1e-6, tempo / rate)
    ok = ~np.isnan(lm[:, 0, 0])
    out = np.full((len(src),) + lm.shape[1:], np.nan, np.float32)
    tv = t[ok]
    if len(tv) < 2:
        return src / tempo, out
    flat = lm[ok].reshape(len(tv), -1)
    rechts = np.searchsorted(tv, src)
    exakt = (rechts < len(tv)) & (tv[np.minimum(rechts, len(tv) - 1)] == src)
    innen = (rechts > 0) & (rechts < len(tv))
    spanne = np.where(innen, tv[np.minimum(rechts, len(tv) - 1)] - tv[np.maximum(rechts - 1, 0)], np.inf)
    behalten = exakt | (innen & (spanne <= MAX_LUECKE))
    o = out.reshape(len(src), -1)
    for j in range(flat.shape[1]):
        o[:, j] = np.interp(src, tv, flat[:, j])
    out[~behalten] = np.nan
    return src / tempo, out


def _winkel(a, b, c):
    v1, v2 = a - b, c - b
    n = np.linalg.norm(v1, axis=-1) * np.linalg.norm(v2, axis=-1)
    cos = np.sum(v1 * v2, axis=-1) / np.maximum(n, 1e-9)
    return np.degrees(np.arccos(np.clip(cos, -1, 1)))


def seite_waehlen(lm: np.ndarray) -> dict:
    """Besser sichtbare Körperseite über die ganze Folge (Sichtbarkeit von Schulter, Hüfte, Knie, Knöchel)."""
    vis = np.nan_to_num(lm[:, :, 3], nan=0.0)
    l = vis[:, [11, 23, 25, 27]].mean()
    r = vis[:, [12, 24, 26, 28]].mean()
    return LINKS if l >= r else RECHTS


def rohmerkmale(lm: np.ndarray, aspect: float, kausal: bool = False) -> dict:
    """Je Bild: Winkel, relative Punkte (normiert), Sichtbarkeiten, Präsenz. lm: [M, 33, ≥4]."""
    m = len(lm)
    xy = lm[:, :, :2].astype(np.float64).copy()
    xy[:, :, 0] *= aspect
    vis = np.nan_to_num(lm[:, :, 3], nan=0.0)
    da = ~np.isnan(xy[:, 0, 0])
    s = seite_waehlen(lm) if m else LINKS
    # Blickrichtung: Fußrichtung Ferse → Zeh (Median über die Folge); Rückfall Nase vor Schultermitte
    fuss = np.nanmedian(xy[:, s["zeh"], 0] - xy[:, s["ferse"], 0]) if m else 1.0
    if not np.isfinite(fuss) or abs(fuss) < 1e-4:
        fuss = np.nanmedian(xy[:, 0, 0] - xy[:, [11, 12], 0].mean(axis=1)) if m else 1.0
    richtung = 1.0 if (np.isfinite(fuss) and fuss >= 0) else -1.0
    huefte = xy[:, [23, 24]].mean(axis=1)
    schulter = xy[:, [11, 12]].mean(axis=1)
    rumpf = np.linalg.norm(schulter - huefte, axis=1)
    if kausal:
        import warnings

        r = np.where(da, rumpf, np.nan)
        pad = np.concatenate([np.full(63, np.nan), r])
        fenster = np.lib.stride_tricks.sliding_window_view(pad, 64)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", RuntimeWarning)
            mass = np.nanmedian(fenster, axis=1) if m else np.zeros(0)
    else:
        mass = np.full(m, np.nanmedian(rumpf) if np.any(da) else np.nan)
    mass = np.where(~np.isfinite(mass) | (mass < 0.02), 0.25, mass)
    rel = (xy - huefte[:, None, :]) / mass[:, None, None]
    rel[:, :, 0] *= richtung
    rel = np.clip(rel, -4, 4)
    w_h = _winkel(xy[:, s["schulter"]], xy[:, s["huefte"]], xy[:, s["knie"]])
    w_k = _winkel(xy[:, s["huefte"]], xy[:, s["knie"]], xy[:, s["knoechel"]])
    d = xy[:, s["schulter"]] - xy[:, s["huefte"]]
    w_r = np.degrees(np.arctan2(np.abs(d[:, 0]), -d[:, 1]))
    return {
        "winkel": np.stack([w_h, w_k, w_r], axis=1),  # Grad
        "rel": rel,  # [M, 33, 2]
        "vis": vis,
        "da": da,
        "seite": "links" if s is LINKS else "rechts",
        "richtung": richtung,
        "mass": mass,
    }


def merkmale_tcn(lm: np.ndarray, aspect: float, kausal: bool = True) -> np.ndarray:
    """[M, 43]: 3 Winkel/180, 13×2 relative Koordinaten, 13 Sichtbarkeiten, Präsenz (wie das Original + Winkel)."""
    r = rohmerkmale(lm, aspect, kausal)
    m = len(lm)
    f = np.zeros((m, 3 + 26 + 13 + 1), np.float32)
    f[:, :3] = np.nan_to_num(r["winkel"] / 180.0)
    f[:, 3:29] = np.nan_to_num(r["rel"][:, JOINTS].reshape(m, -1))
    f[:, 29:42] = r["vis"][:, JOINTS]
    f[:, 42] = r["da"]
    f[~r["da"]] = 0.0
    return f


def merkmale_dtw(lm: np.ndarray, aspect: float) -> np.ndarray:
    """[M, 13]: 3 Winkel (/90) + relative x, y von Schulter, Hüfte (immer 0 → weggelassen), Knie, Knöchel, Hand
    der sichtbaren Seite + Schultermitte relativ. NaN, wo keine Person."""
    r = rohmerkmale(lm, aspect, kausal=False)
    s = LINKS if r["seite"] == "links" else RECHTS
    idx = [s["schulter"], s["knie"], s["knoechel"], s["hand"], s["ellbogen"]]
    rel = r["rel"][:, idx].reshape(len(lm), -1)
    f = np.concatenate([r["winkel"] / 90.0, rel], axis=1).astype(np.float32)
    f[~r["da"]] = np.nan
    return f


def bewegungsintervall(lm: np.ndarray, aspect: float, anteil: float = 0.2) -> tuple[int, int, int] | None:
    """Schwaches, automatisch abgeleitetes Bewegungsintervall eines Einzel-Clips (Beginn, Umkehr, Ende als Bildindex).

    Abstand der normierten Haltung zur Ausgangshaltung (Median der ersten 5 Bilder); aktiv, solange er
    `anteil` des Maximums überschreitet. Herkunft: «automatisch Einzelmodell» – KEINE Referenz; nur als
    Hilfsetikett für Phasen im Training. Die Zählreferenz bleibt der Datensatzaufbau.
    """
    r = rohmerkmale(lm, aspect)
    if r["da"].sum() < 5:
        return None
    x = np.concatenate([r["rel"][:, JOINTS].reshape(len(lm), -1), r["winkel"] / 90.0], axis=1)
    gueltig = np.where(r["da"])[0]
    basis = np.nanmedian(x[gueltig[:5]], axis=0)
    d = np.linalg.norm(np.nan_to_num(x - basis), axis=1)
    d[~r["da"]] = 0
    k = np.ones(3) / 3
    d = np.convolve(d, k, mode="same")
    umkehr = int(np.argmax(d))
    if d[umkehr] <= 0:
        return None
    schwelle = anteil * d[umkehr]
    a = umkehr
    while a > 0 and d[a - 1] > schwelle:
        a -= 1
    e = umkehr
    while e < len(d) - 1 and d[e + 1] > schwelle:
        e += 1
    return a, umkehr, e
