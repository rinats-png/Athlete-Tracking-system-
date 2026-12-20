# R11.12 – Wettbewerbsvergleich (quellenbasiert)

Stand: 20.12.2026 · Abrufdatum aller Quellen: **20.12.2026** · Autor: Recherche-Agent R11.12
Es wurde kein Code geändert. KYDON-Aussagen stammen aus `docs/prd.md`, `docs/kydon-gesamtumfang.md`, `docs/preise.md`, `docs/training-engine.md`, `docs/kamera-zaehler.md`, `docs/hantelweg-app.md`, `docs/laufanalyse-app.md`, `docs/native-app.md`, `docs/offen.md` (Repository-Stand `077b5a8`), nicht aus einer Geräteprüfung.

## 1. Methode und Quellenlage

**Vorgehen.** Je Wettbewerber wurden die App-Store-Seite (US-Storefront, Apple) und, soweit erreichbar, die Hersteller- oder eine unabhängige Seite abgerufen. Preise und Bewertungen sind Momentaufnahmen vom 20.12.2026.

**Grenzen – bitte lesen.**

- Die abgerufenen Seiten wurden von einem Hilfsmodell zusammengefasst (WebFetch). Zahlen wurden nicht von mir an der Originalseite visuell gegengeprüft. Wo eine Seite widersprüchliche Angaben lieferte, steht beides.
- **Store-Sterne:** nur Apple App Store (US) belegt. **Google Play: nicht belegt** (Seiten ließen sich nicht abrufen; einzelne Zahlen aus Drittseiten sind als solche markiert und nicht belastbar).
- **Apple-Seiten nennen Versionsdaten teils nur relativ** («vor 5 Tagen»). Die Rundung der Anzahl («22K») ist die der Store-Seite.
- Auf einer Store-Seite werden Preise ohne Zuordnung zu Laufzeit aufgelistet (mehrere Einträge, teils Altpreise «Legacy»). Wo die Zuordnung fehlt, steht «nicht zugeordnet».
- **Beschwerden** stammen aus Presseberichten, Trustpilot-/Forenzusammenfassungen und Store-Rezensionen in Suchergebnissen. Sie zeigen **Themen, keine Häufigkeiten**. Automatisch erzeugte Auswertungsseiten (justuseapp, unstar, marlvel, aitoolsbakery) sind als schwache Quellen gekennzeichnet.
- **Nicht belegt** heißt: nicht gefunden oder nicht abrufbar; es heißt nicht «gibt es nicht».
- Preise in **US-Dollar** (US-Store), außer wo anders angegeben. Für DACH weichen Preise ab; nicht geprüft.

**Quellenkürzel** (alle abgerufen 20.12.2026):

| K | URL |
|---|---|
| A-Hevy | https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350 |
| A-Strong | https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577 |
| A-Fitbod | https://apps.apple.com/us/app/fitbod-workout-fitness-plans/id1041517543 |
| A-Free | https://apps.apple.com/us/app/id654810212 |
| A-Alpha | https://apps.apple.com/us/app/gym-workout-alpha-progression/id1462277793 |
| A-Boost | https://apps.apple.com/us/app/boostcamp-gym-workout-fitness/id1529354455 |
| A-Runna | https://apps.apple.com/us/app/id1594204443 |
| A-Strava | https://apps.apple.com/us/app/strava-run-bike-hike/id426826309 |
| A-Garmin | https://apps.apple.com/us/app/garmin-connect/id583446403 |
| A-TP | https://apps.apple.com/us/app/id408047715 |
| A-MJL | https://apps.apple.com/us/app/id1554077178 |
| A-Metric | https://apps.apple.com/us/app/metric-vbt/id1595510857 |
| A-OnForm | https://apps.apple.com/us/app/id1490334045 |
| W-Alpha | https://alphaprogression.com/en/pricing |
| W-Boost | https://www.boostcamp.app/pricing |
| W-TP | https://www.trainingpeaks.com/pricing/for-athletes/ |
| W-Kinovea | https://www.kinovea.org/ |
| W-Metric | https://www.metric.coach/articles/metric-vbt-pro-barbell-velocity-tracking-app |
| S-GarminPreis | https://www.tomsguide.com/wellness/smartwatches/garmin-launches-a-paywall-here-are-all-the-premium-connect-features-that-will-cost-you-usd6-99-a-month (Überschrift: 6,99 $/Monat; Datum der Seite nicht erkennbar; Suchergebnis nennt Start März 2025 und 69,99 $/Jahr – **Jahrespreis nur aus Suchzusammenfassung, aktueller Preis nicht erneut geprüft**) |
| S-HevyTrainer | https://help.hevyapp.com/hc/en-us/articles/38385724273047 und https://www.hevyapp.com/announcing-hevy-trainer/ (Inhalt aus Suchzusammenfassung; hevyapp.com selbst lieferte beim Abruf HTTP 403) |
| S-PeerJ | https://peerj.com/articles/17789 (Abruf 403; Inhalt nur aus Suchzusammenfassung) |

