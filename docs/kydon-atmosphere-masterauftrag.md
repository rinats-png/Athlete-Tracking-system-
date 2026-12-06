# KYDON / ATMOSPHERE — Masterauftrag Produktneuausrichtung, UX, Training und Diagnostik
Stand: 06.12.2026. Entscheidungs- und Umsetzungsspezifikation für Codex. Keine Produktivänderung durch dieses Dokument.

## 0. Auftrag, Rangfolge und Freigabe

Wenn der Inhaber diesen Auftrag startet, setze die hier beschriebene Neuausrichtung in der echten bestehenden KYDON-Anwendung auf einem separaten Entwicklungsbranch um. Der Auftrag umfasst ausdrücklich Produktstruktur, Layout, Interaktionen, Designsystem, Training, Diagnostik, neue fachliche Workflows und notwendiges Refactoring. Er endet NICHT bei einem weiteren Designprototyp. Keine erneute Grundsatzfrage zur schon gewählten visuellen Richtung. Arbeite vorhandene unabhängige Pakete weiter, wenn eine konkrete Fach-/Datenschutz-/Kostenentscheidung einen anderen Teil blockiert.

Rangfolge:
- Aktuelle Projektregeln (CLAUDE.md/AGENTS.md), docs/architecture.md, docs/produktdoktrin.md einschließlich Nachträge und geltende fachliche, Sicherheits-, Daten- und Freigabegrenzen bleiben verbindlich. Dieses Dokument erlaubt keine stillschweigende Aufhebung der Doktrin.
- DIESE Datei und design/atmosphere/tokens.json und tokens.css sind die maßgebliche neue visuelle und produktbezogene Spezifikation. Alte TERRA-, FORM-, SPECTRUM-, ION-, FLARE-, SIGNAL-, Mondstein-, Mondlicht-, Jade-, Petrol- und Hallmark-Skandi-Vorgaben sind historische Entwürfe. Kein paralleles altes Design und kein Rückgriff auf deren Farbwerte.
- docs/kydon-mobbin-design-handoff.md bleibt als Katalog der 43 Featureordner, detaillierten Screenfamilien, Mobbin-Referenzen, 40 Motion-Ereignisse und 18 Abnahmefälle gültig. Diese Spezifikation ersetzt dessen visuelle Vorgaben und priorisiert neue Bedienabläufe. Bei Konflikten aktuelle Produktregeln und dieses Dokument vor historischen Layoutentscheidungen beachten.
- docs/wiederanlauf.md bleibt Basis für die statisch gefundenen technischen Risiken; nicht automatisch alle alten Arbeitspakete ausführen. docs/offen.md bleibt die maßgebliche Arbeitsliste; keine zweite konkurrierende Aufgabenverwaltung.
- Die ältere TERRA-Spezifikation und design/terra bleiben als historische Referenz im Repo. Sie sind NICHT mehr umzusetzen.

Repository: rinats-png/Athlete-Tracking-system-. Vorbereitung: prepare/kydon-restart-2026-11-29. Der zum 06.12.2026 gelesene Produktbranch claude/sports-diagnostics-pwa-jnqy42 steht bei d951eec986f17c9cc47ac6e58dae4c9903deb5af; main war älter. Beim Start neu prüfen, nicht ungeprüft vom Vorbereitungsbranch oder main entwickeln. Offene PRs, fremde Änderungen und bereits gebaute Funktionen respektieren. Lies zuerst aktuelle Regeln, Arbeitsliste und Architektur, danach produktdoktrin, training-engine, trainingsbibliothek, training-starten, vollbild-workout, ask-kydon und die je Paket benötigten Dateien. Historische Ist-Behauptungen anhand des Codes bestätigen. 

Kein vollständiger Technologie-Neubau nur wegen neuem Design; UI und schlechte Module dürfen gründlich refaktoriert werden, wenn der Aufwand durch konkrete Probleme begründet ist. Vorhandenes React/TypeScript/Vite/Tailwind, lokale Datenhaltung, Supabase und Fachkataloge weiterverwenden, sofern keine belegte zwingende Alternative besteht. Keine zweite App, kein zweiter Store, keine zweite Timer- oder Bewertungsengine. Neue Datenstrukturen sind bei den neuen Funktionen erlaubt, soweit die vorhandenen Projektfreigaben dies gestatten; Schema-Version, Bestandsmigration, RLS in derselben neuen Tabellenmigration, Rückweg und Tests sind Pflicht. Eingriffe in reale Nutzerdaten, neue/erweiterte Zugriffsrechte, Preise, rechtliche Texte, Anbieter und externe kostenpflichtige Dienste nur nach passender Freigabe. Keine Installation einer Sammlung auf Vorrat; keine selbst entwickelten Zusatz-Orchestrierungs-Repos als Voraussetzung. Kein Merge/Produktionsdeployment, keine IONOS-Migration, kein Store-Release in diesem Auftrag. Lokale Entwicklungs-/Staging-Daten synthetisch halten. 

## 1. Produktvision und Nutzerweg

KYDON ist das zusammenhängende System aus Leistungsdiagnostik, Training und Fortschrittssteuerung für Athleten und Trainer. Kein reiner Übungslogger und keine Testdatenbank für Experten. Der Erfolg ist, dass ein Nicht-Experte ohne Handbuch den nächsten sinnvollen Schritt versteht, während Experten die methodische Tiefe behalten.

Kernschleife: ZIEL → MESSEN → VERSTEHEN → PLANEN → TRAINIEREN → BEOBACHTEN → RETEST → ANPASSEN.
Für jedes Ergebnis beantworten: Was wurde tatsächlich gemessen? Wie sicher ist es? Welche Bedeutung hat es für mein Ziel? Was ist die nächste zulässige Handlung? Wann kontrollieren wir das?
Einsteiger: klare Alltagssprache, eine Hauptaktion pro Zustand, kurze Begründung; Fachbegriff mit Erklärung. Fortgeschrittene/Trainer: vollständige Protokolle, Messkurven, Roh-/Detailwerte soweit rechtmäßig verfügbar, Quellen, Vergleiche und Regeln. Progressive Offenlegung statt getrennte, divergierende Apps. Keine Fachinformation löschen, keine Warnung im falschen Zustand verstecken. Persönlicher Zielverlauf vor Perzentil oder Rangliste. Kein künstlicher Gesamt-/Readiness-/Verletzungsrisiko-Score. Keine Tests ohne handlungsrelevanten Zweck aufzwingen.
Der Basisweg muss mit bestehenden freigegebenen Regeln offline und ohne Sprachmodell funktionieren; die KI verbessert Führung und Verständlichkeit, nicht die Wahrheit der Messung.

### 1.1 Inspirationsquellen und Abgrenzung

