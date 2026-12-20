"""Ganze Kette ohne echtes Video: künstlicher Läufer als Video gerendert,
die Pose kommt aus den bekannten Punkten (das Posenmodell erkennt keine
Strichfigur). Geprüft werden Einlesen mit echten Zeitstempeln (auch
variable Bildrate), Umwandlung, Personenwahl, Messkette, Bericht und Overlay."""

import json

import cv2
import numpy as np
import pytest

from bewegung import __main__ as M
from bewegung import pose as PO
from bewegung import synthetik as S
from bewegung import video as V


@pytest.fixture(scope="module")
def laufvideo(tmp_path_factory):
    ordner = tmp_path_factory.mktemp("e2e")
    p = S.LaeuferParameter(bildrate=60, dauer=5.0, pixel_pro_meter=140, bildgroesse=(640, 360),
                           rauschen_px=1.0, vfr_zittern=0.2, seed=3, kamera_mitziehen=False)
    d = S.kuenstlicher_laeufer(p)
    pfad = ordner / "lauf.mp4"
    w = V.Schreiber(pfad, 640, 360, 60)
    for i, ti in enumerate(d.t):
        bild = np.full((360, 640, 3), 90, np.uint8)
        for a, b in ((19, 13), (13, 15), (15, 24), (24, 20), (19, 18), (19, 14), (14, 16)):
            cv2.line(bild, tuple(int(v) for v in d.punkte[i, a]), tuple(int(v) for v in d.punkte[i, b]),
                     (230, 230, 230), 3)
        w.schreibe(bild, ti - d.t[0])
    w.schliessen()
    return pfad, d


class _KuenstlichePose:
    """Ersetzt das Posenmodell: liefert die bekannten Punkte, plus eine zweite,
    kleinere Person im Hintergrund (WICHTIG 0)."""

    def __init__(self, d):
        self.d, self.i = d, 0

    def __call__(self, bild):
        i = min(self.i, len(self.d.t) - 1)
        self.i += 1
        P = self.d.punkte[i]
        kasten = np.array([P[:, 0].min() - 10, P[:, 1].min() - 10, P[:, 0].max() + 10, P[:, 1].max() + 10])
        fremd = P * 0.5 + np.array([400.0, 40.0])
        kasten2 = np.array([fremd[:, 0].min(), fremd[:, 1].min(), fremd[:, 0].max(), fremd[:, 1].max()])
        return [(kasten2, fremd, np.full(26, 0.95)), (kasten, P, self.d.zuversicht[i])]


def test_zeitstempel_bleiben_erhalten(laufvideo, tmp_path):
    pfad, d = laufvideo
    t = np.array([ti for _, ti, _ in V.bilder(pfad)])
    assert len(t) == len(d.t)
    assert np.max(np.abs(t - (d.t - d.t[0]))) < 2e-4
    h264 = V.vorbereiten(pfad, tmp_path / "x.mp4")
    t2 = np.array([ti for _, ti, _ in V.bilder(h264)])
    assert np.max(np.abs(t2 - t)) < 2e-4


def test_lauf_ganz(laufvideo, tmp_path, monkeypatch):
    pfad, d = laufvideo
    monkeypatch.setattr(PO, "PoseSchaetzer", lambda *a, **k: _KuenstlichePose(d))
    code = M.main(["lauf", str(pfad), "--ausgabe", str(tmp_path), "--pruefdurchlaeufe", "2"])
    assert code == 0
    bericht = json.loads((tmp_path / "bericht.json").read_text(encoding="utf-8"))
    assert bericht["personen"]["hoechstzahl"] == 2
    spm = bericht["einordnung"]["schrittfrequenz"]["wert"]
    assert abs(spm - 170.0) < 2.0
    assert (tmp_path / "bericht.md").exists() and (tmp_path / "bericht.html").exists()
    assert (tmp_path / "aufsatz_standbild.png").exists()
    t_aus = np.array([ti for _, ti, _ in V.bilder(tmp_path / "analyse.mp4")])
    t_ein = np.array([ti for _, ti, _ in V.bilder(pfad)])
    assert len(t_aus) == len(t_ein)
    assert np.max(np.abs(t_aus - t_ein)) < 2e-4
