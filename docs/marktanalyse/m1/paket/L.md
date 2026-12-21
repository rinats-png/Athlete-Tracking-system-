# Paket L: Produktstrategie, Marktlücken, TAM/SAM/SOM

Stand: 21.12.2026. Basis: Branch `research/kydon-marktanalyse-m1` (Commit d7b491b).
Quellenregister: `docs/marktanalyse/m1/quellen/L.csv`. Verweise `B…`, `C…`, `S…`, `E-…`, `F-…`, `G-…`, `H…`
zeigen auf die Register der jeweiligen Pakete.
Dieses Paket verändert keinen Produktcode und trifft keine Betreiberentscheidung.

Lesehilfe: **U** = unbekannt / nicht belegt. **E** = eigene Annahme oder Hochrechnung. Alle Spannweiten sind
Spannweiten, keine Punktwerte.

---

## 0. Kurzfassung

1. **Die Pakete belegen den Fitnessstudio-Markt, nicht den Markt für Trainings- und Diagnose-Apps.**
   Mitglieder, Anlagen und Studio-Umsätze sind für DE, AT und CH belegt (B). Nachfrage nach Apps,
   Zahlungsbereitschaft, Konversion und der Anteil Krafttrainierender sind in keinem Markt belegt (U).
2. **Die Rechnung ist deshalb nur für Obergrenzen und Schwellen tragfähig.** Die SOM-Spanne hängt an den
   Platzhalter-Szenarien aus Paket H. Sie ist sehr breit, weil die Konversion unbekannt ist.
3. **Positionierung:** Kamerazählung ist kein Unterscheidungsmerkmal (D2, A). Das Argument, das noch offen
   steht, ist belegbare Messung mit ausgewiesenem Messfehler, Referenzwerten und Verlauf. Dafür fehlt bisher der
   Nachweis (A: keine Funktion wissenschaftlich validiert).

**TAM / SAM / SOM, Deutschland (Hauptmarkt), Spannweite:**

| Ebene | Definition | Spannweite | Stufe | Hauptannahme |
|---|---|---|---|---|
| TAM-Fitness | Umsatz Fitnessmitgliedschaften (Referenzrahmen, nicht KYDON-Markt) | 6,25 bis 7,2 Mrd. € pro Jahr | B / C / E | netto laut Branche, brutto nach Rechenweg |
| TAM-App | Nachfragepotenzial Sport-App-Nutzer, Obergrenze | 1,2 bis 3,0 Mrd. € pro Jahr | E | alle ≤ 25,0 Mio. Nutzer zahlen 49 bis 120 € |
| SAM-App | Studio-Mitglieder mit Smartphone, theoretisch | 0,5 bis 1,3 Mrd. € pro Jahr | E | alle 10,6 Mio. zahlen 49 bis 120 € |
| SOM-App | zahlende Nutzer nach 60 Monaten (Platzhalter H) | ca. 11 Tsd. bis 2,1 Mio. € pro Jahr | E | 232 bis 17.148 zahlende Nutzer |

Die SOM-Spanne entspricht einem Anteil von 0,002 % bis 0,16 % am SAM. Die untere Grenze der Spanne
liegt bei den Realistisch-Zahlen von H, die obere bei dessen Außergewöhnlich-Szenario. Beides sind
Platzhalter ohne Marktbeleg.

---

## 1. Was die Rechnung kann und was nicht

