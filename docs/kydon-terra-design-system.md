# KYDON / TERRA — freigegebene visuelle Richtung und vollständiger Redesign-Auftrag

Stand: 06.12.2026 · Vorbereitung für Codex · kein produktiver Umbau durch diesen Dokumentationscommit.

## 0. Status und Rangfolge

Der Inhaber hat die neue Bildrichtung aus Graphit, warmem Stein, Petrol, gedämpftem Mint und Kupfer bejaht und möchte, dass Codex die gesamte App darauf umstellt. TERRA ist lediglich der interne Entwurfsname, keine Umbenennung. Der spätere ausdrückliche Startauftrag an Codex ist die Freigabe zur **Designimplementierung in einem Entwicklungsbranch**. Es ist nicht erforderlich, dieselbe Farbentscheidung erneut zur Freigabe vorzulegen. Kein Produktionsdeployment, kein Merge nach main, kein Serverumbau, keine Store-Veröffentlichung, keine Preisanpassung, keine neue KI-/Trainingsverordnung oder fachliche Validierungsfreigabe. Die bestehenden Projektregeln und Schutzgrenzen bleiben in Kraft.

Dokumentenrang für diese Aufgabe:
1. Aktuelle CLAUDE.md/AGENTS.md, Architektur- und Produktdoktrin einschließlich Nachträge sind verbindlich für Fachlogik, Rechte, Daten, Sicherheit und Arbeitsweise.
2. **Diese TERRA-Spezifikation und design/terra/tokens.css bzw. tokens.json** ersetzen die Farb-, Layout-, Typografie- und Oberflächenrichtung des älteren Mobbin-Handoffs, der früheren Hallmark-Skandi-Vorschau, FORM, Mondstein/Mondlicht und Jade. Die alten Namen sind keine zweite aktive Palette. Bestehende Benutzereinstellungen (Hell/Dunkel/System) müssen funktional erhalten bleiben.
3. **docs/kydon-mobbin-design-handoff.md** bleibt vollständiger Katalog der 43 Funktionsordner, der Mobbin-Referenzgruppen, der Screenfamilien O/H/T/P/E/W/L/V/C/K/M, der 40 Motion-Regeln und 18 Abnahmefälle. Layouts daraus nach TERRA umsetzen; Widersprüche bei visuellen Tokens zugunsten dieser Datei auflösen.
4. docs/wiederanlauf.md gilt für Bestandsaufnahme und technische Risiken. Ein vollständiger fachlicher Neustart, IONOS und Native Apps sind nicht Gegenstand dieses Redesign-Auftrags. Die Arbeitsliste bleibt docs/offen.md; kein zweites Projektmanagement, keine externen selbst gebauten Orchestrierungs-Repositories als Voraussetzung.

Der Vorbereitungsbranch ist nicht automatisch der aktuelle Produktbranch. Vor dem ersten Änderungsschritt tatsächlichen HEAD, offene Arbeit, Branches, Design-PRs, Routen, UI- und Domainverträge, vorhandene Test- und Designzustände feststellen. Keine fremden Änderungen überschreiben, keinen alten Stand ungeprüft zurückspielen. Lies auch docs/design-ruhig.md, docs/vollbild-workout.md, docs/training-starten.md, docs/training-engine.md, docs/trainingsbibliothek.md, docs/ask-kydon.md. Historische Entwürfe können überholt sein. Inventarisiere den tatsächlich vorhandenen Umfang und erweitere die Abdeckungsmatrix um neue Bereiche. Keine Rückfrage nur wegen einer bereits entschiedenen Gestaltungsfrage; echte fachliche, rechtliche, datenschutzbezogene oder finanzielle Konflikte sind Blocker nur für den betroffenen Schnitt.

## 1. Gestaltungsprinzip: warmes, sportliches Leistungsinstrument

Die freigegebene Richtung war ein Entwurfsbild mit dunklen Screens, sandfarbenen Informationskarten, Petrolflächen, mintfarbenem primärem Knopf, kupferfarbenem Pausenring, warmen Sportfotografien und ruhig gesetzten Messwerten. Das ist der visuelle Ausgangspunkt, nicht eine Vorlage, deren Demo-Zahlen oder Logo blind übernommen werden. Keine erfundenen Readiness-Scores oder Trainingsempfehlungen, keine neue Marke ohne Auftrag. Echte KYDON-Marke und vorhandene lizenzierten Assets erhalten.

Ziel: hochwertige moderne Sport-App und Leistungsdiagnostik, nicht sterile Klinik, generisches SaaS-Dashboard, übertriebenes Fitness-Neon oder luxuriöse Marketing-Webseite. Schlicht im Gebrauch, eigenständig im Ausdruck. Warme mineralische Flächen, dezentes Relief, flache Kanten, präzise Ziffern, klare Hierarchie. **Keine weißen Karten, kein Reinweiß als Hintergrund oder Text, kein königsblau/kobaltblau als Markenfarbe, kein übermäßiger Glanz, keine Glasflächen als Standard.** Farben gezielt einsetzen; das Design entsteht nicht nur durch Recoloring. Nicht jeder Screen bekommt eine Hero-Grafik, nicht jede Zeile eine Karte.

Das Layout beginnt mit der Nutzerfrage: Was ist gerade wichtig, was bedeutet es, was mache ich als Nächstes? Primäre Handlung pro Zustand eindeutig. Tiefergehende Daten mit einem Tipp erreichbar, nicht vor dem Einstieg als Textwand. Fachlich notwendige Warnungen, Messunsicherheit, Quellenstatus, Fehler, fehlende Daten und Freigabegrenzen bleiben direkt sichtbar; ausführliche Herleitung über Detailansichten.

