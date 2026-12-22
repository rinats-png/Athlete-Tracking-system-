#!/usr/bin/env python3
"""Unabhängige Kontrollrechnung: Kraft, Sprung, Sprint (STATISTIKPLAN §4-§6, Nachträge 6, 8, 9).

Aufruf: python3 -I -B scripts/referenzdb/kontrolle_sprung.py
Braucht pandas, numpy, openpyxl, pyreadstat. Ausgegeben werden nur Gruppenwerte.
"""
import hashlib
import json
import os
import tempfile
import zipfile

import numpy as np
import pandas as pd
import pyreadstat

ROH = "/home/user/forschungsdaten"
AUS = ROH + "/kontrolle/sprung.json"
PLAN = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                    "..", "..", "docs", "forschung", "referenzdb", "teil-suche-kraft.json")

PERZ = (5, 10, 25, 50, 75, 90, 95)
MIN_N = {5: 400, 10: 200, 25: 120, 50: 50, 75: 120, 90: 200, 95: 400}
B = 2000
START = 20261222

gruppen = []
pruef = []
ausschluesse = []


def pfad(ordner, name, satz):
    """Rohdatei öffnen und Prüfsumme gegen die Quellenliste prüfen."""
    p = os.path.join(ROH, ordner, name)
    with open(PLAN, encoding="utf-8") as f:
        inhalt = json.load(f)
    liste = inhalt if isinstance(inhalt, list) else next(v for v in inhalt.values() if isinstance(v, list))
    soll = [d["sha256"] for e in liste if e["id"] == satz for d in e["dateien"] if d["name"] == name]
    with open(p, "rb") as f:
        ist = hashlib.sha256(f.read()).hexdigest()
    if soll != [ist]:
        raise SystemExit(f"Prüfsumme passt nicht: {satz}/{name}")
    return p


def zaehle(satz, test, grund, anzahl):
    ausschluesse.append((satz, test, grund, int(anzahl)))


def quantile(x):
    return {p: float(np.quantile(x, p / 100)) for p in PERZ}  # Typ 7


def bootstrap(x, einheit, rng):
    ps = [p for p in PERZ if len(x) >= MIN_N[p]]
    if not ps:
        return {}
    q = np.array(ps) / 100
    if einheit is None:
        zieh = x[rng.integers(0, len(x), size=(B, len(x)))]
        erg = np.quantile(zieh, q, axis=1).T
    else:
        teile = [x[einheit == e] for e in np.unique(einheit)]
        k = len(teile)
        erg = np.array([np.quantile(np.concatenate([teile[i] for i in rng.integers(0, k, k)]), q)
                        for _ in range(B)])
    lo, hi = np.quantile(erg, [0.025, 0.975], axis=0)
    return {f"p{p}": [float(a), float(b)] for p, a, b in zip(ps, lo, hi)}


def gruppe(satz, test, geschlecht, alter, x, einheit=None):
    x = np.asarray(x, dtype=float)
    assert not np.isnan(x).any()
    rng = np.random.default_rng([START, len(gruppen)])
    g = {"datensatz": satz, "test": test, "geschlecht": geschlecht, "alter": alter, "n": int(len(x))}
    q = quantile(x) if len(x) else {}
    for p in PERZ:
        g[f"p{p}"] = q[p] if len(x) >= MIN_N[p] else None
    g["ki95"] = bootstrap(x, None if einheit is None else np.asarray(einheit), rng)
    if einheit is not None:
        g["einheiten"] = int(len(np.unique(einheit)))
    gruppen.append(g)
    return g


def pruefung(g, art, x, schwelle=2.0, alle=False, **mehr):
    """Median (und übergebene Perzentile) der Prüfrechnung gegen die Hauptrechnung."""
    x = np.asarray(x, dtype=float)
    q = quantile(x)
    abw = {f"p{p}": abs(q[p] - g[f"p{p}"]) / g[f"p{p}"] * 100 for p in PERZ if g[f"p{p}"] is not None}
    uebergeben = [p for p in (10, 25, 50, 75, 90)
                  if g["n"] >= (400 if p in (10, 90) else 120) and f"p{p}" in abw]
    ueber = [f"p{p}" for p in (uebergeben if alle else [50]) if f"p{p}" in abw and abw[f"p{p}"] > schwelle]
    pruef.append({"datensatz": g["datensatz"], "test": g["test"], "geschlecht": g["geschlecht"],
                  "alter": g["alter"], "art": art, "n": int(len(x)), "median": q[50],
                  "abweichung_prozent": abw.get("p50"),
                  "weitere": {"schwelle_prozent": schwelle, "ueberschritten": ueber,
                              "perzentile": {f"p{p}": q[p] for p in PERZ},
                              "abweichung_je_perzentil": abw, **mehr}})


