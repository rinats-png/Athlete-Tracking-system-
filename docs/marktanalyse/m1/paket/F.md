# Paket F: Nutzerprobleme aus öffentlichen Quellen

Stand: 21.12.2026. Branch: `research/kydon-marktanalyse-m1`.
Rohdaten: `daten/F-probleme.csv` (90 Einträge). Quellenregister: `quellen/F.csv`.
Keine Nutzernamen, keine vollständigen Texte fremder Beiträge gespeichert.

## 1. Ergebnis in Kürze

- **Stichprobe: 90 Einzelbeiträge aus 9 Quellen, 6 Produkten, 3 Quelltypen.** Das Ziel von
  300 Beiträgen, 15 Produkten und 5 Quelltypen ist **nicht erreicht**. Die Zahl ist ehrlich
  berichtet und nicht aufgefüllt.
- **Die Stichprobe ist nicht repräsentativ.** 82 von 90 Einträgen stammen von Bewertungsportalen
  (Trustpilot, PissedConsumer). Diese Portale ziehen überproportional Beschwerden über Abrechnung
  und Kündigung an. Freeletics stellt 39 der 90 Einträge.
- **Häufigstes Problem in dieser Stichprobe: Kundenservice (42 %), Kündigung/Verlängerung (38 %)
  und Abrechnung/Erstattung (29 %).** Das sind Abo- und Store-Themen, die ein Produktfeature
  nicht löst.
- **Kamerazählung und Übungserkennung spielen in dieser Stichprobe kaum eine Rolle:** 2 von 90
  Einträgen nennen Kamerazählung oder Übungserkennung als Problem (2 %). Hinzu kommen 2 KI-bezogene
  Einträge (eine Sorge, eine positive Rückmeldung). Das ist ein wichtiger Befund gegen die Annahme,
  die automatische Bewegungsanalyse sei das größte Frusterlebnis am Markt. Ob das stimmt, lässt
  sich mit dieser Stichprobe nicht entscheiden, weil die Quellen die Kamera-Thematik
  kaum abdecken (Reddit, Google Play und Peloton-Foren waren nicht erreichbar).

## 2. Methodik

**Erreichbare Wege:** WebSearch mit Produktnamen und Problembegriffen (DE/EN), WebFetch einzelner
öffentlicher Seiten (Bewertungsportal-Seiten, App-Store-Seiten, Produkt-Seiten mit Kommentaren,
Forumsseiten). Keine Konten, keine API, keine Scraper-Bibliotheken, keine Kontaktaufnahme.

**Extraktion:** Die Beiträge wurden über WebFetch mit einer festen Abfrage (Datum, Sterne,
Sprache, Stimmung, Problemkategorien) ausgelesen. Die Abfrage übernimmt ein Hilfsmodell.
**Diese Extraktion habe ich nicht Beitrag für Beitrag gegengelesen.** Die Ergebnisse sind damit
eine Stufe D (Extraktion ohne Gegenprüfung). Ein Hinweis: Bei der Sprachangabe zweier
Trustpilot-Abrufe von Freeletics widersprachen sich die Ergebnisse (ein Abruf sagt "englisch",
der gefilterte Abruf "deutsch"). Deshalb sind die 21 DE-Einträge als "de-Filter (unsicher)"
markiert.

**Reddit:** Der direkte Abruf einer Reddit-Suchseite wurde verweigert. Die Websuche mit
`site:reddit.com` lieferte keine Reddit-Seiten. **Reddit ist in dieser Stichprobe nicht vertreten.**
Das ist eine Lücke, keine Aussage über Reddit.

**Google Play:** Keine Play-Store-Seiten in den Suchergebnissen. **Nicht vertreten.**

**Peloton-Foren (Apple Discussions, Fitbit Community):** Die Abrufe wurden auf andere Domains
umgeleitet und lieferten keinen Inhalt. **Nicht vertreten.**

**Zeitraum:** Beiträge von 2019 bis 2026. 78 Einträge sind datiert und liegen innerhalb der letzten
24 Monate. 7 Einträge sind älter als 24 Monate (Freeletics App Store 2019/2020, Gymondo 2022,
Gymondo 2024 (Juli), Freeletics Trustpilot 2023). 5 Einträge sind undatiert oder nur relativ datiert
(Count My Reps, CoachAI).

