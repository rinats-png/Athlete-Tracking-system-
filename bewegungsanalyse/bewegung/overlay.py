"""Overlay als Analyse-Ansicht (Schritt 5b der Vorgabe), gezeichnet mit Pillow.

Regeln, die hier umgesetzt sind:
  * EINE Hilfsfunktion `platte` für jede Fläche: senkrechter Verlauf aus zwei
    Tönen, Haarlinie innen (1 px, weiß ~10 %), hellere Linie an der Oberkante,
    runde Ecken, Abstand zum Bildrand. Akzentkanten werden IN die Platte
    gezeichnet, bevor sie aufgelegt wird – ein Auflegen je Platte.
    (Pillows `paste` ersetzt Pixel; hier wird `alpha_composite` benutzt, das
    mischt.)
  * Zahlen in Schreibmaschinenschrift (gleich breite Ziffern), Beschriftungen
    in kleinen, gesperrten Versalien (Zeichen für Zeichen gesetzt).
  * Schrift wird gesucht (Liste von Kandidaten), sonst Pillow-Standard.
  * Alle Größen über einen Maßstab. Vorgabe: Bildbreite / 1080. Abweichung:
    bei Querformat die kürzere Seite / 1080, sonst passen die Kacheln nicht
    ins Bild (bei Hochformat ist das dasselbe).
  * Farbe trägt Einordnung, kein Urteil: drei unterscheidbare Farben für
    Vorfuß/Mittelfuß/Ferse, keine Ampel; sonst Weiß/Grau und genau EINE
    Akzentfarbe. Messwerte selbst bleiben neutral (weiß).
  * Es gibt keinen Schalter, um Farben von Hand zu setzen.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

FARBE_AUFSATZ = {
    "Vorfuß": (196, 128, 255),
    "Mittelfuß": (88, 150, 255),
    "Ferse": (245, 196, 81),
}
AKZENT = (90, 230, 210)
WEISS = (245, 246, 248)
GRAU = (160, 165, 175)
GRAU_DUNKEL = (110, 114, 122)
RANG_FARBE = {
    "gemessen": AKZENT,
    "Orientierung": (205, 208, 214),
    "Rohwert": GRAU_DUNKEL,
}

_SANS = ["/System/Library/Fonts/SFCompact.ttf", "/System/Library/Fonts/Helvetica.ttc",
         "C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
         "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"]
_SANS_FETT = ["/System/Library/Fonts/SFCompact.ttf", "/System/Library/Fonts/Helvetica.ttc",
              "C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
              "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"]
_MONO = ["/System/Library/Fonts/SFNSMono.ttf", "/System/Library/Fonts/Menlo.ttc",
         "C:/Windows/Fonts/consola.ttf", "C:/Windows/Fonts/cour.ttf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
         "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf"]


def _schrift(kandidaten, groesse):
    for k in kandidaten:
        if Path(k).exists():
            try:
                return ImageFont.truetype(k, int(round(groesse)))
            except OSError:
                continue
    return ImageFont.load_default(size=int(round(groesse)))


class Zeichner:
    def __init__(self, breite: int, hoehe: int):
        self.W, self.H = breite, hoehe
        self.k = min(breite, hoehe) / 1080.0
        k = self.k
        self.rand = int(24 * k)
        self.radius = int(14 * k)
        self.f_titel = _schrift(_SANS_FETT, 40 * k)
        self.f_klein = _schrift(_SANS, 17 * k)
        self.f_klein_fett = _schrift(_SANS_FETT, 17 * k)
        self.f_text = _schrift(_SANS, 24 * k)
        self.f_wert = _schrift(_MONO, 40 * k)
        self.f_mono = _schrift(_MONO, 22 * k)
        self.f_mono_klein = _schrift(_MONO, 18 * k)

    # -- Grundbausteine -----------------------------------------------------

    def platte(self, ebene: Image.Image, box, akzent=None, deckung=215):
        """Eine Fläche: Verlauf, Haarlinie innen, Lichtkante oben, Akzent links."""
        x0, y0, x1, y1 = [int(round(v)) for v in box]
        w, h = max(x1 - x0, 2), max(y1 - y0, 2)
        oben = np.array([40, 44, 54], float)
        unten = np.array([16, 18, 24], float)
        s = np.linspace(0, 1, h)[:, None]
        farbe = (oben[None, :] * (1 - s) + unten[None, :] * s)
        feld = np.zeros((h, w, 4), np.uint8)
        feld[..., :3] = np.repeat(farbe[:, None, :], w, axis=1).astype(np.uint8)
        feld[..., 3] = deckung
        pl = Image.fromarray(feld, "RGBA")
        d = ImageDraw.Draw(pl)
        r = self.radius
        if akzent is not None:
            d.rectangle([0, 0, int(6 * self.k), h], fill=tuple(akzent) + (255,))
        # Lichtkante oben (kräftiger als die Haarlinie)
        d.line([(r, 1), (w - r, 1)], fill=(255, 255, 255, 70), width=max(1, int(1.5 * self.k)))
        # Haarlinie innen
        d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, outline=(255, 255, 255, 26), width=1)
        maske = Image.new("L", (w, h), 0)
        ImageDraw.Draw(maske).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
        alpha = np.minimum(np.array(pl.split()[3]), np.array(maske))
        pl.putalpha(Image.fromarray(alpha))
        ebene.alpha_composite(pl, (x0, y0))

    def gesperrt(self, d: ImageDraw.ImageDraw, xy, text, schrift, farbe, sperrung=None):
        """Versalien Zeichen für Zeichen mit Zusatzabstand setzen. -> Breite."""
        sp = (1.6 * self.k) if sperrung is None else sperrung
        x, y = xy
        start = x
        for z in text.upper():
            d.text((x, y), z, font=schrift, fill=farbe)
            x += d.textlength(z, font=schrift) + sp
        return x - start - sp

    def breite_gesperrt(self, d, text, schrift, sperrung=None):
        sp = (1.6 * self.k) if sperrung is None else sperrung
        return sum(d.textlength(z, font=schrift) + sp for z in text.upper()) - sp

    # -- Elemente -----------------------------------------------------------

    def kopfleiste(self, ebene, titel, unterzeile, rechts):
        k, m = self.k, self.rand
        h = int(96 * k)
        self.platte(ebene, (m, m, self.W - m, m + h))
        d = ImageDraw.Draw(ebene)
        d.text((m + 22 * k, m + 12 * k), titel, font=self.f_titel, fill=WEISS)
        self.gesperrt(d, (m + 24 * k, m + 62 * k), unterzeile, self.f_klein, GRAU)
        for j, zeile in enumerate(rechts):
            bw = d.textlength(zeile, font=self.f_mono)
            d.text((self.W - m - 22 * k - bw, m + (16 + 30 * j) * k), zeile, font=self.f_mono,
                   fill=WEISS if j == 0 else GRAU)
        return m + h

    def guete(self, ebene, y, wert, schwelle):
        k, m = self.k, self.rand
        w, h = int(250 * k), int(64 * k)
        self.platte(ebene, (m, y, m + w, y + h))
        d = ImageDraw.Draw(ebene)
        self.gesperrt(d, (m + 18 * k, y + 10 * k), "Erkennung", self.f_klein, GRAU)
        txt = "–" if not np.isfinite(wert) else f"{100 * wert:3.0f} %"
        d.text((m + w - 18 * k - d.textlength(txt, font=self.f_mono), y + 6 * k), txt,
               font=self.f_mono, fill=WEISS)
        bx0, by = m + 18 * k, y + 44 * k
        bx1 = m + w - 18 * k
        d.rounded_rectangle([bx0, by, bx1, by + 8 * k], radius=4 * k, fill=(255, 255, 255, 40))
        if np.isfinite(wert):
            farbe = AKZENT if wert >= schwelle else GRAU_DUNKEL
            d.rounded_rectangle([bx0, by, bx0 + (bx1 - bx0) * float(np.clip(wert, 0, 1)), by + 8 * k],
                                radius=4 * k, fill=farbe + (255,))
            sx = bx0 + (bx1 - bx0) * schwelle
            d.line([(sx, by - 3 * k), (sx, by + 11 * k)], fill=WEISS + (160,), width=max(1, int(k)))
        return y + h

    def ecken(self, ebene, kasten, text):
        if kasten is None or not np.all(np.isfinite(kasten)):
            return
        d = ImageDraw.Draw(ebene)
        x0, y0, x1, y1 = kasten
        L = 0.12 * min(x1 - x0, y1 - y0)
        b = max(2, int(2.5 * self.k))
        f = WEISS + (200,)
        for (x, y, dx, dy) in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
            d.line([(x, y), (x + dx * L, y)], fill=f, width=b)
            d.line([(x, y), (x, y + dy * L)], fill=f, width=b)
        if text:
            bt = self.breite_gesperrt(d, text, self.f_klein)
            tx = float(np.clip(x0, self.rand, self.W - self.rand - bt))
            ty = float(np.clip(y0 - 24 * self.k, self.rand, self.H - self.rand))
            self.gesperrt(d, (tx, ty), text, self.f_klein, WEISS + (220,))

    def skelett(self, ebene, segmente, gelenke):
        """segmente: Liste ((p, q), farbe); gelenke: Liste p. Zweimal je Strich."""
        d = ImageDraw.Draw(ebene)
        k = self.k
        for (p, q), _ in segmente:
            if np.all(np.isfinite(p)) and np.all(np.isfinite(q)):
                d.line([tuple(p), tuple(q)], fill=(0, 0, 0, 200), width=max(2, int(9 * k)))
        for (p, q), farbe in segmente:
            if np.all(np.isfinite(p)) and np.all(np.isfinite(q)):
                d.line([tuple(p), tuple(q)], fill=tuple(farbe) + (255,), width=max(1, int(4.5 * k)))
        r = 6 * k
        for p in gelenke:
            if np.all(np.isfinite(p)):
                d.ellipse([p[0] - r - 2 * k, p[1] - r - 2 * k, p[0] + r + 2 * k, p[1] + r + 2 * k],
                          fill=(15, 17, 22, 230))
                d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=WEISS + (255,))

    def wertplatte(self, ebene, ort, beschriftung, wert_text, zusatz="live"):
        if not np.all(np.isfinite(ort)):
            return
        k = self.k
        d = ImageDraw.Draw(ebene)
        w = int(150 * k)
        h = int(58 * k)
        x0 = int(np.clip(ort[0] + 26 * k, self.rand, self.W - self.rand - w))
        y0 = int(np.clip(ort[1] - h / 2, self.rand, self.H - self.rand - h))
        self.platte(ebene, (x0, y0, x0 + w, y0 + h))
        d = ImageDraw.Draw(ebene)
        self.gesperrt(d, (x0 + 14 * k, y0 + 8 * k), beschriftung, self.f_klein, GRAU)
        bz = self.breite_gesperrt(d, zusatz, self.f_klein_fett)
        self.gesperrt(d, (x0 + w - 14 * k - bz, y0 + 8 * k), zusatz, self.f_klein_fett, AKZENT)
        d.text((x0 + 14 * k, y0 + 26 * k), wert_text, font=self.f_mono, fill=WEISS)

    def kacheln(self, ebene, y, kacheln, unten_frei):
        """kacheln: Liste dict(titel, rang, rang_farbe, wert, einheit)."""
        k, m = self.k, self.rand
        w = int(300 * k)
        x0 = self.W - m - w
        d = ImageDraw.Draw(ebene)
        abstand = int(10 * k)
        for kc in kacheln:
            tb = self.breite_gesperrt(d, kc["titel"], self.f_klein)
            rb = self.breite_gesperrt(d, kc["rang"], self.f_klein_fett)
            zweizeilig = tb + rb + 24 * k > w - 38 * k
            h = int((80 + (20 if zweizeilig else 0)) * k)
            if y + h > unten_frei:
                break
            farbe = kc["rang_farbe"]
            self.platte(ebene, (x0, y, x0 + w, y + h), akzent=farbe)
            d = ImageDraw.Draw(ebene)
            self.gesperrt(d, (x0 + 22 * k, y + 10 * k), kc["titel"], self.f_klein, GRAU)
            if zweizeilig:
                self.gesperrt(d, (x0 + 22 * k, y + 30 * k), kc["rang"], self.f_klein_fett, farbe)
                wy = y + 50 * k
            else:
                self.gesperrt(d, (x0 + w - 16 * k - rb, y + 10 * k), kc["rang"], self.f_klein_fett, farbe)
                wy = y + 32 * k
            d.text((x0 + 22 * k, wy), kc["wert"], font=self.f_wert, fill=WEISS)
            wb = d.textlength(kc["wert"], font=self.f_wert)
            d.text((x0 + 30 * k + wb, wy + 19 * k), kc["einheit"], font=self.f_klein, fill=GRAU)
            y += h + abstand
        return y

    def diagramm(self, ebene, t, y, t_jetzt, punkte, titel, satz, klein, punkt_farben=None,
                 y_beschriftung=""):
        """Verlaufsdiagramm unten über die Breite; Satz und Kleingedrucktes IN der Platte."""
        k, m = self.k, self.rand
        h = self.diagramm_hoehe()
        y0 = self.H - m - h
        self.platte(ebene, (m, y0, self.W - m, self.H - m))
        d = ImageDraw.Draw(ebene)
        self.gesperrt(d, (m + 22 * k, y0 + 12 * k), titel, self.f_klein, GRAU)
        if y_beschriftung:
            bw = self.breite_gesperrt(d, y_beschriftung, self.f_klein)
            self.gesperrt(d, (self.W - m - 22 * k - bw, y0 + 12 * k), y_beschriftung, self.f_klein, GRAU)
        fx0, fx1 = m + 22 * k, self.W - m - 22 * k
        fy0, fy1 = y0 + 40 * k, y0 + h - 120 * k
        gut = np.isfinite(y)
        if gut.sum() >= 2:
            lo, hi = np.nanpercentile(y, 1), np.nanpercentile(y, 99)
            if hi - lo < 1e-9:
                hi = lo + 1
            lo, hi = lo - 0.08 * (hi - lo), hi + 0.08 * (hi - lo)
            def X(tt):
                return fx0 + (tt - t[0]) / max(t[-1] - t[0], 1e-9) * (fx1 - fx0)
            def Y(v):
                return fy1 - (v - lo) / (hi - lo) * (fy1 - fy0)
            d.line([(fx0, fy1), (fx1, fy1)], fill=(255, 255, 255, 40), width=1)
            pts = [(X(a), Y(b)) for a, b in zip(t[gut], y[gut])]
            d.line(pts, fill=WEISS + (230,), width=max(1, int(2.5 * k)), joint="curve")
            r = 6 * k
            for j, (tp, yp) in enumerate(punkte):
                if np.isfinite(tp) and np.isfinite(yp):
                    f = (punkt_farben[j] if punkt_farben else AKZENT)
                    d.ellipse([X(tp) - r, Y(yp) - r, X(tp) + r, Y(yp) + r], fill=tuple(f) + (255,),
                              outline=(10, 10, 12, 255), width=max(1, int(1.5 * k)))
            xc = X(t_jetzt)
            d.line([(xc, fy0 - 4 * k), (xc, fy1 + 4 * k)], fill=AKZENT + (255,), width=max(1, int(2 * k)))
        d.text((m + 22 * k, y0 + h - 106 * k), satz, font=self.f_text, fill=WEISS)
        for j, z in enumerate(klein[:3]):
            d.text((m + 22 * k, y0 + h - (72 - 22 * j) * k), z, font=self.f_klein, fill=GRAU)
        return y0

    def diagramm_hoehe(self) -> int:
        """Höhe der Diagrammplatte; im Querformat flacher, damit die Füße frei bleiben."""
        return int(min(300 * self.k, 0.22 * self.H))

    def auflegen(self, bild_bgr: np.ndarray, ebene: Image.Image) -> np.ndarray:
        grund = Image.fromarray(bild_bgr[..., ::-1]).convert("RGBA")
        grund.alpha_composite(ebene)
        return np.asarray(grund.convert("RGB"))[..., ::-1].copy()

    def neue_ebene(self):
        return Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0))