**Alltag und Leistung**: ruhige Flächen, klare große Überschrift, gezielte Fotografie, Wochenstreifen, einzelne mineralische Ergebnis-/Zielkarte, wenige Aktionen.
**Aktives Training**: immer Basalt-Theme (.scope-dark) entsprechend bestehender Vollbildentscheidung, auch bei hellem Alltagsthema. Groß lesbare Zahlen, eindeutige Phasen und sichtbare nächste Aktion, korrekte Timer.
**Diagnostik und Trainer**: mineralische Arbeitsflächen für Diagramme, Tabellen, Messprotokolle und Belege; hohe Datendichte dort, wo sie nützlich ist. Nicht das Smartphone-Layout einfach auf 1440 px strecken.

## 2. Farbarchitektur

Zwei vollständige Themen: **Kalkstein** (hell, warm, kein Weiß) und **Basalt** (dunkel, warmes Graphit mit grünlichem Unterton). Hell/Dunkel/System des Bestands weiterverwenden. Der Entwurf startet in Basalt; in der echten App niemals die vorhandene Benutzereinstellung ohne Not überschreiben. Bei Basalt gezielt einen klar abgegrenzten Kalkstein-Messblock einsetzen (Ziel, Diagramm, Satzparameter, Testergebnis-Details). Eine solche Fläche erhält den gesamten lokalen hellen Tokenscope, nicht bloß eine helle Hintergrundfarbe mit ererbtem hellem Text.

|Rolle|Kalkstein|Basalt|
|---|---|---|
|--terra-bg|#DED5C8|#1C2421|
|--terra-paper|#E9DFD0|#29352F|
|--terra-raised|#F0E7DA|#34433B|
|--terra-sunken|#D1C4B2|#141C19|
|--terra-ink|#202824|#F0E7DA|
|--terra-secondary|#494B41|#D0C7B7|
|--terra-muted|#535348|#B8B8A7|
|--terra-primary|#175B49|#82C8AA|
|--terra-on|#F0E7DA|#182821|
|--terra-accent-text|#175B49|#9DDBBE|
|--terra-soft|#C9D8C8|#254C3E|
|--terra-line|#BFB09D|#43574C|
|--terra-control|#71685A|#95A496|
|--terra-data|#205F4C|#9AC7AC|
|--terra-series-2|#78472F|#E9AC90|
|--terra-series-3|#655680|#BDAAD9|
|--terra-good|#245A3B|#96D3A5|
|--terra-warn|#793F19|#F1B878|
|--terra-bad|#922D27|#F2A39A|
|--terra-energy|#DC8A65|#E68F6D|
|--terra-energy-ink|#202824|#202824|
|--terra-nav|#E9DFD0|#202B25|

**Semantik und Mapping.** Die Datei design/terra/tokens.css ist eine isolierte, direkt lesbare Referenz. In Produktion vorhandene CSS-Rollen in src/styles/theme.css systematisch auf diese Werte abbilden, nicht eine zweite dauerhaft konkurrierende Farbquelle schaffen. Beispiele: --plane → bg, --surface → paper, --surface-raised → raised, --surface-sunken → sunken, --ink → ink, --ink-secondary → secondary, --ink-muted → muted, --line → line, --line-strong bzw. benötigte Kontrollgrenze → control, --accent → primary, --accent-ink → on, --accent-text → accent-text, --accent-quiet → soft, --series-1 → data, --series-2/3 → series-2/3, --good/--warning/--critical → good/warn/bad, --focus → accent-text oder nachgemessene kontrastreiche Outline, --display → sunken, --display-raised → paper. Vollständiges Mapping am aktuellen CSS inventarisieren, einschließlich manueller/systemabhängiger Dark-Scopes, .scope-dark, Diagramme, SVG, Canvas, Tailwind-Utilities und Inline-Stile. Bestehende Status- und Delta-Semantik nicht ändern. Dynamische Farben und Alpha-Kompositionen gegen den tatsächlich gerenderten Hintergrund prüfen. Keine alten blauen, weißen oder jade-neonfarbenen Werte in UI-Styles lassen, außer fachlich notwendige unveränderliche Medien/Logos oder begründete Fremdinhalte. Kein pauschales globales Suchen/Ersetzen in Assets oder Nutzerdaten.