**Hinweis zur Injection:** Eine App-Store-Seite (Count My Reps) enthielt im Seitentext eine
Anweisung. Sie wurde nicht befolgt und nur als Seiteninhalt vermerkt.

## 3. Stichprobe

| Quelltyp | Quellen | Einträge |
|---|---|---|
| Bewertungsportal | Trustpilot (Freeletics, Gymondo, Fitbod, Trainerize), PissedConsumer (Trainerize) | 82 |
| App Store | Freeletics (DE/EN-Seite), Count My Reps | 4 |
| Produkt-Feedback / Kommentare | Product Hunt (CoachAI) | 4 |
| Reddit, Google Play, Peloton-Foren | nicht erreichbar | 0 |

| Produkt | Einträge | davon negativ | Quellen |
|---|---|---|---|
| Freeletics | 39 | 25 (64 %) | Trustpilot (2 Abrufe), App Store |
| Trainerize | 16 | 9 (56 %) | Trustpilot, PissedConsumer |
| Gymondo | 15 | 9 (60 %) | Trustpilot |
| Fitbod | 15 | 9 (60 %) | Trustpilot |
| CoachAI | 4 | 0 (0 %) | Product Hunt |
| Count My Reps | 1 | 1 (100 %) | App Store |

Sprache: 69 englisch, 21 "de-Filter (unsicher)". Stimmung: 53 negativ, 26 positiv, 11 neutral.
Ein Eintrag mit Anmerkung "Wunsch", ein "Sorge"; alle übrigen sind beobachtete Aussagen.

**Warum nicht 300?** Die Trustpilot-Seiten liefern nur jeweils die ersten 15 Einträge pro Abruf.
Für mehr Einträge müsste man weitere Seiten abrufen. Das war in dieser Sitzung nicht geplant und
würde bei jeder Seite einen eigenen Extraktionsschritt brauchen. Die übrigen Quelltypen (Reddit,
Google Play, Foren) waren nicht erreichbar. 10.000 oder mehr Beiträge sind ohne Massenabruf
nicht erreichbar und wurden nicht vorgetäuscht.

## 4. Häufigkeiten je Problemkategorie

Mehrfachnennungen sind möglich. Anteil = Einträge mit Kategorie / 90.

| Kategorie | absolut | Anteil | Anmerkung |
|---|---|---|---|
| Kundenservice (zusätzlich) | 38 | 42,2 % | meist Erstattung und Kündigung, geschlossene Tickets, Chatbot |
| Kündigungsgrund | 34 | 37,8 % | Verlängerung ohne Erinnerung, schwierige Kündigung |
| Abrechnung/Erstattung (zusätzlich) | 26 | 28,9 % | Erstattung abgelehnt, unerwartete Abbuchung |
| Trainingsplan-Qualität | 19 | 21,1 % | Eintönigkeit, nicht anpassbar, Stellen zu leicht/zu schwer |
| Bedienung/Bugs (zusätzlich) | 16 | 17,8 % | Abstürze, Ausfälle, Speicherfehler |
| Abo-Preis zu hoch | 12 | 13,3 % | Jahrespläne, Preisgefühl |
| Sonstiges | 8 | 8,9 % | Rezepte, Coach-Betreuung, Defekt |
| Bezahlschranke | 7 | 7,8 % | Einschränkungen der kostenlosen Version |
| Datenverlust/Sync | 4 | 4,4 % | Trainingsfortschritt geht verloren |
| fehlende Funktion (welche) | 3 | 3,3 % | Favoriten, Tennis, Reha/Senioren-Modus |
| Kamerazählung fehlerhaft | 2 | 2,2 % | 1 beobachtet (Count My Reps), 1 Sorge (CoachAI) |
| Übungserkennung fehlerhaft | 1 | 1,1 % | Count My Reps (Liegestütze) |
| Zahlungsbereitschaft (Hinweis) | 1 | 1,1 % | Preis als angemessen eingeschätzt |
| KI-Funktion nützlich | 1 | 1,1 % | Echtzeit-Haltungskorrektur (CoachAI) |
| KI-Funktion unzuverlässig | 1 | 1,1 % | nur als Sorge, nicht als Fehler berichtet |

