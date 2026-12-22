"""Zweite, unabhängige Rechnung zu OpenPowerlifting (STATISTIKPLAN.md §7).

Aufruf: python3 -I kontrolle_opl.py <opl.csv> <ausgabe.json>
Namen werden nach dem Einlesen durch zufällige Laufnummern ersetzt und nie geschrieben.
"""
import json
import sys

import numpy as np
import pandas as pd

AB, BIS = "2020-01-01", "2026-12-19"
ALTER = [(14, 17), (18, 19), (20, 29), (30, 39), (40, 49), (50, 59), (60, 69), (70, 79)]
KLASSEN = {"F": [43, 47, 52, 57, 63, 69, 76, 84], "M": [53, 59, 66, 74, 83, 93, 105, 120]}
UEBUNGEN = {"kniebeuge": "Best3SquatKg", "bankdruecken": "Best3BenchKg", "kreuzheben": "Best3DeadliftKg"}
MINDEST = {5: 400, 10: 200, 25: 120, 50: 50, 75: 120, 90: 200, 95: 400}
ZIEHUNGEN, STARTWERT = 2000, 20261222


def lesen(pfad):
    """Blockweise einlesen; Datum, Sanctioned, Platz und Geschlecht werden dabei gefiltert."""
    spalten = ["Name", "Sex", "Event", "Equipment", "Age", "BodyweightKg", "Place", "Tested",
               "Federation", "ParentFederation", "Date", "Sanctioned", *UEBUNGEN.values()]
    text = ["Name", "Sex", "Event", "Equipment", "Place", "Tested", "Federation", "ParentFederation", "Date", "Sanctioned"]
    teile, trichter, sanktion_leer = [], {}, 0

    def zaehle(grund, k):
        trichter[grund] = trichter.get(grund, 0) + int(k)

    for t in pd.read_csv(pfad, usecols=spalten, chunksize=400_000, dtype={s: str for s in text}):
        zaehle("zeilen_gesamt", len(t))
        sanktion_leer += t.Sanctioned.isna().sum()
        for grund, weg in [
            ("vor_2020", lambda d: d.Date < AB),
            ("nach_stand_der_datei", lambda d: d.Date > BIS),
            ("nicht_sanctioned", lambda d: d.Sanctioned != "Yes"),
            ("platz_dq_dd_ns_oder_leer", lambda d: ~(d.Place.str.fullmatch(r"\d+|G").fillna(False).astype(bool))),
            ("geschlecht_nicht_m_f", lambda d: ~d.Sex.isin(["M", "F"])),
            ("alter_fehlt", lambda d: d.Age.isna()),
            ("koerpergewicht_fehlt", lambda d: d.BodyweightKg.isna()),
            ("ausruestung_unlimited_straps", lambda d: ~d.Equipment.isin(["Raw", "Wraps", "Single-ply", "Multi-ply"])),
            ("wettkampfart_nicht_sbd_b_d", lambda d: ~d.Event.isin(["SBD", "B", "D"])),
        ]:
            m = weg(t)
            zaehle(grund, m.sum())
            t = t[~m]
        teile.append(t.drop(columns=["Sanctioned", "Place"]))
    d = pd.concat(teile, ignore_index=True)
    # Namen -> zufällige Laufnummern, Namensspalte verwerfen
    codes, eindeutig = pd.factorize(d.pop("Name"))
    anzahl = len(eindeutig)
    del eindeutig
    d["person"] = np.random.default_rng().permutation(anzahl)[codes].astype(np.int32)
    for s in ["Sex", "Event", "Equipment", "Tested", "Federation", "ParentFederation", "Date"]:
        d[s] = d[s].fillna("").astype("category")
    d["Date"] = d.Date.astype(str).astype("datetime64[s]")
    return d, trichter, int(sanktion_leer)


def altersgruppe(alter):
    """Index der Altersgruppe; -1 ausserhalb, -2 ungenaues Alter über eine Grenze."""
    def idx(a):
        e = np.full(len(a), -1, np.int8)
        for i, (u, o) in enumerate(ALTER):
            e[(a >= u) & (a <= o)] = i
        return e
    unten = np.floor(alter)
    ungenau = alter != unten
    g, h = idx(unten), idx(unten + ungenau)
    return np.where(g == h, g, np.where((g >= 0) | (h >= 0), -2, -1)).astype(np.int8)