- Brand und primäre Aktion: Petrol im hellen Thema, helles Eukalyptus-Mint auf dunklem Grund. Für ausgewählte dunkle Hero-/Kontextflächen als optionale Sonderfläche: #183F33 → #245343 → #29352F; Text #F0E7DA, sekundär #D0C7B7, CTA #82C8AA auf #182821. Kein Verlauf in jedem Panel.
- Kupfer ist Energie/aktive Trainingsphase/Pause, nicht Fehlermeldung. Bei gefüllter Kupferfläche dunkles energy-ink verwenden. Kein orangefarbener Text auf hellem Beige, falls das Kontrastziel nicht erfüllt ist.
- Daten: Petrol/Salbei, gedämpftes Kupferbraun und Pflaume als unterschiedliche Serien; zusätzliche Linienmuster, Marker und Legende. Referenzband ruhig/schraffiert; Status nicht ausschließlich an Farbe erkennbar. --data/series-Rollen primär Grafik, Text im Diagramm ink/secondary. Fortschritt und Status sind getrennte Konzepte. Kein universelles Grün = gut ohne fachlich geprüfte Aussage.
- --line ist dekorative Trennung; notwendige Grenzen von Eingabefeldern/Controls brauchen --control oder sichtbaren Alternativkontrast. Disabled mit tatsächlicher Semantik, nicht einfach alles unlesbar. Zahlen und Einheiten nicht in die kontrastschwächste Rolle setzen.
- Referenzwerte der Farbpaare: primary/on hell 6,52:1, dunkel 7,91:1; ink auf normaler Oberfläche hell 11,46:1, dunkel 10,43:1. Die ausgewählten 102 Text-, Grafik- und Kontrollfarbpaare wurden rechnerisch gegen 4,5:1 bzw. 3:1 geprüft; dies ersetzt nicht die Prüfung realer Komponenten, transparenter Flächen, Fokus, Chart-Labels oder WCAG-Abnahme.
- Fotografien/Medien: warm entsättigte, echte sportartspezifische Aufnahmen mit klarer Bewegung. Vorhandene Übungsbilder korrekt zuordnen; bei fehlendem Bild neutrales Motiv oder klare Originalillustration, niemals fremde Übung. Für Overlaytext dunkle, begrenzte Kontrastfläche. Keine Assets anderer Apps kopieren. Keine externe CDN-Schrift oder Bildabhängigkeit für Offlinebetrieb.

## 3. Typografie, Raum, Bausteine

Bestehende lokal eingebundene Schriftfamilien IBM Plex Sans, IBM Plex Mono und Saira Condensed nutzen (aktuelle Verfügbarkeit prüfen). IBM Plex Sans für Alltag, Überschriften und Formulare; Mono/tabellarische Ziffern für Zeit, Gewicht, Vergleichswerte und Tabellen; Saira Condensed gezielt für Sportbühne/markante einzelne Titel. Keine permanenten Versalien, kein Fontwechsel pro Karte. Die isolierte HTML-Vorschau kann mangels eingebundener Projektfonts Systemschriften zeigen; Produkt-Rendering mit lokalen Fonts ist die maßgebliche Abnahme.

Richtwerte (CSS-Pixel, responsive über clamp):
- Screen-Titel 28–36 mobil, 32–46 Desktop, Gewicht 650–750, enge aber lesbare Laufweite; Abschnitt 18–22, Kartenname 15–18, Text 15–16, sekundäre Labels 12–14. Messwert 32–52, fokussierter Timer/Reps 72–112, Einheiten kleiner, aber lesbar. Keine negative Laufweite, die die Ziffern kollidieren lässt.
- Abstandsskala 4/8/12/16/24/32/48/64; mobil 16–20 Außenrand, 16 Karteninnenraum, Desktop 24–32 Außenrand. Sektionen durch Abstand statt dauernden Rahmen. Kartenradius 20, Controls 12, Sheets 24, Chips/Status sparsam, Navigation kompakt. Kein übermäßiger Schlagschatten oder Halo. Schatten nur für tatsächliche Überlagerung. Vollbild auf Mobil ohne zusätzliche Kastenrunde.
- Tapflächen mindestens 44×44 als Ziel, Hauptaktionen 50–56 hoch; im aktiven Training gut aus Armlänge bedienbar. Feste CTA oder aktive Trainingsleiste nur mit reserviertem Raum und Safe Area, kein verdeckter Scrollinhalt. Tab-Reihenfolge, Tastatur/Screenreader, 200 % Zoom, lange Übersetzungen, Landscape und virtuelle Tastatur abnehmen.
- Ein Buttonsystem: Primär gefüllt, Sekundär mit klarer Kontur, tertiär Text/Icon, destruktiv getrennt und verständlich. Formulare labeln, Eingabeeinheit sichtbar, Fehler beim Feld, sinnvolle Zifferntastatur. Auswahl durch Haken plus Fläche/Border. Checkbox, Radio, Toggle haben echte Rollen und Fokus.
- Komponentenfamilien aus vorhandenem UI ableiten: Shell/Header/Nav, Tages-/Wochenleiste, nächste Handlung, GoalCard, PlanRow, MetricValue/MetricTile, Ergebnisblock, TrendChart mit Messband, EvidenceDisclosure, SearchFilterSheet, ExerciseRow, RoutineEditor, SetTable, SetFocus, RestRing, IntervalStage, ActiveWorkoutBar, ResultSummary, CoachInsight, Empty/Error/Offline/Permission/SyncStatus, ConfirmDialog, ReportHeader. Keine neue Bibliothek ohne Projektfreigabe. Keine zweite Timer-/Workout-/Bewertungsengine.

## 4. Visuelle Screen-Spezifikation — vollständige App

Der alte Handoff liefert die feineren Unterzustände und Screen-IDs. Hier sind die neuen TERRA-Kompositionen verbindlich für deren Gestaltung. Bestehende Routen und Rollen bleiben erhalten; Darstellung und Einstieg verbessern. Jede existierende Funktion erhält eine zugeordnete Route, Zustand, sichtbare Aktion und Test. Wo etwas heute nicht existiert (z.B. freie KI-Empfehlung), kein funktionsloses Produktfeature vortäuschen.

