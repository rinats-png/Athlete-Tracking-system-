# Dritte Prüfung: Entscheide zu offenen Widersprüchen

Stand 22.12.2026. **KI-Prüfung, keine menschliche Fachprüfung.** «Verwendbar» heißt: Der Widerspruch steht einer
Übernahme nicht mehr im Weg. Freigegeben ist damit nichts; Protokollabgleich, Produktentscheid und Prüfstatus (§19)
bleiben nötig. In `src/`, im Register und in den Dossiers wurde nichts geändert (Nachträge: Abschnitt 4).

- **verwendbar**: Widerspruch geklärt oder ohne Einfluss auf die Werte.
- **verwendbar mit Auflage**: nur unter der genannten Bedingung.
- **gesperrt**: keine Zahl übernehmen; Fundstelle nennen ist erlaubt.

Grundsatz: Kein Quellenwert wird «repariert». Wo öffentliche Rohdaten den richtigen Wert zeigen, steht das als
Beleg dabei; der gedruckte Wert bleibt gesperrt. Eine eigene Berechnung wäre als solche auszuweisen.

## 1. Lizenzen

### 1.1 Abweichungen zwischen Dossier und Crossref

| DOI | Befund | Entscheid |
|---|---|---|
| 10.2478/hukin-2014-0117 (Ruderer Polen, C01 F12) | Lizenztext im PMC-Volltext: CC BY 3.0. Crossref-Eintrag des Verlags: CC BY-NC-ND 3.0. Verlagsseite (johk.pl) und frühere Plattformen nicht abrufbar. **Nicht aufgelöst.** | **gesperrt** (nur Fundstelle). Bei zwei widersprechenden Lizenzangaben gilt die strengere. Ohnehin Ruderergometer, also kein passendes Protokoll. |
| 10.1136/bmjsem-2024-002389 (Übersicht Funktionstests, C08 F14) | Lizenztext im PMC-Volltext: «Re-use permitted under CC BY-NC. No commercial re-use», CC BY-NC 4.0. OpenAlex nennt für Verlag und Hochschulablage dasselbe. Nur Crossref sagt CC BY 4.0. Die Zeitschrift vergibt laut DOAJ beide Lizenzen. Verlagsseite: 403. | **gesperrt** (nur Fundstelle). Das Dossier hat recht, der Crossref-Eintrag ist sehr wahrscheinlich falsch. |

Derselbe Fall wie bei den Ruderern, im Register nicht als Abweichung geführt: **10.2478/hukin-2014-0011** (Plank, C02 F1)
und **10.2478/hukin-2014-0043** (Schwimmen am Seil, C02 F14). PMC-Text beide CC BY 3.0; Crossref beim ersten hier erneut
als BY-NC-ND 3.0 abgerufen, beim zweiten laut Dossier. → **gesperrt**. Klären könnte das nur der Verlag; das braucht
die Freigabe des Nutzers.

### 1.2 Sieben «CC BY»-Angaben, die Crossref nicht bestätigt

Bei keiner widerspricht Crossref; dort fehlt nur die Lizenzangabe (bei Kjær steht nur ein Textmining-Link).

| DOI | Beleg für CC BY | Entscheid |
|---|---|---|
| 10.1186/s13102-016-0059-4 (Kjær) | Verlagsseite und PMC: CC BY 4.0; Daten CC0 | verwendbar |
| 10.3389/fphys.2016.00510 (30-15 Fußballerinnen) | Verlagsseite und PMC: CC BY 4.0 | verwendbar |
| 10.3389/fphys.2018.00386 (Kampfsport-Übersicht) | Verlagsseite und PMC: «Creative Commons Attribution License (CC BY)», ohne Version | verwendbar |
| 10.5114/biolsport.2025.144407 (Eisschnelllauf) | Verlags-PDF: CC BY 4.0; PMC: CC BY | verwendbar |
| 10.5114/biolsport.2025.144406 (Serie A) | Verlags-PDF: CC BY 4.0; PMC: CC BY | verwendbar |
| 10.12669/pjms.42.3.13281 (Rumpf/Schulter Pakistan) | Verlags-PDF: **CC BY 4.0**; PMC: 3.0 | verwendbar; Nennung mit 4.0 nach Verlags-PDF |
| 10.7759/cureus.35841 (3-min-Burpee) | PMC: «Creative Commons Attribution License», ohne Version; Verlagsseite 403 | **mit Auflage**: Lizenz ohne Versionsnummer nennen, Verlagsseite vor Übernahme einmal ansehen |

