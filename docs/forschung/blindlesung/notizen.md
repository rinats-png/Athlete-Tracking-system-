# Blinde Erhebung – Notizen (Lesestand 22.12.2026)

CSV: eine Zeile je Zelle. geschlecht m/w; leeres alter_bis = nach oben offen; leeres Feld = in der Quelle nicht angegeben.
Dezimalkomma als Punkt, Unicode-Minus als "-". Druckfehler NICHT repariert (Werte wie gedruckt).


## 1 Lesinski 2020 – 10.1371/journal.pone.0237423 (lesinski_cmj.csv)
- Fundstelle: PMC7425964 XML, Table 1 (Mittel/SD/95%-KI), Table 3 (P20/40/50/60/80 je Alter), Table 4 (je Reifestatus); S1 Data (Rohdaten) nur zur Gegenprobe.
- Verfahren: CMJ, Optojump, Haende an der Huefte; 3 Versuche, bester. Nachwuchs an Sportschulen, >=10 h/Woche.
- Lizenz: "This is an open access article distributed under the terms of the Creative Commons Attribution License, which permits unrestricted use, distribution, and reproduction in any medium, provided the original author and source are credited."
- Auffaellig: Table 1, 12 J. Jungen: KI 24.2–25.3 enthaelt das Mittel 26.0 nicht (aus Rohdaten ca. 24.3–27.6).
- Nachgerechnet aus S1 (SPSS-artige Perzentile) weichen ab: m13 n=87 statt 86 (P50/60/80 27.5/28.5/30.5 statt 27.4/28.4/30.2); w12 n=43 statt 42 (P40/50/60 22.4/23.3/25.0 statt 22.3/23.5/25.3); w13 n=54 statt 53 (P20 20.9 statt 21.4). Uebrige Gruppen passen.
- Ausserhalb CMJ: Table 3 Drop-Jump m13 P50 = 32.4 (> P60 24.7), offensichtlicher Druckfehler.

## 2 HUNT3 – 10.1371/journal.pone.0064319 (hunt3_vo2max.csv)
- Fundstelle: PLOS-XML Table 2; Korrektur 10.1371/annotation/e3115a8e-ca9d-4d33-87ef-f355f07db28e (7.11.2013). Die Korrektur liefert Tab. 2 nur als Bild; visuell verglichen, stimmt mit dem XML ueberein. Laut Korrektur betraf der Fehler nur die PDF (50–59-Werte unter 20–29).
- Verfahren: Laufband, individualisiertes Stufenprotokoll, Cortex MetaMax II; ein Ausbelastungstest.
- Lizenz: "This is an open-access article distributed under the terms of the Creative Commons Attribution License, which permits unrestricted use, distribution, and reproduction in any medium, provided the original author and source are credited."
- Auffaellig (n): Abstract/Text 3816; Table 1 "n = 3678" bei m 1929 + w 1881 = 3810; Summe der Gruppen-n in Table 2 = 3679 (m 1891, w 1788).

## 3 LowLands – 10.1007/s00421-021-04596-6 (lowlands_vo2max.csv)
- Fundstelle: PMC7966187 XML (efetch), Table 2 (Mittel/SD), Table 3 (Gleichungen, R2, SEE), Table 4 (inkl. Vergleichswerte anderer Autoren, in "niveau" markiert; "x" ausgelassen).
- Verfahren: Fahrradergometer, Spiroergometrie, LMS (P3/P50/P97) mit Trendlinien-Polynomen; RER>=1.0 und >=85 % HFmax; ein Test.
- Lizenz: "This article is licensed under a Creative Commons Attribution 4.0 International License, which permits use, sharing, adaptation, distribution and reproduction in any medium or format, as long as you give appropriate credit ..."
- Gegenprobe: Median-Gleichungen reproduzieren "Our study" in Table 4 exakt.
- Auffaellig: Table 4 reicht bis 70 J., Stichprobe laut Text 6–65; bei m 70 liegt LLN-Gleichung (29.9) fast auf dem Median (30.4). Alterskategorie "5–9" trotz "6 bis 65". n 4612 (Abstract) vs. 4637 (Methoden, vor Ausschluss).

## 4 AMCOHF – 10.1007/s00421-025-05978-w (amcohf_cpet.csv)
- Fundstelle: PMC12948906 XML, Table 2 (VO2peak und WRpeak je kg, P3–P97). Online Resource 1 (absolut / je Magermasse) geladen, NICHT in die CSV uebernommen.
- Verfahren: Fahrrad-Rampentest, Metalyzer 3B, GAM; ein Test; altersabhaengige Ausbelastungskriterien. n je Zelle nicht angegeben (gesamt w 323, m 309).
- Lizenz: CC BY 4.0, Wortlaut wie Quelle 3.
- Auffaellig (Abweichung vom sonst regelmaessigen Perzentilabstand, vermutlich Druckfehler): VO2peak w60–64 P75 = 32.6; VO2peak m70–75 P97 = 38.8; WRpeak w70–75 P97 = 3.93; WRpeak m55–59 P25 = 3.99 (> P50 3.25).
- Table 3 (nicht in CSV): OUES/kg m60–64 P97 = 72.9 und m55–59 P50 = 56.3 auffaellig. Online Resource: LBM-Werte WRpeak Maenner identisch mit Frauen; VAT m55–59 P90 = 2.93 > P97.
- Abstract nennt 611 Teilnehmende, Table 1 n = 661.

