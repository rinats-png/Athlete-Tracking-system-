# Regression 22.12.: Zweig `cloud/regression-2212`

**Stand 22.12., nach Lauf 4.** Grundlage ist Lauf 4 (phone, ganze Suite auf `2df30430`) und eine gezielte Nachprüfung auf
`754a089a`. Nichts ist damit abgenommen.

| Lauf | geprüfter Stand | Zustand |
|---|---|---|
| 1 | `87e91cd` | phone, getrennte Viewports, desktop fertig |
| 2 | `ec72439` mit den Korrekturen dieses Zweigs | phone fertig |
| 3 | `54f13c3` | phone und getrennte Viewports fertig; desktop nach 1204 Fällen (0 rot) abgebrochen; tablet und Querformat nicht gelaufen |
| P0 | `454a270f` (`cloud/p0-gesamt`), phone, 72 Dateien | 900 bestanden, 8 rot, 6 ausgelassen |
| 4 | `2df30430` (`cloud/integration`), phone | 4813 bestanden, 6 rot, 19 ausgelassen (118 min) |

## Lauf 4 (`2df30430`), phone: 4813 bestanden, 6 rot, 19 ausgelassen

Statisch auf `2df30430` und auf `754a089a`: lint, security, Referenzbasis und Prüfbau grün; sieben Sprachdateien grün
(`check:refquellen` und `check:monatslauf` auf `2df30430` ebenfalls grün, auf `754a089a` nicht wiederholt).

| Fall | Einordnung | Stand |
|---|---|---|
| `sync-konflikte.spec.ts:99` (local) | Last: einzeln grün | nichts zu tun |
| `abnahme-a11y.spec.ts:1030` | veraltete Fehlererwartung (Kontrast A14-15 ist behoben) | auf `754a089a` schon entfernt |
| `security.spec.ts:147` | Projektregel verletzt: drei Quellenlinks ohne `noopener` | behoben (`56e97492`); grün |
| `umbau-w3-nav.spec.ts:127` («Laufen») | Produktfehler aus der Sportsuche (A01): das zusätzliche Wort «laufen» stand im Testnamen und hob Lauftests in der Rangfolge vor die Sportarten | behoben (`56e97492`): Wort steht im Begleittext; grün, Lauftests werden weiter gefunden |
| `umbau-maengel.spec.ts:240` (M7) | bekannt, liegt bei den Referenzen | **offen** |
| `r12BandWorker.spec.ts:96` | Umgebung (Platzhalter-Backend, CSP) | unverändert |

Nachprüfung auf `754a089a` mit den zwei Korrekturen (alle seit `2df30430` geänderten Prüfdateien und die betroffenen):
1127 bestanden, 2 rot. Rot sind M7 (wie oben) und `abnahme-a11y.spec.ts:1059` (Suchfeld, A14-13): der Fall war noch als
erwarteter Fehler markiert, der Mangel ist aber behoben (5 von 5 Wiederholungen bestanden). Die Markierung ist entfernt,
die Erwartung selbst unverändert.

## Lauf P0 (`454a270f`): 900 bestanden, 8 rot, 6 ausgelassen

Vier rote Fälle aus der Synchronisation (`sync-abmelden:463`, `sync-besitz:386`, `sync-konflikte:99`, `:212`) waren
Zeitüberschreitungen unter Last, einzeln alle grün. Die übrigen vier sind alte Befunde (`security:147`,
`umbau-coach-reste:86`, `r12BandWorker:96`). Die sechs ausgelassenen brauchen ein echtes Backend. Die Läufe nutzen den
Mock-Server; für die Abnahme der Synchronisation genügt das nicht.

## Lauf 3 (`54f13c3`), phone: 3912 bestanden, 17 rot, 19 ausgelassen (91 min)

Vergleich gegen Lauf 1 (`87e91cd`: 3650 / 7 / 19, 3676 Fälle). Zuordnung durch Einzelläufe auf `5b2f604`, `f4b3875`, `b76c2b1`.

