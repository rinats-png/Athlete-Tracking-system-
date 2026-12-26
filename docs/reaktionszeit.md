# Reaktionszeit am Bildschirm (eigener Test)

Stand: 27. Oktober 2026. Entscheidung des Auftraggebers vom 27.10.: Reaktionszeit
kommt **nicht** in den Check-in (der bleibt Selbsteinschätzung, Doktrin §4/§82),
sondern als **eigener Test** im Testkatalog — mit Geräteangabe und ohne Bewertung.

## Was gebaut ist

| Teil | Ort |
|---|---|
| Zwei Tests: `reaction_simple_tap` (Einfachreaktion), `reaction_choice_tap` (Wahlreaktion, 4 Felder) | `src/data/testCatalogReaction.ts` |
| Einordnung: Kategorie «speed», **keine Profilachse** (`dimensionMetrics: {}`), Ausnahme mit Grund in `NO_AXIS_TESTS` | `src/data/testClassification.ts` |
| Ablauf, Quelle, Hinweise (Ziel, Aufbau, Schritte, gültig, Abbruch, Gleichhalten, Auswertung) | `src/data/testProcedureLibrary.ts` |
| Fachlogik (rein): Reizfolge, Auswertung, Bildwiederholrate, Geräteangabe, «gleiches Gerät» | `src/domain/reactionTime.ts` |
| Durchführung am Bildschirm | `src/features/tests/ReactionRunner.tsx` (im `TestRunScreen`) |
| Vergleich nur am selben Gerät | `changeReport` in `src/domain/change.ts` (gilt für alle Tests mit `deviceBound: 'critical'`) |
| Ausrüstung «Telefon, Tablet oder Computer» | `screen_device` in `src/data/equipment.ts` |
| Prüffall | `tests/reactionTime.spec.ts` |

Das Ergebnis wird **wie jedes Testergebnis** gespeichert (`recordResult`,
`results` mit `testSlug`, `values`, `score` = Median). Der Testkatalog ist Daten
in `src/data`; `testSlug` ist im Schema ein freier Text. **Keine
Schemaänderung**, keine Servertabelle: Ergebnisse gehen als Serie
(`athlete_series`) in den Abgleich, nicht in die alte Tabelle `results` mit
Fremdschlüssel auf `test_definitions`.

## Quelle

