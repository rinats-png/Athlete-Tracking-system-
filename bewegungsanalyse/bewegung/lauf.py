"""Laufanalyse: Messkette von Punktfolgen zu Werten je Bodenkontakt.

Eingabe sind die Punkte EINER Person (nach der Personenwahl) über echte
Bildzeitpunkte. Die Kette hält sich an die Vorgabe (WICHTIG 0–6) und an die
Entscheidungen des Auftraggebers vom 27.10.:

  * Richtung aus Nase vor Hals (Ersatz: Zehe vor Ferse), nie aus dem Hüftweg.
  * Fußpunkt-Reparatur über Bahn UND Anatomie, getauscht werden nur Fußpunkte.
  * Grobe Aufsätze beckenrelativ nach Zeni et al. 2008 (Ferse am weitesten vorn).
  * Feiner Aufsatz je Schritt aus der Höhe von Ferse und Zehe über der
    Bodenlinie: Anflug-Gerade über die echten Bildzeitpunkte bis zur Höhe 0,
    also zwischen zwei Bildern. Die Kamerabewegung wird dafür nur lokal aus dem
    stehenden Fuß desselben Schritts genommen (kein Weltsystem, WICHTIG 2).
  * Bodenlinie aus den Kontaktpunkten (Gerade durch die Standpunkte mehrerer
    Schritte), bei mitgezogener Kamera aus der Fußlinie im flachen Stand
    (WICHTIG 3). Nie die Bildkante.
  * Fußaufsatzwinkel nach Altman & Davis 2012: Fußlinie (Ferse -> Mitte aus
    Groß- und Kleinzehe) beim Aufsatz gegen dieselbe Linie im flachen Stand.
    Zusätzlich ausgewiesen: derselbe Winkel gegen die Bodenlinie.
  * Alle Fenster als Anteil der Schrittzeit (WICHTIG 6).
"""

from __future__ import annotations

from dataclasses import dataclass, field, asdict

import numpy as np

from . import geometrie as G
from . import halpe as H
from . import signale as S


@dataclass
class LaufOptionen:
    min_zuversicht_punkt: float = 0.3     # darunter gilt ein Punkt als fehlend
    zuversicht_wertung: float = 0.75      # Kontakte darunter werden nicht gewertet
    aufsatz_methode: str = "anflug"       # "anflug" | "linear" | "glatt"
    hampel_anteil: float = 0.25           # Fensterhalbbreite / Schrittzeit
    luecke_anteil: float = 0.25           # längste überbrückte Lücke / Schrittzeit
    flach_von: float = 0.15               # Suchbereich flacher Stand, Anteil Schrittzeit
    flach_bis: float = 0.55
    flach_breite: float = 0.20
    anflug_anteil: float = 0.15           # Fenster der Anflug-Geraden
    min_bildrate_kontaktzeit: float = 100.0
    fusstausch_reparieren: bool = True    # nur für die Prüfung abschaltbar
    stativ: bool = False                  # Kamera stand fest (Bodenlinie über mehrere Schritte)


# ---------------------------------------------------------------------------
# Hilfen
# ---------------------------------------------------------------------------

def _fussmitte(Q, s):
    return 0.5 * (Q[:, H.GROSSZEHE[s]] + Q[:, H.KLEINZEHE[s]])


def _becken(Q):
    b = Q[:, H.HUEFTMITTE].copy()
    ersatz = 0.5 * (Q[:, H.HUEFTE["L"]] + Q[:, H.HUEFTE["R"]])
    fehlt = ~np.all(np.isfinite(b), axis=1)
    b[fehlt] = ersatz[fehlt]
    return b


def bestimme_richtung(P: np.ndarray, C: np.ndarray) -> tuple[int, dict]:
    """+1 = Bewegung nach rechts im Bild, -1 = nach links.

    Nase steht in Laufrichtung vor dem Hals. Ersatzweise: Zehen stehen vor
    der Ferse. Der Hüftweg durchs Bild wird NICHT benutzt (Kamera zieht mit).
    """
    m = (C[:, H.NASE] > 0.5) & (C[:, H.HALS] > 0.5)
    nase = np.median(P[m, H.NASE, 0] - P[m, H.HALS, 0]) if m.sum() >= 5 else np.nan
    fuss = []
    for s in ("L", "R"):
        mm = (C[:, H.FERSE[s]] > 0.5) & (C[:, H.GROSSZEHE[s]] > 0.5)
        if mm.sum() >= 5:
            fuss.append(np.median(P[mm, H.GROSSZEHE[s], 0] - P[mm, H.FERSE[s], 0]))
    fuss_m = float(np.median(fuss)) if fuss else np.nan
    if np.isfinite(nase) and abs(nase) > 1e-6:
        r = 1 if nase > 0 else -1
        quelle = "Nase vor Hals"
    elif np.isfinite(fuss_m):
        r = 1 if fuss_m > 0 else -1
        quelle = "Zehe vor Ferse"
    else:
        r, quelle = 1, "unbestimmt (rechts angenommen)"
    einig = None
    if np.isfinite(nase) and np.isfinite(fuss_m):
        einig = bool(np.sign(nase) == np.sign(fuss_m))
    return r, {"quelle": quelle, "nase_minus_hals_px": None if not np.isfinite(nase) else float(nase),
               "zehe_minus_ferse_px": None if not np.isfinite(fuss_m) else float(fuss_m),
               "einig": einig}


def oberschenkelwinkel(Q, s):
    v = Q[:, H.KNIE[s]] - Q[:, H.HUEFTE[s]]
    return np.degrees(np.arctan2(v[:, 0], -v[:, 1]))