| Bereich | Komposition und Bedienung |
|---|---|
| Anmeldung, Registrierung, Verifikation, Reset | Ruhige Basalt- oder Kalkstein-Fläche; Marke und ein einziges Nutzenversprechen, gut erreichbares Formular. Keine dekorative Zugangshürde, keine Fake-Registrierung. |
| Onboarding, Rolle, Sport, Ziele | Ein Thema je Schirm; kurze Frage, Fortschritt, Auswahlkarten mit Icon/kleiner Beschreibung, Haken, unten Weiter. Freie Suche für Disziplinen; Zeit und Ausstattung in demselben Profil, nicht doppelt. Am Ende Zusammenfassung mit erstem begründetem Schritt. Zurück und Fortsetzen erhalten. |
| Heute, Dashboard, Übersicht | Datum + kurze Begrüßung; Wochenstreifen; nächster Test, Einheit, Retest oder Ruhe als dominant hervorgehobene Petrol-Aktionskarte. In Basalt eine Kalkstein-Zielkarte mit Ausgang/letztem/Zielwert, Messband; darunter ein kurzer kontextbezogener Hinweis und nächster Termin. Keine erfundenen Gesamtprozente, keine vier gleich lauten KPI-Kacheln. |
| Training Hub | Heute/aktiver Block prominent; klare Wege Plan, Routinen, frei trainieren, Übungsbibliothek, Timer. Wochenfortschritt aus tatsächlichen Einheiten; Planstatus und Vorschau-Freigabe sichtbar. |
| Planberatung, Planauswahl, Bibliothek | Ziel, Equipment, Tage, Dauer und vorhandene Daten in einer klaren Zusammenfassung. Geeignete Optionen in ruhigen Zeilen/Karten; Ausschlussgründe sichtbar. Keinen inkompatiblen Plan als beste Empfehlung. Pläne mit ungeprüfter Evidenz nicht als freigegeben darstellen. |
| Plandetail, Periodisierung, eigene Pläne, Vorlagen | Name, Zweck, Woche/Phase und Retest; Einheiten als Zeilen mit Typ, Dauer, benötigten Geräten; Quelle/Prüfstatus aufklappbar, sichtbar wo entscheidend. Eigene Pläne und Versionen explizit kennzeichnen. Planübernahme und Session-Override getrennt. |
| Kalender, Wochenansicht, Termine, Wettkampf | Eine gemeinsame zeitliche Orientierung, bestehende Datenpfade bewahren. Woche als Datumsspalte plus Tageszeilen; Ruhetage ohne künstlichen Leistungsabfall. Verschieben, Löschen/Undo, Tastaturalternative, Termin/Zeitzone/Sync. Month view als Übersicht, kein zweiter divergierender Plan. |
| Übungssuche, Auswahl, Filter, Ersatz | Suchfeld oben, Filterchips für Gerät/Muskelgruppe/Bewegungsmuster; richtige Miniatur links, Name und benötigte Ausstattung; Auswahlhaken rechts. Mehrfachwahl über Filter erhalten, Sticky-Auswahlzahl/CTA. Ersatz nur heute vs. dauerhaft bewusst wählen. |
| Übungsdetails, Anleitung, Historie | Großes korrektes vorhandenes Bild/Video, kurze Anleitung und Hinweise, Untertabs Anleitung/Verlauf wo sinnvoll, Datenquelle; passende Alternativen. Kein fremdes Demo-Foto als technische Anleitung. |
| Routinebuilder, Satzeditor, eigene Übungen | Name und Liste, Satzart, Ziele, Pausendauer, Gewicht/Wdh/Tempo/Dauer/Distanz nur gemäß Übungsvertrag. Verschieben per Griff UND Buttons; Kopieren, Löschen/Undo, richtige Einheiten und leere Werte. |
| Workout-Vorschau und Start | Einheit, Absicht, Dauer wenn bekannt, Übungen, Geräte, klare Startaktion. Maximal zwei Tipps bis zur laufenden Uhr für eine vorbereitete Einheit mit nötigem StartSheet. StartSheet kompakt, Herkunft Plan/zuletzt/leer, Einstellungen nur für diese Einheit. |
| Satzliste | Basalt, mineralische oder dunkle gut abgegrenzte Satzblöcke; Kopf Gesamtzeit, Übung, Sätze, vorheriger Wert, Ziel und Ist. Haken bestätigt tatsächlichen Satz, Undo möglich; + Satz, Satzart, Supersatz, Gewicht und Wdh direkt bearbeiten. Kein horizontales Tabellenlabyrinth. |
| Satz-Vollbild | Basalt, Kopf X · Gesamtzeit · Sperre. Satzsegmente, Name, kurze korrekte Illustration, darunter bewusst helle Kalkstein-Parameterfläche mit dominanter Rep-Zahl und Last; −/+ und Gewichtseingabe gut greifbar. Primär mintfarben „Satz fertig“ fest erreichbar. Ziel ≠ Ist, eindeutige Eingabe. |
| Pausentimer | Basalt, große Zeit in Steintext, kupferfarbener Ring, aktueller Satz erledigt, nächste Übung/Ziel darunter. −/+15 s bzw. tatsächlicher bestehender Vertrag, Pause/Fortsetzen und Überspringen/Nächster Satz. Keine Farbe als einzige Phaseninformation. Zeit basiert auf vorhandener Uhrlogik, nicht CSS. |
| Intervalle, EMOM, AMRAP, Tabata, Rundenuhr | Gleiche Bühne, Phasenbezeichnung, große Restzeit, Runde/Segment, nächste Phase, Einstellungen vorher, eindeutiges Pause/Weiter/Ende. Je Modus korrekte Rundenzählung; nicht durch Designlogik verändern. |
| Lauf, Ausdauer, GPS/Sensoren | Basalt-Fokus, Zeit/Pace/Strecke nach Modus, Signalqualität, Runde/Intervall. Karte nur bei echter Route, Alternative bei verweigerter Berechtigung. Geräte-/Bluetooth-Beschränkungen ehrlich nennen. |
| Mixed Session, minimiert, unterbrochen, gesperrt | Einheitlicher Stage-Übergang, aktive Leiste mit Phase/Zeit/Fortsetzen; keine zweite Session. Bestehende Wake Lock/Audio/Stimme/3h-Regel und Ausnahme erhalten und prüfen. Native Funktionen nur später, keine PWA-Hintergrundgarantie. |
| Abschluss, Trainingslog, Historie | Tatsächliche Kennzahlen, Sätze/Reps/Volumen nur wenn gemessen, RPE mit verständlichen Ankern, Korrektur/Notiz, speichern mit lokal/Sync-Status. Vorlage nur auf ausdrückliche Auswahl aktualisieren. Verlauf nach Datum, Filter, typgerechte Kurzwerte; Trainingslog und Tagebuch nicht duplizieren. |
| Testkatalog und Auswahl | Such-/Fähigkeits-/Sportfilter, empfohlene Tests zuerst, bei jedem Test Zweck, benötigtes Gerät, letzter Stand. Bild nur als nützliche Orientierung. Kein fehlender Wert als Schwäche interpretieren. |
| Testdetail, Testtag, Durchführung | Geführte Schritte, kurze vorbereitende Erklärung, Protokoll und Messmethode, Bedingungen/Versuche, gut lesbare Uhr/Zähler. Testprotokoll und Sicherheitsgrenzen erhalten; keine Paywall mitten im Test. |
| Testergebnis und Retest | Starker Ergebnisblock in Petrol/Stein, Zahl und Einheit groß, Datum und Gültigkeit. Einordnung in verständlichem Satz, Verlauf auf mineralischer Fläche mit Messunsicherheit, passende nächste Handlung/Retest; keine Aussage „besser“ ohne Vergleichbarkeit. |
| Leistung, Insights, Benchmarks | Persönliches Ziel und Ausgangswert zuerst. Zeitfilter, Punktdaten, Messband, Quelle. Gegenläufige Ziele nebeneinander; fehlender Test/unklare Messung eindeutig. Populationsvergleich nur mit geeigneter belegter Referenz. |
| Kamera, Laufanalyse, Hantelweg, Rep-Tracking | Kamera-/Video-Fläche in Basalt, Overlay in Salbei/Kupfer mit Textstatus und sichtbaren Gelenkpunkten, Zeitlupe/Seek/Messkurven soweit vorhanden. Aufnahmeanleitung, Qualitätsstatus, Fehler/Abbruch, manuelle Alternative. Unvalidiert/geschätzt sichtbar. Keine Rohvideos/Health-Daten entgegen Bestandsvertrag speichern oder übertragen. |
| Ask KYDON, Coach und Montagsbrief | Kontextbezogene kurze Karte mit Aussage, Beleg, möglicher Handlung; zugängliche Details und bestehende Fragen. Kein künstlicher Allwissens-Chat. Keine neue produktive KI-Rechte oder autonome Trainingsdosierung aus Designfreigabe. Ohne Einwilligung/Netz/Modell funktioniert vorhandener deterministischer Fallback. |
| Check-in, HRV, Gesundheit, Belastung | Warme ruhige Flächen, kurze Fragen, klar benannte Selbsteinschätzung vs. Messung, persönliche Baseline und Messmethode, Quellen/Unsicherheit. Kein erfundener Gesundheits- oder Readiness-Score. Einwilligung und Freigaben erhalten. |
| Fuel, Ernährung, Tagebuch | Mahlzeitenchronik, geplante Einheit mit echter Dauer/Intensität, verständliche Eingabe und Herkunft, einfache Anpassung. Keine unbelegte Ernährungsempfehlung oder neue Diätplattform. |
| Trainer Heute, Athleten, Cockpit, Teams | Desktop mehrspaltige Arbeitsfläche: priorisierte Aufgaben, filterbare Liste, rechts ausgewählter Athlet/Details. Mobil Schrittfolge statt breiter Tabelle. Status, nächste Tests, ausstehende Pläne, Datenlücke, RLS/Freigaben. Kein „nicht trainiert“ aus fehlendem Sync. |
| Trainer Planzuweisung, Testtage, Kiosk, Heatmap | Zielgruppe und Rolle sichtbar, Version/Freigabe/Annehmen/Ablehnen. Kiosk groß, Athlet/Versuch eindeutig, Offline. Heatmap mit fehlenden Werten und Nenner. Keine Rollen-, Minderjährigen- oder Freigabeschranken durch Design umgehen. |
| Berichte, Teilen, Export | Print-/PDF-Layout mineralisch, klar typografisch, Quellen, Datenlücken und Prüfdaten. Vorschau, Formatwahl, bewusste Freigabe. Kein erzwungenes Teilen, vollständiger Export erhalten. Druckkontrast auch ohne Farbe. |
| Mehr, Profil, Einstellungen, Recht, Hilfe, Suche | Geordnete Gruppen, Suchmöglichkeit, gut auffindbare Einheiten/Sprache/Theme/Signal/Reduced Motion, Datenschutz/Sync/Freigaben/Export/Löschung, Rechtstexte, Hilfe und What's New. Keine verschwundenen Funktionen im Menü. |
| Preise, Billing, Konto, Admin, Shared | Bestehende Stufen, Rechte und Beträge genau erhalten; klare Preise und Status, tatsächliche Fehler-/Abbruchzustände; keine neue Zahlung, keine Fake-Aktion. Rollen-/Adminansichten, gültige und entzogene Freigaben, sensible Daten und Schalter korrekt. |
| Landingpage | Separates Bauziel. Visuelle Marke abstimmen, keine Marketingversprechen unvalidierter Messwerte. Nur in Scope nach Bestandsregeln; nicht App-Umstellung mit Veröffentlichung vermischen. |

