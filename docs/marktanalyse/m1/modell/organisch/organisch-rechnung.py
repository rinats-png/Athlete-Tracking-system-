"""Organisches Wachstumsmodell KYDON (Basismodell 0 EUR bezahlte Werbung).

Erzeugt: organisch-monate.csv, organisch-jahre.csv, organisch-sensitivitaet.csv,
organisch-modell.xlsx (mit Formeln). Aufruf: python3 organisch-rechnung.py
Alle Annahmen stehen in ANNAHMEN; Stufe und Quelle je Zeile in organisch-annahmen.csv.
"""
import csv, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

HIER = os.path.dirname(os.path.abspath(__file__))
MONATE = 120  # 10 Jahre; Monatstabelle 1-60 wird im Bericht hervorgehoben
ITEMS = 30 + 13  # 30 Reels/Monat + 13 Carousels/Monat (3 pro Woche)
ANN_ANTEIL = 0.40
PREIS_M, PREIS_J = 7.99, 59.99  # brutto, Vergleichsrunde
MWST = 1.19
STORE = 0.15
TRIAL_CONV = 0.399  # RevenueCat 2025, Health & Fitness Median
REN12 = 0.441       # RevenueCat 2025, 1-Jahres-Retention Jahresabo gesamt
CHURN_M = 0.10
ANN_CHURN = 1 - REN12 ** (1 / 12)
UNIQUE = 0.60
REG_STAND_VERLUST = 0.05
AKTIV = 0.35
STUNDEN = 40

SZ = {
    "niedrig": dict(V=300, g=0.00, p=0.010, c=0.015, inst=0.25, reg=0.70, trial=0.15, zus=40),
    "mittel":  dict(V=1200, g=0.01, p=0.020, c=0.025, inst=0.25, reg=0.70, trial=0.15, zus=70),
    "hoch":    dict(V=4000, g=0.02, p=0.025, c=0.030, inst=0.25, reg=0.70, trial=0.15, zus=120),
}

def rechne(s, V=None, ren=REN12, churn=CHURN_M, unique=UNIQUE, monate=MONATE):
    V = s["V"] if V is None else V
    ann_churn = 1 - ren ** (1 / 12)
    M = Y = R = 0.0; cum = 0.0; zeilen = []
    for t in range(1, monate + 1):
        g = (1 + s["g"]) ** min(t - 1, 11)
        views = ITEMS * V * g * unique
        prof = views * s["p"]; klick = prof * s["c"]
        web = klick; inst = web * s["inst"]; reg = inst * s["reg"]
        trial = reg * s["trial"]; neu = trial * TRIAL_CONV
        neu_m = neu * (1 - ANN_ANTEIL); neu_j = neu * ANN_ANTEIL
        kue_m = M * churn; kue_j = Y * ann_churn
        M = M - kue_m + neu_m; Y = Y - kue_j + neu_j
        R = R * (1 - REG_STAND_VERLUST) + reg
        netto = (M * PREIS_M + Y * PREIS_J / 12) / MWST
        gebuehr = netto * STORE; zus = s["zus"]; op = netto - gebuehr - zus
        cum += op
        zeilen.append(dict(t=t, veroeff=ITEMS, views=views, prof=prof, klick=klick, web=web, inst=inst,
                           reg=reg, trial=trial, neu=neu, neu_m=neu_m, neu_j=neu_j, kue_m=kue_m, kue_j=kue_j,
                           zahler=M + Y, aktiv=R * AKTIV, netto=netto, gebuehr=gebuehr, zus=zus,
                           op=op, cum=cum, stunden=STUNDEN))
    return zeilen

def erste_monat(zeilen, schwelle):
    for z in zeilen:
        if z["netto"] >= schwelle:
            return z["t"], z["op"]
    return None

