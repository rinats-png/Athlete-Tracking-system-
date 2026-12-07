# Mehrgeräte-Abgleich und Versionsgrenze

Ergänzung zu [R01 und R02](offene-arbeit.md) für Entwicklung und Abnahme. Der produktive Vertrag bleibt bei Athletendokumenten der Version 48 und den vier bestehenden Tabellenarten Tagebuch, Trainingseinheit, Entscheidung und Mahlzeit. Das lokale Modell 49 und der lokale Export behalten ihre zusätzlichen Trainingsdaten. Dieser Stand ändert keine Tabellen, Rollen, Ausrollschalter oder Rechtstexte.

## Bestandshärtung

- Der Zeitreihenzeiger entspricht gelesenen Seiten. Der Abruf nutzt einen stabilen Schlüssel aus Serverzeit, Athlet, Art und Eintragskennung. Neu übernommene Athleten erhalten die vollständige Historie. Nach einem Upgrade von alten Zeigern wird einmal vollständig gelesen.
- Ein Serverfehler bei der Poolzuordnung lässt den lokalen Bestand bestehen. Ein Fallback auf den eigenen Pool bleibt für Datenbanken ohne Team-Funktion möglich, sofern das Gerät keinem fremden Pool zugeordnet war. Nach einem Kontowechsel wird eine verspätete Antwort des alten Laufs verworfen.
- Eine lokale Löschhandlung merkt die Kennung vor dem Speichern vor. Ein weiterhin vorhandener Eintrag ist keine wirksame Löschung. Der Server erhält nur die Kennung, das Datum und einen Grabstein mit leerer Nutzlast. Ein fehlender Eintrag bei der ersten Übernahme löst keine Löschung aus.
- Serienänderungen prüfen in der Serverabfrage die gelesene Reihenfassung. Beim Einfügen bleibt ein zwischenzeitlich entstandener Datensatz bestehen. Der nächste Abgleich liest die neue Fassung. Der dokumentierte Nutzlastzeitstempel bleibt die Regel bei unterschiedlichen Fassungen eines Eintrags. Die Uhr des Geräts kann abweichen. Exakter Gleichstand bevorzugt in diesem Bestand die gespeicherte Serverfassung für Schreibentscheidungen. Die Anwendung hält einen gelöschten Eintrag an seiner Kennung fest. Eine Neuanlage erhält ihre eigene Kennung.
- Historische Zeitreihen im Athletendokument werden erst nach erfolgreicher Übertragung ihrer Serienfassung aus dem Dokument entfernt. Versionsprüfungen, die bisherige Einwilligungsprüfung und die getrennte Gesundheitsschicht gelten weiter.
- Der Client wiederholt ein überlappendes Zeitfenster. Eine verlässliche, transaktionale Grenze für beliebig spät bestätigte Servertransaktionen, Altclients mit unbedingtem Upsert und die gleichzeitige Löschung eines ganzen Athleten erfordert eine serverseitige Revisionsordnung.

## Vorgeschlagener versionierter Vertrag für den separat freizugebenden Umfang

| Datentyp | Einheit der Änderung | Integrität |
| --- | --- | --- |
| Trainingskontext | Ein bestätigter Kontext je Athlet | Erwartete Revision, Konflikt bei gleichzeitiger Änderung. Unterschiede nach Tag, Zeit und Ausstattung sichtbar. |
| Routinevorlage | Vorlage mit unveränderlichen bestätigten Versionen | Neue Version erfordert erwarteten Kopf. Eine abgeschlossene Einheit referenziert die durchgeführte Version. |
| Blockhistorie | Ein Abschluss mit eindeutiger Sitzungskennung | Dieselbe bestätigte Sitzung kann erneut übertragen werden. Korrekturen und Löschungen behalten ihren Bezug zum Abschluss. |
| Benchmark | Protokollversion und Versuche mit eigener Kennung | Schreibvorgang bindet Versuch an die passende Version und den autorisierten Athleten. Fremde Referenzen und Duplikate zurückweisen. |
| Wettkampfprofil | Profilrevision und eigene Zwischenzeit-, Baseline- und Pathway-Objekte | Unterobjekte nach ihrer ID bearbeiten. Versionswechsel bleibt nachvollziehbar. Kein Speichern einer unvalidierten Prognose als gemessenes Ergebnis. |

