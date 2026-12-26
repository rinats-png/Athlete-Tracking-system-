"""Hantelweg über einen Detektor für die Hantelscheibe (ohne Marker).

Stand der Lizenzprüfung (27.10.2026, Einzelheiten im README):
  Kein vortrainiertes Modell mit klarer, freier Lizenz war über das Netz
  dieser Umgebung erreichbar. Deshalb hier ein klassischer Detektor:

  1. Kandidaten: Hough-Kreise im Graubild, Radiusbereich aus der Körpergröße
     im Bild (Personenkasten / Körpergröße × halber Scheibendurchmesser).
  2. Verfeinerung: Ellipse durch die Kantenpunkte im Ring um den Kandidaten
     (cv2.fitEllipse). Die große Halbachse ist auch bei schräg stehender
     Hantelachse der wahre Scheibenradius (Seitenansicht, schwache Perspektive).
  3. Plausibilität: Kantenabdeckung des Umfangs, Nähe zu den Handgelenken
     (Pose), Abstand zur Vorhersage des Kalman-Filters.
  4. Verfolgung: Kalman-Filter mit konstanter Geschwindigkeit über die echten
     Bildzeitpunkte, danach Rauch-Tung-Striebel-Glättung (zweiseitig, ohne
     Phasenverschiebung).
  5. Pixel -> Meter über den bekannten Scheibendurchmesser (Standard 0,45 m,
     einstellbar). Der Maßstab gilt in der Ebene der Scheibe.

Optional kann ein feinjustiertes ONNX-Modell (siehe training/) die Kandidaten
liefern; Verfeinerung, Plausibilität und Verfolgung bleiben gleich.
"""

from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

from . import halpe as H


@dataclass
class HantelOptionen:
    scheibe_m: float = 0.45          # Wettkampfscheibe
    koerpergroesse_m: float = 1.75   # nur für den Suchbereich des Radius
    min_hub_m: float = 0.15          # kleinster Hub, der als Wiederholung zählt
    max_hand_abstand_m: float = 0.6  # Scheibenmitte höchstens so weit von den Handgelenken
    messrauschen_px: float = 1.5
    beschleunigung_ms2: float = 25.0  # Prozessrauschen des Kalman-Filters
    detektor_onnx: str | None = None


# ---------------------------------------------------------------------------
# Erkennung je Bild
# ---------------------------------------------------------------------------

def kandidaten_hough(grau: np.ndarray, r_min: float, r_max: float, roi=None):
    x0, y0 = 0, 0
    bild = grau
    if roi is not None:
        x0, y0, x1, y1 = [int(v) for v in roi]
        x0, y0 = max(x0, 0), max(y0, 0)
        bild = grau[y0:y1, x0:x1]
        if bild.size == 0:
            return []
    weich = cv2.GaussianBlur(bild, (0, 0), 1.5)
    kreise = cv2.HoughCircles(weich, cv2.HOUGH_GRADIENT, dp=1.2, minDist=max(r_min, 8),
                              param1=100, param2=28, minRadius=int(r_min), maxRadius=int(r_max))
    if kreise is None:
        return []
    return [(float(x + x0), float(y + y0), float(r)) for x, y, r in kreise[0][:12]]


def verfeinere(grau: np.ndarray, cx: float, cy: float, r: float, kanten=None):
    """Ellipse durch die Kantenpunkte im Ring 0,75 r .. 1,25 r.
    -> (cx, cy, große Halbachse, kleine Halbachse, Abdeckung 0..1) oder None."""
    h, w = grau.shape
    R = int(1.3 * r) + 3
    x0, y0 = int(max(cx - R, 0)), int(max(cy - R, 0))
    x1, y1 = int(min(cx + R, w)), int(min(cy + R, h))
    if x1 - x0 < 8 or y1 - y0 < 8:
        return None
    if kanten is None:
        ausschnitt = cv2.GaussianBlur(grau[y0:y1, x0:x1], (0, 0), 1.2)
        k = cv2.Canny(ausschnitt, 40, 110)
    else:
        k = kanten[y0:y1, x0:x1]
    ys, xs = np.nonzero(k)
    if len(xs) < 20:
        return None
    xs = xs + x0
    ys = ys + y0
    d = np.hypot(xs - cx, ys - cy)
    m = (d > 0.75 * r) & (d < 1.25 * r)
    if m.sum() < 20:
        return None
    pts = np.stack([xs[m], ys[m]], 1).astype(np.float32)
    try:
        (ex, ey), (a1, a2), _ = cv2.fitEllipse(pts)
    except cv2.error:
        return None
    gross, klein = max(a1, a2) / 2, min(a1, a2) / 2
    if not (0.6 * r < gross < 1.4 * r) or klein < 0.4 * gross:
        return None
    winkel = np.arctan2(pts[:, 1] - ey, pts[:, 0] - ex)
    abdeckung = len(np.unique(np.floor((winkel + np.pi) / (2 * np.pi) * 36))) / 36.0
    return float(ex), float(ey), float(gross), float(klein), float(abdeckung)


