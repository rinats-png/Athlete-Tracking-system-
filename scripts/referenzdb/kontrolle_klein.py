#!/usr/bin/env python3
"""Gegenkontrolle (zweite Rechnung) für die kleinen Datensätze, nach STATISTIKPLAN.md.

Aufruf: python3 -I scripts/referenzdb/kontrolle_klein.py
Liest nur Rohdaten ausserhalb des Repositorys, schreibt nur Gruppenwerte.
"""
import json
import math
from collections import Counter
from itertools import combinations
from pathlib import Path
from statistics import NormalDist

import numpy as np
import openpyxl
import pandas as pd

ROH = Path("/home/user/forschungsdaten")
AUS = ROH / "kontrolle"
SEED, B = 20261222, 2000
STUFEN = {50: 50, 25: 120, 75: 120, 10: 200, 90: 200, 5: 400, 95: 400}


def kennwerte(werte):
    """Perzentile (Typ 7) mit Mindestzahl und Bootstrap-Intervall."""
    x = np.asarray(werte, float)
    n = len(x)
    erlaubt = [p for p in (5, 10, 25, 50, 75, 90, 95) if n >= STUFEN[p]]
    out = {"n": n, **{f"p{p}": None for p in (5, 10, 25, 50, 75, 90, 95)}, "ki95": {},
           "hausvorschlag": "p10p90" if n >= 400 else "quartile" if n >= 120 else "keine"}
    if not erlaubt:
        return out
    rng = np.random.default_rng(SEED)
    boot = np.percentile(x[rng.integers(0, n, (B, n))], erlaubt, axis=1)
    for i, (p, v) in enumerate(zip(erlaubt, np.percentile(x, erlaubt))):
        out[f"p{p}"] = float(v)
        out["ki95"][f"p{p}"] = [float(q) for q in np.percentile(boot[i], [2.5, 97.5])]
    return out


def schreibe(name, inhalt):
    (AUS / f"{name}.json").write_text(json.dumps(inhalt, ensure_ascii=False, indent=1, allow_nan=False))