Ein separates versioniertes Remote-Modell lässt dem v48-Client sein unverändertes Dokument. Der Server muss aktuelle Berechtigung und Poolzuordnung bei jeder Operation selbst prüfen und Änderungen an einem Athleten in einer Transaktion verknüpfen. Ein verlässlicher Änderungszeiger benötigt bestätigte Serverrevisionen mit definierter Wiederholung und stabilem Anfangsstand. Schreibversuche älterer Clients dürfen eine bestätigte neuere Fassung weder zurücksetzen noch eine Löschung rückgängig machen. Ein Geräteclient meldet den lokalen Stand erst als synchronisiert, wenn die bestätigte Serverrevision und die lokale Speicherung vorliegen. Replay, Offline-Rückstau und Löschungen benötigen dieselbe Behandlung im persönlichen und im Team-Pool.

Vor der Umsetzung der Remote-Erweiterung sind Feldumfang, Sichtbarkeit je Rolle, Aufbewahrung, Export und Löschung freizugeben. Freitext, Bemerkungen zur Messbedingung, subjektive Anstrengung und importbezogene Angaben benötigen eine konkrete Datenschutzbewertung. Rohdateien und die getrennte Gesundheitsschicht bleiben außerhalb dieses Entwurfs. Für RLS und Datenmigration ist eine separate technische Freigabe mit Testprojekt erforderlich.

## Abnahme auf einem isolierten Supabase-Projekt

Ein vorhandenes Team-Szenario lief zusätzlich mit PostgreSQL 16 Alpine in einem Docker-Container ohne Netzwerk. Das [SQL-Szenario](../../supabase/scenarios/atmosphere_sync_v48.sql) folgt auf [Shim](../../supabase/scenarios/teams_shim.sql), die fünf dort gelisteten Migrationen und [Team-Szenario](../../supabase/scenarios/teams_scenario.sql). Die Assertions zu Team-Lesen, fremden Schreib- und Leseversuchen, widerrufenem Zugriff und Versionsprädikat waren erfolgreich.

Fünf Browserfälle bestanden mit einem synthetischen Dienst. Sie prüften zwei getrennte Gerätespeicher, Offline-Eingabe und Konvergenz, persistierte Löschabsicht, Gleichstände an Seitengrenzen, konkurrierende Reihenänderung, einen unterbrochenen Team-Abruf und eine verspätete Antwort nach Kontowechsel. Acht bestehende AutoSync-Fälle und 18 reine Prüfungen zur Reihen- und Löschlogik bestanden zusätzlich. Die folgenden Nachweise erfordern eine separat bereitgestellte Serverumgebung und Geräte.

| Szenario | Erwartung und Nachweis |
| --- | --- |
| Schemawechsel und parallele Fassungen | Zwei Clients v48 und v49+ führen Bestandsaktualisierung in beiden Richtungen aus. Alte Schreib-, Lösch- und exportierte Rücksicherungswege behalten neuere Felder oder erhalten eine eindeutige Konfliktantwort. |
| Rennen und Wiederholung | Gleichzeitige Bearbeitung und Löschung, Prozessabbruch zwischen Empfang und Bestätigung, mehrfacher Replay der eigenen Sitzung. Datenbankzeilen und sichtbare Ergebnisse zeigen Konvergenz ohne Duplikate. |
| Mandanten und Rollen | Synthetische Konten für Inhaber, Athlet und Trainer sowie ein separater Pool. Positive und negative Berechtigung für Lese-, Schreib-, Export- und Löschzugriffe, einschließlich tatsächlicher serverseitiger Ablehnung. |
| Wechsel und Widerruf | Team beitreten, Übernahme explizit wählen, Rechte entziehen, neu anmelden und Gerät wechseln. Zurückgezogene Rechte bleiben nach Wiederanmeldung wirksam. |
| Löschung und Aufbewahrung | Athlet löschen, neuen Datensatz zur selben Zeit versuchen, abgelaufene Grabsteine bereinigen, Konto löschen und den Export prüfen. Server und Geräte geben nur die freigegebenen Daten wieder. |
| Reale Geräte | Zwei Geräte mit abweichender Uhr, Offline-Bearbeitung, Hintergrund und Wiederaufnahme. Gerätewechsel, Netzausfall und nicht verfügbarer Speicher bleiben nachvollziehbar. |

Die Ausführung erfordert ein vom Produkt getrenntes Supabase-Projekt oder eine lokale Instanz mit den tatsächlichen Migrationen, synthetische Testkonten und Geräte. Geprüfte Produktionskonten, installierte Migrationen und ein Rollen- oder Datenschutzentscheid sind damit nicht belegt.
