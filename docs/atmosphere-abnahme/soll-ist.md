# KYDON ATMOSPHERE · Soll-Ist-Abgleich

Gegenstand ist der gesicherte App-Commit `9bc198d431d158727341a9be8fe00dde968bff45`. Verglichen wurden die Anforderungen im [ATMOSPHERE-Masterauftrag](../kydon-atmosphere-masterauftrag.md) und die weiterhin geltenden Abläufe im [Mobbin-Handoff](../kydon-mobbin-design-handoff.md). ATMOSPHERE bestimmt Palette und Navigation. Ältere Farben, Varianten und die frühere reine Prototyp-Stopregel sind historische Vorgaben mit späterer Umsetzungsfreigabe. Die detaillierte [Mobbin-Matrix](mobbin-abgleich.md) deckt die einzelnen Ansichten, Motion-Ereignisse und Abnahmefälle ab.

## Bewertungsmaßstab

| Status | Bedeutung |
| --- | --- |
| 1 | Vollständig implementiert und geprüft im jeweils ausdrücklich genannten Umfang |
| 2 | Implementiert, aber noch nicht vollständig geprüft |
| 3 | Teilweise implementiert |
| 4 | Nur als Vorschau oder Mock vorhanden |
| 5 | Nicht implementiert |
| 6 | Fachliche oder externe Freigabe erforderlich |

Jede Zeile verwendet einen primären Status für das genannte Teilziel. Ein grüner Routenaufruf beweist keine Berechtigung und keinen vollständigen Bedienweg. Lokale Fixtures beweisen keinen produktiven Dienst und keine Messvalidität. Aufwände, Abhängigkeiten und Abnahmekriterien stehen unter [offene Arbeitspakete](offene-arbeit.md). Die Kennungen R01–R38 sind dort direkt nachschlagbar.

## Arbeitspakete A0 bis A10

| Paket | Status | Gesicherter Umfang | Rest |
| --- | ---: | --- | --- |
| A0 Bestand | 3 | Git-Stände, Datenverträge und bestehende Komponenten dokumentiert. 43 → 45 Funktionsordner und 95 → 99 deklarierte Routenzuordnungen. 186 bildliche Vergleichspaare und 24 Aufnahmen neuer Bereiche. | Vollständige Aktions-, Rollen- und Zustandsmatrix je Screen. R33 |
| A1 Produktbasis | 3 | Gemeinsames Zeit-/Geräteprofil innerhalb des Geräts, harte Planfilter bei bestätigten Werten, ein fachliches Vergleichsurteil. Neue Typen bleiben im lokalen Modell 49. | R01–R05, R08 |
| A2 Designfundament | 3 | Zentrale Palette, fünf mobile Hauptziele, Desktop-Rail, lokalisierte Hauptzustände und redaktionelle Motive. Kontrast und Fortschrittsanzeige im Browser gemessen. | Keine vollständige technische Medienbibliothek oder Motion-/Geräteabnahme. R21, R25, R26, R33 |
| A3 Einstieg und Tests | 3 | Sport/Ziel als separater Einstieg, verfügbare Zeit/Geräte, Wiederaufnahme, Testempfehlung und vorhandene Abläufe. 88 spezifische Protokolle und 72 gekennzeichnete allgemeine Rahmen mit individuellem Aufbau. | Priorisierte Ziele, eigene Tests, vollständiger Retestweg und Nutzerverständnis. R03, R04, R22, R23, R34 |
| A4 Training | 3 | Übernahme des vollständigen Plans, Arbeitssatz-/Pausenlogik, gemischter Player, EMOM mit Intervallaufgabe, lokale Routinen und Wiederaufnahme. | Fach- und Formatabdeckung, Vorlagenversionen, Abschlusshistorie und reales Gerät. R11–R16, R26 |
| A5 Import und Benchmarks | 3 | Deterministischer Text/PDF-Entwurf, Foto-Vorschau mit manueller Eingabe, bestätigte Builder-Übergabe. Eigene Benchmarks mit Version, Vergleich und PR. | OCR, komplexe PDF/Scans, vollständige Übernahme aller Formate und kuratierte Benchmarks. R17–R19 |
| A6 Wettkampf und Entwicklung | 3 | Wettkampfprofil, HYROX-Splits mit Herkunft, manuelle Baseline und verknüpfbare Entwicklungsblöcke/Retests. | Offizielle Vorgaben, Modell und automatische Pipelines erst nach Review. R07, R15, R20, R38 |
| A7 Leistung und Intelligence | 3 | Deterministische Vergleichbarkeit, Zielhinweise, Gegenläufigkeitsregel, Bewegungsbilanz und streng begrenzte optionale Modell-Ausgabe. | Ansichten vervollständigen, Regeln für individuelle Empfehlungen, Anbieter-/Budgetabnahme. R05–R10, R24 |
| A8 Motion und Sensoren | 3 | Lokaler Clipablauf, Mediendecoder, Pose-Neustart, sichtbare Messgrenzen, HRV/Fuel-Bestandswege. | Physische Prüfung, Messvalidierung sowie neuere Plattformintegrationen. R27–R29 |
| A9 Rest und Trainer | 3 | Bestandsrouten und Rollenpfade vorhanden, Offline-Kiosk und klar gebundene Testtage. Preis- und Rechtsinhalte nicht sachlich geändert. | Für reale Konten, Zuweisung, Widerruf, Admin und sensible Wege fehlen durchgängige Nachweise. R30–R33, R37 |
| A10 Abnahme | 3 | Build, Locale, Emulator-/Browser-Matrix, reproduzierbare Kernwege, Paket- und Dateigrößen. | R02, R26, R30, R32–R36. Entwicklungsstand ist abnehmbar als Entwicklungsfassung. |