## 2. Vergleichsmatrix

Legende: ● belegt vorhanden · ◐ teilweise / eingeschränkt · ○ nicht gefunden / nicht belegt · – nicht Zweck der App.
«Bewertung» = Apple App Store US, Stand 20.12.2026.

### 2a. Training und Planung

| App | Bewertung (Apple US) | Preis (Apple US, Pro/Premium) | Logging | Planung / Programme | Automatik (Progression, KI) | Offline | Quelle |
|---|---|---|---|---|---|---|---|
| **Hevy** | 4,9 · 110K | 2,99 $/Mon., 23,99 $/Jahr, 74,99 $ einmalig (zweiter Eintrag 3,99 $ ohne Zuordnung) | ● Sätze, Wdh., Dauer, RPE, Supersätze, Drop-/Warm-up-Sätze | ◐ Routinen; «Hevy Trainer» (Pro) baut Programm | ◐ Trainer: Programm + Hinweis, wann Gewicht steigt; laut Hevy **keine KI** | ● «Offline workouts with sync» | A-Hevy, S-HevyTrainer |
| **Strong** | 4,9 · 109K | 4,99 $/Mon., 29,99 $/Jahr (weitere Einträge 19,99 $ [6 Mon.], 23,99 $, 79,99 $/99,99 $ «Forever» – nicht zugeordnet) | ● Satzarten, Supersätze, 1RM, PRs | ◐ Routinen (frei: 3) | ○ keine Progression belegt | ○ nicht belegt (Cloud-Sync genannt) | A-Strong |
| **Fitbod** | 4,8 · 293K | 12,99 $ bzw. 15,99 $/Mon.; 79,99 $ bzw. 95,99 $/Jahr (zwei Preisstufen, Zuordnung unklar); Alt-Einträge 9,99/7,99/59,99/49,99 $ | ● | ● KI-Workouts nach Niveau, Ziel, Ausrüstung | ● algorithmisch, passt an Rückmeldung an | ○ nicht belegt | A-Fitbod |
| **Freeletics** | 4,6 · 22K | «Training Coach» 34,99–79,99 $, «Training + Nutrition» 49,99–89,99 $ (10 Einträge, Laufzeit nicht zugeordnet) | ◐ Workouts, Streaks, Badges | ● 30 «Journeys», Workout-Builder | ● «AI Coach» passt Einheit an | ○ nicht belegt | A-Free |
| **Alpha Progression** | 4,9 · 2,4K | 12,99 $/Mon., 79,99 $/Jahr (14 Tage Test); Legacy 24,99 $ / 99,99 $ | ● frei, ohne Konto, **offline** | ● Pro: generierte Pläne, Periodisierung, Deloads | ● Pro: empfohlenes Gewicht und Wdh. je Satz | ● laut Store-Seite | A-Alpha, W-Alpha |
| **Boostcamp** | 4,9 · 12K | Web: 14,99 $/Mon. oder 59,99 $/Jahr (7 Tage Test); Store listet 11,99–79,99 $ ohne Zuordnung | ● RPE/RIR/e1RM | ● 11.000+ bzw. 14.000+ Programme (Store vs. Web, Zahlen widersprechen sich), 130+ Coach-Programme | ● Pro: Auto-Progression, KI-Programm per Fragebogen | ● «offline use» | A-Boost, W-Boost |
| **Runna** | 4,8 · 37K | Premium 19,99 $ bzw. 119,99 $ (Laufzeit nicht zugeordnet) | ◐ Lauf, Strength-Routinen | ● Lauf-Pläne 5 km–Ultra, adaptiv | ● adaptive Pläne (Herstellerangabe) | ○ nicht belegt | A-Runna |
| **Strava** | 4,8 · 384K | 11,99 $/Mon.; 79,99 $/Jahr; 5,99 $ (1 Mon.), 59,99 $ (1 Jahr) teils anderer Plan; Familie 139,99 $; «Strava + Runna» 149,99 $ | ● 50+ Sportarten, Kraft aus Geräten/Apps importiert | ◐ Routen, Training Log | ◐ «Athlete Intelligence» (KI-Einsichten) | ○ nicht belegt | A-Strava |
| **Garmin Connect** | 4,4 · 61K | App kostenlos (iOS: keine In-App-Käufe gelistet); **Connect+ 6,99 $/Mon. (S-GarminPreis)**; Jahrespreis 69,99 $ nur Suchzusammenfassung | ◐ Aktivitäten vom Gerät | ● eigene Workouts/Kurse | ◐ Connect+: «Active Intelligence» | – (Uhr zeichnet auf) | A-Garmin, S-GarminPreis |
| **TrainingPeaks** | 4,7 · 13K | Apple: 19,99 $/Mon., 48,99 $ Quartal, 119,99 $ oder 134,99 $/Jahr; Web: 19,95 $/Mon., 134,99 $/Jahr | ◐ Import/Sync | ● Planung, Saison, Coach-Plattform | ● Fitness/Form-Kennzahlen (Premium) | ○ nicht belegt | A-TP, W-TP |

