"""R13-L: Skelettmodell, Gelenkwinkel und Normalisierung auf ein neutrales Referenzskelett.

Arbeitet nur auf Zahlen (Punktarrays), nie auf Bildern.

Kern-Skelett (16 Knoten) aus den MediaPipe-33-Punkten. Gesicht, Augen, Mund,
Finger und Daumen fallen weg; der Kopf wird ein einziger Punkt (Mitte der
Ohren, sonst Nase).

Normalisierung: Baum ab der Hüftmitte. Jedes Baumsegment behält seine
Richtung und bekommt die Länge des Referenzskeletts. Alle Gelenkwinkel, deren
beide Schenkel Baumsegmente sind (Knie, Hüfte, Sprunggelenk, Schulter,
Ellbogen je Seite), bleiben dadurch bis auf Rundung exakt erhalten.
Die seitenbezogene Rumpfneigung ist ebenfalls exakt. Abgeleitete Größen über
Mittelpunkte (Rumpfneigung Hüftmitte → Schultermitte, Kopf) und Abstände
zwischen Nicht-Baum-Punkten (Schulterbreite) ändern sich, weil sie aus den
Richtungen folgen; die Abweichung wird gemessen, nicht angenommen.
"""
from __future__ import annotations

import warnings

import numpy as np

warnings.filterwarnings("ignore", message="All-NaN slice encountered")
warnings.filterwarnings("ignore", message="Mean of empty slice")

# Kern-Knoten: Name → Index im Kern-Array.
KNOTEN = [
    "hueftmitte",  # 0, virtuell: Mitte der Hüftpunkte
    "huefte_l", "huefte_r",  # 1, 2
    "knie_l", "knie_r",  # 3, 4
    "knoechel_l", "knoechel_r",  # 5, 6
    "ferse_l", "ferse_r",  # 7, 8
    "zehe_l", "zehe_r",  # 9, 10
    "schulter_l", "schulter_r",  # 11, 12
    "ellbogen_l", "ellbogen_r",  # 13, 14
    "handgelenk_l", "handgelenk_r",  # 15, 16
    "kopf",  # 17, virtuell: Mitte der Ohren (sonst Nase)
]
K = {n: i for i, n in enumerate(KNOTEN)}

# MediaPipe-33-Index je Kern-Knoten (virtuelle Knoten gesondert).
MP33 = {
    "huefte_l": 23, "huefte_r": 24, "knie_l": 25, "knie_r": 26,
    "knoechel_l": 27, "knoechel_r": 28, "ferse_l": 29, "ferse_r": 30,
    "zehe_l": 31, "zehe_r": 32, "schulter_l": 11, "schulter_r": 12,
    "ellbogen_l": 13, "ellbogen_r": 14, "handgelenk_l": 15, "handgelenk_r": 16,
}

# Baum (Eltern → Kind). Der Kopf hängt an der Schultermitte (abgeleiteter Elternpunkt).
BAUM = [
    ("hueftmitte", "huefte_l"), ("hueftmitte", "huefte_r"),
    ("huefte_l", "knie_l"), ("huefte_r", "knie_r"),
    ("knie_l", "knoechel_l"), ("knie_r", "knoechel_r"),
    ("knoechel_l", "ferse_l"), ("knoechel_r", "ferse_r"),
    ("knoechel_l", "zehe_l"), ("knoechel_r", "zehe_r"),
    ("huefte_l", "schulter_l"), ("huefte_r", "schulter_r"),
    ("schulter_l", "ellbogen_l"), ("schulter_r", "ellbogen_r"),
    ("ellbogen_l", "handgelenk_l"), ("ellbogen_r", "handgelenk_r"),
]
KOPF_ELTERN = ("schulter_l", "schulter_r")

# Gezeichnete Linien (Baum + Querverbindungen + Kopf).
LINIEN = BAUM + [("huefte_l", "huefte_r"), ("schulter_l", "schulter_r"), ("ferse_l", "zehe_l"), ("ferse_r", "zehe_r")]

# Referenzlängen als Anteil der Körperhöhe. Quelle: Körperbau «mittel» des
# Bewegungsgenerators (tests/motion/koerper.ts, Proportionen nach Drillis &
# Contini 1966, 1,75 m), gemessen als Median der 3D-Segmentlängen der
# rauschfreien Prüfaufnahme. Keine Bevölkerungsnorm, nur ein festes neutrales Maß.
REFERENZ = {
    ("hueftmitte", "huefte_l"): 0.0573, ("hueftmitte", "huefte_r"): 0.0573,
    ("huefte_l", "knie_l"): 0.245, ("huefte_r", "knie_r"): 0.245,
    ("knie_l", "knoechel_l"): 0.246, ("knie_r", "knoechel_r"): 0.246,
    ("knoechel_l", "ferse_l"): 0.0527, ("knoechel_r", "ferse_r"): 0.0527,
    ("knoechel_l", "zehe_l"): 0.1107, ("knoechel_r", "zehe_r"): 0.1107,
    ("huefte_l", "schulter_l"): 0.2969, ("huefte_r", "schulter_r"): 0.2969,
    ("schulter_l", "ellbogen_l"): 0.186, ("schulter_r", "ellbogen_r"): 0.186,
    ("ellbogen_l", "handgelenk_l"): 0.146, ("ellbogen_r", "handgelenk_r"): 0.146,
}
REFERENZ_KOPF = 0.112  # Schultermitte → Kopfpunkt

