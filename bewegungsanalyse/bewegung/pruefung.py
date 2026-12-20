"""Schritt 4: Die eigene Rechnung an künstlichen Figuren prüfen.

Jede Prüfung zieht ihre Parameter zufällig aus breiten Bereichen (Tempo,
Schrittfrequenz, Aufsatzwinkel, Anflug des Fußes, Kamera, Rauschen,
Phasenlage), damit kein einzelner, „passender“ Fall das Ergebnis trägt.

Was diese Prüfung NICHT kann: den echten Aufsatzzeitpunkt und damit den
absoluten Fußaufsatzwinkel im echten Video bestätigen. Wie der Fuß kurz vor
dem Aufsetzen bewegt wird, steht im Modell so, wie es hineingeschrieben wurde.
Die Fehler hier sind deshalb eine UNTERGRENZE für das echte Video; dazu kommt
der Fehler des Posenmodells selbst gegenüber einem Markersystem (Literatur:
schwache Übereinstimmung markerloser Messung des Fußaufsatzwinkels,
Boise State 2026, Kongress-Abstract).
"""

from __future__ import annotations

import numpy as np

from . import lauf as L
from . import synthetik as S
from . import sprung as J


def zufalls_laeufer(rng, bildrate, rauschen_px, **fest) -> S.LaeuferParameter:
    p = dict(
        schritte_pro_min=rng.uniform(160, 190),
        aufsatzwinkel=rng.uniform(-10, 20),
        rumpfneigung=rng.uniform(0, 12),
        tempo=rng.uniform(2.8, 4.5),
        kontaktanteil=rng.uniform(0.6, 0.8),
        ueberschritt=rng.uniform(0.05, 0.22),
        anflug_vx=rng.uniform(-0.5, 1.0),
        anflug_vy=rng.uniform(-1.2, -0.4),
        anflug_drehung=rng.uniform(-60, 60),
        fersenversatz=rng.uniform(0.0, 0.015),
        phase=rng.uniform(0, 1.0 / bildrate),
        kamera_kipp=rng.uniform(-6, 6),
        kamera_kipp_drift=rng.uniform(-1, 1),
        kamera_drift_y=rng.uniform(-80, 80),
        kamera_mitziehen=bool(rng.random() < 0.5),
        richtung=int(rng.choice([-1, 1])),
        bildrate=bildrate,
        rauschen_px=rauschen_px,
        seed=int(rng.integers(0, 2**31)),
    )
    p.update(fest)
    return S.LaeuferParameter(**p)


def _paare(e, d, T):
    out = []
    for sch in e["schritte"]:
        if not np.isfinite(sch.get("t_aufsatz", np.nan)):
            continue
        m = [w for w in d.wahr["aufsaetze"] if w["seite"] == sch["seite"]
             and abs(w["t"] - sch["t_aufsatz"]) < 0.4 * T]
        if m:
            out.append((sch, m[0]))
    return out


def _kennzahlen(x):
    x = np.asarray([v for v in x if np.isfinite(v)], float)
    if len(x) == 0:
        return {"n": 0}
    return {"n": int(len(x)), "bias": float(np.mean(x)), "rmse": float(np.sqrt(np.mean(x**2))),
            "p95_abs": float(np.percentile(np.abs(x), 95)), "max_abs": float(np.max(np.abs(x)))}