Der Entscheid gilt nur für die Lizenz, nicht für das Protokoll (z. B. Burpee mit Klatschen, CKCUEST mit einem Versuch).

## 2. Quellenfehler: Ausdauer

| Fall | Prüfung | Entscheid |
|---|---|---|
| **HUNT3, n** (10.1371/journal.pone.0064319) | Titel und Text 3816 gültige Tests von 4621; Tab. 1 m 1929 + w 1881 = 3810, «All» 3678; Tab. 2 Summe 3679. Ursache in der Quelle nicht erklärt. Mittel und SD in Tab. 2 sind in sich stimmig. | **mit Auflage**: Werte und n nur aus Tab. 2, n je Zelle; nie «3816» als n der Tabelle nennen; nur Mittel ± SD |
| **HUNT3, Korrektur 2013** | Wortlaut gelesen: In der PDF standen Variablen der 50–59-Jährigen unter 20–29. Die XML-Fassung, aus der gelesen wurde, trennt beide Blöcke. | **verwendbar**; Korrektur mitzitieren, nie aus der alten PDF lesen |
| **AMCOHF, n** (10.1007/s00421-025-05978-w) | Abstract 611, Ergebnisse und Tab. 1 661, davon 632 mit VO2peak (w 323, m 309; so in Tab. 2). 611 wird nirgends erklärt. | **mit Auflage**: n = 632 (323/309) nennen, nicht 611 oder 661; die n je Altersband in Tab. 1 enthalten auch Personen ohne VO2peak |
| **AMCOHF, zwei Zellen** (w 60–64 P75 = 32,6; m 70–75 P97 = 38,8) | In den übrigen sieben Zeilen liegt P75 um 3,2–3,3 und P97 um 9,0–9,1 über P50. Hier sind es 4,2 und 10,0, also je rund 1,0 zu viel. Sehr wahrscheinlich Druckfehler. | **beide Zellen gesperrt**, übrige 54 Werte mit Auflage |
| **AMCOHF, Watt-Tabelle und Gleichungen** | w 70–75 P97 = 3,93 und m 55–59 P25 = 3,99 brechen das Muster ebenso (je rund 1,0 zu hoch). Tab. 4: zwei Gleichungen in einer Zelle, fehlende Klammer. | beide Zellen und Tab. 4 **gesperrt** |
| **AMCOHF, Vorabfassung** (neu) | Die Tabelle im Preprint (10.21203/rs.3.rs-6990129/v1) ist ganz anders: P3 größer als P97, Spanne nur rund 2 ml/kg/min, Körpermassen bei VO2peak zwischen den Geschlechtern vertauscht. Die Endfassung hat neu gerechnete Perzentile. | **Preprint gesperrt**; nur die Zeitschriftenfassung verwenden. Mahnung zur Vorsicht: als Modellwerte bei medianer Größe und Masse ausweisen |
| **LowLands, n** (10.1007/s00421-021-04596-6) | Altersgruppen ergeben genau 3671 m und 941 w (4612). Der Fehler (3135 gegen 3017 + 138 = 3155) betrifft nur die getrennte Kreuzvalidierung. | **verwendbar**, kein Einfluss auf die Referenzwerte |
| **LowLands, Median** | Gleichungen gegen Tab. 4 nachgerechnet (20, 40, 60 Jahre, beide Geschlechter): stimmt. Rundung höchstens ± 0,2. | **mit Auflage**: Alter 10–59 (ab 60 nur 32 m und 10 w; 5–9 dünn besetzt), nur Fahrrad |
| **LowLands, Grenzkurven** (neu) | Die kubischen Koeffizienten sind zu grob gerundet. «0,0002» (m P3) und «0,0001» (w P97) lassen bei 40 Jahren ± 3, bei 60 Jahren ± 11 ml/kg/min offen. Folge: w P97 mit 60 = 52 bei Gruppenmittel 29,5 ± 7,8. | **m P3 und w P97 gesperrt**. m P97 (± 1,3 bei 60) und w P3 (± 0,2) rechnerisch brauchbar; einseitige Bänder aber nicht anzeigen |
| Bezeichnung «LowLands 55–75» | Zwei verschiedene Kohorten | nicht verbinden, getrennt benennen |
| **Frauenfußball-Meta-Analyse** (10.1007/s40279-025-02251-0) | **Geklärt:** Alle drei zurückgezogenen Arbeiten (PMID 38045739, 33919800, 38556845) stehen in Zusatzmaterial 3 als **eingeschlossene Studien** [104, 105, 324], alle Stufe 3, alle mit Ausdauerdaten. Ihr Ausdauertest ist laut Abstract der Yo-Yo IR1. Zwei liefern auch Sprint- und Beinleistungsdaten, eine Richtungswechsel. Welche Studie in welches Teilergebnis einging, ist nicht veröffentlicht; ein Ergebnis ohne sie auch nicht. Die Korrektur zur Arbeit erwähnt sie nicht. Alle 254 Literaturangaben mit PMID geprüft: keine weitere Rücknahme (93 ohne PMID ungeprüft). | **gesperrt**: Yo-Yo IR1, Sprint 20/30 m, Richtungswechsel, Sprung, samt Stufenwerten in Tab. S7. VO2max, 30-15, Yo-Yo IR2, 5/10 m und Kniebeuge: nicht nachweislich betroffen, bis zu einer bereinigten Auswertung **nur Fundstelle** |
| **Yo-Yo-Übersicht** (10.3389/fphys.2018.00870) | IR1-Werte: 0 Abweichungen, Summen stimmen. Fehler nur bei den IR2-Beispielen (rechnen mit dem IR1-Mittel). Die drei Rücknahmen oben erschienen erst ab 2021 und können nicht enthalten sein. | IR1 **mit Auflage** (nur Mittelwertvergleich, ab 16, ab 3 Studien je Zeile); IR2-Veränderungswerte **gesperrt** |
| **Beep-Test Zagreb** (10.1371/journal.pone.0284410) | Aus den Rohdaten des Verlags nachgerechnet: Die Perzentile der Stufen in Tab. 3 stimmen, aber die **n-Spalte ist zwischen Jungen und Mädchen vertauscht**; sie zählt zudem 99 Kinder ohne Testwert mit. Tab. 4 (VO2max): Spalte P95 ist eine Kopie von P5. 7-Jährige über 8-Jährigen steht so in den Rohdaten. Schreibweise der Stufen («2.10») nicht erklärt. | **gesperrt** (beide Tabellen): unklare Einheit und unplausibler Altersverlauf bleiben |
| 30-15 Soldaten (10.1038/s41598-022-20315-3) | Einheit «m/s» bei 17,25 ist unmöglich, gemeint ist km/h | Verlässlichkeit (ICC, CV) **mit Auflage**: Einheitenfehler vermerken |

