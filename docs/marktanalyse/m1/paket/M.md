# Paket M – Red-Team, Risiken, Entscheidungsfragen

Stand: 21.12.2026 · Auftrag M1, Paket M · Branch `research/kydon-marktanalyse-m1` (Basis: Stand `ffba1bd`)
Quellenregister: `docs/marktanalyse/m1/quellen/M.csv`
Dieses Paket verändert keinen Produktcode, keine anderen Paketdateien, `STATUS.md` und `README.md` nicht. Es trifft keine Betreiberentscheidung; die Entscheidungsfragen in Abschnitt 5 sind Vorlagen für den Betreiber.

**Grundlage.** Gelesen wurden die Pakete A bis H (nur lesend), Paket I (Zielgruppen, Stand des Branches) sowie aus dem Branch `kydon-redesign`: `docs/produktdoktrin.md` (Stand 4.10.2026 mit Nachtrag 1) und `docs/r13/entscheidungen-2026-12-21.md`; zusätzlich ein Auszug aus `docs/r13/status.md` (Zeile R13-P). Nicht gelesen in diesem Lauf: `docs/offen.md`, `docs/prd.md`, `docs/rechtspruefung-art9-mdr.md`, `docs/preise.md` und Paket K. Wo M sich auf sie beruft, steht das Wissen aus den Paketen A bis I.

**Keine neuen Abrufe.** In Paket M wurden keine Webseiten, keine Datensätze und keine Dienste abgerufen. Keine Konten, keine Kontaktaufnahme.

**Lesehilfe.**
- Stufen nach `README.md`: A Primärquelle/Studie · B unabhängige Marktdaten · C Sekundärquelle · D Herstellerangabe/Einzelmeinung · E eigene Einschätzung oder Hochrechnung · **U** unbekannt bzw. nicht belegt.
- Eintrittswahrscheinlichkeit und Wirkung im Risikoregister sind **qualitative Einschätzungen (Stufe E)**. Es gibt keine Prozentwerte und keine neuen Euro-Werte. Zahlen, die vorkommen, stammen aus den Paketen und sind dort belegt.
- Zitierweise: `A §4.2` = Paket A, Abschnitt 4.2; `H-S07` = Quelle S07 im Register von Paket H; `R13` = Repo-Dokumente aus `kydon-redesign`.

---

## 0. Kurzfassung: die fünf wichtigsten Befunde

1. **Die Annahme, dass die Kamerazählung ein Kaufgrund ist, ist der erste Bruchpunkt.** Die Funktion ist bei mehreren kostenlosen Apps Standard (`D2 §1, T08, T09`). In der Beschwerdestichprobe kommt Kamerazählung in 2 von 90 Einträgen vor (`F §4`). Eine Nachfrage nach Filmen beim Training ist nicht belegt (`G §1`). Der Kaufgrund fehlt also in den Daten, nicht nur in den Zahlen.
2. **Die einzige Genauigkeitszahl der Kamerazählung ist für eine Kaufaussage ungeeignet.** Die Kreuzheben-Regel zählt in 78,6 % (103 von 131 Entwicklungsvideos) genau eine Wiederholung. Eine Regel, die immer «1» ausgibt, träfe 100 % (`A §4.2`, `R13-P`). Am Telefon wurde nie gemessen (`A §4.7`). Die Zielwerte der Aufgabe (unter 5, 2 und 1 % Fehlzählung) sind nicht erreicht (`A §4.4`).
3. **Der Auslieferungsbau steht im Widerspruch zu den eigenen verbindlichen Regeln.** Der Trainingsbereich ist im Build auf `preview` gestellt, während 37 Methodenregeln ungeprüft sind (`A §2, §7.1`). Die Gesundheitsmodule sind erreichbar, obwohl die Doktrin (§25) sie vorläufig zurückstellt (`A G01–G07`). Die Landingpage verkauft einen Termin-Pass für 69 €, der nicht gebaut ist (`A Z05`, Matrix-Zustand 0).
4. **Das Geschäftsmodell trägt mit den vorhandenen Annahmen nicht.** Das Realistisch-Szenario ergibt im Monat 60 ein Ergebnis von −2.653 € und einen Liquiditätsbedarf von rund 175.000 €. Der CAC liegt bei rund 365 € gegenüber einem LTV von rund 90 € (`H §3`). Alle Szenario-Werte sind Platzhalter. Die Konversion ist der stärkste Hebel und unbekannt (`H §3`, `I §3.3`).
5. **Der Start ist rechtlich nicht vorbereitet, und das Risiko liegt bei Betreiber und Juristen.** Das Impressum hat leere Betreiberfelder (`A R02`). Die Art.-9-Frage ist offen (`A G01`). Dritte im Bild beim Filmen im Studio sind ungeprüft (`G §2`). Die Modellrechte sind nicht inventarisiert, und ViTPose+ ist bereits ausgeschlossen (`R13 Entscheidungen §4`). Bei den Abos sind Verlängerung ohne Erinnerung und Erstattung die größten Beschwerdethemen (`F §4`).

---

## 1. Was muss wahr sein? Die Geschäftsannahmen

Jede Zeile ist eine Annahme, die das Geschäftsmodell voraussetzt. Der Belegstand ist der Stand aus den Paketen.

