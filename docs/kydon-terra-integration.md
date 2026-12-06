# TERRA in der KYDON-PWA

Entwicklungsbranch `design/kydon-terra`. Der Produktstand `d951eec986f17c9cc47ac6e58dae4c9903deb5af` ist Vorfahr der Designvorbereitung `01b6b1ef590893f330e995ac651f6a96dfcab477`. An deren Ausgangspunkt sind App, öffentliche Dateien, Server und Tests gleich. Der vorhandene Arbeitsbranch blieb als Referenz für D0 erhalten. [Baseline und Funktionsinventar](kydon-terra-baseline.md) · [TERRA-Spezifikation](kydon-terra-design-system.md)

## Umsetzung und Entscheidungen

| Paket | Integration |
| --- | --- |
| D0 | Routen-, Rollen-, Zustands-, Handler-, Farb- und Motion-Inventar für 43 Bereiche. Vergleichsbau aus dem tatsächlichen PWA-Bestand mit synthetischen Konten, Zeit und Trainingsdaten. |
| D1 | Kalkstein, Basalt und lokaler Stein-Messblock über die bisherigen CSS-Rollen. Bestehende Wahl Hell/Dunkel/System einschließlich altem Speicherschlüssel, lokal gebündelte Schriften und semantische Abstände. Mobiles Tab-Menü mit fünf Hauptzielen bei aktivem Training, am Desktop dieselben beschrifteten Ziele in der Seitenleiste. Trainer behalten ihre eigene Navigation. Fuel, Tagebuch, Gesundheit, Peak Week und Freigaben sind unter Mehr erreichbar. Die bisherigen Schnellaktionen stehen in der Kopfzeile und bieten während einer aktiven Einheit keinen konkurrierenden Schnellstart an. |
| D2 | Bestehende Kontoabläufe, Onboarding und Profil in geführten Schritten. Auf Heute stehen Woche, eine fällige Handlung, ein persönlicher Messwert oder eingetragene Zielwerte und der nächste Termin. Ausgewählte Wochentage öffnen die gespeicherten Termine. Bei einer laufenden Einheit hat Fortsetzen Vorrang. Freies Training bleibt erreichbar. |
| D3 | Sportbezogener Diagnostikeinstieg, durchsuchbarer Katalog, Protokoll vor der Durchführung, sichtbare Methoden- und Messgrenzen, Ergebnis mit persönlichem Vergleich und nächster Aktion. Terminzuordnung und direkt verlinkte Tests verwenden die bestehenden Ergebnisverträge. |
| D4 | Planbibliothek, Übungsauswahl, Builder, Kalender, Startblatt, aktiver Player und Trainingsabschluss in der bestehenden PWA. Der Kalender verwendet vorhandene Plan- und Termindaten. Die Empfehlung filtert bekannte Widersprüche bei Tagen, Geräten und Wettkampfdauer vor dem Ranking. Der Prüfstatus bleibt davon getrennt. Das Training verwendet die vorhandenen Uhr-, Sitzungs- und Protokollbausteine. |
| D5 | Neu gegliederte Leistungsberichte, Coach- und Faktenansicht, Fuel, Belastung, Gesundheit und Bewegungsanalyse. Video- und Gesundheitsgrenzen am jeweiligen Mess- oder Einwilligungsweg. |
| D6 | Bestehende Trainer-, Team-, Testtag- und Kioskwege sowie Konto, Tarife, Suche, Recht und Administration. Dieselben Routen und Freigabestellen prüfen weiter Rechte und Einwilligung. |
| D7 | Vergleich derselben Produktpfade auf zwei Builds. Technische Abnahme und einzelne fachlich blockierte Nachweise stehen in der Prüfübersicht. |

## Fachbefunde und Integrationsgrenzen

- Die bestehende Bewertung stuft 15 direkt gezählte Klimmzüge und 20 Hand-Release-Liegestütze als Schätzung aus vielen Wiederholungen ein. 10 direkte Klimmzüge gelten im selben synthetischen Beispielsatz als gültig. Die Klassifikation benötigt einen eigenen fachlichen Prüffall.
- Mit vier Reaktionsmessungen auf Gerät A und zwei auf Gerät B meldet die Detailansicht eine unzureichende Vergleichsbasis, der Rückgangshinweis dagegen −28,3 Prozent. Die visuelle Umstellung harmonisiert keine Messregeln und eröffnet keine neue KI-Empfehlung. A10 bleibt fachlich offen.
- Die Klickproben verwenden ein lokales Konto und blockierte oder kontrollierte Netzwerkantworten. Live-Zahlung, Server-Rollenrechte, Freigaben zwischen echten Konten, Kamera- und Bluetooth-Hardware, Hintergrundverhalten unter OS-Sperre und Screenreader auf Geräten benötigen ihre bestehende fachliche beziehungsweise technische Abnahme.
- Hell und Dunkel gelten für den Alltag. Der Trainingsplayer verwendet Basalt in beiden Einstellungen. Kalkstein bildet innerhalb der Kraftbühne eine eigene kontrastreiche Parameterfläche.

## Prüfübersicht

Die Kriterien A01–A18 aus dem [Mobbin-Handoff](kydon-mobbin-design-handoff.md) und die tatsächlich erreichten Zustände werden im Prüfbericht je Fall gekennzeichnet. Die Bestandsinventarisierung allein zählt nicht als Nachweis eines durchgespielten Bedienwegs.

