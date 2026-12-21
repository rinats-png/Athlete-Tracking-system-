#!/usr/bin/env python3
"""Gegenrechnung des KYDON-Finanzmodells v2 (Paket H, Stand 21.12.2026).

Dieses Skript ist die unabhängige Python-Fassung derselben Logik, die in
KYDON-Finanzmodell-v2.xlsx als Formeln steht. Es dient der Prüfung:
Excel (nach LibreOffice-Neuberechnung) und Python müssen auf den Cent übereinstimmen.

Aufruf:  python3 pruefung.py            -> schreibt ergebnis-python.json
         python3 pruefung.py --bericht  -> druckt Kernzahlen

Keine Marktdaten im Code. Alle Werte stehen in PARAM; Herkunft in PARAM_QUELLE.
"""
import json
import os
import sys

HORIZONT = 120  # Monate; Monatstabelle zeigt 1-60, Jahresübersicht 10 Jahre
MARKTEN = ["DE", "DACH", "INT"]
MODELLE = ["SCHLANK", "WACHSTUM"]
MARKETING_VARIANTEN = [0, 100, 250, 500, 1000, 2500]
SEGMENTE = ["Privat", "Coach", "Personal Trainer", "Studio", "Verein"]
SCHWELLEN = [1000, 2500, 5000, 10000, 25000, 50000, 100000]

# ---------------------------------------------------------------- Parameter
# Jeder Wert hat eine Herkunft in PARAM_QUELLE:
#   A Primärquelle (Repo oder Hersteller-Seite, mit Abruf), H Paket-H-Annahme,
#   CG ChatGPT-Vergleichsanalyse (ungeprüft), E eigene Annahme/Platzhalter, U unbekannt
PARAM = {
    # Einmalkosten (Recht 1.500, Apple 90, Google 23)
    "einmal": 1613.0,
    # Organisches Wachstum und Obergrenze: werden aus PARAM_ORG[SZENARIO_ORG] gesetzt (siehe unten)
    "o1": None,                # organische Registrierungen Monat 1 (gesamt)
    "g_org": None,             # Wachstum je Monat
    "g_tage": None,            # Wachstumsphase in Monaten, danach flach
    "omax": 5000.0,            # Sättigungsgrenze organisch je Monat (nicht bindend)
    # Funnel
    "inst": 1.0,               # Installationen je Registrierung
    "inakt": 0.03,             # Inaktivierung registrierter Bestand je Monat
    "aktiv": 0.35,             # aktiv je registriertem Bestand
    "testq": 0.10,             # Testabonnenten je aktivem Nutzer (nur Anzeige)
    # Variable Kosten
    "var_aktiv": 0.02,         # je aktivem Nutzer und Monat
    "var_athlet": 0.10,        # je betreutem Athlet und Monat (Zahlung je Athlet)
    # Gebühren
    "store_anteil": 0.70,
    "ios_anteil": 0.50,
    "apple1_anteil": 0.50,
    "apple_jahr1": 0.30,
    "apple_ab2": 0.15,
    "google": 0.15,
    "stripe_proz": 0.015,
    "stripe_fix": 0.25,
    # Zusätzliche zahlungswirksame Kosten (separat von Abos und Eigenarbeit)
    "ki_kosten": 50.0,         # KI-/API-/Automatisierungskosten zusätzlich je Monat (E, Platzhalter)
    "video_kosten": 30.0,      # Videoproduktion zusätzlich je Monat (E, Platzhalter)
    # Marketing (Basis 0 EUR; Varianten nur Sensitivität)
    "cpr": 3.0,                # Kosten je werblicher Registrierung
    "regel_aktiv": 1,          # 1 = Marketing wird bei dauerhaft unwirtschaftlicher Akquisition gesenkt
    "regel_schwelle": 1.0,     # unwirtschaftlich, wenn CAC > LTV x Schwelle
    "regel_n": 3,              # Monate in Folge
    "regel_red": 1.0,          # Senkung je Monat (1.0 = auf null)
    # Konsum-Pfad Privat
    "konv_privat_pm": None,    # wird aus aktiv x konv gerechnet
}

