"""Indizes des Halpe26-Formats (RTMPose BodyWithFeet).

0 Nase, 1/2 Augen, 3/4 Ohren, 5/6 Schultern, 7/8 Ellbogen, 9/10 Handgelenke,
11/12 Hüfte, 13/14 Knie, 15/16 Sprunggelenke, 17 Kopf, 18 Hals, 19 Hüftmitte,
20/21 große Zehen, 22/23 kleine Zehen, 24/25 Fersen.
Ungerade/gerade: zuerst links, dann rechts (Sicht des Modells).
"""

NASE = 0
SCHULTER = {"L": 5, "R": 6}
ELLBOGEN = {"L": 7, "R": 8}
HANDGELENK = {"L": 9, "R": 10}
HUEFTE = {"L": 11, "R": 12}
KNIE = {"L": 13, "R": 14}
KNOECHEL = {"L": 15, "R": 16}
KOPF = 17
HALS = 18
HUEFTMITTE = 19
GROSSZEHE = {"L": 20, "R": 21}
KLEINZEHE = {"L": 22, "R": 23}
FERSE = {"L": 24, "R": 25}

ANZAHL = 26

# Nur diese Punkte werden bei einer Fußverwechslung getauscht (WICHTIG 1):
# Knöchel, Ferse, beide Zehen. Knie und Hüfte bleiben, wie das Modell sie liefert.
FUSSPUNKTE = {
    "L": [KNOECHEL["L"], FERSE["L"], GROSSZEHE["L"], KLEINZEHE["L"]],
    "R": [KNOECHEL["R"], FERSE["R"], GROSSZEHE["R"], KLEINZEHE["R"]],
}

# Punkte, deren Zuversicht die Erkennungsgüte eines Beins beschreibt
BEINPUNKTE = {
    s: [HUEFTE[s], KNIE[s], KNOECHEL[s], FERSE[s], GROSSZEHE[s], KLEINZEHE[s]]
    for s in ("L", "R")
}

# Körperpunkte für die Personenwahl (ohne Gesicht, das oft verdeckt ist)
KOERPER = [5, 6, 11, 12, 13, 14, 15, 16, 18, 19]
