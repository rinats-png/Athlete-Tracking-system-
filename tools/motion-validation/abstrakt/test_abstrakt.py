"""R13-L: Prüffälle für den abstrahierten Renderer – nur mit synthetischen Punkten.

  KYDON_SYNTH=/home/user/kydon-daten/_abstrakt/_synth python -m unittest test_abstrakt -v

(`pruefen.sh` erzeugt die synthetischen Punkte und startet diese Prüfungen.)

Toleranzen, technisch begründet:
- Gelenkwinkel mit zwei Baumsegmenten als Schenkeln: Die Normalisierung ändert
  nur Längen, nie Richtungen; der Winkel ist damit mathematisch gleich. Es
  bleibt Gleitkommarundung (float64, arccos nahe 0°/180° verstärkt sie) →
  Toleranz 1e-6°.
- Rumpfneigung über Mittelpunkte (Hüftmitte → Schultermitte): verschiebt sich,
  wenn die Seiten verschieden skaliert werden. Gemessene Grenze: 3D «fest»
  ≤ 0,5°, 2D «faktor» ≤ 1°. Die seitenbezogene Rumpfneigung ist exakt.
- Phasen: Umkehrpunkte (Bildindex der Kniewinkel-Minima) identisch zum
  Original; gegen die Wahrheit höchstens halbe Haltezeit + 1 Bild.
- Segmentlängen nach «fest»: Referenz ± 1e-9.
"""
from __future__ import annotations

import ast
import json
import os
import struct
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))

import numpy as np  # noqa: E402

import abstrahiere  # noqa: E402
import punkte  # noqa: E402
import skelett  # noqa: E402
from skelett import K  # noqa: E402

SYNTH = Path(os.environ.get("KYDON_SYNTH", "/home/user/kydon-daten/_abstrakt/_synth"))
PRUEF = ["kniebeuge_mittel", "kniebeuge_langbeinig", "kniebeuge_klein_breit_schraeg", "kreuzheben_langer_rumpf", "kreuzheben_gross", "kniebeuge_teilwdh", "kniebeuge_rauschfrei"]


def lade(name: str) -> tuple[punkte.Sequenz, dict]:
    seq = punkte.lade(SYNTH / f"{name}.punkte.json")
    wahr = json.loads((SYNTH / f"{name}.wahrheit.json").read_text())
    return seq, wahr


def minima(w: np.ndarray, schwelle: float, abstand: int) -> list[int]:
    """Lokale Minima unter einer Schwelle, je Abschnitt unter der Schwelle genau eines."""
    out = []
    unter = np.where(w < schwelle)[0]
    if len(unter) == 0:
        return out
    gruppen = np.split(unter, np.where(np.diff(unter) > abstand)[0] + 1)
    for g in gruppen:
        out.append(int(g[np.nanargmin(w[g])]))
    return out


def zaehle(w: np.ndarray, tief: float = 110.0, hoch: float = 150.0) -> int:
    """Einfacher Hysterese-Zähler auf dem Kniewinkel (nur Prüfhilfe, nicht der App-Zähler)."""
    n, unten = 0, False
    for x in w:
        if np.isnan(x):
            continue
        if not unten and x < tief:
            unten = True
        elif unten and x > hoch:
            unten = False
            n += 1
    return n