## Masterauftrag §0–3 · Grenzen, Kernweg, Design und Navigation

| Soll | Status | Ist und Beleg | Offen |
| --- | ---: | --- | --- |
| Repo-Basis, historischer Stand und Freigabegrenzen | 1 | Entwicklungsbranch auf geprüfter TERRA-Basis, Produktreferenz `d951eec`, Vorbereitungscommit und aktiv verwendete Spezifikation dokumentiert. Nur der Entwicklungsref wurde geschrieben. | — |
| Einsteigerweg von Ziel bis Anpassung | 3 | Einstieg und Messung, Zielkarte, manuelle Trainingsentscheidung, Log und Retest sind verbunden. Lücken bei automatischer Auswahl und vollständiger Rückkopplung nach Plan-Ist. | R03–R07, R10, R34 |
| Offline-Kern ohne Sprachmodell | 1 | Lokal sichtbare Auswertung und Trainingsaufzeichnung, offline nach installiertem Service Worker. Nachweise für Browser-Kaltstart und Wiederaufnahme. | Plattformgrenzen separat R26 |
| Progressiv offengelegte Messdetails und Fehler statt künstlichem Score | 3 | Kurzbefund, Quell-/Methodenbelege, Referenzen, Messfehler und leere Kontrollen. Vollständigkeit jeder Auswertungsansicht und Zeitleiste offen. | R08, R22, R24, R33 |
| ATMOSPHERE-Tokens, Kontrast, Hell/Dunkel/System | 1 | Zentrales [Theme](../../src/styles/theme.css). Genaue Palette, Statuskontrast und native Fortschrittsbalken in Chromium/WebKit geprüft. Historische Entwürfe bleiben als Dokumentation. | — |
| Typografie, Abstände und weitere Screenränder im gesamten Bestand | 2 | Lokale Schriftfamilien, semantische Tokens, adaptive Screens und Browser-Matrix verfügbar. Kein manueller visueller Detailnachweis für jede Unteransicht. | R26, R33 |
| Redaktionelle Bildsprache und korrekte Lehrmedien | 3 | Vier generierte und geprüfte redaktionelle Motive. Eigene Medien und Protokolle bleiben getrennt. Das Register inventarisiert 429 Items. | R21 |
| Fünf mobile Hauptziele, Desktop-Rail, Trainerwege und aktiver Workout-Streifen | 1 | `BottomNav`, Shell und `ActiveWorkoutBar` in Routensmoke und Matrix geprüft. Daten-/Berechtigungsabnahme der Trainerwege getrennt. | — |
| Sämtliche Originalrouten, Funktionen, Rollen, Formulare und untergeordnete Aktionen | 3 | Die 95 Routerzuordnungen sind weiter deklariert. Beim Kandidaten wurden 96 Ziele direkt aufgerufen, übrige Fälle sind Admin-Umleitung, fehlender Testtag und Fallback. Das ersetzt keine vollständige Funktionsparität. | R30–R33 |
| Konto, Rollenwahl, Auth und Rechte | 2 | Anmelde-/Registrierungspfade und bestehende Rechte bleiben im Code vorhanden; UI-Rolle setzt kein Serverrecht. Lokale Browserverifikation und Testkonten sind kein realer Auth-/RLS-Nachweis. | R30, R32 |
| Mehrere Ziele, Priorität, Erhaltung, Erfahrung und Zeit je Tag | 3 | Disziplin, Zieltyp, Haupt-/weitere Sportarten, Erfahrung, Trainingstage und gemeinsames Minutenbudget vorhanden. Priorität und Minuten je konkretem Tag nicht vollständig modelliert. | R03 |
| Übernahme alter Messungen, Zusammenfassung, Profiländerung | 3 | Vorwerte mit Datum, Wiederaufnahme aus 48 und nächster Test vorhanden. Kein vollständiger Profilfolgen-/Bestätigungspfad über alle Änderungen. | R03, R04 |
| Heute mit einer sinnvollen Hauptaktion und ehrlichen Datenlücken | 3 | Plan, Test, Fortsetzen und Ruhe haben reale Handlungen. Datenquelle und alle kombinierten Sync-/Annahme-/Versäumniszustände nicht als ein Zustandsvertrag vollständig belegt. | R04, R10, R33 |
| Testkatalog und Durchführung mit vorhandenen Modi | 2 | Such-/Filterwege, Tests, Ergebnis und Batterien vorhanden; Verifikation ausgewählter Geräte-/Eingabepfade. Vollständige Hardwarepfade und Korrekturen pro Modus fehlen als Nachweis. | R22, R27, R33 |
| Testdetail, persönlicher Vergleich und Retest | 3 | Messwert, Datenqualität und belastbarer Vergleich getrennt. 160 individuelle Abläufe; fehlende geprüfte Technikbilder und individuelle Rahmen. | R21, R22, R07 |
| Eigener ausdrücklich versionierter wissenschaftlicher Test | 5 | Kein entsprechender freier Testeditor/Vertrag in den geprüften Katalog- und Durchführungsmodulen. Ein eigener Workout-Benchmark ersetzt ihn funktional nicht. | R23 |