class _Kalman:
    """Konstante Geschwindigkeit in x und y, variable Zeitschritte."""

    def __init__(self, q_px, r_px):
        self.q = q_px
        self.r = r_px
        self.x = None
        self.P = None
        self.verlauf = []

    @staticmethod
    def _F(dt):
        F = np.eye(4)
        F[0, 2] = F[1, 3] = dt
        return F

    def _Q(self, dt):
        q = self.q ** 2
        G = np.array([[dt**2 / 2, 0], [0, dt**2 / 2], [dt, 0], [0, dt]])
        return G @ G.T * q

    def vorhersage(self, dt):
        if self.x is None:
            return None, None
        F = self._F(dt)
        x = F @ self.x
        P = F @ self.P @ F.T + self._Q(dt)
        return x, P

    def schritt(self, dt, z):
        """z: Messung (2,) oder None."""
        Hm = np.array([[1, 0, 0, 0], [0, 1, 0, 0]], float)
        if self.x is None:
            if z is None:
                self.verlauf.append(None)
                return
            self.x = np.array([z[0], z[1], 0.0, 0.0])
            self.P = np.diag([self.r**2, self.r**2, 1e6, 1e6])
            self.verlauf.append((dt, self.x.copy(), self.P.copy(), self.x.copy(), self.P.copy()))
            return
        xp, Pp = self.vorhersage(dt)
        if z is not None:
            S = Hm @ Pp @ Hm.T + np.eye(2) * self.r**2
            K = Pp @ Hm.T @ np.linalg.inv(S)
            x = xp + K @ (np.asarray(z) - Hm @ xp)
            P = (np.eye(4) - K @ Hm) @ Pp
        else:
            x, P = xp, Pp
        self.x, self.P = x, P
        self.verlauf.append((dt, xp, Pp, x, P))

    def glaetten(self):
        """Rauch-Tung-Striebel: zweiseitig, ohne Phasenverschiebung."""
        n = len(self.verlauf)
        out = np.full((n, 4), np.nan)
        idx = [i for i, v in enumerate(self.verlauf) if v is not None]
        if not idx:
            return out
        xs = self.verlauf[idx[-1]][3].copy()
        Ps = self.verlauf[idx[-1]][4].copy()
        out[idx[-1]] = xs
        for a, b in zip(idx[::-1][1:], idx[::-1][:-1]):
            _, _, _, xf, Pf = self.verlauf[a]
            dt, xp, Pp, _, _ = self.verlauf[b]
            F = self._F(dt)
            C = Pf @ F.T @ np.linalg.inv(Pp)
            xs = xf + C @ (xs - xp)
            Ps = Pf + C @ (Ps - Pp) @ C.T
            out[a] = xs
        return out


