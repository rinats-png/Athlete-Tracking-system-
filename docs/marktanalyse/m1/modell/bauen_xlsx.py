#!/usr/bin/env python3
"""Erzeugt KYDON-Finanzmodell-v2.xlsx mit Formeln (keine festen Ergebnisse).

Die Logik entspricht pruefung.py. Eingaben stehen im Blatt 'Eingaben'.
Pro Kombination Markt x Modell x Marketing ein Monatsblatt (120 Monate).
Aufruf: python3 bauen_xlsx.py <ausgabepfad>
"""
import json
import os
import sys

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.workbook.defined_name import DefinedName

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pruefung as P  # noqa: E402

HORIZONT = P.HORIZONT
MARKTEN = P.MARKTEN
MODELLE = ["SCHLANK", "WACHSTUM"]
MODELL_KURZ = {"SCHLANK": "S", "WACHSTUM": "W"}
MKT_WERTE = P.MARKETING_VARIANTEN
SEGS = P.SEGMENTE
SEG_KURZ = ["PRIV", "COACH", "PT", "STUD", "VEREIN"]
FILL_IN = PatternFill("solid", fgColor="FFF2CC")   # Eingabe
FILL_CALC = PatternFill("solid", fgColor="E2EFDA")  # Formel
FILL_HEAD = PatternFill("solid", fgColor="D9E1F2")
BOLD = Font(bold=True)
ROW0 = 19          # Zeile Monat 0 (Startwerte)
ROWT1 = 20         # Zeile Monat 1
ROWTN = ROWT1 + HORIZONT - 1   # Zeile Monat 120

wb = openpyxl.Workbook()
wb.remove(wb.active)

# ------------------------------------------------------------------ Eingaben
ws = wb.create_sheet("Eingaben")
ws.column_dimensions["A"].width = 6
ws.column_dimensions["B"].width = 52
for c in "CDEFGH":
    ws.column_dimensions[c].width = 14
ws.column_dimensions["I"].width = 80
REF = {}  # name -> absolute reference "Eingaben!$C$5"
r = 1
ws.cell(r, 1, "Eingaben KYDON-Finanzmodell v2 (alle Annahmen; gelb = änderbar)").font = Font(bold=True, size=13)
r += 1
ws.cell(r, 1, "Status: H = Paket H; CG = ChatGPT-Vergleich (ungeprüft); A = Primärquelle (Repo oder Hersteller, abgerufen 21.12.2026); E = eigene Annahme/Platzhalter; U = unbekannt. Keine Marktdaten.")
r += 2


def block_title(text):
    global r
    ws.cell(r, 2, text).font = BOLD
    ws.cell(r, 2).fill = FILL_HEAD
    r += 1


def gl(name, label, value, unit, status, quelle, fmt=None):
    """Einzelwert (globaler Eingabeparameter)."""
    global r
    ws.cell(r, 1, name)
    ws.cell(r, 2, label)
    c = ws.cell(r, 3, value)
    c.fill = FILL_IN
    if fmt:
        c.number_format = fmt
    ws.cell(r, 4, unit)
    ws.cell(r, 5, status)
    ws.cell(r, 9, quelle)
    REF[name] = f"Eingaben!$C${r}"
    r += 1


def calc(name, label, formula, unit, quelle, fmt=None):
    global r
    ws.cell(r, 1, name)
    ws.cell(r, 2, label)
    c = ws.cell(r, 3, formula)
    c.fill = FILL_CALC
    if fmt:
        c.number_format = fmt
    ws.cell(r, 4, unit)
    ws.cell(r, 5, "Formel")
    ws.cell(r, 9, quelle)
    REF[name] = f"Eingaben!$C${r}"
    r += 1


PCT = "0.0%"
EUR = "#,##0.00"
block_title("1 Einmalkosten und Organik")
gl("einmal", "Einmalkosten gesamt", P.PARAM["einmal"], "€", "A/H", "Paket H: Recht 1.500 €, Apple 90 €, Google 23 € (Platzhalter für Rechts-/Kontogebühren).", EUR)
# Organik-Schalter: Werte je Szenario stehen nebeneinander; Spalte G übernimmt das gewählte Szenario.
ws.cell(r, 2, "Organik-Szenario (Schalter: niedrig / mittel / hoch / vergleich300)").font = BOLD
c_sch = ws.cell(r, 3, P.SZENARIO_ORG)
c_sch.fill = FILL_IN
REF["org_schalter"] = f"Eingaben!$C${r}"
ws.cell(r, 4, "Auswahl")
ws.cell(r, 5, "Schalter")
ws.cell(r, 9, "Organik-Modell (Branch research/kydon-marktanalyse-m1, docs/marktanalyse/m1/modell/organisch/). Mittel = Basisfall. vergleich300 ist eine Annahme ohne Quelle (ChatGPT-Vorlage).")
dv = DataValidation(type="list", formula1='"niedrig,mittel,hoch,vergleich300"', allow_blank=False)
ws.add_data_validation(dv)
dv.add(c_sch)
r += 1
ws.cell(r, 2, "Parameter je Szenario")
for i, sz in enumerate(P.SZENARIEN_ORG):
    cc = ws.cell(r, 3 + i, sz); cc.font = BOLD; cc.fill = FILL_HEAD
gcell = ws.cell(r, 7, "gewählt"); gcell.font = BOLD; gcell.fill = FILL_HEAD
ws.cell(r, 9, "Quelle je Zeile unten.")
hdr_org = r
r += 1
ORG_ZEILEN = [
    ("o1", "Organische Registrierungen, Monat 1 (gesamt, vor Marktfaktor)", "Nutzer", "0.000",
     "Organik-Modell: 43 Veröffentlichungen x Views x 0,6 x Profilquote x Linkquote x 0,25 x 0,70. Vergleich300: ChatGPT-Vorlage, nicht belegt."),
    ("g_org", "Wachstum organische Registrierungen je Monat", "%", PCT,
     "Organik-Modell: 0 / 1 / 2 % je Monat (Views-Wachstum). Vergleich300 ohne Wachstum. CG 4 % und H 1,5 % nur als Sensitivität."),
    ("g_tage", "Dauer des Organik-Wachstums", "Monate", "0",
     "Organik-Modell: 11 Wachstumsschritte (Monate 1-12), danach flach. Vergleich300: 24."),
]
for name, label, unit, fmt, quelle in ORG_ZEILEN:
    ws.cell(r, 1, name)
    ws.cell(r, 2, label)
    werte = P.PARAM_ORG
    for i, sz in enumerate(P.SZENARIEN_ORG):
        cc = ws.cell(r, 3 + i, werte[sz][name])
        cc.fill = FILL_IN
        cc.number_format = fmt
    gf = ws.cell(r, 7, f"=INDEX(C{r}:F{r},1,MATCH({REF['org_schalter']},$C${hdr_org}:$F${hdr_org},0))")
    gf.fill = FILL_CALC
    gf.number_format = fmt
    ws.cell(r, 8, unit)
    ws.cell(r, 9, quelle)
    REF[name] = f"Eingaben!$G${r}"
    r += 1
