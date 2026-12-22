"""Blinde Zweitrechnung zu Nachtrag 14. Aufruf: python3 -I n14_zweit.py"""
import json
import numpy as np
import pandas as pd

B = "/home/user/forschungsdaten/"
SEED, ZIEH = 20261222, 2000
P = [5, 10, 25, 50, 75, 90, 95]
report = {}


def boot(x, ps):
    r = np.random.default_rng(SEED)
    q = np.empty((ZIEH, len(ps)))
    for i in range(0, ZIEH, 100):
        s = x[r.integers(0, len(x), (100, len(x)))]
        q[i:i + 100] = np.percentile(s, ps, axis=1).T
    return np.percentile(q, [2.5, 97.5], axis=0).T


def stufen(n):
    if n >= 400: return [5, 10, 25, 50, 75, 90, 95]
    if n >= 200: return [10, 25, 50, 75, 90]
    if n >= 120: return [25, 50, 75]
    if n >= 50: return [50]
    return []


def rnd(v, step):
    return round(round(float(v) / step) * step, 6)


def gruppe(test, sex, lo, hi, x, step, proben):
    x = np.asarray(x, float)
    n = len(x)
    e = dict(test=test, geschlecht=sex, alter_von=lo, alter_bis=hi, n=n)
    e.update({f"p{p}": None for p in P})
    e.update(orientierung=None, ki95=None, halbbreite_prozent=None, proben=[])
    med = float(np.median(x)) if n else None
    ps = stufen(n)
    if n >= 30:
        use = ps or [50]
        ki = boot(x, use)
        names = [f"p{p}" for p in ps] or ["orientierung"]
        for k, p in zip(names, use):
            e[k] = float(np.percentile(x, p))
        e["ki95"] = {k: [float(a), float(b)] for k, (a, b) in zip(names, ki)}
        hb = {k: 100 * (rnd(b, step) - rnd(a, step)) / 2 / abs(rnd(np.percentile(x, p), step))
              for k, p, (a, b) in zip(names, use, ki)}
        key = "p50" if ps else "orientierung"
        e["halbbreite_prozent"] = hb[key]
        e["halbbreite_je_angabe"] = hb
        raw = ki[use.index(50)]
        e["halbbreite_prozent_ungerundet"] = float(100 * (raw[1] - raw[0]) / 2 / abs(med))
    for art, y in proben:
        y = np.asarray(y, float)
        m = float(np.median(y)) if len(y) else None
        e["proben"].append(dict(art=art, n=len(y), median=m,
                                abweichung_prozent=None if m is None or med is None else 100 * (m - med) / abs(med)))
    return e


out = []

# ---------- 1000 m ----------
def china(path, sheet):
    d = pd.read_excel(B + path, sheet_name=sheet)
    col = [c for c in d.columns if c.startswith("1000")][0]
    rep = {"zeilen": len(d), "doppelte_alle_gleich": int(d.duplicated().sum())}
    male_all = d.iloc[:, 0].astype(str).str.strip().isin(["Male", "1"])
    rep["doppelte_davon_maennlich"] = int((d.duplicated() & male_all).sum())
    d = d.drop_duplicates()
    m = d[d.iloc[:, 0].astype(str).str.strip().isin(["Male", "1"])]
    rep["maenner"] = len(m)
    rep["fehlend"] = int(m[col].isna().sum())
    m = m[m[col].notna()]
    rep["unter_140"] = int((m[col] < 140).sum())
    rep["ueber_600"] = int((m[col] > 600).sum())
    m = m[(m[col] >= 140) & (m[col] <= 600)]
    a = np.floor(m.iloc[:, 1].astype(float))
    rep["je_alter"] = {int(k): int(v) for k, v in a.value_counts().sort_index().items()}
    report[f"{path.split('/')[0]} {sheet}"] = rep
    return pd.DataFrame({"a": a, "t": m[col].astype(float)})


C = "china-studierende-20293/peerj-13-20293-s002.xlsx"
y = {s: china(C, s) for s in ["Y2019", "Y2020", "Y2021"]}
z = china("china-studierende-335309/pone.0335309.s002.xls", "Y2018")
for age in range(18, 23):
    f = lambda d: d.t[d.a == age]
    out.append(gruppe("run_1000m", "m", age, age, f(y["Y2019"]), 1,
                      [("blatt_2020", f(y["Y2020"])), ("blatt_2021", f(y["Y2021"])),
                       ("zweite_hochschule_2018_nur_bericht", f(z))]))


# Häufung: (g-5, g] gegen (g, g+5], g Vielfaches von 5 s
def haeufung(t):
    t = np.asarray(t, float)
    res = []
    for g in range(145, 600, 5):
        v = int(((t > g - 5) & (t <= g)).sum())
        n = int(((t > g) & (t <= g + 5)).sum())
        if v > 2 * n:
            res.append([g, v, n])
    return res