def haelften(g, x1, x2, schwelle=5.0):
    m1, m2 = float(np.median(x1)), float(np.median(x2))
    abw = abs(m2 - m1) / g["p50"] * 100
    pruef.append({"datensatz": g["datensatz"], "test": g["test"], "geschlecht": g["geschlecht"],
                  "alter": g["alter"], "art": "zeithaelften", "n": int(len(x1) + len(x2)), "median": None,
                  "abweichung_prozent": abw,
                  "weitere": {"schwelle_prozent": schwelle, "n_1": int(len(x1)), "n_2": int(len(x2)),
                              "median_1": m1, "median_2": m2,
                              "ueberschritten": ["p50"] if abw >= schwelle else []}})


def im_bereich(d, spalte, lo, hi, satz, test):
    aus = (d[spalte] < lo) | (d[spalte] > hi)
    zaehle(satz, test, f"ausserhalb {lo}-{hi}", aus.sum())
    return d[~aus]


# ---------------------------------------------------------------- Ecuador
def ecuador():
    satz, test = "sprung-untrainiert-17298", "vertical_jump_reach"
    quelle = pfad("sprung-untrainiert-17298", "peerj-12-17298-s001.zip", satz)
    with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(quelle) as z:
        ziel = os.path.join(tmp, "jump.sav")
        with open(ziel, "wb") as f:
            f.write(z.read("Percentiles-Gender/jumpData.sav"))
        d, _ = pyreadstat.read_sav(ziel)
    # Gedruckte Perzentile des Artikels (P25, Median, P75), Tabelle 1
    gedruckt = {("w", "13_14"): (22.0, 26.0, 32.0), ("w", "15_16"): (22.9, 28.0, 33.0),
                ("m", "13_14"): (23.0, 30.0, 37.0), ("m", "15_16"): (27.65, 39.0, 47.0)}
    for kurz, ges, oben in (("FEM", "w", 60), ("MAS", "m", 70)):
        for band in ("13_14", "15_16"):
            t = d[[f"{kurz}.Jump.{band}", f"{kurz}.Strata.{band}"]].copy()
            t.columns = ["v", "s"]
            zaehle(satz, f"{test} {ges} {band}", "nur eines von Wert/Stratum", (t.v.isna() != t.s.isna()).sum())
            t = t.dropna()
            t = im_bereich(t, "v", 5, 120, satz, test)
            for code, sub in t.groupby("s"):
                g = gruppe(satz, test, ges, int(code) + 12, sub.v)
                a = sub.v[(sub.v >= 10) & (sub.v <= oben)]
                pruefung(g, "ohne_unglaubhafte_hoehen", a, alle=True, entfernt=int(len(sub) - len(a)))
            p = {k: float(np.quantile(t.v, k / 100)) for k in (25, 50, 75)}
            # SPSS-Voreinstellung (Typ 6) zum Nachstellen der gedruckten Werte
            p6 = {k: float(np.quantile(t.v, k / 100, method="weibull")) for k in (25, 50, 75)}
            diff = {f"p{k}": p[k] - gedruckt[(ges, band)][i] for i, k in enumerate((25, 50, 75))}
            pruef.append({"datensatz": satz, "test": test, "geschlecht": ges, "alter": band.replace("_", "-"),
                          "art": "gedruckte_perzentile", "n": int(len(t)), "median": p[50],
                          "abweichung_prozent": abs(p[50] - gedruckt[(ges, band)][1]) / gedruckt[(ges, band)][1] * 100,
                          "weitere": {"typ7": p, "typ6": p6,
                                      "gedruckt": dict(zip(("p25", "p50", "p75"), gedruckt[(ges, band)])),
                                      "differenz_cm_typ7": diff,
                                      "ueberschritten": [k for k, v in diff.items() if abs(v) > 1]}})