### 2b. Diagnostik und Bewegungsanalyse

| App | Bewertung (Apple US) | Preis | Tests / Diagnostik | Messfehler / Validierung | Bewegungsanalyse | Quelle |
|---|---|---|---|---|---|---|
| **My Jump Lab** | 4,6 · 269 | 5,99 $/Mon., 39,99 $/Jahr, 119,99 $ einmalig (7 Tage Test) | ● 30+ Tests: CMJ/SJ/DJ, Kraft-Geschwindigkeitsprofil, RSI, Sprint, Richtungswechsel, Mobilität, HRV, Nordic | ○ Store-Seite nennt keine Fehlerbänder | ● markerlose Kamera (Sprung, VBT, Gelenkwinkel), A12+ | A-MJL |
| **Metric VBT** | 4,0 · 47 | 10,99 $/Mon., 64,99 $/Jahr; Coach 19,99–119,99 $, 34,99 $/Mon. (+20) | ◐ Last-Geschwindigkeits-Profil, 1RM-Schätzung | ◐ PeerJ-Studie 2024 (Suchzusammenfassung): weite Übereinstimmungsgrenzen gegen 3D-MoCap, Autoren sehen Genauigkeitsbedenken; Hersteller wirbt mit Validierung | ● Hantelweg, Geschwindigkeit, Videoanalyse | A-Metric, W-Metric, S-PeerJ |
| **OnForm** | 4,8 · 8,8K | 9,99 $ / 14,99 $ Monat (Einzelpersonen); Coach 19,99–59,99 $/Mon.; Personal 4,99 $/Mon., 49,99 $/Jahr | – | – | ● Videovergleich, 240 fps, Markup, Auto-Erkennung Golf/Baseball | A-OnForm |
| **Kinovea** | nicht belegt (kein Store) | **kostenlos**, Open Source, Spenden; nur Windows-Installer verlinkt | – | – | ● Video annotieren, verlangsamen, tracken, messen | W-Kinovea |

## 3. Kurzprofile

**Hevy** – Reiner Kraft-Logger mit Social-Funktion (Feed, Freunde), Apple-Watch-App, Strava-Sync, Progress-Fotos. Preis niedrig (Pro 23,99 $/Jahr). «Hevy Trainer» (Pro) erzeugt Programme aus Ziel, Erfahrung, Ausrüstung und gibt Steigerungshinweise; Hevy nennt es algorithmisch, «ohne KI». *Beschwerden:* Die Bezahlschranke ist das meistgenannte Thema (Rezensionen in Suchergebnissen); die genauen Free-Limits widersprechen sich zwischen Hevy-Seite («mehr als 4 Routinen», «mehr als 7 eigene Übungen» laut Suchzusammenfassung) und Store-Beschreibung («unbegrenzt» mit Pro) – nicht eindeutig. Unabhängiger Test: bei Programmierungshilfe «liefert Hevy nicht» (Quelle: dr-muscle.com, Suchsnippet). Quellen: A-Hevy, S-HevyTrainer.

