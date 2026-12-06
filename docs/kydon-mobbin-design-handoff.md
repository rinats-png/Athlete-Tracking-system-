# KYDON — Mobbin Design-Handoff
Stand: 06.12.2026 · Produkt- und Designvorschlag · noch keine Umsetzung oder Produktionsfreigabe

## 0. Start und Grenzen

Diese Datei ist eine eigenständige Übergabe an einen Coding-Agenten ohne Mobbin-Zugang. Sie übersetzt tatsächlich betrachtete Referenzscreens in konkrete Bedien-, Gestaltungs- und Abnahmeanforderungen. Keine Abhängigkeit von einem Chat, privaten Mobbin-Bild-URLs oder einem Plugin. Originalscreens, Logos, Texte, Illustrationen, Videos und exakte Produktlayouts anderer Anbieter nicht übernehmen. Verlinkte Mobbin-Screens sind optionale Referenzen; die Beschreibung genügt ohne sie. Die neu definierten Interaktionen und Animationen sind KYDON-Entwürfe, keine Behauptung über beobachtete Animationen anderer Apps.

**Erst nach ausdrücklichem Start des Inhabers arbeiten.** Dieser Stand enthält keine Freigabe zur Änderung der ausgelieferten Anwendung. Zuerst lesende Bestandsaufnahme und isolierter, interaktiver Prototyp mit synthetischen Daten, dann Umsetzung in geprüften Arbeitspaketen nach Freigabe. Kein Merge nach main, kein Deployment, keine Datenmigration oder Aktivierung von Vorschau-/Bezahl-/KI-Funktionen nebenbei. Bestehende Regeln in CLAUDE.md und gegebenenfalls AGENTS.md beachten. Preise, Rollen, RLS, Rechtstexte, Nutzerdaten und neue Bibliotheken nur nach der jeweils geltenden Freigabe.

Ausgangspunkt: privates Repository rinats-png/Athlete-Tracking-system-, Vorbereitungsbranch prepare/kydon-restart-2026-11-29. Der bisher untersuchte Produktcommit d951eec986f17c9cc47ac6e58dae4c9903deb5af ist eine Referenz, nicht zwingend der neueste Stand. main ist historisch älter; PR #1 und alle neueren Änderungen separat inventarisieren, nicht automatisch mergen oder überschreiben. Lies zuerst docs/wiederanlauf.md, docs/offen.md, docs/architecture.md, docs/produktdoktrin.md einschließlich Nachträge, docs/training-engine.md, docs/trainingsbibliothek.md, docs/training-starten.md, docs/vollbild-workout.md, docs/design-ruhig.md, docs/ask-kydon.md. Ältere Befunde in docs/workout-player-vorschlaege.md sind teilweise überholt; prüfe tatsächlichen Code.

Nicht noch eine App, einen zweiten Trainingsplayer, eine zweite Bewertungsengine, einen zweiten Timerzustand oder einen zweiten maßgeblichen Backlog bauen. Eigene zusätzliche Prozess-Repositories sind keine Voraussetzung. Nutze vorhandene Bausteine und nur geprüfte externe Werkzeuge, die einen konkreten Mehrwert bringen.

## 1. Gestaltungsziel und Informationsarchitektur

KYDON wird vom Ziel des Sportlers aus gedacht: Ziel → passende Messung → verständliche Auswertung → geeigneter Plan → Einheit → Ergebnis → Retest → begründete Anpassung. Es ist weder ein generisches Kalorientracking-Produkt noch ein Messlabor, das vom Laien sportwissenschaftliche Vorbildung verlangt.

Die Oberfläche soll modern, skandinavisch reduziert, präzise, sportlich und menschlich wirken. Die Bedienhandlung und der Inhalt sind wichtiger als ein visueller Effekt. Ruhiger Alltag, fokussierter Sportmodus. Einsteiger sehen zuerst Bedeutung und nächste Handlung, Experten die vollständigen Messdaten, Quellen und Regeln auf Abruf. Keine fachlichen Funktionen oder Informationen entfernen, nur die Hierarchie und Zugänge verbessern.

Vorschlag für mobile Hauptnavigation: Heute · Training · Testen · Leistung; zusätzlich gut erkennbarer direkter Trainingseinstieg, Profil/Mehr dauerhaft erreichbar. Abweichung vom bereits beschlossenen Lupen-Dock nur nach dokumentiertem Vergleich und Freigabe; kein stiller Verlust von Routen. Trainerkontext mit Heute, Athleten, Plan, Testtag/Team und Mehr; klarer Rollenwechsel, kein Vermischen von Athletenprofilen. Desktop und Tablet: sinnvolle Seitenleiste oder vergleichbarer vorhandener Rahmen, nicht einfach gestrecktes Mobiltelefon. Aktives Training hat eigenen ablenkungsarmen Vollbildmodus, kann minimiert und an derselben Stelle fortgesetzt werden. Suchfunktion findet Tests, Übungen, Pläne und Bereiche ohne Umwege.

### 1.1 System statt Sammlung einzelner App-Kopien

- Nur eine primäre Aktion pro Zustand. Sekundäraktionen als Textknöpfe, Zeilen oder Menü; kein Karten- oder CTA-Wettbewerb.
- Über dem ersten Scrollbereich vorzugsweise nur Hauptinhalt und zwei bis drei relevante Kontexte.
- Aussage zuerst, Beleg danach; Datenlücken und sicherheits-/fachlich relevante Hinweise bleiben unmittelbar sichtbar. Quellen, Protokolle und Rechenweg über aufklappbare Details.
- Planung und Training trennen: Planen erlaubt Vergleich, Suche und Tabellen; Trainieren verlangt eine große Zahl, sichtbare Phase, nächste Aktion, unkomplizierte Eingabe.
- Foto als funktionaler Orientierungspunkt: Sportart, aktuelle Übung, Testprotokoll. Kein falsches Übungsbild, kein dekoratives Bild in jeder Zeile, keine stockartige Dauerbeschallung.
- Keine künstlichen Streaks, Gesundheits-/Readiness-Scores ohne Evidenz, erfundenen Daten, aggressive Motivation, künstlichen Dringlichkeiten oder Bezahlschranken für bereits erfasste persönliche Daten.

## 2. Designsystem — verbindliche Ausgangswerte, neue Komposition

Vor jeder Änderung tatsächliche Tokens aus src/styles/theme.css lesen und bestehende manuelle/systemabhängige Themes sowie .scope-dark erhalten. Folgende Werte sind im Vorbereitungsbranch nachgelesen; Rollen statt hart codierter Farbwerte verwenden.

| Rolle | Mondstein hell | Mondlicht dunkel |
|---|---|---|
| --plane | #F2F5F3 | #0E1513 |
| --surface | #FFFFFF | #1C2622 |
| --surface-raised | #FFFFFF | #26322D |
| --surface-sunken | #E5ECE8 | #0A100E |
| --ink | #101A18 | #F2F7F8 |
| --ink-secondary | #41544F | #C3D1CC |
| --ink-muted | #4B5E5A | #9CADA7 |
| --line | #D2DDD9 | #34433D |
| --accent | #1E7D63 | #7FE5B5 |
| --accent-ink | #F4FBF8 | #06100B |
| --accent-text | #17614D | #7FE5B5 |
| --series-2 | #0B5FB0 | #4FB6FF |
| --series-3 | #A93C06 | #FF9448 |

Weitere vorhandene Token für Status, Referenz, Fokus, Chart, Radius und Schatten nicht umgehen. Statusfarben zusätzlich mit Text/Icon vermitteln; Jade dient Marke und Aktion, nicht als universeller Beweis für Erfolg. Typografie: Saira Condensed (Display und sportlicher Fokus), IBM Plex Sans (Arbeitsoberfläche), IBM Plex Mono (Messwerte, Zeiten und tabellarische Zahlen). Lokale vorhandene Fonts nutzen. Keine externe Schriftanforderung beim Öffnen.

Vier bestehende Bedeutungsebenen erhalten, aber Flächen optisch vereinfachen: Grund, Kontext, wichtiger Wert, aktiver Zugriff. Im Arbeitsmodus flächige mineralische Hintergründe, sparsame Rahmen, kaum Glühen, keine neue Glassmorphism-Ästhetik. Bestehende Effekte in Anmeldung/Signaturmomenten separat bewerten. Der dunkle Trainingsmodus muss nicht fast schwarz werden; vorhandenes Mondlicht als Grundlage. Nicht alle Zahlen in Versalien oder alle Überschriften mit Eyebrow. Rhythmus und Typografie tragen die Gestaltung.

Prototyp-Richtwerte (Vorschläge, nicht bestehende Token überschreiben): Abstände 4/8/12/16/24/32/48 px; mobiler Außenrand 16–20 px; Fließtext 15–16 px, Labels ca. 12–14 px, Überschrift 26–36 px nach Hierarchie; fokussierte Timer 64–112 px nach Platz, einzeilig und mit tabellarischen Ziffern. Touch-Ziele möglichst mindestens 44×44 CSS-Pixel, im Training größer. Vorhandene Radien --radius (16), --radius-card (22), --radius-md (10), --radius-sm (4) und --radius-pill zielgerichtet einsetzen statt einer neuen Rundung pro Komponente. Buttons: primär gefüllt, sekundär ruhig, destruktiv klar getrennt. Korrektur immer erreichbar. 200 % Zoom, lange Übersetzungen, Screenreader, Tastatur, Safe Areas, Querformat und virtuelle Tastatur mitprüfen. Keine Pflichtinformation abgeschnitten oder hinter Gesten versteckt.

Hallmark als optionale externe Qualitätsreferenz: https://github.com/Nutlope/hallmark . Custom-Ansatz, vorhandene Palette und Typografie, echte Aufgaben statt Theme-Kopie, Vorher-/Nachher-Inventar, Browser-Gates für Kontrast, Fokus, Reduced Motion, mobile Darstellung und erhaltene Links/Felder/Handler. Das README wurde für diesen Handoff gelesen. Die Hallmark-Installation oder Ausführung ist keine Voraussetzung und wurde nicht vorgenommen. Vor Verwendung Pin, Lizenz, Skripte und Berechtigungen prüfen; bestehende Projektregeln zu neuen Werkzeugen gelten. Bestehende Playwright-Screenshots und unabhängige visuelle Prüfung reichen auch ohne Hallmark-Installation.