## Masterauftrag §3.4–8 · Training, Import, Benchmarks und Fortschritt

| Soll | Status | Ist und Beleg | Offen |
| --- | ---: | --- | --- |
| Planberatung mit harten Grenzen | 1 | Bei bekannter Ausstattung, Zeit und zulässigen Tagen werden inkompatible Einheiten ausgeschlossen. Fehlende belastbare Vorlage wird kenntlich gemacht. Domänenregression für HYROX und lokale Plan-Oberfläche. | — |
| Geprüfte, individualisierte Planung je Disziplin | 6 | Bestehende Pilotkataloge, Auswahl geeigneter Vorlagen und gekennzeichnete unreviewte Vorschauen. Damit ist eine zugelassene individuelle Dosis über weitere Sportarten nicht belegt. | R05, R07, R38 |
| Planbibliothek, Phasen, Ist-Woche und vollständige Übernahme | 1 | 24 Einheiten/8 Wochen im Browser übertragen, Woche 8 geändert, nach Reload intakt. Quotenfehler lässt Altplan bestehen. | — |
| Plananpassung und gemeinsamer Kalender vollständig | 3 | Eigener Block, manuelle zulässige Anpassung, getestetes Verschieben, Benchmark-Retest im Kalender. Vollständige externe Einheiten, Undo, Konflikt-/Zeitzonenmodell und Schließung durch Retest fehlen. | R07, R11, R12 |
| Übungssuche, Auswahl und Ersatz | 3 | Katalogsuche, Muster/Gerät, Mehrfachwahl und bestehendes Ersatzprinzip. Zielspezifische Freigabe, vollständige Favoriten-/Verlaufsmatrix sowie nachgewiesene Varianten nicht durchgängig. | R05, R13, R21 |
| Workout-Blockvertrag im bestehenden Player | 1 | [Routine-Schema](../../src/lib/store/routineTemplateSchema.ts) verwendet geordnete Kraft-, Uhr- und Laufblöcke. Gemischtes Training speichert einmal und lässt sich wiederaufnehmen. | — |
| Gesamte Formatauswahl und Parametrisierung | 3 | Zeit, Gewicht, Sätze, freie Kraft und Lauf, AMRAP, EMOM/E2MOM/E3MOM, For Time/Cap, Tabata, Work/Rest, Runden und gruppierte Blöcke vorhanden. Warm-up, Mobility und Technik können als allgemeine Blöcke geführt werden; typisierte Ausdauer-/Stationsparameter fehlen. | R14, R15 |
| EMOM-Aufgaben, Skip, Zeitbasis und Wertung | 1 | Manuelle Markierung je Intervall, pausierte Wiederaufnahme, Skip ohne fiktive Zeit und explizites Scaled im Browser geprüft. Cap und Rx/Scaled/Modified/DNF werden getrennt geführt. | — |
| Editor mit Versionen, Undo, Export und sportartspezifischen Parameterblättern | 3 | Block hinzufügen, ordnen, speichern, erneut starten; verlinkte Uhr, Lauf und Kraft. Die Routinenvorlage besitzt keine durchgängige Versionskette; Vorlagen-/Historienaktualisierung und offene Parameter nicht vollständig. | R14–R16 |
| Maximal zwei Interaktionen, Pausen, Zustand und Wiederaufnahme | 3 | Vorbereiteter Trainingsstart, Countdown, Pausen und minimiert/Reload funktionieren in geprüften Pfaden. Universelle Systemhintergrund-/Wake-Lock-/Signalgarantie und alle Ereignisvarianten sind offen. | R16, R25, R26 |
| Abschluss, Korrektur, Plan-Ist, Sync und Historie | 3 | Lokal idempotente Speicherung, tatsächliche Intervalldauer, manuelle Wertung und vorhandene Historie. Kein Remote-Status für neue Routinen, keine vollständige Plan-Ist-/Vorlagen-Korrektur in allen Formaten. | R01, R14, R16 |
| Whiteboard-Textimport mit kontrollierter Zuordnung | 1 | Text/TXT, Einheitenumrechnung, mehrdeutige Zeilen, bewusste Korrektur/Auslassung, Abbruch und Übernahme ohne neuen Log geprüft. | — |
| Foto und PDF mit lokaler Vorprüfung | 3 | PNG/JPEG-Vorschau und manuelle Übertragung, begrenztes direkt lesbares Einseiten-PDF. Schutzgrenzen sind im [A5-Protokoll](import.md) belegt. | R17, R18 |
| Automatische OCR und komplexe PDF-/Scanextraktion | 5 | Kein OCR-Algorithmus oder Providerpfad. Scan/komplexe Datei nutzt den manuellen Weg. | R17 |
| OCR-/LLM-Anbieter mit Freigabe, falls erforderlich | 6 | Keine Anbieterentscheidung oder neue Datenfreigabe. Reine lokale Erkennung ist gesondert bewertbar. | R17, R09 |
| Versionierte eigene Benchmarks, PR und Retest | 1 | Protokollversion, Bedingungen und Variante bilden die Vergleichsserie. Cap/DNF/unvollständig gehen nicht ins normale Ranking. Browser mit drei Versuchen und Reload. | — |
| Kuratierter Benchmarkkatalog und vollständiger Blockscore-/Quellvertrag | 3 | Eigene Protokolle/Versuche mit Scorearten und Routinebezug. Kein geprüfter Standardkatalog und keine vollständige automatische Erfassung jedes Satz-/Last- und Quellenstatus. | R14, R19 |
| HYROX-Splits, Herkunft und erkennbare Lücken | 1 | 17 Segmente einschließlich Roxzone; gemessen, Training, Schätzung und Ersatz getrennt. Teilprobe ohne künstlichen Gesamtwert sowie verknüpfter Retest im Browser. | — |
| HYROX-/andere Sportprofile und Entwicklungsblöcke | 3 | Allgemeine Profilachsen, manuelle Baseline und Termin-/Planbezug. Keine fachlich automatisch priorisierte Folge aus geeignetem Ersatz, Belastung und Prognose. | R07, R15, R20, R38 |
| Wettkampfprognose, Kalibrierung und offizielle Saison-/Divisionsregeln | 6 | Beobachtete Zeiten und Zielzeit getrennt. Ein Prognosemodell inklusive Unsicherheitsband, Validierungsdaten und historischer Prognosesnapshots fehlt. | R20, R38 |
| Einheitliche Vergleichsregeln und Grenzfälle | 1 | Direkt gezählte Reps, Geräte-/Methodenwechsel, fehlendes Alter und ungültige Modellaussagen gezielt geprüft. Beleg in [Intelligence](../kydon-atmosphere-intelligence.md). | — |
| Mehrzielvergleich, weitere Ansichten und personalisierte Berichte | 3 | Gegenläufigkeitsregel und Zielverlauf vorhanden. Vollständige Paar-Aussage, synchroner Bericht und persönliche zeitübergreifende Timeline noch nicht durchgängig. | R08, R24 |
| Bewegungsbalance | 2 | 7/28-Tage-Ansicht und getrennte Gruppen/Summen aus Katalog und tatsächlichen Sätzen. Mehrfachklassifikation und fehlende Zuordnung sichtbar. Breite Kontrollstichprobe für alle Katalogpfade offen. | R24, R33 |

