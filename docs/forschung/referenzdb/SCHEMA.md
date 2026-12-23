# Schema der Referenzdatenbank

Gilt für beide Arbeitsbereiche. Leistungsdaten: `verzeichnis.json`. Bewegung, Kampfsport, Reha und Übungen: `verzeichnis-bewegung.json`. Gruppenwerte: `werte/<id>.json`.
Rohdaten, Namen, Geburtsdaten, Kennungen und Links zum Forschungspaket stehen in keiner dieser Dateien.

## Verzeichnis

`{ "schema": 1, "stand": "JJJJ-MM-TT", "eintraege": [ … ] }`

| Feld | Inhalt |
|---|---|
| `id` | Kleinbuchstaben, Ziffern, Bindestrich; eindeutig über beide Verzeichnisse; im zweiten Verzeichnis mit Präfix `bw-` |
| `titel` | Name des Datensatzes oder Projekts |
| `paket_nr` | Zeile 1–107 der übergebenen Projektliste, sonst `null` (eigener Fund) |
| `feld` | Sachgebiet |
| `art` | `datensatz`, `supplement`, `code`, `rangliste`, `publikation`, `dienst` |
| `quelle` | Urheber und Jahr des Datensatzes in Kurzform |
| `doi`, `url` | Fundstelle beim Herausgeber |
| `version` | Version oder Stand, `null` wenn nicht angegeben |
| `abruf` | Datum des Abrufs |
| `lizenz` | SPDX-Kennung (`CC-BY-4.0`, `CC0-1.0` …), `gemeinfrei`, `ungeklaert` oder `vorbehalt` |
| `lizenz_fundstelle` | wo die Lizenz am Original steht |
| `lizenz_urteil` | `frei`, `ausgeschlossen`, `ungeklaert` |
| `dateien` | Liste `{ name, url, bytes, sha256 }` der tatsächlich geladenen Dateien |
| `zeilen` | Datenzeilen der Quelle, `null` wenn nicht geladen |
| `personen` | unterscheidbare Personen, `null` wenn nicht feststellbar |
| `messungen_verwertbar` | Messungen nach allen Ausschlüssen, 0 wenn keine |
| `entscheidung` | `verwendet`, `geladen_nicht_verwendet`, `lizenz_ausgeschlossen`, `fachlich_ausgeschlossen`, `keine_daten`, `nicht_erreichbar`, `betreiber`, `offen` |
| `grund` | ein bis zwei Sätze |
| `tests` | betroffene Test-IDs aus dem Katalog |
| `werte` | Dateinamen unter `werte/` |
| `geprueft_von` | `ki_einfach`, `ki_doppelt`, `ki_doppelt_und_unabhaengig` – nie «menschlich» |

`lizenz_urteil: frei` bezieht sich auf die nutzbaren Daten und heisst: Sie dürfen mit Quellenangabe in die App. Copyleft (GPL, AGPL, LGPL, EPL) heisst nie `frei`, sondern `ausgeschlossen`; eine Softwarelizenz sagt nichts über beiliegende Messdaten. Bei Code ohne Messdaten heisst `frei` nur, dass die Softwarelizenz (MIT, BSD, Apache) die Übernahme erlaubt.
`betreiber` heisst: braucht eine Unterschrift, ein Konto oder eine Vereinbarung, die nur der Betreiber abschliessen kann.
Zähler werden aus den Verzeichnissen berechnet. Zeilen, Personen, Messungen, Gruppen und Tests sind verschiedene Dinge und werden nie addiert.

## Gruppenwerte

`{ "schema": 1, "datensatz": "<id>", "art": "empirisch|modelliert|publiziert", "zuschreibung": "…", "lizenz": "…", "auswahl": "…", "plan": "STATISTIKPLAN.md Fassung 1", "ausschluesse": [ { "grund": "…", "zeilen": 0 } ], "gruppen": [ … ] }`

`auswahl` ist ein Satz zur Auswahlverzerrung, den ein Athlet versteht.