gl("omax", "Obergrenze organische Registrierungen je Monat", P.PARAM["omax"], "Nutzer", "E", "Sättigungsregel als Platzhalter; mit diesem Wert nicht bindend.")
block_title("2 Funnel")
gl("inst", "Installationen je Registrierung", P.PARAM["inst"], "Verhältnis", "E", "Annahme 1:1 (keine Daten).")
gl("inakt", "Inaktivierung registrierter Bestand je Monat", P.PARAM["inakt"], "%", "E", "Platzhalter.", PCT)
gl("aktiv", "Aktive Nutzer je registriertem Bestand", P.PARAM["aktiv"], "%", "H", "Paket H: 35 % (Platzhalter in H, nicht belegt).", PCT)
gl("testq", "Testabonnenten je aktivem Nutzer (nur Anzeige)", P.PARAM["testq"], "%", "E", "Nur Anzeige; die Kaufquote ist aktiv x Konversion.", PCT)
block_title("3 Variable Kosten und Gebühren")
gl("ki_kosten", "Zusätzliche KI-, API- und Automatisierungskosten je Monat", P.PARAM["ki_kosten"], "€", "E", "Platzhalter: bestehende KI-Abos sind kein Zuschlag. Zahlungswirksam, nicht in Abos oder Eigenarbeit.", EUR)
gl("video_kosten", "Zusätzliche Videoproduktionskosten je Monat", P.PARAM["video_kosten"], "€", "E", "Platzhalter (Reels, Carousels, Stories). Zahlungswirksam, getrennt ausgewiesen.", EUR)
gl("var_aktiv", "Variable Kosten je aktivem Nutzer und Monat", P.PARAM["var_aktiv"], "€", "H", "Paket H: 0,02 € (Platzhalter).", EUR)
gl("var_athlet", "Variable Kosten je betreutem Athlet und Monat", P.PARAM["var_athlet"], "€", "H", "Paket H: 0,10 € je zahlendem Nutzer, hier je Athlet (B2B-Staffel).", EUR)
gl("store_anteil", "Anteil Store-Zahlungen (Apple+Google)", P.PARAM["store_anteil"], "%", "H", "Paket H: 70 %.", PCT)
gl("ios_anteil", "Anteil iOS an Store-Zahlern", P.PARAM["ios_anteil"], "%", "H", "Paket H: 50 %.", PCT)
gl("apple1_anteil", "Anteil Abos im 1. bezahlten Jahr (iOS)", P.PARAM["apple1_anteil"], "%", "H", "Paket H: 50 %.", PCT)
gl("apple_jahr1", "Apple-Provision Abo, 1. bezahltes Jahr", P.PARAM["apple_jahr1"], "%", "A", "S02 Apple: 30 % im 1. Jahr.", PCT)
gl("apple_ab2", "Apple-Provision ab 2. Jahr / Small Business", P.PARAM["apple_ab2"], "%", "A", "S01/S02 Apple: 15 %.", PCT)
gl("google", "Google Play Servicegebühr Abo", P.PARAM["google"], "%", "A (eingeschränkt)", "S03 Google: 15 % (Extraktion nicht eindeutig).", PCT)
gl("stripe_proz", "Stripe Karte EWR, prozentual", P.PARAM["stripe_proz"], "%", "A", "S04 Stripe: 1,5 % (EWR-Standard).", PCT)
gl("stripe_fix", "Stripe Festbetrag je Zahlung", P.PARAM["stripe_fix"], "€", "A", "S04 Stripe: 0,25 €.", EUR)
block_title("4 Marketing und Regel")
gl("cpr", "Kosten je werblicher Registrierung (Basis, DE)", P.PARAM["cpr"], "€", "CG", "ChatGPT: 3 € je werblicher Registrierung. CAC 60 € = 3 € / 5 % (CG-Ansatz).", EUR)
gl("regel_aktiv", "Regel 'unwirtschaftliche Akquisition senken' aktiv (1/0)", P.PARAM["regel_aktiv"], "0/1", "E", "1 = aktiv. Greift, wenn CAC > LTV x Schwelle über N Monate.")
gl("regel_schwelle", "Schwelle: unwirtschaftlich, wenn CAC > LTV x", P.PARAM["regel_schwelle"], "Faktor", "E", "1,0 = Kundenwert nach Gebühren und variablen Kosten deckt CAC nicht.")
gl("regel_n", "Monate in Folge bis zur Senkung", P.PARAM["regel_n"], "Monate", "E", "Muss mindestens 1 sein.")
gl("regel_red", "Senkung je Monat nach Auslösung", P.PARAM["regel_red"], "%", "E", "100 % = Marketing wird auf 0 gesetzt.", PCT)
block_title("5 Marketingvarianten (€ je Monat)")
ws.cell(r, 2, "Variante")
hdr_mkt = r
for i, v in enumerate(MKT_WERTE):
    c = ws.cell(r, 3 + i, v)
    c.fill = FILL_IN
    c.number_format = "#,##0"
ws.cell(r, 9, "Vorgabe des Auftrags: 0, 100, 250, 500, 1.000, 2.500 €/Monat.")
r += 1
REF["MKT_ROW"] = hdr_mkt
r += 1

# ---- Märkte
block_title("6 Märkte (Szenarien getrennt)")
ws.cell(r, 2, "Parameter")
for i, m in enumerate(MARKTEN):
    ws.cell(r, 3 + i, m).font = BOLD
MK_HDR_ROW = r
ws.cell(r, 9, "Quelle/Begründung")
r += 1


def mk_row(name, label, values, quelle, status, fmt=None):
    global r
    ws.cell(r, 1, name)
    ws.cell(r, 2, label)
    for i, m in enumerate(MARKTEN):
        c = ws.cell(r, 3 + i, values[i])
        c.fill = FILL_IN if not (isinstance(values[i], str) and values[i].startswith("=")) else FILL_CALC
        if fmt:
            c.number_format = fmt
    ws.cell(r, 9, quelle)
    REF[name] = f"Eingaben!$C${r}:$E${r}"
    row = r
    r += 1
    return row


mk_row("MK_REICH", "Reichweitenfaktor (gegenüber DE)", [P.PARAM_MARKT["reich"][m] for m in MARKTEN],
       "E: neutral 1,0. Keine Marktgrößen belegt; DACH/International bewusst nicht geschätzt.", "E")
mk_row("MK_CPR", "Kostenfaktor je werblicher Registrierung", [P.PARAM_MARKT["cpr_faktor"][m] for m in MARKTEN],
       "E Platzhalter (höhere Kosten außerhalb DE angenommen).", "E")
mk_row("MK_VAT", "Umsatzsteuersatz Privatkunden", [P.PARAM_MARKT["vat"][m] for m in MARKTEN],
       "DE 19 % gesetzlich (H). AT 20 % / CH 8,1 % nicht getrennt modelliert.", "A/E", PCT)
mk_row("MK_ZFIX", "Zusätzliche Fixkosten je Monat (Lokalisierung, Recht)", [P.PARAM_MARKT["zusatz_fix"][m] for m in MARKTEN],
       "E Platzhalter ohne Quelle.", "E", "#,##0")
r += 1
block_title("7 Abgeleitete Kundenwerte je Markt (Privat, Formeln)")
# Hilfszeilen für Abgeleitetes (Privat = Spalte C der Segmenttabelle)
# werden nach der Segmenttabelle gesetzt (benötigen deren Namen)
DERIVED_START = r
r += 12  # Platz reservieren; Formeln später

# ---- Modelle
block_title("8 Modelle (Kostenstruktur)")
ws.cell(r, 2, "Parameter")
ws.cell(r, 3, "SCHLANK").font = BOLD
ws.cell(r, 4, "WACHSTUM").font = BOLD
MD_HDR_ROW = r
ws.cell(r, 9, "Quelle/Begründung")
r += 1


def md_row(name, label, values, quelle, status, fmt=None):
    global r
    ws.cell(r, 1, name)
    ws.cell(r, 2, label)
    for i in range(2):
        c = ws.cell(r, 3 + i, values[i])
        c.fill = FILL_IN
        if fmt:
            c.number_format = fmt
    ws.cell(r, 9, quelle)
    REF[name] = f"Eingaben!$C${r}:$D${r}"
    r += 1


md_row("MD_FIX", "Fixkosten je Monat (ohne Zusatz nach Markt)",
       [P.PARAM_MODELL["fix"][m] for m in MODELLE],
       "Hosting, DB, Backup, Speicher, Monitoring, Versicherung, Steuerberatung, Recht, Support (H-Werte, 490 €). Keine externe Entwicklung (Betreiber und KI-Agenten). KI/Video separat.",
       "H/E", "#,##0")
md_row("MD_PERS", "Personal ab Monat 'Personal ab' (Zahlung)", [P.PARAM_MODELL["personal"][m] for m in MODELLE],
       "Wachstum: Platzhalter 4.000 €/Monat ohne Quelle (U). Schlank: keine Personalkosten.", "U/E", "#,##0")
md_row("MD_EIGEN", "Eigenarbeitszeit je Monat (Stunden, nicht Zahlung)", [P.PARAM_MODELL["eigenzeit_h"][m] for m in MODELLE],
       "E Platzhalter. Erscheint getrennt; fließt nicht in Ergebnis oder Liquidität.", "E", "0")
calc("personal_ab", "Personal ab Monat", "=13", "Monat", "Wachstum startet im Monat 13 (E).")
r += 1

# ---- Segmente
block_title("9 Segmente (keine Doppelzählung: jeder Athlet zählt im Segment seines Zahlers)")
ws.cell(r, 2, "Parameter")
for i, s in enumerate(SEGS):
    ws.cell(r, 3 + i, s).font = BOLD
SG_HDR_ROW = r
ws.cell(r, 9, "Quelle/Begründung")
r += 1