# ---------------------------------------------------------------- Schottland
def laas_wahl(d, werte, filt, letzte=False):
    t = d.dropna(subset=werte + ["AgeGroup"])
    t = filt(t)
    t = t.sort_values(["Season", "TestSeason", "TestNUmberInSeason", "zeile"])
    return t.drop_duplicates(["SubjectId", "AgeGroup"], keep="last" if letzte else "first")


def laas_gruppen(satz, test, spalte, haupt, letzt):
    for a in (11, 12, 13, 14, 15, 17):
        t = haupt[haupt.AgeGroup == a]
        g = gruppe(satz, test, "m", f"U{a}", t[spalte])
        jahr = t.Season.str[:4].astype(int)
        haelften(g, t[spalte][jahr <= 2009], t[spalte][jahr >= 2011])
        assert not (jahr == 2010).any()
        pruefung(g, "letzter_test", letzt[letzt.AgeGroup == a][spalte], schwelle=5.0)


def schottland():
    satz = "laas-fussball-laengsschnitt-15542515"
    d = pd.read_excel(pfad("fussball-laengs-15542515", "Study data.xlsx", satz), sheet_name="Seasonal Test Data")
    d["zeile"] = range(len(d))

    def cmj(t):
        return t[(t.CMJwithoutArms >= 5) & (t.CMJwithoutArms <= 120)]

    roh = d.dropna(subset=["CMJwithoutArms", "AgeGroup"])
    zaehle(satz, "countermovement_jump", "ausserhalb 5-120", len(roh) - len(cmj(roh)))
    haupt = laas_wahl(d, ["CMJwithoutArms"], cmj)
    zaehle(satz, "countermovement_jump", "U10 (nicht gerechnet), Personen", (haupt.AgeGroup == 10).sum())
    laas_gruppen(satz, "countermovement_jump", "CMJwithoutArms", haupt,
                 laas_wahl(d, ["CMJwithoutArms"], cmj, True))

    def gueltig(t):
        f5 = t["5mbest"]
        steigt = (t["10mbest"] < t["20mbest"]) & (f5.isna() | (f5 < t["10mbest"]))
        return steigt & (t["10mbest"] >= 1.50) & ((t["20mbest"] - t["10mbest"]).round(6) >= 1.00)

    def sprint(t):
        return t[gueltig(t)]

    beide = ["10mbest", "20mbest"]
    roh = d.dropna(subset=beide + ["AgeGroup"])
    f5 = roh["5mbest"]
    zaehle(satz, "sprint", "Zeilen: nicht steigend", (~((roh["10mbest"] < roh["20mbest"]) & (f5.isna() | (f5 < roh["10mbest"])))).sum())
    zaehle(satz, "sprint", "Zeilen: 10 m < 1,50 s", (roh["10mbest"] < 1.5).sum())
    zaehle(satz, "sprint", "Zeilen: Abschnitt 10-20 m < 1,00 s", ((roh["20mbest"] - roh["10mbest"]).round(6) < 1).sum())
    zaehle(satz, "sprint", "Zeilen ausgeschlossen insgesamt", (~gueltig(roh)).sum())
    haupt = laas_wahl(d, beide, sprint)
    letzt = laas_wahl(d, beide, sprint, True)
    for sp, test in (("10mbest", "sprint_10m"), ("20mbest", "sprint_20m")):
        laas_gruppen(satz, test, sp, haupt, letzt)

    # Zweite Lesart, nur zum Vergleich: erst je Person wählen, dann ausschliessen
    erst = laas_wahl(d, beide, lambda t: t)
    for a in (11, 12, 13, 14, 15, 17):
        t = erst[erst.AgeGroup == a]
        for sp, test in (("10mbest", "sprint_10m"), ("20mbest", "sprint_20m")):
            g = next(g for g in gruppen if (g["datensatz"], g["test"], g["alter"]) == (satz, test, f"U{a}"))
            pruefung(g, "lesart_wahl_vor_ausschluss", sprint(t)[sp], n_vor_ausschluss=int(len(t)))