def repariere_fusspunkte(t: np.ndarray, Q: np.ndarray, gewicht_anatomie: float = 1.0):
    """WICHTIG 1: Fußpunkte (Knöchel, Ferse, Zehen) je Bild links/rechts zuordnen.

    Zwei Zwänge zusammen:
      Bahn     – Lage jedes Fußes aus den zwei letzten (schon zugeordneten)
                 Bildern geradlinig fortgeschrieben, über die echten Zeitabstände
      Anatomie – Unterschenkel (Knie->Knöchel) behält seine gewohnte Länge
    Getauscht werden nur Fußpunkte; Knie und Hüfte bleiben.
    Rückgabe: korrigierte Punkte, bool-Feld „getauscht“ je Bild.
    """
    Q = Q.copy()
    N = len(t)
    fl, fr = H.FUSSPUNKTE["L"], H.FUSSPUNKTE["R"]
    unter = {s: np.linalg.norm(Q[:, H.KNIE[s]] - Q[:, H.KNOECHEL[s]], axis=1) for s in "LR"}
    lref = {s: np.nanmedian(unter[s]) for s in "LR"}
    skala = np.nanmean([lref["L"], lref["R"]])
    getauscht = np.zeros(N, bool)

    def fuss(i, s):
        return Q[i, H.FUSSPUNKTE[s]]

    for i in range(N):
        a_keep = abs(np.linalg.norm(Q[i, H.KNIE["L"]] - Q[i, fl[0]]) - lref["L"]) + \
            abs(np.linalg.norm(Q[i, H.KNIE["R"]] - Q[i, fr[0]]) - lref["R"])
        a_swap = abs(np.linalg.norm(Q[i, H.KNIE["L"]] - Q[i, fr[0]]) - lref["L"]) + \
            abs(np.linalg.norm(Q[i, H.KNIE["R"]] - Q[i, fl[0]]) - lref["R"])
        if not np.isfinite(a_keep):
            a_keep = 0.0
        if not np.isfinite(a_swap):
            a_swap = 0.0
        b_keep = b_swap = 0.0
        if i >= 2:
            dt1 = t[i] - t[i - 1]
            dt0 = t[i - 1] - t[i - 2]
            vor = {}
            for s in "LR":
                p1, p0 = fuss(i - 1, s), fuss(i - 2, s)
                vor[s] = p1 + (p1 - p0) * (dt1 / dt0)
            def abw(pa, pb):
                d = np.linalg.norm(pa - pb, axis=1)
                d = d[np.isfinite(d)]
                return float(d.mean()) if len(d) else 0.0
            b_keep = abw(fuss(i, "L"), vor["L"]) + abw(fuss(i, "R"), vor["R"])
            b_swap = abw(fuss(i, "R"), vor["L"]) + abw(fuss(i, "L"), vor["R"])
        k_keep = b_keep / skala + gewicht_anatomie * a_keep / skala
        k_swap = b_swap / skala + gewicht_anatomie * a_swap / skala
        if k_swap < k_keep:
            Q[i, fl], Q[i, fr] = Q[i, fr].copy(), Q[i, fl].copy()
            getauscht[i] = True
    return Q, getauscht


def frequenzpruefung(t, Q, s):
    """Hauptfrequenz Oberschenkel vs. Ferse beckenrelativ (Hz) für Bein s."""
    f_ober = S.hauptfrequenz(t, oberschenkelwinkel(Q, s))
    ferse = Q[:, H.FERSE[s], 0] - _becken(Q)[:, 0]
    f_ferse = S.hauptfrequenz(t, ferse)
    return f_ober, f_ferse


def _maske_und_fuelle(t, Q, C, opt, T):
    Q = Q.copy()
    Q[C < opt.min_zuversicht_punkt] = np.nan
    for j in range(H.ANZAHL):
        for k in range(2):
            y = S.hampel(t, Q[:, j, k], opt.hampel_anteil * T)
            Q[:, j, k] = S.fuelle_luecken(t, y, opt.luecke_anteil * T)
    return Q


def _gerade_fit_null(tt, hh):
    """Zeitpunkt, an dem die Gerade durch (tt, hh) die Höhe 0 erreicht."""
    if len(tt) < 2:
        return np.nan, np.nan
    b, a = np.polyfit(tt - tt[-1], hh, 1)
    if b == 0:
        return np.nan, b
    return tt[-1] - a / b, b


# ---------------------------------------------------------------------------
# Hauptablauf
# ---------------------------------------------------------------------------