def pruefe_lauf(bildrate, rauschen_px=3.0, n=24, seed=0, tausch=0.0, wahre_aufsaetze=False,
                **fest) -> dict:
    """Fehler der ganzen Kette je Schritt und je Durchlauf."""
    rng = np.random.default_rng(seed)
    f = {k: [] for k in ("aufsatzwinkel", "aufsatz_ms", "schienbein", "kniebeugung_aufsatz",
                         "knoechel_vor_huefte", "fusswinkel_gegen_bodenlinie_minus_wahr")}
    lauf_f = {k: [] for k in ("schrittfrequenz", "rumpfneigung", "aufsatzwinkel_mittel",
                              "kontaktzeit_ms", "bodenlinie")}
    gefunden, erwartet, gemessenes_rauschen = 0, 0, []
    for _ in range(n):
        p = zufalls_laeufer(rng, bildrate, rauschen_px, tausch_anteil=tausch, **fest)
        d = S.kuenstlicher_laeufer(p)
        wa = [(w["t"], w["seite"]) for w in d.wahr["aufsaetze"]] if wahre_aufsaetze else None
        e = L.analysiere_lauf(d.t, d.punkte, d.zuversicht, wahre_aufsaetze=wa)
        if "fehler" in e:
            continue
        T = d.wahr["schrittzeit"]
        paare = _paare(e, d, T)
        erwartet += len(d.wahr["aufsaetze"])
        gefunden += len(paare)
        gemessenes_rauschen.append(e["rauschen_fuss_px"] / e["beinlaenge_px"])
        for sch, w in paare:
            f["aufsatzwinkel"].append(sch["aufsatzwinkel"] - w["aufsatzwinkel"])
            f["aufsatz_ms"].append(1000 * (sch["t_aufsatz"] - w["t"]))
            f["schienbein"].append(sch["schienbein"] - w["schienbein"])
            f["kniebeugung_aufsatz"].append(sch["kniebeugung_aufsatz"] - w["kniebeugung"])
            f["knoechel_vor_huefte"].append(sch["knoechel_vor_huefte"] - w["knoechel_vor_huefte"])
            f["fusswinkel_gegen_bodenlinie_minus_wahr"].append(
                sch["fusswinkel_gegen_bodenlinie"] - w["fuss_gegen_boden"])
            lauf_f["bodenlinie"].append(sch["boden_winkel"] - w["bodenwinkel_bild"])
            if np.isfinite(sch.get("kontaktzeit", np.nan)):
                lauf_f["kontaktzeit_ms"].append(1000 * (sch["kontaktzeit"] - d.wahr["kontaktzeit"]))
        lauf_f["schrittfrequenz"].append(e["schrittfrequenz"]["wert"] - p.schritte_pro_min)
        rn = [s["rumpfneigung"] for s, _ in paare]
        lauf_f["rumpfneigung"].append(np.nanmean(rn) - p.rumpfneigung if rn else np.nan)
        # Mittel eines Beins (wie im Bericht: nur ein Bein gewertet)
        ein = [s["aufsatzwinkel"] - w["aufsatzwinkel"] for s, w in paare if s["seite"] == "L"]
        if ein:
            lauf_f["aufsatzwinkel_mittel"].append(float(np.nanmean(ein)))
    return {
        "bildrate": bildrate, "rauschen_px": rauschen_px, "durchlaeufe": n,
        "fusspunkt_tausch_anteil": tausch, "wahre_aufsaetze": wahre_aufsaetze,
        "aufsaetze_gefunden": gefunden, "aufsaetze_erwartet": erwartet,
        "rauschen_gemessen_rel": float(np.mean(gemessenes_rauschen)) if gemessenes_rauschen else np.nan,
        "je_schritt": {k: _kennzahlen(v) for k, v in f.items()},
        "je_durchlauf": {k: _kennzahlen(v) for k, v in lauf_f.items()},
    }


def pruefe_bodenlinie(n=12, bildrate=60, kipp=(0.0, 5.0, 15.0), seed=1) -> dict:
    """Bodenschätzer allein, mit den WAHREN Aufsatzzeitpunkten."""
    out = {}
    for k in kipp:
        r = pruefe_lauf(bildrate, n=n, seed=seed, wahre_aufsaetze=True, kamera_kipp=k,
                        fersenversatz=0.0)
        out[f"{k:g}"] = r["je_durchlauf"]["bodenlinie"]
    return out


def pruefe_fusstausch(bildrate=60, anteil=0.3, n=8, seed=2) -> dict:
    rng = np.random.default_rng(seed)
    konsistenz, spm_ohne, spm_mit, spm_wahr = [], [], [], []
    for _ in range(n):
        p = zufalls_laeufer(rng, bildrate, 3.0, tausch_anteil=anteil)
        d = S.kuenstlicher_laeufer(p)
        e = L.analysiere_lauf(d.t, d.punkte, d.zuversicht)
        x = e["getauscht"] ^ d.getauscht
        konsistenz.append(max(x.mean(), 1 - x.mean()))
        e0 = L.analysiere_lauf(d.t, d.punkte, d.zuversicht,
                               L.LaufOptionen(fusstausch_reparieren=False))
        spm_mit.append(e["schrittfrequenz"]["wert"])
        spm_ohne.append(e0.get("schrittfrequenz", {}).get("wert", np.nan) if "fehler" not in e0 else np.nan)
        spm_wahr.append(p.schritte_pro_min)
    return {"anteil_vertauscht": anteil, "konsistenz_min": float(np.min(konsistenz)),
            "konsistenz_mittel": float(np.mean(konsistenz)),
            "schrittfrequenz_ohne_reparatur_mittel": float(np.nanmean(spm_ohne)),
            "schrittfrequenz_mit_reparatur_mittel": float(np.mean(spm_mit)),
            "schrittfrequenz_wahr_mittel": float(np.mean(spm_wahr))}