**Strong** – Minimalistischer Logger, Satzarten, 1RM, Plattenrechner, Apple Watch, CSV-Export. Free: unbegrenzte Workouts, **3 eigene Routinen**; Pro 4,99 $/Mon. oder 29,99 $/Jahr. *Beschwerden:* die 3-Routinen-Grenze (Rezensionen in Suchergebnissen); mehrere Store-Preislisten ohne klare Zuordnung. Keine Progressionslogik belegt. Quelle: A-Strong.

**Fitbod** – KI-generierte Einheiten aus Niveau, Ziel, Ausrüstung; 1000+ Übungen mit Video; Apple Health/Strava/Fitbit/Watch. Größte Nutzerbasis der reinen Kraftplaner (293K Bewertungen). Preise 2026 laut Quellen uneinheitlich (12,99/15,99 $/Mon.). *Beschwerden:* wiederholte, zu generische Einheiten für Fortgeschrittene; Abo-Verwaltung und langsamer Support (Trustpilot-Zusammenfassungen, Suchergebnisse). Quellen: A-Fitbod, Suche «Fitbod review 2026».

**Freeletics** – Bodyweight-HIIT/Calisthenics, später auch Gewichte und Cardio; «AI Coach» passt Einheiten an; Streaks, Badges, Skill-Progressionen; getrennte Nutrition-App. Teuerste Abo-Linie der Trainings-Apps (34,99–89,99 $). *Beschwerden (Trustpilot, April/Mai 2026):* automatische Verlängerung ohne Erinnerung (Beispiel 109 € jährlich), Rückerstattung nach Berufung auf die AGB verweigert, Kündigungsweg unklar. Quelle: A-Free; Trustpilot-Seite freeletics.com laut Suchzusammenfassung.

**Alpha Progression** – Deutscher Anbieter (Alpha Progression GmbH); Kraft-Logger **ohne Konto, offline**, Pro mit generierten Plänen, Gewichts-/Wdh.-Empfehlung je Satz, Periodisierung, Deloads, 795 Übungsvideos, 14 Sprachen. Preis höher als Hevy/Strong (79,99 $/Jahr). Viele Pro-Funktionen entsprechen dem, was KYDON im Plan-Bereich aufbaut – mit dem Unterschied: Alpha empfiehlt Lasten, KYDON bewusst nicht (Doktrin). *Beschwerden:* nicht belegt (nur 2,4K Store-Bewertungen). Quellen: A-Alpha, W-Alpha.

**Boostcamp** – Größte Programmbibliothek (Zahl widersprüchlich: 11.000+ Store, 14.000+ Web), kostenloser Kern ohne Werbung, Auto-Progression und KI-Programm in Pro, Live Activities, Watch-App. Günstig (59,99 $/Jahr). *Beschwerden (Suchsnippets, Fortune-Test):* Fehler (abgeschlossenes Workout erscheint am Folgetag erneut), Spendenaufforderungen bei einigen Programmen, Anleitungen für Einsteiger nicht klar. Quellen: A-Boost, W-Boost, fortune.com/article/boostcamp-review.

**Garmin Connect** – Begleit-App der Garmin-Uhren: Aktivitäten, Gesundheitsmetriken, Workouts/Kurse, Sync mit Strava/MyFitnessPal/Apple Health. Kostenlos; **Connect+** (seit März 2025) mit KI-Einsichten, Performance-Dashboard, 30 Tage Test. Bewertung 4,4 (61K). *Beschwerden:* Sync-/Verbindungsprobleme nach Updates (iOS 5.21, Januar 2026; Garmin bestätigte Behebung mit 5.21.1 laut Notebookcheck-Zusammenfassung), Bezahlschranke für Connect+ (Presse). Quellen: A-Garmin, S-GarminPreis; Suchergebnisse Notebookcheck/Gadgets&Wearables.

**TrainingPeaks** – Plattform für Ausdauertrainer: Saisonplanung, Kennzahlen (Fitness/Form), Coach-Edition (laut Suchzusammenfassung ab 21,99 $/Mon., Zahl nicht an der Originalseite geprüft). Premium für Athleten ca. 135 $/Jahr. *Beschwerden:* iOS-App langsam, Training auf dem Telefon umständlich zu planen, häufige Abo-Aufforderungen (Suchzusammenfassung, Stand März 2026, AppFollow). Quellen: A-TP, W-TP.