def analysiere_lauf(t: np.ndarray, P_bild: np.ndarray, C: np.ndarray,
                    opt: LaufOptionen | None = None,
                    wahre_aufsaetze: list | None = None) -> dict:
    """Misst jeden Bodenkontakt. `wahre_aufsaetze` (Liste (t, Seite)) ersetzt nur
    in der Prüfung die grobe Ereigniserkennung, damit Bodenschätzer und Werte
    allein geprüft werden können."""
    opt = opt or LaufOptionen()
    t = np.asarray(t, float)
    hinweise: list[str] = []
    richtung, richtung_info = bestimme_richtung(P_bild, C)
    Q0 = G.normiere(P_bild, richtung)
    Q0[C < opt.min_zuversicht_punkt] = np.nan

    # vorläufige Schrittzeit aus dem Oberschenkel (von Fußtausch unberührt)
    f_ob = np.nanmedian([S.hauptfrequenz(t, oberschenkelwinkel(Q0, s)) for s in "LR"])
    if not np.isfinite(f_ob) or f_ob <= 0:
        return {"fehler": "Keine Schrittbewegung erkennbar (Oberschenkel schwingt nicht)."}
    T = 1.0 / (2 * f_ob)

    vor = {s: frequenzpruefung(t, Q0, s) for s in "LR"}
    if opt.fusstausch_reparieren:
        Qr, getauscht = repariere_fusspunkte(t, Q0)
    else:
        Qr, getauscht = Q0.copy(), np.zeros(len(t), bool)
    nach = {s: frequenzpruefung(t, Qr, s) for s in "LR"}
    Q = _maske_und_fuelle(t, Qr, C, opt, T)

    f_ferse = np.nanmedian([S.hauptfrequenz(t, Q[:, H.FERSE[s], 0] - _becken(Q)[:, 0]) for s in "LR"])
    if np.isfinite(f_ferse) and abs(f_ferse / f_ob - 1) < 0.25:
        T = 1.0 / (2 * f_ferse)

    becken = _becken(Q)
    bein = {s: np.linalg.norm(Q[:, H.HUEFTE[s]] - Q[:, H.KNIE[s]], axis=1)
            + np.linalg.norm(Q[:, H.KNIE[s]] - Q[:, H.KNOECHEL[s]], axis=1) for s in "LR"}
    beinlaenge = float(np.nanmedian(np.concatenate([bein["L"], bein["R"]])))

    # ---- grobe Aufsätze (Zeni et al. 2008, beckenrelativ) ----------------
    grob = []
    kurven = {}
    for s in "LR":
        ferse_rel = Q[:, H.FERSE[s], 0] - becken[:, 0]
        glatt = S.lokal_polynom(t, ferse_rel, 0.08 * T)
        kurven[s] = {"ferse_rel": ferse_rel, "ferse_rel_glatt": glatt}
        if wahre_aufsaetze is None:
            for i in S.lokale_maxima(t, glatt, 1.4 * T):
                if 0 < i < len(t) - 1:
                    grob.append((S.parabel_scheitel(t[i - 1:i + 2], glatt[i - 1:i + 2])[0], s))
    if wahre_aufsaetze is not None:
        grob = [(float(a), s) for a, s in wahre_aufsaetze]
    grob.sort()

    fussw_roh = {s: G.winkel_gegen_boden(_fussmitte(Q, s) - Q[:, H.FERSE[s]], np.array([1.0, 0.0]))
                 for s in "LR"}

    # ---- Wanderung des stehenden Fußes im Bild (nur für die Höhen) ------
    steht = _steht_maske(t, Q, T)
    rausch_grob = float(np.nanmedian(np.abs(np.diff(Q[:, H.GROSSZEHE["L"], 1], 2)))) / 2.0

    # ---- Startwert der Bodenlinie: häufigster Fußwinkel ------------------
    # Ein Fuß liegt rund ein Drittel der Zeit flach und still; der häufigste
    # Winkel der Fußlinie (beide Füße, gleitend über ±1,5 s) ist deshalb ein
    # guter Startwert für die Bodenrichtung – ohne die Bildkante anzunehmen.
    def startwinkel(tq):
        m = np.abs(t - tq) <= 1.5
        w = np.concatenate([fussw_roh[s][m] for s in "LR"])
        return _modus(w[np.isfinite(w)])

    # ---- Durchgänge: Stand finden -> Bodenlinie -> Stand neu ------------
    schwelle = 0.04 * beinlaenge
    schritte = []
    for t_grob, s in grob:
        bew, fen = _standbewegung(t, Q, s, t_grob, T, steht, rausch_grob)
        sch = {"t_grob": t_grob, "seite": s, "boden_winkel": startwinkel(t_grob),
               "bewegung_winkel": bew, "stand_fenster": fen}
        if _stand_messen(t, Q, sch, T, schwelle, fussw_roh[s], opt):
            schritte.append(sch)
    if len(schritte) < 2:
        return {"fehler": "Zu wenige Bodenkontakte erkannt.", "richtung": richtung}
    # Wanderrichtung über die Nachbarschritte (±3) mitteln: die Kamera dreht
    # langsam, das Rauschen eines einzelnen Schritts nicht
    bew = [x["bewegung_winkel"] for x in schritte]
    for k, sch in enumerate(schritte):
        nb = [b for b in bew[max(0, k - 3):k + 4] if b is not None]
        sch["bewegung_winkel"] = float(np.median(nb)) if len(nb) >= max(2, len(bew[max(0, k - 3):k + 4]) // 2) else None
    _drift_mitteln(schritte)
    # Rauschen und Schwelle aus Durchgang 1, dann den flachen Stand mit der
    # richtigen Schwelle noch einmal suchen (Bodenrichtung = Startwert).
    rest = np.concatenate([x["rest"] for x in schritte if len(x["rest"])] or [np.array([])])
    sigma_fuss = float(np.sqrt(np.mean(rest**2))) if len(rest) else float("nan")
    schwelle = max(3 * sigma_fuss if np.isfinite(sigma_fuss) else 0.0, 0.01 * beinlaenge)
    schritte = [sch for sch in schritte
                if _stand_messen(t, Q, sch, T, schwelle, fussw_roh[sch["seite"]], opt)]
    if len(schritte) < 2:
        return {"fehler": "Zu wenige Bodenkontakte erkannt.", "richtung": richtung}
    # Bodenlinie aus den flachen Ständen; danach Aufsatz und Abdruck mit der
    # Bodenlinie neu – die flachen Fenster bleiben dabei fest. (Würde man sie
    # mitwandern lassen, schaukelt sich ein Fehler auf: falsche Bodenlinie ->
    # Fenster rutscht ins Fersenheben -> Bodenlinie noch schiefer.)
    _drift_mitteln(schritte)
    boden_info = _bodenlinie(schritte, beinlaenge, opt.stativ)
    for sch in schritte:
        sch["flach_fest"] = True
    schritte = [sch for sch in schritte
                if _stand_messen(t, Q, sch, T, schwelle, fussw_roh[sch["seite"]], opt)]
    if len(schritte) < 2:
        return {"fehler": "Zu wenige Bodenkontakte erkannt.", "richtung": richtung}
    for sch in schritte:
        _werte(t, Q, C, sch, T, fussw_roh[sch["seite"]], opt)
    boden_info["rauschen_hoehe_px"] = sigma_fuss
    boden_info["schwelle_px"] = schwelle

    # doppelte Treffer (zwei grobe Maxima auf demselben Kontakt) zusammenlegen
    schritte = _doppelte_entfernen(schritte, T)

    # ---- Schrittfrequenz aus allen Aufsätzen beider Füße ----------------
    tic = np.array(sorted(sch["t_aufsatz"] for sch in schritte if np.isfinite(sch["t_aufsatz"])))
    spm = _schrittfrequenz(grob, tic)

    # ---- kameranahes Bein, Wertung ---------------------------------------
    zuv_bein = {s: float(np.nanmean(C[:, H.BEINPUNKTE[s]])) for s in "LR"}
    nah = max(zuv_bein, key=zuv_bein.get)
    for sch in schritte:
        sch["kameranah"] = sch["seite"] == nah
        sch["gewertet"] = bool(sch["kameranah"] and sch["zuversicht"] >= opt.zuversicht_wertung
                               and np.isfinite(sch["aufsatzwinkel"]))

    bildrate = 1.0 / float(np.median(np.diff(t)))
    ergebnis = {
        "richtung": richtung,
        "richtung_info": richtung_info,
        "schrittzeit_s": T,
        "schrittfrequenz": spm,
        "bildrate": bildrate,
        "beinlaenge_px": beinlaenge,
        "rauschen_fuss_px": sigma_fuss,
        "kameranah": nah,
        "zuversicht_bein": zuv_bein,
        "fusstausch": {
            "bilder_getauscht": int(getauscht.sum()),
            "bilder_gesamt": int(len(t)),
            "vorher_hz": {s: {"oberschenkel": vor[s][0], "ferse": vor[s][1]} for s in "LR"},
            "nachher_hz": {s: {"oberschenkel": nach[s][0], "ferse": nach[s][1]} for s in "LR"},
        },
        "getauscht": getauscht,
        "boden": boden_info,
        "schritte": schritte,
        "kurven": kurven,
        "t": t,
        "punkte_norm": Q,
        "hinweise": hinweise,
        "kontaktzeit_messbar": bildrate >= opt.min_bildrate_kontaktzeit,
    }
    ergebnis["zusammenfassung"] = fasse_zusammen(ergebnis)
    return ergebnis


def _drift_mitteln(schritte):
    """Senkrechte Drift der Standlinie über die Nachbarschritte (±3) mitteln."""
    b = [x.get("drift_lokal", np.nan) for x in schritte]
    for k, sch in enumerate(schritte):
        nb = [v for v in b[max(0, k - 3):k + 4] if np.isfinite(v)]
        if nb:
            sch["drift_gemittelt"] = float(np.median(nb))


def _steht_maske(t, Q, T):
    """Je Bild: welcher Fuß steht (wahrscheinlich)? Der schwingende Fuß ist im
    Bild immer schneller vorn als der stehende – unabhängig davon, ob die
    Kamera steht oder mitzieht."""
    vx = {}
    for s in "LR":
        x = S.lokal_polynom(t, Q[:, H.GROSSZEHE[s], 0], 0.05 * T)
        vx[s] = np.gradient(x, t)
    links = vx["L"] < vx["R"]
    return {"L": links, "R": ~links}


def _standbewegung(t, Q, s, t_grob, T, steht, noise_px):
    """(Richtung, in der der stehende Fuß durchs Bild wandert (Grad) oder None,
        Bildindizes des Standfensters der Großzehe oder None).

    Zieht die Kamera mit, wandert ein Fuß am Boden entlang der Bodenlinie
    durchs Bild. Senkrecht dazu gemessen bleibt seine Höhe im Stand
    konstant – genau das braucht die Höhe für Aufsatz und Abdruck. Steht die
    Kamera, wandert er nicht (None), dann gilt die Bodenlinie.

    Gemessen an der Großzehe (liegt bis zum Abdruck am Boden). Gesucht wird im
    Bereich um den groben Aufsatz das Fenster (0,3 Schrittzeiten), in dem die
    Zehe am geradesten wandert: Am Boden ist ihre Bildbahn eine Gerade, beim
    Absenken oder Abheben nicht.
    """
    m = (t >= t_grob - 0.1 * T) & (t <= t_grob + 0.8 * T) & steht[s]
    j = np.where(m)[0]
    if len(j) < 3:
        return None, None
    p = Q[:, H.GROSSZEHE[s]]
    beste = None
    dt_bild = float(np.median(np.diff(t)))
    breite = max(0.3 * T, 2.2 * dt_bild)          # mindestens drei Bilder
    for a in j:
        w = j[(t[j] >= t[a]) & (t[j] <= t[a] + breite)]
        if len(w) < 3 or t[w[-1]] - t[w[0]] < 0.8 * breite - dt_bild:
            continue
        q = p[w]
        q = q[np.all(np.isfinite(q), axis=1)]
        if len(q) < 3:
            continue
        richt, _, rest = G.gerade_tls(q)
        if beste is None or rest < beste[0]:
            beste = (rest, richt, q, w)
    if beste is None:
        return None, None
    _, richt, q, w = beste
    spanne = float(np.ptp((q - q.mean(0)) @ richt))
    if spanne < 20 * max(noise_px, 1.0):
        return None, w
    return float(np.degrees(np.arctan2(richt[1], richt[0]))), w


def _laufender_median(t, y, halbbreite):
    out = np.full_like(y, np.nan)
    for i, ti in enumerate(t):
        lo = np.searchsorted(t, ti - halbbreite, "left")
        hi = np.searchsorted(t, ti + halbbreite, "right")
        w = y[lo:hi]
        w = w[np.isfinite(w)]
        if len(w):
            out[i] = np.median(w)
    return out


def _doppelte_entfernen(schritte, T):
    aus = []
    for sch in sorted(schritte, key=lambda x: (x["seite"], x["t_aufsatz"] if np.isfinite(x["t_aufsatz"]) else 1e9)):
        if aus and aus[-1]["seite"] == sch["seite"] and np.isfinite(sch["t_aufsatz"]) \
                and abs(aus[-1]["t_aufsatz"] - sch["t_aufsatz"]) < 0.5 * T:
            continue
        aus.append(sch)
    return sorted(aus, key=lambda x: x["t_aufsatz"] if np.isfinite(x["t_aufsatz"]) else 1e9)


def _untere_huelle(tt, y, ordnung=1, durchgaenge=6):
    """Gerade (über die Zeit) entlang der unteren Hülle von y.

    y ist der jeweils tiefste Fußpunkt beider Füße. Im Stand liegt er am
    Boden, im Flug darüber. Eine Gerade durch die unteren Punkte folgt also
    dem Boden im Bild – einschließlich einer gleichmäßigen Drift der Kamera
    und des Rests eines Kameraschwenks – über das kurze Fenster eines Schritts.
    """
    m = np.isfinite(y)
    if m.sum() < 4:
        return np.full_like(y, np.nanmedian(y))
    x = tt - tt.mean()
    for _ in range(durchgaenge):
        k = np.polyfit(x[m], y[m], ordnung)
        r = y - np.polyval(k, x)
        grenze = np.percentile(r[m], 40)
        m_neu = np.isfinite(y) & (r <= grenze)
        if m_neu.sum() < 4:
            break
        m = m_neu
    return np.polyval(np.polyfit(x[m], y[m], ordnung), x)


def _laufendes_perzentil(t, y, halbbreite, q):
    out = np.full_like(y, np.nan)
    for i, ti in enumerate(t):
        lo = np.searchsorted(t, ti - halbbreite, "left")
        hi = np.searchsorted(t, ti + halbbreite, "right")
        w = y[lo:hi]
        w = w[np.isfinite(w)]
        if len(w) >= 3:
            out[i] = np.percentile(w, q)
    return out


def _bodenkontakt_laeufe(h, schwelle, tt=None, max_luecke=0.0):
    """Zusammenhängende Läufe mit h <= schwelle als (start, ende) Indexpaare.
    Kurze Unterbrechungen (Rauschen über der Schwelle, höchstens max_luecke
    Sekunden) werden überbrückt."""
    am_boden = np.isfinite(h) & (h <= schwelle)
    laeufe = []
    i = 0
    while i < len(h):
        if am_boden[i]:
            j = i
            while j + 1 < len(h) and (am_boden[j + 1] or not np.isfinite(h[j + 1])):
                j += 1
            laeufe.append([i, j])
            i = j + 1
        else:
            i += 1
    if tt is not None and max_luecke > 0 and laeufe:
        zus = [laeufe[0]]
        for a, b in laeufe[1:]:
            if tt[a] - tt[zus[-1][1]] <= max_luecke:
                zus[-1][1] = b
            else:
                zus.append([a, b])
        laeufe = zus
    return [tuple(x) for x in laeufe]


def _gelenk_fit(tt, h, a, schwelle, fenster_s, rueckwaerts=True):
    """Knickpunkt-Fit: h = 0 am Boden, davor (bzw. danach) h = v*d mit
    d = Abstand zum Knick. Der Knickzeitpunkt wird zwischen den Bildern auf
    0,25 ms gesucht; benutzt werden die echten Bildzeitpunkte. Das nutzt die
    Höhe UND die Geschwindigkeit des Fußes beim Anflug, ohne eine Schwelle
    als Aufsatz zu nehmen (eine Schwelle läge immer zu früh)."""
    n = len(h)
    dt_bild = float(np.median(np.diff(tt)))
    breite = max(fenster_s, 3.5 * dt_bild)
    # Suchbereich: zwei Bilder vor dem ersten Bodenbild bis 0,1 Schrittzeit
    # danach (zwischen Schwelle und 0 kann der Fuß noch in der Luft sein)
    # Der Fuß kann unter der Schwelle noch in der Luft sein (langsamer
    # Anflug, Rauschen): deshalb reicht der Suchbereich weit hinter das erste
    # Bodenbild (bzw. vor das letzte).
    weit = max(1.5 * fenster_s, 4 * dt_bild)
    if rueckwaerts:
        lo_t, hi_t = tt[max(a - 2, 0)], min(tt[a] + weit, tt[-1])
    else:
        lo_t, hi_t = max(tt[a] - weit, tt[0]), tt[min(a + 2, n - 1)]
    beste = None
    grob_raster = np.arange(lo_t, hi_t + 1e-9, 0.002)
    for durchgang in (0, 1):
        if durchgang == 1:
            if beste is None:
                break
            raster = np.arange(beste[1] - 0.002, beste[1] + 0.002 + 1e-9, 0.00025)
        else:
            raster = grob_raster
        for tk in raster:
            beste = _gelenk_kosten(tt, h, tk, breite, schwelle, rueckwaerts, beste)
    if beste is None:
        return _anflug_null(tt, h, a, schwelle, fenster_s, rueckwaerts)
    return float(beste[1])


def _gelenk_kosten(tt, h, tk, breite, schwelle, rueckwaerts, beste):
    """Fehlerquadratsumme des Knickmodells für einen Knickzeitpunkt tk."""
    if rueckwaerts:
        luft = (tt < tk) & (tt >= tk - breite)
        boden = (tt >= tk) & (tt <= tk + breite)
        d = tk - tt
    else:
        luft = (tt > tk) & (tt <= tk + breite)
        boden = (tt <= tk) & (tt >= tk - breite)
        d = tt - tk
    luft &= np.isfinite(h)
    boden &= np.isfinite(h)
    # Der Luftteil muss wirklich Luft enthalten (sonst „passt“ eine flache
    # Gerade durch lauter Bodenbilder und der Knick rutscht beliebig spät)
    if luft.sum() < 1 or np.sum(h[luft] > schwelle) < 1:
        return beste
    # Gerade durch den Knick (keine Parabel: eine Parabel kann „flach, dann
    # steigend“ nachbilden und den Knick in den Boden- oder Luftteil schieben)
    A = np.stack([d[luft], d[luft] ** 2], 1) if luft.sum() >= 3 else d[luft][:, None]
    koef, *_ = np.linalg.lstsq(A, h[luft], rcond=None)
    if len(koef) == 2 and (koef[1] > 0 or -koef[0] / (2 * koef[1] - 1e-12) < breite):
        A = d[luft][:, None]
        koef, *_ = np.linalg.lstsq(A, h[luft], rcond=None)
    if koef[0] <= 0:
        return beste
    sse = float(np.sum((h[luft] - A @ koef) ** 2) + np.sum(h[boden] ** 2))
    if beste is None or sse < beste[0]:
        beste = (sse, tk)
    return beste


def _stand_messen(t, Q, sch, T, schwelle, fussw, opt):
    """Bodenkontakt eines Schritts bildgenau aus der Höhe von Ferse und Zehe.

    Höhe = Abstand entlang der Höhenrichtung n_h zur Standlinie DIESES Fußes.
    Die Standlinie ist die Lage der Großzehe im Stand (Fenster, in dem sie am
    geradesten wandert), als Gerade über die Zeit: So wird eine langsame
    senkrechte Kameradrift mitgeführt. Ihre Steigung wird über die
    Nachbarschritte gemittelt (die Kamera driftet langsam, das Rauschen eines
    Schritts nicht).
    n_h steht senkrecht auf der Wanderrichtung des stehenden Fußes, wenn die
    Kamera mitzieht, sonst senkrecht auf der Bodenlinie.
    """
    s = sch["seite"]
    g = G.richtung_aus_winkel(sch["boden_winkel"])
    bw_h = sch.get("bewegung_winkel")
    n_h = G.normale(G.richtung_aus_winkel(bw_h if bw_h is not None else sch["boden_winkel"]))
    tg = sch["t_grob"]
    fenster = sch.get("stand_fenster")
    if fenster is None or len(fenster) < 2:
        return False
    lo = np.searchsorted(t, tg - 1.3 * T)
    hi = np.searchsorted(t, tg + 1.6 * T)
    idx = np.arange(lo, hi)
    if len(idx) < 6:
        return False
    tt = t[idx]
    q_f = Q[idx, H.FERSE[s]] @ n_h
    q_z = Q[idx, H.GROSSZEHE[s]] @ n_h
    qw = Q[fenster, H.GROSSZEHE[s]] @ n_h
    tw = t[fenster]
    ok = np.isfinite(qw)
    if ok.sum() < 2:
        return False
    t_ref = float(np.mean(tw[ok]))
    b_lokal = float(np.polyfit(tw[ok] - t_ref, qw[ok], 1)[0]) if ok.sum() >= 3 else 0.0
    sch["drift_lokal"] = b_lokal
    b = sch.get("drift_gemittelt", b_lokal)
    a = float(np.mean(qw[ok] - b * (tw[ok] - t_ref)))
    linie = a + b * (tt - t_ref)
    hz = q_z - linie
    hf = q_f - linie
    # Ferse: eigenes Standniveau (Median der unteren 30 % um den Aufsatz)
    m = (tt >= tg - 0.45 * T) & (tt <= tg + 1.0 * T) & np.isfinite(hf)
    if m.sum() < 3:
        return False
    w = hf[m]
    hf = hf - np.median(w[w <= np.percentile(w, 30)])
    # Bodenkontakt der Zehe: längster Lauf am Boden, der im Suchbereich beginnt
    such = (tt >= tg - 0.45 * T) & (tt <= tg + 0.6 * T)
    kand = []
    for name, h in (("Ferse", hf), ("Zehe", hz)):
        laeufe = [(a, b) for a, b in _bodenkontakt_laeufe(h, schwelle, tt, 0.12 * T) if such[a] and a > 0]
        if not laeufe:
            continue
        # frühester Lauf, der lang genug für einen Bodenkontakt ist (ein kurzer
        # Ausreißer über der Schwelle teilt sonst den Kontakt, und der längere,
        # spätere Teil würde gewählt)
        lang = [ab for ab in laeufe if tt[ab[1]] - tt[ab[0]] >= 0.2 * T]
        a, b = min(lang) if lang else max(laeufe, key=lambda ab: tt[ab[1]] - tt[ab[0]])
        t0 = _gelenk_fit(tt, h, a, schwelle, opt.anflug_anteil * T, rueckwaerts=True)
        kand.append((t0, name, a, b))
    if not kand:
        return False
    t_ic, name, _, _ = min(kand)
    if len(kand) == 2:
        # Setzen Ferse und Zehe (fast) gleichzeitig auf, wäre das Minimum
        # zweier verrauschter Schätzungen systematisch zu früh: dann mitteln.
        dt_bild = float(np.median(np.diff(tt)))
        if abs(kand[0][0] - kand[1][0]) < 1.5 * dt_bild:
            t_ic, name = 0.5 * (kand[0][0] + kand[1][0]), "Ferse und Zehe"
    sch["t_aufsatz"] = float(t_ic)
    sch["aufsatz_punkt"] = name
    # Abdruck: Ende des Bodenlaufs der Zehe
    zk = [k for k in kand if k[1] == "Zehe"]
    t_ab = np.nan
    if zk:
        a, b = zk[0][2], zk[0][3]
        if b < len(tt) - 1:
            t_ab = _gelenk_fit(tt, hz, b, schwelle, opt.anflug_anteil * T, rueckwaerts=False)
    sch["t_abdruck"] = float(t_ab) if np.isfinite(t_ab) else np.nan
    fw = fussw[idx]
    if sch.get("flach_fest"):
        w = np.searchsorted(idx, sch["flach_idx"])
        _hoehen_merken(sch, tt, hf, hz, schwelle, g)
        return True
    # flacher Stand: beide Punkte am Boden, 15–55 % der Schrittzeit nach Aufsatz,
    # Fenster mit der kleinsten Streuung des Fußwinkels (WICHTIG 3)
    beide = np.isfinite(hf) & np.isfinite(hz) & (hf <= schwelle) & (hz <= schwelle) & np.isfinite(fw)
    bereich = (tt >= t_ic + opt.flach_von * T) & (tt <= t_ic + opt.flach_bis * T)
    kandidat = np.where(bereich & beide)[0]
    if len(kandidat) < 2:
        kandidat = np.where(bereich & np.isfinite(fw))[0]
    if len(kandidat) < 2:
        return False
    best = None
    dt_bild = float(np.median(np.diff(tt)))
    for a in kandidat:
        w = kandidat[(tt[kandidat] >= tt[a]) & (tt[kandidat] <= tt[a] + opt.flach_breite * T)]
        # nur volle Fenster: sonst gewinnt bei hoher Bildrate ein zufällig ruhiges Paar
        if len(w) < 2 or tt[w[-1]] - tt[w[0]] < opt.flach_breite * T - 1.5 * dt_bild:
            continue
        sd = float(np.std(fw[w]))
        if best is None or sd < best[0]:
            best = (sd, w)
    if best is None:
        best = (0.0, kandidat[:2])
    w = best[1]
    sch["flach_idx"] = idx[w]
    sch["fusslinie_flach"] = float(np.mean(fw[w]))
    sch["ferse_flach"] = np.mean(Q[idx[w], H.FERSE[s]], axis=0)
    sch["zehe_flach"] = np.mean(_fussmitte(Q[idx[w]], s), axis=0)
    # Rauschen: Höhe von Ferse und Zehe im flachen Stand um ihren Mittelwert
    if len(w) >= 2:
        r = np.concatenate([hf[w] - np.mean(hf[w]), hz[w] - np.mean(hz[w])])
        sch["rest"] = r * np.sqrt(len(w) / (len(w) - 1))
    else:
        sch["rest"] = np.array([])
    _hoehen_merken(sch, tt, hf, hz, schwelle, g)
    return True


def _hoehen_merken(sch, tt, hf, hz, schwelle, g):
    sch["hoehen_t"] = tt
    sch["hoehe_ferse"] = hf
    sch["hoehe_zehe"] = hz
    sch["schwelle_px"] = schwelle
    sch["g"] = g


def _anflug_null(tt, h, a, schwelle, fenster_s, rueckwaerts=True):
    """Zeitpunkt der Höhe 0 zwischen dem letzten Luftbild und dem ersten Bodenbild.

    rueckwaerts=True: a ist das erste Bodenbild, die Gerade liegt durch die
    Luftbilder davor (Anflug). Sonst: a ist das letzte Bodenbild, die Gerade
    liegt durch die Luftbilder danach (Abheben).
    """
    if rueckwaerts:
        luft = [j for j in range(a - 1, -1, -1) if np.isfinite(h[j]) and h[j] > schwelle
                and tt[a - 1] - tt[j] <= fenster_s]
        ta, tb = tt[a - 1], tt[a]
    else:
        luft = [j for j in range(a + 1, len(h)) if np.isfinite(h[j]) and h[j] > schwelle
                and tt[j] - tt[a + 1] <= fenster_s]
        ta, tb = tt[a], tt[a + 1]
    if len(luft) < 2:
        nb = a - 2 if rueckwaerts else a + 2
        if 0 <= nb < len(h) and np.isfinite(h[nb]):
            luft = sorted(set(luft) | {nb, a - 1 if rueckwaerts else a + 1})
    luft = sorted(luft)
    if len(luft) >= 2:
        b, c = np.polyfit(tt[luft] - tt[luft[0]], h[luft], 1)
        if (rueckwaerts and b < 0) or (not rueckwaerts and b > 0):
            t0 = tt[luft[0]] - c / b
            return float(np.clip(t0, ta, tb))
    # Ersatz: lineare Interpolation zwischen den beiden Bildern
    ha = h[a - 1] if rueckwaerts else h[a + 1]
    hb = h[a]
    if np.isfinite(ha) and np.isfinite(hb) and ha > hb:
        w = ha / (ha - min(hb, 0.0))
        return float(ta + w * (tb - ta)) if rueckwaerts else float(tb - w * (tb - ta))
    return float(tb if rueckwaerts else ta)


def _modus(w, breite=2.0):
    """Gipfel der Verteilung (Histogramm 0,25°, Gauß-Glättung `breite` Grad)."""
    if len(w) < 5:
        return 0.0
    w = w[np.abs(w) <= 45]
    if len(w) < 5:
        return 0.0
    kanten = np.arange(-45, 45.25, 0.25)
    h, _ = np.histogram(w, kanten)
    x = np.arange(-4 * breite, 4 * breite + 0.25, 0.25)
    kern = np.exp(-0.5 * (x / breite) ** 2)
    hg = np.convolve(h, kern, mode="same")
    i = int(np.argmax(hg))
    return float(0.5 * (kanten[i] + kanten[i + 1]))


def _bodenlinie(schritte, beinlaenge, stativ=False):
    """Bodenrichtung je Schritt aus den Kontaktpunkten.

    Standard: Linie durch die Kontaktpunkte Ferse und Zehen im flachen Stand
    (WICHTIG 3), als Gerade über die Zeit durch die Nachbarschritte ±3 gelegt –
    so folgt sie einer langsam kippenden Kamera, und das Rauschen einzelner
    Schritte mittelt sich heraus. Unempfindlich gegen jede Kamerabewegung.
    Sie enthält aber den Versatz der Fußlinie (Schuhsprengung, Lage der
    Keypoints an Ferse und Zehe), der in Schienbein- und Rumpfwinkel eingeht.

    Nur mit Stativ (opt.stativ): Gerade durch die Kontaktpunkte MEHRERER
    Schritte (±3), wenn sie weit genug streuen und auf einer Geraden liegen.
    Das ist frei vom Fußlinien-Versatz, wäre aber bei einer Kamera, die sich
    während des Durchlaufs hebt oder senkt, schief – deshalb nicht Standard.
    """
    methoden = []
    neu = []
    ts = np.array([x["t_grob"] for x in schritte])
    for k, sch in enumerate(schritte):
        nb = schritte[max(0, k - 3):k + 4]
        pts = np.array([p for x in nb for p in (x["ferse_flach"], x["zehe_flach"])])
        richt, rest = None, np.inf
        spanne = 0.0
        if len(pts) >= 4:
            richt, _, rest = G.gerade_tls(pts)
            proj = (pts - pts.mean(0)) @ richt
            spanne = float(proj.max() - proj.min())
        if stativ and richt is not None and spanne > 1.2 * beinlaenge and rest < 0.02 * beinlaenge:
            neu.append((float(np.degrees(np.arctan2(richt[1], richt[0]))),
                        "Kontaktpunkte mehrerer Schritte (Stativ)"))
        else:
            tt = ts[max(0, k - 3):k + 4]
            ww = np.array([x["fusslinie_flach"] for x in nb])
            if len(ww) >= 4:
                # robust: Ausreißer (> 3 MAD) weglassen, dann Gerade über die Zeit
                med = np.median(ww)
                mad = 1.4826 * np.median(np.abs(ww - med)) + 1e-6
                m = np.abs(ww - med) <= 3 * mad
                b1, b0 = np.polyfit(tt[m] - sch["t_grob"], ww[m], 1) if m.sum() >= 3 else (0.0, med)
                wert = float(b0)
            else:
                wert = float(np.median(ww))
            neu.append((wert, "Fußlinie im flachen Stand"))
        methoden.append(neu[-1][1])
    for sch, (w, m) in zip(schritte, neu):
        sch["boden_winkel"] = w
        sch["boden_methode"] = m
    winkel = np.array([w for w, _ in neu])
    return {
        "methode_haeufigste": max(set(methoden), key=methoden.count),
        "winkel_median": float(np.median(winkel)),
        "winkel_spanne": float(winkel.max() - winkel.min()),
    }


def _wert_bei(t, y, tq, T, methode, opt):
    if not np.isfinite(tq):
        return np.nan
    if methode == "linear":
        return S.interp_bei(t, y, tq)
    if methode == "glatt":
        lo = np.searchsorted(t, tq - 0.5 * T)
        hi = np.searchsorted(t, tq + 0.5 * T)
        ys = S.lokal_polynom(t[lo:hi], y[lo:hi], 0.08 * T)
        return S.interp_bei(t[lo:hi], ys, tq)
    # "anflug": Gerade durch die Bilder vor dem Aufsatz, ausgewertet im Aufsatz.
    # Der Fußwinkel knickt im Aufsatz (der Fuß klappt ab); eine zweiseitige
    # Glättung mischt das Abklappen in den Aufsatzwert, die Anflug-Gerade nicht.
    m = (t <= tq) & (t >= tq - opt.anflug_anteil * T) & np.isfinite(y)
    j = np.where(m)[0]
    if len(j) < 2:
        j = np.where((t <= tq) & np.isfinite(y))[0][-2:]
    if len(j) < 2:
        return S.interp_bei(t, y, tq)
    b, a = np.polyfit(t[j] - tq, y[j], 1)
    return float(a)


def _werte(t, Q, C, sch, T, fussw_roh, opt):
    s = sch["seite"]
    tc = sch["t_aufsatz"]
    g = sch["g"]
    bw = sch["boden_winkel"]
    theta = _wert_bei(t, fussw_roh, tc, T, opt.aufsatz_methode, opt)
    sch["fusswinkel_aufsatz_roh"] = theta
    sch["aufsatzwinkel"] = theta - sch["fusslinie_flach"]          # Altman & Davis
    sch["fusswinkel_gegen_bodenlinie"] = theta - bw
    lo = max(np.searchsorted(t, tc - T), 0)
    hi = min(np.searchsorted(t, tc + T), len(t))
    sl = slice(lo, hi)
    tt = t[sl]
    schien = G.winkel_gegen_senkrechte_nach_unten(Q[sl, H.KNOECHEL[s]] - Q[sl, H.KNIE[s]], g)
    knie = G.beugung(Q[sl, H.HUEFTE[s]], Q[sl, H.KNIE[s]], Q[sl, H.KNOECHEL[s]])
    lang = (np.linalg.norm(Q[sl, H.HUEFTE[s]] - Q[sl, H.KNIE[s]], axis=1)
            + np.linalg.norm(Q[sl, H.KNIE[s]] - Q[sl, H.KNOECHEL[s]], axis=1))
    vor = G.entlang(Q[sl, H.KNOECHEL[s]] - Q[sl, H.HUEFTE[s]], g) / lang
    ok = len(tt) > 1
    sch["schienbein"] = S.interp_bei(tt, schien, tc) if ok else np.nan
    sch["kniebeugung_aufsatz"] = S.interp_bei(tt, knie, tc) if ok else np.nan
    sch["knoechel_vor_huefte"] = S.interp_bei(tt, vor, tc) if ok else np.nan
    t_ab = sch.get("t_abdruck", np.nan)
    sch["kontaktzeit"] = t_ab - tc if np.isfinite(t_ab) else np.nan
    t_mitte = 0.5 * (tc + t_ab) if np.isfinite(t_ab) else np.nan
    sch["kniebeugung_mitte"] = S.interp_bei(tt, knie, t_mitte) if ok else np.nan
    m = (tt >= tc) & (tt <= tc + T)
    rumpf = G.winkel_gegen_senkrechte_nach_oben(Q[sl, H.HALS] - _becken(Q[sl]), g)
    sch["rumpfneigung"] = float(np.nanmean(rumpf[m])) if m.any() else np.nan
    pkt = [H.HUEFTE[s], H.KNIE[s], H.KNOECHEL[s], H.FERSE[s], H.GROSSZEHE[s], H.KLEINZEHE[s]]
    j = int(np.clip(np.searchsorted(t, tc), 1, len(t) - 1))
    sch["zuversicht"] = float(np.min(np.mean(C[j - 1:j + 1][:, pkt], axis=0)))


def _schrittfrequenz(grob, tic):
    """Schritte je Minute aus den Aufsätzen BEIDER Füße.

    Je Bein: Gerade durch die beckenrelativen Aufsatzzeiten (Zeni) über der
    laufenden Doppelschritt-Nummer (Lücken bekommen ihre Nummer über den
    Abstand). Die Steigung ist die Doppelschrittzeit; beide Beine werden nach
    Anzahl gewichtet gemittelt, Schritte/min = 2 × 60 / Doppelschrittzeit.
    Die beckenrelativen Zeiten liegen auf einer geglätteten Kurve und streuen
    weniger als die bildgenauen Aufsätze.
    """
    def doppelschritt(ts):
        ts = np.sort(np.asarray(ts, float))
        if len(ts) < 3:
            return np.nan, 0
        d = np.median(np.diff(ts))
        k = np.round((ts - ts[0]) / d)
        if len(set(k)) < len(k):
            return np.nan, 0
        return float(np.polyfit(k, ts, 1)[0]), len(ts)
    werte = [doppelschritt([tg for tg, s in grob if s == seite]) for seite in "LR"]
    werte = [(w, n) for w, n in werte if np.isfinite(w)]
    if werte:
        dz = sum(w * n for w, n in werte) / sum(n for _, n in werte)
        wert = 120.0 / dz
        n = sum(n for _, n in werte)
        methode = "Gerade durch die beckenrelativen Aufsätze (Zeni), je Bein, beide Beine gemittelt"
    else:
        wert, n = np.nan, len(tic)
        methode = "nicht bestimmbar"
    d = np.diff(np.sort(tic)) if len(tic) > 1 else np.array([np.nan])
    return {"wert": float(wert), "n_aufsaetze": int(n), "methode": methode,
            "streuung_abstand_ms": float(np.std(d) * 1000)}


GROESSEN = ["aufsatzwinkel", "fusswinkel_gegen_bodenlinie", "schienbein", "kniebeugung_aufsatz",
            "kniebeugung_mitte", "knoechel_vor_huefte", "rumpfneigung", "kontaktzeit"]


def _stat(werte):
    w = np.array([x for x in werte if np.isfinite(x)])
    if len(w) == 0:
        return {"n": 0}
    return {"n": int(len(w)), "median": float(np.median(w)), "mittel": float(np.mean(w)),
            "sd": float(np.std(w, ddof=1)) if len(w) > 1 else float("nan"),
            "min": float(w.min()), "max": float(w.max())}


def fasse_zusammen(erg: dict) -> dict:
    """Je Bein und für die gewerteten Kontakte: Median, Mittel, SD je Größe."""
    out = {"je_bein": {}, "gewertet": {}}
    for s in "LR":
        sch = [x for x in erg["schritte"] if x["seite"] == s]
        out["je_bein"][s] = {g: _stat([x.get(g, np.nan) for x in sch]) for g in GROESSEN}
        out["je_bein"][s]["kontakte"] = len(sch)
    gew = [x for x in erg["schritte"] if x["gewertet"]]
    out["gewertet"] = {g: _stat([x.get(g, np.nan) for x in gew]) for g in GROESSEN}
    out["kontakte_gefunden"] = len(erg["schritte"])
    out["kontakte_gewertet"] = len(gew)
    return out


# ---------------------------------------------------------------------------
# Einordnung (Altman & Davis 2012)
# ---------------------------------------------------------------------------

GRENZE_VORFUSS_MITTELFUSS = -1.6
GRENZE_MITTELFUSS_FERSE = 8.0


def aufsatzart(winkel: float) -> str:
    if not np.isfinite(winkel):
        return "nicht messbar"
    if winkel < GRENZE_VORFUSS_MITTELFUSS:
        return "Vorfuß"
    if winkel <= GRENZE_MITTELFUSS_FERSE:
        return "Mittelfuß"
    return "Ferse"


def aufsatzart_mit_band(mittel: float, band: float) -> dict:
    """Einordnung nur mit Unsicherheitsband: Liegt das Band über einer Grenze,
    heißt das Ergebnis „Grenzbereich A/B“ statt einer Klasse."""
    lo, hi = mittel - band, mittel + band
    a, b = aufsatzart(lo), aufsatzart(hi)
    if a == b:
        return {"klasse": a, "eindeutig": True, "band": [lo, hi]}
    return {"klasse": f"Grenzbereich {a}/{b}", "eindeutig": False, "band": [lo, hi]}


def nach_json(erg: dict) -> dict:
    """Ergebnis ohne große Felder, JSON-tauglich."""
    def sauber(x):
        if isinstance(x, dict):
            return {k: sauber(v) for k, v in x.items()
                    if k not in ("punkte_norm", "kurven", "t", "getauscht", "hoehen_idx",
                                 "hoehe_ferse", "hoehe_zehe", "rest", "flach_idx", "hoehen_t", "g", "stand_fenster")}
        if isinstance(x, (list, tuple)):
            return [sauber(v) for v in x]
        if isinstance(x, np.ndarray):
            return x.tolist()
        if isinstance(x, (np.floating, float)):
            return None if not np.isfinite(x) else float(x)
        if isinstance(x, (np.integer,)):
            return int(x)
        if isinstance(x, np.bool_):
            return bool(x)
        return x
    return sauber(erg)
