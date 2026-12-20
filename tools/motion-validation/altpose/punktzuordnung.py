"""Punktzuordnung COCO-17 / Halpe-26 → MediaPipe-Pose-33 (R13-X1).

Nur für die lokale Validierungsumgebung. Abgebildet werden ausschließlich
Gelenke, die in beiden Schemata dieselbe anatomische Bezeichnung tragen.
Alle übrigen MediaPipe-Plätze bleiben leer (x = y = 0, Sichtbarkeit 0), damit
der produktive Zähler sie als «nicht erkannt» behandelt (MIN_VISIBILITY 0,5).

Anatomische Unterschiede werden NICHT wegkorrigiert, sondern in
docs/r13/vergleichsverfahren.md beschrieben (Hüfte, Zehen, Ohr).
"""

# MediaPipe-Pose-33: Index → Name (Modellkarte MediaPipe Pose Landmarker)
MP33 = [
    'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer', 'right_eye_inner', 'right_eye', 'right_eye_outer',
    'left_ear', 'right_ear', 'mouth_left', 'mouth_right', 'left_shoulder', 'right_shoulder', 'left_elbow',
    'right_elbow', 'left_wrist', 'right_wrist', 'left_pinky', 'right_pinky', 'left_index', 'right_index',
    'left_thumb', 'right_thumb', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle',
    'left_heel', 'right_heel', 'left_foot_index', 'right_foot_index',
]

# Halpe-26 (MMPose `halpe26`): die ersten 17 Punkte sind identisch mit COCO-17.
HALPE26 = [
    'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear', 'left_shoulder', 'right_shoulder', 'left_elbow',
    'right_elbow', 'left_wrist', 'right_wrist', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle',
    'right_ankle', 'head', 'neck', 'hip', 'left_big_toe', 'right_big_toe', 'left_small_toe', 'right_small_toe',
    'left_heel', 'right_heel',
]
COCO17 = HALPE26[:17]

# MediaPipe-Index → (Quellname, Art der Entsprechung)
#   'gleich'   : gleiche anatomische Bezeichnung, Definition in den Trainingsannotationen ähnlich
#   'naeherung': ähnlicher Ort, aber anders definiert (siehe Doku)
ZUORDNUNG = {
    0: ('nose', 'gleich'),
    2: ('left_eye', 'gleich'),  # MediaPipe hat innen/mitte/außen; Mitte gewählt
    5: ('right_eye', 'gleich'),
    7: ('left_ear', 'naeherung'),  # COCO: Ohr (Tragus-Region, sichtbar annotiert); MP: Ohrpunkt aus Modelltopologie
    8: ('right_ear', 'naeherung'),
    11: ('left_shoulder', 'gleich'),
    12: ('right_shoulder', 'gleich'),
    13: ('left_elbow', 'gleich'),
    14: ('right_elbow', 'gleich'),
    15: ('left_wrist', 'gleich'),
    16: ('right_wrist', 'gleich'),
    23: ('left_hip', 'naeherung'),  # COCO: Hüftpunkt der Annotatoren (eher Trochanter/seitlich); MP: tiefer/medialer
    24: ('right_hip', 'naeherung'),
    25: ('left_knee', 'gleich'),
    26: ('right_knee', 'gleich'),
    27: ('left_ankle', 'gleich'),
    28: ('right_ankle', 'gleich'),
    29: ('left_heel', 'gleich'),  # nur Halpe-26
    30: ('right_heel', 'gleich'),
    31: ('left_big_toe', 'naeherung'),  # MP foot_index = Fußspitze; Halpe big_toe = Großzehe
    32: ('right_big_toe', 'naeherung'),
}


def quellindex(schema):
    namen = HALPE26 if schema == 'halpe26' else COCO17
    return {n: i for i, n in enumerate(namen)}


def nach_mp33(kp, sc, breite, hoehe, schema):
    """kp: (K,2) Pixel, sc: (K,) Konfidenz → 33 × [x, y, z, sichtbarkeit, anwesenheit] normiert 0..1.

    Sichtbarkeit = Konfidenz des Alternativmodells, auf 0..1 begrenzt. Das ist
    KEINE MediaPipe-Sichtbarkeit (anderes Training, andere Skala); der Zähler
    wendet trotzdem seine Schwelle 0,5 an. Deshalb läuft der Vergleich zusätzlich
    mit einer zweiten Variante (Schwelle des Alternativmodells, siehe zaehlen.mjs).
    """
    idx = quellindex(schema)
    aus = [[0.0, 0.0, 0.0, 0.0, 0.0] for _ in range(33)]
    for mp, (name, _art) in ZUORDNUNG.items():
        i = idx.get(name)
        if i is None:
            continue
        s = float(sc[i])
        v = max(0.0, min(1.0, s))
        aus[mp] = [float(kp[i][0]) / breite, float(kp[i][1]) / hoehe, 0.0, v, v]
    return aus