# ---------------------------------------------------------------- Kroatien
def kroatien():
    satz = "kroatien-u15-327878"
    d = pd.read_excel(pfad(satz, "pone.0327878.s001.xlsx", satz), sheet_name="doktorat")
    assert d.Number.is_unique
    club = d.Club.astype(str).str.strip()
    groesster = club.value_counts().index[0]

    def eine(test, t, spalte):
        c = club.loc[t.index].to_numpy()
        g = gruppe(satz, test, "m", "U15", t[spalte], einheit=c)
        pruefung(g, "ohne_groessten_verein", t[spalte][c != groesster], schwelle=5.0)

    eine("vertical_jump_reach", im_bereich(d.dropna(subset=["Sargent test"]), "Sargent test", 5, 120, satz, "vertical_jump_reach"), "Sargent test")
    s = d.dropna(subset=["T10m-uk", "T20m-uk", "T30m-uk"])
    steigt = (s["T10m-uk"] < s["T20m-uk"]) & (s["T20m-uk"] < s["T30m-uk"]) & (s["T5m-uk"].isna() | (s["T5m-uk"] < s["T10m-uk"]))
    zaehle(satz, "sprint", "nicht steigend", (~steigt).sum())
    for m in (10, 20, 30):
        eine(f"sprint_{m}m", s[steigt], f"T{m}m-uk")
    sp = "Standing long jump "
    eine("standing_broad_jump", im_bereich(d.dropna(subset=[sp]), sp, 0.5, 3.8, satz, "standing_broad_jump"), sp)


# ---------------------------------------------------------------- China Fussballschulen
def china_fussball():
    satz = "fussball-elite-pmc9080430"
    d = pd.read_excel(pfad(satz, "peerj-10-13282-s001.xlsx", satz), sheet_name="Sheet1")
    s = d.dropna(subset=["10m", "30m"])
    zaehle(satz, "sprint", "10 m nicht kleiner als 30 m", (~(s["10m"] < s["30m"])).sum())
    s = s[s["10m"] < s["30m"]]
    for m in (10, 30):
        gruppe(satz, f"sprint_{m}m", "m", None, s[f"{m}m"])
    w = d.dropna(subset=["SLJ"]).copy()
    w["m"] = w.SLJ / 100
    gruppe(satz, "standing_broad_jump", "m", None, im_bereich(w, "m", 0.5, 3.8, satz, "standing_broad_jump").m)


# ---------------------------------------------------------------- Irland
def irland():
    satz = "irland-plank-235293"
    d, _ = pyreadstat.read_sav(pfad(satz, "pone.0235293.s001.sav", satz))
    d = d[(d.Age >= 13) & (d.Age < 14)]
    for code, ges in ((1, "m"), (2, "w")):
        t = d[d.Gender == code]
        p = t.dropna(subset=["Plank_Hold", "School_Number"])
        p = p[p.Plank_Hold != 999]
        zaehle(satz, f"plank {ges}", "unter 0", (p.Plank_Hold < 0).sum())
        p = p[p.Plank_Hold >= 0]
        zaehle(satz, f"plank {ges}", "Wert 0 (Haltung nicht erreicht)", (p.Plank_Hold == 0).sum())
        h = p[p.Plank_Hold > 0]
        g = gruppe(satz, "plank_hold", ges, 13, h.Plank_Hold, einheit=h.School_Number.to_numpy())
        pruefung(g, "mit_nullen", p.Plank_Hold, bei_300=int((h.Plank_Hold == 300).sum()),
                 ueber_300=int((h.Plank_Hold > 300).sum()))
        w = t.dropna(subset=["SBJ", "School_Number"])
        w = w[w.SBJ != 999]
        w = im_bereich(w, "SBJ", 0.5, 3.8, satz, f"standing_broad_jump {ges}")
        gruppe(satz, "standing_broad_jump", ges, 13, w.SBJ, einheit=w.School_Number.to_numpy())