## 3. Mobbin-Register — ausgewählte, tatsächlich betrachtete Referenzen

Alle nachfolgenden Screens stammen aus der iOS-Suche. Sie sind UI-Referenzen, keine vollständigen Produktreviews, kein Nachweis nativer Android-Fähigkeiten und keine Freigabe der fremden Assets. Statische Screens zeigen Layout und Zustand, nicht das tatsächliche Animationsverhalten. Für manche KYDON-Spezialbereiche gab es keine hinreichend direkte Referenz; dort wird der Entwurf ausdrücklich aus den vorhandenen Produktanforderungen abgeleitet. Bereits im Repo vorhandene ältere Mobbin-Referenzen in docs/vollbild-workout.md und docs/workout-player-vorschlaege.md ergänzen diesen Katalog; ihre dort beschriebenen alten Ist-Befunde nicht blind wiederholen.

| ID | Bereich und Referenzen | Beobachtung → KYDON-Entscheidung |
|---|---|---|
| M01 | [Tonal: Fitnessprofil](https://mobbin.com/flows/9f597ed6-aea4-4ec7-b573-48ea7484b164?tab=screens), [Apple Fitness: Onboarding](https://mobbin.com/flows/79b43469-df97-431e-adbb-8d59875ed7fc?tab=screens) | Fortschritt, pro Schirm wenige verständliche Fragen, Zielzusammenfassung; Einstieg über Nutzen, nicht Formulare. |
| M02 | [Peloton Strength+: Geräte](https://mobbin.com/screens/3a07a7ca-7175-4c0c-a1b6-018617ee8631), [Runna: Geräte](https://mobbin.com/screens/a3c3401c-cc84-4f6f-8b46-a184f7ad55b6) | Erkennbare Bilder bzw. Checkbox-Zeilen, Mehrfachwahl, bearbeitbar. Ein gemeinsames Geräteprofil statt getrennter Wahrheiten. |
| M03 | [Centr: Heute](https://mobbin.com/screens/781957fc-8d0b-4687-82b7-ec9b92c97e21), [Runna: Tagesplan](https://mobbin.com/screens/20751c4f-c638-4561-8220-00beafe536e7) | Woche und heutige Einheit, Dauer, Start, erledigte Einheit. Ein kontextabhängiger nächster Schritt. |
| M04 | [Runna: Kalender](https://mobbin.com/screens/78f33f57-7f21-402b-8051-9bce15e29d07), [Nike Run Club: Plan](https://mobbin.com/screens/46bc8651-3696-456b-af6c-b00c6a5f162a), [Ladder: Woche](https://mobbin.com/screens/9b260c67-2a4a-40a3-b78b-6e12aa1af807) | Tagesliste inkl. Ruhe, Wochenfortschritt, Verschieben/Zurücksetzen. Tests, Training, Retest gemeinsam im Kalender. |
| M05 | [WHOOP: Routine erstellen](https://mobbin.com/screens/37fa46c9-47b4-4631-a103-c2ea2a6e6e24), [Hevy: Routine-Editor](https://mobbin.com/screens/c0d32832-6fa2-4d86-b6fe-b19529356e9c) | Eigene/empfohlene Einheiten trennen; Name, Übung, Satzzeilen, Pause und Speichern sichtbar. KI-Vorschlag in KYDON nur aus zulässigen Daten und Regeln. |
| M06 | [Bevel: Bibliothek/Ersatz](https://mobbin.com/screens/7ef8bd0a-0cfd-4579-807f-07ef5bdfefc7), [Gymshark: Übungen](https://mobbin.com/screens/4c56a484-8ab5-49b5-a1a9-7afd9ef5ec24), [Peloton: Übungen hinzufügen](https://mobbin.com/screens/412ef003-70ad-43b5-b0fe-e882018a0082), [Fitbit: Bibliothek](https://mobbin.com/screens/d263b86b-1a00-485f-9b16-86f08d4b72f0), [Equinox+: Filter](https://mobbin.com/screens/69dc259b-bc7e-4b02-bfff-2058392d4563) | Suchfeld, Filter nach Muskel/Gerät, kleine Vorschauen, Mehrfachwahl oder eindeutiger Ersatz. Auswahl bleibt über Filterwechsel erhalten. |
| M07 | [Hevy: Übungsanleitung](https://mobbin.com/screens/c1d69923-1d1c-4344-b33c-cad4270ee276), [WHOOP: Übungsdetails](https://mobbin.com/screens/0dd2def9-9a1e-45dc-ae72-6fdea03857b6) | Medien und kurze Anleitung; Verlauf getrennt. Technik, Ausstattung, Alternativen und eigene Historie. |
| M08 | [Hevy: Satzlog](https://mobbin.com/screens/a77f2375-2091-4762-b0f6-55de73e01a1b), [Gymshark: Workout](https://mobbin.com/screens/25eebc84-2d43-4fdd-8474-2f05dea50098), [Bevel: Workout](https://mobbin.com/screens/ae6520ab-36bb-4621-9fbf-aedd07ba9db7) | Satznummer, vorheriger Wert, kg, Wiederholungen, Checkbox, Satz hinzufügen; Bevel zeigt Pausenzeiten zwischen Zeilen; Gymshark kontrastreiche aktive Eingabe. Übernehmen als Interaktionsprinzip, nicht visuelle Kopie. |
| M09 | [Gymshark: Rest timer](https://mobbin.com/screens/f4cdbd47-9666-4c67-ae63-c75f2094254d), [Fitbit: Pause](https://mobbin.com/screens/e6319ff3-94ff-490a-bb8d-92f80e7a42be), [Ladder: Pause](https://mobbin.com/screens/853bd329-ad79-4313-8118-dd4581a584bf), [Tonal: Pause](https://mobbin.com/screens/50541d0f-6dd5-4652-946c-0d3b655e616f) | Große Restzeit, sichtbare nächste Übung, überspringen, Zeit ändern. Pausenuhr muss bei Wechsel der Darstellung erhalten bleiben. |
| M10 | [Hevy: Sperrbildschirm](https://mobbin.com/screens/62d8f3cb-e79c-47f9-a8f4-0c267dd0ab75), [Apple Fitness: laufender Abschnitt](https://mobbin.com/screens/eeb18852-53fe-4e47-b883-4c70604ab291) | Kompakter aktiver Zustand außerhalb des Hauptscreens; native Live Activities sind nur spätere Plattformoption, keine PWA-Zusage. |
| M11 | [pushr: großer Zähler](https://mobbin.com/screens/1e4dd6e2-2e83-4fda-8069-51c74faf0cd9), [pushr: dunkler Zähler](https://mobbin.com/screens/ece8cca0-43a7-4747-86fa-8e1253bcf704), [timespent: Intervalle einstellen](https://mobbin.com/screens/d893c182-8f3a-4f58-83ee-6383a2a29a96) | Eine Hauptzahl und wenige Controls; Intervall-Setup mit Runden, Arbeit, Pause; kein behaupteter Tabata-Nachweis aus einem allgemeinen Timer. |
| M12 | [Peloton: Abschluss](https://mobbin.com/screens/43de8eec-8c62-4729-b740-a8d76296edd3), [Bevel: Abschluss](https://mobbin.com/screens/9dcab6d1-881d-446d-b49e-eaa0e417f2bb), [Gentler Streak: Anstrengung](https://mobbin.com/screens/516b853d-fe6f-4e74-be2b-42843a5cced1) | Dauer, tatsächliche Sätze/Wdh/Last, Details pro Übung, Anstrengung verständlich erfassen; Vorlage bewusst und getrennt aktualisieren. |
| M13 | [Runna: Verlauf](https://mobbin.com/screens/9d099f6c-d988-4f49-b510-dbbed4b68834), [Equinox+: Tagesaktivität](https://mobbin.com/screens/7fe656d1-e7df-4683-af6c-b00c6a5f162a) | Datum, Einheit, kompakte Ergebniskennzahlen; geplante und erledigte Aktivität nebeneinander klar unterscheiden. |
| M14 | [Equinox+: Testschritt](https://mobbin.com/screens/15f5fd49-a17e-4042-b996-a9d935e21deb), [Equinox+: Assessment-Abschluss](https://mobbin.com/screens/be7ba465-da7b-4941-9054-8e709fb6e45e), [Strava: Best Efforts](https://mobbin.com/screens/6a3e641c-be4f-4ae4-b394-87ed736b0330), [pushr: Ergebnis](https://mobbin.com/screens/4c540f39-b290-41c8-8f67-2274b8deb153) | Testschritte statt Textwand, große echte Ergebniszahl, Ergebnisübersicht und nächster Schritt. Keine fremden Normen oder Gesundheits-Scores. |
| M15 | [Alan: Kameraposition](https://mobbin.com/screens/433d31af-267b-4cbd-a30f-563f278ddc8c), [Noom: Skeleton-Overlay](https://mobbin.com/screens/047026d6-2957-4053-b44b-a4cab362dfac) | Aufstellhilfe, Countdown, visuell nachvollziehbarer Tracking-Status. Körpererkennung nicht mit korrekter Ausführung gleichsetzen. |
| M16 | [Runna: Laufdetails](https://mobbin.com/screens/5b5ecb1f-2469-4915-8f82-b36a8d4ad9f6), [Strava: Laufanalyse](https://mobbin.com/screens/97ab8653-80ea-4cd0-9145-fe05a4fd1d8b) | Karte nur bei realer Strecke, Zeit/Distanz/Pace, Datenquelle, Splits und Details; Sync-Status sichtbar. |
| M17 | [Gymshark: Bestwertkurven](https://mobbin.com/screens/9e5ab8b6-48c8-4025-b2f0-4d251f925256), [The Outsiders: Wochenbelastung](https://mobbin.com/screens/bbc3a67e-fc2d-485f-bdc5-1af66520a781), [Oura: Zielverlauf](https://mobbin.com/screens/9ff7183f-de8f-45b2-8985-23f105c4914e) | Zeitfenster, einzelne Messreihe, Datenpunkte und Ruhe-/Erholungsphasen; Zielbezug vor allgemeinem Ranking. |
| M18 | [WHOOP: KI-Dialog](https://mobbin.com/screens/8e342570-652e-4f4a-a0b2-a744c8d3c6de), [Runna: Workout Insights](https://mobbin.com/screens/0673fdbd-e7d4-4451-9417-0775e00d4744) | Kontextbezogene Hilfestellung und Feedback statt isoliertem Chat. Nur belegte Aussagen und geprüfte Aktionen, kein Kopieren der Aussagen. |
| M19 | [Visible: Check-in](https://mobbin.com/screens/a3e7178a-5ed4-4386-9171-fec9963996ee) | Kurze, zeitlich gruppierte Eingaben; Selbsteinschätzung und gemessene Werte trennen. Kein medizinisches Scoring aus fremden Apps ableiten. |
| M20 | [Lifesum: Mahlzeiten](https://mobbin.com/screens/1e3923de-00c8-4278-b8f0-4d22ecf1a24b), [MacroFactor: Food Log](https://mobbin.com/screens/4ba868a9-6976-46e7-b43c-68fcff4c0f36) | Tagesübersicht, Mahlzeiten-Zeitleiste, schneller Eintrag und Quelle. KYDON-Fuel bleibt auf geplante Belastung bezogen; keine ungefragte Diät- oder Rezeptplattform. |
| M21 | [Fitbit: Ortserlaubnis](https://mobbin.com/screens/958ad7b8-a8c3-4ac0-932c-66f8dd94f18d), [adidas Running: Berechtigung](https://mobbin.com/screens/5e2ea0c9-443f-4598-86ff-30a0ea644a45) | Vor Systemdialog den Zweck erklären, nicht jetzt und manuelle Alternative. Kamera, Standort, Mikrofon und Sensoren nur nach Bedarf. |
| M22 | [adidas Running: Teilen](https://mobbin.com/screens/4204e224-d0c5-4197-a375-f47413fc1c66), [Runna: Teilen](https://mobbin.com/screens/0d8088e6-2e9f-4bc7-8cbe-7ab42a1b9e4d) | Vorschaubild, Format und bewusste Freigabe; keine automatisch veröffentlichten personenbezogenen Daten. |
| M23 | [Ultrahuman: Mitglieder](https://mobbin.com/screens/6ab27dea-a43d-412a-8951-f5f36607aecd), [Runbuds: Team](https://mobbin.com/screens/f4349f17-72fe-4f67-ba92-a323e23128c8) | Kleine Team-/Mitgliederübersichten. KEIN vollwertiges Coach-/Kiosk-Vorbild: Kydons Trainer, Team, Testtag, Freigaben und RLS aus dem bestehenden Produkt ableiten. |

Bewusst nicht als Leitbild gewählt: fremde Readiness-/Kalorienringe, unklare Lungengesundheits-Scores, allgemeine Fokus-Timer als vermeintliche Sport-Expertise, soziale Rankings oder Werbung. Nur für klar beschriebene Interaktionsmuster verwenden.

## 4. Screen- und Flow-Spezifikation

Jede Zeile bezeichnet eine eigene Ansicht oder einen eigenen Zustand im Prototyp, nicht zwangsläufig eine neue Route oder neue Funktion. Existierende Routen/Komponenten über eine Zuordnungstabelle mappen. Keine Buttons als Attrappen ausgeben: Prototyp-Aktionen ändern den lokalen Demo-Zustand, jede echte App-Aktion behält ihren Vertrag. Ein Prototyp darf klar gekennzeichnete synthetische Ergebnisse verwenden, aber keine produktive Analyse vortäuschen.

### 4.1 Anmeldung, Einstieg und Profil (M01, M02, M21)

- O01 Willkommen: Marke, ein ruhiger sportlicher visueller Anker, Nutzen in drei Sätzen (Messen, Verstehen, Trainieren); Anmelden und Konto erstellen; kein künstlicher Intro-Zwang bei jedem Start.
- O02 Anmeldung/Registrierung: bestehender Kontoablauf, Pflichtfelder, Passwort anzeigen, Tastaturtypen, Fehler inline, Absenden nicht doppelt, Verifikation, Passwort zurücksetzen, Links zu Recht/Datenschutz und Konto-Rückweg.
- O03 Rolle: Selbst trainieren oder Trainer/Team; erklärt Folgen und vorhandene Möglichkeiten. Keine Zugriffsrechte aus UI-Wahl ableiten.
- O04 Ziel: Leistungsziel zuerst. Auswahlchips und optional freie Beschreibung, Sportart/Disziplin, Zielgröße, Zielrichtung, optional Ausgangswert/Zieltermin, ggf. Erhaltungsziel. Freitext nur in einer später zulässigen strukturierten KI-Interpretation; ohne KI vollständig bedienbar.
- O05 Sport: Suche über bestehende Disziplinen, visuelle Kategorien, zuletzt gewählt, keine erfundenen Profile; Ziel bestätigen. Sport und Ziel getrennte Felder, nicht nur ein Name.
- O06 Niveau/Erfahrung: klare, alltagssprachliche Optionen mit erklärenden Beispielen, intern stabile Enum-IDs (keine Rückrechnung aus übersetzten Labels).
- O07 Zeit: Tage auswählen, Zeit pro Tag, feste Vereinseinheiten/harte Runden, Ruhetage, Wettkampf. Überschneidungen erklären.
- O08 Ausstattung: Körpergewicht, verfügbare Geräte per Suche/Mehrfachauswahl, Orte/Verfügbarkeit soweit bestehend. Kein Gerätefilter führt zur automatischen Annahme eines vorhandenen Geräts.
- O09 Messprofil: nötige Angaben situationsbezogen, freiwillige sensible Daten nicht durch Standardwerte erfinden; Hinweise zu geeigneten Tests. Einmalig speichern/weiter, zurück und später fortsetzen.
- O10 Bestätigung: Ziel, Sport, Zeit, Geräte, Angaben bearbeiten; zeigt ersten begründeten nächsten Schritt. Bestehende Messung übernehmen, wenn geeignet, oder ersten Test anbieten. Keine automatische Planfreigabe aus Onboarding allein.
- O11 Berechtigungen und Einwilligungen: separat, unmittelbar vor Bedarf, Zweck und Folgen, Ablehnen/Später/Manuell; kein pauschales Opt-in. Pflichtkonto und Offline-Anforderungen aus dem Repo beibehalten; Demo nicht als echtes Konto vortäuschen.
- O12 Profil: editierbare Ziele, Sportwechsel mit sichtbaren Auswirkungen, Geräteprofil, Einheiten kg/lb und km/mi, Sprache, Theme, Trainingsmodus, Stimmen/Signale, reduzierte Bewegung, Konto/Sicherheit.

### 4.2 Heute und Trainingseinstieg (M03, M04)

H01 Heute: oben Datum, aktives Ziel und Sport, Avatar/Mehr. Horizontale Woche mit sichtbaren Statussymbolen/Labels und Datumswechsel. Danach eine einzige große Aktionsfläche, z.B. nächste Einheit, noch nicht gemessen, geplanter Ruhetag oder Retest. Übung oder Einheit mit Dauer (nur wenn bekannt) und Zweck. Unterhalb kurze Abschnitte: wichtige Entwicklung, nächste Messung, Check-in; Rest hinter Details. Zustand ohne aktiven Plan ist ein echter Einstieg in Test/Planberatung, nicht einfach leeres Dashboard.
H02 Zustände: erster Start ohne Daten; unvollständiges Profil; aktive Einheit; Test fällig; Ruhetag; Training erledigt; verpasst; mehrere Aufgaben; Plan wartet auf Annahme; Sync ausstehend; Offline; Daten fehlen; Plan nicht verfügbar. Datenlücke und tatsächliches Nichttrainieren nicht verwechseln.
H03 Aktiver-Workout-Streifen bei minimiertem Training: Name, Phase, aktuelle Zeit, Fortsetzen; Status auch auf anderen erlaubten Screens; keine zweite laufende Session erzeugen. Falls Wiederaufnahme nötig: Zeit und erfasste Sätze anzeigen; fortsetzen/abschließen/verwerfen nach geltender Logik.
H04 Trainingsstart: geplante Einheit direkt, freies Training, Routine, Test oder Timer als klar bezeichnete Auswahl. Bestehende Startregel höchstens zwei Tipps bei fertiger Einheit mit notwendigem StartSheet; keine weitere Zwangsseite.

### 4.3 Diagnostik, Testkatalog und Durchführung (M14, M15)

T01 Testen: Suche, Sport-/Fähigkeitsfilter, zuletzt gemessen, empfohlen/fällig/weitere; pro Eintrag Testname, benötigtes Gerät, grobe Dauer sofern belegt, Messstatus. Kerntest-Abdeckung als Anzahl. Eine Empfehlung begründet, welche nächste Entscheidung der Test beeinflusst.
T02 Testdetail: Name, kurzes eigenes Bild/Video (falls verfügbar und richtig), Zweck in Alltagssprache, Ausrüstung, Vorbereitung, Protokollversion, Durchführungsart und klare Gültigkeits-/Sicherheitsbedingungen. Standardisierte und benutzerdefinierte Tests deutlich trennen. Keine frei erfundene Norm. Primär Test vorbereiten.
T03 Startvorbereitung: Gerät, Methode, Bedingungen, benötigte Zeit, Versuchszahl und Einheiten; fehlende Angaben oder unpassende Methode sichtbar. Zeige manuelle Alternative, wenn Kamera nicht zuverlässig oder erlaubt.
T04 Testdurchführung: pro Testvertrag passende Bühne (Stoppuhr, Countdown, Versuchstabelle, AMRAP, Stufenzähler, Reaktion, Kamera, manuell). Start/Stop, großer Wert, aktueller Versuch und gültig/ungültig; klare Korrektur und Wiederholung; keine Änderung des Protokolls durch Design. Kein Beenden durch versehentliche Geste.
T05 Testresultat: Messwert prominent mit Einheit, Datum/Methode, Gültigkeit; Vergleich zum Ausgangswert und letzten vergleichbaren Test, Unsicherheitsband und Erklärung. Fehlende Referenz oder Messfehler ausdrücklich benennen. Je nach Situation Wiederholen, nächster Test, Fortschritt ansehen oder zulässiger Planvorschlag; niemals immer denselben Weiter-Knopf.
T06 Testbatterie: Fortschrittsanzeige nach tatsächlicher Zahl, noch fehlende Tests, abgebrochen/fortsetzen, Stationsliste; keine Paywall mitten im Testtag. 
T07 Eigener Test: Name, Messart, Einheit, Protokoll, Versuchseinstellung und Quelle sofern vorhanden, klar als eigener Test. Keine automatische globale Vergleichbarkeit oder Norm.
T08 Retest: Vergleichsmethode vor Start anzeigen, Gerätewechsel oder Protokollwechsel als neuer/unklarer Vergleich kennzeichnen. Ergebnisse reproduzierbar nachträglich ansehen.

### 4.4 Planberatung, Pläne und Kalender (M04, M05)

P01 Training-Übersicht: aktives Ziel/Block und Wochenfortschritt; heutige Einheit; Tabs oder klare Sektionen Plan, Bibliothek, eigene Routinen; direkter freier Einstieg bleibt.
P02 Geführter Planvorschlag: Ziel, belegte Lücke, Datenstatus, Tage, Ausstattung, feste Belastungen, Termin; erklärt benötigte Messung. Unmögliche Kandidaten zuerst ausschließen (Gerät, Zeit, Prüfstatus, harte Beschränkungen), dann geeignete sortieren. Fehlende geprüfte Regel ist ein eigener Zustand, keine erfundene Alternative.
P03 Planbibliothek: Filter nach Sportart, Ziel, Umfang, Erfahrung, Geräten, Dauer, geprüfter Vorschau/Live-Status. Karten mit Planname, Wochen, verfügbarem Aufwand, Eignungsgründen und sichtbaren Einschränkungen. Kein geeignet klingender Name als Eignungsnachweis.
P04 Plandetail: Ziel und Begründung, Wochenübersicht, Belastungsarten, Einheiten, Retest, benötigte Ausstattung, Regelquellen und Prüfstatus. Vor Übernahme Wochenplan und Einstellungen bestätigen; Plan mit ungeprüften Regeln nie als fachlich freigegeben darstellen.
P05 Planbearbeitung: eigene Einheit oder Vorlage, Wochentage/Phasen, Übungs-/Intervallblöcke, Kopieren/Verschieben/Löschen, Versionen, Trainer-Override mit Grund. Planänderung und einmalige Session-Änderung unterscheiden. Undo bzw. sichere Bestätigung; Konflikte anzeigen.
P06 Kalender: gemeinsame Sicht für Trainings, Tests, Retests, Wettkämpfe und feste Einheiten. Wochenansicht für Handlungen, Monatsansicht für Orientierung. Erledigt, geplant, verpasst, verschoben, gestrichen, Ruhetag und Sync-Status unterscheidbar. Verschieben mit Touch, Tastaturalternative und echter Regelprüfung, nicht bloß Drag&Drop.
P07 Anpassung/Blockende: bisheriger Plan vs. Vorschlag, was bleibt/ändert sich/warum, auf welche Messung bezogen, Retest-Fenster und Annahme/Ablehnung. Kein stiller Planwechsel, kein kausaler Erfolg aus zeitlichem Zusammenhang.
P08 Wettkampf/Saison/Peak Week: Datum, Phasen, Messfenster, echte Abdeckung, Quellen und Unsicherheit. Keine erfundene Bereitschaft oder riskante Gewichtmach-Automatik.

### 4.5 Übungen, Auswahl und Routinen (M05–M07)

E01 Übungsbibliothek: Suchfeld oben, Filter für Muskelgruppe, Bewegungsmuster, Gerät, Ziel/Trainingsabsicht, Erfahrung und ggf. Sportbezug nur soweit Katalogdaten vorhanden. Empfohlen, zuletzt benutzt, Favoriten soweit sinnvoll; alphabetische Liste mit Vorschaubild, Name, Gerät und kurzer Kategorie. Filterzustand und Ergebnisanzahl sichtbar, keine leere Liste ohne Erklärung.
E02 Auswahlmodus: einzeln ersetzen oder mehrfach hinzufügen; Auswahlhaken, Anzahl, fest erreichbarer Hinzufügen-Knopf, Auswahl über Suche/Filter erhalten. Zurück ohne Verlust; bei Abbruch ungespeicherte Änderung nachvollziehbar.
E03 Übungsdetail: eigenes lizenziertes Medium, kurze verständliche Ausführung, relevante Muskeln/Geräte, vorhandene Hinweise, Varianten, eigene Historie. Belegte Anleitungen/Regeln nicht vom Modell neu erfinden. Herkunft, Einschränkungen und Prüfstatus verfügbar.
E04 Ersatzübung: zuerst passendes Bewegungsmuster/Ziel und Ausstattung; erklärt, was gleich bleibt und sich ändert. Nur heutige Einheit oder dauerhafte Vorlage, jeweils klar gekennzeichnet. Keine Dosis aus ungeprüftem Ersatz erfinden.
E05 Eigene Übung: Name, Kategorie, Gerät und relevante Parameter, Duplikatprüfung, Kennzeichnung eigen. Keine Behauptung einer geprüften Wirkung.
E06 Routine-Editor: Name, Übungsreihenfolge, Satzanzahl, Ziel-Wdh, Last/RPE/RIR falls passende Parameter, Dauer/Distanz bei anderer Übungsart, Pause je Übung. Aufwärm-, Arbeits-, Drop-Sätze; Supersätze und Blöcke nach bestehendem Datenmodell. Satz kopieren/hinzufügen/löschen mit Undo. Bestehende Eingabe- und Einheitenregeln nutzen. Sortieren per explizitem Griff und Alternative nach oben/unten, Tastatur. Vorschau/Übernehmen separat. Export/Import über vorhandenen Planvertrag; fremde Prüfstatus nie übernehmen.

### 4.6 Workout-Player — wichtigster Redesign-Bereich (M08–M12)

Vorhandene Implementierung ist Ausgangspunkt: src/features/workout/Stage.tsx, SetStage.tsx, RestRing.tsx, ClockScreen.tsx, RunScreen.tsx, TimeStage.tsx, StartSheet.tsx, FinishSheet.tsx, src/features/plan/SetLogger.tsx und SessionPlayerScreen.tsx; genaue Pfade und Funktionen am aktuellen Stand prüfen. docs/training-starten.md und docs/vollbild-workout.md haben bereits die Vollbildregeln und Startlogik. Diese werden gestaltet und überprüft, nicht noch einmal erfunden.

W01 Einheit-Vorschau: Zweck, Dauer/Umfang sofern bekannt, Reihenfolge, Übungen, benötigte Geräte, sichtbarer Prüfstatus, "Warum diese Einheit" aufklappbar. Start immer am selben Ort. Bei Mischtraining Blockstruktur zeigen.
W02 StartSheet: nur nötige Werte, Vorbelegung nach bestehender Reihenfolge (Plan/letztes Mal/leer, korrekte Ausnahme für nicht dosierte Last); Herkunft pro Wert erkennbar. Anpassen gilt nur für die Einheit; Plan bleibt. Leerer Wert nicht 0 kg. Einheiten umschalten ohne Datenverlust. Keine Zielpace aus unfreigegebener Formel im Livebetrieb.
W03 Satzlisten-Modus: Kopf Gesamtzeit, Einheit, Beenden; je Übung kleines Medium, Name, Notiz, Pause, Zeilen Satz | zuletzt | Ziel | tatsächliche Werte | erledigt. Kompakt, horizontales Scrollen auf Telefon vermeiden; seltene Felder im Sheet. Checkbox speichert erst bei eindeutiger Aktion; nicht durch Scrollen. Erledigt zeigt Haken + Text/Farbe; bearbeitbar und rückgängig. Aktuelle Zeile und nächste Übung deutlich, frühere Sätze erreichbar.
W04 Satzfokus im Vollbild: bestehende Stage nutzen. Kopf ✕ · Gesamtzeit · Sperre. Kontext "Satz 2 von 4", Fortschrittssegmente, Name der aktuellen Übung, richtige Darstellung oder neutrales Motiv. Hauptzahl Wiederholungen/Ziel, Nebenzahl Last; große −/+ bzw. zugängliche Zifferneingabe. Primär "Satz fertig". Maximal etwa sechs Kernbedienelemente entsprechend Bestandsvertrag; Kamera, Verlauf, Scheibenrechner in Karte/Sheet. Planwert ≠ gemessene Wiederholung. 
W05 Pause: großer Countdown und ruhiger Fortschrittsring, nächster Satz/Übung samt Zielwert, −/+ Zeit gemäß vorhandener Timeroption, Pause/Weiter und Überspringen. Falls erlaubt: Restzeit als kompakte Leiste außerhalb des Vollbilds. Ring folgt tatsächlicher Zeit, nicht umgekehrt. Änderungen nur einmal speichern; kein Neustart durch Navigation.
W06 Supersatz/Zirkel: A1/A2 bzw. Blockposition, tatsächlich aktuelle Übung im Fokus, eindeutige Regel wann Pause startet; keine doppelte Pause. Mehrere Sätze/Übungen editierbar, Skip als übersprungen (nicht erledigt).
W07 Freies Krafttraining: Übung hinzufügen, Reihenfolge ändern, Satzarten, vorherige Werte, Pause, Minimize/Fortsetzen. Gleicher Player, gleiche Speicherung, keine künstliche zusätzliche Route/Engine; vorhandene Paywall-Regeln nicht durch Design verschieben.
W08 Rundenuhr/Intervalle: vor Start Modus, Runden, Arbeit/Pause, Vorlauf und vorhandene Optionen; Vollbild "Arbeit/Pause/Runde", Hauptzeit, Fortschritt, nächste Phase, Pause/Weiter/Skip. EMOM, AMRAP, Tabata, freie Intervalle, Stoppuhr, Countdown, Kampfsport-Runden jeweils korrekt gemäß vorhandener Logik. AMRAP/Rundenzählung manuell, wenn nicht gemessen; kein Zähler durch Animationsende.
W09 Dauerlauf/Laufintervall: Ziel/Phase, Zeit oder Strecke/Pace, Rundenzähler, Abschnitt fertig, Pause, Signalqualität und manuelle Alternative; GPS nur bei Bedarf und tatsächlicher Verfügbarkeit. Rad Watt, Ruderzeit/500 m, Schwimmzeit/100 m und weitere bestehende Modi nutzen statt erfundene Sensorwerte.
W10 Kamera-Rep-Tracking: Aufstellhilfe, Countdown, live nur verlässlicher Zähler, Landmark-/Sichtbarkeitsstatus, Stop, Pause, manuelle Korrektur. Keine visuelle Bestätigung für nicht validierte Technik. 
W11 Mixed-Session-Übergang: nächste Übung/Phase vor Ende sichtbar, "Weiter" wenn menschliche Eingabe nötig, automatische Phase nur gemäß Modus. Erfasste Werte des letzten Blocks bleiben erhalten.
W12 Minimiert, gesperrt, Appwechsel, Hintergrund, neu laden: bestehende aktive Session rekonstruieren, Zeit/Phase aus Zeitbasis, keine verlorenen oder doppelt gezählten Sätze; beim Vordergrund keinen ganzen verpassten Signalstapel abspielen. Wake Lock best effort mit sichtbarem Fallback; PWA verspricht keine garantierten Hintergrund-/Sperrbildschirm-Aktionen. Native Live Activities und Android-Foreground-Service sind später getrennte Aufgaben.
W13 Abbruch/Ende: versehentliches Beenden verhindern (bestehende Hold-/Tastaturregeln beachten); "Pausieren", "Speichern und beenden", "Verwerfen" unterscheiden. Löschen mit klaren Folgen. Gesperrte Bühne hat zugänglichen Entsperrweg. Kein Datenverlust beim Schließen eines Sheets.
W14 Abschluss: tatsächliche Dauer, Sätze, Wdh, Distanz, Runden, Last/Volumen nur wenn sinnvoll und erfasst, geplante vs. erledigte Übung, kurze RPE-Eingabe mit verständlichen Ankern, optionale Notizen, Korrektur. Fehlendes RPE nicht automatisch 0; keine erfundene Energie oder Fortschrittsaussage. Speichern idempotent, klare lokale/Sync-Rückmeldung. 
W15 Zusammenfassung: persönliche Kennzahlen, Vergleich mit letzter vergleichbarer Einheit, nächster geplanter Schritt. "Routine aktualisieren" separat und bewusst. Detailansicht öffnen, Verlauf oder Heute. Kein Share-Zwang, kein künstliches Feuerwerk.
W16 Wiedereinstieg nach vergessener Session: bestehende 3h-Regel und Ausnahme langer Einheit erhalten und nachweisen. Nur tatsächliche/als angenommen gekennzeichnete Zeit, keine automatisch erfundene Anstrengung. Hinweis, Korrektur und klare Herkunft.

Beispielaufbau (synthetische Anzeige, keine Trainingsverordnung):
- Satzliste: "Kraft A · 12:48" | Übung "Kniebeuge" | "Pause 01:30" | Zeilen W/1/2/3 | zuletzt und tatsächliche kg/Wdh | Haken | + Satz.
- Satzfokus: "12:48" oben | "Satz 2/4" + 4 Segmente | "Kniebeuge" | große "8" | "60 kg" | − / + | "Satz fertig".
- Pause: "13:10" oben | "Pause" | "01:12" dominant | Ring | "Nächster Satz 3/4 · 8 Wdh" | −15 s / +15 s (nur wenn bestehender Vertrag) | "Weiter".
- Abschluss: "Einheit gespeichert" | "43:21 · 12 Sätze · 86 Wdh" | Übungsliste | RPE soweit erfasst | "Zum Verlauf". Werte sind nur Layoutbeispiele.

### 4.7 Logs, Verlauf, Tests und Fortschritt (M13, M14, M16, M17)

L01 Verlauf: gruppiert nach Datum; Filter Training/Test/Lauf/Bewegung, Suche, Zeitfenster. Je Typ passende Kurzwerte und Quelle, keine falschen Einheiten, Sync/Offline.
L02 Trainingsdetail: Planbezug, erfasste Werte, Satzliste, Dauer, RPE, Notizen, nachträglich korrigieren, löschen mit Konsequenz. Bestehendes Log und Tagebuch dürfen nicht durch doppeltes Speichern auseinanderlaufen.
L03 Laufdetail: Distanz, Zeit, Pace, Splits, Puls wenn tatsächlich vorhanden, Datenquelle (importiert/manuell/GPS), Karte nur aus vorhandenen Daten. FIT/GPX/TCX/CSV-Importzustände, Duplikat, unlesbare Datei, Vorschau/Bestätigen.
L04 Eigener Fortschritt: aktives Ziel, Ausgangswert, letzter vergleichbarer Wert, Zielwert, Datum und Datenqualität. Keine Verbesserung aus Trainingshäufigkeit ableiten. Zeitfenster, Punkt antippen für Datum/Methode, Unsicherheitsband, Referenzquelle, textliche Alternative.
L05 Leistungsprofil: Fähigkeiten und vorhandene Messungen; fehlende Messung ≠ schwach. Sportreferenz nur bei belegter passender Population; persönliche Baseline und Populationsvergleich getrennt.
L06 Gegenläufige Entwicklung: zwei relevante Zielverläufe nebeneinander. "Laufziel verbessert; Kraftverlauf unklar" mit konkreten Belegen und nächstem passenden Retest. Gemeinsame Bewertung in Today, Insights, Ask, Trainerbericht und Detail; Geräte-/Methodenwechsel nicht als Rückgang ausgeben.
L07 Wochenübersicht/Belastung: Plan/Ist, echte Erledigung, Tage ohne Daten, RPE- und Lastverlauf, keine Gesundheitsfreigabe. Ruhe sichtbar statt als Versagen. 
L08 Berichte/Jahresrückblick: kompakte Zusammenfassung, echte gemessene Veränderungen, Methoden/Quellen/Datenlücken, druckbarer Detailbericht, Export und Vorschau; Share-Card bewusst bearbeiten, keine personenbezogenen Daten ungewollt teilen.

### 4.8 Bewegungsanalyse / Kamera / Hantel (M11, M15)

V01 Analyseauswahl: Lauf, Hantelweg, Wiederholungen, vorhandene weitere Typen; kurze Erklärung wofür und welche Aufnahme benötigt wird.
V02 Aufnahmevorbereitung: gewünschte Perspektive, Abstand gemäß Modell und Protokoll, Körper im Bild, Bildrate, Beleuchtung, Datenschutz. Kamera oder lokale Datei, Berechtigung abgelehnt/kein Gerät/Codec nicht unterstützt → Alternative, kein Blankoscreen.
V03 Aufnahme/Erkennung: Video und Skeleton, sichere visuelle Grenzen, Countdown, gelabelte Statusanzeige "Person erkannt" / "Gelenk verdeckt" / "unzureichend"; keine Korrektheitsfreigabe aus grüner Figur.
V04 Verarbeitung: echter Fortschritt falls verfügbar, ansonsten unbestimmter Ladezustand, Cancel, Wiederholen. Keine scheinpräzise Prozentanzeige. Modellladen/Offline/zu große Datei/fehlende Frames erklären. 
V05 Resultat: Video und Messkurve zeitlich synchron soweit vorhanden; Kennzahlen mit Einheiten, tatsächlicher Analysebildrate, Fehlerband und "nicht validiert" sichtbar. Auswahl von Gelenk/Ereignis/Rep, Seek und Korrektur nur mit vorhandenen Daten. Rohvideo und Landmarks nicht entgegen bisheriger Speicherregeln dauerhaft speichern oder hochladen. Ergebnisse ohne Referenzvergleich nicht als Technikurteil ausgeben.
V06 Vergleich zweier Aufnahmen: nur nach belegter Vergleichbarkeit und fachlicher Freigabe; unvalidierte Lauf-/Hantelwerte dürfen nicht als belastbare Verbesserung oder Trainingsanweisung erscheinen. Bis dahin Prototyp-/Detailansicht mit expliziter Grenze.
V07 Sensoren: vorhandene Brustgurt-, HRV- und Pulswege, Verbindungszustände, manuelle Eingabe, fehlende Plattformunterstützung, Herkunft der Messwerte. Keine falschen Zusagen zu iOS Web Bluetooth.

### 4.9 KYDON Coach, Hinweise, Ernährung, Gesundheit (M18–M20)

C01 Kontext-Hinweis auf Heute, Testresultat, Plan und Verlauf: eine Aussage, ein Beleg, eine mögliche Handlung. Kein separater generischer Chat als einziger Zugang.
C02 Ask KYDON: verständliche Vorschlagsfragen, Kontext des Ziels, Quellenlink und Unsicherheit; vorhandene sieben Fragen erhalten. Freie Zielbeschreibung oder Auswahl aus zulässigen Empfehlungen nur als gesonderter Vorschlag und nach Änderung/Freigabe der Produktdoktrin. Kein LLM entscheidet Dosierungen oder medizinische Fragen.
C03 Plan-/Testvorschlag: strukturierte Kandidaten aus Katalog und geprüften Regeln, Erklärung, Filter und Gründe für Ausschluss. Datenmangel → gezielter Test; ohne fachlich geeignete Option klar keine Empfehlung. Änderungen vor Übernahme bestätigen.
C04 Feedback: hilfreich/nicht hilfreich, konkrete Fehler melden, optional Korrektur; kein automatisches Training auf personenbezogenen Rückmeldungen. Ohne Netz, Modellfehler, Budget erschöpft oder Einwilligung aus → verständliche deterministische Vorlage.
C05 Check-in: kurze optionale Fragen, nachvollziehbare Skalen, Selbsteinschätzung beschriftet, überspringen/ändern. Trainerfreigaben einzeln und widerrufbar.
C06 Fuel: geplante Einheit als Kontext (Dauer, Intensität und Herkunft), vorher/während/nachher, korrigierbar, vorhandene fachliche Regeln, Quellen. Keine unpassende Standarddauer still übernehmen.
C07 Ernährung: Tageslog, Mahlzeiten, Suche/Favoriten und Herkunft von Lebensmitteldaten, Portionen/Einheiten, tatsächliche Einträge vs. Ziel. Keine neue Diät-/Barcode-/KI-Funktion behaupten, wenn nicht vorhanden. 
C08 Gesundheit/HRV/Belastung: persönliche Baseline, Messmethode, Quellen, Einwilligung, Datenlücke, Freigaben; keine Diagnose, Verletzungsvorhersage, Return-to-Sport-Freigabe, medizinische Handlung oder scheinpräziser Readiness-Score. Beobachtungen, Tagebuch und sportbezogene Hinweise klar trennen.

### 4.10 Trainer, Team und Testtag (KYDON-eigene Fachanforderungen, M23 nur ergänzende Referenz)

K01 Trainer Heute: wenige priorisierte Aufgaben, Athleten mit Daten-/Testbedarf, ausstehende Planangebote, Gruppenstatus und nächster Testtag. "Noch nicht synchronisiert" ≠ "nicht trainiert".
K02 Athletenliste: Suche, Team/Status, Rollen und letzte Messung; Athlet eindeutig, keine sensiblen Details auf Übersicht ohne Recht.
K03 Athletendetail: Ziel, Messverlauf, vergleichbare Werte, Plan und Freigaben. Aktionen nur bei tatsächlicher Berechtigung.
K04 Plan zuweisen: geeignete Vorlage/Plan, Athlet, Version, Freigabestatus, Annahme/Ablehnung, Änderungsgrund. Fortschritt/Puls/RPE nur gemäß einzelnen Freigaben. Minderjährige und vorhandene Schutzregeln beachten.
K05 Testtag: Teams, Stationen, Testreihenfolge, Equipment, Zeitfenster, Fortschritt, fehlende Messungen. 
K06 Kiosk: große Bedienelemente, Athlet/Test/Versuch eindeutig, schneller Wechsel, offline speichern, gültiger Versuch und Korrektur; keine Wiederanmeldung pro Messung und keine Bezahlsperre mitten im Testtag. 
K07 Team-Heatmap/Wirksamkeitsnachweis: zulässige Aggregation, Nenner, fehlende Daten, keine kleine identifizierbare Kohorte; Datenvergleich ohne Ursache zu behaupten. 
K08 Trainerkommunikation/Berichte: Entwurf statt automatischem Versand, freigegebene Daten, kontrolliertes Teilen, Export, Trainerwechsel/Widerruf. 

### 4.11 Mehr, Konten, Betrieb, Recht und weitere Bereiche

M-01 Mehr: geordnete Funktionsgruppen (Training, Diagnostik/Leistung, Ernährung/Beobachtung, Geräte, Konto, Hilfe/Recht), Suche. Kein "Mehr" als Friedhof unauffindbarer Kernfunktionen.
M-02 Einstellungen: Hell/Dunkel/System, Ton/Stimme/Sprache/Vibration, mit Karte oder Vollbild starten, Einheiten, Reduced Motion, Benachrichtigung, Barrierefreiheit, optionaler Sensor. Einstellungszustände nachvollziehbar und reversibel.
M-03 Konto/Datenschutz: Sync an/aus, letzte Synchronisierung, Fehler und Wiederholen, Export, Löschung, Freigaben, KI-Einwilligung; bestehende Rechte und Rechtsinformationen unverändert korrekt. 
M-04 Abo/Preise: vorhandene Stufen, klarer Preis/Zeitraum/Leistung und tatsächliche Freischaltung, Wiederherstellung soweit vorgesehen, Fehl-/Abbruchzustand, Datenexport frei. Kein Fake-Kauf, kein neuer Preis.
M-05 Push/Kalender/Erinnerungen: Anlass und Opt-in, Einstellungen und Ausfälle, Kalenderexport/-abo, Uhrzeiten/Zeitzonen. Keine falsche Zustellgarantie.
M-06 Administration: bestehende Adminrollen, Rechte, Status, Fehler und Wartung; keine gefährlichen Aktionen ohne Bestätigung, keine Nutzerdaten in Demo. 
M-07 Hilfe/What’s New/Intro: kurze kontextbezogene Erklärung, überspringbar, Änderungen nachvollziehbar; reduzierte Motion. Rechtstexte und Pflichtinformationen lesbar, vollständig, zugänglich. 
M-08 Shared/öffentliche Freigabe: gültige/abgelaufene/entzogene Links, Preview, minimale Daten, sichere Rückwege; keine automatische Weitergabe.
M-09 Landingpage: eigener Bereich und eigenes Bauziel. Marke und Versprechen mit App abgleichen; keine unvalidierten Aussagen, kein Umbau ohne Scope/Freigabe.

## 5. Vollständigkeitskarte zum Repository

Bei Bestandsaufnahme folgende 43 tatsächliche Featureordner (am Vorbereitungsbranch gelistet) abhaken. Mehrere Ordner können dieselbe UI-Familie bedienen. Für jeden Route/Komponente, Rolle, Eingang, Aktion, Datenvertrag, leer/Fehler/Offline, bisheriger Test, neue Preview und Freigabestatus zuordnen. Kein stilles Weglassen. Die tatsächliche neue Route-Liste ist zu inventarisieren.

| Ordner | Entwurfsfamilie |
|---|---|
| admin | M-06 |
| analysis | L04–L07, V |
| ask | C02–C04 |
| assessments | T |
| auth | O01–O02 |
| billing | M-04 |
| brief | H, L07, C01 |
| coach | K |
| cockpit | K01–K03 |
| dashboard | H |
| diagnostics | T, L05 |
| diary | L02, C05, C07–C08 |
| fuel | C06 |
| health | C08, M-03 |
| history | L01–L04 |
| hrv | C08, V07 |
| insights | L06, C01 |
| intro | O01, M-07 |
| legal | M-03, M-07 |
| library | P03, E |
| load | L07, C08 |
| more | M-01 |
| motion | V |
| nutrition | C07 |
| observations | C05, C08 |
| onboarding | O |
| overview | H, L05 |
| performance | L04–L06 |
| plan | P, E, W |
| profile | O12, M-02–M-03 |
| push | M-05 |
| readiness | C08; bestehende Doktringrenzen |
| report | L08, K07 |
| runs | L03, W09 |
| search | T01, E01, M-01 |
| shared | M-08 |
| sport | O05, L05, P08 |
| tests | T |
| today | H |
| training | W, L01–L02 |
| week | H, P06, L07 |
| whatsNew | M-07 |
| workout | W |

## 6. Motion-System — eigener KYDON-Entwurf, für Codex verbindlich nach Designfreigabe

Das vorhandene Theme definiert --motion-fast: 250ms, --motion-base: 450ms, --motion-slow: 700ms und cubic-bezier(0.3,0.85,0.3,1) als Kurve. Keine Animationen überall pauschal auf 450 ms verlängern. Die folgenden kürzeren Zeitbudgets sind vorgeschlagene neue semantische Motion-Rollen (vor Einführung im Code gegen Bestand prüfen). Diese Zeiten sind Gestaltungswerte, keine aus Mobbin gemessenen Werte.

### 6.1 Grundregeln

Animation erklärt einen Zustandswechsel, führt den Blick, bestätigt Eingabe oder wahrt räumliche Kontinuität. Sie darf weder die nächste Aktion verzögern noch einen Erfolg simulieren. Kein Bounce bei Messwerten, kein unnötiges Blur, keine seitengroße Rotation, kein Parallax im Arbeitsmodus, keine unendlichen Schmuckanimationen. Audio, Vibration und sichtbare Rückmeldung sind getrennte, abschaltbare Kanäle. Ein Timer ist eine Zeitrechnung, keine CSS-Animation.

Neue Rollen als Vorschlag: micro 100–140 ms; feedback 140–180 ms; control 180–220 ms; transition 220–280 ms; sheet 240–300 ms; chart/abschluss 300–400 ms (nur beim ersten bewusst ausgelösten Wechsel). Eintritt ease-out, Austritt kürzer ease-in, Positionswechsel ohne Overshoot. Bestehende Kurven möglichst wiederverwenden; neue Tokens nur begründet und zentral. Interaktion wird unmittelbar verarbeitet; Animation ist unterbrechbar und darf keinen Zustand sperren. Bei schnellen Wiederholungen neueste gültige Aktion gewinnen lassen, keine verwaisten Timer. 
Technik: bevorzugt CSS transform/opacity, einfache SVG-Progression und vorhandene Bausteine; keine große Motion-Bibliothek nur für Effekte. Kein Layout-Thrashing, keine animierten Filter auf großen Flächen, will-change nur bei begründetem Bedarf. Falls View Transitions, Web Animations oder Wake Lock nicht verfügbar sind, statischer/funktionaler Fallback. CSS und JS beachten prefers-reduced-motion sowie die vorhandene App-Einstellung; im Zweifel gewinnt reduzierte Bewegung.

### 6.2 Katalog: Zustand, Bewegung, Dauer, Alternative

| Ereignis | Geplanter Effekt | Dauer (Entwurf) | Bedingung / Reduced Motion |
|---|---|---|---|
| Tap/Press | ruhige Farb-/Flächenänderung, optional 0,98 Scale bei großen unkritischen Buttons | 100–140 ms | Sofortiges Feedback; reduziert nur Farbe/Outline; keine Verschiebung von Touchzielen |
| Tastaturfokus | sofort sichtbarer kontrastreicher Fokus | 0 ms | Immer, nicht animiert |
| Auswahlchip/Radio/Checkbox | Füllung + Haken; Fortschritt/Anzahl ändert sich sofort | 140–180 ms | Text/Haken bleibt; keine Farbe allein |
| Segmented Control | Markierung horizontal zum Ziel; Inhalt kurzer Crossfade | 160–220 ms | Fokus bleibt, reduziert direkt wechseln |
| Onboarding vor/zurück | 8–12 px Richtung + Fade, Fortschrittsbalken | 180–240 ms | Zurückrichtung spiegeln; Felder behalten, kein Warten |
| Routenwechsel | kurze Opacity und optional 4–8 px; Scroll-Restoration | 180–240 ms | Kein globaler Blur/Intro; Fokus auf Überschrift; reduziert sofort |
| Dock/Tab | aktives Element ruhig hervorheben | 150–220 ms | Bestehenden Dock-Effekt gesondert vergleichen; kein springendes Layout |
| Aufklappbarer Beleg | 140–220 ms Opacity/kleine Höhe, Chevron drehen | 180–220 ms | Inhalt sofort zugänglich, kein animiertes Auto-Scroll; reduziert direkt |
| Bottom Sheet / StartSheet | von unten in sichere Endposition + Dimmer | 220–280 ms | Fokusfalle, Escape/Zurück, Scrollsperre, Fokus zurück; reduziert direkt/fade |
| Sheet schließen | kurze Abwärtsbewegung, Dimmer aus | 140–200 ms | Eingaben/Timer erhalten; kein Schließen bei unbeabsichtigtem Drag |
| Dialog | kleiner Fade; keine großflächige Skalierung | 160–200 ms | Bestätigung klar; keine Auto-Aktion |
| Suche/Filter | stabiler Listenrahmen, Ergebniscount aktualisiert | 120–180 ms | Kein springender Header; Eingabe sofort; kein Flash bei jedem Tastendruck |
| Übung auswählen/hinzufügen | Haken, Anzahl und Buttonstatus; Zielzeile kurz hervorheben | 150–220 ms | Mehrfachwahl bleibt erhalten; nicht automatisch schließen |
| Reihenfolge ändern | betroffene Zeilen sanft umsortieren (FLIP nur wenn nötig) | 180–240 ms | explizite Griffe + Hoch/Runter, Tastatur; reduziert sofort |
| Kalenderwoche | kurze richtungsbezogene Bewegung oder Fade | 180–240 ms | Fokus/Datum und Scroll erhalten; Taps funktionieren ohne Animation |
| Tag verschieben | Ziel markieren, nach bestätigter Änderung Zeile umordnen | 180–240 ms | Konflikt bleibt sichtbar; Drag ist nie einziger Weg |
| Zahleneingabe kg/Wdh | Ziffer sofort setzen, optional kurzer Akzent auf geänderter Zelle | 100–140 ms | Keine rollenden Ziffern, kein Verzögern von Eingabe, stabile Zahlenbreite |
| Satz bestätigt | Zeile/Checkbox in "erledigt", kurzer Haken, Fortschrittssegment füllen | 140–200 ms | Erst nach gültiger Aktion; sofort Undo, keine Doppeleinträge |
| Wechsel Satz → Pause | Phase/Laufzeit sofort; fokussierte Fläche kurz überblenden | 160–220 ms | Timer beginnt in Fachzustand, nicht am Ende der Animation |
| Countdown-Ring | Stroke/Progress aus verbleibender Zeit | kontinuierlich oder diskrete Updates | Reduce Motion: statische Zahl und diskrete Segmente; echte Zeit bleibt korrekt |
| Letzte 3 Sekunden | klare Ziffer und Text/optional Signal gemäß Einstellung | keine Verzögerung | Kein Stroboskop, keine Flashes; jede Sekunde höchstens ein vorgesehenes Signal |
| Pause / Weiter / Skip | Zustand sofort, Icon und Label wechseln | 120–160 ms | Kein falsches automatisches Fortsetzen; Phase/Next sichtbar |
| +/− Pausenzeit | Restzeit sofort neu, kurze Markierung | 120–160 ms | Ring folgt neuer Deadline; kein zurückspringender alter Wert |
| Supersatz/Intervallphase | Kontext, Segment und Beschriftung wechseln | 160–220 ms | Klarer Text Arbeit/Pause; Farbcodierung zusätzlich; keine künstliche Wartezeit |
| Workout minimieren/fortsetzen | Bühne zu kompakter Leiste bzw. zurück; optional Layout-Kontinuität | 200–260 ms | Ohne zweite Session; Timer läuft gemäß Modus; reduziert direkt |
| Sperre/Entsperren | Schlosszustand und Text, ggf. kurzer Fade | 120–160 ms | Aktive Zeit bleibt sichtbar; alternative Tastaturaktion |
| Gedrückt halten zum Beenden | sichtbarer Fortschrittsindikator entlang Bestandsdauer | an tatsächlichen Hold gebunden | Loslassen bricht ab; zugängliche alternative Bestätigung; kein Schalter nur per Geste |
| GPS/Sensor/Kamera bereit | statischer Status + einmaliger kurzer Haken | 140–180 ms | Nur bestätigte Verfügbarkeit, keine grüne Technikbewertung |
| Live Skeleton/Rep | Landmark-Positionen aus Messung; Zähler unmittelbar | frame-/ereignisgetrieben | Keine rein kosmetische Interpolation, die Messung vortäuscht; Datenfilter getrennt |
| Video Seek / Scrub | Zeitleiste und Kurvenposition sofort synchronisieren | keine künstliche Dauer | Nur tatsächlicher Zeitstempel; Tastatursteuerung |
| Laden | ruhiger Platzhalter bei echter Ladephase | solange nötig | kein Shimmer bei Reduce Motion; kein Fake-Fortschritt; cancel/retry |
| Auswertung abgeschlossen | Ergebnisblock kurzer Fade + 4 px Rise | 220–300 ms | Werte sofort korrekt; kein Count-up bei gemessenen Werten |
| Chart Zeitfenster | Linie/Marker kurz überblenden, feste Achsen während Wechsel wenn möglich | 240–320 ms | Datenpunkte/Fehlerband nicht verfälschen; reduziert direkt; textliche Alternative |
| Ziel/Retest erreicht | ein einmaliger dezenter Akzent auf belegter Aussage | 200–300 ms | Kein Konfetti-Zwang und kein Erfolg ohne Messbeleg; reduziert statisch |
| Speichern | Status lokal gespeichert / Sync ausstehend / bestätigt | 120–180 ms | Nur nach tatsächlicher Operation; Fehler bleibt lesbar |
| Undo / Toast | kurzer Fade/Slide, Rückgängig erreichbar | 160–220 ms | Live region, ausreichende Zeit; keine wichtigen Fehler nur flüchtig anzeigen |
| Offline / Wiederverbinden | Text/Icon-Zustand direkt aktualisieren | 0–120 ms | Keine Erfolgssimulation; keine Online-Pflicht für Offline-Kern |
| Fehlermeldung | Inline-Text, Fokus bei fehlgeschlagenem Formular | 0 ms | Kein Shake, kein Wegscrollen der Ursache |
| Themewechsel | optional kurzer Flächen-Fade, kein Übergang aller Eigenschaften | max. 150 ms | Keine falschen Zwischenkontraste; reduziert sofort |
| Intro/Signatur | nur bewusster Einstieg/markanter Moment, überspringbar | separat, kurz halten | Keine Pflichtwartezeit, kein Motion-Zwang; nicht bei jedem Screen |

### 6.3 Timer- und Trainingszustände (Fachzustand unabhängig vom UI)

Bestehende Zustandsmaschine und Zeitbasis prüfen. Mindestmodell für Entwurf: bereit → aktiv → Satz bestätigt → Pause → nächster Satz/Block → abgeschlossen → gespeichert; daneben pausiert, minimiert, gesperrt, unterbrochen, wiederaufgenommen, verworfen. Minimiert/gesperrt sind Darstellungszustände, keine Fachphase. Für Intervalle separate Phase/Rundenindex aus vorhandener Moduslogik; keine parallele Engine pro Darstellung. 

Zeit aus Deadline/Start-/Pause-Zeitstempeln rekonstruieren (monotone Uhr wo geeignet, persistierbare Zeitbasis mit Korrektur bei Uhränderung); keine Anzahl der setInterval-Aufrufe als Wahrheit. Navigation, Animation, App-Neustart und Browser-Throttling dürfen nicht doppelt zählen oder die Dauer unbemerkt verkürzen. Berechnungen und Signale voneinander trennen. Endsignal je Ereignis höchstens einmal, keine mehrfachen Audio-/Vibrationsaufrufe durch React-Rerender oder Rückkehr in Vordergrund. Vorhandene Ansagen in acht Sprachen und Stimmeinstellungen behalten; Plattformgrenzen ehrlich anzeigen. Reale Geräteprüfung für Wake Lock, Audio-Unlock, Bluetooth, Hintergrund und Bildschirmrotation. Kein automatischer Start durch UI-Animation, kein Zwang zur GPS/Kamera-Erlaubnis.

## 7. Zustände, Komponenten und technische Umsetzung

Vorhandene Komponenten inventarisieren, insbesondere UI, Charts, Motion/Workout, Navigation, Sheets, Timer, Foto-/Listenbausteine, i18n und Domain. Vorschlag für wiederverwendbare UI-Rollen (keine neuen Komponenten, falls vorhandene gleichwertig): AppShell, ScreenHeader, WeekStrip, PrimaryAction, GoalSummary, ExerciseRow, FilterSheet, PlanCard, SetTable, SetEditor, WorkoutStage, RestTimer, PhaseSegments, ActiveSessionBar, ResultSummary, MetricValue, EvidenceDisclosure, TrendChart, EmptyState, StatusMessage, ConfirmDialog, SyncState. Ein primitiver Button und eine Feldlogik statt identischer Kopien.

Zustandsmatrix für jede wichtige Ansicht: normal, leer, lädt, Fehler, offline, keine Berechtigung, gesperrt/nicht gebucht, teilweise Daten, unvalidiert, nicht vergleichbar, erfolgreich, Wiederaufnahme. UI zeigt Datenquelle und Version wo fachlich relevant. Kein Sample-Wert in Produktivansicht. Testdaten nur in isolierter Demo.

Technischer Rahmen React/TypeScript/Vite/Tailwind 4 gemäß Bestand; Domain rein, UI zeigt die eine berechnete Aussage. Kein Datenmodellwechsel für reine Darstellung. Bei tatsächlichem Schema-/Backendbedarf eigenes freigabepflichtiges Arbeitspaket und Migration/Version/RLS. Kein neues fremdes Netzwerk für Gestaltung, Medien oder Telemetrie. Medien lazy laden, vorhandenes Startpaket-Budget prüfen (historisch 1500 KB, aktuell verifizieren), Video/Canvas nicht im Hintergrund auf allen Screens weiterrechnen. 
Alle Texte in acht vorhandenen Sprachen; stable IDs in Fachlogik, Übersetzung nur Anzeige. Bestehende Tastatur- und Screenreaderwege, Fokusmanagement und Fehlersemantik behalten. Keine versteckte horizontale Scrollfalle oder Drag-Only-Funktion. Bei Designänderung vorher/nachher Routen, Links, Formulare, Handler, Rechte, Hinweise und Texte vergleichen.

## 8. Umsetzung und Abnahme

A. Lesende Baseline: aktueller HEAD/Branches, Arbeitsbaum, offener PR, Bestandsfunktionen, bekannte Fehler, Test-/Buildstand, Routen-/Rollen-/Komponentenmatrix, Screenshots in Hell/Dunkel. Dokumentiere widersprüchliche historische Aussagen. 
B. Erst isolierter Prototyp in eigenem Verzeichnis/Worktree, z.B. design/mobbin-skandi/; kein App-Import, keine echten Daten, kein Backend. Wiederverwendbare Komponenten; jede Ansicht und Zustand aus Abschnitt 4 und 5 erreichbar; Rollenwechsel und Beispielwege tatsächlich bedienbar. Start/Stop/Pause/Skip, Eingabe, Satz bestätigen/Undo, Navigation, Filter, Plan-/Testvorschlag und Abschluss im Demo-Zustand real interaktiv. Erstelle zusätzlich einen statischen Screenindex und Vorher-/Nachher-Aufnahmen, damit auch ohne HTML-Rendering eine visuelle Abnahme möglich ist.
C. Erst nach ausdrücklicher Designfreigabe: vorhandene Fachfehler reproduzieren (insbesondere Planranking/Equipment, gerätegetrennte Bewertung, Wiederholungs-Qualität, Sync); Fachentscheidungen nicht durch UI kaschieren. Bestehende Komponenten schrittweise modernisieren. Priorität: Onboarding/Heute → Test und Ergebnis → Plan/Übungen → Workout/Timer → Verlauf/KI-Erklärung → restliche Athleten- und Trainerbereiche → Betrieb. Parallel nur unabhängige Schreibbereiche.
D. Produktive KI/Plananpassung ist getrennte fachliche Freigabe. Deterministische Daten und geprüftes Regelregister sind maßgeblich; keine neue medizinische oder Trainingsverordnung durch Design. Jede Empfehlung erklärt Ziel, Daten, Auswahl, Grenzen und Retest; Daten- und Evidenzsicherheit getrennt. 
E. Abnahme und Rollout erst nach reproduzierbarem Nachweis. Keine Produktionsdaten oder Geheimnisse in Testartefakten. Bei jeder Änderung relevanter Diff, Testbeleg, Screenshot und dokumentierte Restpunkte. docs/offen.md bleibt Arbeitsliste. Keine Veröffentlichung.

### Abnahmefälle und messbare Ziele

| ID | Ende-zu-Ende-Fall |
|---|---|
| A01 | Erstnutzer ohne Fachwissen wählt Ziel, Sport, Geräte, Zeit, bekommt passenden nächsten Test oder ehrliche Datenlücke; zurück/ändern/fortsetzen ohne Verlust. |
| A02 | Testprotokoll öffnen, Versuch erfassen, Messung korrigieren, Resultat verstehen, Quelle/Unsicherheit finden. Fehlende Norm bleibt fehlend. |
| A03 | HYROX mit fehlendem Gerät und zu wenig Zeit: kein ungeeigneter Plan als Empfehlung; Gründe und zulässige Alternative oder keine Option. |
| A04 | Aus Heute oder Plan höchstens zwei Tipps bis zur laufenden Uhr, wenn notwendiges StartSheet; direkte freie Einheit bleibt möglich. |
| A05 | Übung suchen, filtern, mehrere hinzufügen, Ersatz wählen; Filterwechsel verliert Auswahl nicht, einmaliger vs. dauerhafter Ersatz klar. |
| A06 | Satz W/1/2/3, kg/Wdh, vorheriger Wert, bestätigen, Undo, Pause, +/−, Skip, nächste Übung; kein Duplikat im Log. |
| A07 | Supersatz, EMOM, AMRAP, Tabata, Countdown, Intervall und gemischte Einheit: Phasen und Rundenzählung entsprechen bestehenden Verträgen. |
| A08 | Minimieren, Sperre, Querformat, Systemhintergrund und Reload: keine unbemerkten Zeit-/Satzverluste; simulierte Zeitabweichungen, wiederholte Taps und Signale. |
| A09 | Einheit abschließen, RPE erfassen/fehlend gemäß Vertrag, korrigieren, speichern, im Verlauf wiederfinden; lokale Speicherung und Sync auseinanderhalten. |
| A10 | Reaktionsmessung auf anderem Gerät, fehlender Messfehler oder gegenläufige Ziele: alle Auswertungen sagen dasselbe, keine falsche KI-Begründung. |
| A11 | Kamera verweigert, Person verdeckt, Zeitlupe/Codec/Frame-Lücke, Upload und Analyse lokal: Zustand ehrlich, manuelle Alternative, unvalidiert sichtbar. |
| A12 | Kein Netz/Modellfehler/kein Opt-in/Monatsbudget ausgeschöpft: Offline-Kern und Vorlagen funktionieren, keine erfundenen Werte oder Anbieteraufrufe. |
| A13 | Trainer weist Plan zu; Athlet nimmt an/lehnt ab, widerruft Datenfreigabe; keine Überschreitung der Rechte. |
| A14 | Testtag/Kiosk offline, Wechsel Athlet und Versuch, Wiederaufnahme und Sync; keine Schranke mitten im Test. |
| A15 | Mobile 360/390/430, Tablet 768/1024, Desktop 1280/1440, Querformat: keine verdeckten Aktionen, kein horizontales Überlaufen. Pixel- und iPhone-Prüfung gesondert, wenn verfügbar. |
| A16 | Beide Themes, alle acht Sprachdateien, 200 % Zoom, Tastatur, Screenreader-Labels, Reduced Motion, Fokus/Return, Dialoge/Sheets, kontrastreiche Status. |
| A17 | Bestehende Routen, Formulare, Berechtigungen, Quellen, Pflichttexte und Aktionen sind weiterhin auffindbar/ausführbar. |
| A18 | Nicht genutzte Funktionen erscheinen nicht als angeblich fertig; Berichte/Exporte/Importe, Konto, Preise, Datenlöschung und Rechtspflichten erhalten. |

Playwright in den echten Browserprojekten nutzen; domain tests dort lassen, wo sie sinnvoll laufen, nicht alle Prüfungen unnötig über die UI jagen. Vorhandene Checks (Typen, Locale, Security, Build, Tests) erhalten; neue nötige Prüffälle ergänzen. axe falls bereits vorhanden oder genehmigt; keine pauschalen Ausnahmen. Visuelle Regressionen mit stabilen synthetischen Seeds, festen Viewports und klaren tolerierten Abweichungen. Chromium plus WebKit und reale Geräte sind unterschiedliche Nachweise. Für Nutzerabnahme Vorschlag: fünf Nicht-Experten den Ziel→Test→Handlung-Weg ohne Anleitung machen lassen; mindestens vier sollen Ergebnis und nächste Aktion korrekt erklären können. Messung tatsächlich ausführen, nicht behaupten.

Motion-Abnahme: deterministische Zeitsteuerung für Unit-/Browserfälle, reduced-motion auf OS und App-Stufe, keine doppelte Speicherung/Phase/Ansage durch Mehrfachaktionen, Reaktionszeit auf Eingabe messen, sichtbare Hauptaktion sofort verfügbar, keine fortlaufenden Animationen nach Unmount. Keine "60 FPS überall"-Behauptung ohne Messung; im echten Gerät insbesondere Workout, Kamerascreen, lange Listen und Chartinteraktion profilieren. 

## 9. Startprompt (kurz, direkt nutzbar)

> Starte KYDON im Repository rinats-png/Athlete-Tracking-system-. Die Designvorbereitung liegt auf dem Branch prepare/kydon-restart-2026-11-29 in docs/kydon-mobbin-design-handoff.md. Lies diese Datei sowie die maßgeblichen Projektregeln und docs/wiederanlauf.md. Der Vorbereitungsbranch ist nicht automatisch der aktuelle Produktstand. Inventarisiere HEAD, Branches, bestehende Routen, Komponenten, Design-Tokens und Funktionen. Entwickle ein vollständiges interaktives, skandinavisch reduziertes Redesign mit den bestehenden KYDON-Farben und Schriften, allen Screenfamilien, Workout-/Timer-Zuständen, Animationen und Reduced Motion gemäß Handoff. Du benötigst weder Zugriff auf Mobbin noch auf einen Chat. Nutze vorhandene Bausteine statt Doppelentwicklungen; keine fremden Assets kopieren. Arbeite zunächst ausschließlich in einem isolierten Prototyp mit synthetischen Daten, produziere klickbare Vorschau und überprüfbare Screenshots für alle Bereiche, mobil/desktop, hell/dunkel. Stelle die Funktionserhaltung, offenen Fachentscheidungen und Abnahmetests dar. Keine Änderung produktiver App-Dateien, kein Merge/Deployment, keine Änderung von Preisen, Rechten, Nutzerdaten oder fachlichen Freigaben bis zu meiner ausdrücklichen Freigabe der Umsetzung. Danach Umsetzung in kleinen geprüften Arbeitspaketen nach Projektregeln.

## 10. Offene Entscheidungen

- Navigation: bestehendes Lupen-Dock gezielt vereinfachen oder vorgeschlagene 4-Bereiche-Navigation; beide real demonstrieren und nicht eigenmächtig entscheiden.
- Fachliche KI-Erweiterung über heutige Formulierungsschicht hinaus benötigt Produktentscheidung, geprüfte Regel-/Quellenbasis, Datenvertrag, Schutzgrenzen und Ausgabetests. 
- Native Live Activities, Android-Hintergrunddienste und weitere Wearables sind nicht Teil der Web-Prototyp-Abnahme.
- Keine neue fachliche Freigabe, keine neuen wissenschaftlichen Belege und keine gemessenen Motion-/Performance-Werte wurden durch die Mobbin-Recherche erzeugt. Die tatsächliche App muss vor Umbau gerendert, getestet und abgeglichen werden. 