def kennwerte(x, rng):
    """Typ-7-Perzentile; Bootstrap exakt über die Ränge der Ordnungsstatistiken (Beta)."""
    x = np.sort(x)
    n = len(x)
    erg = {"n": n}
    for p, mindest in MINDEST.items():
        if n < mindest:
            erg[f"p{p}"] = None
            continue
        erg[f"p{p}"] = float(np.percentile(x, p))
        h = (n - 1) * p / 100
        k = int(np.floor(h))
        u = rng.beta(k + 1, n - k, ZIEHUNGEN)
        v = u + (1 - u) * rng.beta(1, max(n - k - 1, 1), ZIEHUNGEN)
        a = x[np.minimum((n * u).astype(np.int64), n - 1)]
        b = x[np.minimum((n * v).astype(np.int64), n - 1)]
        werte = a + (h - k) * (b - a)
        erg.setdefault("ki95", {})[f"p{p}"] = [float(q) for q in np.percentile(werte, [2.5, 97.5])]
    return erg


def je_person(d, schluessel, wahl="juengster"):
    """Eine Zeile je Person und Gruppe. Gleicher Tag: höchste Last, dann geringeres Körpergewicht."""
    folge = {"juengster": (["Date", "kg", "BodyweightKg"], [False, False, True]),
             "erster": (["Date", "kg", "BodyweightKg"], [True, False, True]),
             "bester": (["kg", "Date", "BodyweightKg"], [False, False, True])}[wahl]
    s = d.sort_values(folge[0], ascending=folge[1], kind="stable")
    return s.drop_duplicates(schluessel + ["person"])