def schreibe_csv(pfad, kopf, zeilen):
    with open(pfad, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(kopf)
        for z in zeilen:
            w.writerow(z)

def de(x, n=1):
    return f"{x:.{n}f}".replace(".", ",")

if __name__ == "__main__":
    # 1) Monatstabellen je Szenario
    kopf = ["Monat", "Veröffentlichungen", "Views", "Profilbesuche", "Linkklicks", "Websitebesucher",
            "Installationen", "Registrierungen", "Testabos", "Neuzahler", "Neu Monat", "Neu Jahr",
            "Kündigungen Monat", "Kündigungen Jahr", "Zahler gesamt", "Aktive Nutzer",
            "Nettoumsatz EUR", "Gebühren EUR", "Zusatzkosten EUR", "Operatives Ergebnis EUR",
            "Kumuliert EUR", "Eigenarbeit h"]
    keys = ["t", "veroeff", "views", "prof", "klick", "web", "inst", "reg", "trial", "neu", "neu_m", "neu_j",
            "kue_m", "kue_j", "zahler", "aktiv", "netto", "gebuehr", "zus", "op", "cum", "stunden"]
    ergebnisse = {}
    for name, s in SZ.items():
        z = rechne(s)
        ergebnisse[name] = z
        rows = [[ (round(r[k], 1) if isinstance(r[k], float) else r[k]) for k in keys] for r in z]
        schreibe_csv(os.path.join(HIER, f"organisch-monate-{name}.csv"), kopf, rows)
    # Kombinierte Monatsdatei (60 Monate, je Szenario)
    with open(os.path.join(HIER, "organisch-monate.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Szenario"] + kopf)
        for name in SZ:
            for r in ergebnisse[name][:60]:
                w.writerow([name] + [round(r[k], 1) if isinstance(r[k], float) else r[k] for k in keys])
    # 2) Jahresübersicht 10 Jahre
    with open(os.path.join(HIER, "organisch-jahre.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Szenario", "Jahr", "Veröffentlichungen", "Views", "Profilbesuche", "Linkklicks",
                    "Registrierungen", "Testabos", "Neuzahler", "Kündigungen (Monat+Jahr)",
                    "Zahler Jahresende", "Aktive Nutzer Jahresende", "Nettoumsatz EUR",
                    "Gebühren EUR", "Zusatzkosten EUR", "Operatives Ergebnis EUR",
                    "Kumuliert Jahresende EUR", "Eigenarbeit h"])
        for name in SZ:
            z = ergebnisse[name]
            for j in range(10):
                b = z[j * 12:(j + 1) * 12]
                w.writerow([name, j + 1, 12 * ITEMS, round(sum(r["views"] for r in b)),
                            round(sum(r["prof"] for r in b)), round(sum(r["klick"] for r in b)),
                            round(sum(r["reg"] for r in b)), round(sum(r["trial"] for r in b)),
                            round(sum(r["neu"] for r in b)),
                            round(sum(r["kue_m"] + r["kue_j"] for r in b)),
                            round(b[-1]["zahler"], 1), round(b[-1]["aktiv"]),
                            round(sum(r["netto"] for r in b)), round(sum(r["gebuehr"] for r in b)),
                            round(sum(r["zus"] for r in b)), round(sum(r["op"] for r in b)),
                            round(b[-1]["cum"]), 12 * STUNDEN])
    # 3) Sensitivität: Reichweite je Veröffentlichung, Schwellen
    schwellen = [1000, 2500, 5000, 10000, 25000, 50000, 100000]
    with open(os.path.join(HIER, "organisch-sensitivitaet.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Variante", "Views je Veröffentlichung", "Zahler Monat 12", "Zahler Monat 60",
                    "Netto Monat 60 EUR", "Ergebnis Monat 60 EUR"] +
                   [f"erster Monat ≥ {s:,} EUR".replace(",", ".") for s in schwellen])
        for V in [300, 1200, 4000, 10000, 25000, 50000, 100000, 250000]:
            z = rechne(SZ["mittel"], V=V)
            sch = []
            for sc in schwellen:
                e = erste_monat(z, sc)
                sch.append(f"Monat {e[0]}" if e else "nicht im Horizont")
            w.writerow(["Mittel, nur Reichweite variiert", V, round(z[11]["zahler"], 1), round(z[59]["zahler"], 1),
                        round(z[59]["netto"], 1), round(z[59]["op"], 1)] + sch)
        hoch_kon = dict(SZ["mittel"], p=SZ["hoch"]["p"], c=SZ["hoch"]["c"], g=SZ["hoch"]["g"])
        for V in [4000, 25000]:
            z = rechne(hoch_kon, V=V)
            sch = [f"Monat {erste_monat(z, sc)[0]}" if erste_monat(z, sc) else "nicht im Horizont" for sc in schwellen]
            w.writerow([f"Hohe Konversionsraten (Profil 2,5 %, Klick 3 %), Views {V}", V, round(z[11]["zahler"], 1),
                        round(z[59]["zahler"], 1), round(z[59]["netto"], 1), round(z[59]["op"], 1)] + sch)
        for label, kw in [("Mittel, Jahres-Retention 36,0 % (Widerspruch RevenueCat)", dict(ren=0.36)),
                          ("Mittel, Jahres-Retention 53,7 % (Widerspruch RevenueCat)", dict(ren=0.537)),
                          ("Mittel, monatl. Kündigung 5 %", dict(churn=0.05)),
                          ("Mittel, monatl. Kündigung 15 %", dict(churn=0.15)),
                          ("Mittel, 100 % unique (keine Mehrfachkontakte)", dict(unique=1.0))]:
            z = rechne(SZ["mittel"], **kw)
            sch = []
            for sc in schwellen:
                e = erste_monat(z, sc)
                sch.append(f"Monat {e[0]}" if e else "nicht im Horizont")
            w.writerow([label, SZ["mittel"]["V"], round(z[11]["zahler"], 1), round(z[59]["zahler"], 1),
                        round(z[59]["netto"], 1), round(z[59]["op"], 1)] + sch)
    print("CSV geschrieben")
    for name in SZ:
        z = ergebnisse[name]
        print(name, "Reg M12/M36/M60:", round(z[11]["reg"],1), round(z[35]["reg"],1), round(z[59]["reg"],1),
              "Zahler M12/M36/M60:", round(z[11]["zahler"],2), round(z[35]["zahler"],2), round(z[59]["zahler"],2),
              "Netto J1/J5:", round(sum(r["netto"] for r in z[:12])), round(sum(r["netto"] for r in z[48:60])),
              "Erg J5:", round(sum(r["op"] for r in z[48:60])))
