"""Prüfstand für die Laufanalyse der App (docs/laufanalyse-app.md).

Die App rechnet die Messkette Lauf in TypeScript (`src/domain/gait.ts`) auf
den 33 Punkten von MediaPipe Pose. Dieses Modul legt dieselben Punktfolgen
in das Halpe26-Format und rechnet sie mit `lauf.py` nach. Stimmen die
Aufsatzzeiten je Schritt überein, ist die Übertragung treu.

Eingabe: JSON aus dem Prüffall der App (`GAIT_EXPORT=<datei> npx playwright
test tests/gait.spec.ts -g Prüfstand`) mit `t`, `frames` (je Bild 33 Punkte
{x, y, v} in Pixeln), `truth` und `app` (Seite, grober und feiner Aufsatz je
Schritt).

    python -m bewegung.app_abgleich datei.json
"""

from __future__ import annotations

import json
import sys

import numpy as np

from . import halpe as H
from . import lauf as L

# MediaPipe-Index je Halpe-Index (ohne Hals und Hüftmitte; Kleinzehe = Fußspitze)
MP_ZU_HALPE = {0: 0, 1: 2, 2: 5, 3: 7, 4: 8, 5: 11, 6: 12, 7: 13, 8: 14, 9: 15, 10: 16,
               11: 23, 12: 24, 13: 25, 14: 26, 15: 27, 16: 28, 17: 0,
               20: 31, 21: 32, 22: 31, 23: 32, 24: 29, 25: 30}


def aus_mediapipe(frames: list) -> tuple[np.ndarray, np.ndarray]:
    """33 MediaPipe-Punkte je Bild -> (Punkte (N, 26, 2), Zuversicht (N, 26))."""
    n = len(frames)
    P = np.zeros((n, H.ANZAHL, 2))
    C = np.zeros((n, H.ANZAHL))
    for i, f in enumerate(frames):
        for h, m in MP_ZU_HALPE.items():
            P[i, h] = (f[m]["x"], f[m]["y"])
            C[i, h] = f[m]["v"]
        P[i, H.HALS] = 0.5 * (P[i, H.SCHULTER["L"]] + P[i, H.SCHULTER["R"]])
        C[i, H.HALS] = min(C[i, H.SCHULTER["L"]], C[i, H.SCHULTER["R"]])
        P[i, H.HUEFTMITTE] = 0.5 * (P[i, H.HUEFTE["L"]] + P[i, H.HUEFTE["R"]])
        C[i, H.HUEFTMITTE] = min(C[i, H.HUEFTE["L"]], C[i, H.HUEFTE["R"]])
    return P, C


def vergleiche(daten: dict) -> dict:
    t = np.asarray(daten["t"], float)
    P, C = aus_mediapipe(daten["frames"])
    e = L.analysiere_lauf(t, P, C)
    if "fehler" in e:
        return {"fehler": e["fehler"]}
    py = [(s["seite"], s["t_aufsatz"]) for s in e["schritte"]]
    app = [(s["side"], s["tContact"]) for s in daten["app"]["steps"]]
    abw = []
    for seite, ta in app:
        kand = [tp for sp, tp in py if sp == seite]
        if kand:
            abw.append(1000 * min((ta - tp for tp in kand), key=abs))
    abw = np.asarray(abw)
    return {
        "schritte_python": len(py), "schritte_app": len(app),
        "schrittfrequenz_python": e["schrittfrequenz"]["wert"],
        "schrittfrequenz_app": daten["app"]["cadence"],
        "aufsatz_abweichung_ms_max": float(np.max(np.abs(abw))) if len(abw) else None,
        "aufsatz_gleich_anteil": float(np.mean(np.abs(abw) < 1.0)) if len(abw) else None,
    }


def main(argv: list[str]) -> int:
    if len(argv) != 1:
        print(__doc__)
        return 2
    erg = vergleiche(json.load(open(argv[0], encoding="utf-8")))
    print(json.dumps(erg, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
