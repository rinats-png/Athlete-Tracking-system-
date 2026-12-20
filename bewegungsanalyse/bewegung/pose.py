"""Personendetektion (YOLOX-x) und Pose (RTMPose-x, Halpe26) über rtmlib.

Die Modelle liegen lokal in `modelle/` (nicht im Repo, siehe README).
Je Bild werden ALLE erkannten Personen gespeichert; die Auswahl der
gefilmten Person passiert getrennt (`personenwahl`, WICHTIG 0).
Ergebnisse werden zwischengespeichert, weil die CPU rund eine Sekunde je
Bild braucht.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

WURZEL = Path(__file__).resolve().parent.parent
MODELLE = WURZEL / "modelle"
DETEKTOR = MODELLE / "yolox_x_8xb8-300e_humanart-a39d44ed/20230928/yolox_onnx/yolox_x_8xb8-300e_humanart-a39d44ed/end2end.onnx"
POSE = MODELLE / ("rtmpose-x_simcc-body7_pt-body7-halpe26_700e-384x288-7fb6e239_20230606/20230831/"
                  "rtmpose_onnx/rtmpose-x_simcc-body7_pt-body7-halpe26_700e-384x288-7fb6e239_20230606/end2end.onnx")
MODELLNAME = "RTMPose-x Halpe26 (Body7) + YOLOX-x (HumanArt)"


class PoseSchaetzer:
    def __init__(self, detektor: Path = DETEKTOR, pose: Path = POSE, geraet: str = "cpu"):
        from rtmlib import YOLOX, RTMPose
        if not Path(detektor).exists() or not Path(pose).exists():
            raise FileNotFoundError(
                "Modelle fehlen in modelle/ – siehe README, Abschnitt Modelle.")
        self.det = YOLOX(str(detektor), model_input_size=(640, 640), score_thr=0.5,
                         backend="onnxruntime", device=geraet)
        self.pose = RTMPose(str(pose), model_input_size=(288, 384),
                            backend="onnxruntime", device=geraet)

    def __call__(self, bild: np.ndarray):
        """-> Liste von (Kasten[4], Punkte[26,2], Zuversicht[26])."""
        kaesten = self.det(bild)
        if kaesten is None or len(kaesten) == 0:
            return []
        kaesten = np.asarray(kaesten, float).reshape(-1, 4)
        kp, sc = self.pose(bild, bboxes=kaesten)
        return [(kaesten[i], kp[i], sc[i]) for i in range(len(kaesten))]


def schaetze_video(pfad: str | Path, cache: str | Path | None = None, schaetzer=None,
                   fortschritt=True) -> dict:
    """Pose für jedes Bild. Rückgabe: dict mit t (N,), personen (Liste je Bild)."""
    from . import video
    if cache and Path(cache).exists():
        return lade_cache(cache)
    schaetzer = schaetzer or PoseSchaetzer()
    t, personen = [], []
    gesamt = video.info(pfad)["bilder"]
    for i, ti, bild in video.bilder(pfad):
        t.append(ti)
        personen.append(schaetzer(bild))
        if fortschritt and (i % 25 == 0):
            print(f"  Pose: Bild {i + 1}/{gesamt}", flush=True)
    daten = {"t": np.array(t), "personen": personen}
    if cache:
        speichere_cache(cache, daten)
    return daten


def speichere_cache(pfad, daten):
    n = len(daten["t"])
    maxp = max([len(p) for p in daten["personen"]] + [1])
    K = np.full((n, maxp, 4), np.nan)
    P = np.full((n, maxp, 26, 2), np.nan)
    C = np.zeros((n, maxp, 26))
    for i, ps in enumerate(daten["personen"]):
        for j, (k, p, c) in enumerate(ps):
            K[i, j], P[i, j], C[i, j] = k, p, c
    np.savez_compressed(pfad, t=daten["t"], kaesten=K, punkte=P, zuversicht=C)


def lade_cache(pfad):
    z = np.load(pfad)
    personen = []
    for i in range(len(z["t"])):
        ps = []
        for j in range(z["kaesten"].shape[1]):
            if np.all(np.isfinite(z["kaesten"][i, j])):
                ps.append((z["kaesten"][i, j], z["punkte"][i, j], z["zuversicht"][i, j]))
        personen.append(ps)
    return {"t": z["t"], "personen": personen}
