# Koordination der Cloud-Sitzungen

Nur Auftragsliste, Prüflauf-Verzeichnis, Übergaben. Kein Produktcode, nie zusammenführen. Öffentlich: keine Geheimnisse,
keine personenbezogenen Angaben, keine Modellnamen ausser den Stufen unten.

## Zuständigkeit ab 24.12.2026

**Eine zentrale Sitzung** leitet und bearbeitet KYDON: session_01CYuuHi9uoLNgZL5VZnQQVm. Keine weiteren Chats oder
Cloud-Sitzungen; Parallelarbeit nur als interne Unteraufträge dieser Sitzung in eigenen Arbeitsbäumen. Frühere Sitzungen
nehmen keine Aufträge mehr an und vergeben keine; sie sichern ihren Stand und stellen die Arbeit ein.

```bash
git fetch -q origin cloud/koordination && git show FETCH_HEAD:koord.mjs > <arbeitsordner>/koord.mjs
node koord.mjs liste | nimm <ID> "<Sitzung>" | puls <ID> "<Sitzung>" "<Ergebnis>" [status] [commit]
node koord.mjs uebergabe <ID> "<Sitzung>" <datei.md> | bau <ordner> | lauf <log> <port> <bau> <sek> <arbeiter> <projekt> <tests> | log <datei>
```

## Arbeitsregeln (verbindlich)

1. Ziel: wenig Verbrauch je geprüftem und integriertem Paket. Qualität, Umfang und Prüfungen bleiben.
2. Je Datei ein Schreiber (`nimm`). Unabhängige Prüfer lesen oder nutzen eigene Testdateien, ohne vorgegebenes Ergebnis.
3. Ohne Modell, was ein Skript kann: Listen, Diffs, Filter, Zählungen, Läufe. Kleine Teilaufgaben mit Soll: Haiku.
   Umsetzung, Integration, Recherche, Tests: Sonnet. Konkurrierende Daten, ungeklärte Architektur, widersprüchliche
   Studien, riskante Endprüfung: Opus; ebenso nach zwei erfolglosen Versuchen, danach zurück.
4. Nur betroffene Symbole, Aufrufer, Fälle und Ausschnitte lesen. Lange Ausgaben in Dateien; zuerst `log`. Exitcodes,
   Abbrüche, Übersprungenes und Warnungen nie wegfiltern.
5. Aufgaben und Antworten knapp: ID, Ergebnis, Änderung, Nachweis, Rest, Beleg. Routine unter 120 Wörtern.
6. Keine Warteschleifen mit Modellaufrufen: Läufe im Hintergrund, `puls` nur bei neuem Ergebnis.
7. Erst betroffene Fälle, voller Lauf nur auf Integrationsständen; gleiche Läufe wiederverwenden.
8. 20 min ohne Fortschritt: Ursache prüfen. 90 min: Zuschnitt prüfen. 3 Verdichtungen: Übergabe vorbereiten (unter 250
   Wörter: Ziel, SHA, Diff, Reproduktion, Befund, Verworfenes, nächster Schritt); 5: am sicheren Stand rotieren.
9. Nichts global installieren, kein neues Werkzeug ohne Prüfung; Katalog: WERKZEUGE.md, nur bei Bedarf.