hf = {}
for name, d in [("Y2019", y["Y2019"]), ("Y2020", y["Y2020"]), ("Y2021", y["Y2021"]), ("H2_2018", z)]:
    for lab, t in [("18-22", d.t[(d.a >= 18) & (d.a <= 22)])] + [(str(a), d.t[d.a == a]) for a in range(18, 23)]:
        fl = haeufung(t)
        hf[f"{name} {lab}"] = {"alle_spruenge": len(fl), "mit_mind_20_davor": [f for f in fl if f[1] >= 20]}
    t = d.t[(d.a >= 18) & (d.a <= 22)].astype(int)
    sek = (t % 60).value_counts()
    hf[f"{name} sekunden"] = {
        "je_sek_00_10_20_30_40_50": int(sum(sek.get(s, 0) for s in range(0, 60, 10))),
        "je_sek_01_bis_05": {s: int(sek.get(s, 0)) for s in range(1, 6)},
        "endziffer": {int(k): int(v) for k, v in (t % 10).value_counts().sort_index().items()},
        "mittel": float(t.mean()), "anteil_ganz": 1.0}
report["haeufung"] = hf

# ---------- Läufe ----------
v = pd.read_excel(B + "figshare-4442066/13102_2016_52_MOESM2_ESM.xlsx", sheet_name=0)
report["vickers"] = {"zeilen": len(v), "doppelte_alle_spalten": int(v.duplicated().sum()),
                     "doppelte_ohne_id": int(v.drop(columns="id").duplicated().sum()),
                     "doppelte_id": int(v.id.duplicated().sum())}
v["a"] = np.floor(v.age)
AG = [(18, 29), (30, 39), (40, 49), (50, 59), (60, 69)]
for test, col, di, lo, hi in [("run_5k", "k5_ti", "k5_di", 720, 5400), ("run_10k", "k10_ti", "k10_di", 1560, 10800),
                              ("marathon_finish_time", "mf_ti", "mf_di", 7200, 28800)]:
    d = v[v[col].notna()]
    rep = {"ohne_zeit": int(v[col].isna().sum()), "mit_zeit": len(d),
           "unter_grenze": int((d[col] < lo).sum()), "ueber_grenze": int((d[col] > hi).sum()),
           "geschlecht_fehlt": int(d.female.isna().sum()), "alter_fehlt": int(d.a.isna().sum())}
    d = d[(d[col] >= lo) & (d[col] <= hi)]
    rep["unter_18"] = int((d.a < 18).sum())
    rep["ab_70"] = int((d.a >= 70).sum())
    rep["nicht_ganze_sekunden"] = int((d[col] % 1 != 0).sum())
    rep["anteil_volle_minuten"] = float((d[col] % 60 == 0).mean())
    report[test] = rep
    for sex, fv in [("m", 0), ("w", 1)]:
        for a0, a1 in AG:
            g = d[(d.female == fv) & (d.a >= a0) & (d.a <= a1)]
            out.append(gruppe(test, sex, a0, a1, g[col], 1,
                              [("ohne_sehr_schwer_und_sehr_schnell", g[col][~g[di].isin([1, 5])]),
                               ("ohne_volle_minuten", g[col][g[col] % 60 != 0])]))

# ---------- Ruffier ----------
r = pd.read_excel(B + "dryad-vh610/data.xlsx", sheet_name=0)
rep = {"zeilen": len(r), "doppelte": int(r.duplicated().sum())}
r = r.drop_duplicates()
rep.update(rdi_fehlt=int(r.RDI.isna().sum()), unter=int((r.RDI < -10).sum()), ueber=int((r.RDI > 30).sum()))
r = r[r.RDI.between(-10, 30)]
r = r.assign(a=np.floor(r.Age))
report["ruffier"] = rep
for sex, gv in [("m", 1), ("w", 0)]:
    for a0, a1 in [(None, 17)] + AG + [(70, None)]:
        g = r[(r.Gender == gv) & (r.a >= (a0 or 0)) & (r.a <= (a1 or 200))]
        if len(g) == 0:
            continue
        out.append(gruppe("ruffier_dickson_test", sex, a0, a1, g.RDI, 0.1, []))

json.dump(out, open(B + "kontrolle/n14_zweit.json", "w"), indent=1, ensure_ascii=False)
print(json.dumps(report, ensure_ascii=False))
for e in out:
    k = "p50" if e["p50"] is not None else "orientierung"
    print(e["test"], e["geschlecht"], e["alter_von"], e["alter_bis"], "n", e["n"], k, e[k],
          "ki", e["ki95"] and [round(q, 2) for q in e["ki95"][k]],
          "hb", e["halbbreite_prozent"] and round(e["halbbreite_prozent"], 2),
          "maxhb", e.get("halbbreite_je_angabe") and round(max(e["halbbreite_je_angabe"].values()), 2),
          "|", "; ".join(f"{p['art'][:12]} {p['n']} {p['median']} {None if p['abweichung_prozent'] is None else round(p['abweichung_prozent'],2)}" for p in e["proben"]))
