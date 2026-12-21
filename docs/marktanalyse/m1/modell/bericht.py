#!/usr/bin/env python3
"""Berichtsbasis (bericht-daten.md) und PDF für das KYDON-Finanzmodell v2.

Alle Zahlen kommen aus pruefung.py (Python-Gegenrechnung, im Excel geprüft).
Aufruf: python3 bericht.py   -> schreibt bericht-daten.md und KYDON-Finanzmodell-Bericht.pdf
Hinweis PDF: Standardschrift ohne Pfeile, Minuszeichen als Bindestrich.
"""
import copy
import os

import pruefung as P
from pruefung import PARAM, PARAM_SEG, chatgpt_basis, kennzahlen, simulate, unit_economics

HIER = os.path.dirname(os.path.abspath(__file__))

# Organik-Modell, Referenzwerte aus organisch-jahre.csv (Szenario mittel, Jahr 1 / Jahr 5)
ORG_MODELL_MITTEL = {"zahler_j1": 1.3, "zahler_j5": 2.2, "netto_j1": 55, "netto_j5": 141, "oe_j5": -720, "liq10": -7304}


def run(mk, md, mb, pov=None, sov=None):
    """Lauf mit vorübergehend geänderten Parametern (Zustand wird danach wiederhergestellt)."""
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
        return "-"
    s = f"{x:,.{n}f}"
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


def monat(x):
    return "nicht im Horizont" if x is None else str(x)


def oe_mindest():
    """Kleinste Konversion aktiv->zahlend, bei der OE in Monat 60 nicht negativ ist (DE, schlank, 0 EUR).
    None, wenn auch bei 100 % Konversion kein nicht negatives Ergebnis entsteht."""
    b = list(PARAM_SEG["konv"])
    try:
        PARAM_SEG["konv"][0] = 1.0
        if simulate("DE", "SCHLANK", 0)["OE"][60] < 0:
            return None
        lo, hi = 0.0, 1.0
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
    """ChatGPT: implizite Zusatzkosten je Zahlermonat aus Vorlage-Differenz (OP mit/ohne Werbung)."""
    def lauf(ads):
        pm, py, churn, ren, kauf, ann, vat = 7.99, 59.99, 0.15, 0.35, 0.05, 0.40, 0.19
        M = [0.0] * 61; J = [0.0] * 61; S = [0.0] * 61; rev = []; pms = []
        for t in range(1, 61):
            regs = (300 + 500 / 3) * 1.04 ** (t - 1) if ads else 300 * 1.04 ** (t - 1)
            newp = regs * kauf
            S[t] = newp * ann + (ren * S[t - 12] if t > 12 else 0)
            M[t] = M[t - 1] * (1 - churn) + newp * (1 - ann)
            J[t] = J[t - 1] + S[t] - (S[t - 12] if t > 12 else 0)
            rev.append((M[t] * pm + J[t] * py / 12) / (1 + vat))
            pms.append(M[t] + J[t])
        return sum(rev[48:60]), sum(pms[48:60])
    ra, pa = lauf(True)
    rn, pn = lauf(False)
    dC = (ra - rn) - 6000 + 21251
    return {"rev_mit": ra, "rev_ohne": rn, "pm_mit": pa, "pm_ohne": pn, "dC": dC,
            "je_pm": dC / (pa - pn), "netto_je_pm": ra / pa}