## Masterauftrag §9–12 · Intelligence, Medien, Betrieb, Motion

| Soll | Status | Ist und Beleg | Offen |
| --- | ---: | --- | --- |
| Automatische Erkennung gegenläufiger Zielentwicklungen | 1 | [Regelkern](../../src/domain/intelligence.ts) markiert automatisch `opposing`, wenn mindestens eine belastbare Verbesserung und eine wiederholte negative Auffälligkeit gleichzeitig vorliegen. Einzelne schlechtere oder nicht vergleichbare Werte lösen keinen Gegenläufigkeitsbefund aus. Fachlogiktest deckt die Gegenbeispiele ab. | Anzeige und Nutzerweg in allen Ansichten separat R08 |
| Kontextkarten und gemeinsame Auswertung in jedem Soll-Bildschirm | 3 | `GoalSignals` in Heute, Leistung, Ask und Brief. Das Ergebnisdetail ist auf den aktuell gewählten Test begrenzt. Trainerberichte und Hinweise benutzen gemeinsame Vergleichslogik, belegen aber noch keinen identischen Mehrziel-Dialog. Heute begrenzt die Kartenliste auf zwei Einträge. | R08, R10 |
| Modellrolle mit kontrollierter Aussage-ID und Fallback | 1 | Neuer Client-/Edge-Vertrag `kydon-fact-order/1` akzeptiert vollständige erlaubte ID-Reihenfolge. Die Anzeige baut lokalisierte Aussagen aus eigenen Fakten. Falsche IDs, fehlende Einträge, zusätzliche Felder und ältere freie Textantworten fallen zurück. Unit-Fälle in acht Sprachen dokumentiert. | — |
| Betrieb des bestehenden opt-in Modellpfads unter realen Bedingungen | 2 | Adapter und Offline-/Fehlerpfade sind im Code. Der Build-/Browsernachweis verwendet synthetische Antworten. Provider, Monatsbudget und tatsächliche Ablehnung nach Opt-out/Timeout müssen im vorgesehenen Testprojekt geprüft werden. Der neue Vertrag ist nicht ausgerollt. | R09 |
| Freies Ziel, KI-Workout-Entwurf und fachliche Auswahl geeigneter Übungen/Routinen | 6 | Deterministische Hilfen geben Test-/Vorlagenkandidaten und Gründe. Für freie Zielübersetzung und individuelle neue Dosierung liegen fachliche Grenzen und ein schriftlicher Vorschlag vor, kein freigegebener Modellworkflow. | R05, R06, R09 |
| Adaptive Plananpassung durch Coach, Nach-Workout-Einordnung, Wochenreview | 3 | Vorhandene Anpassung und Retest, Wochenbrief und manuell mögliche Änderungen. Kein vollständiger Coach-Entwurf mit neuer geprüfter Dosis, Beleg und Retest über alle Pfade. | R07, R10 |
| Unreviewte Planregeln und Sportprognose-Referenzen in Entwicklungsansicht | 4 | Die Programm-Vorschau darf sichtbare unreviewte Vorlagen enthalten. Historische Layoutentwürfe sind Referenz. Eine automatische Wettkampfprognose läuft auch dort nicht als vermeintlich getestetes Modell. | R05, R20 |
| Lokaler Video-/Pose-Weg mit Abbruch und Gerätefehler | 1 | Chromium/WebKit und synthetischer MediaPipe-Clip. Wiederholte Dekodierung, Abbruch des Modellabrufs, erneutes Lesen und Hantelweg-Seek nach Wiederholung geprüft. | Physische Messqualität als eigenes Teilziel R27 |
| Reale Messvalidierung, annotierte Referenz und belastbare Technikentscheidung | 6 | Pose-/Videoanzeige bleibt als unvalidierte Messhilfe gekennzeichnet. Keine neue Diagnosestellung, Planregel oder Messvergleich als Trainingsfreigabe. | R27 |
| HRV, Brustgurt, FIT/GPX/TCX/CSV und manuelle Quellen | 2 | Bestehende Wege und fokussierte Browser-/Datei-/Fachlogiktests vorhanden. Ereignisse bei physischer Kopplung, hardwareabhängige Quellen und verzögerte Streams nicht mit Geräten abgenommen. | R28 |
| Neue Wearables, HealthKit/Health Connect und native Sperrbildschirm-Aktionen | 6 | Plattformübergreifende PWA nutzt vorhandene Geräte- und manuelle Wege. Native Zusatzfunktionen sind im derzeitigen Auftrag ausdrücklich separat. | R29 |
| Fuel, Check-in und Gesundheitsgrenzen | 2 | Geplante Dauer übernommen und korrigiert, vorhandene Einwilligungs-/Messpfade erhalten. Keine neue medizinische Beratung. Breitenprüfung echter Geräte, Rollen und intensitätsbezogener Herkunft fehlt. | R28, R30, R32 |
| Trainer, Rollen, Konto, Preise, Recht, Admin und freigegebene Links | 2 | Bestehende Rollen- und Berechtigungswege, Links und Screens. In `billing/Gate` und `legal/LegalScreen` nur Darstellungsänderungen gegenüber der Produktbasis; keine Migrationen in der Diff. Lokale Admin-Umleitung sagt nichts über Live-RLS aus. | R30–R33 |
| Testtag/Kiosk offline und Station eindeutig | 1 | Auswahl wird an Testtag und Station gebunden, Browserfälle für Offline-Speichern und Korrektur. Altbestände ohne Testtag-ID bei gleichem Tag/Test/Athlet bleiben nicht eindeutig zuordenbar. | Altzuordnung und echter Sync separat R31 |
| Neue profilierte öffentliche Freigabe und Community/Landingpage | 6 | Bestehende Berichte und Share-Mechanismen. Persönliche Ergebnisgrafik/Umfangsauswahl getrennt im Restpunkt R24. Neue Veröffentlichung, Social und Landingpage liegen hinter eigener Produkt-/Datenschutzfreigabe. | R24, R37 |
| Bewegungsregeln, Signale, Lifecycle und Reduced Motion vollständig | 3 | Semantische Motion-Rollen, CSS-/App-Reduced-Motion, echte Deadline und Fokus-/Speicherzustände. Ereignisweise Animation und reale OS-/Signal-/VoiceOver-Abnahme fehlen in Teilen. | R25, R26. [Motion-Einzelmatrix](mobbin-abgleich.md#motion-system--40-ereignisse) |

## Masterauftrag §14 · Abnahmeszenarien gegen die Beleglage

| Fall | Status | Evidenz und Rest |
| --- | ---: | --- |
| 1 Erstnutzer, Ziel → Test → Handlung | 3 | Browserpfad für Ersteinrichtung, Reload und Testtermin. Verstehen ohne Anleitung und Profile anderer Sportarten separat. R04, R34 |
| 2 Upgrade, Mehrgeräte-Sync, Löschung | 3 | Altversion und synthetischer v48-Sync, Serien/Tombstones und Schutz neuerer Dokumente geprüft. Neuer Typen-Sync fehlt vollständig; echte Konten offen. R01, R02 |
| 3 Start, Kraft und Formate, Abschluss und Resume | 3 | Gemischter Ablauf, EMOM und Cap, Einmallog, Quotenfehler und pausierter Offline-Reload in Browsern. Geräte-/Hintergrundmatrix und Spezialformate offen. R15, R16, R26 |
| 4 Whiteboard-Entwurf einschließlich Foto/PDF | 3 | Text- und enger PDF-Pfad, explizite Korrektur, Fehler- und Größegrenzen. Foto manuell, OCR/Scans und mehrsprachiger Vollumfang offen. R17, R18 |
| 5 Benchmark, Bedingungen, Cap/DNF | 1 | Kontrollierte Vergleichsserie und Ausschluss nicht wertbarer Versuche geprüft. |
| 6 HYROX mit fehlendem Gerät/Zeit, Baseline, Pfad | 3 | Harter Ausschluss, Herkunft und Teilwerte, manueller Entwicklungsblock/Retest geprüft. Offizielle Regeln und Prognose-Pilot offen. R05, R20 |
| 7 Gegenläufige Ziele, Methoden-/Gerätewechsel, KI | 3 | Gemeinsame Fachregel und abgesicherter ID-Vertrag, Gerätewechsel in Ergebnis/Ask auch offline. Vollständiger Paarweg in Trainerbericht und realer Modellbetrieb offen. R08, R09 |
| 8 Video/Sensor und Gesundheit | 3 | Lokaler Clip, Fehler/Abbruch, Modellwiederanlauf und Fuel-Dauer geprüft. Reale Geräte, Licht, verdeckte Gelenke und Messvalidierung offen. R27, R28 |
| 9 Trainerannahme/Widerruf, Kiosk, Kosten/Rechte | 2 | Bestehende Pfade vorhanden, Offline-Kiosk geprüft. End-to-End-Test mit autorisierten getrennten Konten und realen Dienstgrenzen fehlt. R30–R32 |
| 10 Breiten, Themes, Zoom, Accessibility, Sprachen und Medien | 3 | Browsermatrix, CSS-200%-Näherung, Tastatur/Labels und 8 Sprachen, geprüftes Kontrast-Pixelraster. Reale Assistenztechnik, jedes Lehrmedium und jeder Zustand nicht abgenommen. R21, R26, R33 |
| 11 Automationsmatrix und Infrastrukturprüfungen | 3 | Chromium/WebKit, Domänen- und Browserchecks, Richtlinien-/Secrets-Skripte, Build und Locale vorhanden. Kein Realgeräte-, Live-RLS- oder vollständiger CI-Nachweis. R02, R26, R33, R35 |
| 12 5 Einsteiger, mindestens 4 verstehen und protokollieren | 5 | Keine Teilnehmerprüfung durchgeführt. R34 |
| 13 Bewegung, Timer, Signal und reale Performance | 3 | Zeitbasis, Skip, Cap und Resume geprüft. Mobile Frametimes, thermischer Verlauf, systembedingte Signale und Kamera-Last am Gerät bleiben offen. R25–R28, R36 |
| 14 Vorher/nachher und offene Punkte | 1 | Routen-/Featureinventar, Prüfläufe, 186 Vergleichspaare, 24 Bilder neuer Bereiche, Medien-/Freigabestand und diese Matrix liegen vor. |
