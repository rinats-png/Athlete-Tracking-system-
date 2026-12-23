# Übergabe DSG-1 · Design auf basis-12

## Auftrag und Stand
Alle Ansichten nach sechs Produktvorschauen gestalten (Drive, nie ins Repo; Messwerte in `docs/design/17B-UMSETZUNG.md`). Keine Fachlogik ändern.
94 Ansichten: 79 einzeln umgesetzt, 15 über gemeinsame Bausteine, **abgenommen 0**.
Gültiger Stand: **`cloud/s-design-basis12` 9846bc26** = Design (845636a2) + entfernter Punktwert (20fe433a, JA von Bewertung A) + basis-12 (ef69649f). Integration 0567e080 bringt nur Doku dazu.
Startpaket 1 455 376 B (Grenze 1 536 000). tsc und 8 Sprachen grün.
Betroffene Fälle (118 Dateien, 2099 Fälle): auf 57f59879 2038 grün, 53 übersprungen, 8 rot. Sieben davon behoben oder nachgeführt in 9846bc26 und grün, der achte (Uhr) einzeln 3 von 3 grün. Danach 29 Dateien rund um die Vorbereitung: 506 grün, 1 rot (`testvorbereitung:125`), einzeln 2 von 2 grün: der Fall zählt ohne zu warten.

## Zweige
- `cloud/s-design-basis12` gültig. `cloud/s-design-punktwert`, `umbau/pruefung-design` (845636a2), `cloud/s-design-gesamt`, `-messen`, `-coach` überholt, Historie nicht umschreiben.
- Telefonlauf 51372769462 auf 845636a2 abgebrochen: Teile 2, 3, 4, 5, 6, 8 grün; 1, 7, 9, 10 ohne Ergebnis. Kein Nachweis für den neuen Stand.

## Entscheidungen
- Beim Mischen: fachlich basis, gestalterisch Design. Je geänderter Zeile in beide Richtungen verglichen, nichts verloren. Doppeltes findet dieser Vergleich nicht: Der Eignungssatz stand dreimal da (behoben), deshalb immer auch auf Doppelungen prüfen.
- Kein Gesamtwert, keine Ausgewogenheit, keine «Belastbarkeit N %» als Ersatz. Stärken- und Schwächenanalyse sowie Netzdiagramm bleiben.
- Trendlinie nur aus `testTrend(...).line` (Prop `line`, mit `scale.factor` umrechnen). Vorbereitung: Dauer/Eignung aus `domain/testPreparation`, Zeile entfällt ohne Grundlage; Abbruch steht im Hinweiskasten `SafetyNotice`.
- Jahresseite, `performanceCard`, Jahrestexte, Fall D-34: künftig Fassung von Bewertung A (`cloud/b-veraenderung-lagen`).
- Coach-Kennzahlen: Fassung `cloud/b-kunstzahlen`. Kleinste Schrift 12 px (Ausnahme: untere Navigation 10/11, Druck), keine Randstreifen, Tippflächen 44 px.
- Prüffälle nie abschwächen, abnahme-* nie umschreiben. Texte in die extra-Wörterbücher.

## Offene Fehler
- `abnahme-methodenklassen:271` (Uhr «judo» nach Neuladen nicht sichtbar) einmal rot im grossen Lauf unter Last, einzeln 3 von 3 grün. Ursache nicht belegt.
- Uhr-Abschlussblatt Tab/Esc; Auswahl «Wo testest du?» nach Neuladen weg; /checkin Fokusring; Fokus nach Personenwechsel; Satzfelder 36–40 px bei 320.
- Alte Feldrahmen in DecisionForm, AssignScreen, ImportTarget; Widerruf-Kasten der Freigabe in alter Gestaltung.
- «1 Athleten» /team/beitreten, «1 Einheiten» Planimport, deutsche Katalognamen in fr/nl, 8-px-Text in `ReferenceSpectrum`, Diagrammachsen 9–10 px.
- Gestalterisch ungeprüft: MethodClassInfo, PlanLockedNotice, SaveUnitButton, WithoutValueList, ForgottenNotice, ClockFormats, ObservationScreen, history-rate, pred-time.

## Schon geprüfte Lösungswege
- Mischen mit `cloud/b-bedienung` (30f21b91) auf 20fe433a gelang: Konflikte nur RadarProfile und AthleteSwitcher; deren Aufbau mit unserer Schrift ab 12 px.
- Vier Prüfer zugleich überlasten vier Kerne; drei nehmen. Voller Lauf lokal zu langsam.
- Push auf `cloud/*` prüft nur das schnelle Tor; der volle Telefonlauf startet auf `umbau/pruefung-design`.

## Reproduzierbare Fälle
Bau: `scripts/cloud/bau.sh <ordner>` mit `VITE_TRAINING_PLAN=preview`. Lauf: Dateien aus `git diff --name-only b0422423 57f59879 -- tests`, dazu nutrition, abnahme-richtung, workoutResult; ohne a11y-axe; `--project=phone --workers=3`.

## Nächste Schritte
1. Vollen Telefonlauf auf 9846bc26 (`umbau/pruefung-design`, Lauf 51395676866) auswerten; danach Desktop, Reflow 320/390/768/1440 hell und dunkel.
2. Einmischen erst nach Freigabe: `b-veraenderung-lagen` (VER-1), `b-staerken` (STK-P), `b-bedienung` (Grünmeldung Profil), `b-kunstzahlen`.
3. Wochenrückblick: Karte bei Fortschritt und Rückgang zugleich kürzer, ohne eine Aussage zu verstecken.
4. Bericht-Druck: Prüffall mit fester Obergrenze 5 Seiten sicherstellen.
5. Abgleich-Paket am Ende als eigene Übernahme: Entwurf im Gruppentest mit Schlüssel aus Konto UND Testtag; «auf anderem Gerät gelöscht» und «Ungesichertes bleibt stehen» gelten beide.
6. `docs/offen.md` und 17B nachführen. Unabhängige Gesamtprüfung vergibt die Koordination, nie durch die Bauenden.
