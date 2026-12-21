"""Baut organisch-modell.xlsx mit Formeln. Aufruf: python3 organisch-xlsx.py (nach organisch-rechnung.py)."""
import os, csv
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
HIER = os.path.dirname(os.path.abspath(__file__))
import importlib.util
spec = importlib.util.spec_from_file_location("rech", os.path.join(HIER, "organisch-rechnung.py"))
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)

wb = Workbook()
ws = wb.active; ws.title = "Annahmen"
BOLD = Font(bold=True); FILL = PatternFill("solid", fgColor="FFF2CC")
ws["A1"] = "KYDON organisches Wachstumsmodell: Annahmen (gelbe Zellen sind veränderbar)"; ws["A1"].font = Font(bold=True, size=13)
ws["A2"] = "Bezahlte Werbung: 0 EUR. Alle Werte in Euro netto, sofern nicht anders angegeben. Stufe A-E siehe organisch-quellen.md."
hdr = ["Schlüssel", "Annahme", "niedrig", "mittel", "hoch", "Einheit", "Stufe", "Quelle / Begründung"]
for i, h in enumerate(hdr, 1):
    ws.cell(4, i, h).font = BOLD

# (key, label, niedrig, mittel, hoch, einheit, stufe, quelle)
A = [
 ("ITEMS", "Veröffentlichungen je Monat (30 Reels + 13 Carousels)", None, None, None, "Stk.", "A", "Betreibervorgabe: täglich 1 Reel, 3 Carousels/Woche"),
 ("V", "Views je Veröffentlichung, Median-Annahme (alle Plattformen zusammen)", 300, 1200, 4000, "Views", "E", "Anker: TikTok-Mittelwert 2.533 (B, arXiv 2504.13279), Modus ~100; Socialinsider Kleinkonto Reel ~300 (D). Kein Median belegt (U)"),
 ("g", "Wachstum Views je Monat, Monate 1-12, danach konstant", 0.0, 0.01, 0.02, "% je Monat", "E", "Annahme; kein belegter Wert für neue Fitnesskanäle (U)"),
 ("UNIQUE", "Anteil einmaliger Nutzer an Views (Mehrfachkontakte)", None, None, None, "%", "E", "Annahme; keine belastbare Quelle (U). Sensitivität 100 % im Blatt Sensitivitaet"),
 ("p", "Profilbesuche je View", 0.010, 0.020, 0.025, "%", "E", "Annahme; keine belastbare Quelle (U)"),
 ("c", "Linkklicks je Profilbesuch", 0.015, 0.025, 0.030, "%", "D", "Vendor-Spanne 1-4 % (Hopp 1-3 %, Linkie 2-4 %), nur Suchausschnitt gelesen"),
 ("inst", "Installationen je Websitebesucher (Linkklick = Besucher)", 0.25, 0.25, 0.25, "%", "E", "Annahme; keine Quelle (U)"),
 ("reg", "Registrierungen je Installation (Konto Pflicht)", 0.70, 0.70, 0.70, "%", "E", "Annahme; Konto Pflicht laut CLAUDE.md, Quote unbelegt (U)"),
 ("trial", "Testabos je Registrierung", 0.15, 0.15, 0.15, "%", "E", "Annahme; keine Quelle (U)"),
 ("CONV", "Trial zu zahlend (Health & Fitness, Median)", None, None, None, "%", "B", "RevenueCat State of Subscription Apps 2025, Median 39,9 % (Top 10 %: 68,3 %)"),
 ("ANN", "Anteil Jahresabos an Neuzahlern", None, None, None, "%", "E", "Vergleichsrunde 40 %; nicht belegt"),
 ("CHURNM", "Monatliche Kündigung Monatsabos", None, None, None, "% je Monat", "E", "Konflikt ungelöst: 5 % (H), 15 % (Vergleichsrunde); Annahme 10 %"),
 ("REN", "1-Jahres-Retention Jahresabos (gesamt)", None, None, None, "%", "B", "RevenueCat 2025 Fließtext 44,1 %; Kernaussage 36,0 % widerspricht (Sensitivität)"),
 ("ANNCH", "Äquivalente monatliche Kündigung Jahresabos", None, None, None, "% je Monat", "berechnet", "Berechnet: 1 - REN hoch 1/12"),
 ("PM", "Preis Monatsabo, brutto inkl. USt", None, None, None, "EUR", "E", "Vergleichsrunde 7,99 EUR; Repo H.md Hypothese E (Pro-Preise abweichend)"),
 ("PY", "Preis Jahresabo, brutto inkl. USt", None, None, None, "EUR", "E", "Vergleichsrunde 59,99 EUR; Repo H.md nennt Jahresabo Pro 99 EUR (Hypothese E)"),
 ("MWST", "Umsatzsteuerfaktor (DE 19 %)", None, None, None, "Faktor", "A", "Regelsteuersatz DE; Umrechnung wie H.md"),
 ("STORE", "Store-Gebühr auf Nettoumsatz", None, None, None, "%", "A", "Repo-Quelle S01: Apple Small Business Program 15 %; Apple Jahr 1 bis 30 % (Sensitivität offen)"),
 ("REGVERL", "Verlust an Registrierten je Monat (Inaktivität)", None, None, None, "% je Monat", "E", "Annahme"),
 ("AKTIV", "Aktive Nutzer je Registrierten im Bestand", None, None, None, "%", "E", "Annahme; keine Quelle (U)"),
 ("zus", "Zusätzliche zahlungswirksame Kosten (KI-API, Automation, Video)", 40, 70, 120, "EUR je Monat", "E", "Annahme; Preise nicht belegt (U). Bestehende Abos separat, nicht eingerechnet"),
 ("STUNDEN", "Eigenarbeit (nicht zahlungswirksam)", None, None, None, "h je Monat", "E", "Annahme; getrennt von Zahlungen"),
 ("MKT", "Bezahlte Werbung", None, None, None, "EUR je Monat", "A", "Basismodell 0 EUR (Vorgabe)"),
]
row = 5; addr = {}
GLOB = dict(ITEMS=30+13, UNIQUE=R.UNIQUE, CONV=R.TRIAL_CONV, ANN=R.ANN_ANTEIL, CHURNM=R.CHURN_M, REN=R.REN12,
            PM=R.PREIS_M, PY=R.PREIS_J, MWST=R.MWST, STORE=R.STORE, REGVERL=R.REG_STAND_VERLUST,
            AKTIV=R.AKTIV, STUNDEN=R.STUNDEN, MKT=0)
