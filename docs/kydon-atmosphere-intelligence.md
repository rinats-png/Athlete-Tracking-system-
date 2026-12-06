# ATMOSPHERE – Diagnose und Intelligence

## Messwerte und Vergleich

Die Qualitätsprüfung markiert viele Wiederholungen nur bei einer daraus berechneten 1RM-Schätzung unter dokumentierter Last. Bei direkten Wiederholungstests wie Klimmzügen und Liegestützen mit Handlösen ist die Zahl selbst das Ergebnis. Der Beep-Test zeigt die tatsächlich erreichte Stufe. Die VO₂max-Schätzung setzt dokumentiertes Alter voraus. Frühere Schätzungen ohne Altersangabe werden in Ergebnis, Listen und Referenzbewertung ausgeblendet. Exportierte Rohdaten und gespeicherte Werte bleiben für die Nachvollziehbarkeit erhalten.

Ergebnisdetail, Verlauf, Jahresauswertung, Terminvergleich, Hinweise, Trainerbericht und Fragen verwenden dieselbe Vergleichsgruppe. Bei gerätegebundenen Tests gehören nur Messungen mit passender Gerätekennung in diese Gruppe. Bei dokumentierten Unterschieden in Methode oder Untergrund werden die Reihen getrennt. Das Ergebnis enthält den Rohwert auch bei einem Wechsel und nennt den Grund für die eingeschränkte Auswertung. Der Messfehler stammt aus der Vergleichsgruppe. Ein historisches Ergebnis verwendet nur Daten bis zur betreffenden Messung.

Im Zielverlauf vergleicht KYDON den Ausgangswert mit dem aktuellen vergleichbaren Wert. Im direkten Ergebnisvergleich ist der Bezugspunkt die vorherige vergleichbare Messung. Explizite Testziele und gemessene Kerntests der gewählten Disziplinen erscheinen nebeneinander. Die Gegenläufigkeit wird erst hervorgehoben, wenn eine Verbesserung und eine wiederholte negative Auffälligkeit durch die vorhandenen Regeln gedeckt sind. Die Karte nennt Messmethode, Ausgangswert, Unsicherheit und einen vorhandenen Retest-Termin soweit verfügbar. Die Aktionen führen zu Testprotokoll, Retest oder Verlauf. Ein Training wird aufgrund einer solchen Karte nicht geändert.

Die Bewegungsbilanz fasst protokollierte Arbeitssätze über sieben oder 28 Tage zusammen. Die Übungsbibliothek liefert Bewegungsmuster und Kategorien. Der Übungskatalog liefert zuordenbare Primärmuskeln. Unbekannte Zuordnungen bleiben sichtbar. Wiederholungen, Zeit, Strecke und externe Last je Wiederholung sind separate Summen. Planwerte berücksichtigen datierte vorhandene Sätze mit dokumentierter Anzahl. Bei mehreren Bewegungsmustern erscheint eine Übung in jeder zutreffenden Gruppe. Die Bilanz beschreibt Aufzeichnungen und Planumfang.

## Antwortvertrag und vorhandene Freigabe

Die Fakten für Verlauf und Wochenreview werden lokal berechnet. Der versionierte Vertrag `kydon-fact-order/1` ermöglicht dem bereits vorhandenen optionalen Modellaufruf eine vollständige Reihenfolge aus gebundenen Aussage-IDs. Client und Edge prüfen Version, Form und exakte Menge. Für jede ID verwendet der Client seine eigene, lokalisierte Vorlage mit unveränderlichen Fakten. Zahlen samt Vorzeichen, Einheiten, Vergleichsrichtung, Unsicherheit und Beleg bleiben damit gebunden. Ein unbekannter Bezeichner, Auslassungen, Dubletten oder zusätzliche Antwortfelder fallen auf die vorhandene Textdarstellung zurück. Antworttext von älteren Edge-Versionen wird im neuen Client ebenfalls verworfen. Die bestehende Freigabe für eigene Daten, Nutzungsgrenze und Opt-in-Grenze bleibt Voraussetzung. Der Entwicklungszweig verwendet bestehende Serververträge und hat keine externe Anfrage ausgelöst oder ausgerollt.

Der bisherige Zahlenwächter bleibt als kleine Hilfsfunktion für historische Tests dokumentiert. Er kann frei formulierte Bedeutungen nicht zuverlässig prüfen. Der neue Client nutzt ihn nicht als Freigabe der Anzeige.

## Vorschlag für eine spätere fachliche Freigabe

- Ein Modell könnte ein freies Nutzerziel in bekannte Disziplin-, Ziel-, Zeit- und Gerätefelder übersetzen. Die Vorschau zeigt alle Felder vor der Übernahme und springt bei Mehrdeutigkeit in die lokale Auswahl. Die Bestätigung schreibt dieselben validierten Felder wie das Formular.
- Bei der Auswahl von Tests, Übungen und Plänen könnte das Modell vorhandene Kandidaten erklären oder gezielte Rückfragen zu fehlenden Angaben stellen. Der Regelkern stellt Kandidaten, Ausschlüsse, verfügbare Evidenz, erlaubte Aktionen und Mengen bereit. Die Oberfläche bindet Aussagen an diese IDs und verwendet lokale Vorlagen.
- Eine Planänderung kann als prüfbarer Unterschied mit Anlass, fachlicher Quelle und geplantem Retest erscheinen. Ein expliziter Schritt des Nutzers oder Trainers übernimmt den Vorschlag. Die Entscheidung bleibt nachvollziehbar und kann korrigiert werden.
- Für jede Erweiterung sind die Rolle des Modells, der zulässige Datenumfang und die konkreten Regeln vor der Aktivierung zu prüfen. Ausfall, Einwilligung und Monatsbudget werden mit synthetischen Fällen geprüft. Für medizinische Bewertungen, neue Trainingsdosierungen und Wettkampfprognosen gelten die bestehenden fachlichen Grenzen.

## Verifikation

Der fokussierte Playwright-Lauf `atmosphereIntelligence`, `change`, `insightEngine`, `analytics`, `ask`, `derive`, `phrase`, `reaktionMessfehler` und `scoring` bestand 233 Fachlogikprüfungen. Geprüft sind unter anderem echte Wiederholungszahlen, fehlendes Alter, ein Gerätewechsel zwischen zwei Messreihen, der positive Kontrollfall einer bestätigten wiederholten Auffälligkeit, gegenläufige Zielentwicklungen und die Ablehnung ungültiger Modelleingaben in acht Sprachen. In zwei zusätzlichen Browserprüfungen am lokalen Build zeigten Ergebnis und Fragen denselben Befund mit Rohwert und fehlender Vergleichsbasis. Der Wechsel in den Offlinebetrieb erfolgte nach dem Laden der Fragenseite. Die unabhängigen Browserprüfungen der übrigen Hauptwege werden im zentralen Abnahmebericht aufgeführt.