### Drei visuelle Leitansichten

1. **Heute**: Basalt-Hintergrund, Kopf Wortmarke + Avatar, Datum klein, prägnante Begrüßung, Wochenleiste, eine Petrolkarte mit aktueller Aufgabe und Mint-CTA, danach Steinfläche mit Hauptziel und Trend. Keine dekorative Gesamtbewertung. In Light dieselbe Hierarchie, warmes Chalk statt Weiß.
2. **Workout**: fokussierter dunkler Screen, kein normaler Tabbar während Vollbild; Kopf Gesamtzeit/Sperre, drei Satzsegmente in Mint/Kupfer, Name und Übungsbild, eine helle Steinfläche mit Rep-Zahl und Last, große Controls und Mint-CTA. Pause als eigenständige dunkle Ansicht mit Kupferring, nächster Satz und Zeitänderung.
3. **Test/Resultat**: Titel/Messmethode, dunkle Petrolfläche oder helle Steinfläche mit echter Zahl und Einheit; Verlauf auf Stein, Vergleichsband und Text. Einordnung und nächste Aktion ohne erfundene Leistungsnorm. Statuskennzeichen nur wenn fachlich gerechtfertigt.

Die HTML-Datei design/terra/reference.html ist eine kleine statische Leitansicht für diese Kompositionen (keine echte Messung, keine Handler). Sie soll nur als visuelles Referenzmaterial dienen; kein Ersatz für die vollständige Umstellung der echten App. Das separat bereitgestellte klickbare TERRA-Designpaket enthält 35 Demo-Ansichten und den ursprünglich freigegebenen Bildentwurf; **kein externer Zugriff darauf ist nötig**, da alle Gestaltungs- und Flowvorgaben in den Repo-Dokumenten stehen. Das Demo-HTML ist keine produktionsfähige React-Komponente und darf nicht als neue App über die vorhandene App gelegt werden.