# Organik-Szenarien (Block 1). Quelle: Organik-Modell, Branch research/kydon-marktanalyse-m1,
# docs/marktanalyse/m1/modell/organisch/ (organisch-rechnung.py, SZ-Tabelle).
# o1 = 43 Veröffentlichungen x V x 0,6 (Einmalzählung) x p x c x 0,25 (Installation) x 0,70 (Registrierung).
#   niedrig: V 300,  p 1,0 %, c 1,5 %  -> 0,203 Reg./Monat
#   mittel:  V 1.200, p 2,0 %, c 2,5 % -> 2,709 Reg./Monat, Wachstum 1 %/Monat in 11 Schritten (Monate 1-12), dann flach
#   hoch:    V 4.000, p 2,5 %, c 3,0 % -> 13,545 Reg./Monat, Wachstum 2 %/Monat in 11 Schritten, dann flach
# vergleich300: Vergleichsannahme ohne Quelle (ChatGPT-Vorlage: 300 im ersten Monat), kein Wachstum
SZENARIEN_ORG = ["niedrig", "mittel", "hoch", "vergleich300"]
SZENARIO_ORG = "mittel"   # Basisfall
PARAM_ORG = {
    "niedrig":     {"o1": 0.203175, "g_org": 0.00, "g_tage": 11},
    "mittel":      {"o1": 2.709,    "g_org": 0.01, "g_tage": 11},
    "hoch":        {"o1": 13.545,   "g_org": 0.02, "g_tage": 11},
    "vergleich300": {"o1": 300.0,   "g_org": 0.00, "g_tage": 24},
}
PARAM.update(PARAM_ORG[SZENARIO_ORG])

# Markt-Szenarien (Spalten DE, DACH, INT)
PARAM_MARKT = {
    "reich": {"DE": 1.0, "DACH": 1.0, "INT": 1.0},          # Reichweitenfaktor (neutral, keine Marktdaten)
    "cpr_faktor": {"DE": 1.0, "DACH": 1.2, "INT": 1.5},     # Platzhalter
    "vat": {"DE": 0.19, "DACH": 0.19, "INT": 0.19},          # DE gesetzlich; AT/CH nicht getrennt modelliert
    "zusatz_fix": {"DE": 0.0, "DACH": 150.0, "INT": 600.0},  # Lokalisierung/Recht, Platzhalter
}

# Modelle: Fixkosten je Monat, Personal ab Monat 13
PARAM_MODELL = {
    "fix": {"SCHLANK": 490.0, "WACHSTUM": 490.0},  # Hosting, DB, Backup, Speicher, Monitoring, Versicherung, Steuerberatung, Recht, Support (H-Werte); ohne externe Entwicklung
    "personal": {"SCHLANK": 0.0, "WACHSTUM": 4000.0},   # Wachstum: Platzhalter, keine Quelle
    "personal_ab": 13,
    "eigenzeit_h": {"SCHLANK": 60.0, "WACHSTUM": 60.0},  # nur Anzeige, kein Zahlungsfluss
}

# Segmente. Reihenfolge wie SEGMENTE
PARAM_SEG = {
    "anteil_org": [0.95, 0.03, 0.015, 0.003, 0.002],     # Anteil organischer Registrierungen (E)
    "konv": [0.03, 0.05, 0.05, 0.02, 0.01],              # aktiv -> zahlend (Privat H, B2B E)
    "aj": [0.5, 1.0, 1.0, 1.0, 1.0],                      # Jahresanteil (Privat H, B2B E)
    "churn": [0.053, 0.0, 0.0, 0.0, 0.0],                 # monatliche Kündigung Monatsabos (K07, Stufe D, kategorieübergreifend)
    "rho": [0.25, 0.8, 0.8, 0.8, 0.8],                    # erste Verlängerung Jahresabo (K05 Median H&F, Stufe C; B2B E)
    "py_brut": [69.0, 149.0, 349.0, 649.0, 999.0],        # Jahrespreis (Privat: Mix Plus/Pro, Repo; B2B: Repo-Staffel netto)
    "pm_brut": [6.99, 149.0 / 12, 349.0 / 12, 649.0 / 12, 999.0 / 12],  # Monatspreis
    "athlet": [1, 10, 30, 75, 150],                       # betreute Athleten je Zahler (Repo-Staffel 10/30/75/150)
}

