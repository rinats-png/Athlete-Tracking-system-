"""R13-L: Neu gerenderte, neutrale Bewegungsdarstellungen aus Kern-Punkten.

Jedes Bild entsteht mit `Image.new` auf einer leeren, einfarbigen Fläche;
kein Pixel stammt aus einer Aufnahme. Dieses Modul öffnet keine Bild- oder
Videodatei (kein `Image.open`, kein OpenCV, kein FFmpeg).

Darstellungen:
- skelett2d: 2D-Skelett (Kontaktbogen mit Bildnummer und Zeit)
- skelett3d: 3D-Skelett aus Weltpunkten, orthografisch aus wählbarer Richtung
- koerper:   neutrales Körpermodell aus Kapseln je Segment (feste Dicken, ein Grauton)
- stroboskop: überlagerte Haltungen einer Sequenz in einem Bild
- winkel:    Gelenkwinkelverläufe (Diagramm)
- bewegung:  Bewegungsdiagramm (Höhe von Hüft-, Schulter-, Handgelenkmitte über die Zeit, Bahnen)

PNG-Ausgaben tragen keine Text-, EXIF- oder Zeitstempelblöcke.
"""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import skelett
from skelett import K

HINTERGRUND = (236, 236, 236)
LINIE = (70, 70, 70)
LINKS = (60, 90, 140)  # gedämpftes Blau
RECHTS = (150, 95, 50)  # gedämpftes Braun
SCHRIFT = (30, 30, 30)

# Kapselradien als Anteil der Referenz-Körperhöhe (fest für alle Personen).
RADIUS = {
    "oberschenkel": 0.055, "unterschenkel": 0.042, "fuss": 0.022, "oberarm": 0.035,
    "unterarm": 0.03, "rumpf": 0.09, "becken": 0.06, "kopf": 0.065,
}


def _seite(a: str, b: str) -> str | None:
    if a.endswith("_l") and b.endswith("_l"):
        return "l"
    if a.endswith("_r") and b.endswith("_r"):
        return "r"
    return None


def _farbe(a: str, b: str, seitenfarben: bool) -> tuple[int, int, int]:
    s = _seite(a, b)
    if not seitenfarben or s is None:
        return LINIE
    return LINKS if s == "l" else RECHTS


def speichere_png(img: Image.Image, pfad: Path) -> None:
    """PNG ohne Zusatzblöcke speichern (kein Text, keine Software-Angabe, keine Zeit)."""
    img.save(pfad, format="PNG", optimize=True)


class Abbildung:
    """Gemeinsame Abbildung von Punktkoordinaten auf eine Kachel (über die ganze Sequenz fest)."""

    def __init__(self, pts: np.ndarray, breite: int, hoehe: int, rand: float = 0.08, y_oben: bool = False):
        flach = pts.reshape(-1, pts.shape[-1])
        flach = flach[~np.isnan(flach).any(axis=1)]
        if len(flach) == 0:
            flach = np.zeros((1, 2))
        lo = flach.min(axis=0)
        hi = flach.max(axis=0)
        span = np.maximum(hi - lo, 1e-6)
        self.s = min(breite * (1 - 2 * rand) / span[0], hoehe * (1 - 2 * rand) / span[1])
        self.mitte = (lo + hi) / 2
        self.b, self.h, self.y_oben = breite, hoehe, y_oben

    def __call__(self, p: np.ndarray) -> tuple[float, float]:
        x = (p[0] - self.mitte[0]) * self.s + self.b / 2
        y = (p[1] - self.mitte[1]) * self.s
        y = self.h / 2 - y if self.y_oben else self.h / 2 + y
        return (float(x), float(y))