def sg_row(name, label, values, quelle, fmt=None):
    global r
    ws.cell(r, 1, name)
    ws.cell(r, 2, label)
    for i in range(5):
        c = ws.cell(r, 3 + i, values[i])
        c.fill = FILL_IN
        if fmt:
            c.number_format = fmt
    ws.cell(r, 9, quelle)
    REF[name] = f"Eingaben!$C${r}:$G${r}"
    row = r
    r += 1
    return row


SG = {}
SG["anteil"] = sg_row("SG_ANTEIL", "Anteil organischer Registrierungen", P.PARAM_SEG["anteil_org"],
                      "E. Privat erhält zusätzlich alle werblichen Registrierungen. B2B nur über organische Kanäle.", PCT)
SG["konv"] = sg_row("SG_KONV", "Konversion aktiv -> zahlend", P.PARAM_SEG["konv"],
                    "Privat: H 3 % aktiv->zahlend (U; ergibt 1,05 % je Registrierung). B2B: E Platzhalter.", PCT)
SG["aj"] = sg_row("SG_AJ", "Anteil Jahresabo an Neuabschlüssen", P.PARAM_SEG["aj"],
                  "Privat: H 50 % (U; ChatGPT 40 %, Spanne K04 59–68 % je nach Basis). B2B: Jahresverträge (E).", PCT)
SG["churn"] = sg_row("SG_CHURN", "Kündigung je Monat (nur Monatsabos)", P.PARAM_SEG["churn"],
                     "Privat: 5,3 %/Monat (K07, Stufe D, kategorieübergreifend). H 5 %; ChatGPT 15 % ohne Quelle (Sensitivität). B2B: Jahresverträge, 0.", PCT)
SG["rho"] = sg_row("SG_RHO", "Verlängerung Jahresabo", P.PARAM_SEG["rho"],
                   "Privat: 25 % Median Health & Fitness (K05, Stufe C); ChatGPT 35 % (oberes Viertel). B2B: E 80 %.", PCT)
SG["py"] = sg_row("SG_PY", "Jahrespreis brutto (Privat) / netto (B2B) €", P.PARAM_SEG["py_brut"],
                  "Privat: Mix aus Plus 49 € und Pro 99 € (Repo, A) mit 60/40. B2B: Repo-Staffel Coach Start 149, Team 349, Pro 649, Club 999 € (A, intern).", "#,##0.00")
SG["pm"] = sg_row("SG_PM", "Monatspreis brutto (Privat) / netto (B2B) €", P.PARAM_SEG["pm_brut"],
                  "Privat: Mix 4,99 € / 9,99 € (H-Hypothese, E) mit 60/40. B2B: Jahrespreis / 12.", "#,##0.00")
SG["ath"] = sg_row("SG_ATH", "Betreute Athleten je Zahler", P.PARAM_SEG["athlet"],
                   "Privat 1 (der Zahler selbst). B2B: Repo-Staffel 10/30/75/150 (A, intern).", "0")
r += 1
block_title("10 Chatgpt-Basismodell (Vergleich, ungeprüfte Vorgaben)")
gl("cg_pm", "ChatGPT Monatsabo brutto", 7.99, "€", "CG", "ChatGPT: Pro 7,99 € monatlich.", EUR)
gl("cg_py", "ChatGPT Jahresabo brutto", 59.99, "€", "CG", "ChatGPT: Pro 59,99 € jährlich.", EUR)
gl("cg_kauf", "ChatGPT Kaufquote aller Registrierungen", 0.05, "%", "CG", "ChatGPT: 5 %.", PCT)
gl("cg_ann", "ChatGPT Anteil Jahresabos", 0.40, "%", "CG", "ChatGPT: 40 %.", PCT)
gl("cg_churn", "ChatGPT Kündigung Monatsabos", 0.15, "%", "CG", "ChatGPT: 15 %.", PCT)
gl("cg_ren", "ChatGPT Verlängerung Jahresabos", 0.35, "%", "CG", "ChatGPT: 35 %.", PCT)
gl("cg_vat", "ChatGPT Umsatzsteuer (netto gerechnet)", 0.19, "%", "H/E", "Ohne Angabe bei ChatGPT. Netto-Umsatz = Brutto / 1,19 (deutsche Umsatzsteuer, Annahme).", PCT)
gl("cg_abzug", "ChatGPT Umsatzabzug (Faktor, entfernt)", 1.0, "Faktor", "CG", "Früher 0,98 angesetzt. Entfernt: Herkunft in der Vorlage nicht begründet. Die Vorlage-Umsätze liegen dadurch rund 2 % unter der Nachrechnung (Restabweichung, siehe CG_Nachrechnung).", "0.00")
gl("cg_ptot", "Marketing ChatGPT je Monat", 500, "€", "CG", "ChatGPT: 500 € monatlich.", "#,##0")
gl("cg_o1", "ChatGPT: organische Registrierungen Monat 1 (eigene Vorlage)", 300, "Nutzer", "CG", "ChatGPT-Vorlage: 300 organische Registrierungen im ersten Monat. Nicht belegt; nur für die Nachrechnung der Vorlage (nicht Basis des KYDON-Modells).")
gl("cg_g", "ChatGPT Wachstum Gesamtregistrierungen je Monat", 0.04, "%", "CG", "ChatGPT: 4 % je Monat auf Gesamtregistrierungen (nur für Nachrechnung; Korrektur siehe g_org).", PCT)
r += 1
block_title("11 Regel für Gesamtrechnung")
ws.cell(r, 2, "Die Liquidität startet mit -Einmalkosten (Monat 0). Zahlungen ohne Steuern. Steuerrücklage nicht Teil des Ergebnisses.")
r += 1

# ---- Abgeleitete Kundenwerte je Markt (in reserviertem Block schreiben)
r_save = r
# Zeilen explizit
rows_der = {}
labels = [
    ("brut", "Bruttoumsatz Privat je Monat (Monatsäquivalent, Mix Jahr/Monat)"),
    ("net", "Nettoumsatz Privat je Monat (ohne USt)"),
    ("store", "Store-Gebührensatz (Apple/Google, gewichtet)"),
    ("geb", "Gebühren je Privat-Zahler und Monat"),
    ("db", "Deckungsbeitrag je Privat-Zahler und Monat"),
    ("ltv", "Kundenwert (LTV) Privat, Monatsbasis / Kündigung"),
    ("cpr", "Kosten je werblicher Registrierung (Markt)"),
    ("cac", "CAC je Privat-Zahler über Werbung"),
    ("unw", "Akquise unwirtschaftlich (1 = ja, nur wenn Regel aktiv)"),
]
r = DERIVED_START
for key, label in labels:
    rows_der[key] = r
    ws.cell(r, 2, label)
    r += 1
# Formeln je Markt-Spalte (C/D/E)
apple_blend = f"({REF['apple1_anteil']}*{REF['apple_jahr1']}+(1-{REF['apple1_anteil']})*{REF['apple_ab2']})"
store_rate = f"({REF['ios_anteil']}*{apple_blend}+(1-{REF['ios_anteil']})*{REF['google']})"
for i, m in enumerate(MARKTEN):
    col = get_column_letter(3 + i)
    vat = f"INDEX(MK_VAT,{i+1})"
    aj = f"Eingaben!$C${SG['aj']}"
    py = f"Eingaben!$C${SG['py']}"
    pm = f"Eingaben!$C${SG['pm']}"
    ws[f"{col}{rows_der['brut']}"] = f"={aj}*{py}/12+(1-{aj})*{pm}"
    ws[f"{col}{rows_der['net']}"] = f"={col}{rows_der['brut']}/(1+{vat})"
    ws[f"{col}{rows_der['store']}"] = f"={store_rate}"
    ws[f"{col}{rows_der['geb']}"] = (
        f"={REF['store_anteil']}*{col}{rows_der['store']}*{col}{rows_der['net']}"
        f"+(1-{REF['store_anteil']})*({REF['stripe_proz']}*{col}{rows_der['brut']}"
        f"+{REF['stripe_fix']}*({aj}/12+(1-{aj})))")
    ws[f"{col}{rows_der['db']}"] = f"={col}{rows_der['net']}-{col}{rows_der['geb']}-{REF['var_athlet']}*Eingaben!$C${SG['ath']}"
    churn = f"Eingaben!$C${SG['churn']}"
    ws[f"{col}{rows_der['ltv']}"] = f"=IF({churn}>0,{col}{rows_der['db']}/{churn},1E+99)"
    ws[f"{col}{rows_der['cpr']}"] = f"={REF['cpr']}*INDEX(MK_CPR,{i+1})"
    ws[f"{col}{rows_der['cac']}"] = f"={col}{rows_der['cpr']}/({REF['aktiv']}*Eingaben!$C${SG['konv']})"
    ws[f"{col}{rows_der['unw']}"] = (
        f"=IF(AND({REF['regel_aktiv']}=1,{col}{rows_der['cac']}>{col}{rows_der['ltv']}*{REF['regel_schwelle']}),1,0)")
    for key in rows_der:
        cell = ws[f"{col}{rows_der[key]}"]
        cell.fill = FILL_CALC
        cell.number_format = "0.0000" if key in ("store",) else "#,##0.00"
