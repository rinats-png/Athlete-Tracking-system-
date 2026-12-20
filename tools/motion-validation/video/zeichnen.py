"""Bildzeichnung für die Videowerkzeuge R13-V (OpenCV, numpy).

Liest einen Auftrag als JSON von stdin, dekodiert das Video EINMAL der Reihe
nach (Bildindex = Dekodierreihenfolge wie ffprobe -show_frames) und schreibt
Einzelbilder oder Kontaktbögen. Es wird nichts interpoliert: jede Kachel ist
ein tatsächlich dekodiertes Bild.

Auftrag:
{
  "video": "/pfad.mp4",
  "ausgaben": [{
    "datei": "/home/user/kydon-daten/_video/.../bogen.jpg",
    "art": "bogen" | "einzel",
    "spalten": 4, "breite": 1024, "qualitaet": 80,
    "kacheln": [{
      "bild": 17,                       # Bildindex (0-basiert)
      "text": ["#17  t=0.567 s"],       # Zeilen oben links
      "punkte": [[x, y, sicht], ...],   # normiert 0..1 (optional)
      "winkel": [{"name": "Hüfte", "wert": 123.4, "gelenk": [11, 23, 25]}],
      "zoom": [x0, y0, x1, y1],         # normierter Ausschnitt (optional)
      "rahmen": "rot" | "gelb" | null
    }]
  }]
}
Antwort (stdout): {"gelesen": n, "ausgaben": [{"datei", "breite", "hoehe", "kacheln"}]}
"""
import json
import os
import sys

import cv2
import numpy as np

VERBINDUNGEN = [
    (11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24),
    (23, 25), (25, 27), (27, 29), (29, 31), (27, 31), (24, 26), (26, 28), (28, 30), (30, 32), (28, 32),
    (0, 11), (0, 12),
]
FARBEN = {"rot": (40, 40, 230), "gelb": (0, 200, 255), "gruen": (60, 180, 60)}
LINKS = {11, 13, 15, 23, 25, 27, 29, 31}


UMSCHRIFT = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "Ä": "Ae", "Ö": "Oe", "Ü": "Ue", "ß": "ss", "Δ": "d", "°": "", "≈": "~", "→": "->", "½": "1/2"})


def ascii(z):
    return str(z).translate(UMSCHRIFT).encode("ascii", "replace").decode("ascii")


def text(bild, zeilen, skala):
    y = int(18 * skala)
    for z in zeilen:
        z = ascii(z)  # Hershey-Schrift kennt nur ASCII
        (w, h), _ = cv2.getTextSize(z, cv2.FONT_HERSHEY_SIMPLEX, 0.5 * skala, max(1, int(skala)))
        cv2.rectangle(bild, (2, y - h - 4), (8 + w, y + 4), (0, 0, 0), -1)
        cv2.putText(bild, z, (5, y), cv2.FONT_HERSHEY_SIMPLEX, 0.5 * skala, (255, 255, 255), max(1, int(skala)), cv2.LINE_AA)
        y += h + int(10 * skala)


def kachel(roh, k, breite):
    h0, w0 = roh.shape[:2]
    bild = roh.copy()
    punkte = k.get("punkte")
    if punkte:
        p = [(int(x * w0), int(y * h0), s) for x, y, s in punkte]
        for a, b in VERBINDUNGEN:
            if a < len(p) and b < len(p) and min(p[a][2], p[b][2]) >= 0.3:
                farbe = (255, 160, 0) if a in LINKS and b in LINKS else (0, 140, 255) if a not in LINKS and b not in LINKS else (200, 200, 200)
                cv2.line(bild, p[a][:2], p[b][:2], farbe, 3, cv2.LINE_AA)
        for i, (x, y, s) in enumerate(p):
            if i >= 11:
                cv2.circle(bild, (x, y), 5, (0, 255, 0) if s >= 0.5 else (0, 0, 255), -1, cv2.LINE_AA)
        for wk in k.get("winkel") or []:
            g = wk.get("gelenk")
            if g and wk.get("wert") is not None and g[1] < len(p):
                x, y, _ = p[g[1]]
                t = f"{wk['name']} {wk['wert']:.0f}"
                cv2.putText(bild, ascii(t), (x + 8, y - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 4, cv2.LINE_AA)
                cv2.putText(bild, ascii(t), (x + 8, y - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
    z = k.get("zoom")
    if z:
        x0, y0, x1, y1 = [max(0.0, min(1.0, v)) for v in z]
        bild = bild[int(y0 * h0):max(int(y0 * h0) + 2, int(y1 * h0)), int(x0 * w0):max(int(x0 * w0) + 2, int(x1 * w0))]
    hb, wb = bild.shape[:2]
    hoehe = max(2, int(round(hb * breite / wb)))
    bild = cv2.resize(bild, (breite, hoehe), interpolation=cv2.INTER_AREA)
    text(bild, k.get("text") or [], max(0.6, breite / 300))
    if k.get("rahmen"):
        cv2.rectangle(bild, (0, 0), (breite - 1, hoehe - 1), FARBEN.get(k["rahmen"], (0, 0, 255)), 4)
    return bild


def main():
    auftrag = json.load(sys.stdin)
    benoetigt = set()
    for a in auftrag["ausgaben"]:
        for k in a["kacheln"]:
            benoetigt.add(int(k["bild"]))
    bilder = {}
    cap = cv2.VideoCapture(auftrag["video"])
    i = 0
    letzter = max(benoetigt) if benoetigt else -1
    while i <= letzter:
        ok, b = cap.read()
        if not ok:
            break
        if i in benoetigt:
            bilder[i] = b
        i += 1
    cap.release()
    fehlend = sorted(benoetigt - set(bilder))
    if fehlend:
        print(json.dumps({"fehler": f"Bilder nicht dekodierbar: {fehlend[:10]}", "gelesen": i}))
        sys.exit(2)
    aus = []
    for a in auftrag["ausgaben"]:
        q = [cv2.IMWRITE_JPEG_QUALITY, int(a.get("qualitaet", 80))]
        if a.get("art") == "einzel":
            for k in a["kacheln"]:
                b = kachel(bilder[int(k["bild"])], k, int(a.get("breite", 480)))
                ziel = a["datei"].replace("{bild}", f"{int(k['bild']):05d}")
                os.makedirs(os.path.dirname(ziel), exist_ok=True)
                cv2.imwrite(ziel, b, q)
                aus.append({"datei": ziel, "breite": b.shape[1], "hoehe": b.shape[0], "kacheln": 1})
            continue
        spalten = int(a.get("spalten", 4))
        breite = int(a.get("breite", 1024))
        kw = breite // spalten
        kacheln = [kachel(bilder[int(k["bild"])], k, kw) for k in a["kacheln"]]
        kh = max(x.shape[0] for x in kacheln)
        zeilen = (len(kacheln) + spalten - 1) // spalten
        bogen = np.full((zeilen * kh, kw * spalten, 3), 32, np.uint8)
        for n, x in enumerate(kacheln):
            r, c = divmod(n, spalten)
            bogen[r * kh:r * kh + x.shape[0], c * kw:c * kw + kw] = x
        os.makedirs(os.path.dirname(a["datei"]), exist_ok=True)
        cv2.imwrite(a["datei"], bogen, q)
        aus.append({"datei": a["datei"], "breite": bogen.shape[1], "hoehe": bogen.shape[0], "kacheln": len(kacheln)})
    print(json.dumps({"gelesen": i, "ausgaben": aus}))


if __name__ == "__main__":
    main()
