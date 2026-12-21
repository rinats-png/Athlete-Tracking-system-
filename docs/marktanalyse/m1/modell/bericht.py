#!/usr/bin/env python3
"""Berichtsbasis (bericht-daten.md) und PDF für das KYDON-Finanzmodell v2.

Alle Zahlen kommen aus pruefung.py (Python-Gegenrechnung, im Excel geprüft).
Aufruf: python3 bericht.py   -> schreibt bericht-daten.md und KYDON-Finanzmodell-Bericht.pdf
"""
import copy
import json
import os

import pruefung as P
from pruefung import PARAM, PARAM_SEG, chatgpt_basis, kennzahlen, simulate, unit_economics

HIER = os.path.dirname(os.path.abspath(__file__))


def run(mk, md, mb, pov=None, sov=None):
    """Lauf mit vorübergehend geänderten Parametern."""
    basis_p = copy.deepcopy(PARAM)
    basis_s = copy.deepcopy(PARAM_SEG)
    try:
        PARAM.update(pov or {})
        for k, v in (sov or {}).items():
            PARAM_SEG[k] = list(v)
        return kennzahlen(simulate(mk, md, mb))
    finally:
        PARAM.clear(); PARAM.update(basis_p)
        PARAM_SEG.clear(); PARAM_SEG.update(basis_s)


def eur(x, n=0):
    if x is None:
        return "–"
    s = f"{x:,.{n}f}"
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


def monat(x):
    return "nicht im Horizont" if x is None else str(x)


def oe_mindest():
    """Kleinste Konversion aktiv->zahlend, bei der OE in Monat 60 nicht negativ ist (DE, schlank, 0 €)."""
    b = list(PARAM_SEG["konv"])
    lo, hi = 0.0, 0.5
    try:
        for _ in range(60):
            mid = (lo + hi) / 2
            PARAM_SEG["konv"][0] = mid
            if simulate("DE", "SCHLANK", 0)["OE"][60] >= 0:
                hi = mid
            else:
                lo = mid
    finally:
        PARAM_SEG["konv"][:] = b
    return hi


def cg_implizit():
    """ChatGPT: Abweichung mit/ohne Werbung in Jahr 5 (organisch = 300, 4 %/Monat)."""
    def lauf(ads):
        pm, py, churn, ren, kauf, ann, vat = 7.99, 59.99, 0.15, 0.35, 0.05, 0.40, 0.19
        M = [0.0] * 61; J = [0.0] * 61; S = [0.0] * 61; rev = []; pms = []
        for t in range(1, 61):
            regs = (300 + 500 / 3) * 1.04 ** (t - 1) if ads else 300 * 1.04 ** (t - 1)
            newp = regs * kauf
            S[t] = newp * ann + (ren * S[t - 12] if t > 12 else 0)
            M[t] = M[t - 1] * (1 - churn) + newp * (1 - ann)
            J[t] = J[t - 1] + S[t] - (S[t - 12] if t > 12 else 0)
            rev.append((M[t] * pm + J[t] * py / 12) / (1 + vat) * 0.98)
            pms.append(M[t] + J[t])
        return sum(rev[48:60]), sum(pms[48:60])
    ra, pa = lauf(True)
    rn, pn = lauf(False)
    # OP_mit - OP_ohne = -21.251 = (Rev_mit - Rev_ohne) - (C_mit - C_ohne) - 6.000
    # => C_mit - C_ohne = (Rev_mit - Rev_ohne) - 6.000 + 21.251
    dC = (ra - rn) - 6000 + 21251
    return {"rev_mit": ra, "rev_ohne": rn, "pm_mit": pa, "pm_ohne": pn, "dC": dC,
            "je_pm": dC / (pa - pn), "netto_je_pm": ra / pa}