def main(pfad, ziel):
    d, trichter, sanktion_leer = lesen(pfad)
    pruef = {"sanctioned_leer_roh": sanktion_leer}
    rng = np.random.default_rng(STARTWERT)

    alter = d.Age.to_numpy()
    rest = alter % 1
    pruef["alter_bruchteile"] = {str(k): int(v) for k, v in pd.Series(rest).value_counts().items()}
    d["ag"] = altersgruppe(alter)
    trichter["alter_ausserhalb_14_79"] = int((d.ag == -1).sum())
    trichter["ungenaues_alter_ueber_gruppengrenze"] = int((d.ag == -2).sum())
    pruef["halbe_alter_nach_filtern"] = int((rest != 0).sum())
    pruef["halbe_alter_davon_verwendet"] = int(((rest != 0) & (d.ag >= 0)).sum())

    # Verdächtige Werte (nur gezählt, nicht entfernt)
    bw = d.BodyweightKg
    pruef["koerpergewicht"] = {"min": float(bw.min()), "max": float(bw.max()), "unter_25": int((bw < 25).sum()),
                               "ueber_220": int((bw > 220).sum()), "kleiner_gleich_0": int((bw <= 0).sum())}
    pruef["alter_bereich"] = [float(alter.min()), float(alter.max())]
    for name, s in UEBUNGEN.items():
        v = d[s]
        pruef[name] = {"max": float(v.max()), "negativ": int((v < 0).sum()), "null": int((v == 0).sum()),
                       "ueber_600kg": int((v > 600).sum()), "ueber_5x_kg": int((v / bw > 5).sum()),
                       "unter_10kg_positiv": int(((v > 0) & (v < 10)).sum())}

    # Altersprünge je Person: implizites Geburtsjahr streut um mehr als 2 Jahre
    gj = pd.DataFrame({"person": d.person, "gj": d.Date.dt.year - d.Age}).groupby("person").gj.agg(["min", "max"])
    pruef["personen_geburtsjahr_spanne_ueber_2"] = int(((gj["max"] - gj["min"]) > 2).sum())
    pruef["personen_beide_geschlechter"] = int((d.groupby("person").Sex.nunique() > 1).sum())
    pruef["personen_in_mehreren_altersgruppen"] = int((d[d.ag >= 0].groupby("person").ag.nunique() > 1).sum())

    d = d[d.ag >= 0].reset_index(drop=True)
    d["geprueft"] = d.Tested.astype(str) == "Yes"
    for s in ["Sex", "Event", "Equipment"]:
        d[s] = d[s].astype(str)
    klasse = np.empty(len(d), dtype=object)
    for g, grenzen in KLASSEN.items():
        m = (d.Sex == g).to_numpy()
        namen = np.array([str(x) for x in grenzen] + [f"{grenzen[-1]}+"], dtype=object)
        klasse[m] = namen[np.searchsorted(grenzen, d.BodyweightKg.to_numpy()[m], side="left")]
    d["klasse"] = klasse
    pruef["gewicht_genau_auf_klassengrenze"] = int(sum(
        ((d.Sex == g) & d.BodyweightKg.isin(gr)).sum() for g, gr in KLASSEN.items()))

    # Mehrere Zeilen derselben Person am selben Tag (gleiche Wertgruppe)
    k = ["person", "Date", "Equipment", "Event", "geprueft"]
    mehr = d[d.duplicated(k, keep=False)]
    gm = mehr.groupby(k)
    pruef["mehrfach_am_tag"] = {"faelle": int(gm.ngroups), "zeilen": len(mehr)}
    for name, s in [*UEBUNGEN.items(), ("koerpergewicht", "BodyweightKg")]:
        pruef["mehrfach_am_tag"][f"faelle_{name}_verschieden"] = int((gm[s].nunique() > 1).sum())

    gruppen, gegen, zaehler = [], [], {"keine_gueltige_last_zeilen": 0}
    zaehler["keine_gueltige_last_zeilen"] = int((~(d[list(UEBUNGEN.values())] > 0).any(axis=1)).sum())
    trichter.update(zaehler)
    pruef["zeilen_verwendbar"] = int(len(d)) - zaehler["keine_gueltige_last_zeilen"]
    pruef["personen_verwendbar"] = int(d.person[(d[list(UEBUNGEN.values())] > 0).any(axis=1)].nunique())

    for eq in ["Raw", "Wraps", "Single-ply", "Multi-ply"]:
        for ev, art, uebungen in [("SBD", "dreikampf", list(UEBUNGEN)), ("B", "einzel", ["bankdruecken"]),
                                  ("D", "einzel", ["kreuzheben"])]:
            for gepr in [True, False]:
                basis = d[(d.Equipment == eq) & (d.Event == ev) & (d.geprueft == gepr)]
                haupt = eq == "Raw" and ev == "SBD" and gepr
                for ue in uebungen:
                    t = basis[basis[UEBUNGEN[ue]] > 0].assign(kg=lambda x: x[UEBUNGEN[ue]])
                    ebenen = [["Sex", "ag"]] + ([["Sex", "klasse", "ag"]] if haupt else [])
                    for ebene in ebenen:
                        e = je_person(t, ebene)
                        for schl, g in e.groupby(ebene, sort=True):
                            kopf = {"ausruestung": eq, "art": art, "geprueft": gepr, "uebung": ue,
                                    "geschlecht": {"M": "m", "F": "w"}[schl[0]],
                                    "klasse": schl[1] if len(ebene) == 3 else None,
                                    "alter_von": ALTER[schl[-1]][0], "alter_bis": ALTER[schl[-1]][1]}
                            kg = g.kg.to_numpy(float)
                            gruppen.append({**kopf, "kennzahl": "last_kg", **kennwerte(kg, rng)})
                            gruppen.append({**kopf, "kennzahl": "last_je_kg",
                                            **kennwerte(kg / g.BodyweightKg.to_numpy(float), rng)})
                    if haupt:  # Gegenproben nur für den Bericht
                        ipf = t.ParentFederation.astype(str) == "IPF"
                        for name, q in [("erster", je_person(t, ["Sex", "ag"], "erster")),
                                        ("bester", je_person(t, ["Sex", "ag"], "bester")),
                                        ("ipf", je_person(t[ipf], ["Sex", "ag"])),
                                        ("nicht_ipf", je_person(t[~ipf], ["Sex", "ag"]))]:
                            for (sx, ag), g in q[q.ag == 2].groupby(["Sex", "ag"]):
                                gegen.append({"variante": name, "uebung": ue, "geschlecht": sx, "n": len(g),
                                              "median_kg": float(g.kg.median()),
                                              "median_je_kg": float((g.kg / g.BodyweightKg).median())})
    with open(ziel, "w") as f:
        json.dump({"datensatz": "openpowerlifting", "stand": BIS, "trichter": trichter, "pruefungen": pruef,
                   "gegenproben": gegen, "gruppen": gruppen}, f, indent=1, ensure_ascii=False)
    print(json.dumps({"trichter": trichter, "pruefungen": pruef, "gegen": gegen, "gruppen": len(gruppen)}, indent=1))
    for g in gruppen:
        if (g["ausruestung"], g["art"], g["klasse"], g["alter_von"]) in [("Raw", "dreikampf", None, 20), ("Raw", "einzel", None, 20)]:
            print(g["art"], g["geprueft"], g["geschlecht"], g["uebung"], g["kennzahl"], g["n"], g["p50"], g.get("ki95", {}).get("p50"))


main(sys.argv[1], sys.argv[2])