for key, label, lo, mi, ho, unit, stufe, quelle in A:
    ws.cell(row, 1, key); ws.cell(row, 2, label)
    if key == "ANNCH":
        ws.cell(row, 4, f"=1-D{addr['REN'][0]}^(1/12)")
        addr[key] = (row, "abs")
    elif lo is None and key not in ("zus",):
        ws.cell(row, 4, GLOB[key]).fill = FILL
        addr[key] = (row, "glob")
    else:
        for col, v in zip((3, 4, 5), (lo, mi, ho)):
            ws.cell(row, col, v).fill = FILL
        addr[key] = (row, "sz")
    ws.cell(row, 6, unit); ws.cell(row, 7, stufe); ws.cell(row, 8, quelle)
    row += 1
# Globale Werte: Spalte D (einheitlich), Szenarienwerte C/D/E
def ref(key, sc):
    r, kind = addr[key]
    if kind == "sz":
        return f"Annahmen!${'CDE'[sc]}${r}"
    return f"Annahmen!$D${r}"
ws.column_dimensions["A"].width = 12; ws.column_dimensions["B"].width = 62
for c in "CDE": ws.column_dimensions[c].width = 12
ws.column_dimensions["H"].width = 90
# Zeile für ANNCH-Formel: Hinweis, Spalte D enthält Formel
for r in range(5, row):
    ws.cell(r, 3).number_format = "General"

# Monatsblätter
HEAD = ["Monat", "Veröffentlichungen", "Views", "Profilbesuche", "Linkklicks", "Websitebesucher",
        "Installationen", "Registrierungen", "Testabos", "Neuzahler gesamt", "Neu Monatsabo", "Neu Jahresabo",
        "Kündigungen Monatsabo", "Kündigungen Jahresabo", "Zahler Monatsabo (Bestand)", "Zahler Jahresabo (Bestand)",
        "Zahler gesamt", "Registrierte (Bestand)", "Aktive Nutzer", "Nettoumsatz EUR", "Store-Gebühren EUR",
        "Zusatzkosten EUR", "Operatives Ergebnis EUR", "Kumuliert EUR", "Liquiditätsbedarf EUR (Tiefpunkt)", "Eigenarbeit h"]
