# Mobbin-Handoff · Ansichten, Motion und Abnahme

Gegenstand ist App-Commit `9bc198d`. IDs entsprechen [Abschnitt 4 des Handoffs](../kydon-mobbin-design-handoff.md#4-screen--und-flow-spezifikation). Die Gruppierung der Mobbin-Referenz-Apps ist Inspirationsmaterial. Bewertet werden die KYDON-Anforderungen. Bei Farbwelt, Hauptnavigation und Freigabe zur Integration gilt der spätere [ATMOSPHERE-Auftrag](../kydon-atmosphere-masterauftrag.md). Status 1–6 und Paketgrenzen stehen im [Soll-Ist-Abgleich](soll-ist.md), Aufwände unter [offene Arbeitspakete](offene-arbeit.md).

## Bildschirme und Abläufe

| ID | Status | Umsetzung und Umfang der Prüfung | Rest |
| --- | ---: | --- | --- |
| O01 | 1 | Willkommens-/Anmeldebild und überspringbare Einleitung, vorhandene Navigation; in Browser-/Bildmatrix. | — |
| O02 | 2 | Login, Registrierung, Passwortsichtbarkeit, Verifikation und Reset als Bestandswege vorhanden. Reale Mail- und Kontoabläufe nicht abgenommen. | R32 |
| O03 | 1 | Lokale Athlet-/Trainerrollenwahl im Einstieg, wirkliche Rechte bleiben separat. Beide Einstiege mit Fixtures geprüft. | — |
| O04 | 3 | Ziel und Sport sind getrennt. Sport vor der Zielauswahl als bewusst umgesetzte Reihenfolge; mehrere priorisierte Ziele und freier strukturierter Zieleingang fehlen. | R03, R06 |
| O05 | 2 | Disziplinliste, Suche und Haupt-/weitere Sportarten vorhanden. Keine vollständige Motiv- und Gerätematrix. | R21, R33 |
| O06 | 2 | Profil verwendet stabile IDs für Erfahrung/Niveau. Vollständige Prüfung aller Rollen- und Sprachvarianten offen. | R03, R33 |
| O07 | 3 | Tage, gemeinsames Minutenbudget und feste Einheiten. Kein individuelles Zeitbudget je Wochentag mit vollständiger Konfliktansicht. | R03, R12 |
| O08 | 3 | Ausstattung/Verfügbarkeit gemeinsam, bekannte Ausstattung wird gefiltert. Vollständige kontextabhängige Orts- und Gerätesuche offen. | R03, R13 |
| O09 | 1 | Messwerte mit tatsächlichem Datum, Schritt zurück und Wiederaufnahme auch aus altem Zwischenstand geprüft. | — |
| O10 | 3 | Erster begründeter Test und Profilwerte vorhanden. Komplette Review für Ziel, Zeit, Gerät und Folgen von Profiländerungen nicht als End-to-End-Weg abgenommen. | R03, R04 |
| O11 | 2 | Separate Einwilligungs-/Berechtigungswege bestehen. Alle Geräteberechtigungen und realen Kontozustände nicht geprüft. | R26, R32 |
| O12 | 2 | Einstellungen/Profil sind erreichbar. Wechselwirkungen und alle Kombinationsfälle bleiben abhängig vom Fach- und Kontokontext. | R03, R32, R33 |
| H01 | 1 | Heute mit zentraler Handlung, Wochenleiste, echten Plan-/Testaktionen und sichtbarer dokumentierter Dauer. Kernansicht in Browser- und Bildmatrix. | — |
| H02 | 3 | Kaltstart, Ruhe, anstehende Einheit, Offline und fehlende Daten in ausgewählten Fällen. Vollständige Planannahme-/Sync-/Statuskombinationen nicht belegt. | R04, R10, R33 |
| H03 | 1 | Aktiver Workout-Streifen und Resume ohne zweite Session getestet. Betriebssystem-Hintergrundgrenzen separat. | — |
| H04 | 1 | Geplanter Start und direkter freier Einstieg über vorhandene Pfade im Browser geprüft. | — |
| T01 | 3 | Suche und Sport-/Gerätefilter, zuletzt gemessen und Gründe. Vollständige Gruppierung aller relevanten/fälligen Tests und handlungsbezogener Anlass pro Zeile offen. | R04, R22 |
| T02 | 3 | Testablauf, Voraussetzungen, Qualität/Quellen, 88 spezifische Protokolle; 72 allgemeine Rahmen, Technikmedien fehlen. | R21, R22 |
| T03 | 3 | Vorbereitung, Eingabefelder und einige Alternativen sichtbar. Methodenkonflikt und Kameraalternative nicht für jede Testgruppe nachgewiesen. | R22, R27 |
| T04 | 2 | Bestehende Modi, Korrektur- und Versuchseingänge erhalten. Nicht alle Versionen und Hardwarevarianten mit realen Geräten geprüft. | R22, R26, R27 |
| T05 | 3 | Messwert, Vergleich, fehlende Referenz und Übergänge vorhanden. Vollständige Auswertung/Retest für alle Tests und Ursachen der Nichtvergleichbarkeit im Gesamtweg offen. | R07, R08, R22 |
| T06 | 2 | Batterie und Testtag mit Statusanzeige. Einzelne Wege und Offline-Kiosk geprüft; alle Stand-/Fortsetzungsfälle offen. | R31, R33 |
| T07 | 5 | Kein eigener wissenschaftlicher Test mit entsprechendem Versionierungs- und Normvertrag. | R23 |
| T08 | 3 | Vergleichskohorte und Retest-Termin; vor dem Retest zeigt nicht jeder Einstieg den vollständigen Alt-/Neu-Protokollvertrag. | R07, R22 |
| P01 | 1 | Training-Übersicht, Wochenkontext, freie Einheit und Bibliothek in bestehenden Wegen geprüft. | — |
| P02 | 3 | Harte Ausschlüsse und Erklärungen vorhanden. Fachlich neue, individuelle Vorschläge über alle Sportarten offen. | R05, R07, R38 |
| P03 | 3 | Planbibliothek und Nutzfilter vorhanden. Eignung und freigegebene Prüfstatus-Filter nicht in vollständiger Matrix abgesichert. | R11 |
| P04 | 1 | Plan-Detail und vollständige Übernahme eines Acht-Wochen-Plans mit sichtbarem Prüfstatus im Browser. | — |
| P05 | 3 | Bearbeitung einer Einheit in späterer Woche und atomare Übernahme geprüft. Versionen, Kopieren/Undo und Konflikte nicht durchgängig. | R07, R12, R14 |
| P06 | 3 | Kalender, manuelles Verschieben und Retestbezug. Externe Belastungen, Kopieren/Auslassen/Undo, Zeit-/Synczustände nicht komplett. | R12 |
| P07 | 3 | Manuelles Übernehmen/Ändern und Retest. Vollständiger Vorschlagsunterschied mit Fachregel, Wirkungsbeleg und Rückweg offen. | R07 |
| P08 | 3 | Wettkampfprofil, HYROX-Baseline und Peak-Week-Bestand. Fachliche Zeitprojektion und Planung je Division fehlen. | R20, R38 |
| E01 | 3 | Suche, Muster und Ausstattung per Katalog. Favoriten/Verlauf und passendes Technikmedium nicht durchgängig. | R13, R21 |
| E02 | 3 | Auswahl und Ersetzen möglich. Zustandserhalt bei jedem Filter-/Abbruchwechsel und feste Aktionsposition nicht durchgehend abgenommen. | R13 |
| E03 | 3 | Beschreibung, Kategorien und Katalogdaten vorhanden. Freigegebene Technikbilder und vollständige eigene Historie offen. | R21, R24 |
| E04 | 3 | Bestehende Ersatzlogik und bewusste Auswahl. Fachliche Eignungsempfehlung hängt vom Regel- und Gerätevertrag ab. | R05, R13 |
| E05 | 2 | Eigene Übungen vorhanden. Vollständige Dubletten-/Parameterprüfung in allen Oberflächen offen. | R13, R33 |
| E06 | 3 | Builder für geordnete Kraft-/Uhr-/Laufblöcke. Parameter, Versionen, Undo und symmetrischer Vorlagenexport nicht vollständig. | R14 |
| W01 | 3 | Start und Blockübersicht vorhanden. Herkunft, Dauer und Geräte im gemeinsamen Startpfad je Format nicht vollständig gleich. | R11, R16 |
| W02 | 2 | StartSheet, Gewicht und bestehende Vorbelegung vorhanden. Nachweis der Herkunft pro Feld, Einheitenlösung und alle Gerätezustände bleiben offen. | R16, R26 |
| W03 | 2 | Satzliste mit vorhandenen Satztypen, Last/Wdh, Bestätigen und Korrektur. Alle Kombinationen und reelle Assistenzbedienung offen. | R16, R26, R33 |
| W04 | 2 | Bestehender Satzfokus, große Zahlen und Ablaufprüfung. Richtiges Lehrmedium ist ein separates offenes Ziel. | R21, R26 |
| W05 | 1 | Pausenzeit, Ring, Pause/Weiter und Skip in Browser-/Domänenfällen; Zeit läuft aus Deadline. | — |
| W06 | 3 | Gruppierte Kraftblöcke und Supersatzwege; vollständige Giant-Set/Zirkel-Parameter und manuelle Zwischenphasen offen. | R14, R15 |
| W07 | 1 | Freies Krafttraining, Sortieren, feste Speicherung und Wiederaufnahme in bestehenden Komponenten. | — |
| W08 | 1 | Runden-/Intervallplayer. Neuere Prüfungen für EMOM-Aufgaben, Cap, manuelle Ergebnisse, Pause und Reload. | — |
| W09 | 3 | Lauf und GPS-/manuelle Wege vorhanden. Differenzierte Ziel-/Sportfelder für Rad, Rudern und Schwimmen nicht komplett. | R15, R28 |
| W10 | 2 | Kamera/Rep-Tracking und Darstellung vorhanden; reale Verdeckung, Bewegung und Genauigkeit fehlen. | R27 |
| W11 | 1 | Gemischter Übergang und genau ein Logbuch-/Tagebucheintrag in Chromium. | — |
| W12 | 3 | Minimieren, Sperre und Reload eingesetzt. Hintergrund, Wake Lock und Mehrfachsignale nicht mit physischen Geräten abgenommen. | R26 |
| W13 | 2 | Bestehender Halte-, Verwerf- und Tastaturvertrag. Unbeabsichtigte Geste, Fokus und alle Entsperrpfade nicht vollständig getestet. | R25, R26 |
| W14 | 3 | Zeit, RPE, Scorestatus und Einzelbuchung vorhanden. Vollständige Korrektur, Plan-Ist und Sync-Anzeige pro Format offen. | R01, R16 |
| W15 | 3 | Zusammenfassung und Verlauf. Separater Vorlagen-Update-Pfad und vollständiger passender Vorvergleich fehlen. | R14, R16 |
| W16 | 2 | Vorhandene 3h-Regel und Zeitbasis im Code erhalten, einzelne Rückkehrtests vorhanden. Gesamtverhalten bei OS-Wechseln offen. | R16, R26 |
| L01 | 3 | Bestehende Verlaufsansichten, ergänzende Module. Keine durchgängig vereinte Timeline für alle Typen. | R24 |
| L02 | 3 | Trainingslog und Tagebuch mit getesteter Einmallogik. Korrektur und Synchronisationsstatus sämtlicher neuer Resultate offen. | R01, R16 |
| L03 | 2 | Laufdetail und FIT/GPX/TCX/CSV. Vollständiger Datei-/Gerätekorpus offen. | R28 |
| L04 | 3 | Zielverlauf und vergleichbare Reihen. Zeitfenster, Methode, Unsicherheit und Textalternative je Darstellung nicht vollständig. | R08, R24 |
| L05 | 2 | Mess- und Sportprofile, fehlende Messung bleibt sichtbar, getrennte Bevölkerungsreferenz. Alle gültigen Sport-/Normvarianten nicht durchgeprüft. | R22, R33 |
| L06 | 3 | Gegenläufigkeit automatisch bei belastbarer Verbesserung und wiederholtem Rückgang. Gemeinsamer Paarbefund in allen geforderten Rollenansichten offen. | R08 |
| L07 | 3 | Woche, Belastung und Plan/Ist vorhanden. Geräte- und Kalendersync und einheitlicher fehlender/erledigt-Status nicht umfassend. | R10, R12, R33 |
| L08 | 3 | Bericht, Jahresansicht und Export. Persönliche Freigabekarte und Nachweis durchgehend gemeinsamer Ziel- und Messmethoden offen. | R24, R32 |
| V01 | 2 | Bestehende Analysewege und Zwecktexte verfügbar. Vollständige produktive Auswahlmatrix nicht getestet. | R27, R33 |
| V02 | 2 | Aufnahmehilfe, lokale Datei und sichtbar fehlerhafte Medien getestet. Reale Geräte-/Perspektiv-/Lichtmatrix offen. | R27 |
| V03 | 2 | Reale Browserauswertung ohne Person, Modell vorhanden, Ausgabe gekennzeichnet. Verdeckte Gelenke und Gerätequalität offen. | R27 |
| V04 | 1 | Fortschritts-/Fehlerzustand, lokaler Abbruch, Modellwiederanlauf und Wiederholung durch echten Decoder geprüft. | — |
| V05 | 3 | Hantelweg-Seek und gemessene Zeitbasis vorhanden, Fehlerhinweise. Keine validierte Gesamtlösung für alle Gelenk-/Gang-/3D-Kennzahlen. | R27 |
| V06 | 6 | Vergleich wissenschaftlich belastbarer Technikentwicklung bleibt hinter Fachvalidierung; Vorschau zeigt Messgrenzen. | R27 |
| V07 | 2 | Sensor-/HRV-Wege vorhanden; kein Plattformversprechen. Physische Verbindungs- und Ausfallprüfung fehlt. | R28 |
| C01 | 3 | Kontextkarten in Heute, Leistung, Brief, Ergebnis und Ask. Nicht jede Plan- und Verlaufsfläche verbindet Beleg mit erlaubter Handlung. | R08, R10 |
| C02 | 2 | Fragen und Kontextkarten vorhanden; feste Antwortbasis. Freiform gehört zur separaten Freigabe. Vollständiger UI-/Provider-Test offen. | R06, R09 |
| C03 | 3 | Regelbasierte Tests und geeignete Vorlagen mit Ausschlussgründen. Kein vollständig individualisierter Workout- oder Dosisvertrag. | R05, R07 |
| C04 | 3 | Deterministischer Fallback vorhanden und Codevertrag geprüft. Durchgängiger Feedback-/Korrekturkanal und reale Budget-/Provider-Abnahme offen. | R09, R10 |
| C05 | 2 | Check-in und gestaltete Profile erhalten. Einwilligungs-/Trainerwiderruf mit realen Konten offen. | R30, R32 |
| C06 | 1 | Übernahme der geplanten Dauer und ausdrückliche Korrektur im Browser geprüft. | — |
| C07 | 2 | Ernährungs-/Tagebuchbestand erhalten. Vollständige Herkunfts-, Portions-/Fehler- und Exportprüfung offen. | R28, R33 |
| C08 | 2 | Bestandswege und Schutzgrenzen. Geräte-/Kontoprüfung ausstehend; klinische Handlung bleibt außerhalb der Freigabe. | R28, R32 |
| K01 | 2 | Trainer-Heute vorhanden, synthetische Rolle sichtbar. Produktive Daten-/Sync-/Annahme-Kombinationen offen. | R30, R33 |
| K02 | 2 | Athleten-/Teamwege und Rollenchecks vorhanden, keine vollständig geprüfte Konten- und Mandantenmatrix. | R30 |
| K03 | 2 | Athletendetail und Freigaben erhalten, keine vollständige Konten-/Alles-aus-der-Ferne-Abnahme. | R30 |
| K04 | 2 | Planangebot/Annahme/Ablehnung und Versionierung im Bestand, lokale Fixtures. Reale Rechte/Widerruf und Mehrgeräte-Sync offen. | R02, R30 |
| K05 | 2 | Testtag/Stationsliste und konkrete Zuordnung. Gleichzeitige Geräte und Altzuordnung in Spezialfällen offen. | R31 |
| K06 | 2 | Offline-Kiosk, Fehler bei lokalem Speichern und Stationsbindung geprüft; vollständige Wiederaufnahme/Sync real offen. | R31 |
| K07 | 2 | Aggregations-/Trainerberichtswege erhalten, gemeinsames Vergleichsurteil. Live-RLS, kleine Gruppen und Rollenmatrix offen. | R24, R30 |
| K08 | 2 | Kontrollierte Berichte/Teilen und bestehende Rechte. Realer Widerruf, Probeexport und Kommunikationskontext offen. | R30, R32 |
| M-01 | 1 | Mehr und Suche als bestehende Wege in Navigation/Routensmoke geprüft. | — |
| M-02 | 2 | Themen, Sprache, Einheiten und Motion-Einstellungen; nicht alle Signal-/Benachrichtigungsoptionen physisch geprüft. | R26, R32 |
| M-03 | 2 | Sync, Export, Löschen, Freigaben und Recht bleiben erreichbar. Löschung/Widerruf unter realen Konten offen. | R02, R32 |
| M-04 | 2 | Gate und Preismodelle erhalten, nur visuelle Gate-Änderung. Kein Live-Kauf, Wiederherstellen oder Abbruchtest gegen Anbieter. | R32 |
| M-05 | 2 | Kalender-/Erinnerungs-/Push-Pfade erhalten. Zustellung, Zeitzone und nativer Kalender bedürfen E2E-Prüfung. | R12, R32 |
| M-06 | 2 | Admin-Guard im Browser, kein Beleg für reale privilegierte Aktionen und RLS. | R32 |
| M-07 | 2 | Intro, Versionshinweise und Recht vorhanden, reduzierte Bewegung in Browsermatrix. Vollständige reale Accessibility-Abnahme offen. | R26, R33 |
| M-08 | 2 | Bestehende Link-/Freigabewege, keine echte Konten-/Widerrufsabnahme. | R30, R32 |
| M-09 | 6 | Landingpage außerhalb dieses App-Release. Historische Entwürfe sind keine veröffentlichungsfähige Neufassung. | R37 |

## Motion-System · 40 Ereignisse

Die zentrale Dauerpalette steht im [Theme](../../src/styles/theme.css). Der Befund trennt funktionierenden Zustandswechsel und exakte Bewegungsspezifikation. Status 1 beschränkt sich auf das in der Zeile genannte Ereignis und seinen gesicherten Browser-/Domänenfall.

| Nr. | Ereignis | Status | Befund | Rest |
| ---: | --- | ---: | --- | --- |
| 01 | Tap/Press | 2 | Zentrale visuelle Rückmeldung und kurze Dauer, nicht jedes Steuerelement separat gemessen. | R25, R26 |
| 02 | Tastaturfokus | 2 | Sichtbarer Fokus und Tastaturtests, keine vollständige Prüfung aller Steuerelemente. | R26, R33 |
| 03 | Chip/Radio/Checkbox | 2 | Auswahlzustand und Rückmeldung vorhanden; Abdeckung je Komponente unvollständig. | R25, R33 |
| 04 | Segmented Control | 3 | Steuerung vorhanden; Verschiebung und Inhaltsüberblendung nicht allgemein garantiert. | R25 |
| 05 | Onboarding vor/zurück | 3 | Fortschritt und persistente Eingaben, differenzierte Richtungsanimation nicht umfassend. | R25 |
| 06 | Routenwechsel | 2 | Der Fade startet nach dem Laden des Zielinhalts. Tastaturnavigation fokussiert die Überschrift, Folgewechsel bricht den Fade ab. Geprüft sind 220 ms im optimierten Build, Reduced Motion aus App und System sowie Scrollwiederherstellung beim Browser-Zurück auf die bereits geladene Route. [Browserfälle](../../tests/routeMotion.spec.ts) | Kiosk-, Fehler- und kalte History-Routen separat abnehmen (R25, R33). |
| 07 | Dock/Tab | 1 | Markierter aktiver Bereich ohne springendes Layout im geprüften Shell-/Navigationstest. | — |
| 08 | Aufklappbarer Beleg | 2 | Disclosure mit nativen und vorhandenen Komponenten; alle Bewegungs-, Höhen- und Fokusvarianten offen. | R25, R33 |
| 09 | Bottom Sheet/StartSheet öffnen | 2 | Shared Sheet mit Einblendung und Tastaturwegen, einzelne Fälle geprüft. Vollständige Fokus-/OS-Zurückmatrix offen. | R25, R26 |
| 10 | Sheet schließen | 3 | Schließen/Rückkehr vorhanden, durchgängiger kurzer Austrittsübergang und Gestenabbruch nicht belegt. | R25, R26 |
| 11 | Dialog | 2 | Ruhige bestehende Dialoge und klare Bestätigung. Gesamte Modal-/Fokusmatrix offen. | R25, R33 |
| 12 | Suche/Filter | 2 | Direkte Aktualisierung, ausgewählte Suchwege geprüft. Keine Reaktions-/Sprungmessung für alle Kataloge. | R13, R25 |
| 13 | Übung hinzufügen | 3 | Auswahlzustand vorhanden, gezielte Zielzeilen-Rückmeldung und Stabilität über alle Picker offen. | R13, R25 |
| 14 | Reihenfolge ändern | 3 | Bedienalternative über Tasten im Builder. Zeilenbewegung/Drag nicht allgemein umgesetzt und geprüft. | R14, R25 |
| 15 | Kalenderwoche | 3 | Wahlschritt funktioniert; Richtungsbewegung und Scroll-/Fokuskontinuität nicht durchgängig. | R12, R25 |
| 16 | Trainingstag verschieben | 3 | Tatsächliche Verschiebung und Reload geprüft. Zielmarkierung, Konfliktsicht und Gestenmatrix offen. | R12, R25 |
| 17 | kg/Wdh eingeben | 2 | Sofortige Eingabe und tabellarische Zahlen vorhanden; alle Tastatur-/Touchvarianten und Responsivität nicht nachgewiesen. | R16, R26 |
| 18 | Satz bestätigen | 1 | Bestätigung, sichtbarer Zustand und Einmallog im geprüften Satz-/Mischpfad. | — |
| 19 | Satz → Pause | 1 | Echte Timer-Zustandsänderung unabhängig von Übergang, getesteter Pausenablauf. | — |
| 20 | Countdown-Ring | 1 | Verbleibende Zeit steuert die Anzeige; geprüfte aktive Pause und Reduced Motion als Browserzustand. | — |
| 21 | Letzte drei Sekunden | 2 | Cues und Einstellungswege vorhanden. Doppelauslösung/OS-Audio am realen Gerät nicht vollständig geprüft. | R26 |
| 22 | Pause, Weiter, Skip | 1 | Unmittelbarer Wechsel und korrekter Zeitstand bei Pause/Skip und Reload im geprüften Intervallfall. | — |
| 23 | Zeit +/− | 2 | Deadlinebasierte Restzeitänderung vorhanden; Eingabe-/Signalstress für alle Einheiten offen. | R26 |
| 24 | Supersatz/Intervallphase | 2 | Phase, Orientierung und Aufgabe vorhanden, EMOM und gemischter Ablauf getestet. Vollständige Gruppentimer-/Audio-Matrix offen. | R15, R26 |
| 25 | Minimieren/Fortsetzen | 3 | Aktiver Zustand bleibt beim Wiederaufruf erhalten. Räumliche Kontinuität und Betriebssystemwechsel nicht umfassend umgesetzt/belegt. | R25, R26 |
| 26 | Sperre/Entsperren | 2 | Sperr-/Entsperrverhalten im Player vorhanden. Physische Geräte und alternative Bedienung nur teilweise geprüft. | R26 |
| 27 | Halten zum Beenden | 2 | Haltefortschritt aus Dauer und Alternativbestätigung implementiert; Release/Cancel und Assistenzgeräte nicht vollständig abgenommen. | R26 |
| 28 | GPS, Sensor, Kamera bereit | 3 | Quellen-/Verbindungsstatus vorhanden, konsistente einmalige Rückmeldung auf allen Geräten offen. | R26–R28 |
| 29 | Live Skeleton/Rep | 2 | Darstellung an tatsächliche Landmarks gebunden, Browser-/Modellprobe. Sichtbarkeit und reale Accuracy offen. | R27 |
| 30 | Video Seek/Scrub | 2 | Wiederholungspunkt im Hantelweg synchronisiert und getestet; nicht alle Kurven- und Tastaturaktionen aller Analysearten. | R27 |
| 31 | Laden | 2 | Geprüfte Lazy-Loading- und Medienfehlerfälle, Vollmatrix für Abbruch/Ersatz offen. | R27, R33 |
| 32 | Ergebnis abgeschlossen | 2 | Direkte Ergebnisanzeige ohne dekorative Messwertveränderung, visuelle Übergänge nicht vollständig auditiert. | R25, R33 |
| 33 | Chart-Zeitfenster | 3 | Zeitbereich und Diagramme vorhanden; einheitliche Überblendungen, feste Achsen und textliche Alternativen nicht überall nachgewiesen. | R24–R26 |
| 34 | Ziel/Retest erreicht | 3 | Berechneter Status und Termin, kein belegter durchgängiger einmaliger Akzent und Screenreader-Ansage. | R07, R25 |
| 35 | Speichern | 3 | Lokaler Status/Fehler in mehreren Wegen wahrheitsgemäß und geprüft. Neue Datentypen haben keinen geräteübergreifenden Sync. | R01, R16 |
| 36 | Undo/Toast | 3 | Einige lokale Undo-/Fehlerwege vorhanden. Kein einheitlich bewiesener Undo-Vertrag und Live-Region je Flow. | R12, R14, R25 |
| 37 | Offline/Wiederverbinden | 3 | Offline-Kaltstart und ausgewählte Anzeigen, Wiederverbindung/remote Status pro neuem Typ nicht verfügbar. | R01, R02 |
| 38 | Fehlermeldung | 2 | Fehler sichtbar in getesteten Pfaden, Fokus/Rückkehr nicht flächendeckend verifiziert. | R25, R33 |
| 39 | Themewechsel | 1 | Sofortiger belegter Farbumschlag, keine Pflichtanimation; beide Themes/Control-Rollen in Browsern. | — |
| 40 | Intro/Signatur | 2 | Überspringbares Intro, Reduced-Motion-Einstellung vorhanden. Vollständige System-/Assistenzmatrix offen. | R26 |

## Handoff-Abnahmeszenarien A01 bis A18

Diese Kennungen bezeichnen die Fälle des [Mobbin-Handoffs](../kydon-mobbin-design-handoff.md#abnahmefälle-und-messbare-ziele), nicht die Master-Arbeitspakete A0 bis A10.

| Fall | Status | Durchführung und verbleibende Prüfung |
| --- | ---: | --- |
| A01 | 3 | Einrichtung, Rückweg und Reload mit Fixtures geprüft. Einsteiger ohne Anleitung fehlen. R04, R34 |
| A02 | 3 | Testablauf, Versuche und Quellen in ausgewählten Fällen. Vollständige Test-/Protokollabdeckung offen. R22, R33 |
| A03 | 1 | HYROX-Planfilter für bestätigtes Gerät, Termin und Zeit mit sichtbaren Ausschlussgründen getestet. |
| A04 | 1 | Vorbereiteter Start und freies Training in vorhandenen Startpfaden geprüft. |
| A05 | 3 | Such-/Auswahl-/Ersatzweg vorhanden, kompletter Filterwechsel und dauerhaft vs. heute nicht in jeder Variante geprüft. R05, R13 |
| A06 | 2 | Kraft, Satzprotokoll, Pause/Skip und Einmallog geprüft; alle Satztypen, Undo und Dialogvarianten noch nicht in einer gemeinsamen Abnahme. R16, R26 |
| A07 | 2 | Gemischte Einheit, EMOM/Cap, Uhr und bestehende Presets belegt. Anzahl aller Kombinationen und Gerätezustände nicht vollständig geprüft. R14–R16, R26 |
| A08 | 3 | Offline-Reload, Pause und Querformat belegt. Reales Betriebssystem, Uhrsprung und alle Signale noch offen. R26 |
| A09 | 3 | Abschluss, RPE und lokaler Log belegt. Korrektur- und Mehrgeräte-Sync neuer Daten fehlt im Umfang. R01, R16 |
| A10 | 3 | Gerätewechsel und Gegenläufigkeitsregel belegt, Mehrziel-Ausgabe in allen Rollen-/Berichtsansichten offen. R08, R09 |
| A11 | 3 | Codec/kein Mensch/Abbruch und verifizierte Wiederholung. Verdeckung und reale Gerätematrix ohne Beleg. R27 |
| A12 | 2 | Offline und deterministischer Fallback sowie Vertragsprüfung. Kein vollständiger Live-/Budget-/Opt-in-Test. R09 |
| A13 | 2 | Zuweisung und Rollenpfade vorhanden; reale End-to-End-Abnahme einschließlich Widerruf fehlt. R30 |
| A14 | 3 | Offline-Kiosk/Stationsbindung und Wechsel geprüft, realer Sync und Alt-Mehrdeutigkeit offen. R02, R31 |
| A15 | 1 | Angegebene Breiten/Orientierung in der Chromium-/WebKit-Emulation. Physische Pixel/iPhone-Zusatzprüfung separat R26. |
| A16 | 2 | Themes, acht Sprachen, CSS-Zoom-Näherung, Tastatur und Reduced Motion dokumentiert. Echte Assistenzgeräte und vollständige Fokusmatrix offen. R26, R33 |
| A17 | 3 | Alle Ursprungsrouten deklariert, Routenöffnungen geprüft. Parität von Unteraktionen, Form und Berechtigung je Rolle offen. R30–R33 |
| A18 | 2 | Konto, Recht, Preise, Export und Import als vorhandene Wege. Vollständiger Test mit tatsächlichem Anbieter/Kontolebenszyklus offen. R32 |