REF["MK_UNW"] = f"Eingaben!$C${rows_der['unw']}:$E${rows_der['unw']}"
REF["MK_HDR"] = f"Eingaben!$C${MK_HDR_ROW}:$E${MK_HDR_ROW}"
REF["MD_HDR"] = f"Eingaben!$C${MD_HDR_ROW}:$D${MD_HDR_ROW}"
r = r_save
ws.freeze_panes = "C4"

# Defined Names für Bereiche
for nm in ["MK_REICH", "MK_CPR", "MK_VAT", "MK_ZFIX", "MK_UNW", "MK_HDR", "MD_FIX", "MD_PERS", "MD_EIGEN", "MD_HDR"]:
    wb.defined_names[nm] = DefinedName(nm, attr_text=REF[nm])

# ------------------------------------------------------------------ Monatsblätter
COLS = []  # wird je Blatt gleich aufgebaut


def build_layout():
    """Spaltenliste mit Schlüsseln (ohne Buchstaben, reihenfolgegleich)."""
    keys = ["t", "jahr", "O", "streak", "Mkt", "P", "R", "I", "B", "A"]
    for s in range(5):
        for k in ["R", "TEST", "N", "NM", "S", "M", "J", "Z", "K", "U", "KN", "G", "V"]:
            keys.append(f"{k}{s}")
    keys += ["U", "G", "V", "N", "K", "Z", "FIX", "KI", "OE", "OEKUM", "KNT", "KF", "SAL", "LIQ", "EIGEN", "BE"]
    keys += [f"SW{i}" for i in range(len(P.SCHWELLEN))]
    return keys


LAYOUT = build_layout()
LET = {k: get_column_letter(i + 1) for i, k in enumerate(LAYOUT)}
# Achtung: Schlüssel "U","G","V","N","K","Z" (global) kollidieren mit Segment-Schlüsseln nicht, da Segment mit Index.

HDR = {
    "t": "Monat", "jahr": "Jahr", "O": "Organische Registrierungen", "streak": "Monate unwirtschaftlich in Folge",
    "Mkt": "Marketing €", "P": "Werbliche Registrierungen", "R": "Registrierungen gesamt",
    "I": "Installationen", "B": "Registrierter Bestand", "A": "Aktive Nutzer",
    "U": "Nettoumsatz gesamt €", "G": "Gebühren gesamt €", "V": "Variable Kosten gesamt €",
    "N": "Neuabschlüsse gesamt", "K": "Kündigungen gesamt", "Z": "Zahlende Nutzer gesamt",
    "FIX": "Fixkosten Basis €", "KI": "KI/API/Automation + Video € (zusätzlich)", "OE": "Operatives Ergebnis €", "OEKUM": "Kumuliertes Ergebnis (ohne Einmal) €",
    "KNT": "Kassenzufluss netto €", "KF": "Kassenfluss €", "SAL": "Liquiditätssaldo €",
    "LIQ": "Liquiditätsbedarf bis Monat €", "EIGEN": "Eigenarbeitszeit h (nicht Zahlung)", "BE": "Break-even-Hilfe",
}
for s in range(5):
    for k, lab in [("R", "Registrierungen"), ("TEST", "Testabos"), ("N", "Neuabschlüsse"), ("NM", "Neu Monatsabo"),
                   ("S", "Jahres-Starts"), ("M", "Monatsabos"), ("J", "Jahresabos aktiv"), ("Z", "Zahler"),
                   ("K", "Kündigungen"), ("U", "Nettoumsatz"), ("KN", "Kassennetto"), ("G", "Gebühren"), ("V", "Variabel")]:
        HDR[f"{k}{s}"] = f"{SEGS[s]}: {lab}"
for i, thr in enumerate(P.SCHWELLEN):
    HDR[f"SW{i}"] = f"Monat ab {thr:,} € Netto".replace(",", ".") + " (Hilfe)"


