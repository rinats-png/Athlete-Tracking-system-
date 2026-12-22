# Regression 22.12.: Zweig `cloud/regression-2212`

**Zwischenstand** (Zeiten in UTC). Lauf 1 ist ausgewertet, Lauf 2 läuft noch. Nichts ist damit abgenommen.

| Lauf | geprüfter Stand | Zustand |
|---|---|---|
| 1 | `87e91cd` (`cloud/integration` bei Start) | Telefon, getrennte Viewports und Desktop fertig; Tablet abgebrochen für den Stand-Wechsel; Querformat nicht gestartet |
| 2 | `ec72439` mit den Korrekturen dieses Zweigs | läuft: Telefon, getrennte Viewports, Tablet, Querformat |
| 3 | neuester `cloud/integration` | folgt nach Lauf 2 |

## Umgebung und Last

4 Kerne, 15 GB, Node 22, vorinstalliertes Chromium. Playwright mit 2 Workern, `--trace off`. Einzelwiederholungen liefen
**neben** der Suite (je 1 Worker, eigener Port), also nicht auf unbelastetem Rechner.

Prüfbau mit `npm run build` und Platzhalter-Backend (`https://abcdef.supabase.co`), Schalter wie `.env.example`
(`VITE_TRAINING_PLAN=preview`, `VITE_BILLING=off`, Wetter, Check-in-Freigabe, Umformulierung, Planzuweisung an).
`scripts/pruefbau.sh` wurde nicht verwendet. Die Schalter `off` und `on` für den Trainingsplan wurden nicht geprüft.

## Statische Prüfungen (Stand `87e91cd` und `ec72439`)

| Prüfung | Ergebnis |
|---|---|
| `npm ci` | in Ordnung |
| `npm run lint` | grün |
| `npm run security` | grün; RLS ohne Befund; `npm audit`: 4 moderate, keine ab «high» |
| `checkLocale` da, en, es, fr, nb, nl, sv | alle stimmig |
| `check:refbase` | ohne Befund (`87e91cd`: 76 Einträge; `ec72439`: 94) |
| Prüfbau | grün |

## Lauf 1 (`87e91cd`)

| Projekt | bestanden | rot | ausgelassen | Dauer |
|---|---|---|---|---|
| phone | 3650 | 7 | 19 | 64 min |
| phone-split-viewport | 6 | 0 | 1 | unter 1 min |
| desktop | 3630 | 6 | 40 | 68 min |
| tablet | nicht ausgewertet (abgebrochen) | | | |
| phone-landscape | nicht gelaufen | | | |

Die Liste der Konsole zeigt bei den `test.fail`-Fällen der Bewegungsanalyse («bekannte Grenze») ein ✘. Das sind erwartete
Ergebnisse und keine roten Fälle.

### Rote Fälle und Einordnung

| Fall | Projekte | Einordnung | Beleg | Stand |
|---|---|---|---|---|
| `handover.spec.ts` (2 Fälle) | phone | Prüffallfehler | Testbestand ohne `deletions`, seit Bestand 51 Pflicht | behoben; einzeln grün |
| `r12Performance.spec.ts:159` | phone, desktop | Prüffallfehler | Grenze der Bewegungseinträge ist seit Bestand 51 `200 × MERGE_ROOM`; die App kürzt weiter auf 200 | behoben; einzeln grün |
| `pixelAblauf.spec.ts:242` | phone, desktop | Prüfwerkzeug, sporadisch | Sprache wurde vor dem App-Start gesetzt und wieder mit Englisch überschrieben (Seitentext im Fehlerfall ausgelesen) | behoben in `scripts/pixel/lib/ablauf.mjs`; 6 von 6 grün |
| `r12-ablauf-rest.spec.ts:188` | desktop | Prüffallfehler | ab 1024 px ist der Profil-Eintrag der Kopfzeile ausgeblendet und hat keinen zugänglichen Namen | behoben; auf desktop einzeln grün |
| `r12BandWorker.spec.ts:96` | phone, desktop | Umgebung (Platzhalter-Backend) | CSP aus `public/_headers` erlaubt nur die echte Backend-Herkunft. Gegenprobe mit vorübergehend ergänzter Platzhalter-Herkunft: grün; Datei zurückgesetzt | kein Produktfehler; unverändert, bleibt mit Platzhalter-Bau rot |
| `advantage.spec.ts:65` | phone, desktop | Folge einer Produktänderung | einzeln rot; grün auf `ae006b9`, rot ab `503bded`, also seit der Rücknahme der Altvergleiche (`2ac2089`) | **offen**, siehe unten |
| `r12Belastung.spec.ts:543` (Videoanalyse) | phone, desktop | **offen** | JS-Objekte wachsen um rund 13,5 KB je Zyklus (Schwelle 10 KB); auf phone einzeln wiederholt, aber neben der laufenden Suite | weder Leck noch Last belegt; Wiederholung ohne Nebenlast folgt |

**`advantage.spec.ts:65`:** Im Demobestand entsteht keine Rangfolge der Anforderungslücke mehr, weil dem Demo-Athleten die
belegten Referenzen fehlen. Die Werte sind zu Recht zurückgezogen (keine Referenz ohne Quelle). Offen ist, ob der
Demobestand angepasst wird oder die Demo diese Fläche ohne Rangfolge zeigt. Der Kommentar in `src/data/demoSeed.ts`
(«sieben ihrer Tests haben eine Referenz») stimmt nicht mehr.

### Ausgelassen

| Grund | phone | desktop |
|---|---|---|
| `authz-live` ohne lokalen Teststack und zwei Testkonten (**nicht bestanden**) | 6 | 6 |
| Firefox und WebKit nicht installiert | 4 | 4 |
| fehlende Messdateien, Datenbereiche oder ausdrücklich zu setzende Schalter | 6 | 5 |
| gilt auf dieser Breite oder in diesem Bau nicht | 3 | 25 |
| **Summe** | **19** | **40** |

`phone-split-viewport`: 1 Fall, weil synthetische Klicks bei getrennten Viewports nicht aussagekräftig sind.

## Nicht gelaufen

- `playwright.auslieferung.config.ts`: eigene Konfiguration, braucht die echte Backend-Herkunft in den Kopfzeilen.
- `tests/real/` (seit `ec72439`): braucht einen lokalen Supabase-Stack; hier nicht geprüft. Mock-Läufe belegen die Synchronisation nicht.
- `playwright.mockups.config.ts`: Bildschirmaufnahmen, keine Prüfung.
- Firefox, WebKit.

## Änderungen dieses Zweigs

- `tests/handover.spec.ts`, `tests/r12Performance.spec.ts`, `tests/r12-ablauf-rest.spec.ts`
- `scripts/pixel/lib/ablauf.mjs`

`src/lib/supabase` und `src/domain/sync*` wurden nicht geändert.

## Beobachtung

Der Speicherfall in `r12Performance` misst 200 Hantelweg-Einträge (unter einem Zehntel der Quote). Zulässig sind nach dem
Zusammenführen 600; das wäre rechnerisch rund das Dreifache und ist nicht eigens geprüft.