| Fall | neu durch | Einordnung | Stand |
|---|---|---|---|
| `a11y-axe` (8 Fälle, hell) | `609b11a` (Design 17B, `fdecc9a`) | **echter Fehler**: Kontrast, Karte «Nächster Test» | behoben; 2 der 8 Fälle am neuen Bau grün |
| `security.spec.ts:147` | `581bd2b` (gestufte Bewertung) | Projektregel verletzt: Literaturlink ohne `noopener` (`noreferrer` allein schützt im Browser bereits) | behoben; grün |
| `fuelNav.spec.ts:28` | `609b11a` (Leiste mit vier Bereichen) | Prüffall veraltet | behoben; grün |
| `planTorAblauf.spec.ts:82`, `:141` | `b76c2b1` (Messvarianten) | Prüffall veraltet: Griffkraft mit 18/19 Jahren ist nur noch Orientierung, die Lücke des Testbestands entsteht nicht mehr | **offen**: Testbestand braucht eine andere belegte Referenz |
| `umbau-coach-reste.spec.ts:86` | `b76c2b1` | wie oben: kein Referenzstempel | **offen** |
| `umbau-maengel.spec.ts:240` (M7) | `b76c2b1` | wie oben: keine Zielstufe | **offen** |
| `loading.spec.ts:48`, `:61` | `5f128ea` (Netz wird ohne eingeordnete Achse nicht gezeichnet), zusammen mit dem Demobestand ohne belegte Achse | Prüffall bzw. Demobestand veraltet | **offen** |
| `r12BandWorker.spec.ts:96` | schon in Lauf 1 | Umgebung (Platzhalter-Backend) | unverändert |

Die Einordnung «veraltet» bei `b76c2b1` stützt sich auf die Zusammenführungsnachricht («Griffkraft-Referenzen an die
Körperhaltung gebunden, 18–19 Orientierung») und den Zuschnitt der Testbestände; fachlich gegengeprüft ist sie nicht.

Aus Lauf 1 auf `54f13c3` grün: `advantage:65`, `handover`, `r12Performance`, `r12Belastung`, Pixel-Ablauf. Die vorab
gemeldeten Fälle `umbau-maengel:307`, `:354` und `calendarFeed:216` waren in diesem Lauf nicht rot.

## Speichertrend `r12Belastung.spec.ts:543`: geklärt, kein Leck

Einzellauf auf `54f13c3` ohne Nebenlast: JS-Objekte +0,48 KB je Zyklus (Schwelle 10 KB), ab Zyklus 11 flach
(6268 bis 6276 KB), grün. Die roten Werte aus Lauf 1 (13,5 KB) entstanden unter Last. Auch in Lauf 2 war der Fall grün.

## Lauf 2 (`ec72439`), phone: 3792 bestanden, 5 rot, 19 ausgelassen (71 min)

| Fall | Einordnung |
|---|---|
| `advantage.spec.ts:65` | bekannt aus Lauf 1; laut Koordination in `64d1407` behoben, Lauf 3 bestätigt das noch |
| `r12BandWorker.spec.ts:96` | Umgebung (Platzhalter-Backend), siehe unten |
| `loading.spec.ts:48` und `:61` | neu gegenüber Lauf 1; Diagramm «Leistungsprofil» fehlt; Ursache offen, Vergleich mit Lauf 3 folgt |
| `umbau-w3-nav.spec.ts:310` | neu gegenüber Lauf 1; `/plan/frei/neu` nicht rechtzeitig sichtbar; Ursache offen |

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
| `r12Belastung.spec.ts:543` (Videoanalyse) | phone, desktop | Last (siehe oben geklärt) | JS-Objekte wachsen um rund 13,5 KB je Zyklus (Schwelle 10 KB); auf phone einzeln wiederholt, aber neben der laufenden Suite | Einzellauf ohne Nebenlast grün |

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
- `tests/fuelNav.spec.ts`
- `src/components/signature/NextTestCard.tsx` (volle Deckkraft des Begründungstextes), `src/features/shared/DevelopmentBlock.tsx` (`noopener`)