def main():
    cg = chatgpt_basis()
    ue = unit_economics(PARAM, "DE")
    org = {sz: kennzahlen(simulate("DE", "SCHLANK", 0, overrides=P.PARAM_ORG[sz])) for sz in P.SZENARIEN_ORG}
    k_korr = run("DE", "SCHLANK", 0)              # Basis = Organik-Szenario laut PARAM (mittel)
    k_schl = run("DE", "SCHLANK", 500)
    k_int = run("INT", "WACHSTUM", 0)
    k_kauf = run("DE", "SCHLANK", 0, {"aktiv": 1.0}, {"konv": [0.05, 0.05, 0.05, 0.02, 0.01]})
    konv_min = oe_mindest()
    impl = cg_implizit()
    sens = P.sensitivitaet()
    basis_sz = P.SZENARIO_ORG

    # Umsatz der Vorlage gegen eigene Nachrechnung (ohne Abzug)
    vorlage_umsatz = [8704, 22037, 37403, 60524, 97111]
    vorlage_zahler = [248, 461, 757, 1219, 1954]
    nach_umsatz = [cg["jahre"][j]["umsatz"] for j in range(5)]
    abw = [nach_umsatz[j] / vorlage_umsatz[j] - 1 for j in range(5)]

    zeilen_schw = [("Basis: DE, schlank, 0 EUR Werbung, Organik " + basis_sz, k_korr),
                   ("Organik hoch, DE, schlank, 0 EUR", org["hoch"]),
                   ("Vergleich 300 (Annahme ohne Quelle), DE, schlank, 0 EUR", org["vergleich300"]),
                   ("Sensitivität: DE, schlank, 500 EUR Werbung (Regel aktiv)", k_schl),
                   ("Internationales Wachstum: INT, Wachstumsmodell, 0 EUR", k_int)]

    # ---------------- Markdown
    L = []
    A = L.append
    A("# Berichtsbasis KYDON-Finanzmodell v2 (Paket H, Marktanalyse M1)")
    A("")
    A("Stand: 21.12.2026. Alle Zahlen aus `pruefung.py` (Python), im Excel `KYDON-Finanzmodell-v2.xlsx` über LibreOffice-Neuberechnung abgeglichen (Blatt Pruefung: 52 Prüfwerte, 0 Abweichungen). Organik-Schalter im Blatt Eingaben, Basis = Szenario mittel.")
    A("")
    A("## 1 Empfehlung")
    A("")
    A(f"- **Keine bezahlte Werbung.** Der Basisfall rechnet mit 0 EUR. Der Kundenwert nach Gebühren und variablen Kosten liegt bei rund {eur(ue['ltv'])} EUR, die Kosten je zahlendem Kunden über bezahlte Werbung bei rund {eur(ue['cac'])} EUR (3 EUR je Registrierung / 1,05 % Konversion). Bezahlte Werbung ist damit im Modell unwirtschaftlich.")
    A(f"- **Das schlanke Modell ist im Basisfall nicht wirtschaftlich.** Mit dem Organik-Szenario mittel ergibt sich ein operatives Ergebnis von {eur(k_korr['jahre'][0]['oe'])} EUR in Jahr 1 und {eur(k_korr['jahre'][4]['oe'])} EUR in Jahr 5. Der Nettoumsatz liegt in Jahr 5 bei {eur(k_korr['jahre'][4]['umsatz_netto'])} EUR. Kein Break-even innerhalb von 120 Monaten; keine Umsatzschwelle von 1.000 EUR je Monat.")
    A(f"- **Der Hauptgrund ist die Reichweite.** Im Organik-Szenario mittel entstehen nur rund {eur(org['mittel']['jahre'][0]['registrierungen'])} Registrierungen in Jahr 1, also rund 3 je Monat. Die Festkosten von 570 EUR je Monat (inklusive KI/API und Video) brauchen dagegen ein Vielfaches an zahlenden Kunden. Bei der Konversion des Modells (aktiv 35 %, 3 % aktiv zu zahlend, ca. 1,05 % je Registrierung) bleiben nur {eur(k_korr['zahler_m60'],2)} zahlende Kunden in Monat 60.")
    A(f"- **Konflikt mit dem Organik-Modell offen:** Das Organik-Modell rechnet mit ca. 6 % je Registrierung (Testabo 15 % mal Trial-zu-Bezahl 39,9 %) und 10 % monatlicher Kündigung. Mit dieser Konversion (Sensitivität in Abschnitt 6) ändert sich das Ergebnis bei 0 EUR Werbung kaum: OE Jahr 5 {eur(sens_wert(sens, 'Konversion nach Organik', 'oe5_0'))} EUR statt {eur(k_korr['jahre'][4]['oe'])} EUR. Die Reichweite begrenzt die Zahlungen, nicht die Konversion allein. Beide Konversionsketten müssen trotzdem vor jeder Festlegung geklärt werden.")
    if konv_min is None:
        A("- **Entscheidende Messgröße: Reichweite.** Auch bei 100 % Konversion aktiv zu zahlend wird im Organik-Szenario mittel bei 570 EUR Fixkosten kein nicht negatives Ergebnis ab Monat 60 erreicht. Die Reichweite muss um ein Vielfaches steigen, bevor Konversion die Entscheidung bestimmt.")
    else:
        A(f"- **Entscheidende Messgröße: Reichweite und Konversion.** Für ein nicht negatives Ergebnis ab Monat 60 mit 570 EUR Fixkosten braucht das Modell bei Organik mittel rund **{eur(konv_min*100,2)} % Zahler je aktivem Nutzer**. Der Basiswert liegt bei 3 % (Paket H, ungeprüft).")
    A("- **Vor Festkosten messen:** drei Monate Kohorten-Daten (Registrierung, aktiv, zahlend, Kündigung je Monat, Verlängerung nach 12 Monaten). Erst dann Festkosten oder Personal freigeben.")
    A("- **Zusätzliche KI-, API-, Automatisierungs- und Videokosten** (Platzhalter 50 EUR + 30 EUR je Monat) sind getrennt ausgewiesen. Bestehende KI-Abos sind kein Zuschlag. Eigenarbeit (60 h je Monat) fließt nicht in die Zahlungen ein.")
    A("- **Internationale Expansion nicht planen.** DACH und International haben keine belegten Marktdaten. Die Ergebnisse dort beruhen auf Platzhaltern (Zusatzkosten, Wachstums-Personal 4.000 EUR je Monat).")
    A("")
    A("## 2 Kernzahlen je Modell")
    A("")
    A("| Modell | Zahler Jahr 1 (Ende) | Zahler Jahr 5 (Ende) | Netto-Umsatz Jahr 1 | Netto-Umsatz Jahr 5 | OE Jahr 5 | Liquiditätsbedarf 60 M. | Break-even |")
    A("|---|---|---|---|---|---|---|---|")
    A("| Ursprüngliches ChatGPT-Modell (Vorlage, Werte übernommen) | 248 | 1.954 | 8.704 | 97.111 | 23.352 (nicht reproduzierbar) | - | - |")
    A(f"| ChatGPT-Modell nachgerechnet (ohne 0,98-Abzug) | {eur(cg['jahre'][0]['zahler_ende'])} | {eur(cg['jahre'][4]['zahler_ende'])} | {eur(cg['jahre'][0]['umsatz'])} | {eur(cg['jahre'][4]['umsatz'])} | nicht bestimmbar (Kosten fehlen) | - | - |")
    A("| Ursprüngliche Analyse H (Realistisch, 2.500 EUR, cached Werte) | 64 (Monat 12) | 232 (Monat 60) | nicht angegeben | nicht angegeben | -2.653 EUR (Monat 60) | 175.014 EUR | nicht erreicht |")
    A(f"| **Korrigierte Basis: DE, schlank, 0 EUR, Organik {basis_sz}** | {eur(k_korr['jahre'][0]['zahler_ende'],2)} | {eur(k_korr['jahre'][4]['zahler_ende'],2)} | {eur(k_korr['jahre'][0]['umsatz_netto'])} | {eur(k_korr['jahre'][4]['umsatz_netto'])} | {eur(k_korr['jahre'][4]['oe'])} | {eur(k_korr['liq_60'])} | {monat(k_korr['break_even_monat'])} |")
    A(f"| Sensitivität: DE, schlank, 500 EUR Werbung | {eur(k_schl['jahre'][0]['zahler_ende'],2)} | {eur(k_schl['jahre'][4]['zahler_ende'],2)} | {eur(k_schl['jahre'][0]['umsatz_netto'])} | {eur(k_schl['jahre'][4]['umsatz_netto'])} | {eur(k_schl['jahre'][4]['oe'])} | {eur(k_schl['liq_60'])} | {monat(k_schl['break_even_monat'])} |")
    A(f"| Internationales Wachstum: INT, Wachstumsmodell, 0 EUR | {eur(k_int['jahre'][0]['zahler_ende'],2)} | {eur(k_int['jahre'][4]['zahler_ende'],2)} | {eur(k_int['jahre'][0]['umsatz_netto'])} | {eur(k_int['jahre'][4]['umsatz_netto'])} | {eur(k_int['jahre'][4]['oe'])} | {eur(k_int['liq_60'])} | {monat(k_int['break_even_monat'])} |")
    A(f"| Sensitivität: Kaufquote 5 % je Registrierung (ChatGPT-Annahme), DE, schlank, 0 EUR | {eur(k_kauf['jahre'][0]['zahler_ende'],2)} | {eur(k_kauf['jahre'][4]['zahler_ende'],2)} | {eur(k_kauf['jahre'][0]['umsatz_netto'])} | {eur(k_kauf['jahre'][4]['umsatz_netto'])} | {eur(k_kauf['jahre'][4]['oe'])} | {eur(k_kauf['liq_60'])} | {monat(k_kauf['break_even_monat'])} |")
    A("")
    A("Alle Modellwerte vor Steuern. Liquidität zählt Zahlungseingänge (Jahresabos bei Kauf) und den Einmalaufwand von 1.613 EUR.")
    A("")
    A("## 3 Organik-Szenarien (Schalter in Eingaben, DE, schlank, 0 EUR Werbung)")
    A("")
    A("| Szenario | Registrierungen Monat 1 | Registrierungen Jahr 1 | Zahler Monat 12 | Zahler Monat 60 | Netto Jahr 1 | Netto Jahr 5 | OE Jahr 5 | Liquidität 120 M. |")
    A("|---|---|---|---|---|---|---|---|---|")
    for sz in P.SZENARIEN_ORG:
        k = org[sz]
        A(f"| {sz} | {eur(P.PARAM_ORG[sz]['o1'],2)} | {eur(k['jahre'][0]['registrierungen'])} | {eur(k['jahre'][0]['zahler_ende'],2)} | {eur(k['zahler_m60'],2)} | {eur(k['jahre'][0]['umsatz_netto'])} | {eur(k['jahre'][4]['umsatz_netto'])} | {eur(k['jahre'][4]['oe'])} | {eur(k['liq_120'])} |")
    A(f"| Referenz Organik-Modell, mittel (nur Anzeige, eigene Konversionskette) | - | 34 | 1,3 | 2,2 | 55 | 141 | -720 | 7.304 (Tiefpunkt) |")
    A("")
    A("Szenario **vergleich300** ist eine Annahme ohne Quelle (ChatGPT-Vorlage: 300 Registrierungen im ersten Monat). Es ist nur Vergleich, nicht Basis. Die Organik-Werte stammen aus dem Organik-Modell (Branch research/kydon-marktanalyse-m1, Ordner docs/marktanalyse/m1/modell/organisch/). Die Festkosten im Organik-Modell (70 EUR je Monat Zusatzkosten, keine Fixkosten) sind nicht übernommen; im Finanzmodell gelten 490 EUR Fixkosten plus 80 EUR KI/Video.")
    A("")
    A("## 4 Monat der Umsatzschwellen (erster Monat mit Monatsnettoumsatz >= Schwelle)")
    A("")
    A("| Fall | " + " | ".join(f"{eur(s)} EUR" for s in P.SCHWELLEN) + " |")
    A("|---|" + "---|" * len(P.SCHWELLEN))
    for name, k in zeilen_schw:
        A(f"| {name} | " + " | ".join(monat(k["schwellen"][str(s)]["monat"]) for s in P.SCHWELLEN) + " |")
    A("")
    A("Operativer Gewinn in der jeweiligen Schwellenmonat: siehe Blatt Gitter. Ohne Werbung erreicht kein Szenario die 1.000-EUR-Schwelle im Basisfall.")
    A("")
    A("## 5 ChatGPT-Gegenrechnung")
    A("")
    A("| Prüfpunkt | Ergebnis |")
    A("|---|---|")
    A(f"| Zahler Jahr 1 bis 5 | {eur(cg['jahre'][0]['zahler_ende'],1)} / {eur(cg['jahre'][1]['zahler_ende'],1)} / {eur(cg['jahre'][2]['zahler_ende'],1)} / {eur(cg['jahre'][3]['zahler_ende'],1)} / {eur(cg['jahre'][4]['zahler_ende'],1)}. Stimmt mit 248 / 461 / 757 / 1.219 / 1.954 überein. |")
    A(f"| Nettoumsatz Jahr 1 bis 5 | Ohne Abzug: {eur(nach_umsatz[0])} / {eur(nach_umsatz[1])} / {eur(nach_umsatz[2])} / {eur(nach_umsatz[3])} / {eur(nach_umsatz[4])}. Vorlage: 8.704 / 22.037 / 37.403 / 60.524 / 97.111. Abweichung +{eur(abw[0]*100,1)} % (Jahr 1) bis +{eur(abw[4]*100,1)} % (Jahr 5). Der bisherige Faktor 0,98 ist entfernt: Die Vorlage nennt keine Herkunft. Die Restabweichung ist ungeklärt. |")
    A("| Gesamtregistrierungen | Die Zahler stimmen nur, wenn die Gesamtregistrierungen (300 + 500 EUR / 3 EUR) mit 4 % je Monat wachsen. Das bezahlte Budget bleibt aber konstant. Die implizite Kosten je werblicher Registrierung fallen damit bis Monat 60 auf rund " + eur(3.0 / 1.04 ** 59, 2) + " EUR. Das ist unplausibel. |")
    A(f"| Operatives Ergebnis Jahr 5 (23.352 EUR) | Nicht reproduzierbar, weil die Kostenstruktur fehlt. Aus der Differenz zu 44.603 EUR ohne Werbung folgt ein impliziter Zusatzaufwand von {eur(impl['je_pm'],2)} EUR je Zahlermonat bei einem Nettoumsatz von {eur(impl['netto_je_pm'],2)} EUR je Zahlermonat. Die Vorlage ist in dieser Form nicht konsistent. |")
    A("| Kundenwert 46,46 EUR | Nicht herleitbar. Ohne Gebühren und variable Kosten ergibt die Preis-, Kündigungs- und Verlängerungslogik der Vorlage rund 58 EUR netto. Mit Gebühren und variablen Kosten liegt der Wert näher, aber nicht exakt bei 46,46 EUR. |")
    A("| CAC 60 EUR | Rechnerisch korrekt (3 EUR / 5 %). Mit der Vorlage selbst ist Werbung unwirtschaftlich, weil 60 EUR über dem Kundenwert von 46,46 EUR liegen. |")
    A("| Kündigung 15 % / Verlängerung 35 % | Ohne Quelle (Annahmenprüfung: 15 % U; 35 % oberes Viertel der Quelle). Korrigiert: 5,3 % (K07, D) und 25 % (K05-Median, C). |")
    A("| Organisches Wachstum 4 % je Monat | Ohne Kanalbeleg. Basis: Organik-Szenario (0 / 1 / 2 % je Monat). Sensitivität 1,5 % (H) und 4 % (ChatGPT). |")
    A("")
    A("## 6 Was-wäre-wenn (DE, schlank; Python-Lauf, im Blatt Sensitivitaet)")
    A("")
    A("| Fall | Netto Jahr 5 (0 EUR) | OE Jahr 5 (0 EUR) | OE Jahr 5 (500 EUR) | OE Jahr 5 (2.500 EUR) | Break-even (0 EUR) |")
    A("|---|---|---|---|---|---|")
    for z in sens:
        A(f"| {z['fall']} | {eur(z['ums5_0'])} | {eur(z['oe5_0'])} | {eur(z['oe5_500'])} | {eur(z['oe5_2500'])} | {monat(z['be_0'])} |")
    A("")
    A(f"Regel aus (Marketing konstant bei 2.500 EUR): Liquiditätsbedarf 60 Monate {eur(run('DE','SCHLANK',2500,{'regel_aktiv':0})['liq_60'])} EUR. Mit Regel: {eur(run('DE','SCHLANK',2500)['liq_60'])} EUR.")
    A("")
    A("## 7 Annahmen: was belegt ist und was nicht")
    A("")
    A("Stufen nach `annahmen-pruefung.csv`. Keine Mittelwerte. Gewählter Wert je Modell und Grund.")
    A("")
    A("| Größe | Gewählt (Basis) | ChatGPT | Paket H | Organik-Modell | Stufe | Grund |")
    A("|---|---|---|---|---|---|---|")
    A("| Organische Registrierungen Monat 1 | 2,71 (mittel); 0,20 (niedrig); 13,55 (hoch) | 300 | - | 2,7 / 0,2 / 13,5 | E (Organik-Modell) | Views, Profil-, Link-, Installations- und Registrierungsquote; Views je Beitrag ohne belegten Median |")
    A("| Wachstum organisch je Monat | 1 % (mittel); 0 % (niedrig); 2 % (hoch) | 4 % | 1,5 % | 0 / 1 / 2 % | E | Kein Kanalbeleg; nur 11 Schritte |")
    A("| Kündigung je Monat (Monatsabo) | 5,3 % | 15 % | 5 % | 10 % | D / E | K07 kategorieübergreifend; 15 % ohne Quelle |")
    A("| Erste Verlängerung Jahresabo | 25 % | 35 % | - | 44,1 % nach 12 Monaten | C / B | K05-Median Health & Fitness; Organik-Modell mit anderer Quelle (Datierung widersprüchlich) |")
    A("| Konversion | 1,05 % je Registrierung (3 % aktiv zu zahlend, 35 % aktiv) | 5 % je Registrierung | 1,05 % | ca. 6 % je Registrierung (15 % Testabo x 39,9 % Trial-zu-Bezahl) | U / B | Konflikt offen; siehe Sensitivität |")
    A("| Kosten je werblicher Registrierung | 3 EUR | 3 EUR | - | - | U | Keine Quelle; Werbung im Basisfall 0 EUR |")
    A("| Monatspreise Privat | 4,99 / 9,99 EUR | 7,99 EUR | 4,99 / 9,99 EUR | 7,99 EUR | E / U | Repo: nur Jahrespreise belegt (49 / 99 EUR) |")
    A("| Jahrespreise Privat | 49 / 99 EUR (Mix 60/40) | 59,99 EUR | 49 / 99 EUR | 59,99 EUR | A (intern) | Repo-Stand; Preisdifferenz zwischen Quellen offen |")
    A("| Jahresabo-Anteil | 50 % | 40 % | 50 % | 40 % | U | Quellen widersprechen sich (K04) |")
    A("| Store- und Stripe-Gebühren | 30/15 %, 15 %; Stripe 1,5 % + 0,25 EUR | nicht berücksichtigt | gleich | 15 % | A | S02, S03, S04 |")
    A("| Coach-Preise | Repo-Staffel 149 / 349 / 649 / 999 EUR | 19 EUR netto je Monat | 149-999 EUR | - | A (intern) | Einheit der ChatGPT-Angabe unklar |")
    A("| Variable Kosten je Zahler | 0,10 EUR je Athlet | Kundenwert 46,46 EUR | 0,10 EUR | - | U | Keine Quelle |")
    A("| Fixkosten schlank | 490 EUR je Monat (ohne externe Entwicklung) plus 50 EUR KI/API und 30 EUR Video | - | 790 EUR | 70 EUR Zusatzkosten | H / E | Betreiber und KI-Agenten; keine externe Entwicklung angesetzt |")
    A("")
    A("## 8 Grenzen")
    A("")
    A("- Die Modelle sind Rechnungen auf Eingaben, keine Prognose. Der Basisfall stützt sich auf Werte ohne belegte Konversion, Kohorte oder Marktgröße.")
    A("- Zwei Konversionsketten (Paket H / Finanzmodell und Organik-Modell) widersprechen sich um den Faktor rund 6. Bis dazu keine Klärung erfolgt, ist das Ergebnis nur als Spanne zu lesen.")
    A("- Segmente Coach, Personal Trainer, Studio und Verein: Anteile und Konversion sind Platzhalter (E). Der Athletenbezug (10/30/75/150) stammt aus dem Repo. Ein Athlet zählt nur im Segment seines Zahlers.")
    A("- Steuern (Umsatzsteuer AT/CH, OSS, Steuerrücklage) nicht modelliert; Gebühren für Nicht-EWR nicht belegt.")
    A("- Eigenarbeitszeit (60 h je Monat) nicht bewertet. Personal (4.000 EUR je Monat im Wachstumsmodell) ist ein Platzhalter ohne Quelle.")
    A("- Monatsbasis: Monatsabos bis Kündigung, Jahresabos ratierlich in der Gewinnrechnung, bei Kauf in der Liquidität.")
    A("")
    A("## 9 Dateien")
    A("")
    A("- `KYDON-Finanzmodell-v2.xlsx`: Modell (Formeln, 46 Blätter). Organik-Schalter und alle Eingaben im Blatt `Eingaben`.")
    A("- `pruefung.py`: Gegenrechnung. Schreibt `ergebnis-python.json`.")
    A("- `bauen_xlsx.py`: erzeugt das Excel aus denselben Parametern.")
    A("- `bericht.py`: erzeugt diese Datei und das PDF.")
    md = "\n".join(L) + "\n"
    with open(os.path.join(HIER, "bericht-daten.md"), "w", encoding="utf-8") as f:
        f.write(md)

    # ---------------- PDF (reportlab)
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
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

    def bullets(items):
        return [Paragraph("- " + x, body) for x in items]

    story = [Paragraph("KYDON Finanzmodell v2: Gegenrechnung und Empfehlung", h1),
             Paragraph("Marktanalyse M1, Paket H. Stand 21.12.2026. Vorläufig: Annahmen ohne belegte Konversion, Kohorte und Marktgröße. Basis: Organik-Szenario " + basis_sz + ", 0 EUR Werbung.", body),
             Spacer(1, 6), Paragraph("1 Empfehlung", h2)]
    emp = [l[2:].replace("**", "") for l in L[L.index("## 1 Empfehlung") + 2: L.index("## 2 Kernzahlen je Modell")] if l.startswith("- ")]
    story += bullets(emp)
    story.append(Paragraph("2 Kernzahlen je Modell", h2))
    rows = [["Modell", "Zahler J1", "Zahler J5", "Netto J1", "Netto J5", "OE J5", "Liq. 60 M.", "Break-even"],
            ["ChatGPT (Vorlage)", "248", "1.954", "8.704", "97.111", "23.352 (n. rep.)", "-", "-"],
            ["ChatGPT nachgerechnet", eur(cg['jahre'][0]['zahler_ende']), eur(cg['jahre'][4]['zahler_ende']), eur(cg['jahre'][0]['umsatz']), eur(cg['jahre'][4]['umsatz']), "nicht bestimmbar", "-", "-"],
            ["Paket H (Werte aus H)", "64 (M12)", "232 (M60)", "n. a.", "n. a.", "-2.653 (M60)", "175.014", "nicht erreicht"],
            ["Basis DE schlank 0 EUR, Organik " + basis_sz, eur(k_korr['jahre'][0]['zahler_ende'], 2), eur(k_korr['jahre'][4]['zahler_ende'], 2), eur(k_korr['jahre'][0]['umsatz_netto']), eur(k_korr['jahre'][4]['umsatz_netto']), eur(k_korr['jahre'][4]['oe']), eur(k_korr['liq_60']), monat(k_korr['break_even_monat'])],
            ["Sensitiv. DE schlank 500 EUR", eur(k_schl['jahre'][0]['zahler_ende'], 2), eur(k_schl['jahre'][4]['zahler_ende'], 2), eur(k_schl['jahre'][0]['umsatz_netto']), eur(k_schl['jahre'][4]['umsatz_netto']), eur(k_schl['jahre'][4]['oe']), eur(k_schl['liq_60']), monat(k_schl['break_even_monat'])],
            ["Intl. Wachstum INT 0 EUR", eur(k_int['jahre'][0]['zahler_ende'], 2), eur(k_int['jahre'][4]['zahler_ende'], 2), eur(k_int['jahre'][0]['umsatz_netto']), eur(k_int['jahre'][4]['umsatz_netto']), eur(k_int['jahre'][4]['oe']), eur(k_int['liq_60']), monat(k_int['break_even_monat'])],
            ["Sensitiv. Kaufquote 5 % (DE, 0 EUR)", eur(k_kauf['jahre'][0]['zahler_ende'], 2), eur(k_kauf['jahre'][4]['zahler_ende'], 2), eur(k_kauf['jahre'][0]['umsatz_netto']), eur(k_kauf['jahre'][4]['umsatz_netto']), eur(k_kauf['jahre'][4]['oe']), eur(k_kauf['liq_60']), monat(k_kauf['break_even_monat'])]]
    story.append(tbl(rows, [46 * mm, 17 * mm, 17 * mm, 19 * mm, 19 * mm, 27 * mm, 20 * mm, 22 * mm]))
    story.append(Paragraph("Vor Steuern. Zahler = Jahresende. Liquidität inklusive Einmalkosten 1.613 EUR. J = Jahr, M = Monat.", small))
    story.append(Paragraph("3 Organik-Szenarien", h2))
    rows = [["Szenario", "Reg. Monat 1", "Reg. Jahr 1", "Zahler M12", "Zahler M60", "Netto J1", "Netto J5", "OE J5", "Liq. 120 M."]]
    for sz in P.SZENARIEN_ORG:
        k = org[sz]
        rows.append([sz, eur(P.PARAM_ORG[sz]['o1'], 2), eur(k['jahre'][0]['registrierungen']), eur(k['jahre'][0]['zahler_ende'], 2), eur(k['zahler_m60'], 2), eur(k['jahre'][0]['umsatz_netto']), eur(k['jahre'][4]['umsatz_netto']), eur(k['jahre'][4]['oe']), eur(k['liq_120'])])
    rows.append(["Referenz Organik-Modell mittel (Anzeige)", "2,7", "34", "1,3", "2,2", "55", "141", "-720", "7.304"])
    story.append(tbl(rows, [46 * mm, 17 * mm, 16 * mm, 16 * mm, 16 * mm, 16 * mm, 16 * mm, 18 * mm, 18 * mm]))
    story.append(Paragraph("vergleich300 ist eine Annahme ohne Quelle (ChatGPT-Vorlage) und nur Vergleich. Festkosten: 490 EUR plus 80 EUR KI/Video; das Organik-Modell rechnet 70 EUR Zusatzkosten ohne Fixkosten.", small))
    story.append(Paragraph("4 Monat der Umsatzschwellen", h2))
    rows = [["Fall"] + [f"{eur(s)} EUR" for s in P.SCHWELLEN]]
    for name, k in zeilen_schw:
        rows.append([name] + [monat(k["schwellen"][str(s)]["monat"]) for s in P.SCHWELLEN])
    story.append(tbl(rows, [50 * mm] + [17 * mm] * len(P.SCHWELLEN)))
    story.append(Paragraph("5 ChatGPT-Gegenrechnung", h2))
    cg_rows = [["Prüfpunkt", "Ergebnis"]]
    for l in L[L.index("## 5 ChatGPT-Gegenrechnung") + 4: L.index("## 6 Was-wäre-wenn (DE, schlank; Python-Lauf, im Blatt Sensitivitaet)")]:
        if l.startswith("|"):
            teile = [x.strip() for x in l.strip("|").split("|")]
            cg_rows.append(teile)
    story.append(tbl(cg_rows, [45 * mm, 125 * mm]))
    story.append(Paragraph("6 Was-wäre-wenn (DE, schlank)", h2))
    rows = [["Fall", "Netto J5 (0 EUR)", "OE J5 (0 EUR)", "OE J5 (500 EUR)", "OE J5 (2.500 EUR)", "Break-even (0 EUR)"]]
    for z in sens:
        rows.append([z["fall"], eur(z["ums5_0"]), eur(z["oe5_0"]), eur(z["oe5_500"]), eur(z["oe5_2500"]), monat(z["be_0"])])
    story.append(tbl(rows, [60 * mm, 22 * mm, 22 * mm, 22 * mm, 22 * mm, 22 * mm]))
    story.append(Paragraph("7 Grenzen", h2))
    story += bullets([l[2:] for l in L[L.index("## 8 Grenzen") + 2: L.index("## 9 Dateien")] if l.startswith("- ")])
    story.append(Paragraph("Quellen und Stufen: docs/marktanalyse/m1/annahmen-pruefung.csv, quellenverzeichnis.csv. Modell: KYDON-Finanzmodell-v2.xlsx (Blätter Eingaben, Gitter).", small))
    pdf = os.path.join(HIER, "KYDON-Finanzmodell-Bericht.pdf")
    doc = SimpleDocTemplate(pdf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm,
                            title="KYDON Finanzmodell v2 Gegenrechnung", author="KYDON Marktanalyse M1")
    doc.build(story)
    print("geschrieben:", os.path.join(HIER, "bericht-daten.md"), pdf)
    print("KONV_MIN", None if konv_min is None else round(konv_min * 100, 2), "IMPL", round(impl["je_pm"], 2))


def sens_wert(sens, teil, feld):
    for z in sens:
        if teil in z["fall"]:
            return z[feld]
    return None


if __name__ == "__main__":
    main()