| Markt | Mitglieder | Umsatz (Branche) | Bevölkerung | Preis je Nutzer | Rechenbar |
|---|---|---|---|---|---|
| DE | 12,36 Mio. (B10, B) | 6,25 / 6,3 Mrd. € netto (B09, B) | 83,5 Mio. (B01, A) | nur DE-Storepreise (E, D) | TAM-Fitness, SAM und SOM als Spanne |
| AT | 1,35 Mio. (B14, C) | 697,9 Mio. € (B14, C) | 9,216 Mio. (B06, A) | U (keine AT-Preise) | TAM-Fitness, SAM mit DE-Annahme |
| CH | 1,45 Mio. (B15, B) | 1,362 Mrd. CHF (B14, C) | 9,124 Mio. (B08, A vorläufig) | U (keine CHF-Preise) | TAM-Fitness, SAM nur als Personenzahl |
| ES | 7 bis 8,3 Mio. Nutzer (C18, B/C) | 1,65 bis 3,235 Mrd. € (C18, C20) | U | U | nur TAM-Fitness als Spanne |
| IN | 12,3 Mio. (C23, B) | ca. 1,9 Mrd. USD 2024 (C23, B) | U | U | nur TAM-Fitness |
| KR | 6,3 Mio. oder U (C27 vs. C28) | 3,2 bis 4,75 Mrd. USD (C29, D) | U | U | nur TAM-Fitness, Stufe D |
| CA | 15,5 % bis 21,1 % Anteil (C08, C09) | 5,8 bis 6,0 Mrd. USD (C08, C10, C) | U | U | nicht als SAM |
| AU | U (6 Mio. Teilnehmer laut C14, Widerspruch) | 3,66 Mrd. AUD 2025/26 (C15, C) | U | U | nicht als SAM |
| US | 81 Mio. ab 6 J. (C01, B) | U | U | U | nicht rechenbar |
| UK | 11,5 Mio. oder 7,8 Mio. (C02, C03) | U | U | U | nicht rechenbar |
| FR, BR, IT, NL, PL, FI, NO, DK, SE, JP | teils Auszug, teils U | U (BR-Umsatz nur im Quellentitel C21, nicht im Paket ausgewertet) | U | U | nicht rechenbar |

Ohne Preise und Bevölkerungszahl gibt es keine Rechnung. Für UK, US, FR und Kanada
fehlen beides. Eine Übertragung deutscher Preise auf diese Märkte wäre eine Annahme ohne Quelle und
wird deshalb nicht gemacht.

---

## 2. Produktstrategie: Positionierung gegenüber den Wettbewerbern aus D1 und D2

### 2.1 Wettbewerbscluster