`src/lib/supabase` und `src/domain/sync*` wurden nicht geändert.

## Beobachtung

Der Speicherfall in `r12Performance` misst 200 Hantelweg-Einträge (unter einem Zehntel der Quote). Zulässig sind nach dem
Zusammenführen 600; das wäre rechnerisch rund das Dreifache und ist nicht eigens geprüft.

## Ladezeit vor und nach der Aufteilung des Startpakets

Gemessen direkt um die Zusammenführung `c14adfb7` (vorher `94cd7fa1`), gegengeprüft mit `e1700171` und `754a089a`
(gleiche Werte). Chromium, Telefonformat, CPU 4-fach gedrosselt, Netz 150 ms Verzögerung und 1,6 Mbit/s, Service Worker
gesperrt, Browser-Cache vor jeder Runde geleert (also erster Besuch), Demobestand, Median aus 5 Runden.
Zeit bis die Überschrift des Bildschirms steht.

| Weg | vorher | nachher | Unterschied |
|---|---|---|---|
| Kaltstart `/` | 3063 ms | 4896 ms | **+1833 ms** |
| Wechsel `/diagnostik` | 48 ms | 376 ms | **+328 ms** |
| Wechsel `/plan` | 719 ms | 842 ms | +123 ms |
| Wechsel `/profil` | 1137 ms | 1205 ms | +68 ms (auf `754a089a`: 1141 ms) |
| Wechsel `/tests/grip_strength/details` | 776 ms | 839 ms | +63 ms |
| Wechsel `/suche`, `/verlauf`, `/team` | 545 / 747 / 101 ms | 577 / 770 / 106 ms | +5 bis +32 ms |

Das Startpaket ist nur von 445 auf 405 KB (gzip) geschrumpft. Die Startseite wird seither selbst nachgeladen; die
Verzögerung beim Start kommt vermutlich daher, dass dieses Teilpaket und der Zusatzteil des Wörterbuchs erst nach dem
Startpaket angefordert werden. Diese Ursache ist nicht einzeln nachgemessen. Nicht gemessen: Folgebesuche mit aktivem
Service Worker, dort liegen die Teilpakete im Cache und der Netzanteil entfällt. Nichts umgebaut.

## Lauf 4, Desktop (Stand 990fa669)

Vollständiger Durchlauf `desktop`, 2 Worker, 1,8 h: **4996 bestanden, 9 rot, 63 ausgelassen**.

| Fall | Einordnung | Stand |
|---|---|---|
| `abnahme-a11y` «axe vor dem Tor» (dark) | Produktfehler: Fliesstext im Einstieg liegt ab breiten Fenstern über dem Bergfoto, gemessen 4,27:1 statt 4,5:1 | behoben (`text-ink` statt `text-ink-secondary` in `OnboardingFlow.tsx`) |
| `abnahme-a11y:977` und `:987` (A14-6, A14-7) | Prüffallfehler: die erwarteten Fehlschläge treten nur auf schmalen Bildschirmen auf | behoben (Erwartung an Breite unter 700 px gebunden) |
| `abnahme-schutzregeln:148` (A17-1) | überholter Vermerk, der Mangel ist im Produkt behoben (auch auf `phone`) | Vermerk entfernt, Erwartung unverändert |
| `mobile-tablet:47` | Prüffallfehler: misst, bevor der nachgeladene Startbildschirm steht | behoben (wartet auf das Raster) |
| `abnahme-personenwechsel:153` | Prüffallfehler, in f0f6dc7a bereits behoben | grün mit dem neuen Prüffall |
| `sync-konflikte:427` | Last: einzeln grün | keine Änderung |
| `r12BandWorker:96` | Umgebung: Platzhalteradresse gegen die Auslieferungs-CSP | unverändert |
| `umbau-maengel:240` (M7) | bekannt (Referenzen) | offen |