# ---------- Sprint ----------
def sprint():
    d = pd.read_excel(ROH / "sprint-pjonbm/original.xlsx").iloc[1:].reset_index(drop=True)  # Zeile 1 = Einheiten
    zeit = ["10 m", "20 m", "30 m", "40 m"]
    for c in ["Age", "Body mass", *zeit]:
        d[c] = pd.to_numeric(d[c])
    pflicht = d[["Sex", "Sport", "Age", *zeit]].notna().all(axis=1)
    steigend = (np.diff(d[zeit].values, axis=1) > 0).all(axis=1)
    g = d[pflicht & steigend].copy()
    for c, k in zip(zeit, ["t10", "t20", "t30", "t40"]):
        g[k] = g[c]
    g["t20_40"] = g["t40"] - g["t20"]
    g["altersgruppe"] = pd.cut(np.floor(g["Age"]), [-1, 19, 29, 39], labels=["unter20", "20-29", "30-39"])
    gruppen = []

    def dazu(teil, sex, merkmale):
        for k in ["t10", "t20", "t30", "t40", "t20_40"]:
            gruppen.append({"kennzahl": k, "einheit": "s", "besser": "niedrig", "geschlecht": sex,
                            "merkmale": merkmale, "n_art": "messungen", **kennwerte(teil[k])})

    for s, sex in (("M", "m"), ("W", "w")):
        t = g[g.Sex == s]
        dazu(t, sex, {})
        for a in ["unter20", "20-29", "30-39"]:
            dazu(t[t.altersgruppe == a], sex, {"alter": a})
        for sp in sorted(g.Sport.unique()):
            if (t.Sport == sp).any():
                dazu(t[t.Sport == sp], sex, {"sport": sp})

    # Prüfung: gerundete gegen ungerundete Fassung
    r = pd.read_csv(ROH / "sprint-pjonbm/daten.txt", sep="\t")
    abw = {}
    for a, b in [("Age", "Age_(y)"), ("Body mass", "Bodymass_(kg)"), *[(z, z.replace(" ", "") + "_(s)") for z in zeit]]:
        diff = d[a].values - r[b].values
        abw[a] = {"max_abweichung": float(np.abs(diff).max()), "zeilen_ueber_0.005": int((np.abs(diff) > 0.0051).sum()),
                  "gleich_gerundet_ganzzahl": int((np.round(d[a]) == r[b]).sum()) if a in ("Age", "Body mass") else None}
    wechsel = int((np.floor(d.Age.values) // 10 != r["Age_(y)"].values // 10).sum())

    # Prüfung: mögliche Doppelläufe (nur Anzahlen)
    paare = {"alter_1tag": 0, "alter_0.6j_zeiten_0.05s": 0, "alter_2j_zeiten_0.1s": 0}
    for _, t in d.groupby(["Sport", "Sex", "Body mass"]):
        v = t[["Age", "10 m", "40 m"]].values
        for i, j in combinations(range(len(v)), 2):
            da, dt = abs(v[i, 0] - v[j, 0]), np.abs(v[i, 1:] - v[j, 1:]).max()
            paare["alter_1tag"] += int(da <= 1.01 / 365)
            paare["alter_0.6j_zeiten_0.05s"] += int(da <= 0.6 and dt <= 0.05)
            paare["alter_2j_zeiten_0.1s"] += int(da <= 2 and dt <= 0.1)

    # Prüfung: 40-m-Zeit gegen Vorhersage aus den übrigen Zwischenzeiten
    X = np.c_[d[zeit[:3]].values, np.ones(len(d))]
    y = d["40 m"].values
    koef = np.linalg.lstsq(X[steigend], y[steigend], rcond=None)[0]
    res = y - X @ koef
    schwelle = 6 * res[steigend].std()
    schreibe("sprint", {
        "zeilen": len(d),
        "ausschluesse": [{"grund": "Zwischenzeiten nicht streng steigend", "zeilen": int((~steigend).sum())},
                         {"grund": "Pflichtmerkmal fehlt", "zeilen": int((~pflicht).sum())}],
        "messungen_verwertbar": len(g),
        "datenpruefung": {
            "gerundet_gegen_ungerundet": abw,
            "zeilen_mit_anderem_altersjahrzehnt_bei_gerundetem_alter": wechsel,
            "doppelte_zeilen": int(d.drop(columns="ID").duplicated().sum()),
            "kandidatenpaare_gleiche_sportart_geschlecht_gewicht": paare,
            "auffaellige_40m_residuen_zeilen_in_auswertung": int((np.abs(res[steigend]) > schwelle).sum()),
        },
        "gruppen": gruppen})
    return gruppen


# ---------- Jugendfussball ----------
def jugend():
    ws = openpyxl.load_workbook(ROH / "jugend-14518979/data.xlsx", data_only=True).worksheets[0]
    z = list(ws.iter_rows(values_only=True))
    kopf, daten = z[0], z[1:]
    spieler = [r for r in daten if r[0] in (1, 2)]
    rest = [r for r in daten if r[0] not in (1, 2)]
    fremd = sum(any(v is not None for v in r) for r in rest)
    d = pd.DataFrame(spieler, columns=kopf).apply(pd.to_numeric)
    pre = [c for c in kopf if c.endswith("PRE")]
    gruppen = []
    for gr in (1, 2):
        t = d[d.GURPO == gr]
        for c in pre:
            gruppen.append({"kennzahl": c, "merkmale": {"gruppe": gr}, "geschlecht": None, "n_art": "personen",
                            **kennwerte(t[c].dropna())})
    inkons = {s: int((np.abs(20 / d["V20" + s] - 10 / d["V10" + s] - 10 / d["V10-20" + s]) > 0.02).sum()) for s in ("PRE", "POST")}
    verschoben = d.index[d["V10PRE"].isna() & d["V10POST"].notna() & d["V20POST"].isna()]
    schreibe("jugendfussball", {
        "zeilen": len(daten), "personen": len(d),
        "ausschluesse": [{"grund": "Leerzeile", "zeilen": len(rest) - fremd},
                         {"grund": "lose Einträge in Spalte CMJPRE ausserhalb der Spielertabelle", "zeilen": fremd}],
        "datenpruefung": {
            "verdaechtige_zeile_V10POST_statt_V10PRE": [int(i) + 2 for i in verschoben],
            "tempo_10_20_widerspruch_ueber_0.02s": inkons,
            "ICMJPOST_gleich_DCMJPOST": int((d.ICMJPOST == d.DCMJPOST).sum()),
            "ICMJPRE_gleich_DCMJPRE": int((d.ICMJPRE == d.DCMJPRE).sum()),
        },
        "gruppen": gruppen})
    return d, gruppen


# ---------- CMJ ----------
def cmj():
    d = pd.read_excel(ROH / "cmj-15525532/data.xlsx")
    spalten = list(d.columns)
    d = d.rename(columns={spalten[0]: "gruppe", spalten[2]: "sex", spalten[1]: "alter"})
    gruppen = []
    for gr, name in ((1, "basketball"), (2, "studierende")):
        for s, sex in ((1, "m"), (2, "w")):
            t = d[(d.gruppe == gr) & (d.sex == s)]
            for c in spalten[6:]:
                hoehe = "Jump Height" in c
                gruppen.append({"kennzahl": c, "einheit": "cm" if hoehe else c[c.rfind("[") + 1:-1],
                                "geschlecht": sex, "merkmale": {"gruppe": name}, "n_art": "personen",
                                "alter_min": float(t.alter.min()), "alter_max": float(t.alter.max()),
                                **kennwerte(t[c].dropna() * (100 if hoehe else 1))})
    pruef = {}
    for seite in ("BILATERAL", "LEFT"):
        def sp(teil):
            return d[next(c for c in spalten if c.startswith(f"CMJ_{seite}_") and teil in c)]
        po, h1, h2, ratio = sp("Push Off FI ["), sp("1st half"), sp("2nd half"), sp("Ratio between")
        rfd = sp("Eccentric RFD")
        pruef[seite] = {
            "max_abw_impuls_gesamt_gegen_haelften": float((po - h1 - h2).abs().max()),
            "verhaeltnis_abw_ueber_10_prozentpunkte": int(((ratio - h1 / h2 * 100).abs() > 10).sum()),
            "max_abw_sprunghoehe_absprung_gegen_flugzeit_cm": float((sp("Take Off V") - sp("Flight T")).abs().max() * 100),
            "rfd_bereich_N_je_s": [float(rfd.min()), float(rfd.max())],
            "korrelation_rfd_koerpermasse": float(np.corrcoef(rfd, d.BodyMass)[0, 1]),
        }
    pruef["doppelte_zeilen"] = int(d.duplicated().sum())
    pruef["gleiche_messwerte_(hoehe,flug,rfd)"] = int(d.duplicated(spalten[6:9]).sum())
    schreibe("cmj_bremsimpuls", {"zeilen": len(d), "personen": len(d), "ausschluesse": [],
                                 "datenpruefung": pruef, "gruppen": gruppen})
    return d, gruppen, pruef


# ---------- Schwimmen ----------
def bccg(p, l, m, s, z_stellen=None):
    """Quantil Box-Cox-Cole-Green ohne Stutzung; z wahlweise gerundet (so rechnen die Autoren)."""
    z = NormalDist().inv_cdf(p)
    if z_stellen is not None:
        z = round(z, z_stellen)
    return m * math.exp(s * z) if l == 0 else m * (1 + l * s * z) ** (1 / l)


def schwimmen():
    wb = openpyxl.load_workbook(ROH / "schwimmen-born/esm1.xlsx", read_only=True, data_only=True)
    tabellen, med = [], {}
    maxabw = {"z_exakt": 0.0, "z_3_stellen": 0.0, "gegenrichtung": 0.0}
    nicht_monoton = c50 = luecken = 0
    for blatt in wb.sheetnames[2:]:
        sex, lage, strecke, art = blatt.split("_")
        rows = list(wb[blatt].iter_rows(values_only=True))
        kopf = rows[0]
        for r in rows[1:]:
            if any(v is None for v in r):
                luecken += 1
                continue
            alter, l, m, s = r[:4]
            alt = {int(k[1:]): v for k, v in zip(kopf[4:], r[4:])}
            neu = {p: bccg(1 - p / 100, l, m, s, 3) for p in alt}
            for name, q in (("z_exakt", {p: bccg(1 - p / 100, l, m, s) for p in alt}), ("z_3_stellen", neu),
                            ("gegenrichtung", {p: bccg(p / 100, l, m, s, 3) for p in alt})):
                maxabw[name] = max(maxabw[name], max(abs(q[p] - alt[p]) for p in alt))
            nicht_monoton += int(not all(alt[p] < alt[p - 1] for p in range(99, 1, -1)))
            c50 += int(abs(alt[50] - m) > 1e-6)
            med[(sex, lage, int(strecke), art, str(alter))] = alt
            tabellen.append({"geschlecht": "m" if sex == "M" else "w", "lage": lage, "strecke": int(strecke),
                             "art": art, "alter": alter, "lambda": l, "mu": m, "sigma": s,
                             "perzentil_richtung": "hoch_ist_besser",
                             "perzentile": {str(p): alt[p] for p in sorted(alt)},
                             "perzentile_nachgerechnet": {str(p): neu[p] for p in sorted(neu)}})
    vergleich = []
    for (sex, lage, strecke, art, alter), q in med.items():
        if art != "cross":
            continue
        lq = med.get((sex, lage, strecke, "long", alter))
        if lq:
            vergleich.append({"geschlecht": sex, "lage": lage, "strecke": strecke, "alter": alter,
                              **{f"long_minus_cross_p{p}_s": lq[p] - q[p] for p in (90, 50, 10)},
                              "long_minus_cross_p50_prozent": (lq[50] / q[50] - 1) * 100})
    zusammen = {}
    for a in dict.fromkeys(v["alter"] for v in vergleich):
        t = [v for v in vergleich if v["alter"] == a]
        zusammen[a] = {f"median_prozent_p{p}": float(np.median(
            [v[f"long_minus_cross_p{p}_s"] / med[(v["geschlecht"], v["lage"], v["strecke"], "cross", a)][p] * 100 for v in t]))
            for p in (90, 50, 10)}
    # Plausibilität: Medianzeit steigt mit der Strecke
    strecke_falsch = 0
    for k1, q1 in med.items():
        for k2, q2 in med.items():
            if k1[:2] == k2[:2] and k1[3:] == k2[3:] and k1[2] < k2[2] and q1[50] >= q2[50]:
                strecke_falsch += 1
    schreibe("schwimmen", {"art": "modelliert", "blaetter": len(wb.sheetnames) - 2, "tabellenzeilen": len(tabellen),
                           "pruefung": {"max_abweichung_s": maxabw, "zeilen_nicht_monoton": nicht_monoton,
                                        "zeilen_c50_ungleich_mu": c50, "altersstufen_ohne_werte": luecken,
                                        "median_nicht_steigend_mit_strecke": strecke_falsch},
                           "quer_gegen_laengs_je_alter": zusammen, "quer_gegen_laengs": vergleich,
                           "tabellen": tabellen})
    return tabellen, maxabw, zusammen, med, (nicht_monoton, c50, luecken, strecke_falsch)


if __name__ == "__main__":
    AUS.mkdir(exist_ok=True)
    g = sprint()
    print("Sprint n / Median")
    for x in g:
        if x["kennzahl"] == "t10" or (not x["merkmale"]):
            print(x["kennzahl"], x["geschlecht"], x["merkmale"], x["n"], x["p50"])
    for x in g:
        if x["kennzahl"] == "t40" and x["merkmale"]:
            print(" t40", x["geschlecht"], x["merkmale"], x["n"], x["p50"])
    d, jg = jugend()
    print("Jugend", len(d), d.GURPO.value_counts().to_dict(), {x["kennzahl"] + str(x["merkmale"]["gruppe"]): x["n"] for x in jg if x["kennzahl"] in ("CMJPRE", "ACCMAXPRE", "V10PRE")})
    _, cg, pr = cmj()
    for x in cg:
        if "LEFT" not in x["kennzahl"]:
            print(x["geschlecht"], x["merkmale"]["gruppe"], x["kennzahl"][14:60], x["n"], x["p50"])
    print(pr)
    t, m, z, med, rest = schwimmen()
    print("Schwimmen", len(t), m, rest, z)
    for k in med:
        if k[1:3] == ("FR", 100) and k[4] in ("10", "15", "21-26"):
            print(k, med[k][50])