| Cluster | Wettbewerber (Beleg) | Belegter Maßstab | KYDON-Stand (A) | Folgerung |
|---|---|---|---|---|
| Trainingstagebuch und Planung | Hevy (4,9 Sterne, 14.766 Bewertungen DE, Pro 3,49 €/Monat, E-08, S01–S03), Strong, JEFIT, Fitbod (13,49 bis 17,99 €/Monat DE, E-09) | Bewertungen und Preise im Store | Tagebuch IM PRODUKT NUTZBAR, Pläne EXPERIMENTELL (Regeln ungeprüft) | Tagebuch ist gesättigt (D1 §7.1). Keine Position über Funktionsumfang. |
| KI-Planung | Alpha Progression, Fitbod, RP Hypertrophy, Dr. Muscle, JuggernautAI (D1 §4) | Abo-Stufen 80 bis 350 USD pro Jahr (D1 §7.2, überwiegend US-Store, D) | Planung EXPERIMENTELL, alle 37 Regeln DRAFT_UNREVIEWED (A §5) | Markt zahlt, aber KYDON kann mit fachlich ungeprüften Regeln nicht konkurrieren. |
| Kamera-Wiederholungszählung | GymCam, Form Coach, Sency (kostenlos), Firefly, RepForm, Kemtai, KinesteX (D2 §1.1, T08–T09) | Zählung ist bei mehreren kostenlosen Apps Standard (D2) | W12 EXPERIMENTELL: 78,6 % in Entwicklungsvideos, Ziel 5 %/2 %/1 % Fehlzählung nicht erreicht (A §4.2, §4.4) | **Keine Alleinstellung.** Nicht als Hauptargument führen. |
| VBT (Bar-Geschwindigkeit) | Qwik VBT (beste Smartphone-App, SMB 0 bis 0,21 m/s, keine verpassten Wdh., PLoS One 2024, S22, A), Metric Lift (52 verpasste, 16 Geister-Wdh., S26), My Lift (175 verpasste, S22), Vitruve, GymAware/VALD (Hardware) | Unabhängige Studie mit Vicon-Referenz, 20 Powerlifter, 589 Wdh. | Hantelweg EXPERIMENTELL, m/s nicht gegen Wegaufnehmer geprüft (A §5) | Präzisionsargument gegen Qwik VBT ist nicht möglich. Heute kein Vorteil. |
| Sprung- und Leistungsdiagnostik | My Jump Lab (4,6, 76 Bewertungen DE, 6,49 €/Monat, E-13), Onform (293 Bew., E-14), Coach's Eye (5 Bew., E-12) | Store-Bewertungen als Reichweitenmaß | Breite: 160 Tests, 11 Batterien, 53 Sportprofile, 65 Referenzen (17 mit Stufe A) (A §5). Sprung M25 EXPERIMENTELL, nur synthetisch geprüft | **Die Testbreite und die Referenzwerte sind der plausibelste Unterschied.** Ein Vergleich mit den Wettbewerbern fehlt (U). |
| Trainerplattformen | Trainerize (Bedienung/Bugs 11 von 16 Beschwerden, F), TrueCoach (ab 19,99 bis 25,99 pro Monat, D1 S31/S32, Währung U), Everfit (Pro ab 19 pro Monat, Währung U), TrainHeroic (9,99 je Athlet, D1, Währung U), Virtuagym, BridgeAthletic | Preis nach Athletenzahl, Gratis-Stufe bis 5 Kunden (Everfit) | Trainerfunktionen Kern IM PRODUKT NUTZBAR, Zusammenarbeit nur gegen Nachbau (A §5) | Markt etabliert. KYDON-Preise (Coach Start 149 €/Jahr, H) liegen grob im unteren Bereich (E, Währung und Zeitbezug nicht vergleichbar). |
| Wearables und Gesundheitsplattformen | Garmin (Connect+ 69,99 $/Jahr), Strava (79,99 $/Jahr), Polar, WHOOP, Oura (D2 §2.3–2.4) | Hardware mit Abo, Datenschnittstellen | Wearables nicht gebaut (X07), Brustgurt nur Chrome/Edge (A §6) | Kein Wettbewerbsfeld, in dem KYDON heute steht. Fitbit-Web-API endet laut Google am 30.10.2026 (D2, D). |
| Studio-Ökosysteme | EGYM/Wellpass (17.000 Sportpartner, D), Magicline (DE-Marktanspruch, D), Virtuagym | Partnerschaften, B2B | Kein Studio-Kanal gebaut (Team/Plan-Zuweisung nur Nachbau) | Kooperation möglich (E), kein Marktvorteil belegt. |

### 2.2 Preisposition DE (Storefront-Werte, nicht umgerechnet)

| Angebot | Preis | Stufe | Quelle |
|---|---|---|---|
| Hevy Pro | 3,49 € Monat (≈ 42 €/Jahr, E) | A/E | E-08 |
| Freeletics Training Coach | 34,99 € einmalig | A | E-11 |
| Fitbod Abo | 13,49 bis 17,99 € (Periode im Store U, keine Jahresrechnung) | A | E-09 |
| My Jump Lab Premium | 6,49 € Monat (≈ 78 €/Jahr, E) | A/E | E-13 |
| Onform | ab 5,49 € Monat (≈ 66 €/Jahr, E) | A/E | E-14 |
| Runna | 19,99 € Monat; 119,99 € Jahr | D | E-15, H (S07) |
| TrainingPeaks Monthly | 22,49 € Monat (≈ 270 €/Jahr, E) | A/E | E-16 |
| KYDON Plus | 49 € Jahr (Hypothese) | E | H §1.5 |
| KYDON Pro | 99 € Jahr (Hypothese) | E | H §1.5 |
| KYDON Elite | 199 € Jahr (intern) | E | H §1.1 |

Die Monatswerte aus dem Store sind über 12 Monate hochgerechnet. Das ist nur eine Größenordnung. Abo-Laufzeiten
und Rabatte sind im Store nicht belegt (E-15, „Abo-Zeitraum nicht angegeben“).