# Quelle je Parameter (Kurzform, siehe Eingaben-Blatt)
PARAM_QUELLE = {
    "o1": "Organik-Modell (Branch 4fe737d), Szenario-Schalter; Vergleich 300 nur als Annahme ohne Quelle",
    "g_org": "Organik-Modell: 0 % (niedrig), 1 % (mittel), 2 % (hoch) je Monat in 11 Schritten; CG 4 % und H 1,5 % nur Sensitivität",
    "aktiv": "H 35 % (Platzhalter in H)",
    "inakt": "E Platzhalter",
    "konv_privat": "H: 3 % aktiv->zahlend (ungeprüft); CG-Ansatz 5 % der Registrierungen als Vergleich",
    "churn_privat": "5,3 %/Monat (K07, Stufe D, kategorieübergreifend); H 5 %; CG 15 % ohne Quelle (Sensitivität)",
    "rho_privat": "25 % Median Health & Fitness (K05, Stufe C); CG 35 % oberes Viertel (Sensitivität)",
    "preis_privat": "Repo: Plus 49 €/Jahr, Pro 99 €/Jahr (A, intern); Monat 4,99/9,99 € nur H-Hypothese (E)",
    "preis_b2b": "Repo src/data/pricing.ts: Coach Start 149, Team 349, Pro 649, Club 999 €/Jahr (A, intern)",
    "athlet": "Repo-Staffel 10/30/75/150 Athleten (A, intern)",
    "gebuehr": "Apple 30 %/15 %, Google 15 %, Stripe 1,5 % + 0,25 € (A, S01–S04)",
    "cpr": "CG 3 € je werblicher Registrierung (ungeprüft)",
    "vat": "DE 19 % gesetzlich; AT/CH nicht getrennt",
}

# ---------------------------------------------------------------- Kern


def _seg_param(seg, key):
    return PARAM_SEG[key][seg]


def fees_rates(p):
    """Effektive Gebührensätze je Zahlung."""
    apple_blend = p["apple1_anteil"] * p["apple_jahr1"] + (1 - p["apple1_anteil"]) * p["apple_ab2"]
    store_rate = p["ios_anteil"] * apple_blend + (1 - p["ios_anteil"]) * p["google"]
    return store_rate


def unit_economics(p, markt):
    """Kundenwert Privat (Monatsäquivalent) und CAC für Regel und Vergleich."""
    aj = PARAM_SEG["aj"][0]
    vat = PARAM_MARKT["vat"][markt]
    brut_m = aj * PARAM_SEG["py_brut"][0] / 12 + (1 - aj) * PARAM_SEG["pm_brut"][0]
    net_m = brut_m / (1 + vat)
    store = fees_rates(p)
    pay_per_m = aj / 12 + (1 - aj)
    geb = p["store_anteil"] * store * net_m + (1 - p["store_anteil"]) * (
        p["stripe_proz"] * brut_m + p["stripe_fix"] * pay_per_m)
    db_m = net_m - geb - p["var_athlet"] * PARAM_SEG["athlet"][0]
    churn = PARAM_SEG["churn"][0]
    ltv = db_m / churn if churn > 0 else float("inf")
    cpr = p["cpr"] * PARAM_MARKT["cpr_faktor"][markt]
    cac = cpr / (p["aktiv"] * PARAM_SEG["konv"][0])
    return {"brut_m": brut_m, "net_m": net_m, "geb_m": geb, "db_m": db_m,
            "ltv": ltv, "cac": cac, "cpr": cpr}