@unittest.skipUnless(SYNTH.exists(), "synthetische Punkte fehlen (pruefen.sh ausführen)")
class Normalisierung(unittest.TestCase):
    def test_winkel_exakt_erhalten(self):
        for name in PRUEF:
            seq, _ = lade(name)
            for p, modus, y_oben in ((seq.p3, "fest", True), (seq.p2, "faktor", False), (seq.p2, "fest", False)):
                a = skelett.alle_winkel(p, y_oben)
                b = skelett.alle_winkel(skelett.normalisiere(p, modus), y_oben)
                for k in [*skelett.WINKEL, "rumpf_seite"]:
                    # Fehlende Punkte bleiben fehlend (abgewandte Seite in 2D), nichts wird erfunden.
                    np.testing.assert_array_equal(np.isnan(a[k]), np.isnan(b[k]), f"{name} {modus} {k}")
                    if np.isnan(a[k]).all():
                        continue
                    d = np.nanmax(np.abs(a[k] - b[k]))
                    self.assertLess(d, 1e-6, f"{name} {modus} {k}: {d}")

    def test_rumpfneigung_mitte_toleranz(self):
        for name in PRUEF:
            seq, _ = lade(name)
            for p, modus, y_oben, grenze in ((seq.p3, "fest", True, 0.5), (seq.p2, "faktor", False, 1.0)):
                a = skelett.rumpfneigung(p, y_oben)
                b = skelett.rumpfneigung(skelett.normalisiere(p, modus), y_oben)
                self.assertLess(np.nanmax(np.abs(a - b)), grenze, f"{name} {modus}")

    def test_3d_winkel_gleich_wahrheit(self):
        # Rauschfreie Weltpunkte: unsere Winkel = echte Generatorwinkel (prüft Zuordnung und Achsen).
        seq, wahr = lade("kniebeuge_rauschfrei")
        w = skelett.alle_winkel(skelett.normalisiere(seq.p3, "fest"), True)
        echt = wahr["winkel"]
        for i in range(0, len(seq.t), 25):
            j = int(seq.bildindex[i])
            self.assertAlmostEqual(w["knie_l"][i], echt[j]["knie"][0], places=2)
            self.assertAlmostEqual(w["huefte_r"][i], echt[j]["huefte"][1], places=2)
            self.assertAlmostEqual(w["rumpf"][i], echt[j]["rumpf"], places=2)

    def test_segmentlaengen_fest(self):
        seq, _ = lade("kniebeuge_langbeinig")
        n = skelett.normalisiere(seq.p3, "fest", hoehe=1.0)
        for seg, l in skelett.segmentlaengen(n).items():
            self.assertLess(np.nanmax(np.abs(l - skelett.REFERENZ[seg])), 1e-9, str(seg))

    def test_proportionen_entfernt(self):
        # Zwei verschiedene Körperbauten: vor der Normalisierung verschiedene Verhältnisse, danach gleiche.
        a, _ = lade("kniebeuge_mittel")
        b, _ = lade("kniebeuge_langbeinig")

        def verh(p):
            l = skelett.segmentlaengen(p)
            return np.nanmedian(l[("huefte_l", "knie_l")]) / np.nanmedian(l[("huefte_l", "schulter_l")])

        self.assertGreater(abs(verh(a.p3) - verh(b.p3)), 0.05)
        self.assertLess(abs(verh(skelett.normalisiere(a.p3)) - verh(skelett.normalisiere(b.p3))), 1e-9)

    def test_phasen_erhalten(self):
        for name in ["kniebeuge_mittel", "kniebeuge_langbeinig", "kniebeuge_klein_breit_schraeg"]:
            seq, wahr = lade(name)
            a = skelett.alle_winkel(seq.p3, True)["knie_l"]
            b = skelett.alle_winkel(skelett.normalisiere(seq.p3, "fest"), True)["knie_l"]
            ma, mb = minima(a, 120, 5), minima(b, 120, 5)
            self.assertEqual(ma, mb, name)
            umkehr = [(w["umkehr"] + w["rueckStart"]) / 2 for w in wahr["wiederholungen"]]
            halt = max(w["rueckStart"] - w["umkehr"] for w in wahr["wiederholungen"])
            self.assertEqual(len(mb), len(umkehr), name)
            dt = float(np.median(np.diff(seq.t)))
            for i, u in zip(mb, umkehr):
                self.assertLessEqual(abs(seq.t[i] - u), halt / 2 + dt + 1e-9, name)

    def test_wiederholungen_nach_normalisierung(self):
        for n in (0, 1, 3, 5):
            seq, wahr = lade(f"kniebeuge_{n}")
            self.assertEqual(wahr["wiederholungenVollstaendig"], n)
            for p in (seq.p3, skelett.normalisiere(seq.p3, "fest")):
                self.assertEqual(zaehle(skelett.alle_winkel(p, True)["knie_l"]), n)


def png_bloecke(pfad: Path) -> list[str]:
    b = pfad.read_bytes()
    assert b[:8] == b"\x89PNG\r\n\x1a\n"
    i, out = 8, []
    while i < len(b):
        (n,) = struct.unpack(">I", b[i:i + 4])
        out.append(b[i + 4:i + 8].decode("ascii"))
        i += 12 + n
    return out


