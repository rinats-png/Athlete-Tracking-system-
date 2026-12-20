# R12.19 – Technische Integration, Bewegungserkennung und vollständige Nutzeranbindung

Auftrag des Betreibers vom 20.12.2026, wörtlich übernommen. Alle R12-Aufträge
gelten weiter. A1–A18, externe Freigaben, produktive Migrationen, Deployment,
kostenpflichtige Dienste und externe Bereitstellungen bleiben zurückgestellt.
Die nachfolgenden technischen Entscheidungen sind ausdrücklich freigegeben.

## 1. Vollständige Integration des Skelettmoduls

Binde das unter `src/domain/skeleton` entwickelte Skelettmodul vollständig in die
tatsächliche Anwendung ein. Ein entwickeltes, aber nicht genutztes Modul gilt
nicht als abgeschlossene Produktfunktion.

Integriere: Kamera-Livebetrieb, Bewegungszähler, Kalibrierung, Technikfeedback,
Bewegungsdatenspeicherung, Echtgeräte-Prüfmodus, geeignete Videoanalysen,
Trainingsverlauf.

Stelle sicher, dass Prüfstand, Prüfmodus und tatsächliche Anwendung dieselben
produktiven Berechnungswege verwenden. Keine parallelen vereinfachten
Implementierungen mit abweichenden Ergebnissen.

## 2. Räumliche Kameraauswertung

Die technische Nutzung zusätzlicher Tiefeninformationen und verfügbarer
Weltkoordinaten ist ausdrücklich freigegeben.

Drei vergleichbare Auswertungsverfahren: bestehende 2D-Auswertung, erweiterte
räumliche Auswertung, adaptive Kombination beider. Die 2D-Auswertung bleibt als
Rückfallverfahren erhalten.

Verlässlichkeit der Tiefeninformationen je Gelenk, Bewegungsphase und
Aufnahmebedingung ermitteln. Berücksichtigen: Rauschen, zeitliche Instabilität,
Verdeckungen, fehlerhafte Tiefenschätzungen, Körperdrehungen,
Seitenverwechslungen, unterschiedliche Körperproportionen, perspektivabhängige
Verzerrungen.

Zuerst paralleler Vergleich im Entwicklungs- und Prüfmodus. Der Einsatz der
Tiefeninformationen im normalen Zähler darf automatisch erfolgen, wenn die
Qualitätsbedingungen erfüllt und die Verbesserungen belegt sind. Experimentelle
Verfahren transparent kennzeichnen.

Für synthetische Vergleiche realistisch verrauschte Tiefenwerte und unabhängige
Referenzdaten verwenden. Die rauschfreie Generatortiefe nur als theoretischer
Vergleichswert.

## 3. Verwechslungsmatrix weiter verbessern

Stand der unabhängigen Auswertung: 1.152 simulierte Wiederholungen, 468 erkannt,
466 korrekt, 686 übersehen, Präzision 99,6 %, Trefferquote 40,5 % über alle
Ansichten, 45 fremde Regel-Bewegungs-Kombinationen mit Fehlzählungen, 11 davon
mit mindestens 50 % Fehlzählungsquote.

Insbesondere: Schulterdrücken/Latzug, Thruster/Strecksprung, Hip Hinge/Kettlebell
Clean & Press, Ausfallschritt/Strecksprung, Schulterdrücken/Klimmzug,
Kniebeuge/Clean & Jerk, Frontkniebeuge/Clean & Jerk, Ausfallschritt/Clean & Jerk,
Thruster/Clean & Jerk, Strecksprung/Clean & Jerk.

Mittel: zeitliche Reihenfolge der Bewegungsphasen, gelenkübergreifende Merkmale,
relative Bewegungen von Händen, Füßen, Hüfte und Schultern, Körperorientierung,
Bewegung des gesamten Körpers, Veränderung der Stützposition, relative
Gelenkgeschwindigkeiten, räumliche Informationen soweit zuverlässig,
übungsspezifische Zustandsautomaten.

Keine Verbesserung der Präzision allein durch zunehmend restriktive Ablehnung.

## 4. Verbindliche Qualitätskennzahlen

Getrennt berichten: Precision, Recall, F1, falsch positive, falsch negative,
Anteil nicht bewertbarer Wiederholungen, exakt gezählte Sätze, mittlerer
absoluter Zählfehler je Satz; Ergebnisse je Übung, Kameraperspektive, Bildrate,
Modell, Körperbau und unter Störungen.

