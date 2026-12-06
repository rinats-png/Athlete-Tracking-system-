# Erhalt der vorhandenen Funktionen und Rollen

Produktbasis `d951eec`, Vorher-Bildstand `a8cbe2a`, gesicherter App-Stand `9bc198d`. Die [Routen- und Featureliste](routeninventar.md) ordnet alle 43 ursprünglichen und zwei neuen Ordner zu. Die Produktdiff enthält keine gelöschten Dateien und keine entfernte Routerzuordnung. Der Routencheck fand 96 direkte Aufrufe, einen bewusst nicht angelegten Testtag, die bestehende unberechtigte Admin-Umleitung und den Router-Fallback. Diese Beobachtung bewertet den Zugang zum Screen. Sie liefert keine Garantie für jede Unterfunktion.

## Rollen und Verträge

| Rolle/Kontext | Nachweis am gesicherten Stand | Ausstehend |
| --- | --- | --- |
| Ohne Sitzung | Login/Registrierung und eigenständig erreichbare Rechtsrouten bleiben. Das normal gebündelte Startdokument verlangt weiter eine Sitzung. | Mail-/Reset-Verifikation in einem isolierten Dienst. R32 |
| Demo | Lokaler synthetischer Bestand und getrennte Startfläche. Der Starter des bisherigen ZIPs ist nur ein lokales Testhilfsmittel außerhalb der App. | Reale Browser-/Gerätebreite und verwendete Demo-Flags dokumentiert prüfen. R26 |
| Athlet | Heute, Diagnose, Trainingslog, Routen, Profil, Export und lokal arbeitende neue Werkzeuge. | Komplette Alt-/Neu-Aktionsparität und tatsächliche Kontoaktionen. R01, R02, R33 |
| Trainer/Team | Rollenshell, Athleten-/Teamwege, Zuweisung, Testtag/Stationsfolge und Kiosk. Fixture- und Offlinefälle vorhanden. | Annahme/Ablehnung und Widerruf zwischen getrennten Konten, RLS/Mandantentrennung. R30, R31 |
| Admin | Unberechtigter Nutzer wird umgeleitet; existierende Admin-Grenze im Quellcode. | Positive und negative echte Admin-Tests mit synthetischen Daten. R32 |
| Empfänger freigegebener Daten | Bestehende Wege für angezeigte und widerrufene Inhalte bleiben deklariert. | Echter Rollen-/Tokenwechsel nach Einwilligung und Widerruf. R30, R32 |
| Preise/Abo | Billing-Gate und Preisscreen bleiben. Der Diff des Gates betrifft Darstellung. SQL-Migrationen, Preisvertrag und Serverrechte wurden in diesem Stand nicht geändert. | Testmodus für Kauf, Abbruch, Rückweg und tatsächlich zugewiesene Berechtigung. R32 |

## Festgestellte Verhaltensänderungen

- Das neue Geräteschema verschiebt neue Routinen, neue Historie, Benchmarks, Wettkampf- und Trainingskontext bewusst nicht in den bestehenden Serververtrag. Bereits synchronisierte Logdaten behalten die vorhandenen Serienpfade. [Wire-Format](../../src/lib/supabase/series.ts) · [Synchronisierung](../../src/lib/supabase/sync.ts)
- Historische Technikbilder sind im Quellbestand erhalten. Die aktive Auswahl für Übungs-/Testtechnik erfordert einen dokumentierten Review; der aktuelle Stand zeigt dafür Protokolltext. Die bisherige sichtbare Bildabdeckung ist dadurch geringer. Redaktionelle Motive gehören zur Oberflächengestaltung. [Medienbericht](../kydon-atmosphere-medien.md)
- Geräte-/Protokollwechsel unterdrücken vorschnelle Leistungsänderung. Frühere Schätzungen ohne dokumentiertes Alter erscheinen nicht als neuer belastbarer VO₂max-Wert; der Rohdatensatz bleibt erhalten. Das ist eine sichtbare Änderung des Urteils und keine Löschung. [Intelligence](../kydon-atmosphere-intelligence.md)
- Historische Kioskwerte ohne Testtag-ID können beim gleichen Athleten, Verfahren und Datum mehrdeutig bleiben. Neue Erfassung bindet die gewählte Station. [Video-/Trainerprotokoll](video-trainer.md)
- Der neue Phrase-Vertrag und frühere freie Serverantworten sind absichtlich inkompatibel für die optionale Umsortierung. Der Client zeigt dann seine deterministische Vorlage. Produktive Funktionstüchtigkeit mit älterem oder neuem Edge-Stand wurde nicht nachgewiesen. [Intelligence](../kydon-atmosphere-intelligence.md)

Die [Prüfläufe](pruefprotokolle.md) und die [offenen Arbeitspakete](offene-arbeit.md) trennen gesicherte Routen, beobachtete Funktionen und externe Nachweise.