def projiziere3d(p3: np.ndarray, azimut: float = 90.0, elevation: float = 15.0) -> tuple[np.ndarray, np.ndarray]:
    """Orthografische Ansicht (y nach oben). azimut 0 = von vorn (+z), 90 = von links (+x). → (…, 2) Bild (y oben), Tiefe."""
    a = math.radians(azimut)
    e = math.radians(elevation)
    # Blickrichtung zur Person hin; Kamera auf der Seite (sin a, 0, cos a)
    rechts = np.array([math.cos(a), 0.0, -math.sin(a)])
    vor = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
    hoch = np.cross(vor, rechts)
    xy = np.stack([p3 @ rechts, p3 @ hoch], axis=-1)
    tiefe = -(p3 @ vor)  # größer = weiter weg
    return xy, tiefe


def zeichne_skelett(d: ImageDraw.ImageDraw, kern: np.ndarray, ab: Abbildung, breite: int, seitenfarben: bool, vis: np.ndarray | None = None, alpha_farbe=None) -> None:
    for a, b in skelett.LINIEN:
        pa, pb = kern[K[a]], kern[K[b]]
        if np.isnan(pa).any() or np.isnan(pb).any():
            continue
        farbe = alpha_farbe or _farbe(a, b, seitenfarben)
        d.line([ab(pa), ab(pb)], fill=farbe, width=breite)
    sm = np.nanmean(kern[[K["schulter_l"], K["schulter_r"]]], axis=0)
    if not np.isnan(kern[K["kopf"]]).any() and not np.isnan(sm).any():
        d.line([ab(sm), ab(kern[K["kopf"]])], fill=alpha_farbe or LINIE, width=breite)
        x, y = ab(kern[K["kopf"]])
        r = breite * 2.2
        d.ellipse([x - r, y - r, x + r, y + r], outline=alpha_farbe or LINIE, width=max(1, breite - 1))
    for i in range(1, len(skelett.KNOTEN) - 1):
        if np.isnan(kern[i]).any():
            continue
        x, y = ab(kern[i])
        r = breite * 0.9
        d.ellipse([x - r, y - r, x + r, y + r], fill=alpha_farbe or LINIE)


def _segmente_koerper() -> list[tuple[str, str, str]]:
    seg = []
    for s in ("l", "r"):
        seg += [(f"huefte_{s}", f"knie_{s}", "oberschenkel"), (f"knie_{s}", f"knoechel_{s}", "unterschenkel"),
                (f"ferse_{s}", f"zehe_{s}", "fuss"), (f"schulter_{s}", f"ellbogen_{s}", "oberarm"),
                (f"ellbogen_{s}", f"handgelenk_{s}", "unterarm")]
    return seg


