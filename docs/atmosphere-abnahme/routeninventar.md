# KYDON ATMOSPHERE · Routen und Funktionsbereiche

Vergleichspunkt ist `a8cbe2a`. Die ursprüngliche Inventur begann auf `8e5ce6a`. Die 95 → 99 Routenzuordnungen und 43 → 45 Funktionsordner wurden am gesicherten Stand `9bc198d` abgeglichen.

Die zentrale Route-Datei enthält 95 Zuordnungen vor und 99 im Kandidaten. 43 Featureordner stehen 45 im Kandidaten gegenüber. Die Pfadliste umfasst den Fallback und dynamische Platzhalter. Direkte Adressen und Pflege der lokalen Daten werden separat im Browser geprüft.

Entfallene Pfade keine. Neue Pfade `/plan/importieren`, `/plan/benchmarks`, `/plan/pfade`, `/wettkampf`.

| Funktionsbereich | Aufgabengebiet | Direkte Zuordnung |
| --- | --- | --- |
| admin | Adminzugang, Nutzungsstatistik, Broadcast | `/admin/analytics` |
| analysis | Leistungsanalyse, Jahresrückblick, Community | `/analyse`, `/analyse/jahr`, `/community` |
| ask | Deterministische Frageansicht und Fakten | `/fragen` |
| assessments | Diagnostiktermine und Abschluss | `/diagnostik/termine`, `/diagnostik/neu`, `/diagnostik/:id`, `/diagnostik/:id/abschluss` |
| auth | Anmeldung, Konto, Startmodus | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| benchmarks | Workout-Protokolle, vergleichbare Versuche, Wettkampfprofile und Entwicklungsblöcke | `/plan/benchmarks`, `/plan/pfade`, `/wettkampf` |
| billing | Stufen, Produkt- und Funktionszugang | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| brief | Montagsbrief | `/brief` |
| coach | Trainer, Teams, Vergleich, Testtag und Kiosk | `/`, `/trainer`, `/trainer/team`, `/trainer/gruppentest`, `/trainer/kiosk`, `/trainer/testtag`, `/trainer/testtag/:id`, `/trainer/vergleich`, `/trainer/wochenbericht`, `/trainer/gruppenbericht`, `/trainer/heatmap`, `/trainer/nachweis`, `/team/beitreten` |
| cockpit | Trainings- und Beobachtungsentscheidungen | `/cockpit` |
| dashboard | Anwendungskopf und Navigation | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| diagnostics | Sportdiagnostik, Kategorien und Ergebnisse | `/diagnostik`, `/diagnostik/bereich/:area`, `/sport/:id`, `/batterie/:slug`, `/ergebnis/:id` |
| diary | Tagebuch und Einheiten | `/tagebuch` |
| fuel | Verpflegung, Wettkampf und Nährstoffhinweise | `/fuel` |
| health | Gesundheit, Freigaben, Fotos und Peak Week | `/gesundheit`, `/peakweek`, `/freigaben` |
| history | Verlauf, Werte, Kalender und Erinnerungen | `/verlauf`, `/verlauf/test/:slug`, `/verlauf/werte`, `/verlauf/kalender`, `/verlauf/erinnerungen` |
| hrv | HRV-Messung und Historie | `/hrv-messung` |
| insights | Hinweise und Methodenbelege | `/hinweise` |
| intro | Startsequenz und reduzierte Bewegung | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| legal | Impressum, Datenschutz, Nutzungsbedingungen und Auftragsverarbeitung | `/impressum`, `/datenschutz`, `/nutzungsbedingungen`, `/auftragsverarbeitung` |
| library | Programm- und Übungskatalog | `/plan/uebungen/:id`, `/plan/programme`, `/plan/programme/:id` |
| load | Trainingsbelastung und Ermüdungsresistenz | `/belastung` |
| more | Mehr und Einstellungen | `/mehr` |
| motion | Lauf- und Hantelwegvideo | `/plan/hantelweg`, `/training/laufanalyse` |
| nutrition | Ernährung und Mahlzeitenerfassung | `/ernaehrung` |
| observations | Beobachtungswerte | `/beobachtung` |
| onboarding | Sport, Ziel, Profil und Diagnostikeinstieg | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| overview | Erweiterte Übersicht | `/uebersicht` |
| performance | Persönliches Leistungsprofil | `/performance` |
| plan | Plan, Kalender, Empfehlungen und Kraftprotokoll | `/plan`, `/plan/waehlen`, `/plan/vorlagen`, `/plan/vorlagen/:id`, `/plan/vorlagen/:id/anpassen`, `/plan/kalender`, `/plan/eigen`, `/plan/pruefung`, `/plan/zuweisen`, `/plan/entwicklung`, `/plan/uebungen`, `/plan/neu`, `/plan/block`, `/plan/heute`, `/plan/start`, `/plan/frei`, `/plan/frei/katalog`, `/plan/frei/neu` |
| profile | Profil, Import, Konto und Preise | `/profil`, `/preise`, `/profil/import` |
| push | Lokale Anmeldung und Terminerinnerungen | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| readiness | Profilstatus und kontextbezogene Beobachtung | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| report | Persönliche und geteilte Berichte | `/bericht`, `/einseiter`, `/bericht/:id` |
| runs | Laufübersicht und Laufimport | `/analyse/laeufe` |
| search | Globale Suche | `/suche` |
| shared | Gemeinsame Kopfzeilen, Belege und Anzeige | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| sport | Anforderungs- und Sportanalyse | `/sportmodul`, `/sportanalyse` |
| tests | Testkatalog, Verfahren, Eingabe, Timer und Kamera | `/tests`, `/tests/:slug`, `/tests/:slug/details` |
| today | Athleten-Heute und Check-in | `/`, `/checkin` |
| training | Trainingshistorie und manuelle Erfassung | `/training` |
| week | Wochenrückblick | `/woche` |
| whatsNew | Versionshinweise | Übergeordneter Ablauf oder gemeinsam genutzte Komponente |
| workout | Workout, Runden, Lauf, Sets, Varianten und aktiver Player | `/plan/uhr`, `/plan/lauf`, `/plan/kamera`, `/plan/fertig` |
| workoutImport | Lokaler Text-, PDF- und Fotoimport mit Korrektur und bestätigter Übergabe | `/plan/importieren` |

Zuordnung von Berechtigung und dynamischen Adressen steht im maschinenlesbaren Inventar. Ob ein Bildschirm aufgeht, weist noch keinen vollständigen Bedien- oder Serverablauf nach. [Routendaten](routeninventar.json)