**Runna** – Laufplan-App mit adaptiven Plänen, Watch-Integration (Apple, Garmin, COROS, Suunto, Fitbit), Strength-Routinen; gehört inzwischen zum Strava-Umfeld (Strava-Bündel «Strava + Runna» 149,99 $ laut Store). *Beschwerden (Trustpilot 2026, Suchzusammenfassung):* App-Fehler, Support reagiert spät, Preis gegenüber Stabilität als zu hoch empfunden. Quelle: A-Runna, A-Strava.

**Strava** – Soziales Netzwerk für Ausdauer; 50+ Sportarten; Abo mit Routen, Auswertungen, KI («Athlete Intelligence»). Größte Reichweite in dieser Liste. *Beschwerden:* Preiserhöhungen 2023 mit schlechter Kommunikation; «Year in Sport» hinter Bezahlschranke (Presse, Datum der Meldung nicht eindeutig). Quelle: A-Strava, Suchergebnisse road.cc/techradar.

**My Jump Lab** – Der nächste echte Verwandte von KYDON im Diagnostik-Teil: 30+ Tests per Kamera/Sensor, Teams per iCloud, CSV-Export, Mac/iPad/iPhone. Autor: Carlos Balsalobre (Entwicklerangabe). Preis moderat (39,99 $/Jahr). Wenig Bewertungen (269). Fehlerband/Messfehler-Urteil nicht belegt. Quelle: A-MJL.

**Metric VBT** – iPhone-VBT: Hantelgeschwindigkeit, Hantelweg, Last-Geschwindigkeits-Profil. Bewertung 4,0 (47). Eine unabhängige Studie (PeerJ 2024) fand weite Übereinstimmungsgrenzen und äußerte Genauigkeitsbedenken (Zusammenfassung aus Suche, Volltext nicht abrufbar). Quellen: A-Metric, W-Metric, S-PeerJ.

**OnForm** – Videoanalyse für Coaches: Vergleich, Markup, 240 fps, Messaging, Team-Konten. Fokus Golf/Baseball. Bewertung 4,8 (8,8K). Kein Test- oder Kennzahlenmodell. Quelle: A-OnForm.

**Kinovea** – Kostenloses Windows-Werkzeug für Videoanalyse (Annotation, Tracking, Messung), kein Mobilgerät, keine Daten-/Testverwaltung. Quelle: W-Kinovea.

## 4. KYDON-Einordnung

KYDON-Stand laut Repository-Dokumenten (nicht neu geprüft): Testkatalog 125 Tests, Referenzen mit Qualitätsstufe, Veränderung nur gegen den Messfehler, Radar/Performance Score, Testtag und Gruppentest, Coach-Modus mit Teams, Trainingslog, Workout-Player, Planbauer aus Regelregister (Regeln `unreviewed`, nur hinter Vorschauschalter), Kamera-Wiederholungszähler, Laufanalyse und Hantelweg (experimentell), Läufe-Auswertung per Dateiimport, HRV per BLE-Brustgurt (nur Chrome/Edge), 8 Sprachen, offline zuerst, Konto Pflicht. PWA; keine Store-App (Capacitor-Weg geplant, `docs/native-app.md`).

### 4.1 Vorhandene Stärken (gegenüber den hier untersuchten Apps)

1. **Messfehler-basiertes Urteil** («besser/schlechter» nur über dem typischen Fehler, ab vier Messungen). In keiner der untersuchten Store-Beschreibungen belegt; bei My Jump Lab nicht belegt. Das ist KYDONs deutlichste Eigenheit.
2. **Referenzwerte mit Quelle und Qualitätsstufe, Schweigen statt Platzhalter.** Bei den Wettbewerbern keine Entsprechung belegt.
3. **Testkatalog mit Protokoll** (125 Tests über Ausdauer, Kraft, Power, Schnelligkeit, Agilität). My Jump Lab hat 30+ Tests, überwiegend Sprung/Sprint/Mobilität/VBT; die breite Feldtest-Batterie (Ausdauer, Kraftausdauer, Kondition) ist dort nicht belegt.
4. **Gruppentest, Testtag und Wirksamkeitsnachweis für Trainer** in allen Preisstufen. My Jump Lab hat Teamfreigabe per iCloud und Vergleich mit Team-Benchmarks, aber keinen Wirksamkeitsnachweis belegt.
5. **Offline-Messung als Prinzip**, kein Cloud-Zwang für das Messen (Alpha Progression und Boostcamp sind offline-fähig, aber beim Logging, nicht bei Diagnostik).
6. **Zahlenwächter / Ehrlichkeitsregeln** (kein Perzentil ohne Kohorte, Prognose mit Band, keine Prozent-Chance für Zielzeit) – bei keinem Wettbewerber belegt.
7. **8 Sprachen** inkl. nordische und niederländische; Alpha Progression nennt 14 Sprachen (Store), Fitbod/Hevy: nicht belegt.
8. **Fairer Preis ohne Reportzähler, ohne Löschdruck** (Zählung nach gemessenen Athleten im Jahr). Vergleichbar günstig: Plus 49 €/Jahr liegt zwischen Boostcamp (59,99 $) und Hevy (23,99 $) – *Preise in verschiedenen Währungen, nicht umgerechnet.*