Befund (E): Plus (49 €) liegt im Bereich der genannten DE-Konsumenten-Jahresbeträge. Pro (99 €) liegt unter
Runna (119,99 € Jahr). Elite (199 €) liegt über den Konsumenten-Jahresbeträgen (Runna 119,99 €) und unter der
Monatspreis-Hochrechnung von TrainingPeaks (≈ 270 €). Der Tarif wirkt eher wie ein Trainer- oder Team-Preis. Er ist ein Positionierungsrisiko, bis Zahlungsbereitschaft gemessen ist (Paket I, im Branch noch nicht vorhanden).

### 2.3 Alleinstellung: was belegt ist und was nicht

| Merkmal (KYDON-Stand) | Wettbewerbsvergleich | Status |
|---|---|---|
| Veränderung gegen den eigenen Messfehler, ab vier Messungen (E03) | Bei den Wettbewerbern in D1/D2 nicht geprüft (U) | **vermutet, nicht belegt** |
| Test-Katalog mit Protokoll und Bereitschaftsfragebogen (M01, M14, M15) | My Jump Lab 30+ Tests (D2), Breite der anderen U | **vermutet** |
| Referenzwerte mit Quelle und Stufe, „keine zuverlässige Bewertung“ statt Norm (E01, E02) | Wettbewerber-Referenzen U | **vermutet**, bei Gegenprüfung bleibt es ein Vorteil |
| Lokale Messung und Verlauf ohne Netz (K02, V02) | D2 führt Offline bei allen Anbietern als U | **vermutet** |
| Videos werden nicht gespeichert, lokale Pose (Kamera-Code) | Firefly: „Video wird nicht gespeichert“ (Herstellerangabe, D); KinesteX widersprüchlich (D) | **teilweise**, nur Herstellerangaben |
| Kamera-Zählung | Mehrere kostenlose Anbieter (D2 §1.1) | **nicht Alleinstellung** |
| Messgenauigkeit VBT, Sprung, Lauf | Qwik VBT validiert (A), KYDON nicht gegen Referenz (A §4) | **nicht belegt, Rückstand** |
| 8 Sprachen (A, X01) | Wettbewerber 1 bis 36 Sprachen (E) | **keine Alleinstellung** |
| Trainer-Athlet-Zusammenarbeit (C01–C08, T18, T19) | Trainerplattformen etabliert | **keine Alleinstellung** |
| Ende-zu-Ende-verschlüsselte Gesundheitsdaten (G04) | Datenschutz-Etiketten der Wettbewerber U | **nur Nachbau geprüft, nicht belegt** |

### 2.4 Arbeitshypothese zur Positionierung (E, keine Entscheidung)

KYDON kann sich am ehesten über **nachvollziehbare Messung und Verlauf** abgrenzen: Testbreite, Referenzen mit
Quelle, Messfehler-Urteil und lokale Speicherung. Dafür gilt die Bedingung, dass die Messgenauigkeit an
echten Aufnahmen belegt wird (A §3, Lücken). Kamerazählung und Trainingstagebuch taugen nur als Zubringer.
F stützt die Messung als Argument nicht: Die Beschwerden in den Bewertungsportalen betreffen Abrechnung,
Kündigung und Kundenservice, nicht die Messung. F stützt nur, dass Abrechnung ein Thema ist. F nennt Kamera- oder Übungserkennung nur in 2 von 90 Einträgen (2 %), mit der
Einschränkung, dass Reddit, Google Play und Peloton-Foren nicht erreichbar waren (F §1, §9).

---

## 3. Marktlücken