# Gelenkwinkel (Name → Punkte a, Scheitel b, c). «exakt»: beide Schenkel sind Baumsegmente.
WINKEL = {
    "knie_l": ("huefte_l", "knie_l", "knoechel_l", True),
    "knie_r": ("huefte_r", "knie_r", "knoechel_r", True),
    "huefte_l": ("schulter_l", "huefte_l", "knie_l", True),
    "huefte_r": ("schulter_r", "huefte_r", "knie_r", True),
    "sprung_l": ("knie_l", "knoechel_l", "zehe_l", True),
    "sprung_r": ("knie_r", "knoechel_r", "zehe_r", True),
    "schulter_l": ("huefte_l", "schulter_l", "ellbogen_l", True),
    "schulter_r": ("huefte_r", "schulter_r", "ellbogen_r", True),
    "ellbogen_l": ("schulter_l", "ellbogen_l", "handgelenk_l", True),
    "ellbogen_r": ("schulter_r", "ellbogen_r", "handgelenk_r", True),
}


def kern_aus_mp33(p: np.ndarray, vis: np.ndarray | None = None, grenze: float = 0.0) -> np.ndarray:
    """MediaPipe-33 (N, 33, D) → Kern (N, 18, D). Punkte mit Sichtbarkeit ≤ grenze werden NaN."""
    n, _, d = p.shape
    roh = np.array(p, dtype=float, copy=True)
    q = roh.copy()
    if vis is not None:
        q[vis <= grenze] = np.nan
    out = np.full((n, len(KNOTEN), d), np.nan)
    for name, idx in MP33.items():
        out[:, K[name]] = q[:, idx]
    # Virtuelle Knoten aus den ungefilterten Lagen (die Erkennung liefert sie auch bei
    # geringer Sichtbarkeit); fehlt eine Seite ganz, zählt die andere.
    out[:, K["hueftmitte"]] = np.nanmean(roh[:, [23, 24]], axis=1)
    ohren = np.nanmean(roh[:, [7, 8]], axis=1)
    out[:, K["kopf"]] = np.where(np.isnan(ohren), roh[:, 0], ohren)
    return out


def seitenmitte(kern: np.ndarray, l: str, r: str) -> np.ndarray:
    """Mitte zweier Seitenpunkte über eine Sequenz (N, …).

    Sind beide Seiten in mindestens 90 % der Bilder erkannt, der Mittelwert;
    sonst durchgehend die häufiger erkannte Seite (kein Springen zwischen
    Mittelwert und Einzelseite, wenn die abgewandte Seite an der
    Sichtbarkeitsgrenze flackert).
    """
    a, b = kern[:, K[l]], kern[:, K[r]]
    ga = ~np.isnan(a).any(axis=-1)
    gb = ~np.isnan(b).any(axis=-1)
    if ga.mean() >= 0.9 and gb.mean() >= 0.9:
        return (a + b) / 2
    return a if ga.sum() >= gb.sum() else b