## 5 van den Hoek 2024 – 10.1016/j.jsams.2024.07.005 (vandenhoek_powerlifting.csv)
- Fundstelle: Verlagssatz aus dem Repositorium UniSC (research.usc.edu.au; Verlagsseite antwortete 403), Tables 3–6; Zusatzdateien mmc1–3.docx von ars.els-cdn.com, Tables S1–S5. Table 3–6 mit zweitem Parser bestaetigt (216/216 Zeilen).
- Verfahren: Wettkampfdaten openpowerlifting.org 1968–2022, drug-tested, ohne Ausruestung; hoechste gueltige Last je Wettkampf / Koerpergewicht; Personen mehrfach enthalten; n = Wettkampfeintraege. n<20: nur Median ("*").
- Lizenz: "© 2024 The Author(s). Published by Elsevier Ltd on behalf of Sports Medicine Australia. This is an open access article under the CC BY license (http://creativecommons.org/licenses/by/4.0/)."
- Auffaellig:
  - Table 4 (Maenner) Kniebeuge-N (20004/103984/39817/3925/36) identisch mit Table 3 (Frauen) Bankdruecken-N: vermutlich Kopierfehler.
  - Table 4: Kreuzheben m18–35 P70 UL 2.28 (Wert 2.87); P30 Wert 2.40 ausserhalb KI 2.38–2.39; Bankdruecken m36–59 P20 LL 1.29 > Wert 1.26.
  - S1: w 76 kg 80+ P70 Wert fehlt (KI 0.46–0.59 vorhanden).
  - S2: m +120 kg 60–79 P50 1.12 ausserhalb KI 1.17–1.28 und < P40 1.13.
  - S3: w 47 kg 18–35 P70 5.66; w +84 kg 60–79 P70 1.36 ausserhalb KI 1.38–1.41; m 93 kg 80+ P40 0.14 (< P30).
  - S5: m +120 kg, Total (kg): KI-Spalte enthaelt nur eine Zahl (= Perzentilwert); als "..._ci95_einzelwert" gefuehrt.

## 6 Schmitz 2018 – 10.3389/fphys.2018.00870 (schmitz_yoyoir1.csv)
- Fundstelle: Figure 2 (Bildtabelle, eingebettet 1784x1002, abgelesen) und Forestplots in Data_Sheet_2.ZIP (Vektortext); Mittel/SD aller 39 Gruppen stimmen ueberein. Keine XML-Tabelle vorhanden. n und Studienzahl nur aus Figure 2; Summen 239 / 4726 = Text.
- Quantile 20/40/60/80 % sind nur gezeichnet (aus Normalverteilung), nicht beziffert: nicht erfasst.
- Verfahren: systematische Uebersicht, gewichtetes Mittel/gepoolte SD; Alter >=16; bei Verlaufsdaten beste Werte.
- Lizenz: "This is an open-access article distributed under the terms of the Creative Commons Attribution License (CC BY). The use, distribution or reproduction in other forums is permitted, provided the original author(s) and the copyright owner(s) are credited and that the original publication in this journal is cited, in accordance with accepted academic practice. ..."

## 7 Kjaer 2016 – 10.1186/s13102-016-0059-4 (kjaer_msmf.csv)
- Fundstelle: PMC5116214 XML, Table 2 (Mittel, SD, Q1, Q3, n; alle Tests). "Q1–Q3" sind die einzigen Lagemasse.
- Verfahren (Additional file 1): Handkraft dominant, bester von 3; Power-Platform bester von 3; Einbeinstand Summe zweier 60-s-Versuche; SBE max 240 s; MPU 40 s; Versuchszahl sonst nicht genannt. VJ/EPP nur an einzelnen Zentren.
- Lizenz: "This article is distributed under the terms of the Creative Commons Attribution 4.0 International License ... The Creative Commons Public Domain Dedication waiver (.../zero/1.0/) applies to the data made available in this article, unless otherwise stated."
- Gegenprobe mit Rohdaten (MOESM2): 510 Werte, nur 2 Abweichungen: BSC m gesamt Q1 gedruckt "-15-5" (Rohdaten -15.5); HGS m20–29 SD 10.3 (Rohdaten 10.37). Ausserdem n "53.0" (SBE m60–64); Label-Blatt nennt Geschlechtscode 1/2, Daten nutzen 0/1.

## 8 MoMo – 10.3389/fpubh.2020.00458 (momo_standweitsprung.csv)
- Niessner et al. 2020. Fundstelle: Data_Sheet_1.PDF, Tab. 5 (P5–P95, 4–17 J. in Halbjahresschritten); zwei Parser stimmen in 54/54 Zeilen ueberein.
- Verfahren: beidbeiniger Standweitsprung, 2 Versuche, bester; LMS; Welle 1 (2009–2012), gewichtet. n je Alter nicht angegeben (LMS-Stichprobe 4–23 J. n = 3742). Auffaellig: fuer 4–17 J. nennt der Text 3284 (w 1644 + m 1646 = 3290), Supplement Tab. 1 summiert auf 3278.
- Lizenz: CC BY, Wortlaut wie Quelle 6.

## 9 DAFIS – 10.3389/fpsyg.2021.627834 (dafis_20msrt.csv)
- Iglesias-Soler et al. 2021. Fundstelle: PMC7932997 XML, Table 3, Zeilen "20mSRT (stages)"; gegen PDF bestaetigt (18/18 Zeilenhaelften).
- Population: Schulkinder Galicien (SPANIEN), 2012–2020. Einheit: absolvierte Stufen (nicht Bahnen, nicht VO2max). Start 8.5 km/h, +0.5 km/h je Minute; GAMLSS; n je Alter nicht angegeben (gesamt 7543 m / 7744 w ueber alle Tests); Versuchszahl nicht genannt.
- Lizenz: CC BY, Wortlaut wie Quelle 6.