| # | Lücke | Begründung | Quellen | Status | Was fehlt zur Prüfung |
|---|---|---|---|---|---|
| L1 | Endkunden-Leistungsdiagnostik mit unabhängig belegter Genauigkeit | Kein Endkunden-Kamera-Anbieter in D2 hat eine unabhängige Genauigkeitsangabe. Die einzige Studie zu Smartphone-VBT betrifft drei Apps. | D2 §5, S22, A §4 | **belegt als Lücke im Markt**, KYDON selbst noch nicht validiert | Validierung gegen Referenzgerät an echten Telefonvideos (A §3) |
| L2 | Validierte Smartphone-Messung für Sprung, Lauf und Bar-Geschwindigkeit in Kniebeuge | G-07 (Bankdrücken, gute Übereinstimmung) und G-08 (Kniebeuge, uneinheitlich) lassen die Kniebeuge offen. Für Smartphone-Apps ist Kniebeuge nicht belegt. | G-07, G-08, G-17 | **belegt als Lücke** (Wissensstand), keine Marktgröße | Eigene Validierung, kein Wettbewerbsnachweis |
| L3 | Faire Abo- und Kündigungsgestaltung | 38 % Kündigungs-, 29 % Abrechnungsbeschwerden in der Stichprobe | F-S01, F-S02, F §4 | **nur D**: 82 von 90 Einträgen aus Bewertungsportalen, nicht repräsentativ | Repräsentative Erhebung, Store-Bewertungen (nicht erhoben) |
| L4 | Planung mit belegten, fachlich freigegebenen Regeln | Markt zahlt (KI-Planung 80 bis 350 $/Jahr, D1 §7.2). Die Regeln von KYDON sind ungeprüft (37 von 37). | D1 §7, A §5, T02 | **Markt belegt**, KYDON-Angebot fehlt bisher | Fachliche Freigabe (Doktrin Nachtrag 1, Regel 4) |
| L5 | Diagnose-Verlauf für Trainer mit mehreren Athleten | Trainerplattformen sind etabliert (D1 §3.1, §4.13–4.17). Eine Verbindung zu Messverlauf ist bei keinem der untersuchten Anbieter belegt. | D1, D2 §3.2 | **vermutet, nicht belegt** (Funktionsprüfung bei den Wettbewerbern fehlt) | Gezielte Prüfung der Funktionen von Trainerize, TrueCoach, Everfit, TrainHeroic |
| L6 | Fehlende Bewegungsmessung für Kampfsport | KYDON hat keine Kampfsport-Bewegungsanalyse (A §5, NICHT VORHANDEN). Ob Wettbewerber sie haben, ist nicht geprüft. | A §5, D2 (nicht geprüft) | **nur KYDON-Lücke**, Marktgröße U | Wettbewerbsrecherche Kampfsport (nicht in D1/D2 enthalten) |
| L7 | Preisklasse zwischen Store-Abo und Trainer-Abo | Lücke im Preisband: Konsumenten bis 120 €/Jahr, Trainer ab 149 €/Jahr (H). Ob Athleten einen Tarif zwischen 120 und 200 € wollen, ist nicht belegt. | H §1.1, E-15, H S07 | **vermutet** | Zahlungsbereitschaft (Paket I) |
| L8 | Kamerazählung als Produktkern | **Keine Lücke.** Zählung ist Standard bei kostenlosen Apps (D2). | D2 §1.1 | **widerlegt als Alleinstellung** | — |

---

## 4. TAM / SAM / SOM

### 4.1 Gerüst und Annahme je Schritt (Deutschland)