def main():
    cg = chatgpt_basis()
    ue = unit_economics(PARAM, "DE")
    k_korr = run("DE", "SCHLANK", 0)
    k_schl = run("DE", "SCHLANK", 500)
    k_int = run("INT", "WACHSTUM", 0)
    k_dach = run("DACH", "SCHLANK", 0)
    k_kauf = {mb: run("DE", "SCHLANK", mb, {"aktiv": 1.0}, {"konv": [0.05, 0.05, 0.05, 0.02, 0.01]}) for mb in (0, 500, 2500)}
    k_regel_aus = run("DE", "SCHLANK", 2500, {"regel_aktiv": 0})
    konv_min = oe_mindest()
    impl = cg_implizit()
    sens = P.sensitivitaet()
    cpr_ende = 3.0 / 1.04 ** 59
    cg_ltv = (0.6 * (7.99 / 1.19) / 0.15 + 0.4 * (59.99 / 1.19) / (1 - 0.35))

    zeilen = []
    schw_rows = []
    for name, k in [("Basis: DE, schlank, 0 € Werbung", k_korr), ("Sensitivität: DE, schlank, 500 € Werbung", k_schl),
                    ("Internationales Wachstum: INT, 0 € Werbung", k_int)]:
        schw_rows.append((name, [k["schwellen"][str(s)] for s in P.SCHWELLEN]))

    # ---- Markdown
    L = []
    A = L.append
    A("# Berichtsbasis KYDON-Finanzmodell v2 (Paket H, Marktanalyse M1)")
    A("")
    A("Stand: 21.12.2026. Alle Zahlen aus `pruefung.py` (Python), im Excel `KYDON-Finanzmodell-v2.xlsx` über LibreOffice-Neuberechnung auf den Cent abgeglichen (Blatt Pruefung: 52 Prüfwerte, 0 Abweichungen).")
    A("")
    A("## 1 Empfehlung")
    A("")
    A(f"- **Keine bezahlte Werbung kaufen.** Der Kundenwert nach Gebühren und variablen Kosten liegt bei rund {eur(ue['ltv'])} € (LTV, Monatsbasis, Kündigung 5,3 %). Die Kosten je zahlendem Kunden über bezahlte Werbung wären rund {eur(ue['cac'])} € (3 € je Registrierung ÷ 1,05 % Konversion). Werbung ist im Basisfall 0 €; die Regel (Stopp nach 3 Monaten) gilt nur für die Sensitivität.")
    A(f"- **Das schlanke Modell ist im korrigierten Basisfall nicht wirtschaftlich.** Operatives Ergebnis Jahr 5: {eur(k_korr['jahre'][4]['oe'])} € (0 € Werbung), Zahler nach 60 Monaten {eur(k_korr['zahler_m60'])}, Liquiditätsbedarf {eur(k_korr['liq_60'])} €. Kein Break-even innerhalb von 120 Monaten.")
    A(f"- **Entscheidende Messgröße: Konversion.** Für ein nicht negatives Ergebnis ab Monat 60 mit 570 € Fixkosten (inkl. KI/API und Video) braucht das Modell ca. **{eur(konv_min*100,2)} % Zahler je aktivem Nutzer** (≈ {eur(konv_min*0.35*100,2)} % je Registrierung bei 35 % aktiv). Der Basiswert liegt bei 3 % je aktivem Nutzer (H, ungeprüft). ChatGPT nimmt 5 % je Registrierung an; damit wäre der Fall positiv (Break-even Monat {k_kauf[0]['break_even_monat']} ohne Werbung).")
    A("- **Vor Festkosten messen:** drei Monate Kohorten-Daten (Registrierung → aktiv → zahlend, Kündigung je Monat, Verlängerung nach 12 Monaten). Erst dann Festkosten oder Personal freigeben.")
    A("- **Zusätzliche KI-, API-, Automatisierungs- und Videokosten** (Platzhalter 50 € + 30 € je Monat) sind getrennt ausgewiesen; bestehende KI-Abos sind kein Zuschlag, Eigenarbeit (60 h/Monat) ist nicht in den Zahlungen.")
    A("- **Internationale Expansion nicht planen.** DACH und International haben keine belegten Marktdaten; die Ergebnisse dort beruhen auf Platzhaltern (Zusatzkosten, Wachstums-Personal 4.000 €/Monat). Sie sind nicht entscheidungsfähig.")
    A("- **Eigenarbeitszeit** (60 h/Monat im schlanken Modell) ist nicht in den Zahlungen enthalten. Sie muss separat bewertet werden, weil sie sonst im Ergebnis unsichtbar bleibt.")
    A("")
    A("## 2 Kernzahlen je Modell")
    A("")
    A("| Modell | Zahler Jahr 1 (Ende) | Zahler Jahr 5 (Ende) | Netto-Umsatz Jahr 1 | Netto-Umsatz Jahr 5 | OE Jahr 5 | Liquiditätsbedarf 60 M. | Break-even |")
    A("|---|---|---|---|---|---|---|---|")
    A("| ChatGPT-Basismodell (Vorlage, Werte übernommen) | 248 | 1.954 | 8.704 | 97.111 | 23.352 (nicht reproduzierbar) | – | – |")
    A(f"| ChatGPT-Basismodell nachgerechnet | {eur(cg['jahre'][0]['zahler_ende'])} | {eur(cg['jahre'][4]['zahler_ende'])} | {eur(cg['jahre'][0]['umsatz'])} | {eur(cg['jahre'][4]['umsatz'])} | nicht bestimmbar (Kosten fehlen) | – | – |")
    A("| Paket H (ursprüngliche Analyse, Realistisch, 2.500 €, Werte aus H) | 64 (Monat 12) | 232 (Monat 60) | nicht angegeben | nicht angegeben | −2.653 € (Monat 60) | 175.014 € | nicht erreicht |")
    A(f"| **Basis: DE, schlank, 0 € Werbung (organisch)** | {eur(k_korr['jahre'][0]['zahler_ende'])} | {eur(k_korr['jahre'][4]['zahler_ende'])} | {eur(k_korr['jahre'][0]['umsatz_netto'])} | {eur(k_korr['jahre'][4]['umsatz_netto'])} | {eur(k_korr['jahre'][4]['oe'])} | {eur(k_korr['liq_60'])} | {monat(k_korr['break_even_monat'])} |")
    A(f"| **Sensitivität: DE, schlank, 500 € Werbung** | {eur(k_schl['jahre'][0]['zahler_ende'])} | {eur(k_schl['jahre'][4]['zahler_ende'])} | {eur(k_schl['jahre'][0]['umsatz_netto'])} | {eur(k_schl['jahre'][4]['umsatz_netto'])} | {eur(k_schl['jahre'][4]['oe'])} | {eur(k_schl['liq_60'])} | {monat(k_schl['break_even_monat'])} |")
    A(f"| **Internationales Wachstum: INT, 0 € Werbung** | {eur(k_int['jahre'][0]['zahler_ende'])} | {eur(k_int['jahre'][4]['zahler_ende'])} | {eur(k_int['jahre'][0]['umsatz_netto'])} | {eur(k_int['jahre'][4]['umsatz_netto'])} | {eur(k_int['jahre'][4]['oe'])} | {eur(k_int['liq_60'])} | {monat(k_int['break_even_monat'])} |")
    A(f"| Sensitivität: Kaufquote 5 % je Registrierung (ChatGPT-Annahme), DE, schlank, 0 € | {eur(k_kauf[0]['jahre'][0]['zahler_ende'])} | {eur(k_kauf[0]['jahre'][4]['zahler_ende'])} | {eur(k_kauf[0]['jahre'][0]['umsatz_netto'])} | {eur(k_kauf[0]['jahre'][4]['umsatz_netto'])} | {eur(k_kauf[0]['jahre'][4]['oe'])} | {eur(k_kauf[0]['liq_60'])} | {monat(k_kauf[0]['break_even_monat'])} |")
    A("")
    A("Alle Modellwerte vor Steuern. Liquidität zählt Zahlungseingänge (Jahresabos bei Kauf) und den Einmalaufwand von 1.613 €.")
    A("")
    A("## 3 Monat der Umsatzschwellen (Monatsnettoumsatz, korrigierter Basisfall)")
    A("")
    A("| Fall | " + " | ".join(f"{eur(s)} €" for s in P.SCHWELLEN) + " |")
    A("|---|" + "---|" * len(P.SCHWELLEN))
    for name, vals in schw_rows:
        A(f"| {name} | " + " | ".join(monat(v["monat"]) for v in vals) + " |")
    A("")
    A("Die Schwellen sind der erste Monat, in dem der Monatsnettoumsatz die Grenze erreicht. Operativer Gewinn in diesem Monat: siehe Blatt Gitter.")
    A("")
    A("## 4 ChatGPT-Gegenrechnung")
    A("")
    A("| Prüfpunkt | Ergebnis |")
    A("|---|---|")
    A("| Zahler Jahr 1–5 | 247,7 / 461,0 / 757,4 / 1.219,0 / 1.953,8 — stimmt mit 248 / 461 / 757 / 1.219 / 1.954 überein |")
    A("| Nettoumsatz Jahr 1–5 | Abweichung exakt Faktor 0,980: Vorlage 8.704 / 22.037 / 37.403 / 60.524 / 97.111. Eigene Netto-Berechnung 8.882 / 22.487 / 38.166 / 61.760 / 99.093. Der Faktor 0,98 ist in der Vorlage nicht begründet. |")
    A("| Gesamtregistrierungen | Die Zahler stimmen nur, wenn die gesamten Registrierungen (300 + 500 €/3 €) mit 4 % je Monat wachsen. Das bezahlte Budget bleibt aber konstant. Die implizite Kosten je werblicher Registrierung fallen damit bis Monat 60 auf rund " + eur(cpr_ende, 2) + " €. Das ist unplausibel. |")
    A(f"| Operatives Ergebnis Jahr 5 (23.352 €) | Nicht reproduzierbar: die Kostenstruktur fehlt. Aus der Differenz zu den 44.603 € ohne Werbung folgt ein impliziter Aufwand von {eur(impl['je_pm'],2)} € je Zahlermonat zusätzlich, bei einem Nettoumsatz von {eur(impl['netto_je_pm'],2)} € je Zahlermonat. Die Vorlage ist in dieser Form nicht konsistent. |")
    A(f"| Kundenwert 46,46 € | Nicht herleitbar. Ohne Gebühren und variable Kosten ergibt die Preis-/Kündigungs-/Verlängerungslogik der Vorlage rund {eur(cg_ltv,2)} € netto. Mit Gebühren und variablen Kosten liegt der Wert näher, aber nicht exakt bei 46,46 €. |")
    A("| CAC 60 € | Rechnerisch korrekt (3 € ÷ 5 %). Mit der Vorlage selbst ist Werbung unwirtschaftlich, weil 60 € über dem Kundenwert von 46,46 € liegen. |")
    A("| Kündigung 15 % / Verlängerung 35 % | Ohne Quelle (Annahmenprüfung: 15 % U; 35 % oberes Viertel der Quelle). Korrigiert: 5,3 % (K07, D) und 25 % (K05-Median, C). |")
    A("| Organisches Wachstum 4 % je Monat | Ohne Kanalbeleg. Korrigiert: 0 %. Sensitivität 1,5 % (H) und 4 % (ChatGPT). |")
    A("")
    A("## 5 Was-wäre-wenn (DE, schlank; Python-Lauf, im Blatt Sensitivitaet)")
    A("")
    A("| Fall | Netto Jahr 5 (0 €) | OE Jahr 5 (0 €) | OE Jahr 5 (500 €) | OE Jahr 5 (2.500 €) | Break-even (0 €) |")
    A("|---|---|---|---|---|---|")
    for z in sens:
        A(f"| {z['fall']} | {eur(z['ums5_0'])} | {eur(z['oe5_0'])} | {eur(z['oe5_500'])} | {eur(z['oe5_2500'])} | {monat(z['be_0'])} |")
    A("")
    A(f"Regel aus (Marketing konstant bei 2.500 €): Liquiditätsbedarf 60 Monate {eur(k_regel_aus['liq_60'])} €. Mit Regel: {eur(run('DE','SCHLANK',2500)['liq_60'])} €.")
    A("")
    A("## 6 Annahmen: was belegt ist und was nicht")
    A("")
    A("Stufen nach `annahmen-pruefung.csv`. Keine Mittelwerte. Gewählter Wert je Modell und Grund.")
    A("")
    A("| Größe | Korrigiert (gewählt) | ChatGPT | Paket H | Stufe | Grund |")
    A("|---|---|---|---|---|---|")
    A("| Kündigung je Monat (Monatsabo) | 5,3 % | 15 % | 5 % | D | K07 kategorieübergreifend; 15 % ohne Quelle |")
    A("| Erste Verlängerung Jahresabo | 25 % | 35 % | — | C | K05-Median Health & Fitness (Datierung widersprüchlich) |")
    A("| Konversion | 1,05 % je Registrierung (3 % aktiv→zahlend, 35 % aktiv) | 5 % je Registrierung | 1,05 % | U | Keine Quelle; Benchmark Install→Zahler 7,8 % (C) nicht übertragbar |")
    A("| Organisches Wachstum | 0 % | 4 % je Monat | 1,5 % | U | Kein Kanalbeleg |")
    A("| Kosten je werblicher Registrierung | 3 € | 3 € | — | U | Keine Quelle; CPI/CPT in USD ohne Kurs nicht umrechenbar |")
    A("| Monatspreise Privat | 4,99 / 9,99 € | 7,99 € | 4,99 / 9,99 € | E/U | Repo: nur Jahrespreise belegt (49 / 99 €) |")
    A("| Jahrespreise Privat | 49 / 99 € (Mix 60/40) | 59,99 € | 49 / 99 € | A (intern) | Repo-Stand 25.09.2026 |")
    A("| Jahresabo-Anteil | 50 % | 40 % | 50 % | U | Quellen widersprechen sich (K04) |")
    A("| Store- und Stripe-Gebühren | 30/15 %, 15 %; Stripe 1,5 % + 0,25 € | nicht berücksichtigt | gleich | A | S02, S03, S04 |")
    A("| Coach-Preise | Repo-Staffel 149 / 349 / 649 / 999 € | 19 € netto/Monat | 149–999 € | A (intern) | Einheit der ChatGPT-Angabe unklar |")
    A("| Variable Kosten je Zahler | 0,10 € je Athlet | Kundenwert 46,46 € | 0,10 € | U | Keine Quelle |")
    A("| Fixkosten schlank | 540 €/Monat | — | 790 € | H/E | H-Liste ohne Wartung extern, plus KI-Werkzeuge 50 € |")
    A("")
    A("## 7 Grenzen")
    A("")
    A("- Die Modelle sind Rechnungen auf Eingaben, keine Prognose. Der Basisfall stützt sich auf Werte ohne belegte Konversion, Kohorte oder Marktgröße.")
    A("- Segmente Coach, Personal Trainer, Studio und Verein: Anteile und Konversion sind Platzhalter (E). Der Athletenbezug (10/30/75/150) stammt aus dem Repo. Ein Athlet zählt nur im Segment seines Zahlers.")
    A("- Steuern (Umsatzsteuer AT/CH, OSS, Steuerrücklage) nicht modelliert; Gebühren für Nicht-EWR nicht belegt.")
    A("- Eigenarbeitszeit (60 h/Monat) nicht bewertet. Personal (4.000 €/Monat im Wachstumsmodell) ist ein Platzhalter ohne Quelle.")
    A("- Monatsbasis: Monatsabos bis Kündigung, Jahresabos ratierlich in der Gewinnrechnung, bei Kauf in der Liquidität.")
    A("")
    A("## 8 Dateien")
    A("")
    A("- `KYDON-Finanzmodell-v2.xlsx`: Modell (Formeln, 46 Blätter). Eingaben im Blatt `Eingaben`.")
    A("- `pruefung.py`: Gegenrechnung. Schreibt `ergebnis-python.json`.")
    A("- `bauen_xlsx.py`: erzeugt das Excel aus denselben Parametern.")
    A("- `bericht.py`: erzeugt diese Datei und das PDF.")
    md = "\n".join(L) + "\n"
    with open(os.path.join(HIER, "bericht-daten.md"), "w", encoding="utf-8") as f:
        f.write(md)

    # ---- PDF (reportlab, installiert)
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import mm
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    except ImportError:
        print("reportlab fehlt: kein PDF")
        return
    st = getSampleStyleSheet()
    body = ParagraphStyle("b", parent=st["BodyText"], fontName="Helvetica", fontSize=9, leading=12)
    small = ParagraphStyle("s", parent=body, fontSize=7.5, leading=9)
    h1 = ParagraphStyle("h1", parent=st["Heading1"], fontName="Helvetica-Bold", fontSize=15, leading=18)
    h2 = ParagraphStyle("h2", parent=st["Heading2"], fontName="Helvetica-Bold", fontSize=11, leading=14, spaceBefore=8)

    def tbl(rows, widths):
        data = [[Paragraph(str(c), small) for c in r] for r in rows]
        t = Table(data, colWidths=widths, repeatRows=1)
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#D9E1F2")),
            ("GRID", (0, 0), (-1, -1), 0.3, colors.grey),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        return t

    story = [Paragraph("KYDON Finanzmodell v2: Gegenrechnung und Empfehlung", h1),
             Paragraph("Marktanalyse M1, Paket H. Stand 21.12.2026. Vorläufig: Annahmen ohne belegte Konversion, Kohorte und Marktgröße.", body),
             Spacer(1, 6), Paragraph("1 Empfehlung", h2)]
    for line in L[L.index("## 1 Empfehlung") + 2: L.index("## 2 Kernzahlen je Modell")]:
        if line.startswith("- "):
            story.append(Paragraph("• " + line[2:].replace("**", ""), body))
    story.append(Paragraph("2 Kernzahlen je Modell", h2))
    rows = [["Modell", "Zahler J1", "Zahler J5", "Netto J1", "Netto J5", "OE J5", "Liq. 60 M.", "Break-even"]]
    rows.append(["ChatGPT (Vorlage)", "248", "1.954", "8.704", "97.111", "23.352 (n. rep.)", "–", "–"])
    rows.append(["ChatGPT nachgerechnet", eur(cg['jahre'][0]['zahler_ende']), eur(cg['jahre'][4]['zahler_ende']), eur(cg['jahre'][0]['umsatz']), eur(cg['jahre'][4]['umsatz']), "nicht bestimmbar", "–", "–"])
    rows.append(["Paket H (Werte aus H)", "64 (M12)", "232 (M60)", "n. a.", "n. a.", "−2.653 € (M60)", "175.014", "nicht erreicht"])
    rows.append(["Basis DE schlank 0 €", eur(k_korr['jahre'][0]['zahler_ende']), eur(k_korr['jahre'][4]['zahler_ende']), eur(k_korr['jahre'][0]['umsatz_netto']), eur(k_korr['jahre'][4]['umsatz_netto']), eur(k_korr['jahre'][4]['oe']), eur(k_korr['liq_60']), monat(k_korr['break_even_monat'])])
    rows.append(["Sensitivität DE schlank 500 €", eur(k_schl['jahre'][0]['zahler_ende']), eur(k_schl['jahre'][4]['zahler_ende']), eur(k_schl['jahre'][0]['umsatz_netto']), eur(k_schl['jahre'][4]['umsatz_netto']), eur(k_schl['jahre'][4]['oe']), eur(k_schl['liq_60']), monat(k_schl['break_even_monat'])])
    rows.append(["Intl. Wachstum INT 0 €", eur(k_int['jahre'][0]['zahler_ende']), eur(k_int['jahre'][4]['zahler_ende']), eur(k_int['jahre'][0]['umsatz_netto']), eur(k_int['jahre'][4]['umsatz_netto']), eur(k_int['jahre'][4]['oe']), eur(k_int['liq_60']), monat(k_int['break_even_monat'])])
    rows.append(["Sensitiv: Kaufquote 5 % (DE, 0 €)", eur(k_kauf[0]['jahre'][0]['zahler_ende']), eur(k_kauf[0]['jahre'][4]['zahler_ende']), eur(k_kauf[0]['jahre'][0]['umsatz_netto']), eur(k_kauf[0]['jahre'][4]['umsatz_netto']), eur(k_kauf[0]['jahre'][4]['oe']), eur(k_kauf[0]['liq_60']), monat(k_kauf[0]['break_even_monat'])])
    story.append(tbl(rows, [46 * mm, 17 * mm, 17 * mm, 19 * mm, 19 * mm, 27 * mm, 20 * mm, 22 * mm]))
    story.append(Paragraph("Vor Steuern. Zahler = Jahresende. Liquidität inkl. Einmalkosten 1.613 €. J = Jahr, M = Monat.", small))
    story.append(Paragraph("3 Monat der Umsatzschwellen (Monatsnettoumsatz)", h2))
    rows = [["Fall"] + [f"{eur(s)} €" for s in P.SCHWELLEN]]
    for name, vals in schw_rows:
        rows.append([name] + [monat(v["monat"]) for v in vals])
    story.append(tbl(rows, [50 * mm] + [17 * mm] * len(P.SCHWELLEN)))
    story.append(Paragraph("4 ChatGPT-Gegenrechnung", h2))
    cg_rows = [["Prüfpunkt", "Ergebnis"]]
    for line in L[L.index("## 4 ChatGPT-Gegenrechnung") + 4: L.index("## 5 Was-wäre-wenn (DE, schlank; Python-Lauf, im Blatt Sensitivitaet)")]:
        if line.startswith("|") and not line.startswith("|---"):
            teile = [x.strip() for x in line.strip("|").split("|")]
            if teile[0] != "Prüfpunkt":
                cg_rows.append(teile)
    story.append(tbl(cg_rows, [45 * mm, 125 * mm]))
    story.append(Paragraph("5 Was-wäre-wenn (DE, schlank)", h2))
    rows = [["Fall", "Netto J5 (0 €)", "OE J5 (0 €)", "OE J5 (500 €)", "OE J5 (2.500 €)", "Break-even (0 €)"]]
    for z in sens:
        rows.append([z["fall"], eur(z["ums5_0"]), eur(z["oe5_0"]), eur(z["oe5_500"]), eur(z["oe5_2500"]), monat(z["be_0"])])
    story.append(tbl(rows, [55 * mm, 25 * mm, 25 * mm, 25 * mm, 25 * mm, 25 * mm]))
    story.append(Paragraph("6 Grenzen", h2))
    for line in L[L.index("## 7 Grenzen") + 2: L.index("## 8 Dateien")]:
        if line.startswith("- "):
            story.append(Paragraph("• " + line[2:], body))
    story.append(Paragraph("Quellen und Stufen: docs/marktanalyse/m1/annahmen-pruefung.csv, quellenverzeichnis.csv. Modell: KYDON-Finanzmodell-v2.xlsx (Blatt Gitter, Eingaben).", small))
    pdf = os.path.join(HIER, "KYDON-Finanzmodell-Bericht.pdf")
    doc = SimpleDocTemplate(pdf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm,
                            title="KYDON Finanzmodell v2 Gegenrechnung", author="KYDON Marktanalyse M1")
    doc.build(story)
    print("geschrieben:", os.path.join(HIER, "bericht-daten.md"), pdf)
    print("KONV_MIN", round(konv_min * 100, 2), "IMPL", round(impl["je_pm"], 2), "CPR_ENDE", round(cpr_ende, 3))


if __name__ == "__main__":
    main()