SZN = {0: "niedrig", 1: "mittel", 2: "hoch"}
FIRST = 6
for sc, name in SZN.items():
    m = wb.create_sheet(f"Monate_{name}")
    m["A1"] = f"Monatsmodell, Szenario {name} (alle Werte per Formel aus Blatt Annahmen)"; m["A1"].font = Font(bold=True)
    m["A2"] = "Monate 1-60 entsprechen der angeforderten Tabelle; Monate 61-120 dienen der Zehn-Jahres-Übersicht."
    for i, h in enumerate(HEAD, 1):
        c = m.cell(5, i, h); c.font = BOLD; c.alignment = Alignment(wrap_text=True)
    for t in range(1, R.MONATE + 1):
        r = FIRST + t - 1; p = r - 1
        m.cell(r, 1, t)
        m.cell(r, 2, f"={ref('ITEMS', sc)}")
        m.cell(r, 3, f"=B{r}*{ref('V', sc)}*(1+{ref('g', sc)})^MIN(A{r}-1,11)*{ref('UNIQUE', sc)}")
        m.cell(r, 4, f"=C{r}*{ref('p', sc)}")
        m.cell(r, 5, f"=D{r}*{ref('c', sc)}")
        m.cell(r, 6, f"=E{r}")
        m.cell(r, 7, f"=F{r}*{ref('inst', sc)}")
        m.cell(r, 8, f"=G{r}*{ref('reg', sc)}")
        m.cell(r, 9, f"=H{r}*{ref('trial', sc)}")
        m.cell(r, 10, f"=I{r}*{ref('CONV', sc)}")
        m.cell(r, 11, f"=J{r}*(1-{ref('ANN', sc)})")
        m.cell(r, 12, f"=J{r}*{ref('ANN', sc)}")
        if t == 1:
            m.cell(r, 13, 0); m.cell(r, 14, 0)
            m.cell(r, 15, f"=K{r}"); m.cell(r, 16, f"=L{r}")
            m.cell(r, 18, f"=H{r}")
            m.cell(r, 24, f"=W{r}")
        else:
            m.cell(r, 13, f"=O{p}*{ref('CHURNM', sc)}")
            m.cell(r, 14, f"=P{p}*{ref('ANNCH', sc)}")
            m.cell(r, 15, f"=O{p}-M{r}+K{r}")
            m.cell(r, 16, f"=P{p}-N{r}+L{r}")
            m.cell(r, 18, f"=R{p}*(1-{ref('REGVERL', sc)})+H{r}")
            m.cell(r, 24, f"=X{p}+W{r}")
        m.cell(r, 17, f"=O{r}+P{r}")
        m.cell(r, 19, f"=R{r}*{ref('AKTIV', sc)}")
        m.cell(r, 20, f"=(O{r}*{ref('PM', sc)}+P{r}*{ref('PY', sc)}/12)/{ref('MWST', sc)}")
        m.cell(r, 21, f"=T{r}*{ref('STORE', sc)}")
        m.cell(r, 22, f"={ref('zus', sc)}+{ref('MKT', sc)}")
        m.cell(r, 23, f"=T{r}-U{r}-V{r}")
        m.cell(r, 25, f"=MIN(0,MIN($X${FIRST}:X{r}))")
        m.cell(r, 26, f"={ref('STUNDEN', sc)}")
    m.freeze_panes = "B6"
    for i in range(1, len(HEAD) + 1):
        m.column_dimensions[get_column_letter(i)].width = 16
    m.column_dimensions["A"].width = 8

# Jahre (aus Monatsblättern per SUM)
J = wb.create_sheet("Jahre")
J["A1"] = "Jahresübersicht, zehn Jahre, je Szenario (Formeln aus den Monatsblättern)"; J["A1"].font = Font(bold=True)
JH = ["Szenario", "Jahr", "Veröffentlichungen", "Views", "Profilbesuche", "Linkklicks", "Registrierungen", "Testabos",
      "Neuzahler", "Kündigungen", "Zahler Jahresende", "Aktive Nutzer Jahresende", "Nettoumsatz EUR",
      "Store-Gebühren EUR", "Zusatzkosten EUR", "Operatives Ergebnis EUR", "Kumuliert Jahresende EUR",
      "Liquiditätsbedarf EUR", "Eigenarbeit h"]