## 5. Navigation und Anpassungsfähigkeit

Bevorzugte feste mobile Hauptnavigation: Heute · Training · Testen · Leistung · Mehr. Ein Trainingsstart ist unmittelbar aus Heute/Training erreichbar; nicht ein zusätzliches Symbol, das einen leeren Wizard öffnet. Trainer hat eigenen Rollenkontext und passende Arbeitsbereiche; niemals Rechte aus Navigation ableiten. Die früher beschlossene Lupen-Navigation nur dann als Interaktion beibehalten, wenn sie die neue einfache Orientierung nachweislich unterstützt. Andernfalls innerhalb dieser Designfreigabe vereinfachen und dokumentieren; alle alten Zielrouten weiterhin erreichbar halten. Kein neuer globaler Start-Button, der Konflikte mit einer aktiven Session erzeugt.

Mobil 360–430, Tablet 768/1024, Desktop 1280/1440 und Querformat. Vorschlag: feste kompakte mobile Tabbar; Tablet Rail oder passende Bestandsnavigation; Desktop Sidebar mit Labels und echte Mehrspalten-Flächen. Lange Listen und Tabellen auf kleinen Screens als geeignete Zeilen oder Detaildialog, nicht abgeschnitten. Nutzertest der Erreichbarkeit. System-Berechtigungen unmittelbar vor Nutzung, kein Zwang. In jedem Offline-, Lade-, Fehler-, Leer-, gesperrt-, kein-Referenz-, nicht-validiert-, fehlende-Daten-, Abbruch- und Wiederaufnahmezustand sichtbare Handlung und verständliche Erklärung.

## 6. Motion-System TERRA

Die 40 Ereignisse im Mobbin-Handoff, Abschnitt 6, gelten weiterhin. Die neuen präzisen Zielwerte in tokens.css: press 120 ms, feedback 160 ms, control 200 ms, route 220 ms, sheet 260 ms, chart 320 ms; easing cubic-bezier(.2,.8,.2,1), Austritt kürzer. Keine überlangen Übergänge aus dem alten Theme überall weiterverwenden. Semantische Motion-Rollen einmal definieren, nicht jede Komponente beliebig einstellen.