def write_month_sheet(mk, md, mb):
    name = f"{mk}_{MODELL_KURZ[md]}_{mb}"
    sh = wb.create_sheet(name)
    sh["A1"] = f"Monatsmodell: Markt {mk}, Modell {md}, Marketing {mb} €/Monat (änderbar in C2:C4)"
    sh["A1"].font = Font(bold=True, size=12)
    sh["B2"] = "Markt (DE/DACH/INT)"; sh["C2"] = mk
    sh["B3"] = "Modell (SCHLANK/WACHSTUM)"; sh["C3"] = md
    sh["B4"] = "Marketing € je Monat (Ausgangswert)"
    mkt_col = get_column_letter(3 + MKT_WERTE.index(mb))
    sh["C4"] = f"=Eingaben!${mkt_col}${REF['MKT_ROW']}"
    sh["C2"].fill = FILL_IN; sh["C3"].fill = FILL_IN
    sh["B6"] = "Index Markt"; sh["C6"] = "=MATCH(C2,MK_HDR,0)"
    sh["B7"] = "Index Modell"; sh["C7"] = "=MATCH(C3,MD_HDR,0)"
    sh["B8"] = "USt Privat"; sh["C8"] = "=INDEX(MK_VAT,C6)"
    sh["B9"] = "Reichweite Monat 1"; sh["C9"] = f"={REF['o1']}*INDEX(MK_REICH,C6)"
    sh["B10"] = "Kosten je werblicher Registrierung"; sh["C10"] = f"={REF['cpr']}*INDEX(MK_CPR,C6)"
    sh["B11"] = "Zusatzfixkosten Markt"; sh["C11"] = "=INDEX(MK_ZFIX,C6)"
    sh["B12"] = "Fixkosten Modell"; sh["C12"] = "=INDEX(MD_FIX,C7)"
    sh["B13"] = "Personal ab Personal-Monat"; sh["C13"] = "=INDEX(MD_PERS,C7)"
    sh["B14"] = "Akquise unwirtschaftlich (1/0)"; sh["C14"] = "=INDEX(MK_UNW,C6)"
    sh["B15"] = "Eigenarbeitszeit h je Monat"; sh["C15"] = "=INDEX(MD_EIGEN,C7)"
    sh["B16"] = "Store-Gebührensatz"; sh["C16"] = "=" + store_rate
    for rr in range(6, 17):
        sh.cell(rr, 3).fill = FILL_CALC
    # Kopfzeile
    hr = ROW0 - 1
    for k in LAYOUT:
        c = sh[f"{LET[k]}{hr}"]
        c.value = HDR.get(k, k)
        c.font = BOLD
        c.alignment = Alignment(wrap_text=True, vertical="top")
        c.fill = FILL_HEAD
        sh.column_dimensions[LET[k]].width = 14
    sh.row_dimensions[hr].height = 60
    # Startzeile t=0
    z = ROW0
    for k in ["Mkt", "streak", "R", "B", "A", "OEKUM", "KF", "OE"]:
        sh[f"{LET[k]}{z}"] = 0
    for s in range(5):
        for k in ["M", "J", "S", "Z", "K", "N"]:
            sh[f"{LET[k+str(s)]}{z}"] = 0
    sh[f"{LET['SAL']}{z}"] = f"=-{REF['einmal']}"
    sh[f"{LET['t']}{z}"] = 0
    sh[f"{LET['LIQ']}{z}"] = f"=MAX(0,-{LET['SAL']}{z})"
    for k in LAYOUT:
        sh[f"{LET[k]}{z}"].fill = FILL_CALC

    C = lambda k, rr: f"{LET[k]}{rr}"  # noqa: E731
    for t in range(1, HORIZONT + 1):
        rr = ROW0 + t
        prev = rr - 1
        sh[C("t", rr)] = t
        sh[C("jahr", rr)] = f"=ROUNDUP({C('t', rr)}/12,0)"
        sh[C("O", rr)] = f"=MIN($C$9*(1+{REF['g_org']})^MIN({C('t', rr)}-1,{REF['g_tage']}),{REF['omax']})"
        sh[C("streak", rr)] = f"=IF($C$14=1,{C('streak', prev)}+1,0)"
        sh[C("Mkt", rr)] = f"=IF({C('streak', prev)}>={REF['regel_n']},{C('Mkt', prev)}*(1-{REF['regel_red']}),$C$4)"
        sh[C("P", rr)] = f"={C('Mkt', rr)}/$C$10"
        sh[C("R", rr)] = f"={C('O', rr)}+{C('P', rr)}"
        sh[C("I", rr)] = f"={C('R', rr)}*{REF['inst']}"
        sh[C("B", rr)] = f"={C('B', prev)}*(1-{REF['inakt']})+{C('R', rr)}"
        sh[C("A", rr)] = f"={C('B', rr)}*{REF['aktiv']}"
        for s in range(5):
            col = lambda k: LET[f"{k}{s}"]  # noqa: E731
            sc = get_column_letter(3 + s)  # Spalte in Segmenttabelle
            anteil = f"Eingaben!${sc}${SG['anteil']}"
            konv = f"Eingaben!${sc}${SG['konv']}"
            aj = f"Eingaben!${sc}${SG['aj']}"
            churn = f"Eingaben!${sc}${SG['churn']}"
            rho = f"Eingaben!${sc}${SG['rho']}"
            py = f"Eingaben!${sc}${SG['py']}"
            pm = f"Eingaben!${sc}${SG['pm']}"
            ath = f"Eingaben!${sc}${SG['ath']}"
            paid = f"+{C('P', rr)}" if s == 0 else ""
            sh[f"{col('R')}{rr}"] = f"={anteil}*{C('O', rr)}{paid}"
            sh[f"{col('TEST')}{rr}"] = f"={col('R')}{rr}*{REF['aktiv']}*{REF['testq']}"
            sh[f"{col('N')}{rr}"] = f"={col('R')}{rr}*{REF['aktiv']}*{konv}"
            sh[f"{col('NM')}{rr}"] = f"={col('N')}{rr}*(1-{aj})"
            s_formel = f"={col('N')}{rr}*{aj}"
            if t > 12:
                s_formel += f"+{rho}*{col('S')}{rr-12}"
            sh[f"{col('S')}{rr}"] = s_formel
            sh[f"{col('M')}{rr}"] = f"={col('M')}{prev}*(1-{churn})+{col('NM')}{rr}"
            j_formel = f"={col('J')}{prev}+{col('S')}{rr}"
            if t > 12:
                j_formel += f"-{col('S')}{rr-12}"
            sh[f"{col('J')}{rr}"] = j_formel
            sh[f"{col('Z')}{rr}"] = f"={col('M')}{rr}+{col('J')}{rr}"
            k_formel = f"={col('M')}{prev}*{churn}"
            if t > 12:
                k_formel += f"+{col('S')}{rr-12}*(1-{rho})"
            sh[f"{col('K')}{rr}"] = k_formel
            vat = "$C$8" if s == 0 else "0"
            sh[f"{col('U')}{rr}"] = f"=({col('M')}{rr}*{pm}+{col('J')}{rr}*{py}/12)/(1+{vat})"
            kb = f"({col('M')}{rr}*{pm}+{col('S')}{rr}*{py})"
            sh[f"{col('KN')}{rr}"] = f"={kb}/(1+{vat})"
            sh[f"{col('G')}{rr}"] = (
                f"={REF['store_anteil']}*$C$16*{col('KN')}{rr}"
                f"+(1-{REF['store_anteil']})*({REF['stripe_proz']}*{kb}"
                f"+{REF['stripe_fix']}*({col('M')}{rr}+{col('S')}{rr}))")
            sh[f"{col('V')}{rr}"] = f"={col('Z')}{rr}*{REF['var_athlet']}*{ath}"
        seg_sum = lambda k: "+".join(f"{LET[f'{k}{s}']}{rr}" for s in range(5))  # noqa: E731
        sh[C("U", rr)] = f"={seg_sum('U')}"
        sh[C("G", rr)] = f"={seg_sum('G')}"
        sh[C("V", rr)] = f"={seg_sum('V')}+{C('A', rr)}*{REF['var_aktiv']}"
        sh[C("N", rr)] = f"={seg_sum('N')}"
        sh[C("K", rr)] = f"={seg_sum('K')}"
        sh[C("Z", rr)] = f"={seg_sum('Z')}"
        sh[C("FIX", rr)] = f"=$C$12+$C$11+IF({C('t', rr)}>={REF['personal_ab']},$C$13,0)"
        sh[C("KI", rr)] = f"={REF['ki_kosten']}+{REF['video_kosten']}"
        sh[C("OE", rr)] = f"={C('U', rr)}-{C('G', rr)}-{C('V', rr)}-{C('FIX', rr)}-{C('KI', rr)}-{C('Mkt', rr)}"
        sh[C("OEKUM", rr)] = f"={C('OEKUM', prev)}+{C('OE', rr)}"
        sh[C("KNT", rr)] = "=" + seg_sum("KN")
        sh[C("KF", rr)] = f"={C('KNT', rr)}-{C('G', rr)}-{C('V', rr)}-{C('FIX', rr)}-{C('KI', rr)}-{C('Mkt', rr)}"
        sh[C("SAL", rr)] = f"={C('SAL', prev)}+{C('KF', rr)}"
        sh[C("LIQ", rr)] = f"=MAX(0,-MIN(${LET['SAL']}${ROW0}:{C('SAL', rr)}))"
        sh[C("EIGEN", rr)] = "=$C$15"
        sh[C("BE", rr)] = f"=IF({C('OE', rr)}>=0,{C('t', rr)},999)"
        for i, thr in enumerate(P.SCHWELLEN):
            sh[C(f"SW{i}", rr)] = f"=IF({C('U', rr)}>={thr},{C('t', rr)},999)"
        for k in LAYOUT:
            cell = sh[C(k, rr)]
            if k in ("t", "jahr", "streak") or k.startswith("SW") or k == "BE":
                cell.number_format = "0"
            else:
                cell.number_format = "#,##0.00"
    # Ergebnis-Kopf (rechts oben)
    sh["E2"] = "Erster Monat Break-even (OE >= 0)"
    sh["G2"] = f"=IF(MIN({LET['BE']}{ROWT1}:{LET['BE']}{ROWTN})=999,\"nicht im Horizont\",MIN({LET['BE']}{ROWT1}:{LET['BE']}{ROWTN}))"
    sh["E3"] = "Liquiditätsbedarf 60 Monate €"
    sh["G3"] = f"=MAX(0,-MIN({LET['SAL']}{ROW0}:{LET['SAL']}{ROW0+60}))"
    sh["E4"] = "Liquiditätsbedarf 120 Monate €"
    sh["G4"] = f"=MAX(0,-MIN({LET['SAL']}{ROW0}:{LET['SAL']}{ROWTN}))"
    sh.freeze_panes = f"{LET['O']}{ROWT1}"
    return name


SHEET_NAMES = []
for mk in MARKTEN:
    for md in MODELLE:
        for mb in MKT_WERTE:
            SHEET_NAMES.append(write_month_sheet(mk, md, mb))

# ------------------------------------------------------------------ Jahresübersicht (3 Berichtsfälle)
JAHR_FAELLE = [("Jahr_basis", "DE_S_0", "Basis: Deutschland, schlank, 0 € Werbung (organisch)"),
               ("Jahr_werbung500", "DE_S_500", "Sensitivität: Deutschland, schlank, 500 € Werbung (Regel aktiv)"),
               ("Jahr_intl", "INT_W_0", "International, Wachstumsmodell, 0 € Werbung (organisch)")]
JAHR_KEYS = [("Registrierungen", "R", "sum"), ("Aktive Nutzer (Jahresende)", "A", "end"),
             ("Zahlende Nutzer (Jahresende)", "Z", "end"), ("Neuabschlüsse", "N", "sum"),
             ("Kündigungen", "K", "sum"), ("Nettoumsatz", "U", "sum"), ("Fixkosten", "FIX", "sum"),
             ("Variable Kosten gesamt", "V", "sum"), ("Gebühren", "G", "sum"), ("Marketing", "Mkt", "sum"),
             ("KI/API/Automation + Video (zusätzlich)", "KI", "sum"), ("Eigenarbeitszeit h (nicht Zahlung)", "EIGEN", "sum"), ("Operatives Ergebnis", "OE", "sum"), ("Kumuliertes Ergebnis (ohne Einmal)", "OEKUM", "end"),
             ("Liquiditätssaldo (Jahresende)", "SAL", "end"), ("Liquiditätsbedarf bis Jahresende", "LIQ", "end")]