| Feld je Gruppe | Inhalt |
|---|---|
| `test` | Test-ID oder `null`, wenn kein KYDON-Test passt |
| `passung` | `direkt`, `variante`, `wettkampffeld`, `nicht` |
| `bedingungen` | was beim Nutzer erfüllt sein muss, als Liste von Sätzen |
| `kennzahl`, `einheit`, `besser` | `besser`: `hoch` oder `niedrig` |
| `geschlecht` | `m`, `w`, `alle` |
| `alter_von`, `alter_bis` | vollendete Jahre einschliesslich, `null` wenn nicht getrennt |
| `merkmale` | weitere Trennungen, z. B. `{ "sport": "handball" }` |
| `n`, `n_art` | Zahl und `personen` oder `messungen` |
| `p5` … `p95` | Perzentile des Rohwerts, `null` unter der Mindestzahl |
| `ki95` | je vorhandenem Perzentil `[unten, oben]`, nur bei `empirisch` |
| `hausvorschlag` | nur bei `empirisch` und `modelliert`, höchste erlaubte Darstellung nach Zahl der Personen (Betreiber, 22.12.2026): `keine` (unter 30), `orientierung` (30–49), `median` (50–119), `quartile` (120–199), `p10p90` (200–399), `p5p95` (ab 400) |
| `orientierung` | nur bei 30–49 Personen: `{ "median": …, "ki95": [unten, oben] }`. Mittelpunkt der Gruppe mit Hinweis auf die kleine Stichprobe, ohne Note, Ampel oder Rang. `p50` bleibt `null` |
| `publiziert_zeigen` | nur bei `publiziert`, statt `hausvorschlag`. Schwellen nach dem Betreiberentscheid vom 22.12.2026: `keine`; `orientierung` ab 30 (Angabe zur Gruppe ohne Note, Ampel und Rang, unter 50 Personen mit Hinweis auf die kleine Stichprobe); `median` ab 50 (Median und relative Abweichung); `quartile` ab 120; `p10p90` ab 200; `p5p95` ab 400. Gezeigt wird höchstens das, auch wenn mehr Perzentile gefüllt sind. Aus fachlichen Gründen darf die Angabe tiefer liegen, nie höher. Ein von der Quelle gedruckter Median steht auch bei 30–49 Personen in `p50`; gezeigt wird er dort nur als Orientierung. Fehlt das Feld, wird nichts gezeigt |
| `zeigen_alter` | nur bei `publiziert`: `[von, bis]` in vollendeten Jahren, `null` = offen. Unsere Grenze für die Anzeige, nicht die Altersspanne der Quelle; ausserhalb nichts zeigen. Pflicht, wenn von `alter_von` und `alter_bis` nur eines gesetzt ist. Bei `empirisch` braucht jede gezeigte Gruppe beide Altersgrenzen |
| `beobachtungswert` | nur `true`, Pflicht bei jeder Gruppe, deren Test in `src/data/observations.ts` steht. Dann **nichts zeigen**, auch wenn `publiziert_zeigen` oder `hausvorschlag` mehr erlaubt: Diese Felder halten nur die fachliche Stufe fest. Seit dem 23.12.2026 ist höchstens eine Orientierung (Auswertungsart C) möglich, Bedingungen in [BEOBACHTUNGSWERTE-ART-C.md](BEOBACHTUNGSWERTE-ART-C.md) |
| `groesse_erlaubt` | nur unter `wartend/`: die Stufe, die allein nach der Personenzahl möglich wäre. Zeigt nichts an |
| `zusammengerechnet` | nur wenn wir n, Mittel und SD aus zwei Teilgruppen derselben Quelle zusammengerechnet haben: Liste der gedruckten Teilgruppen. Die Anzeige muss das nennen |
| `zurueck_grund` | `null`: nach der unabhängigen Prüfung übergeben. Sonst der Grund, warum die Gruppe nicht angezeigt werden soll |
| `mittel`, `sd` | nur bei `publiziert`, wenn die Quelle keine Perzentile nennt; `p5` … `p95` bleiben dann `null` und werden nie daraus berechnet |
| `weitere_perzentile` | nur bei `publiziert`: gedruckte Perzentile ausserhalb der festen Felder, z. B. `{ "30": …, "70": … }` |
| `fundstelle`, `lesestand` | nur bei `publiziert`: Tabelle oder Seite; `eins` oder `zwei` unabhängige Lesungen |

Modellierte Tabellen verwenden statt `p5` … `p95` das Feld `perzentile` (`{ "1": …, "99": … }`) und `perzentil_richtung` (`hoch_ist_besser` oder `rohwert`).
