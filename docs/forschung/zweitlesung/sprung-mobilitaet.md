# Zweitlesung: Sprung und Mobilität (fünf Quellen)

Stand 22.12.2026. **KI-Zweitlesung; freigegeben ist damit nichts.** Die Extraktion (`sprung-mobilitaet.json`) war vor dem Öffnen der Dossiers C06 und C08 abgeschlossen.

## Quellen, Lizenz, Korrekturstatus

| Quelle | DOI | Lizenz | Korrektur / Rückzug |
|---|---|---|---|
| Koivunen et al. 2026 (CMJ Kontaktmatte) | 10.1111/sms.70322 | CC BY 4.0 | nichts gefunden |
| Lesinski et al. 2020 (CMJ optisch u. a.) | 10.1371/journal.pone.0237423 | CC BY 4.0 | nichts gefunden |
| Krichen et al. 2026 (Standweitsprung, Handball) | 10.3390/jfmk11030250 | CC BY 4.0 | nichts gefunden |
| Kjær et al. 2016 (Sit-and-Reach u. a.) | 10.1186/s13102-016-0059-4 | CC BY 4.0 | nichts gefunden |
| Schwiertz et al. 2021 (Upper-Quarter-Y-Balance) | 10.1371/journal.pone.0253144 | CC BY 4.0 | nichts gefunden |

Geprüft: Lizenzfeld im PMC-Volltext, Crossref (`license`, `filter=updates:`), PubMed-Datensatz, OpenAlex. Crossmark-Seiten nicht geprüft. Gelesen: Volltext-XML (Europe PMC), bei Kjær auch Additional file 1. Die Ergänzung zu Koivunen war nicht abrufbar; die Datendateien zu Lesinski und Kjær wurden nicht nachgerechnet.

## Vergleich mit den Dossiers

Per Skript verglichen: **438 Angaben (Werte und n), 0 Abweichungen.**

- C06 4.1 (CMJ Matte, Mittel/SD/n), 4.2 (CMJ optisch), 4.3 (Standweitsprung Handball), 4.4 nur T-Test (Lesinski).
- C08 4.1 (Sit-and-Reach, Mittel/SD/Q1–Q3/n), 4.2 (Composite-Perzentile, n, Geschlecht, Arm).
- **Nicht zweitgelesen:** C06 4.4 Standweitsprung Fußball Polen (Nowak 2024), alle Werte in C06/C08 Abschnitt 5 aus anderen Quellen.

## Abweichungen und Ergänzungen zum Dossiertext

1. **C06, S11 (Kjær):** «Protokoll nur in Zusatzdatei, nein, unklar» ist jetzt klärbar (C08 hat den Anhang gelesen, C06 nicht):
   - `VJ` = Reichhöhe mit Kreide an der Wand (Stand, ein Fuss Abstand); weicht vom CMJ ab.
   - `EPP` = Kraftmessplatte, Hände an den Hüften, bester von 3; Gegenbewegung und Rechenweg **nicht genannt**, also als CMJ unklar.
2. **C06 6.2 «Kraftmessplatte … Reichhöhe: keine Referenz»** ist zu weit: Kjær liefert für beide Erwachsenenwerte (Mittel, SD, Q1–Q3, 20–64,9 J., CC BY). Der Katalogtest `vertical_jump_reach` fehlt in C06 ganz. Er käme für `VJ` nur bedingt in Frage: Die App erlaubt Anlaufschritt oder Stand, die Quelle beschreibt den Stand; Versuchszahl nicht genannt.
3. **C06, S2:** «Perzentile nur 12–15 J.» gilt nur für die Alterstabelle (Table 3). Table 4 hat Perzentile nach Reifestatus, auch für CMJ.
4. **C08 3, Einbeinstand (Kjær):** Der blinde Durchgang folgt nur, wenn offen 60 s gehalten wurden; die Summe ist also bedingt.
5. **C08 4.2, offene Frage zum Arm:** geklärt. Die Spalte «right arm reach» ist der **reichende** Arm (Methods: links stützen, rechts schieben, dann umgekehrt).
6. **C08 2, offene Korrekturprüfung für F03 (Schwiertz):** nachgeholt, nichts gefunden.
7. **Krichen, «Sit-and-Reach»:** beschrieben ist eine Rumpfbeuge im Stehen. Nicht für `sit_and_reach_cm` verwenden.
8. **Referenzbasis** (`sources.generated.ts`, nicht geändert): Die Kennungen `sit_and_reach`, `vertical_jump`, `modified_push_up_40s` des Kjær-Eintrags habe ich in den Katalogdateien unter `src/data` nicht gefunden (`sit_and_reach_cm`, `vertical_jump_reach` heissen dort anders).

## Widersprüche in den Vorlagen (nicht «reparieren»)

- **Lesinski:** Table 1, CMJ Jungen 12 J.: Mittel 26,0 ausserhalb des KI 24,2–25,3. Table 3: Drop Jump Jungen 13 J. P50 32,4 > P60 24,7; Bodenkontaktzeit Jungen 15 J. P80 nicht monoton. Zwei Druckfehler in Vertrauensintervallen. Sportartenliste 284 w / 419 m statt 283 / 420.
- **Kjær:** Handkraft Männer im Text 58,8 kg, in Table 2 54,8 kg (bestätigt den Nebenbefund in C08).
- **Krichen:** 378 rekrutiert / 370 eingeschlossen; `Mean/Best 5 CMJ` in den Methoden nicht beschrieben; einbeiniger Sprung U15 w Mittel 1,4 gegen P50 1,32.
- **Schwiertz:** Table 4, Inferolateral 14–15 J. m, P40: 91,9 (91,0–82,3); vier fehlende Klammern. Die Composite-Zeilen sind nicht betroffen.
- **Koivunen:** Jahreszahl «2020 in 2018» im Text; n-Summen der Tabellen stimmen (24 804 / 5 413).