| Nr. | Annahme | Was muss wahr sein | Belegstand heute | Quelle | Bricht bei |
|---|---|---|---|---|---|
| A1 | Zielgruppe ist groß genug | Es gibt in DE/DACH genug Krafttrainierende oder ambitionierte Athleten, die Verlauf und Analyse nutzen würden | **U**. Studio-Mitglieder (12,4 Mio.) sind nur ein Stellvertreter. Krafttrainierende in DE: U | `B09, B10, I §2, §5` | Zielgruppe in Zahlen nicht belegt |
| A2 | Kamerazählung ist Kaufgrund | Nutzer wählen KYDON wegen Zählung und Bewegungsanalyse, nicht trotz ihr | **U**. Kostenlose Konkurrenz vorhanden. Kamera in 2 von 90 Beschwerden | `D2 T08, T09, F §4, G §1` | **erster Bruch** (Abschnitt 1.1) |
| A3 | Zählung ist genau genug | Die Fehlzählung im Alltag ist klein genug, dass Nutzer dem Ergebnis vertrauen | Telefon nie gemessen. Entwicklungsdaten 78,6 %. Negativbeispiele: 33 von 311 mit mindestens einer Zählung (10,6 %) | `A §4.2–4.7` | hoch wahrscheinlich bei Alltagsbetrieb |
| A4 | Sprung- und Laufmessung sind gültig | M25 (Sprunghöhe) und A01 (Lauf) liefern Werte, die einer Referenz entsprechen | KYDON-Funktionen nur synthetisch geprüft (Stufe 3 von 6). Literatur gilt für andere Apps | `A §4.6, §5; G §3` | Gefahr der Übertragung fremder Belege (R19) |
| A5 | Preisrahmen wird bezahlt | Plus 49 € und Pro 99 € im Jahr werden von genug Nutzern gezahlt | Nur Preisspanne belegt. Nachfrage **U** | `H §1.5, I §3, §4` | Preisrahmen bleibt Hypothese |
| A6 | Konversion Gratis → Abo | Genug zahlende Nutzer (Break-even ohne Marketing rund 176, mit 2.500 €/Monat rund 734) | **U** bei allen Anbietern | `H §3, I §3.3` | stärkster Hebel laut Sensitivität |
| A7 | Gewinnung ist bezahlbar | Die Kosten je Nutzer bleiben unter dem Deckungsbeitrag | CAC rund 365 € gegen LTV rund 90 € (Annahmen) | `H §3` | Bruch bei jedem bezahlten Kanal |
| A8 | Plattform trägt | Web/PWA reicht, Store-Gebühren sind tragbar, Brustgurt und Push funktionieren auf den Zielgeräten | Android-Mehrheit nur über Web-Messung (schwankt 55–72 %). iPhone-Brustgurt nicht belegt. Push nicht am Gerät geprüft | `B26, A W10, U01, X06` | Plattformentscheidung auf schwacher Basis |
| A9 | Konto und Abgleich laufen | Konto ist Pflicht, Sync läuft zuverlässig über mehrere Geräte | Nur gegen Nachbau geprüft. Betriebsprüfung ausstehend | `A S01–S03, C12, T18` | Bruch beim ersten Datenverlust |
| A10 | Rechtlich startbar | Impressum, Rechtstexte, Art. 9, AVV und Preisangaben sind geklärt | Impressum leer. Rechtstexte nur DE/EN, nicht anwaltlich geprüft. Art. 9 offen | `A R01, R02, C19; G01` | Start nicht zulässig oder nicht sauber |
| A11 | Trainingsplanung ist Nutzen | Nutzer kaufen KYDON wegen Plänen | Plan-Qualität nennt 21 % der Beschwerden über Wettbewerber, nicht über KYDON. Plan-Regeln ungeprüft. Doktrin verlangt Nachtrag-Bedingungen | `F §4; A T02; Doktrin §2.2, §45; Nachtrag 1` | Konflikt mit eigener Doktrin |
| A12 | Kostenstruktur trägt | Fixkosten, Modelllizenzen, Personal und Hosting sind vollständig erfasst | Fixkosten 790 €/Monat als Platzhalter. Modelllizenzen, Personal und Hosting auf 0 bzw. U | `H §4, §5` | Liquiditätsbedarf nicht gedeckt |

### 1.1 Welche Annahme bricht zuerst?

**Antwort: A2, die Kamerazählung als Kaufgrund.** Die Begründung aus dem Material:

- **Die Funktion ist austauschbar.** Mehrere kostenlose Apps zählen Wiederholungen und geben Formfeedback (GymCam, Form Coach, Sency; `D2 T03, T09`, Store-Angaben `S04, S07, S16`). Ein Teil der Anbieter nennt Genauigkeit nur als Marketing (`D2 §5`).
- **Der Schmerz ist in den Daten nicht sichtbar.** Die Beschwerdestichprobe nennt Kamerazählung in 2 von 90 Einträgen. Die Quellen, in denen Kamerathemen am ehesten stehen (Reddit, Google Play, Peloton-Foren), waren nicht erreichbar (`F §2, §9`).
- **Der Nachweis, den KYDON als Unterschied bräuchte, fehlt.** Die einzige unabhängige Smartphone-VBT-Studie zeigt starke Unterschiede zwischen Apps. Eine Kamera-Endkunden-App hat keine unabhängige Genauigkeitsangabe (`D2 §5`). KYDON hat selbst keine Telefonmessung (`A §4.7`).
- **Gegenargument, nicht belegt:** Die Zählung könnte die Bindung stärken (Protokoll ohne Tippen), nicht den Kauf. Dafür gibt es in den Paketen keinen Befund (`G §8`: Hypothese).

Folge: Wenn A2 bricht, verlieren Paket G, die Kamera-Verkaufsargumente und ein Teil der Preislogik ihre Grundlage. Der zweite Bruch ist A6 (Konversion), der dritte A10 (Rechtsstart).

---

## 2. Red-Team: Angriffe auf die Annahmen

Jeder Angriff nennt den stärksten Gegenbeleg im Material. Die Spalte „Status" zeigt, ob der Angriff im Repo bereits zutrifft.