### 4.2 Fehlende marktübliche Grundfunktionen

Die Spalte «Beleg» nennt, wo der Markt es zeigt. KYDON-Seite: nach Dokumenten, nicht nach Geräteprüfung.

| # | Funktion | Marktbeleg | KYDON-Stand |
|---|---|---|---|
| 1 | **Store-App (iOS/Android)** mit Push, Widgets, Lock-Screen/Live-Activity | Hevy, Boostcamp, Alpha: Live Activities; alle Apple-Seiten | PWA; Capacitor-Weg dokumentiert, nicht gebaut; Push auf iPhone nur als PWA |
| 2 | **Apple Watch / Wear OS** (Satz abhaken, Puls, Pause) | Hevy, Strong, Boostcamp, Freeletics, Runna | nicht vorhanden |
| 3 | **Apple Health / Health Connect** Ein-/Ausgabe | Hevy, Strong, Alpha, Boostcamp, Fitbod, Garmin, Strava | nur als Plan in `native-app.md` |
| 4 | **Direkte Anbindung an Strava/Garmin/Wearables** (nicht Dateiimport) | Runna, Fitbod, Hevy (Strava-Sync), Garmin–Strava | Datei-Import; Strava-Anbindung als Plan, braucht Freigabe |
| 5 | **Last-/Gewichtsvorschlag je Satz** (Auto-Progression) | Alpha, Boostcamp, Hevy Trainer, Fitbod | bewusst nicht (Doktrin §2.2); nur Anpassungen mit Regelbeleg im Plan, Regeln ungeprüft |
| 6 | **Übungsbilder/-videos für das Trainingslog** | Strong (animierte Videos), Alpha (795 Videos), Fitbod (1000+) | Doku: «die 72 Übungen noch nicht» (Stand 3.10.; mit R11.1/R11.2 in Arbeit) |
| 7 | **Programmbibliothek / Vorlagen von Dritten** | Boostcamp (11.000–14.000 Programme), Hevy | Planbibliothek vorhanden (`docs/trainingsbibliothek.md`), Umfang nicht verglichen |
| 8 | **Social-/Freunde-Funktion** | Hevy, Strava, Boostcamp | bewusst nicht (PRD: «Feed nein») – Entscheidung, keine Lücke |
| 9 | **Plattenrechner, Warm-up-Rechner, Satzarten** | Strong, Alpha, Boostcamp, Hevy | laut `docs/vollbild-workout.md` bzw. `workout-player-vorschlaege.md` als Ziel genannt; Umsetzungsstand nicht an Code geprüft (**nicht belegt**) |
| 10 | **Export in gängige Formate (CSV) und Import aus Strong/Hevy** | Strong CSV, Alpha CSV | CSV-Export/Import vorhanden, Import aus Strong/Hevy vorhanden |

Zeilen 8 und 10 sind keine Lücken (8 Entscheidung, 10 erfüllt) und stehen nur zur Vollständigkeit.

### 4.3 Sinnvolle kurzfristige Verbesserungen (klein, im bestehenden Konzept)

Jeder Vorschlag hält die harten Regeln ein (Fachlogik in `src/domain`, keine Referenzwerte ohne Quelle, 8 Sprachen).