Entwicklungsziele unter den jeweils unterstützten synthetischen
Aufnahmebedingungen: Precision ≥ 98 %, Recall ≥ 95 %, ≥ 95 % exakt gezählte
Sätze, keine fachlich fremde Regelkombination über 10 % Fehlzählungsquote, soweit
anhand der Merkmale unterscheidbar. Entwicklungsziele, keine Erlaubnis zur
Manipulation der Tests oder Einschränkung des Prüfbestands.

Bisherige Matrix unverändert als Vergleichsgrundlage behalten, neue unabhängige
Testdaten ergänzen. Verbleibende unvermeidbare Verwechslungen dokumentieren.

## 5. Schräge und erhöhte Kameraaufstellung

Pauschale Ablehnung schräger Aufnahmen durch perspektivabhängige Auswertung
erweitern. Prüfen: Perspektivschätzung über mehrere Körpersegmente, adaptive
Wahl der besser sichtbaren Seite, geeignete Tiefeninformation, Projektion auf
Bewegungsebenen, mehrere unabhängige Gelenkmerkmale, individuelle
Perspektivkalibrierung, dynamische Erkennung von Perspektivänderungen.

Stufen: zuverlässig zählbar – zählbar mit eingeschränkten Zusatzwerten – nur
eingeschränkt beobachtbar – nicht zuverlässig bewertbar.

Wiederholungen auch zählen, wenn einzelne Technikmerkmale perspektivisch nicht
auswertbar sind, sofern die Wiederholung selbst zuverlässig erkennbar bleibt.
Bei ungeeigneter Aufstellung unmittelbar konkrete Korrekturanweisung.

## 6. Individuelle Referenzwiederholungen

Integration der Referenzberechnungen in die Oberfläche freigegeben. Optionale
geführte Kalibrierung: neutrale Körperposition, Körperproportionen,
Kamerawinkelprüfung, 3–5 Referenzwiederholungen, individueller Umfang und
Verlauf, Erkennung unbrauchbarer Versuche, Wiederholen, Zurücksetzen.
Speicherung getrennt nach Übung, Perspektive und Modellversion. Referenzen sind
Vergleichsgrundlage, keine technisch korrekte Idealausführung.

## 7. Tempo und Bewegungsqualität

Fachlich trennen: konzentrische Dauer, exzentrische Dauer, Gesamtdauer,
Bewegungsumfang, mittlere und maximale Winkelgeschwindigkeit, deren Veränderung,
absolute Hantelgeschwindigkeit nur validiert.

Reduzierte Amplitude nicht automatisch als Ermüdung deuten. Bei vergleichbarem
Umfang Hinweise wie: „Hebephase gegenüber Satzbeginn verlängert.“ – „Bewegung
gegenüber Satzbeginn schneller.“ – „Bewegungsumfang reduziert.“ – „Keine
eindeutige Veränderung innerhalb der Messunsicherheit.“

Berechnungsgrundlage und Text müssen übereinstimmen. Darstellungs- und
Vorzeichenprobleme systematisch in allen Analysebereichen und acht Sprachen
beheben.

## 8. Weitere technische Entscheidungen (freigegeben)

Zusätzliche Merkmale für Dips; Sitzposition beim unterstützten Latzug; Hinweis
bei fehlender Arbeitshand; perspektivabhängige Front-/Seitenregeln; adaptive
Qualitätsbewertung bei unsicheren Punkten; getrennte Prüfung der Laufwinkel ab 3
und ab 7 Doppelschritten; dynamische, kompakte Speicherung der
Bewegungsergebnisse; Vergleich Fehlerband im Worker und Hauptthread; kleine
Bewegungsmodule in den Offline-Vorabspeicher nach Prüfung.

Rein technische Parameter selbstständig anhand reproduzierbarer Messungen
festlegen. Unbelegte sportwissenschaftliche Grenzwerte bleiben experimentell.

## 9. Vollständigkeit sämtlicher R12-Funktionen

Nach Abschluss der laufenden Agenten alle R12-Pakete erneut auf tatsächliche
Integration prüfen. Stufen: Konzept – Algorithmus – synthetisch geprüft – in die
App integriert – über die Oberfläche erreichbar – im realistischen Nutzerablauf
geprüft – mit realen Aufnahmen geprüft – auf Echtgeräten verifiziert.

