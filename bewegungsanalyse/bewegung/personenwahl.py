"""WICHTIG 0: Die gefilmte Person über Größe UND Bahn wählen.

Nicht je Bild die Person mit der höchsten Zuversicht: ein Spaziergänger im
Hintergrund wird genauso sicher erkannt, und die Auswahl springt hin und her.

Bewertung je Kandidat:
    Zuversicht der Körperpunkte  ×  Wurzel der Kastenfläche
    × exp(-d² / (2 σ²)),  d = Abstand zur fortgeschriebenen Lage
      (geradlinig aus den zwei letzten gewählten Bildern, über echte Zeit),
      σ = halbe Kastenhöhe der zuletzt gewählten Person.
"""

from __future__ import annotations

import numpy as np

from . import halpe as H


def waehle_person(t: np.ndarray, personen: list) -> dict:
    n = len(t)
    P = np.full((n, H.ANZAHL, 2), np.nan)
    C = np.zeros((n, H.ANZAHL))
    K = np.full((n, 4), np.nan)
    mehrere = 0
    max_anzahl = 0
    mitten: list = []
    hoehe = None
    for i in range(n):
        kand = personen[i]
        max_anzahl = max(max_anzahl, len(kand))
        if len(kand) > 1:
            mehrere += 1
        if not kand:
            mitten.append(None)
            continue
        vorher = [(t[j], m) for j, m in ((j, mitten[j]) for j in range(max(0, i - 6), i)) if m is not None][-2:]
        if len(vorher) == 2:
            (t1, m1), (t2, m2) = vorher
            erwartet = m2 + (m2 - m1) * (t[i] - t2) / max(t2 - t1, 1e-6)
        elif len(vorher) == 1:
            erwartet = vorher[0][1]
        else:
            erwartet = None
        beste, wert = None, -1.0
        for j, (kasten, punkte, zuv) in enumerate(kand):
            flaeche = max((kasten[2] - kasten[0]) * (kasten[3] - kasten[1]), 1.0)
            w = float(np.mean(zuv[H.KOERPER])) * np.sqrt(flaeche)
            if erwartet is not None and hoehe:
                mitte = np.array([(kasten[0] + kasten[2]) / 2, (kasten[1] + kasten[3]) / 2])
                d = np.linalg.norm(mitte - erwartet)
                sig = 0.5 * hoehe
                w *= np.exp(-d**2 / (2 * sig**2))
            if w > wert:
                beste, wert = j, w
        kasten, punkte, zuv = kand[beste]
        P[i], C[i], K[i] = punkte, zuv, kasten
        mitten.append(np.array([(kasten[0] + kasten[2]) / 2, (kasten[1] + kasten[3]) / 2]))
        hoehe = float(kasten[3] - kasten[1])
    return {"punkte": P, "zuversicht": C, "kaesten": K,
            "bilder_mit_mehreren_personen": mehrere, "hoechstzahl_personen": max_anzahl}