# ---------------------------------------------------------------- Wenzhou
def china_studierende():
    satz, test, sp = "china-studierende-20293", "standing_broad_jump", "Standing long jump (cm)"
    blaetter = pd.read_excel(pfad(satz, "peerj-13-20293-s002.xlsx", satz), sheet_name=["Y2019", "Y2020", "Y2021"])
    d = blaetter["Y2019"]
    for wert, ges in (("Female", "w"), ("Male", "m")):
        for a in range(18, 23):
            def auswahl(t, ab):
                x = t[(t.Gender == wert) & (t.Age == a)][sp].dropna() / 100
                return x[ab(x) & (x <= 3.8)]
            x = auswahl(d, lambda v: v > 0.5)
            alle = d[(d.Gender == wert) & (d.Age == a)][sp].dropna() / 100
            zaehle(satz, f"{test} {ges} {a}", "0,50 m und weniger oder über 3,80 m", len(alle) - len(x))
            g = gruppe(satz, test, ges, a, x)
            for jahr in ("Y2020", "Y2021"):
                pruefung(g, jahr, auswahl(blaetter[jahr], lambda v: v > 0.5))
            pruefung(g, "mit_50cm", auswahl(d, lambda v: v >= 0.5))


# ---------------------------------------------------------------- Rugby League
def rugby():
    satz = "rugby-league-u15-155047"
    d = pd.concat([pd.read_excel(pfad(satz, f"pone.0155047.s00{i}.xlsx", satz)) for i in (1, 2)], ignore_index=True)
    zaehle(satz, "alle", "Zeilen in beiden Dateien", len(d))
    for test, sp, lo, hi in (("countermovement_jump", "Vertical Jump", 5, 120),
                             ("seated_med_ball_throw", "Medicine Ball throw", 1, 20),
                             ("sprint_10m", "10 m Sprint", 1.5, np.inf)):
        t = d.dropna(subset=[sp])
        zaehle(satz, test, "fehlend", len(d) - len(t))
        gruppe(satz, test, "m", "U15", im_bereich(t, sp, lo, hi, satz, test)[sp])


if __name__ == "__main__":
    ecuador()
    schottland()
    kroatien()
    china_fussball()
    irland()
    china_studierende()
    rugby()
    os.makedirs(os.path.dirname(AUS), exist_ok=True)
    with open(AUS, "w", encoding="utf-8") as f:
        json.dump({"gruppen": gruppen, "pruefrechnungen": pruef}, f, ensure_ascii=False, indent=1, allow_nan=False)

    print("Gruppen", len(gruppen), "Prüfrechnungen", len(pruef))
    for g in gruppen:
        print(g["datensatz"][:12], g["test"], g["geschlecht"], g["alter"], g["n"],
              " ".join(f"p{p}={g[f'p{p}']:.4g}" for p in PERZ if g[f"p{p}"] is not None))
    print("--- Ausschlüsse")
    for a in ausschluesse:
        if a[3]:
            print(*a, sep=" | ")
    print("--- Prüfungen")
    for r in pruef:
        w = r["weitere"]
        if r["art"] in ("zeithaelften", "gedruckte_perzentile") or w.get("ueberschritten"):
            print(r["datensatz"][:12], r["test"], r["geschlecht"], r["alter"], r["art"], r["n"],
                  r["abweichung_prozent"], {k: v for k, v in w.items() if k not in ("perzentile", "abweichung_je_perzentil")},
                  {k: round(v, 2) for k, v in w.get("abweichung_je_perzentil", {}).items() if k in w["ueberschritten"]})
    print("--- Maximalabweichung je Art")
    for (s, a) in sorted({(r["datensatz"], r["art"]) for r in pruef}):
        v = [r["abweichung_prozent"] for r in pruef if (r["datensatz"], r["art"]) == (s, a)]
        e = [r["weitere"].get("entfernt") for r in pruef if (r["datensatz"], r["art"]) == (s, a)]
        print(s[:12], a, round(max(v), 3), "" if e[0] is None else e)
    for r in pruef:
        if r["art"] == "mit_nullen":
            print("plank", r["geschlecht"], r["n"], r["median"], r["weitere"]["bei_300"], r["weitere"]["ueber_300"])
    print("--- KI p50")
    for g in gruppen:
        print(g["datensatz"][:12], g["test"], g["geschlecht"], g["alter"], g["ki95"].get("p50"), g.get("einheiten", ""))