| Schritt | Wert | Quelle | Stufe | Annahme / Einschränkung |
|---|---|---|---|---|
| Einwohner DE | 83,5 Mio. | B01 | A | Stichtag Ende 2025 |
| Kinder unter 14 | 10,8 Mio. | B02 | A | 12,9 % laut Destatis |
| Bevölkerung ab 14 | ca. 72,7 Mio. | eigene Differenz | E | Obergrenze für die Basis „ab 16“, da 14- und 15-Jährige nicht getrennt belegt sind (U) |
| Smartphone-Nutzung ab 16 | 86 % | B25 | B | Nutzung, nicht Besitz |
| Smartphone-Nutzer ab 16 | ≤ 62,5 Mio. | Rechnung | E | 86 % × 72,7 Mio., Obergrenze |
| Sport-App-Nutzer | 40 % der Smartphone-Nutzer (2023), ≤ 25,0 Mio. | B23 | B/E | Basis 2023, Ergebnis 2026 unbekannt; B23 nennt 69 % „mind. eine App“, davon „Sport-Apps 40 %“, die Bezugsbasis ist nicht eindeutig |
| Studio-Mitglieder | 12,36 Mio. | B10 (B09: 12,4) | B | DSSV und Deloitte, gleiche Erhebung, keine unabhängige Bestätigung |
| Studio-Mitglieder mit Smartphone | ≈ 10,6 Mio. | Rechnung | E | 12,36 × 86 %; Altersanteil der Mitglieder ist U |
| Studio-Umsatz netto | 6,25 bis 6,3 Mrd. € | B09, B10 | B/C | netto laut Branche |
| Studio-Umsatz brutto (Rechenweg) | ≈ 7,2 Mrd. € | Rechnung | E | 12,36 Mio. × 48,55 € × 12; Abweichung 13 % zu netto, im Paket nicht aufgelöst |
| Preis je zahlendem Nutzer, Jahr | 49 bis 120 € | H §1.5, S07 (H), E-15 | E / D | untere Grenze KYDON Plus (Hypothese), obere Grenze Runna DE-Jahrespreis; Ø Tarifmix U |
| Zahlende Nutzer, Platzhalter | 176 (Break-even, ohne Marketing), 734 (mit 2.500 €/Monat Marketing), 232 / 4.368 / 17.148 (Monat 60, Realistisch / Sehr erfolgreich / Außergewöhnlich) | H §3 | E | Kosten und Konversion sind Platzhalter in H; nicht marktbelegt |

### 4.2 Ergebnis Deutschland (Spannweite)

| Ebene | Rechnung | Ergebnis pro Jahr | Stufe |
|---|---|---|---|
| TAM-Fitness | Studio-Umsatz netto bis brutto | 6,25 bis 7,2 Mrd. € | B / C / E |
| TAM-App (Obergrenze) | 25,0 Mio. × 49 bis 120 € | 1,2 bis 3,0 Mrd. € | E |
| SAM-App (theoretisch) | 10,6 Mio. × 49 bis 120 € | 0,5 bis 1,3 Mrd. € | E |
| SOM-App (60 Monate) | 232 bis 17.148 Zahler × 49 bis 120 € | 11 Tsd. bis 2,1 Mio. € | E |
| SOM-Schwelle (Break-even) | 176 bis 734 Zahler × 49 bis 120 € | 9 Tsd. bis 88 Tsd. € | E |

**Anteil am SAM:** 232 Zahler = 0,002 %; 4.368 = 0,04 %; 17.148 = 0,16 %. Die Break-even-Schwelle von 176 bis 734
Zahlern entspricht 0,002 % bis 0,007 % des SAM. Die Schwelle ist also klein gegenüber der Zielgruppe. Ob sie
erreicht wird, hängt an der Konversion, die nicht gemessen ist (H §5).

**Warum die Spanne so breit ist:** Sie hängt an vier U-Größen: Anteil zahlender Nutzer, Preis-Mix, Kündigung,
Akquisitionskosten. Keine davon ist in den Paketen belegt. Die Spanne ist eine Größenordnung, keine Prognose.

### 4.3 Österreich und Schweiz

| Ebene | AT | CH | Stufe |
|---|---|---|---|
| Mitglieder | 1,35 Mio. (B14, C) | 1,45 Mio. (B15, B) | C / B |
| Bevölkerung | 9,216 Mio. (B06, A) | 9,124 bis 9,127 Mio. (B08, A vorläufig) | A |
| Anteil Mitglieder an Bevölkerung | 14,6 % | 15,9 % | E |
| TAM-Fitness | 697,9 Mio. € | 1,362 Mrd. CHF | C |
| Studio-Umsatz je Mitglied | ≈ 517 € | ≈ 939 CHF | E |
| SAM-Personen (DE-Smartphone-Anteil übertragen) | ≈ 1,16 Mio. | ≈ 1,25 Mio. | E |
| SAM in Euro/CHF | 57 bis 139 Mio. € (DE-Preise, E) | U (keine CHF-Preise) | E / U |
| SOM-Personen (gleicher Anteil wie DE) | ca. 25 bis 1.870 | ca. 27 bis 2.010 | E |
| Plattform | U | Apple 49,3 % (B27, C) | C |

