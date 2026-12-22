# Zweitlesung «ältere Erwachsene» (C12, Quellen Q1–Q3) und Griffkraft 65+

Stand: 22.12.2026. KI-Zweitlesung; nichts ist freigegeben. Extraktion: `aeltere.json` (36 Tabellen), per Skript aus
den Originaltabellen (Europe-PMC-XML; bei Q1 zusätzlich Zusatzdateien 2–4 vom Verlag). Die Extraktion war fertig,
bevor das Dossier `../dossiers/C12-aeltere.md` geöffnet wurde; der Vergleich lief per Skript.

## 1. Lizenz und Rückzugsstatus

| Quelle | DOI | Lizenz | Retraktion/Korrektur |
|---|---|---|---|
| Albrecht et al. 2021 (OUTDOOR ACTIVE) | 10.1186/s12877-021-02188-9 | CC BY 4.0 | keine gefunden |
| Ignasiak et al. 2020 (Polen) | 10.1186/s12877-020-01787-2 | CC BY 4.0 | keine gefunden |
| Bergland/Strand 2019 (Norwegen) | 10.1186/s12877-019-1234-8 | CC BY 4.0 | keine gefunden |

Geprüft: Lizenztext im XML, Europe PMC (Lizenzfeld, commentCorrectionList), Crossref. Retraction Watch wurde nicht
separat abgefragt.

## 2. Zahlenvergleich mit dem Dossier

| Dossierabschnitt | Inhalt | verglichene Werte | Abweichungen |
|---|---|---|---|
| 4.1 | Q1 Mittel/SD und n je Alter | 242 | 0 |
| 4.2 | Q2 Frauen, n und Perzentile | 216 | 0 |
| 4.3 | Q2 Männer, n und Perzentile | 216 | 0 |
| 4.4 | Q3 Gehtempo 4 m | 180 | 0 |
| 4.5 | Q3 5× Aufstehen | 180 | 0 |

Abschnitte 4.6/4.7 (SHARE) und die Quellen Q4–Q22 gehören nicht zu diesem Auftrag und sind **nicht** zweitgelesen.

## 3. Abweichungen und Befunde

1. **Dossier falsch (wesentlich):** Zu Q1 steht «Perzentile nur als Abb. 1–5» und «keine Perzentile daraus rechnen».
   Die Zusatzdatei 4 tabelliert jedoch P1, P3, P10, P25, P50, P75, P90, P97, P99 je Geschlecht und Lebensjahr 65–75
   (GAMLSS) für Griffkraft, 30-s-Aufstehen, 2-min-Stepptest, Sit-and-Reach im Sitzen und Rückengreiftest. Sie stehen
   jetzt in `aeltere.json`. Abschnitt 2 (Q1), 4.1 und Vorschlag 1 des Dossiers sind entsprechend zu berichtigen.
2. **Fehler in der Quelle Q1:** Rückengreiftest, Frauen, 69 Jahre, P10 steht als `16.1` (Nachbaralter −15,7 und
   −16,7; P3 −23,0, P25 −9,5): offenbar fehlendes Minuszeichen. In der JSON unverändert; diesen Wert nicht verwenden.
3. **Auffälligkeit Q1:** Griffkraft Männer 67 Jahre, P25 = 37,3 (66: 38,5; 68: 37,9). Monoton, aber ein Knick in
   einer geglätteten Kurve. Unverändert übernommen; ob Druckfehler, ist offen.
4. **Q2, n:** Summe der Perzentiltabellen je Test 4083–4098 Frauen und 1159–1165 Männer, im Text 4164 und 1203
   (vermutlich fehlende Messungen; die Quelle sagt dazu nichts).
5. **Q2, Perzentile:** Laut Methodenteil auch P5 und P95 berechnet, tabelliert sind nur P10–P90. Glättung mit Polynom
   2. Grades; trotzdem unruhige Verläufe bei Männern (Sit-and-Reach 70–79).
6. **Perzentilrichtung:** In allen drei Quellen steigt der Rohwert mit dem Perzentil. Bei Zeiten (Up-and-Go,
   5× Aufstehen) ist das kleine Perzentil also **gut**. Das Dossier sagt dasselbe.
7. **Q3:** Perzentile sind Modellwerte an Stützaltern (40, 45, …, 85), keine Altersgruppen; ein n je Zeile gibt es
   nicht. Mittel/SD stammen aus einem anderen Modell (linear) als die Perzentile (Quantilregression).

## 4. Griffkraft 65+ in `src/data/referenceBase/` (maschinell geprüft)

28 Einträge ab 65 Jahren (12 × Dodds, 16 × Tomkinson), 272 Zahlen (Perzentile; bei Dodds auch Mittel, SD, n):
**0 Abweichungen** gegen Table 2 der jeweiligen Quelle, keine Quellzeile ab 65 fehlt. Geprüft auch Einheit, Richtung,
DOI, Tabellenangabe und Altersgrenzen. Beide Quellen: CC BY 4.0 (10.1371/journal.pone.0113637 und
10.1016/j.jshs.2024.101014), in Europe PMC ohne Korrekturvermerk.

- In der App kommen ab 65 Jahren nur die Tomkinson-Werte an (Bindung «orientierung», auf «sitzend» harmonisiert);
  die Dodds-Stützstellen sind bei 19 Jahren gekappt (`src/data/referencesBase.ts`). Das Dossier nennt «Dodds /
  Tomkinson» ohne diese Unterscheidung.
- `sources.generated.ts`, Fundstelle `pmc8074447`, nennt «Table 2». Die Normen stehen aber in Zusatzdatei 4
  (Perzentile) und 3 (Mittel/SD); Table 2 beschreibt nur die Stichprobe. Nicht geändert.
- Außerhalb der Referenzbasis: `src/data/references.ts` führt einen ungeprüften Fecht-Griffwert (Mittel/SD, ohne DOI)
  für 16–120 Jahre. Hier nicht geprüft.

## 5. Grenzen

Dieselbe XML-Fassung wie in der Erstlesung; ein Satzfehler gegenüber dem PDF fiele nicht auf. PDF und Abbildungen
wurden nicht gelesen.