def winkel3(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> np.ndarray:
    """Winkel am Scheitel b in Grad (beliebige Dimension, letzte Achse = Koordinaten)."""
    u = a - b
    v = c - b
    nu = np.linalg.norm(u, axis=-1)
    nv = np.linalg.norm(v, axis=-1)
    cos = np.sum(u * v, axis=-1) / (nu * nv)
    return np.degrees(np.arccos(np.clip(cos, -1.0, 1.0)))


def rumpfneigung_seite(kern: np.ndarray, y_oben: bool) -> np.ndarray:
    """Rumpfneigung gegen die Waagerechte (90 = senkrecht).

    Mittel der Neigungen der Seitenlinien Hüfte → Schulter (links, rechts; die
    erkannte Seite, wenn eine fehlt). Weil beide Seitenlinien Baumsegmente
    sind, bleibt dieser Wert bei der Normalisierung exakt erhalten. In 3D liegt
    er wegen der seitlichen Schräge (Schultern breiter als Hüften) unter der
    Mittellinien-Neigung; er ist deshalb nur ein Vergleichswert.
    """
    werte = []
    for s in ("l", "r"):
        d = kern[:, K[f"schulter_{s}"]] - kern[:, K[f"huefte_{s}"]]
        hoch = d[:, 1] if y_oben else -d[:, 1]
        waag = np.linalg.norm(np.delete(d, 1, axis=1), axis=1)
        werte.append(np.degrees(np.arctan2(hoch, waag)))
    return np.nanmean(np.stack(werte), axis=0)


def rumpfneigung(kern: np.ndarray, y_oben: bool) -> np.ndarray:
    """Neigung Hüftmitte → Schultermitte gegen die Waagerechte (90 = senkrecht), wie `wahreWinkel.rumpf`.

    Nicht streng normalisierungsfest: die Mittelpunkte verschieben sich, wenn
    linke und rechte Seite verschieden stark skaliert werden. Abweichung in den
    Prüffällen gemessen."""
    sm = seitenmitte(kern, "schulter_l", "schulter_r")
    d = sm - kern[:, K["hueftmitte"]]
    hoch = d[:, 1] if y_oben else -d[:, 1]
    waag = np.linalg.norm(np.delete(d, 1, axis=1), axis=1)
    return np.degrees(np.arctan2(hoch, waag))


def alle_winkel(kern: np.ndarray, y_oben: bool) -> dict[str, np.ndarray]:
    out = {name: winkel3(kern[:, K[a]], kern[:, K[b]], kern[:, K[c]]) for name, (a, b, c, _) in WINKEL.items()}
    out["rumpf"] = rumpfneigung(kern, y_oben)
    out["rumpf_seite"] = rumpfneigung_seite(kern, y_oben)
    return out


def segmentlaengen(kern: np.ndarray) -> dict[tuple[str, str], np.ndarray]:
    return {(a, b): np.linalg.norm(kern[:, K[b]] - kern[:, K[a]], axis=1) for a, b in BAUM}


def eigene_groesse(kern: np.ndarray) -> float:
    """Grobe Körpergröße der Sequenz in ihren eigenen Einheiten: Median von Oberschenkel + Unterschenkel, auf Höhe hochgerechnet."""
    l = segmentlaengen(kern)
    bein = np.nanmedian(np.concatenate([
        l[("huefte_l", "knie_l")] + l[("knie_l", "knoechel_l")],
        l[("huefte_r", "knie_r")] + l[("knie_r", "knoechel_r")],
    ]))
    return float(bein / (REFERENZ[("huefte_l", "knie_l")] + REFERENZ[("knie_l", "knoechel_l")]))


def normalisiere(kern: np.ndarray, modus: str = "fest", hoehe: float = 1.0) -> np.ndarray:
    """Auf das Referenzskelett normieren.

    modus «fest»: jedes Baumsegment in jedem Bild genau Referenzlänge × hoehe.
    modus «faktor»: je Segment ein fester Faktor über die ganze Sequenz
    (Referenzlänge / eigener Median) – erhält Verkürzungen durch Drehung aus
    der Bildebene, sinnvoll für 2D-Bildpunkte.
    Die Hüftmitte bewegt sich wie im Original, umgerechnet in Referenz-Körperhöhen.
    """
    if modus not in ("fest", "faktor"):
        raise ValueError(modus)
    n, _, d = kern.shape
    out = np.full_like(kern, np.nan)
    s = hoehe / max(eigene_groesse(kern), 1e-9)
    wurzel = kern[:, K["hueftmitte"]]
    out[:, K["hueftmitte"]] = (wurzel - np.nanmedian(wurzel, axis=0)) * s
    laengen = segmentlaengen(kern)
    for a, b in BAUM:  # Reihenfolge der Liste ist eine gültige Baumreihenfolge
        v = kern[:, K[b]] - kern[:, K[a]]
        L = REFERENZ[(a, b)] * hoehe
        if modus == "fest":
            nv = np.linalg.norm(v, axis=1, keepdims=True)
            neu = v / np.where(nv > 1e-12, nv, np.nan) * L
        else:
            med = np.nanmedian(laengen[(a, b)])
            # Stark verkürzte Segmente (z. B. Becken in der Seitenansicht) nicht
            # aufblähen: dort gilt der gemeinsame Maßstab der Sequenz.
            f = L / med if med > 0.5 * REFERENZ[(a, b)] / s else s
            neu = v * f
        out[:, K[b]] = out[:, K[a]] + neu
    sm_alt = seitenmitte(kern, *KOPF_ELTERN)
    sm_neu = seitenmitte(out, *KOPF_ELTERN)
    v = kern[:, K["kopf"]] - sm_alt
    nv = np.linalg.norm(v, axis=1, keepdims=True)
    out[:, K["kopf"]] = sm_neu + v / np.where(nv > 1e-12, nv, np.nan) * REFERENZ_KOPF * hoehe
    return out