| Nr. | Angriff (aus Sicht eines kritischen Prüfers) | Stärkster Beleg | Status |
|---|---|---|---|
| T1 | „Ihr zählt Wiederholungen, die jede kostenlose App zählt." | `D2 T08, T09`; Kern-Funktion laut Store kostenlos | trifft zu |
| T2 | „Ihr habt nie auf einem Telefon gemessen." | `A §4.7`; `R13-P`: „nie an einem echten Pixel gelaufen" | trifft zu |
| T3 | „Eure 78,6 % sind eine Quote, die eine Regel mit ‚immer 1' ebenfalls erreicht." | `A §4.2` (Vorbehalt des Autors); `R13-P`: Konstante 1 trifft 100 % | trifft zu (Eigenkritik im Repo) |
| T4 | „Ihr zitiert Validierungen fremder Apps als eure eigene." | `G §9` Punkt 8: Autoren der My-Jump-Lab-Studien nach Eigenkenntnis mit der App verbunden. `A M25`: nur synthetisch | Gefahr, wenn die Sprung-Funktion beworben wird |
| T5 | „Qwik VBT ist die einzige Smartphone-App mit guten Werten in einer unabhängigen Studie. Ihr habt nichts dergleichen." | `D2 T13` (PLoS One 2024, 20 Athleten, 589 Wiederholungen) | trifft zu, wenn VBT beworben wird |
| T6 | „Ihr verkauft, was nicht existiert." | `A Z05` (Termin-Pass 69 €, Matrix-Zustand 0), `A Z07` (Konversionshinweis mit Perzentil-Versprechen, nicht gebaut) | trifft zu (Landingpage laut `A`) |
| T7 | „Eure Doktrin verbietet Trainingspläne, und ihr zeigt sie in der Vorschau für alle." | `Doktrin §2.2, §45`; `Nachtrag 1` Regel 4; `A §2, §7.1` (`netlify.toml` preview, `.env.example` verbietet es) | trifft zu |
| T8 | „Ihr sammelt Gesundheitsdaten ohne Entscheidung." | `A G01–G07` (IM PRODUKT NUTZBAR, Art. 9 offen); `Doktrin §25` (vorläufig zurückstellen, Voraussetzungen 1–6) | trifft zu |
| T9 | „Eure Marktgröße sind Mitgliederzahlen." | `B09`; `I §2`: Mitglieder ist kein Zielgruppenmaß | trifft zu, wenn Zahlen in Deck oder Plan gehen |
| T10 | „Euer eigenes Modell ist negativ." | `H §3`: Realistisch −2.653 € (Monat 60), Liquiditätsbedarf 175.014 € | trifft zu (mit Platzhaltern) |
| T11 | „Eure Stichproben sind zu klein für eine Marktaussage." | `F` 90 statt 300; `E` 18 statt 30 Apps; `D1` 66 statt 100; `D2` 76 statt 100; `C` keine Abopreise | trifft zu (in den Paketen selbst ausgewiesen) |
| T12 | „Ihr filmt im Studio Menschen, die nicht zugestimmt haben." | `G §2`: Dritte im Bild als größtes Rechtsrisiko; Hausordnungen nicht ausgewertet | ungeprüft |
| T13 | „Euer Konto ist Pflicht, aber der Zugang zum Passwort ist nicht zu Ende gebaut." | `A K03`: kein Oberflächenweg zum Setzen eines neuen Passworts | trifft zu |