def spiegelprobe(bildrate=60, n=6, seed=3) -> dict:
    """Dieselbe Aufnahme an einer Senkrechten gespiegelt: gleiche Werte bis auf die Richtung."""
    rng = np.random.default_rng(seed)
    abw = []
    richtungen = []
    for _ in range(n):
        p = zufalls_laeufer(rng, bildrate, 3.0)
        d = S.kuenstlicher_laeufer(p)
        e1 = L.analysiere_lauf(d.t, d.punkte, d.zuversicht)
        P2 = d.punkte.copy()
        P2[..., 0] = p.bildgroesse[0] - P2[..., 0]
        e2 = L.analysiere_lauf(d.t, P2, d.zuversicht)
        richtungen.append((e1["richtung"], e2["richtung"]))
        for g in ("aufsatzwinkel", "schienbein", "kniebeugung_aufsatz", "knoechel_vor_huefte", "rumpfneigung"):
            a = e1["zusammenfassung"]["je_bein"]["L"][g].get("mittel", np.nan)
            b = e2["zusammenfassung"]["je_bein"]["L"][g].get("mittel", np.nan)
            abw.append(abs(a - b) / max(abs(a), 1.0))
        a, b = e1["schrittfrequenz"]["wert"], e2["schrittfrequenz"]["wert"]
        abw.append(abs(a - b) / a)
    return {"max_rel_abweichung": float(np.nanmax(abw)),
            "richtung_gedreht": all(r1 == -r2 for r1, r2 in richtungen)}


def vorzeichenprobe(bildrate=120) -> dict:
    """Ferse muss positiv, flacher Fuß null, Vorfuß negativ herauskommen;
    Fuß weit vorn gibt einen größeren Schienbeinwinkel als Fuß unter der Hüfte.
    Beides in beiden Laufrichtungen."""
    out = {}
    for richtung in (1, -1):
        for name, w in (("Ferse", 15.0), ("flach", 0.0), ("Vorfuß", -10.0)):
            p = S.LaeuferParameter(aufsatzwinkel=w, bildrate=bildrate, rauschen_px=0.5,
                                   richtung=richtung, seed=5)
            d = S.kuenstlicher_laeufer(p)
            e = L.analysiere_lauf(d.t, d.punkte, d.zuversicht)
            out[f"{name}_{'rechts' if richtung > 0 else 'links'}"] = \
                e["zusammenfassung"]["je_bein"]["L"]["aufsatzwinkel"]["median"]
        for name, u in (("weit_vorn", 0.24), ("unter_huefte", 0.02)):
            p = S.LaeuferParameter(ueberschritt=u, bildrate=bildrate, rauschen_px=0.5,
                                   richtung=richtung, seed=5)
            d = S.kuenstlicher_laeufer(p)
            e = L.analysiere_lauf(d.t, d.punkte, d.zuversicht)
            out[f"schienbein_{name}_{'rechts' if richtung > 0 else 'links'}"] = \
                e["zusammenfassung"]["je_bein"]["L"]["schienbein"]["median"]
    ok = all(out[f"Ferse_{r}"] > 4 and abs(out[f"flach_{r}"]) < 4 and out[f"Vorfuß_{r}"] < -4
             and out[f"schienbein_weit_vorn_{r}"] > out[f"schienbein_unter_huefte_{r}"]
             for r in ("rechts", "links"))
    out["bestanden"] = bool(ok)
    return out


def pruefe_sprung(bildrate, n=24, rauschen_px=2.0, seed=4) -> dict:
    rng = np.random.default_rng(seed)
    fz, hh = [], []
    for _ in range(n):
        p = S.SprungParameter(flugzeit=rng.uniform(0.3, 0.7), bildrate=bildrate,
                              phase=rng.uniform(0, 1 / bildrate), rauschen_px=rauschen_px,
                              kamera_kipp=rng.uniform(-5, 5), seed=int(rng.integers(0, 2**31)))
        d = S.kuenstlicher_sprung(p)
        r = J.analysiere_sprung(d.t, d.punkte, d.zuversicht)
        if "fehler" in r:
            fz.append(np.nan)
            continue
        fz.append(1000 * (r["flugzeit_s"] - p.flugzeit))
        hh.append(100 * (r["sprunghoehe_m"] - d.wahr["sprunghoehe"]))
    return {"bildrate": bildrate, "rauschen_px": rauschen_px, "durchlaeufe": n,
            "flugzeit_ms": _kennzahlen(fz), "hoehe_cm": _kennzahlen(hh)}