1. **Ein-Satz-Vergleich «letztes Mal» im Player/Log.** Alle Logger zeigen den letzten Wert neben dem Eingabefeld (Hevy, laut `docs/workout-player-vorschlaege.md` ebenfalls als Vorbild genannt). Vorschlag: «Letztes Mal: 80 kg × 5» als reine Anzeige, ohne Empfehlung – verträgt sich mit Doktrin §2.2.
2. **Kostenloser Erstkontakt für die Diagnostik: ein Testergebnis ohne Konto-Zwang vor dem Registrieren.** Alpha («frei, ohne Konto») zeigt, dass der Einstieg ohne Konto zum Markt gehört; KYDON hat Konto Pflicht. Kleiner Schritt im Rahmen der Regeln: Demo mit Beispieldaten existiert; zusätzlich eine lokale, nicht abgeglichene Erstmessung mit Aufforderung zum Konto nach dem ersten Ergebnis. (**Entscheidungsbedarf:** Konto-Pflicht ist Produktprinzip, `prd.md` §5; nur nach Freigabe.)
3. **Abo-Transparenz als Wettbewerbsvorteil sichtbar machen.** Freeletics (Trustpilot, 2026) und Strava (2023) zeigen, wie viel Ärger Verlängerung und Preiskommunikation erzeugen. KYDON hat «Nie mitten am Testtag sperren» und anteilige Hochstufung; Vorschlag: Verlängerungserinnerung 7 Tage vorher, Kündigung in zwei Tippen, Preisseite nennt Laufzeit und Verlängerung im ersten Satz. Kein neuer Code im Domainteil, nur Texte und Billing-Screen (Preise ändert niemand ohne Freigabe).
4. **Messfehler-Hinweis beim Teilen sichtbar machen:** Performance Card und Bericht enthalten «innerhalb der Schwankung» bereits; Vorschlag, dies auch im Share-Text zu führen. Kein Wettbewerber belegt dies; stärkt das Unterscheidungsmerkmal.
5. **Veröffentlichung der Messfehler- und Validierungsangaben je Kamera-Funktion** (Wiederholungszähler, Lauf, Hantelweg). Metric VBT wurde unabhängig mit weiten Übereinstimmungsgrenzen bewertet (PeerJ, nur Zusammenfassung); KYDON zeigt Fehlerbänder aus künstlicher Prüfung. Vorschlag: auf der Funktionsseite offen schreiben, dass die Bänder aus künstlicher Prüfung stammen und noch nicht aus Vergleich mit Labormessung (R11.9/echtgeraete-pruefplan). Reine Textänderung; senkt Rechts- und Reputationsrisiko.
6. **Plattenrechner und Warm-up-Rechner**, falls im Player noch nicht umgesetzt: rein rechnerisch, ohne Dosierungsaussage, Marktstandard (Strong, Alpha, Boostcamp). Zuerst prüfen, ob schon vorhanden (nicht belegt).
7. **«Fortschrittsmoment» nach dem Wiederholungstest** (laut `kydon-gesamtumfang.md` Phase 4, nicht gebaut): ein Satz, nur über dem Messfehler. Gibt das Streak-/Badge-Gefühl der Wettbewerber, aber ehrlich.

### 4.4 Mögliche Alleinstellungsmerkmale

Diese sind **nach Recherche** bei den untersuchten Apps nicht belegt; das ist keine Garantie, dass sie nirgends existieren (z. B. Labor-/Profisoftware wurde nicht untersucht).

1. **Veränderungsurteil nur gegen den eigenen typischen Fehler** über eine breite Testbatterie. Alle Logger zeigen PRs und Kurven ohne Fehlerbewertung; My Jump Lab zeigt Messwerte ohne belegtes Fehlerband.
2. **Feldtest-Batterie mit Quellen- und Qualitätsstufe** und ausdrücklichem «keine Referenz vorhanden». Die anderen Apps liefern Normen entweder gar nicht oder undokumentiert.
3. **Wirksamkeitsnachweis für Trainer** (hat die Gruppe nach dem Block über dem Messfehler zugelegt?) in jeder Stufe. TrainingPeaks bietet Kennzahlen über Leistung, My Jump Lab Teamvergleich; ein Wirksamkeitsnachweis ist bei beiden nicht belegt.
4. **Schleife Test → Lücke → belegte Regel → Messung am Blockende** (Training Engine). Die Konkurrenz plant aus Algorithmus/Erfahrung; die Verbindung von Diagnostikwerten mit nachvollziehbarer Quellenregel ist bei keiner untersuchten App belegt. **Aber:** Regeln sind `unreviewed`; ohne fachliche Prüfung kein Alleinstellungsmerkmal, sondern ein Risiko.
5. **Offline-Diagnostik für Gruppen in der Halle** (Kiosk/Testtag). My Jump Lab arbeitet mit iCloud-Freigabe (Apple-Ökosystem); offline-Betrieb auf Android/Web nicht verglichen.
6. **Ehrlichkeit als Produkt:** Prognose mit Band, «nie Prozent-Chance» bei Zielzeiten (Läufe). Runna/Strava/Garmin Connect+ zeigen KI-Aussagen; ob dort Unsicherheit ausgewiesen wird, ist nicht belegt.