Gegenprüfung nach den Korrekturen (Stand cloud/integration 6f391d64, neuer Prüfbau): die fünf betroffenen
Prüfdateien bzw. Fälle auf `desktop` und `tablet` je 42 bestanden, auf `phone` 41 bestanden und 1 ausgelassen,
0 rot. Kein Gesamtlauf auf diesem Stand; `tablet` und `phone-landscape` sind als Gesamtlauf nicht gelaufen.

## Nachmessung der Ladezeit (Stand 27db9475)

Gleiche Methode wie oben, alle drei Stände neu auf derselben Maschine, Median aus 5 Runden, Millisekunden.
Trainer: Bestand `trainerDemo()`. Folgebesuch: Service Worker zugelassen, neue Seite im selben Kontext.

| | vor Aufteilung (94cd7fa1) | vor Korrektur (6f391d64) | neu (27db9475) |
|---|---|---|---|
| Athlet kalt, Start | 3094 | 4969 | 3058 |
| Athlet, /plan | 735 | 853 | 336 |
| Athlet, /diagnostik | 53 | 390 | 42 |
| Trainer kalt, Start | 3060 | 4701 | 4704 |
| Trainer, /plan | 744 | 1092 | 338 |
| Trainer, /diagnostik | 54 | 426 | 58 |
| Athlet, Folgebesuch | 643 | 879 | 810 |
| Trainer, Folgebesuch | 544 | 840 | 871 |

Befunde: Der Kaltstart der Athleten ist behoben. Der Kaltstart der Trainer ist es nicht; `COACH_TODAY`
wird in `src/App.tsx` weiter nachgeladen (naheliegende Ursache, nicht einzeln belegt). Folgebesuche sind
noch langsamer als vor der Aufteilung.

## Gesamtlauf «phone» auf e630a69b

5205 Fälle. Der Lauf erreichte die Zeitgrenze (7150 s); die 14 offenen Fälle
wurden in einem zweiten Lauf über die drei betroffenen Dateien nachgeholt
(16 bestanden, 0 rot).

| | Anzahl |
|---|---|
| bestanden (einschliesslich erwarteter Fehlschläge) | 5182 |
| rot | 4 |
| ausgelassen | 19 |

| Prüffall | Einordnung |
|---|---|
| `quickTimer.spec.ts:34` | Prüffallfehler: «quick-timer» trägt Feld und Kachel; grün, solange das Feld später kam. Prüft jetzt den Dialog |
| `abnahme-a11y.spec.ts:964` (Rollposition, Mangel A14-5) | Mangel besteht weiter; nur beim ersten Besuch setzt die Ladeanzeige die Position zurück (nachgemessen: 0, dann 1226 und 1226 px). Prüffall besucht die Seite jetzt zweimal |
| `r12BandWorker.spec.ts:96` | Umgebung: CSP mit Platzhalteradresse, wie zuvor |
| `sync-konflikte.spec.ts:427` | Last: einzeln 3 von 3 grün |

Neuere Stände von `cloud/integration` sind mit diesem Lauf nicht abgedeckt.

## Ladezeit mit Trainer-Korrektur (200f0b38)

Median aus 5 Kaltstarts je Ziel, gedrosselt wie oben, derselbe Rechner,
nacheinander gemessen. Werte in ms.

| | e630a69b | 200f0b38 | e6b2735e (Integration) |
|---|---|---|---|
| Athlet, Kaltstart | 3050–3130 | 3230–3250 | 3200–3240 |
| Trainer, Kaltstart | 4010–4060 | 3140–3170 | 4150–4180 |
| Athlet, /plan nach dem Start | 339 | 335 | 334 |
| Athlet, /diagnostik nach dem Start | 54 | 51 | 40 |
| Trainer, /plan nach dem Start | 337 | 329 | 337 |
| Trainer, /diagnostik nach dem Start | 65 | 51 | 58 |
| Folgebesuch mit Service Worker, Athlet | 701 | 654 | 711 |
| Folgebesuch mit Service Worker, Trainer | 777 | 649 | 794 |

