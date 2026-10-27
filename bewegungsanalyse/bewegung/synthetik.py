"""Künstliche Figuren mit bekannter Wahrheit (Schritt 4 der Vorgabe).

Drei Erzeuger:
  * `kuenstlicher_laeufer`  – Halpe26-Punktfolgen eines Läufers in Seitenansicht
  * `kuenstlicher_sprung`   – Punktfolgen eines Strecksprungs
  * `kuenstliche_hantel`    – gerenderte Bilder einer Hantelscheibe mit Weg

Die Störungen entsprechen dem, was ein echtes Video mitbringt: Kamera zieht mit
und kippt, Rauschen auf jedem Punkt (Größe wählbar, Fußpunkte stärker),
einzelne Ausreißer, vertauschte Fußpunkte, Phasenlage zwischen den Bildern.

Was dieses Modell NICHT prüfen kann (ehrlich, vgl. Vorgabe Schritt 4):
Wie der Fuß kurz vor dem Aufsatz bewegt wird (Zurückziehen, Annähern, Drehen),
steht hier so, wie es hineingeschrieben wurde. Davon hängt ab, wie gut die
Aufsatzerkennung im echten Video trifft. Die Anflugwerte werden deshalb je
Durchlauf zufällig in einem breiten Bereich gezogen, statt einen Wert zu
wählen, bei dem die eigene Erkennung gut aussieht – das ersetzt aber keinen
Abgleich mit einem Referenzsystem.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from . import halpe as H


# ---------------------------------------------------------------------------
# Läufer
# ---------------------------------------------------------------------------

@dataclass
class LaeuferParameter:
    schritte_pro_min: float = 170.0
    aufsatzwinkel: float = 12.0          # Grad, Altman & Davis (positiv = Ferse)
    rumpfneigung: float = 6.0            # Grad nach vorn
    tempo: float = 3.4                   # m/s
    kontaktanteil: float = 0.68          # Bodenkontakt / Schrittzeit
    ueberschritt: float = 0.16           # Ferse vor Hüfte beim Aufsatz, m
    anflug_vy: float = -0.8              # Fersengeschwindigkeit senkrecht beim Aufsatz, m/s
    anflug_vx: float = 0.3               # Fersengeschwindigkeit waagerecht (Welt) beim Aufsatz, m/s
    anflug_drehung: float = 20.0         # Fußwinkel-Änderung kurz vor Aufsatz, Grad/s
    fersenversatz: float = 0.0           # Fersen-Keypoint über der Sohle, m (Schuhsprengung)
    dauer: float = 8.0                   # s
    bildrate: float = 60.0
    phase: float = 0.0                   # Versatz des ersten Bildes, s
    vfr_zittern: float = 0.0             # Anteil Bildabstand, zufälliges Zittern der PTS
    richtung: int = 1                    # +1 nach rechts, -1 nach links im Bild
    pixel_pro_meter: float = 420.0
    bildgroesse: tuple = (1920, 1080)    # Breite, Höhe
    kamera_mitziehen: bool = True
    kamera_kipp: float = 4.4             # Grad
    kamera_kipp_drift: float = 0.5       # Grad/s
    kamera_drift_y: float = 40.0         # px/s senkrecht
    rauschen_px: float = 3.0             # Standardabweichung je Punkt
    rauschen_fuss_faktor: float = 1.5
    ausreisser_anteil: float = 0.0       # Anteil Bilder mit einem Sprung-Ausreißer
    tausch_anteil: float = 0.0           # Anteil Bilder mit vertauschten Fußpunkten
    seed: int = 0


@dataclass
class LaeuferDaten:
    t: np.ndarray                 # (N,)
    punkte: np.ndarray            # (N, 26, 2) Bildkoordinaten
    zuversicht: np.ndarray        # (N, 26)
    wahr: dict = field(default_factory=dict)
    getauscht: np.ndarray | None = None


L_OBER = 0.46
L_UNTER = 0.46
FUSS = 0.26
KNOECHEL_IM_FUSS = np.array([0.07, 0.08])


def _rot(v, w_grad):
    w = np.deg2rad(w_grad)
    c, s = np.cos(w), np.sin(w)
    v = np.asarray(v, float)
    return np.stack([c * v[..., 0] - s * v[..., 1], s * v[..., 0] + c * v[..., 1]], -1)


def _hermite(s, p0, v0, p1, v1, dauer):
    h00 = 2 * s**3 - 3 * s**2 + 1
    h10 = s**3 - 2 * s**2 + s
    h01 = -2 * s**3 + 3 * s**2
    h11 = s**3 - s**2
    return h00 * p0 + h10 * dauer * v0 + h01 * p1 + h11 * dauer * v1


class _Fussbahn:
    """Fußlage (Ferse auf der Sohle, Fußwinkel) eines Beins über die Zeit."""

    def __init__(self, p: LaeuferParameter, t_ic0: float, hueft_x):
        self.p = p
        self.T = 60.0 / p.schritte_pro_min
        self.periode = 2 * self.T
        self.tc = p.kontaktanteil * self.T
        self.t_ic0 = t_ic0
        self.hueft_x = hueft_x
        self.t_ferse_ab = 0.55 * self.tc
        self.t_flach = 0.18 * self.tc

    def _stand(self, k, tau):
        """Lage im Bodenkontakt k, tau Sekunden nach dem Aufsatz."""
        p = self.p
        a = p.aufsatzwinkel
        x_ic = self.hueft_x(self.t_ic0 + k * self.periode) + p.ueberschritt
        if tau < self.t_flach:
            s = tau / self.t_flach
            phi = a * (1 - s) ** 2
        elif tau < self.t_ferse_ab:
            phi = 0.0
        else:
            s = (tau - self.t_ferse_ab) / (self.tc - self.t_ferse_ab)
            phi = -55.0 * s ** 2
        if a >= 0:
            # Drehpunkt Ferse bis flach; danach Zehe
            ferse_flach = np.array([x_ic, 0.0])
        else:
            # Vorfuß: Zehe ist Drehpunkt, Ferse senkt sich
            ferse_flach = np.array([x_ic, 0.0])
        zehe_flach = ferse_flach + np.array([FUSS, 0.0])
        if tau < self.t_flach and a < 0:
            ferse = zehe_flach - _rot(np.array([FUSS, 0.0]), phi)
        elif tau >= self.t_ferse_ab:
            ferse = zehe_flach - _rot(np.array([FUSS, 0.0]), phi)
        else:
            ferse = ferse_flach
        return ferse, phi

    def lage(self, t):
        """(Ferse auf Sohle (2,), Fußwinkel Grad, im_kontakt)"""
        rel = t - self.t_ic0
        k = int(np.floor(rel / self.periode))
        tau = rel - k * self.periode
        if tau < self.tc:
            f, phi = self._stand(k, tau)
            return f, phi, True
        # Schwung zwischen Abdruck k und Aufsatz k+1
        d = self.periode - self.tc
        s = (tau - self.tc) / d
        eps = 1e-4
        f0, phi0 = self._stand(k, self.tc)
        f0e, phi0e = self._stand(k, self.tc - eps)
        v0 = (f0 - f0e) / eps
        w0 = (phi0 - phi0e) / eps
        f1, phi1 = self._stand(k + 1, 0.0)
        v1 = np.array([self.p.anflug_vx, self.p.anflug_vy])
        w1 = self.p.anflug_drehung
        f = _hermite(s, f0, v0, f1, v1, d)
        # Fußwinkel im Schwung: ohne die Drehrate des Abdrucks fortzuschreiben
        # (sonst schwingt der Fuß unnatürlich weit nach unten durch)
        phi = _hermite(s, phi0, 0.0, phi1, w1, d)
        f = f + np.array([0.0, 0.10 * np.sin(np.pi * s) ** 2])
        return f, float(phi), False


def _fusspunkte(ferse_sohle, phi, fersenversatz):
    """Keypoints Ferse, Großzehe, Kleinzehe, Knöchel aus Ferse+Winkel (Welt, m)."""
    fe = ferse_sohle + _rot(np.array([0.0, fersenversatz]), phi)
    gz = ferse_sohle + _rot(np.array([FUSS, 0.0]), phi)
    kz = ferse_sohle + _rot(np.array([0.82 * FUSS, 0.0]), phi)
    kn = ferse_sohle + _rot(KNOECHEL_IM_FUSS, phi)
    return fe, gz, kz, kn


def _knie(huefte, knoechel):
    d_vec = knoechel - huefte
    d = np.linalg.norm(d_vec)
    u = d_vec / d
    vor = np.array([-u[1], u[0]])  # u nach unten -> vor zeigt nach vorn
    if vor[0] < 0:
        vor = -vor
    if d >= L_OBER + L_UNTER:
        return huefte + u * L_OBER
    a = (L_OBER**2 - L_UNTER**2 + d**2) / (2 * d)
    h = np.sqrt(max(L_OBER**2 - a**2, 0.0))
    return huefte + a * u + h * vor


def laeufer_welt(p: LaeuferParameter, t: np.ndarray):
    """Punkte in Weltkoordinaten (m, vorn/oben) und Kontaktzustand je Bein."""
    T = 60.0 / p.schritte_pro_min
    tc = p.kontaktanteil * T

    def hueft_x(tt):
        return p.tempo * tt

    t_ic = {"L": 0.05, "R": 0.05 + T}
    bahn = {s: _Fussbahn(p, t_ic[s], hueft_x) for s in ("L", "R")}
    N = len(t)
    P = np.zeros((N, H.ANZAHL, 2))
    kontakt = {s: np.zeros(N, bool) for s in ("L", "R")}
    for i, ti in enumerate(t):
        # Hüfte tiefster Punkt in der Mitte jedes Bodenkontakts
        t_mitte = t_ic["L"] + 0.5 * tc
        hy = 0.97 - 0.025 * np.cos(2 * np.pi * (ti - t_mitte) / T)
        hu = np.array([hueft_x(ti), hy])
        P[i, H.HUEFTMITTE] = hu
        P[i, H.HUEFTE["L"]] = hu + np.array([0.005, 0.0])
        P[i, H.HUEFTE["R"]] = hu - np.array([0.005, 0.0])
        for s in ("L", "R"):
            f, phi, kon = bahn[s].lage(ti)
            kontakt[s][i] = kon
            fe, gz, kz, kn = _fusspunkte(f, phi, p.fersenversatz)
            P[i, H.FERSE[s]] = fe
            P[i, H.GROSSZEHE[s]] = gz
            P[i, H.KLEINZEHE[s]] = kz
            P[i, H.KNOECHEL[s]] = kn
            P[i, H.KNIE[s]] = _knie(hu, kn)
        lam = p.rumpfneigung
        hals = hu + _rot(np.array([0.0, 0.52]), -lam)
        P[i, H.HALS] = hals
        P[i, H.KOPF] = hals + _rot(np.array([0.0, 0.22]), -lam)
        P[i, H.NASE] = hals + _rot(np.array([0.10, 0.14]), -lam)
        P[i, 1] = P[i, H.NASE] + np.array([-0.02, 0.03])
        P[i, 2] = P[i, 1]
        P[i, 3] = P[i, H.NASE] + np.array([-0.09, 0.02])
        P[i, 4] = P[i, 3]
        for s, ph in (("L", 0.0), ("R", np.pi)):
            sch = hals + np.array([0.0, -0.03])
            arm = 25 * np.sin(2 * np.pi * (ti - t_ic["L"]) / (2 * T) + ph)
            ell = sch + _rot(np.array([0.0, -0.28]), arm)
            hg = ell + _rot(np.array([0.24, 0.0]), arm + 10)
            P[i, H.SCHULTER[s]] = sch
            P[i, H.ELLBOGEN[s]] = ell
            P[i, H.HANDGELENK[s]] = hg
    return P, kontakt, t_ic, bahn


def _wahre_aufsaetze(p: LaeuferParameter, t_ic: dict, t0: float, t1: float):
    T = 60.0 / p.schritte_pro_min
    out = []
    for s in ("L", "R"):
        k = int(np.ceil((t0 - t_ic[s]) / (2 * T)))
        while True:
            tt = t_ic[s] + k * 2 * T
            if tt > t1:
                break
            if tt >= t0:
                out.append((tt, s))
            k += 1
    out.sort()
    return out


def kuenstlicher_laeufer(p: LaeuferParameter) -> LaeuferDaten:
    rng = np.random.default_rng(p.seed)
    n = int(p.dauer * p.bildrate)
    t = p.phase + np.arange(n) / p.bildrate
    if p.vfr_zittern > 0:
        t = t + rng.uniform(-p.vfr_zittern, p.vfr_zittern, n) / p.bildrate
        t = np.sort(t)
    W, Hh = p.bildgroesse
    Pw, kontakt, t_ic, bahn = laeufer_welt(p, t)

    # Kamera: zieht mit (mit Verzögerung) oder steht; kippt; driftet
    if p.kamera_mitziehen:
        cam_x = p.tempo * t - 0.15 * np.sin(2 * np.pi * 0.3 * t)
    else:
        cam_x = np.full_like(t, p.tempo * p.dauer / 2)
    kipp = p.kamera_kipp + p.kamera_kipp_drift * (t - t[0])
    rel = Pw - np.stack([cam_x, np.full_like(t, 0.9)], -1)[:, None, :]
    rel = np.stack([_rot(rel[i], kipp[i]) for i in range(len(t))])
    x = W / 2 + p.richtung * p.pixel_pro_meter * rel[..., 0]
    y = Hh * 0.55 - p.pixel_pro_meter * rel[..., 1] + p.kamera_drift_y * (t - t[0])[:, None]
    bild = np.stack([x, y], -1)

    # Wahrheit aus den rauschfreien Punkten
    wahr = _wahrheit(p, t_ic, bahn, kipp_bei=lambda tt: p.kamera_kipp + p.kamera_kipp_drift * (tt - t[0]),
                     t0=t[0], t1=t[-1])

    # Rauschen
    sig = np.full(H.ANZAHL, p.rauschen_px)
    for s in ("L", "R"):
        for j in H.FUSSPUNKTE[s]:
            sig[j] *= p.rauschen_fuss_faktor
    bild = bild + rng.normal(0, 1, bild.shape) * sig[None, :, None]
    zuv = np.full((len(t), H.ANZAHL), 0.9)
    zuv += rng.uniform(-0.05, 0.05, zuv.shape)

    if p.ausreisser_anteil > 0:
        m = rng.random(len(t)) < p.ausreisser_anteil
        for i in np.where(m)[0]:
            j = rng.integers(0, H.ANZAHL)
            bild[i, j] += rng.normal(0, 40, 2)

    getauscht = np.zeros(len(t), bool)
    if p.tausch_anteil > 0:
        getauscht = rng.random(len(t)) < p.tausch_anteil
        for i in np.where(getauscht)[0]:
            for a, b in zip(H.FUSSPUNKTE["L"], H.FUSSPUNKTE["R"]):
                bild[i, [a, b]] = bild[i, [b, a]]
    return LaeuferDaten(t=t, punkte=bild, zuversicht=zuv, wahr=wahr, getauscht=getauscht)


def _wahrheit(p, t_ic, bahn, kipp_bei, t0, t1):
    T = 60.0 / p.schritte_pro_min
    aufs = _wahre_aufsaetze(p, t_ic, t0, t1)
    versatz = np.degrees(np.arctan2(p.fersenversatz, FUSS))
    schritte = []
    for tt, s in aufs:
        Pw, _, _, _ = laeufer_welt(p, np.array([tt]))
        P = Pw[0]
        g = np.array([1.0, 0.0])
        from . import geometrie as G
        fuss = 0.5 * (P[H.GROSSZEHE[s]] + P[H.KLEINZEHE[s]]) - P[H.FERSE[s]]
        schritte.append({
            "t": tt,
            "seite": s,
            "fuss_gegen_boden": float(G.winkel_gegen_boden(fuss, g)),
            # Fußlinie flach: Winkel = -versatz -> Altman & Davis = Aufsatz - flach
            "aufsatzwinkel": float(G.winkel_gegen_boden(fuss, g) + versatz_fusslinie(p)),
            "schienbein": float(G.winkel_gegen_senkrechte_nach_unten(P[H.KNOECHEL[s]] - P[H.KNIE[s]], g)),
            "kniebeugung": float(G.beugung(P[H.HUEFTE[s]], P[H.KNIE[s]], P[H.KNOECHEL[s]])),
            "knoechel_vor_huefte": float(
                (P[H.KNOECHEL[s]][0] - P[H.HUEFTE[s]][0])
                / (np.linalg.norm(P[H.HUEFTE[s]] - P[H.KNIE[s]]) + np.linalg.norm(P[H.KNIE[s]] - P[H.KNOECHEL[s]]))
            ),
            "bodenwinkel_bild": float(kipp_bei(tt)),
        })
    return {
        "schritte_pro_min": p.schritte_pro_min,
        "rumpfneigung": p.rumpfneigung,
        "aufsaetze": schritte,
        "schrittzeit": T,
        "kontaktzeit": p.kontaktanteil * T,
        "fersenversatz_grad": float(versatz),
    }


def versatz_fusslinie(p: LaeuferParameter) -> float:
    """Winkel der Fußlinie (Ferse-Keypoint->Zehen) im flachen Stand gegen den Boden,
    mit umgekehrtem Vorzeichen (also der Betrag, um den die Linie nach unten zeigt)."""
    return float(np.degrees(np.arctan2(p.fersenversatz, FUSS * 0.91)))


# ---------------------------------------------------------------------------
# Sprung
# ---------------------------------------------------------------------------

@dataclass
class SprungParameter:
    flugzeit: float = 0.50       # s (wahr)
    bildrate: float = 240.0
    phase: float = 0.0
    pixel_pro_meter: float = 400.0
    rauschen_px: float = 2.0
    kamera_kipp: float = 2.0     # Grad; Stativ, aber nicht waagerecht
    seed: int = 0


def kuenstlicher_sprung(p: SprungParameter) -> LaeuferDaten:
    """Strecksprung: Stand, Ausholen, Fersen heben, Zehen verlassen den Boden,
    ballistischer Flug, Landung auf den Zehen, Fersen senken sich."""
    rng = np.random.default_rng(p.seed)
    g = 9.81
    t_ab = 1.2
    t_land = t_ab + p.flugzeit
    dauer = t_land + 1.0
    n = int(dauer * p.bildrate)
    t = p.phase + np.arange(n) / p.bildrate
    v0 = g * p.flugzeit / 2
    Pw = np.zeros((n, H.ANZAHL, 2))
    for i, ti in enumerate(t):
        # Zehenhöhe (tiefster Fußpunkt) und Fußwinkel
        if ti < t_ab - 0.15:
            zh, phi = 0.0, 0.0
        elif ti < t_ab:
            s = (ti - (t_ab - 0.15)) / 0.15
            zh, phi = 0.0, -40.0 * s**2
        elif ti < t_land:
            tau = ti - t_ab
            zh = v0 * tau - 0.5 * g * tau**2
            phi = -40.0
        elif ti < t_land + 0.08:
            s = (ti - t_land) / 0.08
            zh, phi = 0.0, -40.0 * (1 - s) ** 2
        else:
            zh, phi = 0.0, 0.0
        for s_, dx in (("L", 0.0), ("R", 0.02)):
            zehe = np.array([0.3 + dx, zh])
            ferse = zehe - _rot(np.array([FUSS, 0.0]), phi)
            Pw[i, H.FERSE[s_]] = ferse
            Pw[i, H.GROSSZEHE[s_]] = zehe
            Pw[i, H.KLEINZEHE[s_]] = ferse + _rot(np.array([0.82 * FUSS, 0.0]), phi)
            Pw[i, H.KNOECHEL[s_]] = ferse + _rot(KNOECHEL_IM_FUSS, phi)
            hu = np.array([0.15, 0.95 + zh + 0.08 * (phi / -40.0)])
            Pw[i, H.KNIE[s_]] = _knie(hu, Pw[i, H.KNOECHEL[s_]])
            Pw[i, H.HUEFTE[s_]] = hu
        Pw[i, H.HUEFTMITTE] = Pw[i, H.HUEFTE["L"]]
        Pw[i, H.HALS] = Pw[i, H.HUEFTMITTE] + np.array([0.02, 0.52])
        Pw[i, H.NASE] = Pw[i, H.HALS] + np.array([0.1, 0.14])
        Pw[i, H.KOPF] = Pw[i, H.HALS] + np.array([0.0, 0.22])
        for s_ in ("L", "R"):
            Pw[i, H.SCHULTER[s_]] = Pw[i, H.HALS]
            Pw[i, H.ELLBOGEN[s_]] = Pw[i, H.HALS] + np.array([0.0, -0.28])
            Pw[i, H.HANDGELENK[s_]] = Pw[i, H.HALS] + np.array([0.1, -0.5])
    W, Hh = 1080, 1920
    rel = _rot(Pw - np.array([0.3, 0.9]), p.kamera_kipp)
    bild = np.stack([W / 2 + p.pixel_pro_meter * rel[..., 0],
                     Hh * 0.55 - p.pixel_pro_meter * rel[..., 1]], -1)
    bild = bild + rng.normal(0, p.rauschen_px, bild.shape)
    zuv = np.full((n, H.ANZAHL), 0.9)
    wahr = {"flugzeit": p.flugzeit, "absprung": t_ab, "landung": t_land,
            "sprunghoehe": g * p.flugzeit**2 / 8}
    return LaeuferDaten(t=t, punkte=bild, zuversicht=zuv, wahr=wahr)


# ---------------------------------------------------------------------------
# Hantel (gerenderte Bilder)
# ---------------------------------------------------------------------------

@dataclass
class HantelParameter:
    wiederholungen: int = 4
    weg: float = 0.55                 # m, Bewegungsumfang
    konz_dauer: tuple = (0.7, 0.8, 0.95, 1.15)   # s je Wiederholung (Ermüdung)
    exz_dauer: float = 1.2
    pause: float = 0.5
    seitlich_amp: float = 0.03        # m, horizontale Abweichung
    scheibe: float = 0.45             # m Durchmesser
    pixel_pro_meter: float = 300.0
    bildgroesse: tuple = (1280, 720)
    bildrate: float = 60.0
    phase: float = 0.0
    neigung_scheibe: float = 15.0     # Grad, Drehung der Hantelachse zur Kamera (Ellipse)
    bildrauschen: float = 6.0
    bewegungsunschaerfe: bool = True
    stoerkreis: bool = True           # zweite Scheibe im Hintergrund
    seed: int = 0


def hantel_bahn(p: HantelParameter, t: np.ndarray):
    """Scheibenmitte (m, oben positiv) und Wahrheit je Wiederholung."""
    y = np.zeros_like(t)
    x = np.zeros_like(t)
    wdh = []
    t0 = 0.6
    oben = 1.4
    kd = list(p.konz_dauer) + [p.konz_dauer[-1]] * max(0, p.wiederholungen - len(p.konz_dauer))
    for k in range(p.wiederholungen):
        ta = t0
        tb = ta + p.exz_dauer
        tcn = tb + kd[k]
        m_e = (t >= ta) & (t < tb)
        m_c = (t >= tb) & (t < tcn)
        s_e = (t[m_e] - ta) / p.exz_dauer
        s_c = (t[m_c] - tb) / kd[k]
        y[m_e] = -p.weg * (1 - np.cos(np.pi * s_e)) / 2
        y[m_c] = -p.weg * (1 + np.cos(np.pi * s_c)) / 2
        x[m_e] = p.seitlich_amp * np.sin(np.pi * s_e)
        x[m_c] = -p.seitlich_amp * 0.6 * np.sin(np.pi * s_c)
        wdh.append({"start_konz": tb, "ende_konz": tcn,
                    "mittlere_konz_geschw": p.weg / kd[k],
                    "spitzen_geschw": p.weg * np.pi / (2 * kd[k]),
                    "weg": p.weg,
                    "seitlich_spanne": p.seitlich_amp * 1.6 if p.seitlich_amp else 0.0})
        t0 = tcn + p.pause
    return x, y + oben, wdh, t0


def kuenstliche_hantel(p: HantelParameter):
    """Erzeugt (t, Bilder-Generator, Handgelenke (N,2,2) Bild, Wahrheit)."""
    import cv2

    rng = np.random.default_rng(p.seed)
    _, _, _, ende = hantel_bahn(p, np.array([0.0]))
    dauer = ende + 0.5
    n = int(dauer * p.bildrate)
    t = p.phase + np.arange(n) / p.bildrate
    x, y, wdh, _ = hantel_bahn(p, t)
    W, Hh = p.bildgroesse
    s = p.pixel_pro_meter
    cx = W * 0.5 + s * x
    cy = Hh * 0.95 - s * y
    r = 0.5 * p.scheibe * s
    # Handgelenke: am Griff, 0,05 m unter der Stange, leicht rauschend
    hand = np.stack([cx + rng.normal(0, 3, n), cy + 0.05 * s + rng.normal(0, 3, n)], -1)
    handgelenke = np.stack([hand, hand + np.array([4.0, 0.0])], 1)
    hintergrund = np.full((Hh, W, 3), 120, np.uint8)
    yy = np.linspace(90, 160, Hh)[:, None]
    hintergrund[:] = np.clip(yy + np.zeros((1, W)), 0, 255).astype(np.uint8)[..., None]
    cv2.rectangle(hintergrund, (0, int(Hh * 0.97)), (W, Hh), (70, 70, 70), -1)
    if p.stoerkreis:
        cv2.circle(hintergrund, (int(W * 0.12), int(Hh * 0.75)), int(r * 0.7), (40, 40, 40), -1)
        cv2.circle(hintergrund, (int(W * 0.12), int(Hh * 0.75)), int(r * 0.12), (160, 160, 160), -1)
    achse_b = np.cos(np.deg2rad(p.neigung_scheibe))

    def bild(i):
        img = hintergrund.copy()
        # Person als grobe Fläche hinter der Scheibe
        cv2.rectangle(img, (int(cx[i] - 60), int(cy[i] - 40)), (int(cx[i] + 60), int(Hh * 0.97)), (95, 85, 80), -1)
        cv2.line(img, (int(cx[i] - 400), int(cy[i])), (int(cx[i] + 10), int(cy[i])), (180, 180, 180), 6)
        mitte = (int(round(cx[i] * 16)), int(round(cy[i] * 16)))
        ach = (int(round(r * achse_b * 16)), int(round(r * 16)))
        cv2.ellipse(img, mitte, ach, 0, 0, 360, (30, 30, 30), -1, cv2.LINE_AA, 4)
        ach2 = (int(round(r * 0.92 * achse_b * 16)), int(round(r * 0.92 * 16)))
        cv2.ellipse(img, mitte, ach2, 0, 0, 360, (55, 55, 60), 3, cv2.LINE_AA, 4)
        ach3 = (int(round(r * 0.12 * achse_b * 16)), int(round(r * 0.12 * 16)))
        cv2.ellipse(img, mitte, ach3, 0, 0, 360, (190, 190, 190), -1, cv2.LINE_AA, 4)
        if p.bewegungsunschaerfe and 0 < i < n - 1:
            v = abs(cy[i + 1] - cy[i - 1]) / 2 * 0.5  # halbe Belichtung
            k = int(max(1, round(v)))
            if k > 1:
                kern = np.zeros((k, k), np.float32)
                kern[:, k // 2] = 1.0 / k
                img = cv2.filter2D(img, -1, kern)
        rausch = rng.normal(0, p.bildrauschen, img.shape)
        return np.clip(img.astype(float) + rausch, 0, 255).astype(np.uint8)

    wahr = {"wiederholungen": wdh, "mitte_px": np.stack([cx, cy], -1),
            "pixel_pro_meter": s, "scheibe": p.scheibe}
    return t, bild, handgelenke, wahr