for sname, src, titel in JAHR_FAELLE:
    sh = wb.create_sheet(sname)
    sh["A1"] = f"Jahresübersicht: {titel} (Blatt {src})"
    sh["A1"].font = Font(bold=True, size=12)
    sh.column_dimensions["A"].width = 38
    heads = ["Kennzahl"] + [f"Jahr {j}" for j in range(1, 11)]
    for i, h in enumerate(heads):
        c = sh.cell(3, 1 + i, h); c.font = BOLD; c.fill = FILL_HEAD
        if i:
            sh.column_dimensions[get_column_letter(1 + i)].width = 14
    rng = lambda k: f"'{src}'!${LET[k]}${ROWT1}:${LET[k]}${ROWTN}"  # noqa: E731
    yr = f"'{src}'!$B${ROWT1}:$B${ROWTN}"
    for ri, (lab, key, mode) in enumerate(JAHR_KEYS):
        sh.cell(4 + ri, 1, lab)
        for j in range(1, 11):
            if mode == "sum":
                f = f"=SUMIF({yr},{j},{rng(key)})"
            else:
                f = f"=INDEX({rng(key)},{12*j})"
            c = sh.cell(4 + ri, 1 + j, f)
            c.number_format = "#,##0"
    rz = 4 + len(JAHR_KEYS) + 1
    sh.cell(rz, 1, "Hinweis: 'Liquiditätssaldo' und 'Liquiditätsbedarf' zählen Zahlungen (Jahresabos zu Beginn). Ergebnis ist vor Steuern.")
    sh.freeze_panes = "B4"

# ------------------------------------------------------------------ Gitter
gs = wb.create_sheet("Gitter", 0)
gs["A1"] = "Szenariogitter: alle Kombinationen (Formeln je Monatsblatt)"
gs["A1"].font = Font(bold=True, size=12)
heads = ["Blatt", "Markt", "Modell", "Marketing €/Monat", "Nettoumsatz Jahr 1", "Nettoumsatz Jahr 5",
         "OE Jahr 1", "OE Jahr 5", "Zahler Monat 60", "Liquiditätsbedarf 60 M.", "Liquiditätsbedarf 120 M.",
         "Break-even (1. Monat OE>=0)"] + [f"Monat ab {t:,} €".replace(",", ".") for t in P.SCHWELLEN]
for i, h in enumerate(heads):
    c = gs.cell(3, 1 + i, h); c.font = BOLD; c.fill = FILL_HEAD; c.alignment = Alignment(wrap_text=True)
    gs.column_dimensions[get_column_letter(1 + i)].width = 16
gs.row_dimensions[3].height = 45
for ri, sname in enumerate(SHEET_NAMES):
    rr = 4 + ri
    gs.cell(rr, 1, sname)
    gs.cell(rr, 2, f"='{sname}'!C2")
    gs.cell(rr, 3, f"='{sname}'!C3")
    gs.cell(rr, 4, f"='{sname}'!C4")
    yr = f"'{sname}'!$B${ROWT1}:$B${ROWTN}"
    gs.cell(rr, 5, f"=SUMIF({yr},1,'{sname}'!${LET['U']}${ROWT1}:${LET['U']}${ROWTN})")
    gs.cell(rr, 6, f"=SUMIF({yr},5,'{sname}'!${LET['U']}${ROWT1}:${LET['U']}${ROWTN})")
    gs.cell(rr, 7, f"=SUMIF({yr},1,'{sname}'!${LET['OE']}${ROWT1}:${LET['OE']}${ROWTN})")
    gs.cell(rr, 8, f"=SUMIF({yr},5,'{sname}'!${LET['OE']}${ROWT1}:${LET['OE']}${ROWTN})")
    gs.cell(rr, 9, f"='{sname}'!{LET['Z']}{ROWT1+59}")
    gs.cell(rr, 10, f"='{sname}'!G3")
    gs.cell(rr, 11, f"='{sname}'!G4")
    gs.cell(rr, 12, f"='{sname}'!G2")
    for i in range(len(P.SCHWELLEN)):
        gs.cell(rr, 13 + i, f"=IF(MIN('{sname}'!{LET[f'SW{i}']}{ROWT1}:{LET[f'SW{i}']}{ROWTN})=999,\"nicht im Horizont\",MIN('{sname}'!{LET[f'SW{i}']}{ROWT1}:{LET[f'SW{i}']}{ROWTN}))")
    for cc in range(5, 12):
        gs.cell(rr, cc).number_format = "#,##0"
gs.freeze_panes = "B4"

# ------------------------------------------------------------------ ChatGPT-Nachrechnung
cg = wb.create_sheet("CG_Nachrechnung")
cg["A1"] = "ChatGPT-Basismodell nachgerechnet (Formeln; Parameter in Eingaben Block 10)"
cg["A1"].font = Font(bold=True, size=12)
ch = ["Monat", "Jahr", "Gesamtregistrierungen (Organik+Werbung)", "Neue Zahler (Kaufquote)", "Jahres-Starts",
      "Monatsabos Bestand", "Jahresabos aktiv", "Zahler gesamt", "Umsatz netto (ratierlich, ohne Abzug)"]
for i, h in enumerate(ch):
    c = cg.cell(3, 1 + i, h); c.font = BOLD; c.fill = FILL_HEAD; c.alignment = Alignment(wrap_text=True)
    cg.column_dimensions[get_column_letter(1 + i)].width = 17
cg.row_dimensions[3].height = 45
CG0 = 4  # Zeile Monat 1; Monat 0 in Zeile 4? -> Monat 1 = Zeile 4
for t in range(1, 61):
    rr = 3 + t
    prev = rr - 1
    cg.cell(rr, 1, t)
    cg.cell(rr, 2, f"=ROUNDUP(A{rr}/12,0)")
    cg.cell(rr, 3, f"=({REF['cg_o1']}+{REF['cg_ptot']}/{REF['cpr']})*(1+{REF['cg_g']})^(A{rr}-1)")
    cg.cell(rr, 4, f"=C{rr}*{REF['cg_kauf']}")
    if t > 12:
        cg.cell(rr, 5, f"=D{rr}*{REF['cg_ann']}+{REF['cg_ren']}*E{rr-12}")
        cg.cell(rr, 6, f"=F{prev}*(1-{REF['cg_churn']})+D{rr}*(1-{REF['cg_ann']})")
        cg.cell(rr, 7, f"=G{prev}+E{rr}-E{rr-12}")
    else:
        cg.cell(rr, 5, f"=D{rr}*{REF['cg_ann']}")
        cg.cell(rr, 6, f"=" + (f"F{prev}*(1-{REF['cg_churn']})+D{rr}*(1-{REF['cg_ann']})" if t > 1 else f"D{rr}*(1-{REF['cg_ann']})"))
        cg.cell(rr, 7, f"=" + (f"G{prev}+E{rr}" if t > 1 else f"E{rr}"))
    cg.cell(rr, 8, f"=F{rr}+G{rr}")
    cg.cell(rr, 9, f"=(F{rr}*{REF['cg_pm']}+G{rr}*{REF['cg_py']}/12)/(1+{REF['cg_vat']})*{REF['cg_abzug']}")
    for cc in range(3, 10):
        cg.cell(rr, cc).number_format = "#,##0.00"
# Jahressummen rechts
cg["K3"] = "Jahr"; cg["L3"] = "Zahler Jahresende"; cg["M3"] = "Umsatz netto Jahr"; cg["N3"] = "ChatGPT-Vorlage Zahler"; cg["O3"] = "ChatGPT-Vorlage Umsatz"
for c_ in ["K3", "L3", "M3", "N3", "O3"]:
    cg[c_].font = BOLD; cg[c_].fill = FILL_HEAD
VORLAGE = [(248, 8704), (461, 22037), (757, 37403), (1219, 60524), (1954, 97111)]
for j in range(1, 6):
    rr = 3 + j
    cg.cell(rr, 11, j)
    cg.cell(rr, 12, f"=H{3+12*j}")
    cg.cell(rr, 13, f"=SUMIF($B$4:$B$63,K{rr},$I$4:$I$63)")
    cg.cell(rr, 14, VORLAGE[j - 1][0])
    cg.cell(rr, 15, VORLAGE[j - 1][1])
    for cc in (12, 13):
        cg.cell(rr, cc).number_format = "#,##0.00"