def verfolge_scheibe(t, bilder, opt: HantelOptionen, handgelenke=None, personenkasten=None,
                     r_bereich=None, fortschritt=False):
    """Scheibe in jedem Bild finden und verfolgen.

    bilder: Folge von BGR-Bildern (Generator oder Liste), passend zu t.
    handgelenke: (N, 2, 2) Bildpunkte oder None; personenkasten: (N, 4) oder None.
    -> dict mit roh (N,5: cx, cy, gross, klein, abdeckung), glatt (N,4), Maßstab.
    """
    t = np.asarray(t, float)
    n = len(t)
    roh = np.full((n, 5), np.nan)
    if r_bereich is None:
        if personenkasten is not None and np.isfinite(personenkasten).any():
            hoehe = np.nanmedian(personenkasten[:, 3] - personenkasten[:, 1])
            px_m = hoehe / opt.koerpergroesse_m
            r0 = 0.5 * opt.scheibe_m * px_m
            r_bereich = (0.6 * r0, 1.5 * r0)
    kal = None
    letzte_t = None
    onnx = _OnnxDetektor(opt.detektor_onnx) if opt.detektor_onnx else None
    for i, bild in enumerate(bilder):
        if i >= n:
            break
        grau = cv2.cvtColor(bild, cv2.COLOR_BGR2GRAY) if bild.ndim == 3 else bild
        hgt, wid = grau.shape
        rb = r_bereich or (hgt / 30, hgt / 5)
        if kal is None:
            q = opt.beschleunigung_ms2 * (2 * rb[1] / opt.scheibe_m)
            kal = _Kalman(q, opt.messrauschen_px)
        dt = 0.0 if letzte_t is None else t[i] - letzte_t
        letzte_t = t[i]
        xp, Pp = kal.vorhersage(dt) if kal.x is not None else (None, None)
        roi = None
        if xp is not None:
            spiel = 3 * np.sqrt(max(Pp[0, 0], Pp[1, 1])) + 1.6 * rb[1]
            roi = (xp[0] - spiel, xp[1] - spiel, xp[0] + spiel, xp[1] + spiel)
        if onnx is not None:
            kand = onnx(bild)
        else:
            kand = kandidaten_hough(grau, rb[0], rb[1], roi)
            if not kand and roi is not None:
                kand = kandidaten_hough(grau, rb[0], rb[1], None)
        beste, wert = None, 0.0
        for cx, cy, r in kand:
            v = verfeinere(grau, cx, cy, r)
            if v is None:
                continue
            ex, ey, gross, klein, abd = v
            if not (rb[0] <= gross <= rb[1]):
                continue
            w = abd
            if handgelenke is not None and np.all(np.isfinite(handgelenke[i])):
                hand = np.mean(handgelenke[i], axis=0)
                px_m = 2 * gross / opt.scheibe_m
                dist = np.hypot(ex - hand[0], ey - hand[1]) / px_m
                if dist > opt.max_hand_abstand_m:
                    continue
                w *= np.exp(-(dist / (0.5 * opt.max_hand_abstand_m)) ** 2)
            if xp is not None:
                dm = np.hypot(ex - xp[0], ey - xp[1])
                sig = np.sqrt(max(Pp[0, 0], Pp[1, 1])) + 0.3 * gross
                w *= np.exp(-0.5 * (dm / sig) ** 2)
            if w > wert:
                beste, wert = (ex, ey, gross, klein, abd), w
        if beste is not None and beste[4] >= 0.5:
            roh[i] = beste
            kal.schritt(dt, np.array(beste[:2]))
        else:
            kal.schritt(dt, None)
        if fortschritt and i % 50 == 0:
            print(f"  Scheibe: Bild {i + 1}/{n}", flush=True)
    glatt = kal.glaetten() if kal is not None else np.full((n, 4), np.nan)
    erkannt = np.isfinite(roh[:, 2])
    gefunden = erkannt.copy()
    # Maßstab nur aus ruhigen Bildern: Bewegungsunschärfe zieht die Scheibe
    # in Bewegungsrichtung in die Länge und vergrößert die große Halbachse.
    tempo = np.hypot(glatt[:, 2], glatt[:, 3])
    if gefunden.sum() >= 10 and np.isfinite(tempo[gefunden]).all():
        ruhig = gefunden & (tempo <= np.percentile(tempo[gefunden], 25))
        if ruhig.sum() >= 5:
            gefunden = ruhig
    durchm = 2 * roh[gefunden, 2]
    px_m = float(np.median(durchm) / opt.scheibe_m) if gefunden.any() else float("nan")
    # Maßstabsfehler: Streuung des Durchmessers / Wurzel n, plus 1 px Kantenlage
    if gefunden.sum() > 1:
        rel_zufall = np.std(durchm) / np.median(durchm) / np.sqrt(gefunden.sum())
        rel_kante = 1.0 / np.median(durchm)
        massstab_fehler = float(np.hypot(rel_zufall, rel_kante))
    else:
        massstab_fehler = float("nan")
    return {"t": t, "roh": roh, "glatt": glatt, "pixel_pro_meter": px_m,
            "massstab_fehler_rel": massstab_fehler, "erkannt_anteil": float(erkannt.mean()),
            "radiusbereich_px": rb}


class _OnnxDetektor:
    """Hülle für ein feinjustiertes Modell (training/hantelscheibe_feintuning.py).

    Erwartet ein ONNX mit Eingang 3xHxW oder 1x3xHxW (float, RGB, 0..1) und
    Ausgängen boxes (N,4 xyxy), labels (N), scores (N) – so exportiert
    torchvision (training/hantelscheibe_feintuning.py).
    UNGEPRÜFT: es gibt noch kein trainiertes Modell.
    """

    def __init__(self, pfad):
        import onnxruntime as ort
        self.s = ort.InferenceSession(str(pfad), providers=["CPUExecutionProvider"])
        self.name = self.s.get_inputs()[0].name
        self.rang = len(self.s.get_inputs()[0].shape)

    def __call__(self, bild):
        x = np.ascontiguousarray(bild[..., ::-1].astype(np.float32).transpose(2, 0, 1)) / 255.0
        if self.rang == 4:
            x = x[None]
        boxes, labels, scores = self.s.run(None, {self.name: x})[:3]
        out = []
        for b, s in zip(boxes, scores):
            if s < 0.4:
                continue
            cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
            out.append((float(cx), float(cy), float(max(b[2] - b[0], b[3] - b[1]) / 2)))
        return out