def simulate(markt, modell, mkt_budget, p=PARAM, overrides=None):
    """Monatsmodell für eine Kombination. Gibt dict mit Monatsreihen zurück."""
    p = dict(p)
    if overrides:
        p.update(overrides)
    ue = unit_economics(p, markt)
    cpr = ue["cpr"]
    vat_m = PARAM_MARKT["vat"][markt]
    unwirtschaftlich = (p["regel_aktiv"] == 1) and (ue["cac"] > ue["ltv"] * p["regel_schwelle"])

    n = HORIZONT + 1  # Index 0 = Startwert
    O = [0.0] * n; Mkt = [0.0] * n; P = [0.0] * n; R = [0.0] * n
    B = [0.0] * n; A = [0.0] * n; streak = [0] * n
    seg = {s: {k: [0.0] * n for k in ["R", "N", "NM", "S", "M", "J", "Z", "K", "U", "KN", "G", "V", "DB", "TEST", "ZAHL"]}
           for s in range(len(SEGMENTE))}
    extra = p["ki_kosten"] + p["video_kosten"]
    fix_t = [0.0] * n; OE = [0.0] * n; KF = [0.0] * n; SAL = [0.0] * n; UMS = [0.0] * n
    GES = [0.0] * n; VAR = [0.0] * n; GEB = [0.0] * n; NEUZ = [0.0] * n; KUEND = [0.0] * n
    ZAHL_T = [0.0] * n; AKT = [0.0] * n; REG = [0.0] * n

    o1 = p["o1"] * PARAM_MARKT["reich"][markt]
    store_rate = fees_rates(p)
    SAL[0] = -p["einmal"]
    for t in range(1, n):
        # organisch
        org = o1 * (1 + p["g_org"]) ** (min(t - 1, p["g_tage"]))
        O[t] = min(org, p["omax"])
        # Marketing (Regel: nach N Monaten in Folge unwirtschaftlich auf (1-Red) des Vormonats)
        streak[t] = streak[t - 1] + 1 if unwirtschaftlich else 0
        if t == 1:
            Mkt[t] = mkt_budget
        elif streak[t - 1] >= p["regel_n"]:
            Mkt[t] = Mkt[t - 1] * (1 - p["regel_red"])
        else:
            Mkt[t] = mkt_budget
        P[t] = Mkt[t] / cpr
        R[t] = O[t] + P[t]
        B[t] = B[t - 1] * (1 - p["inakt"]) + R[t]
        A[t] = B[t] * p["aktiv"]
        # Segmente
        for s in range(len(SEGMENTE)):
            d = seg[s]
            rs = PARAM_SEG["anteil_org"][s] * O[t] + (P[t] if s == 0 else 0.0)
            d["R"][t] = rs
            d["TEST"][t] = rs * p["aktiv"] * p["testq"]
            d["N"][t] = rs * p["aktiv"] * PARAM_SEG["konv"][s]
            aj = PARAM_SEG["aj"][s]
            d["NM"][t] = d["N"][t] * (1 - aj)
            nj = d["N"][t] * aj
            rho = PARAM_SEG["rho"][s]
            d["S"][t] = nj + (rho * d["S"][t - 12] if t > 12 else 0.0)
            ch = PARAM_SEG["churn"][s]
            d["M"][t] = d["M"][t - 1] * (1 - ch) + d["NM"][t]
            d["J"][t] = d["J"][t - 1] + d["S"][t] - (d["S"][t - 12] if t > 12 else 0.0)
            d["Z"][t] = d["M"][t] + d["J"][t]
            d["K"][t] = d["M"][t - 1] * ch + ((d["S"][t - 12] * (1 - rho)) if t > 12 else 0.0)
            vat = vat_m if s == 0 else 0.0
            py = PARAM_SEG["py_brut"][s]; pm = PARAM_SEG["pm_brut"][s]
            d["U"][t] = (d["M"][t] * pm + d["J"][t] * py / 12) / (1 + vat)
            kb = d["M"][t] * pm + d["S"][t] * py            # Kassenbrutto
            kn = kb / (1 + vat)                             # Kassennetto
            zahl = d["M"][t] + d["S"][t]                    # Zahlungen je Monat
            d["KN"][t] = kn
            d["ZAHL"][t] = zahl
            d["G"][t] = p["store_anteil"] * store_rate * kn + (1 - p["store_anteil"]) * (
                p["stripe_proz"] * kb + p["stripe_fix"] * zahl)
            d["V"][t] = d["Z"][t] * p["var_athlet"] * PARAM_SEG["athlet"][s]
            d["DB"][t] = d["U"][t] - d["G"][t] - d["V"][t]
            NEUZ[t] += d["N"][t]
            KUEND[t] += d["K"][t]
        # Summen
        U_t = sum(seg[s]["U"][t] for s in range(len(SEGMENTE)))
        G_t = sum(seg[s]["G"][t] for s in range(len(SEGMENTE)))
        V_t = sum(seg[s]["V"][t] for s in range(len(SEGMENTE))) + A[t] * p["var_aktiv"]
        KN_t = sum(seg[s]["KN"][t] for s in range(len(SEGMENTE)))
        ZT = sum(seg[s]["Z"][t] for s in range(len(SEGMENTE)))
        fix = PARAM_MODELL["fix"][modell] + PARAM_MARKT["zusatz_fix"][markt]
        if modell == "WACHSTUM" and t >= PARAM_MODELL["personal_ab"]:
            fix += PARAM_MODELL["personal"][modell]
        fix_t[t] = fix
        UMS[t] = U_t; GES[t] = G_t; VAR[t] = V_t; ZAHL_T[t] = ZT; AKT[t] = A[t]; REG[t] = R[t]
        GEB[t] = G_t
        OE[t] = U_t - G_t - V_t - fix - extra - Mkt[t]
        KF[t] = KN_t - G_t - V_t - fix - extra - Mkt[t]
        SAL[t] = SAL[t - 1] + KF[t]
    return {
        "p": p, "ue": ue, "unwirtschaftlich": unwirtschaftlich, "markt": markt, "modell": modell,
        "mkt_budget": mkt_budget, "O": O, "Mkt": Mkt, "P": P, "R": R, "B": B, "A": A, "streak": streak,
        "seg": seg, "fix": fix_t, "OE": OE, "KF": KF, "SAL": SAL, "UMS": UMS, "GEB": GES,
        "VAR": VAR, "NEUZ": NEUZ, "KUEND": KUEND, "ZAHL": ZAHL_T, "AKT": AKT, "REG": REG,
    }


