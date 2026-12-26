"""Sprunghöhe aus der Flugzeit einer Zeitlupenaufnahme.

h = g · t_Flug² / 8  (gleiche Körperhaltung bei Absprung und Landung vorausgesetzt).

Ablauf:
  * Kamera muss stehen (Stativ). Bezug ist der ruhige Stand vor dem Sprung:
    Bodenlinie aus der Fußlinie im Stand (Ferse -> Zehen beider Füße), jede
    Fußpunkt-Höhe gegen ihr eigenes Standniveau.
  * Flug = längster Abschnitt, in dem ALLE Fußpunkte beider Füße über der
    Schwelle liegen (3 × Rauschen im Stand, mindestens 1 % der Beinlänge).
  * Absprung und Landung zwischen den Bildern über den Knickpunkt-Fit
    (Höhe UND Geschwindigkeit, echte Bildzeitpunkte), wie beim Laufen.

Bekannte Grenze (nicht aus diesem Modell, sondern aus der Methode): Landet man
mit stärker gebeugten Knien oder Sprunggelenken als beim Absprung, wird die
Flugzeit länger und die Höhe zu groß (Linthorne 2001, Am J Phys 69:1198).
"""

from __future__ import annotations

import numpy as np

from . import geometrie as G
from . import halpe as H
from .lauf import _bodenkontakt_laeufe, _gelenk_fit, bestimme_richtung, _fussmitte

ERDBESCHLEUNIGUNG = 9.81


def analysiere_sprung(t, P_bild, C, min_zuversicht=0.3, ruhe_s=0.4) -> dict:
    t = np.asarray(t, float)
    richtung, _ = bestimme_richtung(P_bild, C)
    Q = G.normiere(P_bild, richtung)
    Q[C < min_zuversicht] = np.nan
    punkte = {}
    for s in "LR":
        punkte[("Ferse", s)] = Q[:, H.FERSE[s]]
        punkte[("Großzehe", s)] = Q[:, H.GROSSZEHE[s]]
        punkte[("Kleinzehe", s)] = Q[:, H.KLEINZEHE[s]]
    # Ruhiger Stand: das Zeitfenster (ruhe_s lang) mit der kleinsten Bewegung der Fußpunkte
    dt = float(np.median(np.diff(t)))
    w = max(5, int(ruhe_s / dt))
    beweg = np.nansum([np.linalg.norm(np.diff(p, axis=0), axis=1) for p in punkte.values()], axis=0)
    kum = np.concatenate([[0], np.cumsum(np.nan_to_num(beweg))])
    summe = kum[w:] - kum[:-w]
    a = int(np.argmin(summe[: max(1, len(summe) // 2)]))
    ruhe = slice(a, a + w)
    fusslinie = []
    for s in "LR":
        v = _fussmitte(Q[ruhe], s) - punkte[("Ferse", s)][ruhe]
        fusslinie.append(np.nanmedian(np.degrees(np.arctan2(v[:, 1], v[:, 0]))))
    bodenwinkel = float(np.nanmedian(fusslinie))
    g = G.richtung_aus_winkel(bodenwinkel)
    n = G.normale(g)
    hoehen = {}
    rausch = []
    for k, p in punkte.items():
        q = p @ n
        niveau = np.nanmedian(q[ruhe])
        hoehen[k] = q - niveau
        rausch.append(np.nanstd(q[ruhe] - niveau))
    sigma = float(np.sqrt(np.nanmean(np.square(rausch))))
    bein = np.nanmedian(np.linalg.norm(Q[:, H.HUEFTE["L"]] - Q[:, H.KNIE["L"]], axis=1)
                        + np.linalg.norm(Q[:, H.KNIE["L"]] - Q[:, H.KNOECHEL["L"]], axis=1))
    schwelle = max(3 * sigma, 0.01 * bein)
    tief = np.nanmin(np.stack(list(hoehen.values())), axis=0)
    # Flug: längster Lauf mit tief > schwelle (= Lauf „nicht am Boden“)
    boden = _bodenkontakt_laeufe(tief, schwelle)
    luft = []
    for (a0, b0), (a1, b1) in zip(boden[:-1], boden[1:]):
        luft.append((b0, a1))
    if not luft:
        return {"fehler": "Kein Flug erkannt (Füße verlassen den Boden nicht deutlich).",
                "schwelle_px": schwelle}
    b0, a1 = max(luft, key=lambda x: t[x[1]] - t[x[0]])
    fenster = 0.04
    t_ab = _gelenk_fit(t, tief, b0, schwelle, fenster, rueckwaerts=False)
    t_land = _gelenk_fit(t, tief, a1, schwelle, fenster, rueckwaerts=True)
    flug = t_land - t_ab
    return {
        "bildrate": 1.0 / dt,
        "absprung_s": float(t_ab), "landung_s": float(t_land),
        "flugzeit_s": float(flug),
        "sprunghoehe_m": float(ERDBESCHLEUNIGUNG * flug**2 / 8),
        "schwelle_px": float(schwelle), "rauschen_px": sigma,
        "bodenwinkel": bodenwinkel, "ruhe_s": [float(t[ruhe][0]), float(t[ruhe][-1])],
        "tief": tief, "t": t,
    }


def hoehe_aus_flugzeit(flug_s: float) -> float:
    return ERDBESCHLEUNIGUNG * flug_s**2 / 8