| Fall | Nachweis oder offene Prüfung |
| --- | --- |
| A01 | Wiedereinstieg in ein unvollständiges Profil im Chromium-Klickpfad geprüft. Auswahl, Ziel, Geräte und Zeit nutzen das Athletenprofil. Der Nachweis mit Erstnutzern fehlt. |
| A02 | Chromium-Klickpfad vom gefilterten Katalog über das Protokoll und das Speichern eines Versuchs bis in den Verlauf. Ergebnisansicht enthält Quelle und Vergleichsstatus. |
| A03 | Deterministische Prüfungen für Wochenbudget einschließlich null verfügbarer Tage, Ausstattung und Wettkampfdauer. Ausschluss und sichtbare Gründe sind unabhängig vom fachlichen Vorlagenstatus. |
| A04 | Geplanter Start über Startblatt, freie Einheit und Vollbild im Browser ausgeführt. |
| A05 | Suchwechsel mit Auswahl, Builder-Reihenfolge und Undo im Browser. Übernahme eines Bibliotheksplans mit 24 gespeicherten Einheiten nachgewiesen. |
| A06 | Satzwechsel, Pause, Zeitanpassung, Rückgängig und Wiedereinstieg in Chromium geprüft. |
| A07 | Prüfung der vorhandenen Intervalllogik und realer Trainingszustandswechsel. Details für Timer und gemischte Einheit stehen im Player-Prüfprotokoll. |
| A08 | Minimieren, Sperren, Browser-Neuladen und Fortsetzen geprüft. OS-Hintergrundsignale, Vibration und tatsächliche Gerätesperre brauchen Gerätetests. |
| A09 | Einheit nach Neuladen einmal gespeichert und im lokalen Trainingslog geprüft. Live-Synchronisierung gehört in den Test mit echten Konten. |
| A10 | Fachlich offen. Detail und Hinweis können beim Gerätewechsel zu unterschiedlichen Aussagen kommen. Reproduzierbare Werte stehen oben. |
| A11 | Fehler für lokale Videodatei, Abbruch und Rückfall auf manuelle Eingabe im Browser. Echte Kameras, Sensoren und Video-Validierung bleiben außerhalb dieses Nachweises. |
| A12 | Coach/Fakten bei echtem Browser-Netzwechsel geprüft. Chromium lud Heute nach echter Netztrennung vom installierten Service Worker neu und öffnete die Trainingsuhr offline. Live-Modellfehler und Anbieterlimits sind davon getrennt. |
| A13 | Rollen- und Bedienwege mit lokalen Fixtures. Echte Einladungen, Serverfreigaben, Zustellung und Widerruf zwischen Konten brauchen eine isolierte Serverumgebung. |
| A14 | Kiosk-Durchlauf mit drei Versuchen, Ungültigkeitsmarkierung und Übernahme des besten Versuchs. Die Behauptung einer abgeschlossenen echten Synchronisierung gehört nicht zu diesem Test. |
| A15 | Smartphone, Tablet, Desktop und 844 × 390 im Vergleich und in Reflow-Proben. CMJ-Überlauf bei schmalen Viewports einschließlich der 1024-Pixel-Seitenleiste und verdeckte Aktionen im kurzen Querformat wurden reproduziert und korrigiert. |
| A16 | Acht Sprachwörterbücher, Farbkontrast, Tastaturnavigation, reduzierte Bewegung und lokaler Fokus geprüft. Linux-WebKit ist eine zweite Engine, kein Ersatz für VoiceOver, TalkBack und Safari auf physischen Geräten. |
| A17 | Gleiches Inventar von 97 Router-Zuordnungen und 43 Funktionsbereichen. Die Vergleichsgalerie zeigt die Hauptfamilien. Der Routencheck unterscheidet einen aufgerufenen Screen und einen vollständigen Ablauf. |
| A18 | Bestehende Berichte, Export-/Importwege, Konto, Preise und Recht bleiben über die jeweiligen Routen und Tore verfügbar. Echte Zahlungen und Kontolöschung sind in einer dafür vorgesehenen Sandbox zu prüfen. |

## Prüfpaket

Die Vergleichsgalerie enthält 186 Bildpaare aus 31 Ansichten beziehungsweise Trainingszuständen, je sechs Kombinationen aus Gerät und Theme. Die Ausgangsmatrix verwendet den lokalen Vergleichsbau vom 6. Dezember, 16:16 UTC. Final neu aufgenommene Zustände und die verwendeten Builds sind im Bildmanifest getrennt gekennzeichnet. Die Galerie verlinkt auf die Originalauflösung.

Im Downloadordner `KYDON-TERRA` liegen die Galerie unter `qa/vergleich.html`, die PDF-Übersicht, die Prüfprotokolle der Fachbereiche und die Nachläufe des integrierten Builds. Die Baseline enthält zusätzliche Testtag-, Kiosk- und Querformatzustände.

Der integrierte Produktionsbau und die separate Typprüfung sind erfolgreich. Im Vorlauf bestanden 84 Chromium-Fälle für Navigation, Themes, Messprofil, Sprachwahl und Rollenansichten. Zusätzlich prüfte der Abschlussbuild die korrigierten CMJ-Details, den direkten Tabata-Start im Querformat, gemischtes Training mit Wiederaufnahme und einmaliger Speicherung sowie die Fokusführung im Wochendialog.

Im letzten WebKit-Nachlauf passte das Testdetail bei 1024 × 768 in beiden Themes. Ein gezielt abgebrochener Aufruf der Adminprüfung ließ Heute bedienbar und öffnete keinen Adminzugang. Die Entscheidung über die Berechtigung bleibt beim Server.

Die Abhängigkeitsprüfung meldet 15 Hinweise in der unveränderten Paketbasis, darunter eine hohe und drei kritische Einstufungen. `npm audit --audit-level=high` beendet sich daher mit Code 1. Der Policy-Check und die Geheimnissuche im Quellcode meldeten keine Befunde. Die Abhängigkeitsprüfung ist ein eigener offener Punkt für die Freigabe.