**Null Beobachtungen in dieser Stichprobe:** Android-spezifisch, iOS-spezifisch, Werbung,
Datenschutz, Offlinefähigkeit, Bedienung während Training zu langsam, Kamera im Studio störend,
Wechselgrund, Kündigungsgrund bei Wechsel zu anderem Produkt. **Null heißt nicht, dass das Problem
fehlt.** Die Quellen decken diese Themen nicht ab (z. B. Datenschutz und Offlinefähigkeit kommen in
den gelesenen Bewertungen praktisch nicht vor; Android/iOS-Themen fanden sich nur in Peloton-Foren,
die nicht erreichbar waren).

## 5. Normalisiert nach Produkt (Anteil der Einträge des Produkts)

| Kategorie | Freeletics (n=39) | Trainerize (n=16) | Gymondo (n=15) | Fitbod (n=15) |
|---|---|---|---|---|
| Kündigungsgrund | 51 % | 31 % | 27 % | 33 % |
| Abrechnung/Erstattung | 49 % | 6 % | 13 % | 27 % |
| Kundenservice | 41 % | 50 % | 60 % | 33 % |
| Trainingsplan-Qualität | 21 % | 19 % | 27 % | 27 % |
| Bedienung/Bugs | 8 % | 69 % | 7 % | 7 % |
| Abo-Preis zu hoch | 10 % | 19 % | 13 % | 20 % |
| Bezahlschranke | 0 % | 6 % | 33 % | 7 % |
| Datenverlust/Sync | 3 % | 19 % | 0 % | 0 % |

Lesart: Freeletics-Beschwerden sind stark auf Kündigung und Erstattung konzentriert. Trainerize
(Trainerplattform für Coaches) fällt durch Bedienung und Bugs auf (11 von 16). Gymondo nennt
die Bezahlschranke auffällig oft. Die Produktzahlen sind klein (n=15 bis 39), daher nur als Tendenz lesbar.

## 6. Beobachtete Beschwerden und repräsentative Marktaussagen

**Beobachtete Beschwerden (diese Stichprobe):** Alle Zahlen in Abschnitt 4 und 5.

**Repräsentative Marktaussagen:** Keine. Diese Stichprobe ist **nicht repräsentativ**. Sie gibt
keine Auskunft darüber, wie viele Nutzer ein Problem haben oder wie stark es das Kaufverhalten
beeinflusst.

## 7. Liste der häufigsten Probleme

Die Liste der 50 häufigsten Probleme entfällt, weil die Stichprobe unter 300 Beiträgen liegt. Stattdessen
folgt die kurze Liste mit den 8 häufigsten Problemen, jeweils mit den Feldern aus dem Auftrag.
Vertrauen: beobachtet = Einzelbeiträge aus Bewertungsportalen (Stufe D). Lösbarkeit ist eine Einschätzung.

| # | Problem | Häufigkeit | Produkte / Zielgruppe | Intensität | Zahlungsbereitschaft | Lösbarkeit durch KYDON | Aufwand (grob) | Vertrauen |
|---|---|---|---|---|---|---|---|---|
| 1 | Kündigung/Verlängerung ohne Erinnerung | 34 (38 %) | Freeletics, Trainerize, Fitbod, Gymondo; Endnutzer mit Jahres- oder Monatsabo | hoch (Wut, Bankabbuchung) | indirekt: Kunden zahlen ungewollt | Nicht über Features. Über Vertrag und Abo-Gestaltung: Erinnerung vor Verlängerung, einfache Kündigung im Produkt. Eine Abo-Entscheidung, keine Entwicklungsaufgabe. | gering bis mittel | D |
| 2 | Kundenservice schlecht erreichbar | 38 (42 %) | alle, besonders Gymondo und Trainerize | hoch | keine | Teilweise: Erreichbarkeit und Ticketprozess liegen beim Betreiber, nicht im Produkt. | organisatorisch | D |
| 3 | Erstattung abgelehnt / Abrechnung unklar | 26 (29 %) | Freeletics (19 von 26), Fitbod | hoch | gering (Vertrauensverlust) | Nicht über Features. Klare Erstattungsregel und Store-Abrechnung erklären. | gering | D |
| 4 | Trainingsplan-Qualität (eintönig, nicht anpassbar, zu leicht) | 19 (21 %) | Fitbod, Freeletics, Gymondo | mittel | mittel (Plan-Qualität als Kaufgrund) | Grundsätzlich lösbar über Plan-Engine und Anpassbarkeit. Die Doktrin verlangt belegte Regeln. Ein Bezug zu KYDON ist plausibel, aber nicht belegt. | mittel bis hoch | D |
| 5 | Bedienung/Abstürze/Ausfälle | 16 (18 %) | Trainerize (11 von 16) | mittel bis hoch | keine | Lösbar durch Stabilisierung und Offline-Fähigkeit. Im Produkt vorhanden: lokale Messung und Offline-Betrieb laut Doktrin; Stabilität nicht belegt. | mittel | D |
| 6 | Abo-Preis zu hoch | 12 (13 %) | Trainerize, Fitbod, Freeletics, Gymondo | mittel | direkt: Preisgrenze | Nicht über Features. Preisentscheidung im Paket Preise (Paket H). | gering | D |
| 7 | Bezahlschranke (kostenlose Version eingeschränkt) | 7 (8 %) | Gymondo (5 von 7), Fitbod | mittel | direkt | Nicht über Features. Entscheidung über Tarifumfang. | gering | D |
| 8 | Datenverlust/Synchronisation | 4 (4 %) | Trainerize (3 von 4), Freeletics | hoch, aber selten | keine | Lösbar über Speicherlogik und Konto-Sync; KYDON hat Konto und Abgleich mit Supabase (Doktrin: Sync im Profil abschaltbar). Hier liegt eine echte Entwicklungsaufgabe. | mittel | D |

