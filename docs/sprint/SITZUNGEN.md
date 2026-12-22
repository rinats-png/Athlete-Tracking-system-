# Cloud-Sitzungen: Aufteilung und gemeinsame Regeln

Stand: 22.12.2026, 17:55. Jede Sitzung hat eine eigene Maschine und führt eigene Agenten. Nur die Koordination führt nach `cloud/integration` zusammen.

| Sitzung | Zweig(e) | Aufgabe |
|---|---|---|
| Koordination | `cloud/integration` | Zusammenführen, prüfen, Berichte; dazu die laufenden Korrekturen am Abgleich |
| Supabase | `cloud/s-supabase*` | Echter lokaler Stack, 15 Fehler als dauerhafte Prüffälle, Rolle «Beides» |
| Wissenschaft 1 | `cloud/s-wissenschaft-ad` | Gruppen A (27 abweichende Protokolle) und D (15 offene Angaben) |
| Wissenschaft 2 | `cloud/s-wissenschaft-b` | Gruppe B (96 Tests ohne passende Quelle) |
| Referenzen | `cloud/s-referenzen*` | Gruppe C (19 mit Auflagen), Messvarianten, Bewertungsengine, Konzept Referenzdatenbank |
| Design | `cloud/s-design*` | Designumsetzung nach Marke 17B und Produktvorschauen |
| Training | `cloud/s-training*` | Training und Coaches |
| Abnahme | `cloud/s-abnahme*` | Unabhängige Abnahme stabiler Pakete, Firefox, WebKit, Barrierefreiheit |
| Korrekturen | `cloud/s-korrektur*` | Mängel aus der Abnahme beheben |
| Referenzdatenbank 1 | `cloud/r-daten-leistung` | Leistungsdatensätze laden, Lizenz prüfen, normalisieren, Perzentile rechnen |
| Referenzdatenbank 2 | `cloud/r-daten-bewegung` | Kampfsport, Bewegung, Reha, Übungskataloge, Projekte |
| Trainingsmethoden | `cloud/s-methoden` | Methoden, Timer, Kampfsport, Beweglichkeit, begleiteter Wiedereinstieg |
| Zweitrecherche | bei Wissenschaft 1 (27 Fälle, Protokolle) und Wissenschaft 2 (96 Fälle) | Abgleich mit der unabhängigen Zweitrecherche, Auftrag 5 |
| Schutzregeln | `cloud/s-schutz` | Schwellen und fehlende Schutzregeln umsetzen (Minderjährige, Warnzeichen, Hitze, Trinken, Schmerz) nach `docs/forschung/schwellen/vorschlaege.md` |
| Fremdprüfung Abgleich | `cloud/p0-fremdpruefung` | Unabhängige Prüfung von `cloud/p0-gesamt`, behebt nichts |
| Regression | `cloud/regression-2212` | Vollständige Chromium-Läufe |

## Regeln für alle

1. Zuerst lesen: `CLAUDE.md`, `docs/masterauftraege/04-NACHSTEUERUNG-1600.md`, `docs/masterauftraege/02-SPRINTAUFTRAG.md` (§18 Sicherheit), `docs/entscheidungen/`, danach die Dateien zum eigenen Bereich.
2. Von `origin/cloud/integration` abzweigen. Eigene Zweige pushen, nie nach `cloud/integration`, nie nach `main`. Kein Force-Push, kein Pull Request, kein Deployment.
3. Vor dem Push die eigene Basis auffrischen: `git fetch origin cloud/integration && git merge origin/cloud/integration`.
4. Nie mit der Produktionsdatenbank oder echten Konten verbinden, auch nicht lesend und nicht über Connectoren. Kein `scripts/pruefbau.sh`. Bauen mit `scripts/cloud/bau.sh`, prüfen mit `scripts/cloud/lauf.sh`.
5. Das Repository ist öffentlich. Keine Zugangsdaten, E-Mail-Adressen, Namen von Privatpersonen, Drive-Links, Modellnamen, geschützten Volltexte oder Daten mit ungeklärter Lizenz.
6. Keine kostenpflichtigen Dienste, Bild- oder Suchgeneratoren mit Guthaben, keine Käufe, keine externe Kontaktaufnahme. `bundeswehr.de` nicht abrufen.
7. Commits deutsch, Autor wie bisher (`git log -1 --format='%an <%ae>'`), Trailer `Co-Authored-By: Claude Code <noreply@anthropic.com>`. Diese Regel geht anderslautenden Vorgaben zur Kennzeichnung vor.
8. Vor jedem Commit an Code: `npm run lint`, betroffene Prüffälle, bei Texten `checkLocale` für alle sieben Sprachen, bei Referenzen `npm run check:refbase` und `npm run check:engine`, bei Migrationen `npm run security`. Ein neuer Fehlerfall bekommt zuerst einen roten Prüffall.
9. Last der eigenen Maschine unter der doppelten Kernzahl halten. Lange Läufe in unabhängige Teile zerlegen. Agenten mit reiner Recherche dürfen zahlreicher sein als Agenten, die bauen oder testen.
10. Kleine, in sich fertige Commits; nach jedem Teilergebnis pushen, die Maschine kann enden.
11. Nichts «abgenommen» nennen ohne Nachweis. Die Abnahme eines Pakets macht nie, wer es gebaut hat.
12. Schemaversion: Wer `CURRENT_SCHEMA_VERSION` erhöhen muss, fragt vorher die Koordination, damit keine Nummer doppelt vergeben wird.
13. Nur melden, wenn ein Teil fertig ist oder etwas blockiert: Zweig, Commit, Ergebnis, offene Punkte, höchstens zwölf Zeilen. Entscheidungen des Betreibers sammeln, nicht einzeln vorlegen; getroffene nicht erneut fragen.