cg["K10"] = "Vorlage Zahler: 248/461/757/1.219/1.954 (Auftrag). Excel-Werte ungerundet."
cg["K11"] = "Vorlage Operatives Ergebnis Jahr 5: 23.352 €; ohne Werbung 44.603 €. Nicht reproduzierbar: Kostenstruktur fehlt."
cg.freeze_panes = "C4"

# ------------------------------------------------------------------ Pruefung (Python gegen Excel)
pr = wb.create_sheet("Pruefung")
pr["A1"] = "Abgleich: Python-Gegenrechnung (pruefung.py) gegen Excel-Formeln"
pr["A1"].font = Font(bold=True, size=12)
ph = ["Kennzahl", "Blatt", "Python", "Excel", "Differenz", "Status"]
for i, h in enumerate(ph):
    c = pr.cell(3, 1 + i, h); c.font = BOLD; c.fill = FILL_HEAD
    pr.column_dimensions[get_column_letter(1 + i)].width = 24
pr.column_dimensions["A"].width = 46
PY = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ergebnis-python.json"), encoding="utf-8"))
pr_rows = []
for key in ["DE|SCHLANK|0", "DE|SCHLANK|500", "DACH|SCHLANK|500", "INT|SCHLANK|500", "INT|WACHSTUM|500", "DE|SCHLANK|2500"]:
    mk, md, mb = key.split("|")
    sname = f"{mk}_{MODELL_KURZ[md]}_{mb}"
    res = PY["szenarien"][key]
    pr_rows.append((f"{sname} Nettoumsatz Jahr 1", sname, res["jahre"][0]["umsatz_netto"], f"='Gitter'!E{4+SHEET_NAMES.index(sname)}"))
    pr_rows.append((f"{sname} Nettoumsatz Jahr 5", sname, res["jahre"][4]["umsatz_netto"], f"='Gitter'!F{4+SHEET_NAMES.index(sname)}"))
    pr_rows.append((f"{sname} OE Jahr 5", sname, res["jahre"][4]["oe"], f"='Gitter'!H{4+SHEET_NAMES.index(sname)}"))
    pr_rows.append((f"{sname} Zahler Monat 60", sname, res["zahler_m60"], f"='Gitter'!I{4+SHEET_NAMES.index(sname)}"))
    pr_rows.append((f"{sname} Liquiditätsbedarf 60 M.", sname, res["liq_60"], f"='Gitter'!J{4+SHEET_NAMES.index(sname)}"))
    pr_rows.append((f"{sname} Break-even Monat", sname, res["break_even_monat"] or "nicht im Horizont", f"='Gitter'!L{4+SHEET_NAMES.index(sname)}"))
    pr_rows.append((f"{sname} Monat ab 1.000 € Umsatz", sname, res["schwellen"]["1000"]["monat"] or "nicht im Horizont", f"='Gitter'!M{4+SHEET_NAMES.index(sname)}"))
cgp = PY["chatgpt_nachgerechnet"]
for j in range(1, 6):
    pr_rows.append((f"ChatGPT Zahler Jahresende {j}", "CG_Nachrechnung", cgp["jahre"][j - 1]["zahler_ende"], f"='CG_Nachrechnung'!L{3+j}"))
    pr_rows.append((f"ChatGPT Umsatz Jahr {j}", "CG_Nachrechnung", cgp["jahre"][j - 1]["umsatz"], f"='CG_Nachrechnung'!M{3+j}"))
for i, (lab, blatt, pyv, xf) in enumerate(pr_rows):
    rr = 4 + i
    pr.cell(rr, 1, lab); pr.cell(rr, 2, blatt)
    pr.cell(rr, 3, pyv)
    pr.cell(rr, 4, xf)
    pr.cell(rr, 5, f"=IF(ISNUMBER(C{rr}),D{rr}-C{rr},\"\")")
    pr.cell(rr, 6, f"=IF(ISNUMBER(C{rr}),IF(ABS(E{rr})<0.005,\"OK\",\"ABWEICHUNG\"),IF(C{rr}=D{rr},\"OK\",\"PRÜFEN\"))")
    for cc in (3, 4, 5):
        pr.cell(rr, cc).number_format = "#,##0.00"
PRUEF_LAST = 4 + len(pr_rows) - 1

# ------------------------------------------------------------------ Vergleich
vg = wb.create_sheet("Vergleich", 1)
vg["A1"] = "Gegenüberstellung der Modelle (keine Mittelwertbildung)"
vg["A1"].font = Font(bold=True, size=12)
vh = ["Modell", "Grundlage", "Markt / Modell", "Marketing €/Monat", "Zahler Jahr 1 (Ende)", "Zahler Jahr 5 (Ende)",
      "Nettoumsatz Jahr 1", "Nettoumsatz Jahr 5", "OE Jahr 5", "Liquiditätsbedarf 60 M.", "Break-even (Monat)", "Status der Angabe"]
for i, h in enumerate(vh):
    c = vg.cell(3, 1 + i, h); c.font = BOLD; c.fill = FILL_HEAD; c.alignment = Alignment(wrap_text=True)
    vg.column_dimensions[get_column_letter(1 + i)].width = 18
vg.column_dimensions["A"].width = 40; vg.column_dimensions["B"].width = 36; vg.column_dimensions["L"].width = 46
vg.row_dimensions[3].height = 45
VROWS = [
    ("ChatGPT-Basismodell (Vorlage)", "Vorlage, ungeprüft", "Privat, Basis", 500, 248, 1954, 8704, 97111, 23352, None, None,
     "Zahler und Umsatz nachgerechnet; OE nicht reproduzierbar (Kosten fehlen)"),
    ("ChatGPT-Basismodell nachgerechnet (Excel)", "CG_Nachrechnung", "Privat, Basis", 500, "='CG_Nachrechnung'!L4", "='CG_Nachrechnung'!L8",
     "='CG_Nachrechnung'!M4", "='CG_Nachrechnung'!M8", None, None, None, "Zahler exakt; Umsatz ohne Abzug rund 2 % über Vorlage (ungeklärt)"),
    ("Ursprüngliche Analyse H (Paket H, Realistisch, 2.500 €)", "H.md, cached Werte", "Privat, Realistisch", 2500, 64, 232,
     None, None, None, 175014, None, "Zahler M60 232; OE M60 -2.653 € (aus H; Monatsmodell in H, nicht reproduziert in v2)"),
    ("KORRIGIERTE BASIS (Deutschland, schlank, 0 € Werbung, Organik laut Schalter Eingaben)", "v2 Formeln", "DE, schlank", 0, f"='DE_S_0'!{LET['Z']}{ROW0+12}",
     f"='DE_S_0'!{LET['Z']}{ROW0+60}", f"=Gitter!E{4+SHEET_NAMES.index('DE_S_0')}", f"=Gitter!F{4+SHEET_NAMES.index('DE_S_0')}",
     f"=Gitter!H{4+SHEET_NAMES.index('DE_S_0')}", f"=Gitter!J{4+SHEET_NAMES.index('DE_S_0')}", f"=Gitter!L{4+SHEET_NAMES.index('DE_S_0')}",
     "Basisfall: organisch, ohne Werbung. Vorläufig: Kaufquote, Organik, Kündigung nicht quellengeprüft"),
    ("Sensitivität: Deutschland, schlank, 500 € Werbung (Regel aktiv)", "v2 Formeln", "DE, schlank", 500, f"='DE_S_500'!{LET['Z']}{ROW0+12}",
     f"='DE_S_500'!{LET['Z']}{ROW0+60}", f"=Gitter!E{4+SHEET_NAMES.index('DE_S_500')}", f"=Gitter!F{4+SHEET_NAMES.index('DE_S_500')}",
     f"=Gitter!H{4+SHEET_NAMES.index('DE_S_500')}", f"=Gitter!J{4+SHEET_NAMES.index('DE_S_500')}", f"=Gitter!L{4+SHEET_NAMES.index('DE_S_500')}",
     "Eigenarbeitszeit (60 h/Monat) nicht in Zahlungen enthalten"),
    ("Internationales Wachstumsszenario (International, Wachstum, 0 € Werbung)", "v2 Formeln", "INT, wachstum", 0, f"='INT_W_0'!{LET['Z']}{ROW0+12}",
     f"='INT_W_0'!{LET['Z']}{ROW0+60}", f"=Gitter!E{4+SHEET_NAMES.index('INT_W_0')}", f"=Gitter!F{4+SHEET_NAMES.index('INT_W_0')}",
     f"=Gitter!H{4+SHEET_NAMES.index('INT_W_0')}", f"=Gitter!J{4+SHEET_NAMES.index('INT_W_0')}", f"=Gitter!L{4+SHEET_NAMES.index('INT_W_0')}",
     "Personal 4.000 €/Monat ab Monat 13 ist Platzhalter ohne Quelle; Organik-Modell des Agenten noch nicht eingebunden"),
]
for i, row in enumerate(VROWS):
    rr = 4 + i
    for j, v in enumerate(row):
        c = vg.cell(rr, 1 + j, v)
        if j in (4, 5, 6, 7, 8, 9):
            c.number_format = "#,##0"
    vg.cell(rr, 1).alignment = Alignment(wrap_text=True)