def zeichne_koerper(img: Image.Image, kern2: np.ndarray, tiefe: np.ndarray | None, ab: Abbildung, hoehe_px: float) -> None:
    """Neutrales Kapselmodell: ein Grauton, nahe Segmente heller, Radien fest (Referenzkörper)."""
    d = ImageDraw.Draw(img)
    teile = []
    for a, b, art in _segmente_koerper():
        pa, pb = kern2[K[a]], kern2[K[b]]
        if np.isnan(pa).any() or np.isnan(pb).any():
            continue
        z = 0.0 if tiefe is None else float(np.nanmean([tiefe[K[a]], tiefe[K[b]]]))
        teile.append((z, "kapsel", pa, pb, RADIUS[art]))
    # Rumpf: Kapsel Hüftmitte → Schultermitte, Becken quer
    hm = kern2[K["hueftmitte"]]
    sm = np.nanmean(kern2[[K["schulter_l"], K["schulter_r"]]], axis=0)
    zr = 0.0 if tiefe is None else float(np.nanmean(tiefe[[K["hueftmitte"], K["schulter_l"], K["schulter_r"]]]))
    if not (np.isnan(hm).any() or np.isnan(sm).any()):
        teile.append((zr, "kapsel", hm, sm, RADIUS["rumpf"]))
    if not (np.isnan(kern2[K["huefte_l"]]).any() or np.isnan(kern2[K["huefte_r"]]).any()):
        teile.append((zr + 1e-3, "kapsel", kern2[K["huefte_l"]], kern2[K["huefte_r"]], RADIUS["becken"]))
    if not np.isnan(kern2[K["kopf"]]).any():
        zk = 0.0 if tiefe is None else float(tiefe[K["kopf"]])
        teile.append((zk, "kugel", kern2[K["kopf"]], None, RADIUS["kopf"]))
    if not teile:
        return
    zs = np.array([t[0] for t in teile])
    zmin, zmax = float(np.nanmin(zs)), float(np.nanmax(zs))
    for z, art, pa, pb, r in sorted(teile, key=lambda t: -t[0]):  # fern zuerst
        w = 0.5 if zmax - zmin < 1e-9 else (z - zmin) / (zmax - zmin)
        g = int(175 - 70 * w)  # nah hell, fern dunkler
        farbe = (g, g, g)
        rp = r * hoehe_px
        xa, ya = ab(pa)
        if art == "kugel":
            d.ellipse([xa - rp, ya - rp, xa + rp, ya + rp], fill=farbe, outline=(90, 90, 90))
            continue
        xb, yb = ab(pb)
        d.line([(xa, ya), (xb, yb)], fill=farbe, width=max(1, int(2 * rp)))
        for x, y in ((xa, ya), (xb, yb)):
            d.ellipse([x - rp, y - rp, x + rp, y + rp], fill=farbe)


def auswahl(n: int, k: int) -> np.ndarray:
    if n <= k:
        return np.arange(n)
    return np.unique(np.round(np.linspace(0, n - 1, k)).astype(int))


def _schrift(groesse: int = 11):
    try:
        return ImageFont.load_default(size=groesse)
    except TypeError:  # ältere Pillow
        return ImageFont.load_default()