**Einschränkung:** Die Smartphone-Quote für AT und CH ist nicht gemessen (U). Die Übertragung des DE-Werts
ist eine Annahme (E). Die AT-SAM-Euro-Werte nutzen DE-Preise, weil AT-Preise fehlen.

### 4.4 Weitere Märkte

| Markt | TAM-Fitness (Branchenumsatz) | Mitglieder | Stufe | SAM/SOM |
|---|---|---|---|---|
| ES | 1,65 bis 3,235 Mrd. € (C20 vs. C18; Abgrenzungen unterschiedlich) | 7 bis 8,3 Mio. Nutzer (C18) | B/C | U (Bevölkerung U) |
| IN | ca. 1,9 Mrd. USD 2024 (nur kommerzielle Anlagen) | 12,3 Mio. (C23) | B | U (Preise und Smartphone U) |
| KR | 3,2 bis 4,75 Mrd. USD (C29 und Modellvergleich) | 6,3 Mio. vs. 17.207 Einrichtungen, widersprüchlich | D | U |
| CA | 5,8 bis 6,0 Mrd. USD (C08, C10) | Anteil 15,5 % bis 21,1 % (C08, C09) | C | U |
| AU | 3,66 Mrd. AUD 2025/26 (C15) | 6 Mio. Teilnehmer, Datenstand widersprüchlich (C14) | C | U |
| UK | U | 11,5 Mio. (C02, B) oder 7,8 Mio. privat (C03, C) | B/C | U; Smartphone 95 % (C34, C, nicht gegengeprüft) |
| US | U | 81 Mio. ab 6 J. (C01, B) | B | U |
| FR | U | 31 % Halle-Nutzung (C16, B), Anzahl U | B | U |
| EU gesamt | 39,1 Mrd. € (C05, B) | 75,5 Mio. | B | nur Rahmen, nicht addiert (Abgrenzung nicht im Auszug) |

### 4.5 Widersprüche in den Eingaben (nicht aufgelöst)

- **Studio-Umsatz DE:** netto 6,25 bzw. 6,3 Mrd. € gegen brutto-Rechenweg 7,2 Mrd. € (B09, B10).
- **Mitglieder DE:** 12,36 Mio. (DSSV) und 12,4 Mio. (Deloitte), gleiche Erhebung.
- **UK:** 11,5 Mio. (ab 16 J.), 7,8 Mio. (nur Privatclubs), 12,24 Mio. (GymNation, C04).
- **Kanada:** 15,5 % (2024) gegen 21,1 % (2025), andere Definition (C08, C09).
- **Australien:** Die 6 Mio. Teilnehmer in C.md sind dem Datenstand 2023/24 zugeordnet. Die Quellenzeile C14 nennt 2016 bis 2018. Die Zuordnung ist widersprüchlich.
- **Spanien:** Umsatz 3,2 Mrd. € (C18) gegen 1,65 Mrd. € vorläufig (C20).
- **Korea:** 6,3 Mio. Mitglieder (C27) gegen 17.207 Einrichtungen (C28), Mitgliederzahl deshalb nicht belegt.
- **Sport-App-Anteil DE:** Bezugsbasis in B23 nicht eindeutig; Erhebung aus 2023 (B23) gegen 2026 (B25).
- **Preis-Währung:** D1 und D2 nennen überwiegend USD (US-Store), E und H nennen EUR (DE-Store). Vergleiche
  nur im DE-Storefront-Wert (Tabelle 2.2).

---

## 5. Die fünf wichtigsten Befunde

1. **Die Eingaben tragen die App-Rechnung nicht.** Krafttrainierende, App-Nutzung nach Alter, Preisbereitschaft und
   Konversion sind in DE, AT und CH U (B36, B37). TAM-, SAM- und SOM-Werte sind deshalb Obergrenzen oder
   Schwellen. Die SOM-Spanne ist rund 75-fach breit bei den Zahlern und rund 180-fach beim Umsatz (Stufe E).