- Buttonfeedback sofort, minimaler Scale .98 nur unkritisch, Farbe/Outline als Alternative; keine Touchziel-Verschiebung. Auswahl/Haken und Satzbestätigung 160 ms, Rückgängig sofort. Chip-/Tab-Wechsel 200 ms; Onboarding vor/zurück 8–12 px + Fade 220 ms, Eingaben behalten; Route kurzer Fade/4–8 px, Fokus und Scrollposition wiederherstellen.
- Sheet/Modal 260 ms, Fokusfalle, Escape/Zurück, Fokus zurück, keine verschluckten Eingaben. Liste und Kalender 180–220 ms, Drag optional und Tastaturweg. Diagrammwechsel 320 ms, echte Datenpunkte und Achsen unverfälscht; Zahlen niemals dekorativ hochzählen. Aktiver Wert und Messfehler werden unmittelbar angezeigt.
- Satz → Pause 160–220 ms Überblendung, Timer startet durch tatsächlichen Zustandswechsel unabhängig von Animation. Kupferring zeigt Restzeit aus Zeitbasis, keine CSS-Uhr. Phasenwechsel und Satzsegmente ruhig; letzte Sekunden Signal gemäß Einstellung, kein Stroboskop. Pause/Weiter/Skip und Zeitänderungen sofort. Minimieren/Fortsetzen 220 ms, Zustand bleibt erhalten. Hold-Ende an bestehende Haltezeit binden, zugänglicher Alternativweg. 
- Animationen und Sounds dürfen keine Aktionen auslösen, doppelt zählen oder die Bedienung verzögern. Kein neu erzeugter Timer durch Rerender. Kein Signalstapel beim Zurückkehren in den Vordergrund. Kamera-/Skeleton-Positionen aus tatsächlichen Frames, nicht durch kosmetische Animation erfundene Messwerte. 
- System-prefers-reduced-motion und App-Einstellung beide beachten; reduzierte Variante statisch oder kurzer Fade ohne räumliche Animation, Ring diskrete Darstellung plus korrekte Zahl. Fokus sofort sichtbar, Fehlermeldung ohne Shake. Keine dekorativen Endlosschleifen, kein Parallax oder Bounce, keine animierten Blurfilter.
- Bestehende CSS/React-Primitiven bevorzugen; View Transition API nur mit Fallback und wenn sinnvoll. Keine zusätzliche Motion-Bibliothek ohne Freigabe. Leistung auf tatsächlichen Endgeräten messen, keine unbewiesenen FPS-Zusagen.

## 7. Implementierungsaufträge (in kleinen überprüfbaren Schritten, keine Neubau-App)

WP-D0 Baseline und Abdeckung: aktiven Produktstand feststellen, Builds/Tests, gerenderte Screens in beiden Themes und Rollen, 43 Featureordner + neuere tatsächlich vorhandene inventarisieren. Routen-/Rollen-/Handler-/Zustandsmatrix, bestehende Komponenten, UI-Texte, visuelle Hardcodings und Farbverträge. Offene Fehler vor Redesign kennzeichnen, keine Testergebnisse erfinden.

WP-D1 Foundation: vorhandene theme.css/Tailwind-Rollen vollständig auf TERRA mappen. Hell/Dunkel/System, Darkscope, Stonescope, Status, Chart, Fokus, Schrift, Spacing, Radius, Motion, Shell und Navigation. Reale UI-Komponenten nutzen und Kontrast-/Token-Tests aktualisieren auf neue Sollwerte; alte Markensollwerte nur dort ersetzen, wo genau die genehmigte Farbentscheidung betroffen ist. Tests nicht pauschal lockern. Vorherige Einstellungen kompatibel.

WP-D2 Athlet Einstieg/Heute: Onboarding, Konto-Einstieg, Tageslogik, Ziel, Tests/Retests, Trainingsstart, Check-in und Profil. Primäre Aktion pro Situation. Keine inhaltlich falschen Standarddaten als UI-Vereinfachung.

WP-D3 Test/Leistung: Katalog, Detail, Durchführung, Timer, Ergebnis, Vergleich, Diagnose, Historie, Sportprofile. Konsistente bestehende Fachbewertung und Datenquellen. Bekannte Widersprüche (Gerätevergleich, falscher Reps-Qualitätscheck) als eigene Befunde reproduzieren, nicht durch UI verdecken. Notwendige Fachkorrekturen nur im Rahmen vorhandener Freigaben mit Regressionstest.

WP-D4 Plan/Übungen/Workout: Bibliothek, Planberatung, Kalender, Builder, Auswahl, StartSheet, SetLogger, SetStage, RestRing, ClockScreen, TimeStage, RunScreen, FinishSheet, Mixed/free Workout, Wiederaufnahme und Abschluss. Bestehende State-Machine erhalten/vereinheitlichen wo nötig. Keine zweite Wahrheit. Vollbild und Satzliste sind zwei Ansichten desselben Zustands.

WP-D5 Entwicklung/Coach/Motion/Fuel: Fortschritt, Berichte, Insights, bestehende Ask-KI, Video, Kamera, Lauf-/Hantel-/Rep-Anzeigen, Ernährung, Gesundheit, HRV, Belastung und weitere Athletenbereiche. KI- oder Planfunktionen, die eine neue Produktdoktrin erfordern, als getrennte Vorschläge; nicht unter Designauftrag aktivieren.

WP-D6 Trainer/Administration: Cockpit, Athleten, Teams, Zuweisung, Testtag, Kiosk, Sharing, Berichte, Konto, Billing, Einstellungen, Suche, Recht und Admin. Alle Rollen-, RLS- und Einwilligungsregeln erhalten. Keine ungenehmigte Datenmigration.

WP-D7 Vollabnahme: alle tatsächlichen Featureordner und Routen anhand der Handoff-Matrix abhaken, Geräte/Theme/Sprachen/Zustände, vorher/nachher, reale Interaktionen und Offline. Nichts nur als Mock oder nicht funktionierenden Button stehen lassen. Ergebnisse im Entwicklungsbranch zusammenführen; kein Merge/Deployment. Unabhängiger Review, reproduzierbare Nachweise, verbleibende Blocker. Design darf erst als komplett bezeichnet werden, wenn jede vorher vorhandene Route und Funktion abgedeckt bzw. eine Abweichung ausdrücklich dokumentiert und freigegeben ist.