Deary, I. J., Liewald, D. & Nissan, J. (2011). A free, easy-to-use,
computer-based simple and four-choice reaction time programme: the
Deary-Liewald reaction time task. *Behavior Research Methods*, 43(1), 258–268.
doi:[10.3758/s13428-010-0024-1](https://doi.org/10.3758/s13428-010-0024-1) (PubMed 21287123).

Geprüft: Autoren, Titel, Zeitschrift, Band, Seiten und DOI über PubMed. Die
Studie stellt die Aufgabe vor (Einfachreaktion und Wahlreaktion mit vier
Feldern) und prüft sie an 150 Personen (18–80 Jahre) **am Computer mit
Tastatur**. Daraus folgt für KYDON:

- Das Verfahren ist **angelehnt**, nicht gleich: Touch statt Taste, Telefon
  statt PC. Werte aus KYDON sind **nicht** mit den Werten der Studie oder
  anderer Geräte vergleichbar und werden nie dagegen eingeordnet (Regel 6).
- Die Zahlen des Ablaufs (8 Übungsdurchgänge, 20 gewertete einfache, 40
  gewertete Wahlreaktionen, zufälliger Abstand 1–3 s) folgen der Beschreibung
  der Aufgabe. **Vor einer fachlichen Freigabe im Volltext gegenlesen**
  (geprüft wurde nur das Abstract).
- Online-Prüfung 28.10.2026 (`docs/quellenpruefung.md`): Angabe über PubMed
  bestätigt (PMID 21287123, kein PMC-Volltext). Bestätigt aus Auszügen des
  Aufsatzes: Einfachreaktion 8 Übungs- und 20 Testdurchgänge, Wahlreaktion 8
  und 40. Der Abstand 1–3 s ist nur aus Sekundärquellen belegt (Handbuch der
  Inquisit-Fassung: «target delays 1000–3000 ms»), nicht aus dem Aufsatz
  selbst — bleibt zum Gegenlesen offen. Keine Abweichung im Code.
- Abgrenzung: PVT und Stroop bleiben ausgeschlossen (`documentCoverage.ts`):
  dort würde eine Handy-Näherung Zahlen liefern, die wie Werte eines
  validierten Verfahrens aussehen. Dieser Test gibt sich nicht als DL-Aufgabe
  aus und nennt keinen Vergleichswert. Der Beobachtungswert
  `reaction_time_ms` (externes Gerät) bleibt daneben bestehen.

## Messung

- **Reiz:** gilt ab dem Bild, in dem er gezeichnet wird (Zeitstempel von
  `requestAnimationFrame`). **Tippen:** Zeitstempel des Pointer-Ereignisses
  (`event.timeStamp`, dieselbe Uhr wie `performance.now`); stimmt er nicht mit
  der Seitenuhr überein, gilt `performance.now()` beim Ereignis.
- Anzeige- und Touch-Verzögerung des Geräts bleiben in der Zahl. Darum die
  Geräteangabe.
- **Bildwiederholrate:** vor dem Test 40 Bildabstände gemessen, auf eine übliche
  Rate gerundet (innerhalb von 5 %), sonst ganzzahlig.
- **Geräteangabe** (Pflicht, `deviceBound: 'critical'`, gespeichert in
  `context.equipment`, höchstens 80 Zeichen):
  `Plattform · Browser · Bildschirm (kleinere×größere Seite) · Hz · touch/mouse`,
  z. B. `Android · Chrome · 412×915 · 120 Hz · touch`. Keine Versionsnummern,
  keine Gerätekennung — sie soll dasselbe Gerät wiedererkennen, nicht die Person.

## Auswertung — Produktfestlegungen (Teil der fachlichen Prüfung)

| Festlegung | Wert | Grund |
|---|---|---|
| Fehlstart | Tippen vor dem Reiz; Durchgang wird wiederholt | ein vorweggenommener Tipp misst keine Reaktion |
| Vorwegnahme | schneller als 100 ms → verworfen | schneller ist eine Reaktion auf einen Reiz praktisch nicht; gebräuchliche Grenze, Quelle dafür nicht geprüft |
| Auslassung | nach 2000 ms kein Tippen → verworfen | Unaufmerksamkeit, keine Reaktionszeit |
| Fehler (Wahl) | falsches Feld → verworfen, gezählt | Median nur aus richtigen Antworten |
| Ausreißer | weiter als max(3 · 1,4826 · MAD, 50 ms) vom Median | robust gegen einzelne lange Zeiten; der Mindestabstand verhindert, dass bei sehr gleichmäßigen Zeiten ein bis zwei Bilder Versatz (60 Hz: 16,7 ms) als Ausreißer fallen |
| Ergebnis | Median und Standardabweichung der gültigen Zeiten | Median ist gegen Ausreißer robust |
| Mindestens gültig | die Hälfte der gewerteten Durchgänge | sonst kein Ergebnis |
| Abbruch | 10 Fehlstarts in Folge | ohne Ergebnis |

## Vergleich und Veränderung

- **Keine Normen, kein Perzentil, kein Radar, kein Score** (keine Profilachse).
- **Nur eigene Messungen am selben Gerät** (`sameDevice`: gleiche Geräteangabe,
  Groß-/Kleinschreibung und Leerzeichen egal; leere Angaben sind nie gleich).
  Der Test zeigt vor dem Start, wie viele frühere Messungen auf diesem Gerät
  liegen.
- **«Schneller/langsamer» nur gegen den eigenen Messfehler** (`change.ts`, Regel
  7): `changeReport` vergleicht bei gerätegebundenen Tests nur mit der letzten
  Messung auf demselben Gerät und schätzt den Messfehler nur aus diesen
  Messungen (ab vier Messungen).
- **Auch Verlauf, Analyse und Jahresrückblick** (28.10.2026) rechnen bei
  gerätegebundenen Tests nur mit den Messungen auf dem Gerät der jüngsten
  Messung (`comparableDevice`, `comparableResults` in `change.ts`):
  `typicalErrorPercent`, `testTrend`, `baselineComparisons`, `yearReview`;
  der Terminvergleich (`compareAssessments`) zeigt bei zwei Geräten «anderes
  Gerät – nicht vergleichbar». Einen Messfehler aus der Literatur gibt es für
  diese Tests nicht; solange der eigene unbekannt ist (unter vier Messungen
  auf dem Gerät), steht in Verlauf und Analyse «keine Aussage», im
  Jahresrückblick die Zahl der Tests ohne Aussage. Verlauf und Analyse nennen
  das Gerät. Der Verlauf urteilt seither für **alle** Tests gegen den
  Messfehler (`judgeChange`), nicht mehr nach dem Vorzeichen; die Analyse
  färbt eine Veränderung nur, wenn sie darüber liegt. Prüffall
  `tests/reaktionMessfehler.spec.ts`.

## Offen

- Volltext der Quelle gegenlesen (Durchgänge, Abstand, Übungsdurchgänge).
- Ein **belegter Messfehler aus der Literatur** (TEM/SWC für Touch am
  Telefon) ist nicht hinterlegt und wird nicht erfunden. Bis dahin gilt nur
  der eigene Messfehler ab vier Messungen auf demselben Gerät; vorher steht
  «keine Aussage».
- Bild: vorläufig schematisch (`S_reaction_simple_tap.webp`,
  `S_reaction_choice_tap.webp`), nicht im Stil «Particle Athlete»; Eintrag im
  Bildauftrag.
- Die Wahlreaktion ist nur fachlich geprüft (Prüffall Fachlogik), der
  Bildschirm-Prüffall läuft für die Einfachreaktion.