2. **Der DE-Studio-Markt ist belegt (Stufe B):** 12,36 Mio. Mitglieder, 9.647 Anlagen, 6,25 bis 6,3 Mrd. € Umsatz.
   Die Mitgliederzahl wächst (+5,6 % 2025, B10). Das ist der Referenzrahmen, kein KYDON-Markt.
3. **Kamerazählung ist kein Unterscheidungsmerkmal.** Mehrere kostenlose Konkurrenten zählen Wiederholungen
   (D2 §1.1). Bei KYDON liegt die Genauigkeit an Telefonvideos nicht vor (A §4.2: 78,6 % Treffer an
   Entwicklungsvideos, Zielwerte verfehlt). Das Argument muss von der Messung kommen, nicht von der Zählung.
4. **Im VBT-Feld gibt es einen belegten Maßstab (Qwik VBT, S22, A).** KYDON hat dort keinen Nachweis gegen einen
   Linearwegaufnehmer. Im Diagnostik-Feld (Testbreite, Referenzen, Messfehler) ist die Position plausibel, aber
   gegen die Wettbewerber nicht geprüft.
5. **Preis-Positionierung:** Plus (49 €/Jahr) liegt im DE-Konsumentenband. Elite (199 €/Jahr) liegt über dem
   genannten Konsumenten-Jahresbetrag (Runna 119,99 €) (E). Der Elite-Tarif braucht eine Zahlungsbereitschafts-
   Prüfung (Paket I, im Branch noch nicht vorhanden).

## 6. Größte Lücken für Folgearbeiten

| Lücke | Warum wichtig | Nächster Schritt ohne Kosten und ohne Kontakt |
|---|---|---|
| Krafttrainierende DE, nach Alter | Kernzielgruppe, Basis der SAM-Rechnung | Destatis/GENESIS und Sportentwicklungsbericht direkt prüfen (B36, B37) |
| Altersaufteilung 14 bis 15 Jahre DE | Der Anteil der 14- bis 15-Jährigen ist U. Er bestimmt, wie weit die 16+-Basis unter der Obergrenze 72,7 Mio. liegt. | Destatis-Tabelle Altersgruppen (B04, U) |
| Smartphone-Besitz nach Alter für DE, AT, CH | SAM-Anteil ist Annahme (E) | Bitkom-PDF vollständig lesen, Statistik Austria IKT, BFS/Sotomo (B25, B27) |
| Preise der Wettbewerber in AT, CH, UK, US | Ohne Preise kein € je Markt | Öffentliche Preisseiten im Store, nicht per Scraping |
| Konversion und Kündigung (SaaS-Benchmark) | Hebel größter Wirkung in H | Quelle nur als Benchmark (C37, C38 — Herkunft Dritter, nicht Fitness-spezifisch) |
| Zahlungsbereitschaft | Preisband und Elite-Tarif | Paket I (im Branch noch nicht vorhanden); eine Befragung ist in M1 nicht vorgesehen |

---

## 7. Grenzen dieses Pakets

- Keine neuen Quellen abgerufen. Alle Zahlen stammen aus den Paketen B, C, D1, D2, E, F, G, H und A.
- Gelesen: Paket B und C vollständig (Text und Register). D1, D2, E, F, G, H und A als Pakettext weitgehend;
  die Matrixzeilen in A ab W13 (Kampfsport, Z-Gruppe) nicht. Die Quellenregister von D1, D2, E, F, G, H und A
  wurden gezielt nachgeschlagen, nicht vollständig gelesen. Die Quellen-Verweise in L.csv sind daher auf die
  zitierten IDs beschränkt.
- Zahlen aus Quellentiteln, die im Paketteil nicht ausgewertet sind, wurden nicht übernommen (z. B. BR-Umsatz
  aus C21, Japan-Mitglieder).
- Die SOM-Werte sind Platzhalter aus H. Sie wurden nicht bewertet oder korrigiert.
- Pakete I, J und K wurden nicht verwendet und sind im Branch nicht vorhanden.
- Keine Kontaktaufnahme, keine Konten, keine kostenpflichtigen Dienste, kein Massenabruf.