**Kamerabezogene und KI-bezogene Einträge** (Kamerazählung, Übungserkennung, KI-Unzuverlässigkeit,
KI-Nutzen) kommen in der Stichprobe auf 3 von 90 Einträgen (3 %). Die Zahl ist zu klein, um
Schlüsse zu ziehen. Die einzige positive KI-Rückmeldung (Echtzeit-Haltungskorrektur) stammt aus
einem einzelnen Kommentar.

## 8. Ergebnis für die Produktentscheidung (nur als Hypothese)

1. Die stärksten Beschwerden in dieser Stichprobe betreffen Abo, Kündigung und Erstattung. Ein
   Produkt, das Abrechnung transparent macht, kann sich hier abheben. Das ist aber kein
   Kamera-Feature, sondern eine Vertrags- und Kommunikationsentscheidung.
2. Kamerazählung als Verkaufsargument ist mit diesen Daten **nicht belegt**. Die Stichprobe
   enthält kaum Beschwerden darüber. Das spricht nicht dafür, dass Kameras kein Problem sind. Es
   spricht dafür, dass diese Quellen darüber wenig schreiben.
3. Zahlungsbereitschaft ist in den Daten nur indirekt sichtbar: über Preisklagen und
   Bezahlschranken-Beschwerden, nicht über Kaufentscheidungen.

## 9. Grenzen

- 90 Einträge statt 300, 6 statt 15 Produkte, 3 statt 5 Quelltypen.
- 82 von 90 Einträgen aus Bewertungsportalen. Verzerrung zu Abrechnungsproblemen.
- Extraktion durch Hilfsmodell, nicht Beitrag für Beitrag gegengelesen (Stufe D).
- Reddit, Google Play und Peloton-Foren nicht erreichbar. Diese Quellen sind die wahrscheinlich
  wichtigsten für Kamera- und Bedienungsthemen.
- Sprachzuordnung bei Freeletics (21 DE-Einträge) unsicher.
- Keine Gewichtung nach Nutzerzahl. Ein Trustpilot-Eintrag zählt genauso viel wie ein App-Store-Eintrag.
- Keine Angaben zu Peloton, Future, Garmin oder Wearables: nicht in der Stichprobe.

## 10. Vorschlag für den nächsten Schritt (nicht ausgeführt)

- Google-Play-Seiten und App-Store-Rezensionen mehrerer Kamerazählungs-Apps auswerten, sobald
  ein geeigneter öffentlicher Weg bekannt ist (ohne Konto).
- Weitere Trustpilot-Seiten (Seite 2 und folgende) nur in begrenztem Umfang abrufen und jeweils
  stichprobenartig gegenprüfen.
- Die Extraktion vor der Auswertung mit mindestens 10 % Stichprobe von Hand gegenprüfen.