def kennzahlen(res):
    """Auswertung: Jahres-/Monatskennzahlen, Schwellen, Liquidität."""
    n = HORIZONT
    out = {}
    def jahr(arr, k):  # Summe Jahr k (1-basiert)
        return sum(arr[12 * (k - 1) + 1: 12 * k + 1])
    def stand(arr, k):
        return arr[12 * k]
    out["jahre"] = []
    run_min = 0.0
    sal = res["SAL"]
    for k in range(1, 11):
        umsatz = jahr(res["UMS"], k)
        oe = jahr(res["OE"], k)
        run_min_k = min(sal[1:12 * k + 1] + [sal[0]])
        out["jahre"].append({
            "jahr": k,
            "registrierungen": jahr(res["REG"], k),
            "aktive_ende": stand(res["AKT"], k),
            "zahler_ende": stand(res["ZAHL"], k),
            "neu": jahr(res["NEUZ"], k),
            "kuendigungen": jahr(res["KUEND"], k),
            "umsatz_netto": umsatz,
            "fix": jahr(res["fix"], k) if False else sum(res["fix"][12 * (k - 1) + 1: 12 * k + 1]),
            "marketing": jahr(res["Mkt"], k),
            "gebuehren": jahr(res["GEB"], k),
            "variabel": jahr(res["VAR"], k),
            "oe": oe,
            "oe_kum": sum(res["OE"][1:12 * k + 1]) - res["p"]["einmal"],
            "liquid_bedarf": max(0.0, -run_min_k),
        })
    # Monatsschwellen
    schw = {}
    for thr in SCHWELLEN:
        idx = None
        for t in range(1, n + 1):
            if res["UMS"][t] >= thr:
                idx = t
                break
        schw[str(thr)] = {"monat": idx, "oe": res["OE"][idx] if idx else None}
    out["schwellen"] = schw
    be = None
    for t in range(1, n + 1):
        if res["OE"][t] >= 0:
            be = t
            break
    out["break_even_monat"] = be
    out["zahler_m60"] = res["ZAHL"][60]
    out["zahler_m120"] = res["ZAHL"][120]
    out["oe_m60"] = res["OE"][60]
    out["oe_m120"] = res["OE"][120]
    out["liq_60"] = max(0.0, -min(sal[0:61]))
    out["liq_120"] = max(0.0, -min(sal[0:121]))
    out["ums_m1"] = res["UMS"][1]
    return out