## 8. Verifikation und Abnahme

Alle 18 Abnahmeszenarien aus docs/kydon-mobbin-design-handoff.md gelten, mit neuer visueller Richtung. Zusätzlich:
- Vorher-/Nachher-Screenshot- und Funktionsinventar je Route, Rolle, Theme; mobile/Tablet/Desktop und Querformat. Kein stiller Funktions-/Handlerverlust. Keine Produktionstoken, echten Nutzerdaten oder Rohvideos in Testartefakten.
- TERRA-Token-Check: beide Themes, keine unzulässigen Hardcodes in der UI, kein Reinweiß/alte blaue Markenfarbe. Logo-/Medien-Ausnahmen benennen. Kontrast der realen Komponenten und Zustände inklusive stone scope, Fokus und Charts. Dekorative Linie ≠ erforderlicher Kontrollkontrast.
- Responsive: 360, 390, 430, 768, 1024, 1280, 1440 CSS-Pixel; 200 % Zoom, acht Sprachen, lange Texte, Tastatur/Screenreader, Safe Areas, iOS-/Android-Spezifika der PWA. Chromium und WebKit, reale Geräte wenn verfügbar; fehlende Geräte offen berichten.
- Kernweg: Ziel erfassen → passenden Test finden → Versuch erfassen → Ergebnis verstehen → zulässige nächste Handlung → Einheit starten → Sätze/Timer → speichern → Historie → Retest. Weitere Wege freie Routine, Gerätewechsel, keine geeignete Regel, Coach-Zuweisung, Kiosk, Offline/Sync und abgebrochene Sitzung.
- Timer: kontrollierte Zeitbasis, Pause/+/-/Skip, Mehrfachklick, Hintergrund/Reload, Signal nur einmal, keine doppelte Speicherung. Bestehende Fach- und Sicherheitstests bleiben erhalten. Domain-Verträge nicht in UI ersetzen.
- Visuelle QA: echte Screens im Browser, unabhängiger Review der wichtigsten Abläufe, keine generische SaaS-Kartenwand. Hallmark als optionale Audit-Referenz, keine unkontrollierte Toolinstallation. Die Mobbin-Referenzen stehen im älteren Handoff; Codex braucht keinen Mobbin-Connector.
- Tests: vorhandene lint/Typprüfung, Locale, Security, Build und betroffene Playwright-Fälle, neue Regressionen nach Bedarf; volle relevante Suite am integrierten Stand. Tests nicht künstlich grün machen. Keine klinische Messvalidierung aus einem Browsertest ableiten.

## 9. Startprompt

> Beginne die vollständige TERRA-Designumstellung von KYDON. Repository rinats-png/Athlete-Tracking-system-. Lies auf Branch prepare/kydon-restart-2026-11-29 die Datei docs/kydon-terra-design-system.md sowie design/terra/tokens.css, tokens.json und reference.html, den bestehenden Mobbin-Handoff und die aktuellen Projektregeln. TERRA ist als Designrichtung freigegeben und ersetzt ausschließlich die alten visuellen Vorgaben; die detaillierten Abläufe und Motion-Anforderungen des Mobbin-Handoffs bleiben gültig. Prüfe den tatsächlichen aktuellen Produktstand und vorhandene Arbeit, verwende einen neuen Entwicklungsbranch auf passender Basis. Setze das Design in der echten App um, schrittweise in den Arbeitspaketen D0–D7, nicht nur als Mockup. Erhalte sämtliche Funktionen, Routen, Datenverträge, Rollen, Offline-Fähigkeit, wissenschaftliche Grenzen und acht Sprachen. Keine neuen fachlichen Freigaben oder produktiven KI-Regeln aus der Designentscheidung ableiten. Führe reale Prüfungen aus, behebe UI-Regressionen, dokumentiere offene Befunde und liefere Vorher-/Nachher-Aufnahmen sowie einen vollständigen Abnahmebericht. Keine fremden Assets, kein Zwang zu neuen Repositories, keine konkurrierende Engine, kein Merge nach main, kein Deployment oder Serverumbau. Bei notwendigen Freigaben nur betroffenen Schnitt blockieren, unabhängige freigegebene Arbeit fortsetzen. Mobbin-Zugang nicht erforderlich.

## 10. Bekannte Grenzen dieses Handoffs

Die visuelle Richtung wurde bestätigt; die genauen Hexwerte, semantischen Kontrastrollen, Name TERRA, Navigationsempfehlung, konkrete Motion-Zeiten und Layout-Richtwerte wurden als gestalterische Ausarbeitung gewählt. Das freigegebene Bild ist keine Spezifikation medizinischer oder sportwissenschaftlicher Kennzahlen. Die separaten 35 HTML-Demo-Ansichten sind eine gestalterische Überarbeitung des vorhandenen Prototyps, nicht die tatsächliche 43-Feature-Anwendung; reale Datenlogik, Kamera, KI, Sync, Berechtigungen und Server sind nicht angeschlossen. Der aktuelle Produktcode muss beim Start vollständig abgeglichen, gerendert, umgebaut und geprüft werden. Keine Produktivdateien wurden durch diese Vorbereitung verändert.