Die Korrektur bringt den Trainer-Kaltstart um rund 0,9 s nach vorn; in
e6b2735e ist sie noch nicht wirksam. Der Athletenstart liegt auf 200f0b38 und
e6b2735e rund 0,15 s über e630a69b.

## Gesamtläufe desktop, tablet und Querformat auf 38b479b1

| Projekt | bestanden | rot | ausgelassen | Bemerkung |
|---|---|---|---|---|
| desktop | 5258 | 3 | 63 | rot: Platzhalter-CSP (`r12BandWorker:96`), zwei Lastfälle, einzeln grün |
| tablet | 5270 | 3 | 51 | rot: Platzhalter-CSP, zwei Lastfälle, einzeln je 3 von 3 grün |
| phone-split-viewport | 6 | 0 | 1 | |
| phone-landscape | 5213 | 47 | 51 | Zeitgrenze: 2 unterbrochen, 11 nicht gelaufen (nachgeholt) |

### Die 47 roten Fälle im Querformat

- **Produktfehler, behoben** (`umbau-coach:95` und `:108`): Am quer gehaltenen
  Telefon traf der zweite Tipp eines Doppeltipps auf «Speichern» den
  nachrückenden Inhalt. Der Gruppentest sprang zur nächsten Station, der Kiosk
  öffnete die Person wieder; ein doppelter Datensatz entstand nicht. Nachgemessen
  mit einfachem und doppeltem Tipp, quer und hochkant. Behoben über `e.detail`
  in `GroupTestScreen.tsx` und `KioskScreen.tsx`.
- **Prüffallfehler, behoben:** Uhr, Lauf und Player blenden quer ihre Tasten
  absichtlich aus (Blickmodus, Entscheidung A18). Neuere Prüffälle drehten das
  Telefon nicht (`querBlickDannHochkant`). `abnahme-personenwechsel:257` mass
  die Zeile vor dem Klick, der selbst rollt.
- **Umgebung oder Last:** `r12BandWorker:96` (Platzhalter-CSP); die übrigen
  einzeln grün.

Nach der Behebung: betroffene Coach-, Gruppen- und Tastaturfälle auf phone,
desktop und Querformat je 22 von 22 grün, Uhr-Fälle quer 146 von 147 (einer
ein Ladezeitfehler, einzeln grün). Geprüft auf dem Stand mit 676b2643
eingemischt; ein Gesamtlauf darauf steht aus.

### Nachgeholte Belastungs- und Kamerafälle quer

15 bestanden, 1 rot: `referenceRepsUi:44`, einzeln wieder rot, **Produktfehler,
behoben.** Am quer gehaltenen Telefon lag «Speichern» im Kalibrierergebnis unter
dem Bildschirmrand, ohne dass man dorthin rollen konnte; die Kalibrierung liess
sich nicht sichern. Die Felder für Wiederholungen und Ergebnis rollen jetzt in
sich (`CalibrationScreen.tsx`). Danach quer und hochkant grün, dazu je 4 Fälle
aus `biomechCalibrationUi.spec.ts`.

## Gesamtlauf «phone» auf 80a82696

| Lauf | bestanden | rot | ausgelassen |
|---|---|---|---|
| Teil 1 von 2 (ohne `a11y-axe`) | 2690 | 0 | 10 |
| Teil 2 von 2 (ohne `a11y-axe`) | 2691 | 2 | 6 |
| `a11y-axe` (23.12.) | 24 | 0 | 0 |
| **Summe** | **5405** | **2** | **16** |

| roter Fall | Einordnung | Beleg |
|---|---|---|
| `r12BandWorker.spec.ts:96` | Prüfbau (CSP mit Platzhalteradresse) | in dieser Umgebung immer rot |
| `sync-konflikte.spec.ts:489` | Last | einzeln 5 von 5 grün |

Kalibrierfälle auf `01771932` (nur `CalibrationScreen.tsx` geändert): `referenceRepsUi` und
`biomechCalibrationUi`, 5 von 5 grün.

