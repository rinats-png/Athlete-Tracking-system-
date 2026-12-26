"""Video einlesen und schreiben – mit echten Bildzeitpunkten.

* `vorbereiten`: wandelt jede Eingabe mit ffmpeg nach H.264 um. ffmpeg dreht
  dabei nach dem Drehvermerk der Datei richtig herum (iPhone: HEVC/Dolby
  Vision, Drehung nur als Vermerk; OpenCV liest den Vermerk nicht). Die
  Zeitstempel bleiben erhalten (`-fps_mode passthrough`), auch bei variabler
  Bildrate.
* `bilder`: liefert (Index, Zeit in s aus den PTS, Bild BGR). Die Bildrate
  wird nie geraten oder auf 30 gesetzt.
* `Schreiber`: schreibt mit denselben Zeitstempeln wie die Quelle (H.264).
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import av
import numpy as np


def ffmpeg_pfad() -> str:
    import shutil
    pfad = shutil.which("ffmpeg")
    if pfad:
        return pfad
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def vorbereiten(eingabe: str | Path, ziel: str | Path, max_hoehe: int | None = None) -> Path:
    """Nach H.264 (yuv420p) umwandeln, aufrecht gedreht, Zeitstempel unverändert."""
    eingabe, ziel = Path(eingabe), Path(ziel)
    ziel.parent.mkdir(parents=True, exist_ok=True)
    vf = ["format=yuv420p"]
    if max_hoehe:
        vf.insert(0, f"scale=-2:'min({max_hoehe},ih)'")
    befehl = [ffmpeg_pfad(), "-y", "-loglevel", "error", "-i", str(eingabe),
              "-map", "0:v:0", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14",
              "-fps_mode", "passthrough", "-enc_time_base", "demux", "-video_track_timescale", "90000",
              "-vf", ",".join(vf), str(ziel)]
    subprocess.run(befehl, check=True)
    return ziel


def info(pfad: str | Path) -> dict:
    with av.open(str(pfad)) as c:
        s = c.streams.video[0]
        zeiten = []
        for paket in c.demux(s):
            if paket.pts is not None:
                zeiten.append(float(paket.pts * paket.time_base))
        zeiten = np.sort(np.array(zeiten))
        mittel = float(s.average_rate) if s.average_rate else float("nan")
        abst = np.diff(zeiten) if len(zeiten) > 1 else np.array([np.nan])
        return {
            "breite": s.codec_context.width,
            "hoehe": s.codec_context.height,
            "bilder": int(len(zeiten)),
            "dauer_s": float(zeiten[-1] - zeiten[0] + np.median(abst)) if len(zeiten) > 1 else 0.0,
            "bildrate_mittel": mittel,
            "bildrate_aus_pts": float(1.0 / np.median(abst)) if len(zeiten) > 1 else float("nan"),
            "bildabstand_streuung_ms": float(np.std(abst) * 1000) if len(zeiten) > 1 else 0.0,
            "codec": s.codec_context.name,
        }


def bilder(pfad: str | Path, schritt: int = 1):
    """Erzeuger: (Index, Zeit s, Bild BGR uint8) in Anzeigereihenfolge."""
    with av.open(str(pfad)) as c:
        s = c.streams.video[0]
        s.thread_type = "AUTO"
        t0 = None
        for i, f in enumerate(c.decode(s)):
            if i % schritt:
                continue
            t = float(f.pts * f.time_base) if f.pts is not None else float(f.time)
            if t0 is None:
                t0 = t
            yield i, t - t0, f.to_ndarray(format="bgr24")


class Schreiber:
    """H.264-Ausgabe mit vorgegebenen Zeitstempeln (Sekunden)."""

    def __init__(self, pfad: str | Path, breite: int, hoehe: int, bildrate: float):
        self.c = av.open(str(pfad), "w")
        from fractions import Fraction
        rate = Fraction(bildrate).limit_denominator(1001)
        self.s = self.c.add_stream("libx264", rate=rate)
        self.s.width = breite - breite % 2
        self.s.height = hoehe - hoehe % 2
        self.s.pix_fmt = "yuv420p"
        self.s.options = {"crf": "18", "preset": "veryfast"}
        self.s.codec_context.time_base = Fraction(1, 90000)
        self.letzt = -1

    def schreibe(self, bild_bgr: np.ndarray, t: float):
        b = bild_bgr[: self.s.height, : self.s.width]
        f = av.VideoFrame.from_ndarray(np.ascontiguousarray(b), format="bgr24")
        pts = int(round(t * 90000))
        if pts <= self.letzt:
            pts = self.letzt + 1
        self.letzt = pts
        f.pts = pts
        from fractions import Fraction
        f.time_base = Fraction(1, 90000)
        for p in self.s.encode(f):
            self.c.mux(p)

    def schliessen(self):
        for p in self.s.encode():
            self.c.mux(p)
        self.c.close()


def speichere_json(pfad: str | Path, daten: dict):
    Path(pfad).write_text(json.dumps(daten, ensure_ascii=False, indent=2), encoding="utf-8")