# ---------------------------------------------------------------------------
# Auswertung
# ---------------------------------------------------------------------------

def _nulldurchgang(t, v, i):
    """Zeitpunkt des Vorzeichenwechsels von v zwischen i-1 und i (linear)."""
    if i <= 0 or i >= len(v):
        return t[min(max(i, 0), len(t) - 1)]
    a, b = v[i - 1], v[i]
    if not (np.isfinite(a) and np.isfinite(b)) or a == b:
        return t[i]
    return float(t[i - 1] + (t[i] - t[i - 1]) * a / (a - b))


def werte_hantel(verfolgung: dict, opt: HantelOptionen) -> dict:
    """Wiederholungen, mittlere konzentrische Geschwindigkeit, seitliche Abweichung."""
    from scipy.signal import find_peaks
    t = verfolgung["t"]
    g = verfolgung["glatt"]
    px_m = verfolgung["pixel_pro_meter"]
    if not np.isfinite(px_m):
        return {"fehler": "Scheibe nicht gefunden."}
    x = g[:, 0] / px_m
    y = -g[:, 1] / px_m              # oben positiv
    vy = -g[:, 3] / px_m
    gut = np.isfinite(y)
    if gut.sum() < 10:
        return {"fehler": "Scheibe in zu wenigen Bildern gefunden."}
    yi = np.interp(np.arange(len(y)), np.where(gut)[0], y[gut])
    unten, _ = find_peaks(-yi, prominence=opt.min_hub_m)
    oben, _ = find_peaks(yi, prominence=opt.min_hub_m)
    # Start oben am Anfang (Kniebeuge) bzw. unten (Kreuzheben): Randpunkte zulassen
    wdh = []
    for u in unten:
        nach = oben[oben > u]
        naechstes_unten = unten[unten > u]
        if len(nach):
            o = nach[0]
        else:
            # letzter Hub: höchster Punkt bis zum Ende (oder bis zum nächsten unteren Punkt)
            ende = naechstes_unten[0] if len(naechstes_unten) else len(yi)
            o = u + int(np.argmax(yi[u:ende]))
            if yi[o] - yi[u] < opt.min_hub_m:
                continue
        # konzentrische Phase: um die höchste Aufwärtsgeschwindigkeit herum die
        # nächsten Nulldurchgänge davor und danach. (Vom oberen Umkehrpunkt aus
        # rückwärts zu suchen, fände in einer Pause oben einen Rausch-Nulldurchgang.)
        ip = u + int(np.nanargmax(vy[u:o + 1]))
        i0 = ip
        while i0 - 1 >= u and vy[i0 - 1] > 0:
            i0 -= 1
        i1 = ip
        while i1 + 1 < len(vy) and vy[i1 + 1] > 0:
            i1 += 1
        ts = _nulldurchgang(t, vy, i0)
        te = _nulldurchgang(t, vy, i1 + 1)
        if te <= ts:
            ts, te = t[u], t[o]
        ys, ye = np.interp(ts, t, yi), np.interp(te, t, yi)
        vor = oben[oben < u]
        ia = vor[-1] if len(vor) else 0
        abschnitt = slice(ia, o + 1)
        konz = slice(u, o + 1)
        xb = x[u]
        wdh.append({
            "nr": len(wdh) + 1,
            "start_konz_s": float(ts), "ende_konz_s": float(te),
            "weg_m": float(ye - ys),
            "mittlere_konz_geschw_ms": float((ye - ys) / (te - ts)),
            "spitzen_geschw_ms": float(np.nanmax(vy[konz])),
            "seitlich_spanne_cm": float(100 * (np.nanmax(x[abschnitt]) - np.nanmin(x[abschnitt]))),
            "seitlich_max_abweichung_konz_cm": float(100 * np.nanmax(np.abs(x[konz] - xb))),
        })
    return {"wiederholungen": wdh, "pixel_pro_meter": px_m,
            "massstab_fehler_rel": verfolgung["massstab_fehler_rel"],
            "erkannt_anteil": verfolgung["erkannt_anteil"],
            "x_m": x, "y_m": y, "vy_ms": vy}


def handgelenke_aus_pose(punkte: np.ndarray, zuversicht: np.ndarray, min_zuv=0.4):
    hg = punkte[:, [H.HANDGELENK["L"], H.HANDGELENK["R"]]].copy()
    hg[zuversicht[:, [H.HANDGELENK["L"], H.HANDGELENK["R"]]] < min_zuv] = np.nan
    return hg