## 3. Quellenfehler: übrige Tests

| Fall | Prüfung | Entscheid |
|---|---|---|
| **Fehlendes Minuszeichen**, Rückengreiftest w 69 J. P10 = 16,1 (10.1186/s12877-021-02188-9, Zusatzdatei 4) | In der Verlagsdatei selbst so gedruckt. Zwischen P3 −23,0 und P25 −9,5; Nachbaralter −15,7 und −16,7. Gemeint ist sicher −16,1. | **Zelle gesperrt**, übrige Tabelle verwendbar |
| Dieselbe Quelle, Griffkraft m 67 J. P25 = 37,3 | 66 J. 38,5, 68 J. 37,9; geglättete Kurve ließe rund 38,2 erwarten. Wahrscheinlich Druckfehler, nicht beweisbar. | **Zelle gesperrt**, übrige Tabelle verwendbar |
| Polen 65+ (10.1186/s12877-020-01787-2), n | Tabellensummen etwas kleiner als Text (fehlende Messungen nicht erklärt) | **mit Auflage**: n aus der Tabelle; nicht «repräsentativ» nennen |
| **Lesinski, CMJ Jungen 12 J.** (10.1371/journal.pone.0237423) | Rohdaten nachgerechnet: Mittel 25,95 ± 5,64, n = 43, KI 24,3–27,6. Mittel und alle Perzentile stimmen; falsch ist nur die obere KI-Grenze (25,3). CMJ-Perzentile für alle acht Gruppen bis auf 0,3 cm bestätigt. | **CMJ verwendbar**; dieses KI nicht übernehmen; nur optische Messung, 12–15 J. |
| **Lesinski, Drop Jump Jungen 13 J. P50 = 32,4** | Rohdaten ergeben 23,6: Zahlendreher (23,4). Kontaktzeit Jungen 15 J. P80 = 202 nicht monoton. | **beide Zellen gesperrt**; Drop Jump insgesamt nicht übernehmen (wie C11) |
| **Kjær, Griffkraft Männer 58,8 gegen 54,8 kg** | Rohdaten: 54,8 ± 9,5 (n = 375). 58,8 ist der Wert der 30–39-Jährigen, im Text verwechselt. Griffkraft und Sit-and-Reach aus den Rohdaten bestätigt. | **Table 2 verwendbar**, Textwert gesperrt |
| Krichen (10.3390/jfmk11030250) | 378 rekrutiert, 370 eingeschlossen; «Sit-and-Reach» ist Rumpfbeuge im Stehen | Weitsprung und Griffkraft **mit Auflage** (n je Zelle, Nachwuchs-Handball); Sit-and-Reach und einbeiniger Sprung U15 w **gesperrt** |
| Schwiertz (10.1371/journal.pone.0253144) | KI 91,0–82,3 bei P40 = 91,9 im Teilwert Inferolateral (m 14–15) | Composite **verwendbar**; dieses KI gesperrt |
| Koivunen (10.1111/sms.70322) | nur Jahreszahl im Text falsch, n stimmt | **verwendbar** |
| **van den Hoek, Table 3–6** (10.1016/j.jsams.2024.07.005) | Kopf-n Frauen (Kniebeuge/Bankdrücken) vertauscht, Männer-Kniebeuge falsch. Punktwerte monoton; drei fehlerhafte KI in Table 4. | Punktwerte **mit Auflage**: ohne n je Altersgruppe und ohne KI anzeigen; «Wettkampfeinträge», nicht «Personen»; 80+ nicht anbieten |
| van den Hoek, Männer Bankdrücken P90 18–35 | Abstract 1,95, Table 4 1,96 | **1,96** (Tabelle); C19 berichtigen |
| **van den Hoek, S1–S3** | Mindestens fünf falsche Zellen (u. a. 5,66 und 0,14), nur aus einer Datei gelesen | **gesperrt** (ganze Ergänzung) |
| Serie A, VO2peak (10.5114/biolsport.2025.144406) | Gruppe «18–20» heißt im Abstract «≤ 20», Spieler ab 16; Gruppensumme 729 statt 727 | **mit Auflage**: als «bis 20 Jahre» bezeichnen, nicht auf Minderjährige anwenden; nur Laufband, Profis; Positions-n fehlen, daher Positionswerte nicht als Norm |
| Basketball Portugal (10.3389/fspor.2021.629453), CMJ Reifegruppe +2 | Mittel 38,8, P50 33,8; Nachbargruppen 31,7 und 33,6. Vermutlich Druckfehler im Mittel. | Reife-Auswertung CMJ **gesperrt**; Alterstabelle 13–16 J. **mit Auflage** (2 Versuche, Armhaltung offen) |
| Fußball Positionen (10.3390/ijerph19020998, C13 F4) | Text 124, Gruppen 123 | **gesperrt** als Norm: ein Verein, kleine Zellen |
| Standweitsprung MoMo gegen DAFIS | Verschiedene Länder und Kollektive, kein Fehler. MoMo nennt weder Armschwung noch Messpunkt. DAFIS bei Mädchen 16–18 rückläufig (so in der Quelle). | beide **mit Auflage**: nie mitteln, Gruppe nennen; MoMo mit Hinweis auf offene Protokollpunkte |
| Beep-Test DAFIS | 0 Abweichungen, einzelne Perzentile rückläufig | **mit Auflage**: nur volle Stufen; Mädchen 18 J. P5 nicht anzeigen |
| Reliabilität Bogotá (10.1371/journal.pone.0140875) | Methodenteil sagt zweimal, der 20-m-Test sei nur einmal gelaufen worden; Tab. 1 führt zwei Durchgänge | 20-m-Test **gesperrt**; übrige **mit Auflage** (SD der Differenz ist kein SEM) |
| Wingate, stehender Start (10.1371/journal.pone.0114444) | SEM aus SD und ICC nachgerechnet: Mittelleistung rund 20 W statt 12,95; Minimum rund 37 statt 48,38; Ermüdungsindex rund 2,4 statt 9,50 | **alle SEM gesperrt**, auch der im Dossier geführte der Mittelleistung; ICC mit Auflage (7,5 %, stehend) |
| Wingate 10 % (10.3390/sports6020031) | SRD (0,28 W) ist um den Faktor 100 zu klein; 2,77 × SEM = 27,6 W passt zu SRD% 2,69 | SRD absolut **gesperrt**; SEM, VK, SRD% mit Auflage (andere Last als App) |
| Sprint 0–20 m (10.3390/s25072077) | TE und SEM sind verschieden gerechnet (Differenzen gegen SD und ICC), kein Lesefehler. «MDC95» ist 1,96 × SEM, der Faktor √2 fehlt. | MDC95 **gesperrt**; TE und VK mit Auflage (Startsensor am hinteren Bein) |
| Kritische Geschwindigkeit Schwimmen (10.5114/jhk/170882) | Tab. 3: Prozente bei SDC und SWC sind Kopien der 200-m-Zeilen aus Tab. 2; 0,12 von 1,44 m/s wären rund 8 %, nicht 5,13 % | diese Prozentwerte **gesperrt**; TE in m/s mit Auflage (Tests an getrennten Tagen) |
| SJFT Altersgrenze (10.3390/sports7080194) | Quelle: Senioren > 21, Junioren ≤ 21. App: Junioren 18–20, Senioren ab 21. Einundzwanzigjährige stehen damit gegen den Wortlaut bei den Senioren. | **entschieden** (Betreiber, 22.12.2026): genau nach der Quelle, Junioren bis einschliesslich 21, Senioren darüber; Wettkampfklassen getrennt. Umsetzung: [EINBAU.md](../EINBAU.md) |
| Fran, Frauen (10.1186/s40798-018-0156-x) | Quelle nennt 24,5 kg, App 30 kg; ob Druckfehler oder andere Last, nicht klärbar | Frauen **gesperrt**; Männer (43,1 kg) mit Auflage: selbst gemeldet |
| HYROX Stationszeiten (10.3389/fphys.2025.1519240) | Die Einleitung nennt 202/152 kg, der eigene Versuch lief mit 152 kg (m) und 102 kg (w) samt Schlitten, also den Open-Lasten. Die Dossieraussage «höhere Lasten» gilt nur für die Einleitung. | **gesperrt** als Vergleich: n = 11, Laufband |
| Plank USA (10.2478/hukin-2014-0011) | n im Kopf von Tab. 2 vertauscht (Kader 109, Nicht-Kader 361) | **gesperrt** schon wegen der Lizenz |