def chatgpt_basis(haircut=1.0, months=60):
    """ChatGPT-Basismodell nachgerechnet. Zahler wie dort; Umsatz ohne Abzug (Faktor 0,98 entfernt: nicht begründet)."""
    pm, py, churn, ren, kauf, ann, vat = 7.99, 59.99, 0.15, 0.35, 0.05, 0.40, 0.19
    M = [0.0] * (months + 1); J = [0.0] * (months + 1); S = [0.0] * (months + 1)
    rows = []
    for t in range(1, months + 1):
        regs = (300 + 500 / 3) * 1.04 ** (t - 1)     # Gesamtregistrierungen wachsen 4 %/Monat
        newp = regs * kauf
        S[t] = newp * ann + (ren * S[t - 12] if t > 12 else 0.0)
        M[t] = M[t - 1] * (1 - churn) + newp * (1 - ann)
        J[t] = J[t - 1] + S[t] - (S[t - 12] if t > 12 else 0.0)
        umsatz = (M[t] * pm + J[t] * py / 12) / (1 + vat) * haircut
        rows.append({"t": t, "regs": regs, "zahler": M[t] + J[t], "umsatz": umsatz})
    jahre = []
    for k in range(1, months // 12 + 1):
        jahre.append({"jahr": k, "zahler_ende": rows[12 * k - 1]["zahler"],
                      "umsatz": sum(r["umsatz"] for r in rows[12 * (k - 1):12 * k])})
    return {"monate": rows, "jahre": jahre}


def lauf_alle():
    out = {}
    for mk in MARKTEN:
        for md in MODELLE:
            for mb in MARKETING_VARIANTEN:
                key = f"{mk}|{md}|{mb}"
                res = simulate(mk, md, mb)
                out[key] = kennzahlen(res)
    return out


def sensitivitaet():
    """Was-wäre-wenn-Läufe: ändert Modul-Parameter vorübergehend, stellt sie danach wieder her."""
    import copy
    basis = {"PARAM": copy.deepcopy(PARAM), "PARAM_SEG": copy.deepcopy(PARAM_SEG), "PARAM_MARKT": copy.deepcopy(PARAM_MARKT)}
    faelle = [
        ("Korrigierte Basis (0 € Werbung)", {}, {}),
        ("Kündigung 15 % (CG, ohne Quelle)", {}, {"churn": [0.15, 0, 0, 0, 0]}),
        ("Kündigung 5 % (H)", {}, {"churn": [0.05, 0, 0, 0, 0]}),
        ("Verlängerung 35 % (CG, oberes Viertel)", {}, {"rho": [0.35, 0.8, 0.8, 0.8, 0.8]}),
        ("Kaufquote 5 % der Registrierungen (CG)", {"aktiv": 1.0}, {"konv": [0.05, 0.05, 0.05, 0.02, 0.01]}),
        ("Organik niedrig (Szenario)", PARAM_ORG["niedrig"], {}),
        ("Organik hoch (Szenario)", PARAM_ORG["hoch"], {}),
        ("Vergleich 300 Registrierungen/Monat (Annahme ohne Quelle)", PARAM_ORG["vergleich300"], {}),
        ("Konversion nach Organik-Modell (17,1 % aktiv→zahlend, ca. 6 % je Registrierung)", {}, {"konv": [0.171, 0.05, 0.05, 0.02, 0.01]}),
        ("Kündigung 10 % (Organik-Modell)", {}, {"churn": [0.10, 0, 0, 0, 0]}),
        ("Organik +1,5 %/Monat (H, Sensitivität)", {"g_org": 0.015}, {}),
        ("Organik +4 %/Monat (CG, Sensitivität)", {"g_org": 0.04}, {}),
        ("Jahresabo-Anteil 40 % (CG)", {}, {"aj": [0.4, 1.0, 1.0, 1.0, 1.0]}),
        ("Regel aus (Marketing bleibt konstant)", {"regel_aktiv": 0}, {}),
    ]
    out = []
    try:
        for name, pov, sov in faelle:
            PARAM.clear(); PARAM.update(copy.deepcopy(basis["PARAM"])); PARAM.update(pov)
            for k, v in sov.items():
                PARAM_SEG[k] = list(v)
            for k, v in basis["PARAM_SEG"].items():
                if k not in sov:
                    PARAM_SEG[k] = copy.deepcopy(v)
            zeile = {"fall": name}
            for mb in (0, 500, 2500):
                res = simulate("DE", "SCHLANK", mb)
                k = kennzahlen(res)
                zeile[f"ums1_{mb}"] = k["jahre"][0]["umsatz_netto"]
                zeile[f"ums5_{mb}"] = k["jahre"][4]["umsatz_netto"]
                zeile[f"oe5_{mb}"] = k["jahre"][4]["oe"]
                zeile[f"zahler60_{mb}"] = k["zahler_m60"]
                zeile[f"liq60_{mb}"] = k["liq_60"]
                zeile[f"be_{mb}"] = k["break_even_monat"]
            out.append(zeile)
    finally:
        PARAM.clear(); PARAM.update(basis["PARAM"])
        for k in list(PARAM_SEG.keys()):
            PARAM_SEG[k] = basis["PARAM_SEG"][k]
    return out


def main():
    cg = chatgpt_basis()
    lauf = lauf_alle()
    sens = sensitivitaet()
    organik = {sz: kennzahlen(simulate("DE", "SCHLANK", 0, overrides=PARAM_ORG[sz])) for sz in SZENARIEN_ORG}
    ergebnis = {"chatgpt_nachgerechnet": cg, "szenarien": lauf, "sensitivitaet": sens,
                "organik": organik, "organik_basis": SZENARIO_ORG,
                "parameter": {"PARAM": PARAM, "PARAM_MARKT": PARAM_MARKT,
                              "PARAM_MODELL": PARAM_MODELL, "PARAM_SEG": PARAM_SEG}}
    pfad = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ergebnis-python.json")
    with open(pfad, "w", encoding="utf-8") as f:
        json.dump(ergebnis, f, ensure_ascii=False, indent=1)
    if "--bericht" in sys.argv:
        print("ChatGPT nachgerechnet:")
        for j in cg["jahre"]:
            print(f"  Jahr {j['jahr']}: Zahler {j['zahler_ende']:.1f}  Umsatz {j['umsatz']:.0f}")
        for k in ["DE|SCHLANK|0", "DE|SCHLANK|500", "INT|WACHSTUM|500"]:
            r = lauf[k]
            print(k, "Jahr1 Umsatz", round(r["jahre"][0]["umsatz_netto"]), "Jahr5 Umsatz",
                  round(r["jahre"][4]["umsatz_netto"]), "OE J5", round(r["jahre"][4]["oe"]),
                  "Liq60", round(r["liq_60"]), "BE", r["break_even_monat"])
    if "--bericht" in sys.argv:
        for sz in SZENARIEN_ORG:
            k = organik[sz]
            print("Organik", sz, "Jahr1 Umsatz", round(k["jahre"][0]["umsatz_netto"], 1),
                  "Zahler M12", round(k["jahre"][0]["zahler_ende"], 2), "Zahler M60", round(k["zahler_m60"], 2),
                  "Jahr5 Umsatz", round(k["jahre"][4]["umsatz_netto"], 1), "OE J5", round(k["jahre"][4]["oe"]),
                  "Liq120", round(k["liq_120"]), "BE", k["break_even_monat"])
        for z in sens:
            print(z["fall"], [round(z[f"ums5_{m}"]) for m in (0, 500, 2500)], [round(z[f"oe5_{m}"]) for m in (0, 500, 2500)], [round(z[f"liq60_{m}"]) for m in (0, 500, 2500)], [z[f"be_{m}"] for m in (0, 500, 2500)])
    print("geschrieben:", pfad)


if __name__ == "__main__":
    main()