### 4.5 Langfristige Erweiterungen (separate Entwicklungsvorschläge – nicht Teil von R11)

| ID | Vorschlag | Begründung | Voraussetzung |
|---|---|---|---|
| L1 | Native Apps (Capacitor) mit Apple Health/Health Connect, Watch-Companion | Marktstandard; schließt Lücken 1–3 | Entwicklerkonten, Store-Prüfung, Datenschutztexte, Gerätetests |
| L2 | Direkte Strava-/Garmin-Anbindung | Lücke 4; vermeidet Datei-Import | Entwicklerfreigaben der Anbieter, Rechtstext |
| L3 | Externe Validierung der Kamera-Funktionen gegen Referenz (Kraftplatte, Lichtschranke, Hantel-Encoder) | Metric-VBT-Studie zeigt, wie Kamera-Messungen bewertet werden; KYDON-Bänder sind künstlich | Labor-/Vereinskooperation, Echtgerätetests |
| L4 | Fachprüfung der Trainingsregeln (`unreviewed` → geprüft) | Nur geprüfte Regeln sind marktfähiges Differenzmerkmal | benannte fachkundige Person (Betreiberentscheidung) |
| L5 | Montags-Cockpit, Check-in-Quote für Trainer (Wochenrhythmus) | Hebt tägliche Nutzung (Diagnostik allein ist selten); laut KYDON-Selbsteinschätzung der Kernzahler-Hebel | 5-Trainer-Probe, Schema-Änderung |
| L6 | Community-Kohorten (Perzentile aus eigenen Daten) | Heute nur 4 Tests mit Bevölkerungsreferenz (`preise.md`) | Einwilligung, Datenmenge, Datenschutzprüfung |
| L7 | Strukturierte Pläne an Uhren senden (Garmin/COROS via Dritt-API) | Runna, TrainingPeaks bieten das | API-Freigaben, Aufwand hoch |
| L8 | Mess-Hardware-Anbindung (Lichtschranke, Kraftplatte, Encoder) | Für Trainerzielgruppe Mehrwert gegenüber reinen Kamera-Apps | Hardware-Partner |

## 5. Wiederkehrende Beschwerden im Markt (als Gestaltungshinweis)

Themen, nach Belegstärke geordnet; nur als Themen, keine Häufigkeiten.

1. **Bezahlschranke / Limits im Gratisteil** – Hevy, Strong (3 Routinen), Garmin Connect+, Strava (Year in Sport). Quellen: A-Strong, Suchergebnisse.
2. **Abo-Kommunikation, Verlängerung, Kündigung** – Freeletics (Trustpilot 2026), Strava (2023), Fitbod (Trustpilot).
3. **Stabilität und Sync** – Garmin Connect (iOS 5.21), Runna (Trustpilot 2026), Boostcamp (Fehler im Wiederholen von Workouts), TrainingPeaks (iOS langsam).
4. **Generische Pläne für Fortgeschrittene** – Fitbod, Hevy (ohne Programmierungshilfe).
5. **Support-Reaktionszeit** – Runna, Fitbod.
6. **Kamera-Genauigkeit** – Metric VBT (PeerJ-Studie).

## 6. Offene Punkte dieser Recherche

- Google-Play-Werte, Downloadzahlen und Preise in EUR (DACH): **nicht belegt**.
- Garmin Connect+: aktueller Preis nach März 2025 nicht erneut geprüft. Jahrespreis 69,99 $ nur aus Suchzusammenfassung.
- TrainingPeaks Coach Edition (21,99 $/Mon.) und Hevy-Limits: nur aus Suchzusammenfassungen, nicht an Originalseite.
- PeerJ-Studie (Metric VBT): Abruf der Volltextseite scheiterte (403); Aussage nur aus der Suchzusammenfassung; vor einer öffentlichen Behauptung die Studie selbst lesen.
- Nicht untersucht: Intervals.icu, TrainerRoad, Whoop, Output, Vitruve, Sprint-/Lichtschrankensysteme, Freeletics-Nutrition. Wegen Bereichsgrenze (Auftrag: zehn Apps plus 2–4 Diagnostik).
- Funktionsstand von KYDON beruht auf Dokumenten; R11.0 (Funktionsmatrix) ist die maßgebliche Prüfung.