**Stärkste Gegenargumente, die man ernst nehmen sollte (ohne Wertung):**
- Der Nutzen der Doktrin (Quelle, Messfehler, „keine Aussage ohne Quelle") ist ein echter Unterschied, wenn er nicht nur Text ist. Die Repo-Dokumentation hält das bereits ein (`A §4`, Zustands-Angaben mit Stufe).
- Die Mitgliederzahlen zeigen ein großes Umfeld (`B09`). Das stützt die Existenz des Umfelds, nicht den Umsatz.
- Die Nische Kamera-Validierung ist laut `D2 §5` unbesetzt. Ob Nutzer dafür zahlen, ist U (`I §5`).

---

## 3. Risikoregister

**Skalen (Stufe E, qualitativ):**
- **Eintritt:** *bereits eingetreten* (laut Paketen im Repo vorhanden) · *hoch* (belegte Ursache, keine Gegenmaßnahme sichtbar) · *mittel* (Ursache plausibel, nicht belegt) · *gering* · *U* (nicht einschätzbar).
- **Wirkung:** *hoch* (Vertrauen, Recht, Gesundheit oder Liquidität betroffen) · *mittel* · *gering*.
- **Entscheidung** verweist auf die Frage in Abschnitt 5 (D01 bis D15).

| ID | Risiko | Ursache und Beleg | Eintritt | Wirkung | Maßnahme (Vorschlag) | Entscheidung |
|---|---|---|---|---|---|---|
| R01 | Kamerazählung hat keinen Kaufgrund | A2; `D2 T08, T09`; `F §4`; `G §1`; `I §5` | hoch | hoch | Kamera nicht als Hauptversprechen. Nutzen-Nachweis nur mit Betreiberfreigabe | D03 |
| R02 | Fehlzählung im Alltag, Vertrauensverlust | Mehrfachsätze: 34 % unterzählt (Marker, `A §4.4`); Negativbeispiele 10,6 % (`A §4.4`); Telefon nie gemessen (`A §4.7`) | hoch | hoch | Zählung nur als Vorschlag mit Korrektur; keine Genauigkeitsaussage; Telefonmessung vor Start | D03 |
| R03 | Werbung über den Stand hinaus | Termin-Pass 69 € verkauft, nicht gebaut (`A Z05`); Konversionshinweis mit Perzentil-Versprechen (`A Z07`); Werbesprache wie „validiert" ist für KYDON nicht gedeckt (`A §4`, `A §5`) | bereits eingetreten (Landingpage laut `A Z05`) | hoch | Verkauf sofort aussetzen. Werbetexte gegen Matrix prüfen | D04 |
| R04 | Ungeprüfte Trainingsregeln im Produktionsbau | `netlify.toml` preview; 37 von 37 Regeln DRAFT_UNREVIEWED (`A §2, §5`); `.env.example` verbietet es | bereits eingetreten | hoch | Trainingsbereich für Produktion aus oder Regeln erst prüfen | D01 |
| R05 | Gesundheitsmodule ohne Entscheidung | G01–G07 erreichbar; Doktrin §25 „vorläufig zurückstellen"; Art. 9 offen (`A G01`) | bereits eingetreten | hoch | G02, G03, G05 ausblenden bis Entscheidung; Einwilligung prüfen | D02 |
| R06 | Gewichtsklassen-Hinweise (Gewichtmachen-Risiko) | N05 Kampfsport-Hinweise zur Gewichtsklasse (EXPERIMENTELL, `A N05`); Doktrin §24 und §45 schließen Weight-Cut und Weight-Class Management aus | mittel (Hinweis frei, Schranke Pro ohne Wirkung, da Billing aus) | hoch | N05 streichen, bis Doktrin geklärt ist | D02 |
| R07 | Abo-Beschwerden: Verlängerung, Kündigung, Erstattung | F: Kündigung 38 %, Erstattung 29 %, Kundenservice 42 %; Einzelbericht 109 € Verlängerung ohne Erinnerung (`D1 4.7`, C) | hoch (sobald Abo aktiv) | hoch | Abo erst nach Rechtsprüfung der Verlängerungs- und Kündigungsregeln; Erinnerung und einfache Kündigung im Produkt | D05, D08 |
| R08 | Konversion zu niedrig | Realistisch: 1 % gegen 7 % ändert Zahler nach 36 Monaten von 35 auf 248 (`H §3`); Konversion **U** (`I §3.3`) | hoch (Modell negativ) | hoch | Erst Konversion messen (Gratis-Nutzung, ohne Bezahlung), dann Preis | D06 |
| R09 | Bezahltes Marketing vernichtet Wert | CAC rund 365 €, LTV rund 90 €, LTV/CAC 0,25, Amortisation rund 81 Monate (`H §3`) | hoch (bei Annahmen) | hoch | Kein bezahltes Marketing vor Konversionsmessung | D07 |
| R10 | Zielgruppe überschätzt | Mitglieder ≠ Krafttrainierende (`B09`, `I §2`); Vereins-Mitgliedschaften sind Mehrfachzählungen (`B19`) | hoch | hoch | Keine Mitgliederzahl als Zielgröße; Planung mit U | D12 |
| R11 | Preisrahmen ungetestet | Plus 49 €/Pro 99 € (Repo, Stand 25.09.2026, `H-S09`); Monatsannahmen 4,99/9,99 € sind Hypothese (`H §6`) | mittel | mittel | Preis als Hypothese führen, nicht als Angebot bewerben | D06 |
| R12 | Store-Gebühren und Abhängigkeit | Apple 30 % Jahr 1, 15 % danach; Google 15 % (`H §2`); Google-Schwelle nicht eindeutig | hoch (bei Store-Verkauf) | mittel | Web-Zahlung als Option prüfen; Gebühren in Preis einrechnen | D13 |
| R13 | Plattformentscheidung auf Web-Messung | Android 55–72 % nach Monat (Web-Traffic, `B26`); keine Befragung | mittel | mittel | Keine OS-Entscheidung allein auf Web-Traffic | D13 |
| R14 | iPhone-Versprechen ohne Beleg | Brustgurt auf iPhone erst mit nativer Fassung (`A §6`, X06 GEPLANT); Push am Gerät nicht belegt (`A U01`) | hoch (wenn so beworben) | mittel | Kein iPhone-Brustgurt-Versprechen | D13 |
| R15 | Filmen im Studio: Dritte im Bild, Hausordnung | `G §1, §2`: Filmen als Störung und Privatsphäre-Frage; VAE-Umfrage 61 % für Verbot (D, nicht geprüft); Hausordnungen nicht ausgewertet | mittel | hoch (Nutzung im Studio bricht) | Hinweis an Nutzer; Verarbeitung ohne Speicherung (D11) | D11 |
| R16 | Vertrauen in Videoverarbeitung | Pose-Erkennung lokal, kein Video-Upload im geprüften Code (`A §6`); für den Teilwiederholungsschutz gefordert ist lokale Speicherung ohne Videoaufbewahrung (`R13 Entscheidungen §3`) | gering (bei Einhaltung) | hoch | Schriftliche Zusage im Produkt nur nach Code-Prüfung | D11 |
| R17 | Modellrechte ungeklärt | MediaPipe, MoveNet, RTMPose als Komponenten (`D2 #79`, Lizenz nicht geprüft); ViTPose+ ausgeschlossen (`R13 Entscheidungen §4`); Modelldateien in `public/models` (`A §5`) | U | hoch (Entfernen, Neubau) | Inventar: Herkunft, Version, Prüfsumme, Lizenz; unklare aus dem Build nehmen | D09 |
| R18 | Validierungsnarrativ kontaminiert | Testgruppen gesperrt (`A §4.2`); Zugriffsstatus der H-Läufe nicht nachweisbar (`R13 Entscheidungen §10`); Testgruppe nicht unabhängig, wenn Entwicklungsdaten genutzt wurden | mittel | hoch (Glaubwürdigkeit ist Markenkern, `Doktrin §3`) | Gesperrte Gruppen nicht öffnen; Ergebnisse kennzeichnen (D15) | D15 |
| R19 | Fremde Belege als eigene Belege | Sprunghöhe „belegt" für Smartphone-Apps allgemein (`G §3`), KYDON M25 nur synthetisch (`A §3`) | mittel | mittel | Belege je Produkt trennen; keine Übertragung | D03 |
| R20 | VBT-Vergleich verloren | Qwik VBT Referenz (`D2 T13`); A02 Geschwindigkeit in m/s nur Vorschau, nicht gegen Linearwegaufnehmer geprüft (`A §5`) | hoch (wenn VBT beworben) | mittel | VBT nicht als Kaufgrund führen, bis geprüft | D03 |
| R21 | Konto, Sync, Teams, Push nicht im Betrieb geprüft | Nur gegen Nachbau (`A S01–S03, C12, T18, U01`); Datenverlust ist ein Beschwerdethema (`F §4`: 4 % insgesamt, 3 von 4 bei Trainerize) | hoch (bei Launch ohne Prüfung) | hoch | Betriebsprüfung mit zwei echten Konten vor Launch (`A §3`) | D08 |
| R22 | Kontolebenszyklus unvollständig | K03 kein Setzen eines neuen Passworts; K05 Löschweg ohne Oberflächenprüfung; S06 Offline-Durchlauf nur Mockup (`A K03, K05, S06`) | mittel | mittel bis hoch (Löschrecht) | Lösch- und Passwortweg testen; Juristen zu Löschung | D08 |
| R23 | Minderjährige ohne Klärung | Einwilligung betreuter Athleten (C04, „App gibt keine Rechtsberatung"); Gesundheitsschicht ab 18 (G01); Trainer-Freigaben (G05); Store-Altersfreigaben reichen von 4+ bis 18+ (`E §2`) | mittel (abhängig von Nutzung) | hoch | Keine Minderjährigen-Konten bis Prüfung (D10) | D10 |
| R24 | Kostenbasis ist Platzhalter | Fixkosten 790 €/Monat; Modelllizenzen 0; Personal 0; Hosting U; Rechtsprüfung 1.500 € Platzhalter (`H §4, §5`) | hoch | hoch | Kostenpositionen mit Angeboten belegen, bevor Entscheidung | D07 |
| R25 | Pflichtangaben fehlen beim Start | Impressum leer (`A R02`, Stufe 2); Rechtstexte nur DE/EN (`A R01`); AVV-Text ohne Prüfung (`A C19`); Datenschutzerklärung für Brustgurt fehlt (`A §6`) | hoch (bei öffentlichem Start) | hoch | Pflichtangaben vor jeder öffentlichen Freischaltung | D08 |
| R26 | Konsolidierung der Anbieter | VALD übernimmt GymAware (08/2026) und BridgeAthletic; Garmin übernimmt TrainingPeaks und TrainHeroic (22.07.2026); Sword kauft Kaia Health (`D2 §1.4`, `S31, S46, S53`) | hoch (belegt) | mittel | Abgrenzung auf Konto- und Analysenutzen, nicht auf Hardware | D12 |
| R27 | Marktaussage über die Stichprobe hinaus | F 90 statt 300 Beiträge; E 18 statt 30 Apps; D1 66 und D2 76 statt 100; Reddit, Google Play, Foren nicht erreicht; keine Abopreise je Markt (`C §0`) | hoch | hoch | Keine Markt-Schlussfolgerung über die Stichprobe; Lücken als Lücken führen | D12 |
| R28 | Extraktion ohne Gegenprüfung | `F §2`: Hilfsmodell-Extraktion, Stufe D; Sprachkonflikt bei Freeletics (21 DE unsicher); Seite mit Anweisung im Text (`F §2`, nicht befolgt) | mittel | mittel | Stichprobenprüfung (10 %) vor Auswertung (`F §10`) | D15 |
| R29 | Gerät und Leistung nicht gemessen | Telefonmessung nie (`A §4.7`); Android-Schwachgeräte nicht gemessen (`A X04`); Analyse 72–135 ms je Bild nur am Entwicklungsrechner (`A §4.7`) | mittel bis hoch | hoch (Zählung unbrauchbar bei Last) | Messung am Zielgerät nach Prüfplan (`R13 Entscheidungen §9`) | D03 |
| R30 | Vergleich mit Wettbewerberpreisen | Preise aus Suchauszügen und Snippets (Stufe C/D, `D1 §1`, `H §1.2`); Vergleich in Werbung oder Landingpage würde Wettbewerber zitieren | mittel (wenn genutzt) | mittel | Keine Preisvergleiche in Werbung ohne Primärbeleg und Rechtsprüfung | D08 |
| R31 | Fitbit-Schnittstelle endet | Google-Auszug: Fitbit Web APIs ab 30.10.2026 nicht mehr (`D2 §1.7, S60`, Auszug, nicht vollständig gelesen). KYDON hat keinen Wearable-Client (`A X07`) | gering (direkt) | gering | Nur als Hinweis für Paket N und Marktbeobachtung | – |
| R32 | Zusammensetzung der Marktdaten kann Doppelzählungen enthalten | Deloitte und DSSV sind dieselbe Erhebung (`B §7`); B vergibt zweimal Stufe B | mittel | gering bis mittel | Vor Nutzung immer nur eine Quelle je Erhebung zählen | D12 |

**Summe:** 32 Risiken. Davon bereits eingetreten (laut Repo-Stand): R03, R04, R05. Hoher Eintritt und hohe Wirkung: R01, R02, R07, R08, R09, R21, R24, R25, R27.

---

## 4. Rechtliche Hinweise für Juristen

Dies ist **keine Rechtsberatung**. Die Liste sammelt, was die Pakete an rechtlich relevanten Stellen gefunden haben, und formuliert Fragen. Die Stufe folgt der Quelle.

| Nr. | Thema | Befund aus dem Material | Frage an Juristen | Quelle |
|---|---|---|---|---|
| L01 | Videos und Dritte im Bild | Nutzer filmen im Studio; Dritte im Bild; EuGH C-212/13 (Ryneš) zur Haushaltsausnahme, Auslegung nicht im Volltext geprüft; EDPB-Leitlinie 3/2019 nur über Zusammenfassung; DSGVO-Wortlaut im Abruf nicht bestätigt | Gilt die Haushaltsausnahme für Aufnahmen im Studio? Wer ist Verantwortlicher, wenn die App lokal verarbeitet? Reicht ein Hinweis an Nutzer? | `G-40, G-41, G-42, G-43` (Stufe A, Auszug/Ungeprüft) |
| L02 | Gesundheitsdaten (Art. 9 DSGVO) | Laborwerte, Symptome, Zyklus, Medikation (G02); Fortschrittsfotos (G03); Gelenkwinkel als mögliche Gesundheitsdaten offen; Kanzlei-Blog als einzige Quelle (C) | Welche Verarbeitung fällt unter Art. 9? Genügt eine Einwilligung je Kategorie? Ist eine Funktion eine Medizinprodukt-Abgrenzung (MDR)? | `G-44` (C); `A G01`; Doktrin §25 Voraussetzungen 1–6 |
| L03 | Modelllizenzen | Pose-Modelle als Komponenten (MediaPipe, MoveNet, RTMPose), Lizenz nicht geprüft; ViTPose+ ausgeschlossen; bereits geladene Modelle mit ungeklärten Rechten sollen aus dem Produktivbau (`R13 Entscheidungen §4`) | Lizenzen je Modellversion; Zulässigkeit im Client-Bundle und in der PWA; Umgang mit Modellen, die schon geladen wurden | `D2 #79`; `R13 Entscheidungen §4` |
| L04 | Preise, Abo, Verlängerung | Verlängerung ohne Erinnerung und schwierige Kündigung sind häufigste Abo-Beschwerden (F §4); Einzelbericht 109 € (D1 4.7); Termin-Pass 69 € ohne Bauwerk (A Z05) | Preisangabepflichten; Regeln zu automatischer Verlängerung und Kündigung (EU/DE); Widerruf bei digitalen Inhalten; Behandlung bereits angebotener, nicht gelieferter Leistungen | `F §4`; `A Z05`; `D1 4.7` |
| L05 | Werbeaussagen | „validiert", „Genauigkeit", Vergleich mit Wettbewerbern (Preise aus Snippets, Stufe C/D); Kamera-Genauigkeit ohne Beleg | Irreführungsgefahr; vergleichende Werbung; gesundheitsbezogene Aussagen | `D1 §1`; `D2 §5`; `A §4` |
| L06 | Minderjährige | Einwilligung betreuter Athleten (C04); Trainer legt Athleten an (P02); Gesundheitsschicht ab 18 (G01); Store-Altersfreigaben 4+ bis 18+ (E) | Zulässigkeit von Konten Minderjähriger; Einwilligung durch Erziehungsberechtigte; Rolle des Trainers | `A C04, P02, G01`; `E §2` |
| L07 | Impressum und Pflichtangaben | Betreiberfelder leer (`src/data/operator.ts`, Matrix R02); Rechtstexte nur DE/EN (R01); Datenschutzerklärung für Brustgurt fehlt | Vollständigkeit vor öffentlicher Freischaltung; Sprachfassungen der Pflichtangaben | `A R01, R02; §6` |
| L08 | Steuer und Gebühren | EU-B2C-Umsatzsteuer, 10.000-€-Schwelle, OSS-Meldung (`H-S05`); Rückerstattungen nicht recherchiert (`H §2`); Store-Gebühren (`H-S01–S03`) | USt-Regime für digitale Leistungen; Behandlung von Rückerstattungen und Chargebacks | `H-S05`; `H §2, §5` |
| L09 | Kontolöschung | Löschweg nur statisch geprüft (`A K05`); Passwort-Neusetzung fehlt (`A K03`) | Löschung und Aufbewahrung von Sicherungen und Abgleichsdaten | `A K03, K05` |
| L10 | Auftragsverarbeitung und Dienste | Supabase (Konto, Sync); Stripe (EWR-Sätze, `H-S04`); Open Food Facts (ODbL, `A N02`); Sprachmodell-Umformulierung mit Einwilligung (`A H06`, Server beim Inhaber); Web-Push | AVV-Pflicht je Dienst; Datenübermittlung in Drittländer; Lizenzhinweise (ODbL) | `A C19, H06, N02`; `H-S04` |
| L11 | Haftung für Trainingsvorschläge | Trainingsvorschau aus ungeprüften Regeln (`A T02, T03`); Fuel-Hinweise mit niedriger Evidenz (`A N05`) | Haftung bei Vorschlägen aus nicht freigegebenen Regeln; Wirksamkeit von Vorschau-Kennzeichnung und Hinweisen | `A T02, T03, N05` |

---

## 5. Entscheidungsfragen an den Betreiber (gebündelt)

Jede Frage nennt Optionen, eine Empfehlung und die Folgen. **M entscheidet nichts.** Die Dringlichkeit ist „vor Start" (Aufschub nur mit Risiko), „vor Bezahlung" oder „später".

### Bündel A: Was darf öffentlich laufen

**D01 · Trainingsvorschau im Produktionsbau** · vor Start
- Optionen: (a) Trainingsbereich im Produktionsbau ausschalten · (b) Vorschau belassen, Kennzeichnung je Ansicht prüfen · (c) Regeln erst gegenlesen lassen (Name und Datum im Register, Doktrin Nachtrag 1 Regel 4), dann öffnen.
- Empfehlung: **(a) sofort, (c) als Ziel.** Begründung: `.env.example` sagt „Produktiv nie auf preview, solange Regeln ungeprüft sind"; alle 37 Regeln sind ungeprüft (`A §7.1`).
- Folgen: Der Trainingsbereich ist für Nutzer vorübergehend nicht sichtbar. Die Umschaltung nicht an einem Testtag (CLAUDE.md, Regel 8).
- Zuständig: Betreiber, fachkundige Prüfperson (Sportwissenschaft oder Trainer).

**D02 · Gesundheits- und Gewichtsbereich** · vor Start
- Optionen: (a) G02, G03 und G05 im Produktionsbau ausblenden, bis die Art.-9- und MDR-Frage entschieden ist · (b) belassen, nur mit Einwilligung und Altersgrenze 18 · (c) nur G01 (Einwilligung je Kategorie) belassen.
- Empfehlung: **(a)** für G02, G03, G05; **N05 (Gewichtsklassen-Hinweise) streichen.** Begründung: Doktrin §25 („vorläufig zurückstellen") und §24/§45 (Weight-Cut, Weight-Class Management nicht bauen).
- Folgen: Der Zugriff endet, die Bestandsdaten bleiben erhalten (Export, `A V11`). Die Doktrin-Voraussetzungen 1 bis 6 werden zur Grundlage.
- Zuständig: Betreiber, Juristen.

**D03 · Aussagen über Kamera, Sprung und VBT** · vor Start
- Optionen: (a) nur „Vorschlag, bitte korrigieren", keine Genauigkeitszahl · (b) die Entwicklungsdaten-Zahl (78,6 %) zeigen · (c) erst nach Telefonmessung eine Zahl mit Bedingungen.
- Empfehlung: **(a) jetzt, (c) vor jeder Zahl.** (b) nicht, weil die Zahl auf Entwicklungsdaten beruht, die Kreuzheben-Regel mit „immer 1" ebenfalls 100 % erreicht und Mehrfachsätze und Negativbeispiele nicht geprüft sind (`A §4`).
- Folgen: Weniger Werbewirkung. Eine Messung am Zielgerät nach `R13 Entscheidungen §9` ist die Voraussetzung.
- Zuständig: Betreiber, Entwicklung.

**D04 · Termin-Pass (69 €) und Zielwert-Hinweis** · vor Start
- Optionen: (a) Verkauf und Landingpage-Eintrag sofort aussetzen · (b) erst bauen, dann verkaufen · (c) Vorverkauf mit Rückzahlungsangebot.
- Empfehlung: **(a) sofort.** Ob bereits Käufe stattfanden, ist U und muss geprüft werden; Juristen beurteilen Folgen (L04).
- Folgen: Kein Umsatz aus dem Termin-Pass bis zur Umsetzung. Konversionshinweis „Zielwerte deines Einstellungstests" (Z07) ebenfalls nicht verwenden, bis Perzentil-Schranke durchgesetzt ist.
- Zuständig: Betreiber.

### Bündel B: Geld

**D05 · Bezahlschranke und Stripe** · vor Bezahlung
- Optionen: (a) `VITE_BILLING` aus lassen, Start kostenlos · (b) aktivieren erst, wenn Stripe eingerichtet, Schranken je Merkmal durchgesetzt (E01, V07, C15, Z07, M21) und Abo-Regeln rechtlich geprüft sind · (c) jetzt aktivieren.
- Empfehlung: **(a) bis die Kriterien aus (b) erfüllt sind.** Begründung: Heute ist alles frei, weil die Schranke aus ist (`A Z02`); Preisschranken werden an mehreren Stellen nicht durchgesetzt (`A §7.6`).
- Folgen: Kein Umsatz im Start. Bezahlung wird zur letzten Stufe.
- Zuständig: Betreiber, Entwicklung, Juristen.

**D06 · Preismodell und Stufen** · vor Bezahlung
- Optionen: (a) Jahresmodell Plus 49 € und Pro 99 € als Hypothese testen · (b) zusätzlich Monatsabo (Hypothese 4,99 € und 9,99 €, `H §6`) · (c) Stufennamen ändern (Repo: Kydon Plus/Pro/Elite/Termin; Trainer Start/Team/Pro/Club, `H §1.1`).
- Empfehlung: **(a) als Hypothese, (b) nicht ohne Konversionsdaten, (c) später.** Die Zahlungsbereitschaft ist U (`I §3.3`). Der Stripe-Festbetrag trifft kleine Monatspreise stark (`H §1.3`).
- Folgen: Preis bleibt offen, bis Konversion gemessen ist.
- Zuständig: Betreiber.

**D07 · Marketing und Kapitalbedarf** · vor Bezahlung
- Optionen: (a) kein bezahltes Marketing vor Konversionsmessung · (b) Budget 2.500 € je Monat wie im Realistisch-Szenario (`H §3`) · (c) Kapitalbedarf rund 175.000 € prüfen und finanzieren.
- Empfehlung: **(a).** CAC rund 365 € gegen LTV rund 90 € (Annahmen) tragen kein bezahltes Marketing (`H §3`).
- Folgen: Wachstum nur organisch, langsamer. Kostenpflichtige Dienste (Rechtsprüfung 1.500 € Platzhalter, Apple- und Google-Konto, `H §4`) sind Betreiberentscheidungen. Paket M bucht nichts.
- Zuständig: Betreiber.

### Bündel C: Recht und Daten

**D08 · Rechtsprüfung: Umfang und Reihenfolge** · vor Start (Pflichtangaben), vor Bezahlung (Rest)
- Optionen: (a) eine Gesamtprüfung vor dem öffentlichen Start · (b) gestuft: Pflichtangaben sofort, Art. 9/MDR, Preise, Abo und Videos vor Bezahlung · (c) nur Pflichtangaben.
- Empfehlung: **(b).** Pflichtangaben (L07) sind vor jeder öffentlichen Freischaltung nötig. Art. 9/MDR (L02), Abo (L04) und Videos (L01) vor Bezahlung. Der Prüfauftrag enthält L01 bis L11.
- Folgen: Kostenpflichtige Prüfung (Betreiberentscheidung).
- Zuständig: Betreiber, Juristen.

**D09 · Pose-Modelle und Lizenzen** · vor Start
- Optionen: (a) Inventar jetzt (Herkunft, Version, Prüfsumme, Lizenz), unklare Modelle aus dem Produktivbau nehmen · (b) Lizenzprüfung abwarten, Modelle belassen · (c) Modelle mit klarer Lizenz ersetzen.
- Empfehlung: **(a) sofort, (c) bei ungeklärter Lage.** Das Inventar ist interne Arbeit ohne Kosten und verlangt `R13 Entscheidungen §4`.
- Folgen: Mögliche Neuentwicklung der Erkennung, falls Modelle nicht zulässig sind (R17).
- Zuständig: Betreiber, Entwicklung, Juristen.

**D10 · Minderjährige** · vor Start
- Optionen: (a) keine Konten unter 18 · (b) Anlage durch Trainer oder Erziehungsberechtigte mit Einwilligung (bestehender Pfad C04) · (c) ohne Klärung wie bisher.
- Empfehlung: **(a) bis zum Rechtsbefund.** Gesundheitsfelder ohnehin erst ab 18 (G01).
- Folgen: Verzicht auf jugendliche Zielgruppe, bis geklärt.
- Zuständig: Betreiber, Juristen.

**D11 · Videos im Studio und Speicherung** · vor Start
- Optionen: (a) lokale Verarbeitung, keine Videospeicherung, Hinweis an Nutzer, keine Dritten aufnehmen · (b) Speicherung mit Einwilligung (Foto-Beleg M19 und Fortschrittsfotos G03 existieren bereits) · (c) Upload.
- Empfehlung: **(a).** Das entspricht dem Prinzip „lokale Speicherung ohne Videoaufbewahrung" aus `R13 Entscheidungen §3`. Hinweistext in allen 8 Sprachen (Regel 10).
- Folgen: Keine Verlaufsvideos, dafür weniger Datenschutzrisiko.
- Zuständig: Betreiber, Juristen.

### Bündel D: Markt, Plattform, Strategie

**D12 · Zielmarkt** · später
- Optionen: (a) Deutschland zuerst · (b) DACH · (c) weitere Märkte (UK, FR, ES mit Vorbehalt).
- Empfehlung: **(a).** Sprache vorhanden, Datenlage am besten (`B`). Weitere Märkte erst nach Datenklärung (`C §8`). Kanada und Australien bleiben offen.
- Folgen: Keine Märkte ohne Daten; Zielgruppen-Zahlen bleiben Stellvertreter.
- Zuständig: Betreiber.

**D13 · Plattform: Web/PWA, nativ, Store** · vor Bezahlung
- Optionen: (a) Web-PWA zuerst · (b) native Fassung (Capacitor) parallel · (c) Store erst nach Telefonmessung.
- Empfehlung: **(a)**, ohne iPhone-Brustgurt-Versprechen (`X06` GEPLANT). Store-Entscheidung nach Gebühren (`H §2`) und Betriebsprüfung. Zuvor klären, welcher Branch ausgeliefert wird (`A §7.7`).
- Folgen: Kein Brustgurt auf dem iPhone zum Start.
- Zuständig: Betreiber, Entwicklung.

**D14 · Trainingsplanung als Produktziel** · vor Start (Klärung), später (Umsetzung)
- Optionen: (a) Doktrin §2.2 und §45 gelten: keine Trainingspläne · (b) Nachtrag 1 gilt als Maßstab, PRD §4 wird aktualisiert · (c) Planungsfunktionen streichen.
- Empfehlung: **Klären, bevor etwas beworben wird.** Doktrin, Nachtrag 1 und PRD §4 widersprechen sich (`A §7.2`). Plan-Qualität ist ein Beschwerdethema bei Wettbewerbern (21 %, `F §4`), belegt aber keine Kaufbereitschaft für KYDON.
- Folgen: Entscheidet über den Umfang der Trainingsbereich-Entwicklung und über D01.
- Zuständig: Betreiber.

**D15 · Validierung und gesperrte Testgruppen** · vor Veröffentlichung von Genauigkeitsaussagen
- Optionen: (a) Testgruppen N und P als bereits ausgewertet kennzeichnen, neue unabhängige Gruppe anlegen · (b) bestehende Ergebnisse mit Kennzeichnung weiter verwenden · (c) Ergebnisse nicht veröffentlichen.
- Empfehlung: **(a)**, nach `R13 Entscheidungen §1 und §2`: gesperrte Gruppen nicht zur Fehlersuche oder für Berichte öffnen; Zugriffsstatus der H-Läufe klären (§10).
- Folgen: Verzögerung der Genauigkeitsaussage, dafür belastbarer.
- Zuständig: Betreiber, Auswertung.

**Zusammenfassung der Entscheidungen:** 15 Fragen. Sofort (vor Start): D01, D02, D03, D04, D09, D10, D11, D08 (Pflichtteil). Vor Bezahlung: D05, D06, D07, D13, D08 (Rest). Später oder Klärung: D12, D14, D15.

---

## 6. Was M nicht beantworten kann (U)

- Anzahl Krafttrainierender und ambitionierter Athleten in DE (`I §5`, `B36` hinter Paywall).
- Konversion, Kündigungsrate und Zahlungsbereitschaft für Analysen (`H §5`, `I §3.3`).
- Genauigkeit der Zählung am Telefon, bei Mehrfachsätzen und unter realen Bedingungen (`A §4.7`).
- Nutzerakzeptanz von Filmen im Studio und Hausordnungen (`G §2`).
- Ob Kamerazählung Bindung erzeugt (`G §8`).
- Modelllizenzen für die eingesetzten Pose-Modelle (`D2 #79`).
- Rückerstattungen und Chargebacks (`H §2`).
- Erfahrungen auf Reddit, Google Play und Peloton-Foren (`F §2`).

---

## 7. Konsequenzen für die Folgepakete

- **N (Ausgabe):** Keine Zahl ohne Quelle und Stufe übernehmen. Die Matrix (190 Einträge, Stand R12.1b) ist nicht mehr der aktuelle Code-Stand (`A §7.8`). Abschnitt 8 nennt die Widersprüche, die vor einer Ausgabe bereinigt werden sollten.
- **Q (Quellenprüfung):** Die Sammelzahlen (Matrix-Zählung) sind geprüft: 132 IM PRODUKT NUTZBAR, 37 TATSÄCHLICH IMPLEMENTIERT, 16 EXPERIMENTELL, 4 NICHT VORHANDEN, 1 GEPLANT (= 190). Die Summe stimmt. Offen bleibt die Angabe in `A` zum Kamera-Regelzähler (20 oder 24 Regeln, `A §7.4`).
- **I/K:** Paket I bestätigt die fehlende Zahlungsbereitschaft. Paket K wurde in M nicht gelesen. Marketing-Annahmen aus K sollten gegen A2, A6 und A7 geprüft werden.
- **Kein Paket** sollte aus Mitgliederzahlen eine Zielgruppe ableiten (R10).

---

## 8. Widersprüche und Lücken zwischen Paketen und Repo

| Nr. | Widerspruch | Fundstelle | Vorschlag |
|---|---|---|---|
| W1 | Trainingsplanung: Doktrin §2.2 und §45 gegen Nachtrag 1 gegen PRD §4 | `Doktrin`; `A §7.2` | D14 |
| W2 | Build setzt `preview`, `.env.example` verbietet es | `A §7.1` | D01 |
| W3 | Gesundheitsmodule: Doktrin §25 „zurückstellen", Matrix „IM PRODUKT NUTZBAR" | `Doktrin §25`; `A G01–G07` | D02 |
| W4 | Gewichtsklassen-Hinweis (N05) gegen Doktrin §24 und §45 | `A N05`; `Doktrin §24, §45` | D02 |
| W5 | Doktrin §27 und §46 „kein GPS-Tracker" gegen Lauf mit GPS im Workout-Player | `Doktrin §27, §46`; `A W05` | Klarstellung im Produkttext; kein Umbau |
| W6 | Termin-Pass wird verkauft, ist nicht gebaut | `A Z05` | D04 |
| W7 | Preismerkmale werden nicht durchgesetzt (Perzentil, Bericht, Branding, Gruppentest) | `A E01, V07, C15, M21, §7.6` | D05 |
| W8 | Sprunghöhe „belegt" (Literatur) gegen KYDON M25 nur synthetisch | `G §3`; `A §3, M25` | D03, R19 |
| W9 | Kamera-Regeln: 20 (Doku) gegen 24 (Code) | `A §7.4` | Dokumentation korrigieren |
| W10 | Übungsanzahl: 128 gegen 125 Freisteller | `A §7.5` | Trainerprüfung abwarten |
| W11 | Matrix (20.12.) kennt R13.22 nicht | `A §7.8` | Matrix neu fassen (Paket N) |
| W12 | Netlify-Branch ist nicht eindeutig gegen den Arbeitsbranch | `A §7.7` | D13 |
| W13 | Plattform-Messung (Web-Traffic) als Basis für OS-Anteile | `B26`, `B §1` | R13 |
| W14 | Fitbit-Schnittstelle endet 30.10.2026 (Auszug) | `D2 §1.7, S60` | R31, nur Hinweis |
| W15 | E: 18 statt 30 Apps, Play-Store nicht erhebbar | `E §1, §6` | Lücke in Paket Q führen |
| W16 | F: Extraktion durch Hilfsmodell, Seite mit Anweisung im Text | `F §2` | R28, Stichprobenprüfung |
| W17 | H: Preisrahmen Jahres- gegen Monatsannahmen, Stufen-Hypothese | `H §1.5, §6`; `H-S09` | D06 |

---

## 9. Methodik und Grenzen

- Die Synthese beruht auf den Paketen und den genannten Repo-Dokumenten. Eigene Aussagen sind mit E gekennzeichnet.
- Die Matrix-Zählung in Abschnitt 7 wurde nachgezählt (190 Zeilen, Verteilung wie oben).
- Die Eintritts- und Wirkungsangaben im Risikoregister sind qualitativ. Sie sollen die Reihenfolge der Entscheidungen steuern, nicht Wahrscheinlichkeiten messen.
- Die Basis des Branches hat sich während der Arbeit verändert (Pakete I und K wurden anderswo gemergt). M wurde auf den aktuellen Stand `ffba1bd` gesetzt. M ändert keine anderen Dateien.
- Die rechtlichen Hinweise sind Fragen, keine Bewertungen.