def kontaktbogen(pts: np.ndarray, t: np.ndarray, bildindex: np.ndarray, modus: str, pfad: Path, kacheln: int = 16,
                 kachel: int = 220, spalten: int = 4, y_oben: bool = False, tiefe: np.ndarray | None = None,
                 seitenfarben: bool = True, beschriftung: bool = True, hoehe_ref: float | None = None) -> dict:
    """Zeitlich sortierter Kontaktbogen: Kacheln in Zeitfolge, je Kachel Bildnummer und Zeit."""
    sel = auswahl(len(t), kacheln)
    zeilen = math.ceil(len(sel) / spalten)
    kopf = 18 if beschriftung else 0
    img = Image.new("RGB", (spalten * kachel, zeilen * (kachel + kopf)), HINTERGRUND)
    ab = Abbildung(pts[:, 1:], kachel, kachel, y_oben=y_oben)  # ohne virtuelle Hüftmitte für die Ausdehnung
    hpx = (hoehe_ref or 1.0) * ab.s
    schrift = _schrift()
    d = ImageDraw.Draw(img)
    for n, i in enumerate(sel):
        ox = (n % spalten) * kachel
        oy = (n // spalten) * (kachel + kopf)
        kach = Image.new("RGB", (kachel, kachel), HINTERGRUND)
        if modus == "koerper":
            zeichne_koerper(kach, pts[i], None if tiefe is None else tiefe[i], ab, hpx)
        else:
            zeichne_skelett(ImageDraw.Draw(kach), pts[i], ab, 3, seitenfarben)
        img.paste(kach, (ox, oy + kopf))
        if beschriftung:
            d.text((ox + 4, oy + 3), f"Bild {int(bildindex[i])}  t={t[i]:.2f} s", fill=SCHRIFT, font=schrift)
        d.rectangle([ox, oy, ox + kachel - 1, oy + kachel + kopf - 1], outline=(200, 200, 200))
    speichere_png(img, pfad)
    return {"kacheln": int(len(sel)), "bilder": [int(bildindex[i]) for i in sel], "zeiten": [round(float(t[i]), 3) for i in sel]}


def stroboskop(pts: np.ndarray, pfad: Path, schritte: int = 24, groesse: int = 480, y_oben: bool = False) -> None:
    sel = auswahl(len(pts), schritte)
    img = Image.new("RGB", (groesse, groesse), HINTERGRUND)
    ab = Abbildung(pts[:, 1:], groesse, groesse, y_oben=y_oben)
    d = ImageDraw.Draw(img)
    for n, i in enumerate(sel):
        g = int(200 - 150 * (n + 1) / len(sel))  # später = dunkler
        zeichne_skelett(d, pts[i], ab, 2, False, alpha_farbe=(g, g, g))
    speichere_png(img, pfad)


def einzelbilder(pts: np.ndarray, ordner: Path, groesse: int = 256, y_oben: bool = False, seitenfarben: bool = True) -> int:
    ordner.mkdir(parents=True, exist_ok=True)
    ab = Abbildung(pts[:, 1:], groesse, groesse, y_oben=y_oben)
    for i in range(len(pts)):
        img = Image.new("RGB", (groesse, groesse), HINTERGRUND)
        zeichne_skelett(ImageDraw.Draw(img), pts[i], ab, 3, seitenfarben)
        speichere_png(img, ordner / f"{i:05d}.png")
    return len(pts)


def _plt():
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    return plt


def winkelverlauf(t: np.ndarray, winkel: dict[str, np.ndarray], pfad: Path, titel: str) -> None:
    plt = _plt()
    fig, achsen = plt.subplots(3, 1, figsize=(8, 7), sharex=True)
    gruppen = [("Knie / Hüfte", ["knie_l", "knie_r", "huefte_l", "huefte_r"]), ("Ellbogen / Schulter", ["ellbogen_l", "ellbogen_r", "schulter_l", "schulter_r"]), ("Rumpfneigung", ["rumpf"])]
    for ax, (name, keys) in zip(achsen, gruppen):
        for k in keys:
            ax.plot(t, winkel[k], label=k, linewidth=1.2, linestyle="-" if k.endswith("_l") or k == "rumpf" else "--")
        ax.set_ylabel(f"{name} (°)")
        ax.legend(fontsize=7, ncol=4, loc="upper right")
        ax.grid(alpha=0.3)
    achsen[-1].set_xlabel("Zeit (s)")
    fig.suptitle(titel, fontsize=10)
    fig.tight_layout()
    fig.savefig(pfad, dpi=90, metadata={"Software": None})
    plt.close(fig)


def bewegungsdiagramm(t: np.ndarray, kern: np.ndarray, pfad: Path, titel: str, y_oben: bool) -> None:
    plt = _plt()
    vz = 1.0 if y_oben else -1.0
    hm = kern[:, K["hueftmitte"]]
    sm = skelett.seitenmitte(kern, "schulter_l", "schulter_r")
    hg = skelett.seitenmitte(kern, "handgelenk_l", "handgelenk_r")
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(10, 4))
    for name, p in (("Hüftmitte", hm), ("Schultermitte", sm), ("Handgelenkmitte", hg)):
        a1.plot(t, vz * p[:, 1], label=name, linewidth=1.2)
        a2.plot(p[:, 0], vz * p[:, 1], label=name, linewidth=1.0)
    a1.set_xlabel("Zeit (s)")
    a1.set_ylabel("Höhe (Einheiten der Darstellung)")
    a1.grid(alpha=0.3)
    a1.legend(fontsize=7)
    a2.set_xlabel("waagerecht")
    a2.set_ylabel("Höhe")
    a2.set_aspect("equal", adjustable="datalim")
    a2.grid(alpha=0.3)
    a2.set_title("Bahnen", fontsize=9)
    fig.suptitle(titel, fontsize=10)
    fig.tight_layout()
    fig.savefig(pfad, dpi=90, metadata={"Software": None})
    plt.close(fig)