## 4. Nachzutragen (hier nicht geändert)

1. **Register:** 10.2478/hukin-2014-0117 auf «ungeklärt» setzen; die zwei weiteren hukin-2014-DOI aufnehmen, sie fehlen;
   bei den sieben Fällen aus 1.2 den Beleg eintragen, bei PJMS Version 4.0. In der Spalte Rückzug bei der
   Frauenfußball-Arbeit «enthält drei zurückgezogene Studien» vermerken.
2. **C01:** F5 sperren; Grenzkurven m P3 und w P97 streichen; zwei AMCOHF-Zellen streichen; HUNT3-Korrektur nennen;
   F12 als ungeklärte Lizenz führen.
3. **C13 / `fussball.json`:** §4.5 F1 und die Stufenwerte aus Tab. S7 sperren. Die Zweitlesung Fußball nennt sie «verfügbar»;
   dieser Entscheid geht vor.
4. **C02:** SEM aus 10.1371/journal.pone.0114444 streichen. **C12:** zwei Zellen ausschließen.
   **C19:** 1,95 → 1,96; HYROX-Aussage berichtigen.
5. **App:** Geprüft wurde nur, ob die DOI in `src/data` vorkommen. HUNT3, AMCOHF, LowLands, Zagreb und die
   Frauenfußball-Arbeit kommen nicht vor. Die SJFT-Altersgrenze ist entschieden (Tabelle oben).

## 5. Grenzen

- Verlagsseiten von J Hum Kinet, BMJ und Cureus waren nicht abrufbar; dort stützt sich der Entscheid auf den Lizenztext
  im PMC-Volltext, Crossref, OpenAlex und DOAJ. Niemand wurde kontaktiert.
- Rohdaten nachgerechnet: nur Zagreb, Lesinski (CMJ, Drop Jump) und Kjær. Bei allen anderen stützt sich das Urteil auf
  innere Stimmigkeit oder Nachrechnen aus Tabellenwerten.
- Aus den Zweitlesungen übernommen, hier nicht erneut am Original gelesen: van den Hoek, Polen 65+, Krichen, Koivunen,
  MoMo, DAFIS, Yo-Yo-Übersicht, Fußball Positionen, Serie A.
- Nicht behandelt: reine Protokollabweichungen ohne Quellenfehler, Fehler in App-Texten (siehe Dossiers §6), C20 und C21.