## Gesamtlauf «phone» auf 38820c8e (`cloud/basis-formel`) und Nachläufe auf 85939b6c (`cloud/basis-2`)

| Lauf | Stand | Ergebnis |
|---|---|---|
| Telefonsuite Teil 1 (`--shard=1/2`, ohne a11y-axe, 197 Dateien) | 38820c8e | 2885 Fälle: 2823 bestanden, 62 ausgelassen, 0 unerwartet rot, 0 wackelig (58 min) |
| Telefonsuite Teil 2 | — | nicht von dieser Sitzung gefahren (an die koordinierende Sitzung abgegeben) |
| a11y-axe | 85939b6c | 24/24 bestanden |
| Kalibrierfälle (`referenceRepsUi`, `biomechCalibrationUi`, `-g "[Kk]alibr"`) | 85939b6c | 5/5 bestanden |

## Gegenprüfung der Kasse (`cloud/b-kasse`)

Nur nachgestellt (Funktionen mit nachgestellter Datenbank und nachgestelltem Zahlungsanbieter), nicht gegen Stripe.

- `b37aa7f2`: nicht abnahmefähig. Bei gescheitertem Schliessen der alten Kasse waren zwei Abo-Kassen zahlbar;
  nach Ende des eingetragenen Abos blieb ein zweites, weiter bezahltes ohne Zugang; der Einmalkauf war vor dem
  Eintrag doppelt möglich.
- `02971b1f`: alle drei behoben; 429 beim Schliessen löscht nichts. `konto-abo-server`, `r11-sicherheit`,
  `r11-bezahlweg` (22/22 gegen den Bau dieses Stands) grün.
- Rest: Das zweite Abo wird nur beim selben Zahlungskunden gesucht; beim Umhängen der Zeile bleiben
  `scheduled_product`/`scheduled_at` des alten Abos stehen.

## Nachtrag 23.12., spätere Läufe

**Telefon, `cloud/basis-5` 110eb5c4** (ohne a11y-axe, in zwei Hälften):

| Teil | bestanden | ausgelassen | rot | nicht gelaufen |
|---|---|---|---|---|
| Hälfte 1 | 2890 | 62 | 1 | 0 |
| Hälfte 2 | 2914 | 22 | 1 | 15 (lange `r12Belastung`-Fälle, Lauf auf Anweisung beendet) |

- `abnahme-trainer-formeln:63`: überholte Erwartung (Strain 8.820 statt 8.818, seit f5facbee); berichtigt wird sie im Ruhetag-Zweig.
- `sync-konflikte:335` (G10): Last; einzeln dreimal grün.

**`cloud/basis-12` ef69649f:** a11y-axe 24/24. Desktop `abnahme-ladezeit:64`, `umbau-w3-nav:310`, `r12PerformanceLecks:261` je zweimal grün,
`abnahme-ladezeit:166` (abgebrochenes Vorab-Laden) zehnmal grün.

**Nicht nachstellbar:** der in Actions rote Fall `abnahme-ladezeit:166`. Auch mit verzögertem Abbruch (0 bis 5 s, Telefon) fordert die App
die Sprachdatei erneut an und zeigt Französisch. `r12PerformanceLecks:194` und `trainerAlltag:198` waren in den vollen Läufen grün
(7,8 s bzw. 10–14 s bei 120 s Zeitgrenze; die globale Zeitgrenze ist dort also nicht knapp).

**Zeitzonen:** Die Prüffälle nahmen feste UTC-Uhrzeiten als Ortstag; sie verwenden jetzt Ortszeit (1d7f0a25). App-Fehler:
`suggestedIntervalDays` zählte 24-Stunden-Blöcke statt Kalendertage; behoben in 0936cf63.

**Offen:** Gegenprüfung `cloud/b-veraenderung-lagen` (8c4d476f): Jahresseite und -karte verschweigen einen belegten Rückgang,
wenn nur die erste Messung des Jahres andere Bedingungen hatte.
