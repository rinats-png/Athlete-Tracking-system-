# Blinde Erhebung Welle 2, Teil A – Notizen (Lesestand 22.12.2026)

Dritte, unabhängige KI-Lesung, keine menschliche Fachprüfung, keine Freigabe. Werte wie gedruckt, nichts repariert.
Alter in vollendeten Jahren (8 / 8 = 8,0–8,9); leer = nicht angegeben oder nach oben offen.

## 1 GenoFit – 10.1007/s11357-021-00410-5 (genofit_griffkraft.csv, 130 Zeilen)
- Fundstelle: Table 2, HTML-Tabelle beim Verlag, per Skript übertragen. T-Werte nicht übernommen.
- Verfahren: Jamar digital, stehend, Arm gestreckt, je Hand 2 Versuche; Wert = Mittel aus den Bestwerten beider Hände (nicht die stärkere Hand).
- Lizenz: "This article is licensed under a Creative Commons Attribution 4.0 International License, which permits use, sharing, adaptation, distribution and reproduction in any medium or format, as long as you give appropriate credit ..."
- Lücke: ab 80 Jahren (m 17, w 13) keine Perzentile, nur Mittel und SD. Einzelne Werte ohne Nachkommastelle gedruckt (m 40–49 P5 «38», w 40–49 P75 «35»).
- Gegenprobe: Gruppen-n ergeben 4051 und 5380; gewichtete Mittel passen zur Zeile «Total» (niveau = Total, Alter leer).

## 2 Born – 10.1038/s41598-022-13837-3 (born_schwimmen_kurzbahn.csv, 1716 Zeilen)
- Fundstelle: Supplementary 1 (XLSX), 12 Blätter `M_/F_…_cross`; Spalten C5 … C95 = P5 … P95, Zeiten in Sekunden, kaufmännisch auf 2 Stellen gerundet. «FL 100» heisst dort BU (Butterfly).
- Verfahren: Kurzbahn 25 m, Jahresbestzeiten 2003–2019 (LEN-Datenbank), LMS. **Hohes Perzentil = schnelle Zeit.** n je Altersstufe nicht angegeben.
- Lizenz: "This article is licensed under a Creative Commons Attribution 4.0 International License, which permits use, sharing, adaptation, distribution and reproduction in any medium or format, as long as you give appropriate credit ..."
- Lücke: 10 Jahre leer bei allen 100-m-Strecken und FR 400, 11 Jahre zusätzlich leer bei FR 400 (m und w). Letzte Stufe ist «21-26».
- Auffällig: Die Gruppe 21–26 ist in vielen unteren und mittleren Perzentilen langsamer als 20 (z. B. m FR 400 P5 337.78 statt 318.19); steht so in der Quelle.
- Gegenprobe: C50 ist in jeder Zeile gleich dem LMS-Median (Spalte mu); die Perzentile sind überall monoton.

## 3 CAPL Plank – 10.1186/s12889-018-5891-x (capl_plank.csv, 210 Zeilen)
- Fundstelle: Additional file 3 (DOCX), Table 5, P5–P95 in 5er-Schritten. Dort steht kein n: n, Mittel und SD stammen aus Additional file 2 (Table 1 Jungen, Table 2 Mädchen).
- Verfahren: Unterarmstütz bis zum Formverlust, Sekunden; GAMLSS (Jungen NO, Mädchen BCPE); Kanada, 8–12 Jahre.
- Lizenz: "This article is distributed under the terms of the Creative Commons Attribution 4.0 International License ..., which permits unrestricted use, distribution, and reproduction in any medium, provided you give appropriate credit ..."
- Auffällig: Jungen 11 J. liegen in allen Perzentilen unter 10 J. (P50 49.7 gegen 51.3), obwohl das Mittel steigt (65.6 gegen 61.1). Die Kurve ist hier vermutlich nicht über das Alter geglättet.
- Auffällig: Summe der Alters-n (4727 / 4783) kleiner als das Gesamt-n im Artikel, Table 2 (4780 / 4826); Grund nicht genannt.

## 4 Moreno-Gonzalez – 10.1186/s12887-026-07796-1 (moreno_sprung.csv, 408 Zeilen)
- Fundstelle: Verlags-PDF, Table 1 (n, Mittel, SD, auch Körpermasse, -grösse, BMI), Table 2 (Jungen), Table 3 (Mädchen); Textebene per Skript, am Seitenbild gesichtet. n bei den Perzentilen aus Table 1.
- Verfahren: CMJ **mit** Armschwung (Abalakov), Optojump, bester von 3; GAMLSS/BCPE. Gelegenheitsstichprobe sporttreibender Kinder, Zentralspanien.
- Lizenz: "This article is licensed under a Creative Commons Attribution 4.0 International License, which permits use, sharing, adaptation, distribution and reproduction in any medium or format, as long as you give appropriate credit ..."
- **Vorläufig:** "This Article in Press is shared early ... The final edited version will replace it automatically." Vor einem Einbau gegen die Endfassung prüfen.
- Auffällig: Jungen 16 J. Mittel 39.3, höher als 17 J. (39.1) und als das geglättete P50 (37.5). Gruppen-n ergeben 2076 und 1449 wie im Text.

## 5 Gillen, IWF – 10.47206/ijsc.v4i1.252 und 10.47206/ijsc.v5i1.404 (gillen_iwf_senioren.csv, gillen_iwf_jugend.csv, je 924 Zeilen)
- Fundstelle: Verlags-PDF, Table 1 (Reissen absolut) und Table 3 (Stossen absolut), P5–P95 in 5er-Schritten; Textebene per Skript. niveau = Gewichtsklasse in kg, «All» = alle Klassen. Allometrische Werte, Total und Sinclair nicht übernommen.
- Verfahren: beste gültige Last je Person und Wettkampf; Senioren-WM 2018, 2019, 2021, 2022; Jugend-WM 2019, 2021, 2022, 2023 (13–17 J.). Nur Teilnehmende mit gültigem Total.
- Lizenz (beide): "This article is an open access article distributed under the terms and conditions of the Creative Commons Attribution (CC BY) license (https://creativecommons.org/licenses/by/4.0/)."
- Verfahrenshinweis: Hinter den Mitteln kleben hochgestellte Signifikanzziffern («77.081» = 77.08 und Hochzahl 1); nur zwei Nachkommastellen gelesen. Gegenprobe: Mit n gewichtete Klassenmittel ergeben in allen 8 Blöcken genau das Mittel «All».
- Auffällig: Weltmeisterschaftsniveau, keine Allgemeinnorm; kleine Klassen (Jugend 96 kg n = 26) mit P5/P95 kaum belastbar. Dieselbe Person kann in mehreren Jahren zählen (Quelle äussert sich dazu nicht).
- Auffällig: Gewichtsklassen der Jahre 2018–2023; vor einem Einbau prüfen, ob sie noch gelten.