def pruefe_hantel(n=2, bildrate=60, seed=6) -> dict:
    from . import hantel as Hm
    rng = np.random.default_rng(seed)
    mcv, weg, seit, massstab = [], [], [], []
    for _ in range(n):
        p = S.HantelParameter(bildrate=bildrate, phase=rng.uniform(0, 1 / bildrate),
                              neigung_scheibe=rng.uniform(0, 25), seitlich_amp=rng.uniform(0.0, 0.05),
                              seed=int(rng.integers(0, 2**31)))
        t, bild, hand, wahr = S.kuenstliche_hantel(p)
        r0 = 0.5 * p.scheibe * p.pixel_pro_meter
        v = Hm.verfolge_scheibe(t, (bild(i) for i in range(len(t))), Hm.HantelOptionen(),
                                handgelenke=hand, r_bereich=(0.6 * r0, 1.5 * r0))
        w = Hm.werte_hantel(v, Hm.HantelOptionen())
        massstab.append(100 * (v["pixel_pro_meter"] / wahr["pixel_pro_meter"] - 1))
        for a in w.get("wiederholungen", []):
            b = min(wahr["wiederholungen"], key=lambda x: abs(x["start_konz"] - a["start_konz_s"]))
            mcv.append(100 * (a["mittlere_konz_geschw_ms"] / b["mittlere_konz_geschw"] - 1))
            weg.append(100 * (a["weg_m"] - b["weg"]))
            seit.append(a["seitlich_spanne_cm"] - 100 * b["seitlich_spanne"])
    return {"durchlaeufe": n, "bildrate": bildrate,
            "mittlere_konz_geschw_prozent": _kennzahlen(mcv),
            "weg_cm": _kennzahlen(weg), "seitlich_spanne_cm": _kennzahlen(seit),
            "massstab_prozent": _kennzahlen(massstab)}


def fehler_fuer_video(bildrate: float, rauschen_rel: float, n: int = 12, seed: int = 11) -> dict:
    """Fehlerband für ein echtes Video: dieselbe Kette am künstlichen Läufer mit
    der Bildrate des Videos und dem im Video gemessenen Rauschen der Fußpunkte
    (Anteil der Beinlänge). Das Rauschen der Prüffigur wird so eingestellt,
    dass die Kette dort dasselbe Rauschen misst wie im Video."""
    probe = pruefe_lauf(bildrate, rauschen_px=3.0, n=3, seed=seed)
    gemessen = probe["rauschen_gemessen_rel"]
    faktor = gemessen / 3.0 if np.isfinite(gemessen) and gemessen > 0 else np.nan
    rausch = float(np.clip(rauschen_rel / faktor, 0.3, 25.0)) if np.isfinite(faktor) else 3.0
    r = pruefe_lauf(bildrate, rauschen_px=rausch, n=n, seed=seed + 1)
    r["rauschen_px_pruefung"] = rausch
    return r


def alles(schnell=False) -> dict:
    n = 6 if schnell else 24
    erg = {"lauf": {}, "sprung": {}}
    for fps in (30, 60, 120, 240):
        erg["lauf"][str(fps)] = pruefe_lauf(fps, n=n, seed=fps)
    erg["lauf_rauschen_6px_60"] = pruefe_lauf(60, rauschen_px=6.0, n=n, seed=99)
    erg["bodenlinie_wahre_aufsaetze"] = pruefe_bodenlinie(n=max(4, n // 2))
    erg["fusstausch"] = pruefe_fusstausch(n=4 if schnell else 8)
    erg["spiegelprobe"] = spiegelprobe(n=3 if schnell else 6)
    erg["vorzeichen"] = vorzeichenprobe()
    for fps in (60, 120, 240):
        erg["sprung"][str(fps)] = pruefe_sprung(fps, n=n)
    erg["hantel"] = pruefe_hantel(n=1 if schnell else 3)
    return erg
