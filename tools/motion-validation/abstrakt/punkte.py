"""R13-L: Körperpunkte laden und von allem Identifizierenden lösen.

Eingabe sind ausschließlich JSON-Punktdateien:
- `kydon.benchmark.video.v1` (MediaPipe-33 aus dem Benchmark, auch alternative
  Posen im MP33-Layout, z. B. RTMPose/Halpe26 aus R13-X1),
- `kydon.punkte.v1` (synthetisch aus `synthExport.ts` oder bereits abstrahiert).

Übernommen werden nur: Bildindex, Zeit (relativ, ab 0), Bildpunkte (x, y,
Sichtbarkeit), Weltpunkte (falls vorhanden), Seitenverhältnis des
Analysebilds. Alles andere – Videohash, Dateiname, Videometadaten, Gerät,
Umgebung, Helligkeitswerte, Erkennungsbox, Zeitstempel der Erstellung,
Auswertungen – wird nicht gelesen und kann daher nicht in die Ausgabe gelangen.

Dieses Modul öffnet keine Bild- oder Videodateien und importiert keine
Bibliothek dafür (in den Prüffällen per Quelltextanalyse belegt).
"""
from __future__ import annotations

import json
import secrets
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

import skelett

ERLAUBTE_FORMATE = ("kydon.benchmark.video.v1", "kydon.punkte.v1")
VIDEO_ENDUNGEN = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v", ".3gp", ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tif", ".tiff", ".webp", ".heic"}


@dataclass
class Sequenz:
    """Abstrahierte Bewegungsfolge. Enthält keine Herkunftsangaben außer der Zufallskennung."""

    kennung: str
    synthetisch: bool
    bildindex: np.ndarray  # (N,)
    t: np.ndarray  # (N,) Sekunden ab erstem Bild
    p2: np.ndarray  # (N, 18, 2) Kern-Bildpunkte, isotrop (x · Seitenverhältnis, y nach unten)
    vis: np.ndarray  # (N, 18) Sichtbarkeit (virtuelle Knoten: Minimum der Quellen)
    p3: np.ndarray | None = None  # (N, 18, 3) Kern-Weltpunkte, y nach oben, Hüftmitte = 0
    hinweise: list[str] = field(default_factory=list)


def neue_kennung() -> str:
    return "a" + secrets.token_hex(5)


def _pruefe_pfad(pfad: Path) -> None:
    if pfad.suffix.lower() in VIDEO_ENDUNGEN:
        raise ValueError(f"Abgelehnt: {pfad.suffix}-Dateien sind keine Punktdaten; der Renderer liest nie Bilder oder Videos.")


def lade(pfad: str | Path, grenze: float = 0.5) -> Sequenz:
    """Punktdatei laden. grenze: Sichtbarkeit, ab der ein Punkt als erkannt gilt (MediaPipe-Konvention 0,5)."""
    pfad = Path(pfad)
    _pruefe_pfad(pfad)
    roh = json.loads(pfad.read_text(encoding="utf-8"))
    fmt = roh.get("format")
    if fmt not in ERLAUBTE_FORMATE:
        raise ValueError(f"Unbekanntes Format {fmt!r}")
    if fmt == "kydon.punkte.v1":
        return _aus_punkte(roh, grenze)
    return _aus_benchmark(roh, grenze)


def _kern(p33: np.ndarray, v33: np.ndarray, grenze: float) -> tuple[np.ndarray, np.ndarray]:
    kern = skelett.kern_aus_mp33(p33, v33, grenze)
    vis = np.full(kern.shape[:2], np.nan)
    for name, idx in skelett.MP33.items():
        vis[:, skelett.K[name]] = v33[:, idx]
    vis[:, skelett.K["hueftmitte"]] = np.minimum(v33[:, 23], v33[:, 24])
    vis[:, skelett.K["kopf"]] = np.minimum(v33[:, 7], v33[:, 8])
    return kern, vis