class KeineOriginalpixel(unittest.TestCase):
    VERBOTEN_IMPORT = {"cv2", "imageio", "av", "ffmpeg", "moviepy", "decord", "skimage", "subprocess", "urllib", "requests", "http", "socket"}
    VERBOTEN_AUFRUF = {"open", "imread", "VideoCapture", "frombuffer", "frombytes"}

    def test_quelltext_liest_keine_bilder(self):
        """Strukturbeweis: kein Modul importiert eine Bild-/Video-/Netzbibliothek; kein Image.open/imread/VideoCapture."""
        for datei in ("punkte.py", "skelett.py", "render.py", "abstrahiere.py"):
            baum = ast.parse((HIER / datei).read_text())
            for knoten in ast.walk(baum):
                if isinstance(knoten, ast.Import):
                    for a in knoten.names:
                        self.assertNotIn(a.name.split(".")[0], self.VERBOTEN_IMPORT, datei)
                if isinstance(knoten, ast.ImportFrom) and knoten.module:
                    self.assertNotIn(knoten.module.split(".")[0], self.VERBOTEN_IMPORT, datei)
                    if knoten.module.startswith("PIL"):
                        self.assertTrue({a.name for a in knoten.names} <= {"Image", "ImageDraw", "ImageFont"}, datei)
                if isinstance(knoten, ast.Attribute) and knoten.attr in self.VERBOTEN_AUFRUF:
                    # erlaubt nur `open(…)` der eingebauten Funktion für Textdateien (kein Attribut) – Attribute wie Image.open sind verboten
                    self.fail(f"{datei}: verbotener Aufruf .{knoten.attr}")

    def test_videos_und_bilder_abgelehnt(self):
        for endung in (".mp4", ".mov", ".png", ".jpg", ".webm"):
            with self.assertRaises(ValueError):
                punkte.lade(f"/nicht/vorhanden/x{endung}")

    def test_fremdfelder_gelangen_nicht_in_die_ausgabe(self):
        kanari = "KANARI_7f3e"
        rng = np.random.default_rng(1)
        bilder = []
        for i in range(30):
            raw = [[0.5 + 0.1 * rng.standard_normal(), 0.5 + 0.1 * rng.standard_normal(), 0.0, 0.9, 0.9] for _ in range(33)]
            bilder.append({"ms": i * 33.3, "raw": raw, "welt": [[r[0] - 0.5, r[1] - 0.5, 0.0, 0.9, 0.9] for r in raw], "aspect": 0.56,
                           "luma": {"mean": 99, "kanari": kanari}, "box": [0, 0, 1, 1], "kp": kanari})
        roh = {"format": "kydon.benchmark.video.v1", "datensatz": kanari, "videohash": kanari * 4, "videoMeta": {"pfad": f"/{kanari}.mp4"},
               "umgebung": {"cpu": kanari}, "erstellt": kanari, "ergebnis": {"bilder": bilder, "meta": {"quelle": kanari}}}
        with tempfile.TemporaryDirectory() as tmp:
            quelle = Path(tmp) / f"{kanari}.json"
            quelle.write_text(json.dumps(roh))
            ziel = Path(tmp) / "aus"
            seq = punkte.lade(quelle)
            seq.synthetisch = True  # Prüfdaten; die Git-Sperre greift für reale Daten (eigener Prüffall)
            abstrahiere.verarbeite(seq, ziel, ["erhalten", "normalisiert"], list(abstrahiere.STANDARD), 8, 90.0)
            for f in ziel.rglob("*"):
                if f.is_file():
                    self.assertNotIn(kanari.encode(), f.read_bytes(), f.name)
                    self.assertNotIn(b"KANARI", f.read_bytes(), f.name)
            self.assertNotIn(kanari, seq.kennung)

    @unittest.skipUnless(SYNTH.exists(), "synthetische Punkte fehlen")
    def test_png_ohne_metadaten_und_neutral(self):
        from PIL import Image

        seq, _ = lade("kniebeuge_3")
        with tempfile.TemporaryDirectory() as tmp:
            abstrahiere.verarbeite(seq, Path(tmp), ["erhalten", "normalisiert"], list(abstrahiere.STANDARD), 16, 90.0)
            pngs = list(Path(tmp).rglob("*.png"))
            self.assertGreaterEqual(len(pngs), 12)
            for p in pngs:
                bl = set(png_bloecke(p))
                self.assertTrue(bl <= {"IHDR", "IDAT", "IEND", "pHYs", "PLTE", "tRNS"}, f"{p.name}: {bl}")
                # Pixelstatistik (die Prüfung liest das eigene Ergebnis): Hintergrund dominiert, wenige Farben.
                with Image.open(p) as im:  # noqa: SIM117 – nur in den Prüffällen
                    a = np.asarray(im.convert("RGB")).reshape(-1, 3)
                farben, anz = np.unique(a, axis=0, return_counts=True)
                self.assertGreater(anz.max() / len(a), 0.45, p.name)
                if p.name.startswith(("kontakt", "strobo")):
                    self.assertLess(len(farben), 400, p.name)


class GitSperre(unittest.TestCase):
    def test_reale_ausgabe_nie_ins_repo(self):
        self.assertTrue(abstrahiere.in_git(HIER))
        roh = {"format": "kydon.punkte.v1", "herkunft": "real", "schema": "mp33", "seitenverhaeltnis": 1.0,
               "bilder": [{"i": i, "t": i / 30, "p2": [[0.5, 0.5 + 0.01 * j, 0.9] for j in range(33)], "p3": None} for i in range(5)]}
        with tempfile.TemporaryDirectory() as tmp:
            quelle = Path(tmp) / "x.json"
            quelle.write_text(json.dumps(roh))
            ziel = HIER / "_darf_nicht_entstehen"
            with self.assertRaises(SystemExit):
                abstrahiere.main(["--ausgabe", str(ziel), str(quelle)])
            self.assertFalse(ziel.exists())

if __name__ == "__main__":
    unittest.main()