vg.cell(4 + len(VROWS) + 1, 1, "Hinweis: Zahlen der Vorlagen (ChatGPT, H) sind übernommen und mit Quelle markiert. Modellwerte sind Formeln.")
vg.freeze_panes = "B4"

# ------------------------------------------------------------------ Hinweise
hw = wb.create_sheet("Hinweise", 0)
TEXT = [
    "KYDON Finanzmodell v2 (Stand 21.12.2026, Branch research/kydon-marktanalyse-m1)",
    "",
    "Zweck: Basis 0 € bezahlte Werbung (organisch). Gegenrechnung von Paket H (ursprüngliche Analyse) und ChatGPT-Basismodell; quellengeprüfte Korrektur;",
    "schlankes inhabergeführtes Modell; internationales Wachstumsszenario. Keine Mittelwertbildung.",
    "",
    "Aufbau: Eingaben (alle Annahmen, gelb). Gitter (alle 24 Kombinationen). Monatsblätter DE_S_*, DACH_S_*, INT_S_*, INT_W_*",
    "(je 120 Monate; Monate 1-60 als Monatstabelle, Jahresübersicht über 10 Jahre in Jahr_*). CG_Nachrechnung, Vergleich, Pruefung.",
    "",
    "Begriffe: Registrierung = Konto angelegt. Installation = App installiert (Faktor). Aktiver Nutzer = registriert und genutzt (Quote).",
    "Testabo = Testphase (nur Anzeige). Zahlender Kunde = bezahlt am Monatsende (Monatsabo oder laufendes Jahresabo).",
    "",
    "Regeln: Keine festen Zahlen in Formeln. Ergebnis vor Steuern. Liquidität zählt Zahlungseingänge (Jahresabos bei Kauf).",
    "Eigenarbeitszeit ist getrennt ausgewiesen und fließt nicht in Ergebnis oder Liquidität.",
    "Marketing: Regel senkt bezahlte Werbung auf null, wenn CAC > LTV x Schwelle über N Monate (Regel in Eingaben).",
    "Kostenlose Reichweite: Organik wächst nur N Monate und ist durch eine Obergrenze begrenzt.",
    "Organik-Schalter (Eingaben, Block 1): niedrig / mittel / hoch aus dem Organik-Modell; vergleich300 nur als Vergleich (Annahme ohne Quelle).",
    "Der 0,98-Faktor der ChatGPT-Vorlage ist entfernt (nicht begründet). Restabweichung Umsatz rund 2 %, Zahler stimmen überein.",
    "Segmente: Privat (Funnel mit werblichen Registrierungen); Coach, Personal Trainer, Studio, Verein (B2B, nur organisch).",
    "Ein Athlet zählt genau einmal, im Segment des Zahlers. B2B-Athleten werden nur über die Athletenzahl bei variablen Kosten berücksichtigt.",
    "",
    "Status: Annahmen mit 'E', 'U', 'CG' und 'H' sind noch nicht quellengeprüft. Die Annahmenprüfung (annahmen-pruefung.csv)",
    "Quellen: docs/marktanalyse/m1/quellenverzeichnis.csv, Prüfung: docs/marktanalyse/m1/annahmen-pruefung.csv, Begriffe: glossar.md.",
    "",
    "Prüfung: pruefung.py (Python) rechnet dieselbe Logik nach. Blatt Pruefung zeigt den Abgleich.",
    "Excel-Neuberechnung: LibreOffice (headless). Excel rechnet beim Öffnen neu.",
]
for i, t in enumerate(TEXT):
    hw.cell(1 + i, 1, t)
hw.column_dimensions["A"].width = 140
hw["A1"].font = Font(bold=True, size=13)

# ------------------------------------------------------------------ Sensitivität (Python-Lauf, statisch)
se = wb.create_sheet("Sensitivitaet")
se["A1"] = "Was-wäre-wenn (Werte aus pruefung.py, Stand 21.12.2026; statisch, nicht live)"
se["A1"].font = Font(bold=True, size=12)
se["A2"] = "Für live-Rechnung Eingabe in Blatt Eingaben ändern. Alle Fälle: Deutschland, Schlank. Break-even = erster Monat mit OE >= 0."
sh_h = ["Fall", "Netto Jahr 5 (0 €)", "Netto Jahr 5 (500 €)", "Netto Jahr 5 (2.500 €)",
        "OE Jahr 5 (0 €)", "OE Jahr 5 (500 €)", "OE Jahr 5 (2.500 €)",
        "Liquidität 60 M. (0 €)", "Liquidität 60 M. (500 €)", "Liquidität 60 M. (2.500 €)",
        "Break-even (0 €)", "Break-even (500 €)", "Break-even (2.500 €)"]
for i, h in enumerate(sh_h):
    c = se.cell(4, 1 + i, h); c.font = BOLD; c.fill = FILL_HEAD; c.alignment = Alignment(wrap_text=True)
    se.column_dimensions[get_column_letter(1 + i)].width = 17
se.column_dimensions["A"].width = 44
se.row_dimensions[4].height = 45
# Organik-Szenarien (statisch, je Szenario ohne Marketing, DE, Schlank)
org_r0 = 5 + len(PY["sensitivitaet"]) + 2
se.cell(org_r0, 1, "Organik-Szenarien (Python-Lauf, DE, Schlank, 0 € Werbung; statisch)").font = BOLD
org_h = ["Szenario", "Reg. Monat 1 (Jahr 1 Summe)", "Zahler Monat 12", "Zahler Monat 60", "Netto Jahr 1", "Netto Jahr 5", "OE Jahr 5", "Liquidität 120 M.", "Break-even"]
for i, h in enumerate(org_h):
    c = se.cell(org_r0 + 1, 1 + i, h); c.font = BOLD; c.fill = FILL_HEAD; c.alignment = Alignment(wrap_text=True)
se.row_dimensions[org_r0 + 1].height = 45
for ri, sz in enumerate(P.SZENARIEN_ORG):
    k = PY["organik"][sz]
    rr = org_r0 + 2 + ri
    vals = [sz, k["jahre"][0]["registrierungen"], k["jahre"][0]["zahler_ende"], k["zahler_m60"],
            k["jahre"][0]["umsatz_netto"], k["jahre"][4]["umsatz_netto"], k["jahre"][4]["oe"],
            k["liq_120"], k["break_even_monat"] if k["break_even_monat"] else "nicht im Horizont"]
    for i, v in enumerate(vals):
        c = se.cell(rr, 1 + i, v)
        if isinstance(v, (int, float)):
            c.number_format = "#,##0.00" if i in (2, 3) else "#,##0"

for ri, z in enumerate(PY["sensitivitaet"]):
    rr = 5 + ri
    se.cell(rr, 1, z["fall"])
    vals = []
    for m in (0, 500, 2500):
        vals.append(z[f"ums5_{m}"])
    for m in (0, 500, 2500):
        vals.append(z[f"oe5_{m}"])
    for m in (0, 500, 2500):
        vals.append(z[f"liq60_{m}"])
    for m in (0, 500, 2500):
        vals.append(z[f"be_{m}"] if z[f"be_{m}"] else "nicht im Horizont")
    for i, v in enumerate(vals):
        c = se.cell(rr, 2 + i, v)
        if isinstance(v, (int, float)):
            c.number_format = "#,##0"

# Reihenfolge der Blätter
order = ["Hinweise", "Eingaben", "Gitter", "Vergleich", "Sensitivitaet", "Jahr_basis", "Jahr_werbung500", "Jahr_intl",
         "CG_Nachrechnung", "Pruefung"] + SHEET_NAMES
wb._sheets = [wb[n] for n in order]

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "KYDON-Finanzmodell-v2.xlsx")
wb.save(out)
print("geschrieben:", out, "Blätter:", len(wb.sheetnames))