for i, h in enumerate(JH, 1):
    J.cell(3, i, h).font = BOLD; J.cell(3, i).alignment = Alignment(wrap_text=True)
r = 4
for sc, name in SZN.items():
    sh = f"Monate_{name}"
    for y in range(1, 11):
        r1 = FIRST + (y - 1) * 12; r2 = r1 + 11
        rng = lambda col: f"{sh}!{col}{r1}:{col}{r2}"
        vals = [name, y, f"=SUM({rng('B')})", f"=SUM({rng('C')})", f"=SUM({rng('D')})", f"=SUM({rng('E')})",
                f"=SUM({rng('H')})", f"=SUM({rng('I')})", f"=SUM({rng('J')})",
                f"=SUM({rng('M')})+SUM({rng('N')})", f"={sh}!Q{r2}", f"={sh}!S{r2}", f"=SUM({rng('T')})",
                f"=SUM({rng('U')})", f"=SUM({rng('V')})", f"=SUM({rng('W')})", f"={sh}!X{r2}",
                f"={sh}!Y{r2}", f"=SUM({rng('Z')})"]
        for i, v in enumerate(vals, 1):
            J.cell(r, i, v)
        r += 1
for i in range(1, len(JH) + 1):
    J.column_dimensions[get_column_letter(i)].width = 18

# Kennzahlen: erster Monat je Umsatzschwelle und Break-even (Formeln)
K = wb.create_sheet("Kennzahlen")
K["A1"] = "Erster Monat je Umsatzschwelle (Nettoumsatz je Monat) und erster Monat mit operativem Gewinn >= 0"; K["A1"].font = Font(bold=True)
K.cell(3, 1, "Schwelle EUR Netto/Monat").font = BOLD
for j, name in enumerate(SZN.values()):
    K.cell(3, 2 + j, name).font = BOLD
schw = [1000, 2500, 5000, 10000, 25000, 50000, 100000]
for i, sv in enumerate(schw):
    K.cell(4 + i, 1, sv)
    for j, name in enumerate(SZN.values()):
        sh = f"Monate_{name}"
        K.cell(4 + i, 2 + j, f'=IFERROR(INDEX({sh}!$A${FIRST}:$A${FIRST+R.MONATE-1},MATCH(TRUE,INDEX({sh}!$T${FIRST}:$T${FIRST+R.MONATE-1}>=$A{4+i},0),0)),"nicht im Horizont")')
rb = 4 + len(schw) + 1
K.cell(rb, 1, "Break-even (operatives Ergebnis >= 0)").font = BOLD
for j, name in enumerate(SZN.values()):
    sh = f"Monate_{name}"
    K.cell(rb, 2 + j, f'=IFERROR(INDEX({sh}!$A${FIRST}:$A${FIRST+R.MONATE-1},MATCH(TRUE,INDEX({sh}!$W${FIRST}:$W${FIRST+R.MONATE-1}>=0,0),0)),"nicht im Horizont")')
K.column_dimensions["A"].width = 36
for c in "BCD": K.column_dimensions[c].width = 22

# Sensitivität (Werte aus organisch-rechnung.py)
S = wb.create_sheet("Sensitivitaet")
S["A1"] = "Sensitivität (Werte aus organisch-rechnung.py, nicht per Formel; Quelle: organisch-sensitivitaet.csv)"; S["A1"].font = BOLD
with open(os.path.join(HIER, "organisch-sensitivitaet.csv"), encoding="utf-8") as f:
    for i, line in enumerate(csv.reader(f, delimiter=";"), 3):
        for j, v in enumerate(line, 1):
            try:
                v = float(v)
            except ValueError:
                pass
            S.cell(i, j, v)
S.column_dimensions["A"].width = 62
for i in range(2, 20): S.column_dimensions[get_column_letter(i)].width = 20

wb.save(os.path.join(HIER, "organisch-modell.xlsx"))
print("xlsx geschrieben")