WODR (offizielle Produktseite und Hilfebereich: https://wodr.app/ , https://wodr.app/help ; App Store https://apps.apple.com/de/app/wodr-functional-fitness/id6766077486 ) beschreibt strukturierte Workouts, Import aus Trainingsboard-Fotos, kontextbezogene Einheitsgenerierung, Benchmarks, Stationsvergleiche und HYROX-Pfade aus Ausgangswerten. Diese Ideen als eigenes KYDON-Konzept umsetzen. Keine fremden Logos, Screens, Texte, Algorithmen oder ungeklärte Benchmark-Kataloge kopieren. Keine Aussagen über eine geprüfte WODR-Genauigkeit ableiten. Kein direkter App-Test erfolgt; keine WODR-Screenshot-Palette als Original ausgegeben.
Bereits betrachtete Bedienvorbilder: Runna (nächste Einheit/Woche), Tonal (Ziele), Hevy/Bevel (Sätze, vorherige Werte, Übungsfilter), Ladder/Gymshark (Timer/Fokus), Peloton (Geräte), Equinox+ (Testschritte), WHOOP (kontextbezogener Assistent), Strava (Verlauf), MacroFactor (Log), Apple/Android Design Guidelines. Genaue Referenzen im Mobbin-Handoff; Codex braucht keinen Mobbin-Connector. Hallmark Custom https://github.com/Nutlope/hallmark als optionale Audit-Methodik: Aufgabenorientierung, Kontrast, echte responsive Browserdarstellungen, erhaltene Inhalte/Handler, unabhängige visuelle Gegenprüfung. Keine Theme-Kopie, keine pauschale Installation.

## 2. Designsystem ATMOSPHERE

Kein reines Schwarz, kein Reinweiß, kein Violett/Pink, kein plakatives Kobaltblau, kein Grün/Petrol als Markenfarbe, kein sandbeiger Rückfall. Weiches, moderat dunkles Rauchgrau, mineralische Grautöne, heller Bernstein. Modern, nordisch reduziert, sportlich und warm, nicht klinisch oder übertrieben neonfarben. Dunkelmodus mit einem ruhigen Verlauf statt großer schwarzer Flächen; helle Oberfläche ohne harte weiße Karten. Grüntöne nur funktional als Status (z.B. nachweislich erledigt), nicht für Branding. Kritisch bleibt klar beschriftet und unterscheidbar. Keine generische Glas-Kachelwand. Abstände und Typografie tragen Hierarchie. Schatten/Transparenz nur dezent, wo echte Überlagerung vorliegt.
Die bisher erzeugte Bildrichtung (realistische Athleten, weicher grauer Verlauf, Bernstein) ist eine ästhetische Leitidee, keine verifizierte Messoberfläche. Keine fiktiven Werte, falschen Trainingshinweise oder Logoänderungen daraus übernehmen.

### 2.1 Tokens

Die maschinenlesbaren Referenzen liegen unter design/atmosphere/. Einzige produktive Quelle bleibt das vorhandene zentrale Theme nach vollständigem Mapping. Keine konkurrierenden Farbvariablen oder alten Scope-Reste. Werte:
| Rolle | Hell | Dunkel |
|---|---|---|
| bg0 | #E6E5DF | #505356 |
| bg1 | #DDDEDA | #42474A |
| bg2 | #D2D5D3 | #34393D |
| surface | #ECEBE5 | #484D50 |
| raised | #F1F0EA | #53585B |
| sunken | #D3D6D4 | #363B3F |
| ink | #252B30 | #ECE9E2 |
| secondary | #3E4548 | #DDDCD5 |
| muted | #4F585B | #D1D1CB |
| accent | #E5A76B | #E5A76B |
| on | #252B30 | #252B30 |
| accentText | #804719 | #F4C897 |
| line | #B8BDBB | #646A6C |
| control | #687174 | #A3A9A8 |
| data | #864919 | #E5A76B |
| series2 | #355B63 | #BDCDD1 |
| series3 | #65572E | #D8D2AF |
| good | #245A38 | #ACD9B7 |
| warn | #754B10 | #F4D18B |
| bad | #942C24 | #FFD0BD |

Gradient dunkel: linear-gradient(145deg,#505356 0%,#42474A 48%,#34393D 100%); hell: linear-gradient(145deg,#E6E5DF 0%,#DDDEDA 55%,#D2D5D3 100%). Optional minimale, statische Rauchlicht-Atmosphäre; keine grelle farbige Wolke, keine animierten Filter, keine schwarze Vignette. Flächen überwiegend opak, damit Textkontrast zuverlässig ist. Im aktiven Training ein ruhiger Basismodus mit denselben dunklen Tönen statt schwarzem Bildschirm; Nutzerpräferenz und vorhandene .scope-dark-Logik erhalten. Heller Modus vollständig, Hell/Dunkel/System über bestehende Einstellungen. 
Semantik: accent ist gefüllte Primäraktion mit on als Text, accentText für Links/Icons; in Hell ggf. kontrastreiche dunkle Kontur für Bernsteinfläche; control für notwendige Bedienelementgrenzen und Focus, line nur dekorativ. Status mit Text und Icon, nicht nur Farbe. Datenfarben data/series2/series3 zusätzlich Linienmuster und Marker, Zahlen in ink. Farbpaare: 134 rechnerische Einzelprüfungen, 0 fehlgeschlagen (Text ab 4,5:1, Kontrollen/Grafik ab 3:1; niedrigste geprüfte Textquote 4.58:1, Grafikquote 3.02:1). Das sind solide Farben/Gradientstopps, KEINE vollständige WCAG-Abnahme realer Komponenten oder Foto-Overlays.
Mappe --plane/--surface/--surface-raised/--surface-sunken/--ink/--accent/--series-*/Status/Focus/Schatten/Atmosphäre etc. vollständig in src/styles/theme.css; manuelle/automatische Theme-Scopes, Canvas, SVG, Diagramme, i18n und Tailwind-Rollen prüfen. Alte harten UI-Farben kontrolliert entfernen; keine pauschale Bearbeitung fremder Bilder oder Nutzerdaten. 
Typografie: vorhandene lokal lizenzierte IBM Plex Sans für UI und Überschriften, IBM Plex Mono oder tabellarische Ziffern für Messwerte, Saira Condensed nur ausgewählte sportliche Titel. Schriftgrößen mobil Titel 28–36, Abschnitt 18–22, Text 15–16, Labels 12–14, Messwerte 32–52, Timer 72–112 px; Desktop adaptiv. Keine Mini-Schrift und keine permanente Versalschreibweise. Raum 4/8/12/16/20/24/32/48/64; Außenrand 16–20 mobil, 24–32 desktop, Karten 20 Radius, Controls 12, Sheets 26. Touchziel mindestens 44×44 als Richtwert, Start/Weiter 50–56 px; Training große erreichbare Controls. 
Komponenten: AppShell, ScreenHeader, WeekStrip, GoalCard, NextAction, SectionHeading, ExerciseRow, FilterSheet, PlanRow, BlockEditor, SetTable, SetFocus, PhaseSegments, RestTimer, ActiveWorkoutBar, MeasurementValue, ResultSummary, EvidenceDisclosure, TrendChart, InsightCard, Empty/Error/Offline/Permission/SyncStatus, ConfirmDialog, ReportHeader. Namen Vorschläge, vorhandene Komponenten bevorzugen. Alle Zustände verbindlich (leer, lädt, Fehler, offline, verweigert, gesperrt, unklar, nicht validiert, nicht vergleichbar, Vorschau, Erfolg, Wiederaufnahme). Dialogfokus, Esc/Zurück, Scrollsperre, Fokus zurück, Safe Areas, Tastatur, 200 % Zoom, acht Sprachen.

### 2.2 Realistische Bildwelt statt Strichmännchen

Keine Strichfiguren, generischen Silhouetten oder schematischen Sportler als dekorativer Ersatz für echte Personen. Ausnahme: fachlich notwendiges Skeleton-Overlay auf realem Video und anatomische Diagramme, die ausdrücklich Mess-/Informationsgrafik sind. Das ist keine Übungsillustration.
- Editorial Sportfotografie: echte oder glaubwürdig generierte erwachsene Athleten unterschiedlicher Körperformen/Geschlechter/Hautfarben, Kraft, Ausdauer, funktionelles Training und Kampfsport; natürliche Beleuchtung, realistische Ausrüstung, ruhige Hintergrundtöne, keine fremden Marken, keine unrealistische Anatomie oder Extreme.
- Mediengezielt: Onboarding, Haupt-Einheit, Übungs-/Testdetail, Workout-Fokus; keine Pflichtfoto-Karte bei jedem Datensatz. Foto in einer klaren Fläche, Text separat oder kontrastgeprüftes Overlay. Kein dunkler Foto-Filter, der die Bewegung unkenntlich macht.
- Inventarisiere bestehende Übungsmedien und ihre Nutzungsrechte. Verwende für jede Übung nur genau passende, technisch plausible Darstellung. Bei fehlendem Asset zunächst Text/neutralen fotografischen Sportkontext, nicht eine falsche Übung oder Strichmännchen. Keine ungeprüfte generierte Technik-Anleitung.
- Asset-Manifest je Übungs-ID/Sport/Version: Motiv, Ansicht, Quelle, Lizenz/Generierung, Bearbeitung, fachlicher Review, Alternativtext, Zuschnitt, Dateigröße. Beispiele: Kniebeuge Seitenansicht, Klimmzug Stange und vollständige Start-/Endposition, Lauf Seitenansicht, Rudern/SkiErg mit korrektem Gerät. Generierte Lehrmedien fachlich prüfen und kennzeichnen, nicht zur Messvalidierung nutzen.
- Vorhandenes Bildgenerierungstool, sofern wirklich verfügbar und freigegeben, für neue eigene Bilder verwenden. Keine heimliche Buchung von Higgs-/anderen Credits, keine unerlaubte Nutzung realer Athletenfotos. Wenn der Coding-Agent kein Bildtool besitzt, liefert er ein vollständiges Motiv-/Asset-Briefing und bindet rechtmäßig nutzbare vorhandene Medien ein; fehlende Assets als konkrete offene Lieferposition, nicht als fertig ausgeben. Keine externen Hotlinks oder CDN-Abhängigkeit, optimierte lokale Formate und responsive Crops, Lazy Loading, Offline-Grundfunktion. Keine beliebigen großen Video-Downloads.

## 3. Informationsarchitektur und Bildschirmgestaltung

Mobile Hauptnavigation: Heute · Training · Testen · Leistung · Mehr. Feste, klare Labels und Icons. Kein schwer verständliches animiertes Lupenmenü als Pflicht; vorhandene Navigation nur behalten, wenn sie sich im Vergleich bewährt. Keine zentrale Starttaste, die eine zweite aktive Session erzeugt. Training ist von Heute/Training direkt startbar; aktiver Player minimierbar, persistent sichtbare Rückkehrleiste. Tablet/desktop echte adaptive Flächen: Sidebar/Rail, Listen/Details nebeneinander, Diagramme mit nutzbarer Breite. Keine verlorenen Routen oder Rollen. Trainer erhält eigenständige Arbeitsnavigation mit Athleten, Plan, Testtag/Team und Mehr. 
Für jede bestehende Route: Eingang, Hauptfrage, Hauptaktion, Nebenaktionen, Datenquelle, Zustand, Berechtigung und Regressionstest dokumentieren. Alle 43 Featureordner aus Mobbin-Handoff plus inzwischen neue Routen vollständig zuordnen. Kein reines Umfärben der alten Karten.

### 3.1 Einstieg und Profil
O1 Willkommen: hochwertiges realistisches Sportmotiv, kurze Erklärung Messen/Verstehen/Trainieren, Anmelden/Konto erstellen; kein Intro bei jedem Start. Auth, Verifikation, Reset, Fehler, Konto- und Rechtspflichten vollständig behalten.
O2 Rolle: Athlet/Solo oder Trainer, nachvollziehbare Erklärung; Rollenwahl setzt keine Serverrechte.
O3 Ziel vor Formularen: z.B. 5 km schneller, erster HYROX, Kraft steigern, Sprungkraft, sportartspezifisches Ziel, Leistung halten, allgemeine Fitness. Mehrere Ziele mit Priorität und Erhaltungszielen, optional Datum/Veranstaltung. Keine Zielvorgabe erfinden. Freitext-Interpretation als optionales späteres KI-Feature (Abschnitt 9); Auswahl immer ohne KI möglich.
O4 Sport/Disziplin: Suche, klare Kategorien, Mehrfach-/Hauptsport, vorhandene Kataloge. Unterscheide verfügbare Testprofile von tatsächlich fachlich freigegebenen automatischen Plänen. 
O5 Erfahrung: verständliche Auswahl mit stabiler ID; keine Berechnung aus übersetztem Label. Trainingshistorie/Vertrautheit separat von aktuellem Leistungswert.
O6 Zeit und Alltag: verfügbare Tage, Minuten je Tag, feste Vereinseinheiten, Wettbewerb, Ruhetage. Änderungen wirken in einem gemeinsamen Profil, nicht in zwei widersprüchlichen Geräte-/Zeitlisten.
O7 Ausstattung: Mehrfachwahl mit Foto/neutralem Geräteicon, Training zuhause/Gym, Geräte und tatsächliche Verfügbarkeit; „keine Geräte“ explizit, unbekannt ≠ vorhanden. Abfrage nur wenn relevant.
O8 Ausgangslage: vorhandene Messungen/Import übernehmen, nötige weitere Angaben und geeignete Tests erklären. Gesundheitsdaten nur zweckgebunden, freiwillige Angaben nicht erfinden, bestehende Schutz- und Minderjährigenregeln. Berechtigungen unmittelbar vor Bedarf, Ablehnen/Manuell.
O9 Zusammenfassung: bestätigtes Ziel, Ausstattung, Zeit und erster nächster Schritt. Zurück, später fortsetzen, korrigieren. Kein unfreigegebener Plan im Onboarding. Profiländerungen zeigen Folgen für aktuellen Plan, ändern ihn nicht heimlich.

### 3.2 Heute
Kopf Datum, kompakte Begrüßung und Profil; darunter Wochenleiste mit realen Zuständen. Große einzelne Karte: „Dein nächster Schritt“ (z.B. heutige Einheit, relevanter Test, Retest, Ruhe, Daten fehlen, Plan wartet auf Annahme). Sportbild nur bei sinnvoller Aufgabe, Dauer nur wenn bekannt, Grund in einem Satz, ein Primärknopf. Danach Zielverlauf mit Ausgang/letztem vergleichbarem/Zielwert, kurze Einordnung, nächster Termin und optionaler Check-in. Keine vier gleichrangigen KPI-Kacheln, keine willkürlichen Prozentscores. 
Zustände Erstnutzer, kein Plan, Plan aktiv, freie Session, Test fällig, verpasst, erledigt, mehrere Ziele, Ruhetag, Sync ausstehend und offline getrennt behandeln. „Nicht synchronisiert“ nicht als „nicht trainiert“. Wenn Daten fehlen, gezielte Messung oder allgemeiner manueller Einstieg, keine erfundene Empfehlung.
Kontextcoach direkt in der Handlung, nicht nur Chat. Aktive Session sichtbar unabhängig von Ansicht. Bestehende Schnellaktionen erreichbar.

### 3.3 Testen und Diagnostik
Testkatalog: Suchfeld und sinnvolle Sport-/Fähigkeits-/Gerätefilter; Gruppen „für dein Ziel relevant“, „erneut messen“, „weitere Tests“. Je Test Name, Zweck, benötigtes Gerät, letzter Stand, Dauer nur belegt. Testauswahl danach, ob Ergebnis nächste Entscheidung verändert. 
Testdetail: realistisches korrektes Bild/Video, kurze Erklärung, Methode/Protokollversion, Vorbereitung, Bedingungen, benötigte Geräte, gültiger Versuch und Quelle. Standardisierte vs. eigene Tests sichtbar. 
Durchführung: Schritt-für-Schritt, Versuchszahl, Start/Stop, Countdown/Stoppuhr/Stufen/AMRAP/Reaktion/Kamera/manuell nach vorhandenem Vertrag. Werte korrigieren, Versuch verwerfen, wiederholen, unklar markieren, keine Sperre mitten am Testtag. 
Resultat: ein dominanter Messwert mit Einheit und Methode, Vergleich zum persönlichen Ausgang/letzten vergleichbaren Wert, Messunsicherheit und Datenqualität, verständliche Bedeutung für Ziel, nächste zulässige Aktion. Kein „verbessert“ aus bloßer Differenz oder falschem Gerät. Populationsnorm nur passende, belegte und freigegebene Referenz; fehlendes Alter nicht mit 30 ersetzen. Unsicherheit im sichtbaren Kurzstatus plus Details. Retest mit gleichen Bedingungen planen. Testbatterie, Kiosk, eigene Tests und Berichte erhalten.
Testkatalog + Benchmarkbibliothek sind unterschiedlich: wissenschaftlicher Test mit Protokoll und Messvertrag vs. reproduzierbares Trainingsformat mit Score. Beide können in einen Zielverlauf eingehen, aber nicht als dieselbe Norm behandelt werden.

### 3.4 Training, Plan und Kalender
Training-Übersicht mit aktiver Woche, Blockziel, heutiger Einheit, nächstem Retest. Klare Wege: Plan | Routinen | Übungen | Benchmarks | Timer | Import | Frei trainieren. Nicht alle gleichzeitig als große Karten. Planberatung/Programme nach Ziel, Sport, Niveau, Zeit, Ausstattung, Regelprüfung und Datenlage. Unmögliche Kandidaten hart ausschließen; nur geeignete sortieren. Keine fehlende fachliche Freigabe kaschieren.
Plan-Detail: Ziel, Phasen, Kalender, Belastungsabsicht, Dauer, Geräte, Regelfreigabe, Retest; wöchentliche und tagesgenaue Plan-Ist-Sicht. Feste Vereinseinheiten und Erholung berücksichtigen. Ausführbare eigene Routinen und geprüfte Vorlagen, nicht jede Sportart fälschlich als automatisch planbar.
Kalender: gemeinsame Orientierung für Training, Tests, Retests, Wettkämpfe und feste externe Einheiten. Wochenliste für Handlung, Monatsübersicht für Termine, Tag öffnen, verschieben, kopieren, auslassen, rückgängig. Tastatur-/Buttonalternative zu Drag-and-drop. Konflikte und Zeitzonen/Sync sichtbar. 
Planänderung: Entwurf vorher/nachher, Grund, Umfang, Auswirkungen, Freigabe, nächste Messung. „Nur heute“ vs. dauerhaft. Kein rückwirkendes Überschreiben bereits geloggter Sessions. Trainer-Planversion und Annahme/Ablehnung erhalten.
Sportpakete fachlich getrennt; zuerst ein vollständig funktionierender Weg (z.B. 5-km-Ziel), danach HYROX als komplexer Mixed-Mode-Gegenfall und bestehende Pilotfamilien. Keine neue ungedeckte Sportregel als freigegeben ausgeben.

### 3.5 Übungen und Routinen
Bibliothek: schnelle lokale Suche inkl. Synonyme, Muskelgruppe, Bewegungsmuster, Gerät, Sport/Absicht und Level soweit Daten vorhanden. Filter, Trefferanzahl, zuletzt genutzt, Favoriten, korrekte Miniatur, Name, Gerät. Auswahl einzeln/mehrfach, persistent bei Filterwechsel, „n Übungen hinzufügen“. 
Übungsdetail: realistisches korrektes Medium, verständliche Anleitung aus vorhandener geprüfter Quelle, Geräte, Varianten, eigene Historie/Bestwerte, fachliche Einschränkungen. Suchtreffer ≠ Freigabe für individuellen Plan. 
Ersatz: gleiches Ziel/Bewegungsmuster, Ausstattung, Grenzen; nur heute oder dauerhaft bewusst wählen. Keine frei erfundene Äquivalenz. Bei Unklarheit keine automatische Übernahme.
Eigene Übung: stabile ID, Name, Parameter, Kategorie, Gerät und eigene Kennzeichnung. Keine Referenznorm ableiten. 
Routine: Name, Blöcke/Übungsreihenfolge, Sätze, Wiederholungen, Last, Tempo/ROM/RPE/RIR nur passende Felder, Dauer/Distanz bei Ausdauer; Pause, Notizen, Satzart, Supersatz. Kopieren, Einfügen, Umordnen, Löschen/Undo, Wiederverwendung und Versionierung. 

## 4. WODR-inspirierter universeller Workout Builder (hohe Priorität)

Vorhandene Builder-, SessionPlayer-, FreeTraining-, SetLogger- und WorkoutStage-Logik inventarisieren. Einen gemeinsamen Blockvertrag erweitern, NICHT getrennte Apps oder Timer pro Trainingsstil. Trenne WorkoutTemplate/Plan-Version, SessionDraft, aktive Session und unveränderlich nachvollziehbare tatsächlich geloggte Ergebnisse. Begriffe sind Designvorschläge, an bestehenden Typen ausrichten.

### 4.1 Block- und Formatvertrag
Ein Workout kann aus mehreren geordneten Blöcken bestehen:
- Warm-up, Mobility, Technik, Cooldown; zeit- oder wiederholungsbasiert.
- Kraft/Hypertrophie: Aufwärm-, Arbeits-, Drop-, optional andere bestehende Satzarten, Sätze pro Übung, Wiederholungen oder Range, Last/eigene Körperlast/Zusatzlast, RIR/RPE, Pause und Tempo soweit sinnvoll.
- Supersatz, Giant Set, Zirkel, stations- oder rundenbasiert: Übungen gruppiert, Reihenfolge, Runden, Pause je Satz/Übung/Runde klar.
- AMRAP: festes Zeitfenster, komplette Runden plus zusätzliche gültige Wiederholungen, manuelle Korrektur; keine automatische Reps aus Countdown.
- EMOM/E2MOM/E3MOM: Intervalllänge, Runden und Aufgaben je Intervall, unvollständig/ausgelassen sichtbar, Übertrag nur wenn definierte Regel.
- For Time: Count-up, optional Time Cap, Aufgaben/Reps/Runden, tatsächliche Zielzeit oder Cap + verbleibende Leistung; nicht Fertigzeit erfinden.
- Tabata/HIIT/Work-Rest: Arbeits-/Pausendauer, Runden, Vorlauf, nächste Phase, ggf. Blockpause.
- Ausdauer: Dauerlauf, Abschnitte, Distanz/Pace/Zielzeit, Rudern/Rad/Schwimmen je geeignetem Parameter; externe Geräte-/manuelle Daten.
- Functional Fitness/HYROX-Simulation: Stationen und Laufabschnitte, Lasten/Distanzen/Runden aus gültigem Benutzer- oder Wettbewerbsschema, Transition/Roxzone, tatsächliche Split-Erfassung.
- Freie benutzerdefinierte Blöcke und reine Stoppuhr/Countdown. Zeitcaps, Einheiten, Rundenlogik, Training ohne Geräte und eingeschränkte Versionen explizit. Partner-/Teamworkout nur mit klarer Ergebniszuordnung, keine fremde Datenfreigabe ohne Berechtigung.

Editor mit „Block hinzufügen“, Formatauswahl, Übungen auswählen, Parameterblatt pro Format, Blockübersicht mit geschätzter Dauer ausdrücklich als Schätzung, Drag/Alternative, kopieren, duplizieren, Löschen/Undo, validieren, Vorschau, als Routine speichern, als einzelne Einheit starten. Leere Last ≠ 0, fehlende Zeit ≠ 0. Keine Zwangsformulare für nicht passende Messarten. Geänderte Vorlage ändert historische Scores nicht. Vor Start klare Zusammenfassung, vorhandene Max-zwei-Tipps-Regel für vorbereitete Einheit mit StartSheet beibehalten.

### 4.2 Durchführung und Timer
Eine gemeinsame Stage und persistierbarer Sessionzustand mit blocktypspezifischen Controls. Timerzustand aus Zeitstempeln/Deadline, nicht CSS oder setInterval-Zählung. Fachphase und Darstellungszustand trennen. Jeder Übergang deterministisch, einmalige Ereignis-ID; doppelte Taps, Reload, Rückkehr und Uhrsprung prüfen. Kein mehrfaches Signal oder doppelte Speicherung. 
Aktive Kopfzeile: Beenden, Gesamtzeit, Sperre; Phase/Runde/Satz, Fortschrittssegmente, Name und richtiges Foto, dominante Zahl. Im Satzfokus Wdh und Last groß, +/− und zugängliche direkte Eingabe, vorheriger Satz, Ziel vs. tatsächliche Werte. „Satz fertig“ bestätigt einmal und startet passende Pause. Tabellenmodus (Hevy/Bevel-Prinzip) für Übersicht, Satztyp, vorherige Werte, kg, Wdh, Haken, neue Sätze und Undo. Beide sind Views derselben Daten. 
Pause als eigener Bildschirm/Sheet: Restzeit groß, Bernsteinring, nächster Satz/Übung, geplante und tatsächliche Pause, −/+ im gültigen Timervertrag, Pause/Weiter/Skip. Ring folgt tatsächlicher Zeit; niemals die nächste Runde aus Animationsende auslösen. 
Intervallmodus zeigt Arbeit/Pause/Runde/Next; Countdown/Count-up passend zum Format. AMRAP Runde/Reps manuell; For Time Cap erreicht als eigener Zustand; EMOM Rundenwechsel korrekt; Mixed Session nächster Block und Pause. Audio/Vibration/Stimme optional getrennt, bestehende achtsprachige Ansagen. Keine Lichtblitze, kein erzwungenes Signal. 
Landscape, Sperre und große Zahlen aus Abstand, Hold-to-end mit Tastatur-/Screenreader-Alternative. Minimieren/Fortsetzen ohne neue Session, Wake Lock best effort, vorhandene 3h-Regel und Ausnahme langer Einheit erhalten und testen. PWA kann keine garantierte Hintergrundausführung/Lockscreen-Controls versprechen; später native Integration separat.
Abschluss: tatsächlich erfasste Dauer, Runden/Reps, Sätze, Gewicht, Strecke, Pausen, Pace, ggf. Puls und RPE; fehlend sichtbar, korrigierbar, Notizen und nur zulässige Feedbackfelder. Rx/scaled/modified/DNF/capped oder kein gültiger Score. Lokal speichern und Sync unterscheiden. „Vorlage aktualisieren“ separat. Nächste Aktion und Verlauf, keine Zwangsfreigabe. 

## 5. Whiteboard- und Trainingsimport

Neues Produktmodul mit dem Ziel, vorhandene Workouts schnell in den gleichen Builder zu übernehmen. Erst Text/strukturierte Eingabe und gegebenenfalls bereits vorhandene Parser wiederverwenden; dann Foto/Screenshot, PDF und OCR/LLM-Pfad. Keine kostenpflichtige API ohne Anbieter-, AVV-, Regions-, Budget- und Einwilligungsfreigabe. Offlinefähige manuelle Alternative immer. 
Nutzerweg: Training → Importieren → Foto/Datei/Text wählen → Vorschau/Ausschnitt → Erkennen → editierbarer Entwurf → Validieren → als Vorlage speichern oder bewusst starten.
Extraktionsvertrag: Blocktyp, Reihenfolge, rohe Quellzeile, Übungsbezeichnung, mögliche Katalog-ID, Satz/Runde/Reps, Last+Einheit, Distanz, Arbeit/Pause, Cap, Hinweise, Erkennungssicherheit/Status, ungeklärte Werte. Unbekannt nicht raten. Mehrdeutiges „5 x 5“, „10/8“, „30/20“, kg/lb, Runden vs. Minuten, Rx/Scaled und unlesbare Handschrift markieren. Nutzer bestätigt Katalogzuordnung und fehlende Parameter. Bei fehlerhafter/mehrdeutiger Interpretation kein Start mit ungeprüfter Dosis. 
Kein direktes Schreiben in aktive Session oder bestätigten Plan. Import ist ein Entwurf, niemals fachliche Freigabe. Dateien als nicht vertrauenswürdig behandeln; Typ/Größe/PDF-Seiten/Dekompression/Timeout/Memory-Limits, Metadaten/Personendaten minimieren, kein Einfügen von Anweisungen aus Bild/Text in Systemprompts. LLM nur schema-validierte Daten, kein Tool-/Datei-/Netz-/DB-Zugriff. Kein ungefragtes Hochladen oder dauerhaftes Speichern von Bildern. Gegebene Datenschutz- und Löschregeln beachten. PDF-Text lokal auswerten, OCR nur für Bilder/scans wenn geeignet und genehmigt. 
Dedupe und Fehlerbehandlung: Wiederholung des Imports erzeugt keinen zweiten Log; Resultat editierbar, Quellenbezug und Nutzerkorrekturen nachvollziehbar. Tests für mehrsprachige Texte, Einheiten, gemischte Formate, unvollständiges Bild, schädliche Anweisungen und ausgefallenen Anbieter. Kein „Scanner fertig“, wenn nur Demodaten oder ein Button vorhanden sind.

## 6. Benchmarks und persönliche Bestleistungen

Zusätzliche Bibliothek standardisierter, rechtmäßig nutzbarer eigener/freigegebener Workout-Protokolle, ergänzend zur wissenschaftlichen Testbibliothek. Keine fremden Marken-/Programmkataloge blind übernehmen. Pro Benchmark: stabile ID, Version, Sport/Disziplin, Blockdefinition, Dauer/Cap, erlaubte Last-/Geräte-/Einheitenvariante, Scoreart, Validitätsbedingungen, Quellen/Lizenz und fachlicher Prüfstatus. Eigene Benchmarks ausdrücklich möglich.
Jeder Versuch speichert Protokollversion, tatsächlich absolvierte Blöcke, Zeiten/Reps/Lasten, Conditions, Geräte, Rx/scaled/modified und Quelle. Ranking nur zwischen vergleichbaren Versionen und Bedingungen; DNF/cap/no-score nicht in normales Zeitranking mischen. Besser/schlechter nur gemäß Richtung/Vertrag; bei methodischer Unsicherheit offen.
Screen: Benchmarkname, letzte Versuche, persönlicher Bestwert, Verlauf, Vergleich zum letzten passenden Versuch, Bedingungen, „erneut durchführen“. Persönliche Rekorde pro Übung/Format, tatsächliche Werte vs. 1RM-Schätzung getrennt. Retest-Bedarf aus Ziel und geprüfter Regel, nicht bloß aus Streak. Keine Belohnung riskanter Maximalversuche. 
Trainingsplan kann Benchmark/Retest ansetzen; abgeschlossenes Training liefert Daten für nächste Bewertung, nie automatisch eine nachgewiesene Leistungssteigerung. 

## 7. Wettkampfprofile, HYROX-Splits und Training Pathways

WODR-Prinzip erweitern: individuelle Baseline, Zeitverlust/Entwicklungsbedarf pro Abschnitt, geeigneter Trainingsblock, anschließend neue Messung. Kein unevidenzierter Prognosealgorithmus als fertig ausgeben.

### 7.1 HYROX
Erfasse Wettkampf, Saison/Format/Division, Zieltermin, verfügbare Tage/Geräte, persönliche Zielzeit und geeignete vorhandene Baselines. Wettkampfvorgaben müssen versioniert und aus offizieller aktueller Quelle fachlich geprüft werden (Lasten, Strecken, Wiederholungen, Regeln variieren). WODR beschreibt acht Laufteile, acht Stationen und Roxzone; Stationen SkiErg, Sled Push, Sled Pull, Burpee Broad Jumps, Row, Farmers Carry, Sandbag Lunges, Wall Balls. Keine pauschalen Gewichte oder Zeiten aus einem App-Screenshot.
Ergebnisse je Teil: gemessen im Wettkampf, standardisiert gemessen im Training, geschätzt/abgeleitet, Ersatzübung, fehlend. Split, Zeitpunkt, Volumen/Last, Gerätebedingungen, Pausen und Unsicherheit. Baseline-Tests in sinnvoller, sicherer Reihenfolge, nicht alle maximalen Belastungen zwangsläufig an einem Tag. Nutzer/Trainer kann valide vorhandene Ergebnisse übernehmen.
Projektion: getrennte Annahmen für Lauf, Station und Übergang; Unsicherheit und Abdeckungsgrad; Gesamtzeit nur wenn geprüfter Modellvertrag und ausreichende Daten. Sonst Teilwerte + „noch keine belastbare Gesamtprognose“. Standalone-Stationszeit nicht still als Wettkampfsplit behandeln. Ersatzübungsdaten separat; keine behauptete Übertragung ohne fachlich geprüfte Äquivalenz. Falls nur Ersatz verfügbar, Training ermöglichen, Messlücke offen.
Visualisierung: Zielzeit vs. belegte Ausgangswerte, Strecken-/Stationsliste, Zeitbudget und Lücken, keine künstliche Prozentleistung. Priorisiere trainierbare, handlungsrelevante Lücken unter Ziel, Zeit, Ausstattung und Gesamtbelastung; größte Differenz nicht automatisch beste Priorität. 
Pathway: kurze Folge geeigneter Einheiten mit klarer Trainingsabsicht (z.B. Block aus mehreren Sessions, Länge aus freigegebener Regel), passende Übungen, geplante Belastung, Abschlusskriterien, Retest. Historische Prognose als Snapshot mit Datum/Version behalten. Keine automatische rechnerische Verbesserung nach erledigter Einheit; neue Prognose nur bei geeigneter neuer Datenbasis. Blockabschluss und Retest sind unterschiedliche Ereignisse. 
Vergleiche tatsächliches Rennen vs. frühere Prognose; Fehler dokumentieren und Modell später kalibrieren. Keine sportwissenschaftliche Validierung aus reinen Softwaretests ableiten. Bis zur Freigabe fachlicher Regeln: Builder und manuelle Splits live nutzbar; automatischer Plan/Prognose klar im Preview oder deaktiviert.

### 7.2 Andere Sportarten
Ein allgemeiner Wettkampf-/Anforderungsprofilvertrag: Sportprofil, Fähigkeit/Station, relevante Messung, Zielrichtung, Kontext, zulässige Regeln, Retest, ggf. Ereignisstruktur. Ausdauer: Strecke/Zeit/Pace unter geprüfter Methode. Kraftsport: Übung, Last, Protokoll, tatsächlicher vs. geschätzter Maximalwert. Fußball/Teamsport: relevante Schnelligkeit, Sprung, Ausdauer, Richtungswechsel etc. Kampfsport: vorhandene sportartspezifische Profile, Runden/Erholung und freigegebene Tests. Keine generische HYROX-Zeitprognose auf andere Sportarten übertragen. Nicht alle 53 Disziplinen automatisch individuell planen, nur tatsächlich abgedeckte Profile freigeben. 
Erst nach Fachfreigabe und Validierung weitere Prognosemodelle. Bei fehlender Regel keine KI-Routine aus fremden Internetquellen zur angeblich geprüften Empfehlung machen.

## 8. Leistungsentwicklung, Bewegungsbalance und Messdaten

Eine gemeinsame deterministische Bewertungsschicht, von Heute, Leistung, Coach, Trainerbericht und Detailansicht gleichermaßen genutzt. Fehler aus Vorprüfung reproduzieren (direkt gezählte Reps falsch als Kraftschätzung markiert, Gerätewechsel Reaktionszeit, inkompatible Planvorschläge, stilles Standardalter, Zahlenwächter mit umgekehrter Richtung). Quellen und Regressionstests im jeweiligen Paket; Befundstatus aktualisieren. 
Pro Ziel: Ausgangswert, Zielwert, Zielrichtung, Protokoll/Gerät, Datum, Messqualität, Messfehler, Referenz, letzte vergleichbare Werte und nächste zulässige Handlung. Zustände: keine Daten, nicht vergleichbar, unklar/Schwankung, wiederholt auffällig, nach Regeln belastbar verbessert/verschlechtert. Keine neue willkürliche Schwelle. 
Mehrere Ziele: gegenläufige Entwicklung darstellen. Beispiel Laufzeit verbessert, Klimmzugtest niedriger: Einzelwert nicht als Kraftverlust oder Kausalität verkaufen; Retest nach passender Regel. Änderungen nur nach belastbarer Entscheidung vorschlagen. 
Movement Balance: über Katalog-Metadaten Bewegungsmuster/Muskelgruppe/Trainingsart/Zeitraum zählen; Sätze, Reps, Dauer, Volumen in passenden Einheiten, nicht kg und km addieren. Fehlende Klassifikation sichtbar; kein „Muskeldefizit“, Verletzungsrisiko oder Überlastungsdiagnose aus Heatmap ableiten. Darstellung: horizontale Balken, Wochenverteilung, Vergleich zum eigenen geplanten Umfang; optional anatomische Informationsgrafik, keine Strichmännchen.
Verlauf: filterbare Timeline Training, Tests, Rennen, Benchmarks und Bewegungsanalysen. Detail mit bearbeitbaren realen Werten, Datenquelle, Vergleich, Notizen und Sync. Persönliche Rekorde/Trends, Wochenvolumen, Trainingstreue separat von Leistung. Sportliche Erfolge nur bei tatsächlichem Beleg; keine Streak-Strafe für Ruhetag.
Berichte: klarer Ziel-/Mess-/Methodenbezug, Datenlücken, Quellen und prüfbare Veränderungen, druckbar/exportierbar. Freigabekarte mit bewusst ausgewählten Daten, optional eigenes Foto/neutraler Verlauf, keine personenbezogenen Daten ungefragt teilen.

## 9. KYDON Intelligence — echte kontextbezogene Assistenz

Der Nutzer soll nicht selbst die richtige Expertenfrage kennen. Er bekommt nach Test, Einheit, Woche, Zielwechsel und Retest eine verständliche, kurze Einordnung und passende Aktionen. Dies ist mehr als ein generisches Chatfenster, aber kein unkontrollierter KI-Trainer.

### 9.1 Fachkern und KI-Vertrag
Der vorhandene Produktdoktrin-Nachtrag verlangt deterministische geprüfte Trainingsregeln und beschränkt LLMs auf Formulierung. Erhalte das verbindliche Live-Verhalten. Baue die folgenden zusätzlichen KI-Funktionen zunächst als isolierte Vorschau/Mock-Adapter bzw. deterministische Grundfunktion; erstelle bei Bedarf expliziten Doktrinänderungsantrag für erweiterte Modellrollen. In der Entwicklung dürfen neue strukturierte Schnittstellen und Tests gebaut werden, ohne produktive Anbieter oder ungeprüfte Trainingsempfehlungen einzuschalten. Eine Design-/Entwicklungsfreigabe ist keine Freigabe einer neuen medizinischen oder Trainingsverordnung.
Fachkern erhält ein kleines versioniertes Faktenpaket: Ziel-ID, Sport, bestätigtes Zeit-/Geräteprofil, relevante Mess-IDs/Protokolle, Vergleichbarkeit, Messfehler und bewertete Entwicklung, durchgeführte Einheiten, verfügbare Katalog- und geprüfte Regel-IDs, Gründe für Ausschluss, zulässige nächste Handlungen. Keine ungefilterten persönlichen Daten, keine Rohvideos, keine vollständigen Gesundheitsakten.
Regelkern entscheidet Eignung, Priorität, Dosis, Trainingstage, Belastungsgrenzen, Ersatz, Retest und zulässige Aktionen aus überprüfter Evidenz. Fehlende Daten/Regel → keine erfundene Empfehlung. Datenqualität, Evidenzstärke, Spezifität und Freigabestatus getrennt halten. 
Sprachmodell (wenn später zugelassen): verständlich formulieren; freies Nutzerziel in bestätigbare strukturierte Felder vorschlagen, gezielte fehlende Angabe erfragen, Unterschiede zugelassener Kandidaten erklären, strukturierte IDs für Vorschläge liefern. Kein Modell erzeugt neue Normen, Dosen, Ursachen, Diagnosen, Prognosen oder Freigaben. Kein autonomes Schreiben, Senden oder Umschalten. Nutzer/Trainer bestätigt Änderung und kann rückgängig machen, fachliche Validierung server-/domainseitig vor Übernahme.
Antwortvertrag: Aussage-ID, Fakt-/Quellen-ID, Wert+Einheit+Richtung, Vergleichsstatus, Unsicherheit, möglicher Action-ID, Begründung. Ausgabe schema-validieren, Zahlen/Einheiten/Vorzeichen/Bedeutung/Quellen/erlaubte Aktionen kontrollieren; freier Text nicht allein durch Ziffernfilter zulassen. Strukturierte Templates und deterministischer Fallback, wenn Ausgabe nicht nachweisbar passt. Tests für ausgeschriebene falsche Zahlen, Negation, Einheitenwechsel, gegensätzliche Richtung, Rat ohne Ziffer, Halluzination von Quellen, alle acht Sprachen. Kein Datenzugriff auf fremde Athleten über ID/Prompt. 
Einwilligung, Kostenlimit und Serverzugang prüfen. Modelladapter austauschbar; statische Auswertung ohne Modell, Cache für identisches Faktenpaket mit korrekter Version und Nutzerbindung, günstigeres Modell erst nach Regressionstest; kein automatischer Wechsel zu kostenpflichtigem Anbieter. Keine sensiblen Logs. Offline/kein Opt-in/Timeout/Budget/ungültige Antwort → feste, ehrliche Vorlage. Nutzer kann KI ausschalten ohne Verlust des Messens/Loggens.

### 9.2 Coach-Ansichten
- Heute: „Das ist jetzt wichtig“ mit belegtem Grund und einer Aktion.
- Nach Test: Bedeutung, ob vergleichbar, nächste Handlung und ggf. Retest. Beispieltexte aus synthetischen Testfällen, nicht medizinische Aussagen.
- Nach Workout: Plan-Ist-Abweichung, tatsächliche Daten, subjektive Rückmeldung, was beim nächsten Mal zu prüfen ist. Nicht Ursache behaupten.
- Wochenreview: Zieltrend, erledigte Einheiten, fehlende Daten, widersprüchliche Entwicklungen und vorgeschlagene Planprüfung. Kurze Zusammenfassung + Belege.
- KI-Workout-Entwurf: „Ich habe 35 Minuten, Kurzhanteln, kein Rudergerät“ → strukturierte bestätigte Angaben → Regelkern sucht passende Optionen → prüfbarer Entwurf. Keine freie KI-Dosierung. Wenn keine geprüfte Option: manuelle Routine/geeignete Messung/keine Empfehlung. 
- Plananpassung: bisher vs. neu, Grund, geprüfte Regel, Einschränkungen, geplante Kontrolle; Annehmen/Ablehnen. Kein planmäßiges automatisches Umschreiben. 
- Ask KYDON: vorhandene feste Fragen erhalten, kontextbezogene Vorschläge, frei formulierte Fragen nur nach zulässigem Datenvertrag und Freigabe; Antworten in sichtbare Daten/Quelle verlinken.
- Trainer Copilot: Entwürfe und priorisierte Aufgaben, keine automatische Nachricht oder Änderung des Athletenplans; Einwilligungen und Rechte beachten.
- Kein ärztlicher Rat, keine Diagnose, keine Verletzungsprognose oder Return-to-Sport-Freigabe; keine Trainingsfreigabe trotz auffälliger Beschwerden. Bei entsprechenden Eingaben bestehende fachliche Schutzgrenzen und geeignete menschliche Abklärung, nicht Modelldiagnose.
Fachreview, Freigabeprotokoll, Sicherheit und Evaluation sind Arbeitspakete, nicht nachträglich zu behauptende Qualitätsmerkmale.

## 10. Bewegungsanalyse, Video, Sensoren und Gesundheit

Vorhandene MediaPipe-/Kamera-/Lauf-/Hantel-/Rep-Module prüfen und verbessern, nicht durch eine zweite Pose-Engine ersetzen. 
Start: Analyse wählen (Lauf, Kraft/Rep, Hantelweg, bestehende Typen), realistische Aufnahmehilfe (korrekte Perspektive, Körper sichtbar, Licht, Gerät, Bildrate), Einwilligung/Berechtigung kurz vor Bedarf, manuelle Alternative. Kamera/Datei lokal bevorzugen; kein automatischer Upload. Live-Overlay nur tatsächliche erkannte Landmarks, erkennbare fehlende Gelenke, Konfidenz/Qualitätsstatus und Korrekturmöglichkeit. Keine dekorativen Skeletons ohne Person, keine grüne „Technik korrekt“-Bestätigung bei bloßer Erkennung.
Auswertung: Video und zeitlich synchronisierte Messkurve, Gelenkauswahl, Rep-/Gangereignisse, Tempo, ROM, Segmentneigungen und Messunsicherheit soweit valide vorhanden. Analysierte Bildrate und Originalzeitstempel trennen; Zeitlupen-/Codec-/Frame-Ausfälle behandeln; prüfen ob bisherige Browser-Decodierung Originalbilder vollständig erfasst. Absolute Maße und 3D-Aussagen nur kalibriert/validiert; keine wissenschaftliche Gleichwertigkeit behaupten. Referenzvideos annotieren, Vergleichsfehler dokumentieren. Unvalidierte Werte sichtbar und nicht als alleiniger Grund für Planänderung verwenden. 
Wearables/Import: vorhandenen Brustgurt, FIT/GPX/TCX/CSV, HRV und manuelle Daten nutzen. Zeitfenster/Quelle, Dubletten, verzögertes Eintreffen, Datenabdeckung und Gerätevergleich. Pulszone nur aus zulässiger Basis, keine erfundenen Sensor-/Kalorienwerte. Apple HealthKit, Health Connect und direkte Wearable-Konnektoren erst mit plattformspezifischer Freigabe; PWA verspricht keinen iOS Web Bluetooth-, Apple-Health- oder Sperrbildschirmzugriff. Schnittstelle und Fallback vorbereiten; native Umsetzung nicht Gegenstand dieses Auftrags.
Gesundheit, HRV, Check-in und Belastung: subjektiv vs. gemessen, persönliche Basis, Datenlücken, Quelle, sensible Freigabe. Keine pauschale klinische Schlussfolgerung. Ernährung/Fuel: geplante tatsächliche Dauer und Intensität als Kontext; Mahlzeitenzeitachse, Such-/Eintragslogik, Portion, Einheit, Herkunft und Freigabe der Regel. Keine neue Diätplattform oder aggressive Ziele. 

## 11. Trainer, Verwaltung und weitere Funktionen

Trainer: Arbeitsübersicht mit anstehenden Aufgaben, fehlenden/nicht synchronisierten Daten, Testbedarf, ausstehenden Planannahmen; Athletenliste mit Filter, Athletendetail Ziel/Messungen/Plan/Freigaben, Teamstruktur, Einladung/Widerruf, Planversion und Status, Testtage/Stationen, Kiosk offline, eindeutige Athleten-/Versuchsauswahl, große Eingaben und Korrektur. Keine Vermischung von Mandanten, keine kleine identifizierbare Kohorte aus Aggregation. Rollen, RLS und Minderjährigenregeln erhalten. 
Verwaltung: Profil, Einheiten, Ziele, Sprache, Theme, Ton/Stimme, Reduced Motion, Berechtigungen, Sync, Konto/Export/Löschung, bestehende Stufen und Rechte, rechtliche Informationen, Push, Kalenderabo, Hilfe, Suche, Shared/entzogene Links und Admin vollständig. Keine Preis- oder Bezahlmodelländerung. Keine gefälschte Freischaltung. 
Ergebnis-Sharing: opt-in Share-Card aus echten Daten, Dateivorschau, Auswahl des Umfangs, keine Gesundheitsdaten/Identität/Standort ungefragt. Eigene Routinen exportieren/importieren mit Quelle und ohne fremde Freigabekennzeichnung. Social Feed/Community als nachgelagerte Option: nur nach eigener Produkt-/Moderations-/Datenschutzentscheidung, keine Zwangscommunity oder ungefragte Veröffentlichung. Nicht Kernrelease blockieren. 
Landingpage separat inventarisieren; vorhandene Produktversprechen und Gestaltung auf tatsächlichen Stand abstimmen; keine öffentliche Veröffentlichung und keine unbelegte Marketingwirkung.

## 12. Motion, Interaktionen und Zustandslogik

Die 40 ausführlichen Ereignisse aus docs/kydon-mobbin-design-handoff.md §6 bleiben Referenz. Neue Zeitrollen in tokens.json: Press 120ms, Feedback 160ms, Controls 200ms, Route 220ms, Sheet 260ms, Chart 320ms; easing cubic-bezier(.2,.8,.2,1). Eintritt ruhig, Austritt kürzer, unterbrechbar. 
- Navigation/Onboarding: 6–10 px + kurzer Fade, Richtung beim Zurückgehen, Eingaben und Scrollposition behalten. Tabmarkierung ruhig verschieben, kein verschwommenes Wischen des ganzen Screens.
- Auswahl: Haken und kleine Flächenänderung, Anzahl sofort; Suche/Filter ohne springende Liste; Reihenfolge/Drag mit Tastaturalternative.
- Sheets/Modal: sanft von unten/Fade, Fokus, Escape/Zurück, gespeicherte/ungespeicherte Eingabe klar, kein versehentliches Schließen. 
- Zahlen, Timer, kg/Wdh: sofortiger echter Zustand; kein dekoratives Hochzählen, keine springende Ziffernbreite. Satz bestätigt → Haken/Segment → Pause-View, echte Timerdeadline unabhängig von Animation. Pause/Skip/+/-/Runde/Weiter unmittelbar. Ring folgt Zeit. Reps aus gemessenem Ereignis oder bestätigter Eingabe, nicht Animationsphase. Kein Doppelzählen, kein Audio-Ereignis zweimal. 
- Workout minimieren/Fortsetzen: räumliche Kontinuität, dieselbe aktive Session und Zeitbasis. Hold-Fortschritt an echte Haltezeit binden, zugänglicher Alternativweg.
- Charts: kurzer Wechsel, Daten/Unsicherheitsband nicht verfälschen; Fokuspunkt/Datum/Einheit, textliche Alternative. Ergebnisbeleg sofort sichtbar, kein künstliches Feuerwerk.
- Kamera: Tracking-Status, Landmarkpunkte und Seek aus realer Verarbeitung, keine künstliche Qualitätsbestätigung. 
- Speichern/Sync/Offline: korrektes Feedback erst nach bestätigter Operation, Fehler inline dauerhaft, Undo erreichbar; kein Fake-Ladefortschritt.
- System- und App-Reduced-Motion: direkte Zustandswechsel oder minimaler Fade, keine räumliche Animation, statischer oder diskreter Ring mit echter Zeit. Screenreader, Tastatur, Fokus, große Touchflächen. 
- Keine Daueranimationen auf allen Screens, Parallax, bouncy Cards, animierter schwerer Blur oder Performanceverlust. CSS transform/opacity bevorzugen, vorhandene Bibliotheken nutzen, View Transitions nur mit Fallback. 
- Tests für Zustandswechsel, Mehrfachaktion, Abbruch, reduzierte Motion, Zeitbasis, Hintergrund, Energie/Memory und echte mobile Performance. Keine ungemessene 60-FPS-Aussage.

## 13. Umsetzungspakete und Reihenfolge

Ziel ist tatsächliche Implementierung, nicht nur weitere Konzepte. Paketgrößen nach Befund teilen; nicht pro Datei neu planen. Staging-/Dev-Freigabe gilt, Fach-, Daten-, Rechts-, Kosten- und Produktionsgrenzen bleiben. Erfinde keine durchgeführten Tests. Nach jedem Paket: Diff, reproduzierbarer Test, Screenshot soweit UI, offene Punkte und nächste Aufgabe in maßgeblicher Liste. Baseline und Integrationsrisiken zuerst; unabhängige UI-/Domain-/Import-Arbeiten gezielt parallel, zentrale Theme-/Store-/Schema-/i18n-Schreibbereiche koordinieren.

| Paket | Inhalt | Prüfergebnis |
|---|---|---|
| A0 Bestand | HEAD, offene Arbeit, Routen/Rollen/Featurematrix, reale Screens hell/dunkel, Build/Tests, bestehende Komponenten, Datenverträge und historische Doku | Tatsächlicher Stand und Regressionsbaseline; 43+ Bereiche vollständig zugeordnet |
| A1 Produktbasis | Gemeinsames bestätigtes Ziel-/Geräte-/Zeitprofil und einheitlicher nächster Schritt; bekannte Bewertungs-/Planfehler reproduzieren; Sync-/Datenintegritätsrisiken vor Schreibfunktionen prüfen | Zielwechsel, unmögliches Equipment/Zeitschema, Gerätevergleich, Reps-Qualität und Mehrgeräte-Sync nachvollziehbar getestet |
| A2 Designfundament | Theme, Navigation, Shell, UI-Primitiven, reale Bilder/Manifest, beide Themes, Motion und Barrierefreiheit | Kein alter Farbrest im UI, realer Kontrast, alle Hauptaktionen und Routen erreichbar |
| A3 Einstieg + Tests | Onboarding, Heute, Testkatalog, Durchführung, Resultat, persönliche Ziele, Retest | Nicht-Experte gelangt von Ziel zu erklärtem Ergebnis und nächster Aktion |
| A4 Training | Plan, Kalender, Bibliothek, Routinebuilder und gemeinsame Session-/Blockverträge, Player, Log, Timer | Kraft, Intervall, AMRAP, EMOM, For Time, Mixed, freies Training, Resume und Abschluss real im Bestand |
| A5 Import + Benchmark | Textimport, strukturiertes Foto/PDF-Importverfahren soweit freigegeben, Katalogzuordnung, Protokollversion, Score und PR-Historie | Keine falschen Einheiten, unklarer Import verlangt Korrektur, vergleichbare Retests, kein Doppellog |
| A6 Wettkampf + Pathways | HYROX-Split- und allgemeine Anforderungsprofile, manuelle Baselines, geprüfte/Preview-Projektion und Retest-Block | Datenlücken/Ersatz sichtbar, keine Scheinprognose, geeigneter Pfad oder ehrliches Fehlen |
| A7 Leistung + Intelligence | Einheitliche Auswertung, gegenläufige Ziele, Movement Balance, Coach-Karten, deterministische Vorschläge, KI-Vertrag/Preview/Eval | Gleiche Aussagen in allen Ansichten, geprüfte Aktionen, kein Modellzwang, Anbieter-Ausfall und Budgetfälle |
| A8 Motion + Sensoren | Bestehende Kamera-/Video-/HRV-/Importpfade und neue Oberfläche, Messgrenzen, Fuel/Ernährung | Echte Device-/Frame-/Zeit-/Datenschutzprüfung, kein ungeprüftes Technik- oder Gesundheitsurteil |
| A9 Rest/Trainer | Alle weiteren Athleten-, Trainer-, Kiosk-, Konto-, Billing-, Report-, Shared-, Admin-, Hilfe- und Rechtsansichten | Vollständigkeitsmatrix geschlossen, keine verlorene Berechtigung/Funktion |
| A10 Abnahme | Integration, Browser/Device, acht Sprachen, UI-/Domain-/Security-/Sync-/Migrationstests, Nutzerwege, Dokumentation | Reproduzierbare Ergebnisse, unabhängige Review, Vorher/Nachher, Restblocker; keine Produktivfreigabe |

Wo Fachfreigabe fehlt, Funktion technisch als Preview vorbereiten bzw. zulässige manuelle Alternative implementieren; keine gesamte Entwicklung aus diesem Grund anhalten. Markiere getrennt: implementiert und geprüft, Preview/ungeprüft, externe Freigabe, nicht vorhanden. Externe kostenpflichtige Dienste/Native/Store/Community nachgelagert. Nicht den gesamten alten Wiederanlauf ungeprüft parallel starten.

## 14. Definition of Done / Abnahme

Für jeden tatsächlichen Screen/Feature: vorhandene Aktion, Route, Datenfluss, Rolle, Offline-/Leer-/Fehlerzustand, i18n, Darstellung hell/dunkel und Test nachweisen. Alle 18 Fälle im alten Handoff gelten. Zusätzlich folgende End-to-End-Fälle:
1. Neuer Nutzer ohne Fachwissen: Ziel/Sport/Zeit/Geräte auswählen, passende Messung, Ergebnis, Grund und nächste zulässige Handlung verstehen. Zurück und Resume. Kein erfundenes Alter, kein unpassendes Angebot.
2. Bestehender Nutzer: Daten/Präferenzen/Plan/History nach Upgrade intakt. Zwei-Geräte-Sync, Löschung und Wiederaufnahme, Schema-/Cursor-/Seitengrenzen. Keine Datenverluste oder Wiederauferstehung gelöschter Einträge.
3. Training starten in höchstens zwei Tipps bei vorbereiteter Einheit mit notwendigem StartSheet. Gewicht/Wdh/previous, Satztyp/Undo, richtige Pause, keine Doppelzählung, Mixed Block, For Time/Cap/EMOM/AMRAP/Tabata, Schluss und Log. Minimize/Reload/Hintergrund/Zeitbasis/Sperre/Querformat/Signal. Freie Routine ohne Zwangsplan.
4. Import Text und genehmigte Foto/PDF-Variante: gemischte Blöcke, fehlende Last, lb/kg, unklare Übung, falsche Formatangabe, große Datei, adversarialer Text, Katalogmapping, Korrektur, Duplikat, Abbruch. Keine stillen Halluzinationen.
5. Benchmark zwei gültige vergleichbare Versuche und geänderter Standard: PR korrekt, abweichende Bedingung nicht vermischt, Cap/DNF/unvollständig richtig.
6. HYROX ohne Schlitten und mit wenig Zeit: keine unmögliche Empfehlung; gemessen/geschätzt/Ersatz/fehlend eindeutig; keine unevidenzierte Zielzeit; Pathway und Retest gemäß Fachstatus, keine automatische Verbesserung aus erledigtem Block.
7. Zwei gegenläufige Ziele oder Gerätewechsel: einheitliche Auswertung in Heute/Leistung/Coach/Trainerbericht, Unsicherheit erhalten. KI mit falschem Vorzeichen, Einheit, Wörterzahl, neuen Rat/Quelle → verworfen/Fallback. Ohne Modell, Netz und Einwilligung weiterhin funktionsfähig.
8. Video/Sensor: Verweigerung, fehlende Person, verdeckte Gelenke, Frameverlust, Codec, keine Daten; lokale Aufnahme/Import/Abbruch, keine falsche Validierung. Gesundheit/Ernährung keine ungeprüfte Handlungsempfehlung.
9. Trainer weist zu, Athlet nimmt an/lehnt ab, widerruft Datenfreigabe, Kiosk offline, Team/Rollen sauber; Preise, Export, Kontolöschung, Rechtstexte und Berechtigungen unverändert korrekt.
10. Bildschirmbreiten 360/390/430/768/1024/1280/1440, beide Themes, Querformat, 200% Zoom, Tastatur/Screenreader, lange Texte und alle acht Sprachen; aktive CTA nicht verdeckt. Kein Reinweiß/Schwarz/Lila/Pink/Grün-/Blau-Branding, keine Strichmännchen als Übungsbilder. Echte Medienherkunft prüfen. Kontrast auf tatsächlichen gerenderten Gradienten, Overlays, Texten, Focus und Controls.
11. Browserautomation: bestehende Playwright-Projekte, Chromium plus WebKit, synthetische Seeds, stabile Screenshots und visuelle Regression; reales Pixel/iPhone separat wenn verfügbar. Domain-/Property-/DB-/RLS-Tests für kritische Datenflüsse; keine Browserchecks als wissenschaftliche Validierung verkaufen. Vorhandene Typprüfung/Locale/Security/Build und Regressionstests; fehlende Testzugänge als Blocker ausweisen.
12. Nutzertest: 5 Personen ohne Trainingslehre, Ziel→Test→Auswertung→nächste Handlung und Einheit loggen; Ziel mindestens 4/5 erklären Ergebnis und Handlung ohne Hilfe. Tatsächlichen Test dokumentieren; falls nicht ausführbar offene externe Abnahme statt behauptetem Erfolg.
13. Bewegungs-/Timerperformance: kein Verlust der App-Bedienbarkeit bei Verarbeitung; Timing unabhängig von Animation, keine doppelten Ereignisse, Reduced Motion und Cleanup. Keine unbewiesenen Benchmarks.
14. Dokumentiere vor/nach alle vorhandenen Features und die neuen, einschließlich Status von Fachfreigaben, Modellbetrieb, Bildmedien und Testgeräten. Jede nicht durchführbare Teilprüfung offen ausweisen.

Kein Ergebnis allein aufgrund einer Mockansicht, einer Datei, eines API-Endpunkts oder eines grünen Tests für fertig erklären. Endprodukt ist eine echte lauffähige Entwicklungsfassung, mit gepflegter Aufgabenliste, Quell-/Fachstatus, Testbelegen und visuellen Vorher-/Nachher-Aufnahmen. Kein öffentlicher Betrieb durch diesen Auftrag.

## 15. Startprompt

> Beginne die vollständige Produkt- und Designneuausrichtung von KYDON. Lies auf dem Vorbereitungsbranch prepare/kydon-restart-2026-11-29 docs/kydon-atmosphere-masterauftrag.md, design/atmosphere/tokens.json und tokens.css, den Mobbin-Handoff und die aktuellen Projektregeln. ATMOSPHERE ersetzt alle bisherigen Farb- und Layoutentwürfe; die detaillierten Abläufe/Motion-/Abnahmefälle bleiben erhalten und werden um die WODR-inspirierten Funktionen erweitert. Ermittle den aktuellen Produktstand und arbeite auf einem separaten Entwicklungsbranch. Setze A0–A10 tatsächlich in der bestehenden App um (Design, Layout, Benutzerführung, Diagnostik, universeller Workout Builder/Player, Import, Benchmarks, Wettkampfprofile, Pathways, Leistung und kontextbezogene Intelligence), nicht nur als Mockup. Erhalte Daten, vorhandene Funktionen, Offline, acht Sprachen, Rechte und wissenschaftliche Grenzen. Baue nicht freigegebene fachliche Regeln, produktive KI und kostenpflichtige Dienste nur gemäß den im Auftrag beschriebenen Schutzgrenzen bzw. als deaktivierte Vorschau; dokumentiere notwendige Entscheidungen und bearbeite unabhängige Pakete weiter. Verwende echte/lizenzierte bzw. freigegebene generierte Sportfotografien, keine Strichmännchen. Arbeite strukturiert, tokenbewusst, mit begrenzter Parallelität, prüfbaren Zwischenergebnissen und abschließender vollständiger Abnahme. Keine eigenen zusätzlichen Orchestrierungs-Repos als Voraussetzung. Kein Merge, Produktionsdeployment, Serverwechsel oder Store-Release. Mobbin-Zugang ist nicht erforderlich.

## 16. Grenzen des vorliegenden Handoffs

Dieses Dokument ist ein detaillierter Entwicklungsauftrag und keine neue App-Version. Die konkrete Farbpalette, Typo-/Motion-Richtwerte, Name ATMOSPHERE, Navigationsstruktur, Featurepriorisierung und fachliche Schutzkonzepte wurden als gestalterische/technische Ausarbeitung gewählt. Keine neue reale Nutzer-/Geräte-/Sportvalidierung, keine produktiven KI-Aufrufe, keine neuen wissenschaftlich geprüften Trainingsregeln und keine neuen Bildassets sind durch den Dokumentationscommit entstanden. WODR wurde anhand offizieller Beschreibungen recherchiert, nicht praktisch vollständig getestet. Code-, Geräte- und Bildprüfung erfolgen während Umsetzung. Alte Designreferenzen bleiben historisch; diese Spezifikation bestimmt die neue Richtung. 