def _aus_benchmark(roh: dict, grenze: float) -> Sequenz:
    erg = roh.get("ergebnis") or {}
    bilder = erg.get("bilder") or []
    if not bilder:
        raise ValueError("Keine Bilder in der Punktdatei")
    idx, ts, p2s, v2s, p3s = [], [], [], [], []
    hat3 = False
    for i, b in enumerate(bilder):
        raw = b.get("raw")
        if not raw or b.get("ausgelassen"):
            continue
        a = np.asarray(raw, dtype=float)  # (33, ≥4): x, y, z, Sichtbarkeit[, Präsenz]
        if a.shape[0] != 33:
            continue
        asp = float(b.get("aspect") or 1.0)
        xy = np.stack([a[:, 0] * asp, a[:, 1]], axis=1)
        vis = a[:, 3]
        # Punkte mit (0, 0) und Sichtbarkeit 0 sind im MP33-Layout fehlende Punkte (alternative Posen).
        xy[(vis <= 0)] = np.nan
        welt = b.get("welt")
        if welt:
            w = np.asarray(welt, dtype=float)[:, :3].copy()
            w[:, 1] *= -1.0  # MediaPipe-Welt: y nach unten → y nach oben
            hat3 = True
        else:
            w = np.full((33, 3), np.nan)
        idx.append(i)
        ts.append(float(b.get("ms", 0.0)) / 1000.0)
        p2s.append(xy)
        v2s.append(vis)
        p3s.append(w)
    return _baue(np.array(idx), np.array(ts), np.array(p2s), np.array(v2s), np.array(p3s) if hat3 else None, False, grenze)


def _aus_punkte(roh: dict, grenze: float) -> Sequenz:
    if roh.get("schema", "mp33") != "mp33":
        raise ValueError("Nur das Schema mp33 wird unterstützt")
    asp = float(roh.get("seitenverhaeltnis", 1.0))
    idx, ts, p2s, v2s, p3s = [], [], [], [], []
    hat3 = False
    for b in roh["bilder"]:
        if b.get("p2") is None:
            continue
        a = np.asarray(b["p2"], dtype=float)
        xy = np.stack([a[:, 0] * asp, a[:, 1]], axis=1)
        p3 = b.get("p3")
        if p3 is not None:
            hat3 = True
            w = np.asarray(p3, dtype=float)
            if roh.get("achse3d", "y_oben") != "y_oben":
                w[:, 1] *= -1.0
        else:
            w = np.full((33, 3), np.nan)
        idx.append(int(b.get("i", len(idx))))
        ts.append(float(b["t"]))
        p2s.append(xy)
        v2s.append(a[:, 2])
        p3s.append(w)
    return _baue(np.array(idx), np.array(ts), np.array(p2s), np.array(v2s), np.array(p3s) if hat3 else None, roh.get("herkunft") == "synthetisch", grenze)


def _baue(idx, ts, p2, v2, p3, synth: bool, grenze: float) -> Sequenz:
    if len(ts) == 0:
        raise ValueError("Keine Bilder mit Person")
    kern2, vis = _kern(p2, v2, grenze)
    kern3 = None
    if p3 is not None:
        kern3, _ = _kern(p3, v2, -1.0)  # Weltpunkte: keine Sichtbarkeitsschwelle, die Sichtbarkeit bleibt im Feld vis
        kern3 = kern3 - kern3[:, [skelett.K["hueftmitte"]]]
    return Sequenz(kennung=neue_kennung(), synthetisch=synth, bildindex=idx, t=ts - ts[0], p2=kern2, vis=vis, p3=kern3)


def als_json(seq: Sequenz, p2: np.ndarray | None = None, p3: np.ndarray | None = None) -> dict:
    """Abstrahierte Punkte als `kydon.abstrakt.v1` (nur Kern-Skelett, gerundet)."""
    p2 = seq.p2 if p2 is None else p2
    p3 = seq.p3 if p3 is None else p3
    r = lambda a: None if a is None else np.where(np.isnan(a), None, np.round(a, 4)).tolist()  # noqa: E731
    return {
        "format": "kydon.abstrakt.v1",
        "kennung": seq.kennung,
        "herkunft": "synthetisch" if seq.synthetisch else "abgeleitet",
        "knoten": skelett.KNOTEN,
        "bildindex": seq.bildindex.tolist(),
        "t": np.round(seq.t, 4).tolist(),
        "p2": r(p2),
        "p3": r(p3),
    }