Gezielt suchen: ungenutzte Module, nicht aufgerufene Funktionen, fehlende
Oberflächen, Berechnungen ohne sichtbares Ergebnis, Messwerte ohne Speicherung,
gespeicherte Werte ohne Verlauf, Abweichungen Prüfstand/App, Funktionen nur im
Prüfmodus, abweichende Modellkonfigurationen, unvollständig angebundene
Analyseverfahren. Alle unabhängig lösbaren Lücken beheben.

## 10. Vorbereitung der realen Pixel-Prüfung

Echtgeräte-Prüfmodus vollständig für Google Pixel 10 Pro XL vorbereiten.
Geführter Ablauf: 1 Kamera-Grundfunktion, 2 Front-/Rückkamera,
3 Skelettdarstellung, 4 Kniebeugen, 5 Liegestütze, 6 Bizepscurls,
7 Ausfallschritte, 8 Schulterdrücken, 9 fehlerhafte Perspektiven,
10 Verdeckungen, 11 Trackingverlust, 12 wiederholtes Öffnen/Schließen,
13 Modellvergleich, 14 Leistungsaufnahme/Wärme soweit messbar.

Lokale Prüfung über USB und Chrome Remote Debugging vollständig vorbereiten,
einfache Schritt-für-Schritt-Anleitung mit Startskripten und lokaler
Konfiguration. Keine externe Bereitstellung, kein Tunnel ohne Freigabe.

## 11. Arbeitsweise

Parallel, getrennte Worktrees auf aktuellem Stand, vor jeder Zusammenführung
prüfen, dass nichts Neueres überschrieben wird; Wiederanlaufdatei regelmäßig
sichern; regelmäßig auf `kydon-redesign` committen und pushen.

## 12. Unabhängige Abschlussprüfung

Nach vollständiger Integration erneute unabhängige Prüfung: Fehlzählungen,
unvollständige Integration, unerreichbare Funktionen, Rechenfehler, abweichende
Prüfbedingungen; App gegen Prüfstand; behauptete Verbesserungen im produktiven
Code wirksam? Bestätigte Fehler sofort beheben, danach vollständiger Gesamttest
gegen den endgültigen Bau. Keine Tests entfernen, abschwächen, überspringen.

## 13. Abschlussbericht

Vorher-Nachher für alle bearbeiteten Bereiche: Funktionsmatrix vor/nach,
integrierte und erreichbare Kamerafunktionen, Erkennung, Precision/Recall
getrennt, Verwechslungsmatrix vor/nach, 2D/3D/adaptiv, Perspektiven, Bildraten,
Speicher, Geschwindigkeit, offene Einschränkungen, nötige reale Validierungen,
verbleibende Arbeit. Keine geschönten Angaben; synthetisch, reale Videos,
unabhängige Referenzmessungen und Echtgerät getrennt ausweisen.

## 14. Ausführung

Sofort beginnen, nicht auf technische Einzelentscheidungen warten, sofern durch
Vorgaben und reproduzierbare Messungen entscheidbar. Reine Dokumentation,
vorbereitete Architektur oder isolierter Algorithmus erfüllt den Auftrag nicht.
Ziel ist die vollständige, tatsächlich nutzbare Integration in KYDON.

## Aufteilung (Koordination)

| Paket | Inhalt | Punkte |
|---|---|---|
| R12.19a | Skelettmodul im Livepfad, 2D/räumlich/adaptiv, Tiefenrauschen, Perspektivstufen und Korrekturanweisung | 1, 2, 5 |
| R12.19b | Verwechslungen, Zustandsautomaten, Kennzahlen, neue unabhängige Prüfdaten, Dips/Latzug/Arbeitshand, Front-/Seitenregeln | 3, 4, 8 (Teil) |
| R12.19c | Tempo und Bewegungsqualität, Vorzeichen systematisch; danach Referenzwiederholungen in der Kalibrierung | 7, 6 |
| R12.19d | Pixel-Prüfung: geführter Ablauf im Prüfmodus, USB-Anleitung, Startskripte | 10 |
| R12.19e | Laufwinkel 3/7, kompakte Speicherung, Worker-Vergleich, Vorabspeicher | 8 (Rest) |
| R12.19f | Integrationsprüfung aller R12-Pakete | 9 |
| R12.19g | Unabhängige Abschlussprüfung, Gesamttest, Abschlussbericht | 12, 13 |
