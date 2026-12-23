# Abschnitt G auf dem Endstand: was laufen muss

Stand 23.12.2026, 15:40 UTC. Vorbereitet, noch nicht auf einem Endstand gelaufen. «Abgenommen» wird ein Paket erst, wenn alle Zeilen unten
auf **demselben** Commit belegt sind. Laufzeiten sind gemessen, wo «gemessen» steht, sonst geschätzt.

## Voraussetzung

Ein Commit, der sich nicht mehr ändert, mit Designstand, Abgleich und den Korrekturen aus [ABNAHMEMATRIX.md](../../ABNAHMEMATRIX.md) §7. Jede
spätere Änderung an `src/` oder `supabase/` macht die Läufe 1 bis 6 ungültig.

## Auslösen auf GitHub

Zweig `cloud/g-lauf`, Datei `.github/workflows/g-lauf.yml`: `STAND` auf den Commit setzen, pushen. Kein Deployment, nur Platzhalter-Server.

| Nr | Lauf | Befehl oder Auftrag | Umfang | Laufzeit |
|---|---|---|---|---|
| 1 | Volle Suite, Trainingsplan «Vorschau» | Security Gate auf der Integration (läuft von selbst) | 6124 Fälle je Profil, `desktop` und `phone`, 10 Teile | gemessen: 273 min Rechenzeit, längster Teil 72 min |
| 2 | Volle Suite, Trainingsplan aus und an | `g-lauf` → `suite` | `phone`, je 8 Teile, 16 Aufträge | geschätzt je Bau 140 min Rechenzeit, längster Teil 45 bis 60 min |
| 3 | Abnahmefälle in Firefox und WebKit | `g-lauf` → `browser` | `tests/abnahme-*`, je Browser 6 Teile, 12 Aufträge | geschätzt 20 bis 45 min je Teil |
| 4 | Lighthouse gegen die ausgelieferte Fassung, dazu Kopfzeilen und CSP wie im Betrieb | `g-lauf` → `auslieferung` | 9 Seiten, je 3 Läufe, Vorher und Nachher im Wechsel | gemessen: 6 min für Lighthouse, dazu Bau und Fälle, zusammen etwa 20 min |

Zusammen 29 Aufträge zusätzlich zum Security Gate. Bei freien Läufern gut eine Stunde. Heute warteten Aufträge aber bis zu 40 Minuten, also
mit zwei bis drei Stunden rechnen und in der Zeit keine anderen Zweige pushen.

## Hier auf der Maschine der Abnahme

| Nr | Lauf | Befehl | Laufzeit |
|---|---|---|---|
| 5 | Abgleich, zwei Geräte, Wiederanmeldung, Rollen- und Teamtrennung am echten lokalen Stack | `docs/sprint/ABGLEICH-REAL.md` «Wiederholen», dann `npx playwright test -c tests/real/playwright.real.config.ts` | geschätzt 60 bis 90 min, ein Arbeiter |
| 6 | `npm run security`, Sprachdateien, Bau | wie im Schnellen Tor | gemessen: 1 bis 2 min |
| 7 | Zwölf Pilotrollen | unten | geschätzt 60 bis 90 min |
| 8 | Abschlussbericht (HTML, CSV, ZIP), privat, nicht im Repository | Koordination, Zahlen von hier | nach 1 bis 7 |

Nur ein Mensch kann liefern: iPhone und Android am Gerät ([PRUEFUNG-IPHONE.md](PRUEFUNG-IPHONE.md)), Fachprüfung der Schutzregeln, Einspielen und
gesehener Durchgang bei Zahlung und Konto.

## Zwölf Wochen Verlauf

In den Läufen 1 bis 3 enthalten, kein eigener Auftrag:

| Teil | Datei | Stand |
|---|---|---|
| Training über die Oberfläche, Blockende, Nachmessung, Kaltstart ohne Netz, Wiederanmeldung in der Einheit | `tests/langzeit-ui.spec.ts` | vorhanden |
| 6 und 12 Monate, mehr als 20 Profile, nachgerechnet | `tests/r11-langzeit.spec.ts` | vorhanden |
| Zwölf wöchentliche Messungen mit gleichem und mit gewechseltem Referenzstand | `tests/abnahme-zwoelf-wochen.spec.ts` | **neu**, grün auf `3bb37487`; zwei absichtlich eingebaute Fehler werden erkannt |

Dabei gefunden: **RS-1 (mittel)**, Rang und Viertel ohne gespeicherten Referenzstand. Behoben auf `fc4fae67`, unabhängig nachgeprüft
(`tests/abnahme-referenzstand.spec.ts`).

## Lighthouse und Ladezeit

**Berichtigt am 23.12., 17:15 UTC.** Die frühere Tabelle an dieser Stelle galt nur für den Anmeldebildschirm und nicht, wie dort stand, für eine
eingerichtete Person. Sie ist durch die Werte unten ersetzt.

Gemessen örtlich ohne Nebenlast, Kaltstart, Telefon, abwechselnd, je 5 Durchgänge, Median (kleinster bis grösster Wert). «Gedrosselt» heisst:
Netz und Prozessor waren während der Messung wirklich gebremst. «br» ist Kompression mit Brotli wie bei einem üblichen Anbieter.
Neu = `cloud/basis-8` `0027ec56`, alt = ausgelieferte Fassung `fcb5f5c8`.

| Start, gedrosselt | Bau | Leistung | Grösster Inhalt | Erster Inhalt | Blockierzeit | Übertragen |
|---|---|---|---|---|---|---|
| Anmeldung, br | neu | 62 | 6,8 s (6,8 bis 7,2) | 6,1 s | 8 ms | 663 KB |
| Anmeldung, br | alt | 71 | 6,5 s (6,4 bis 6,7) | 3,4 s | 0 ms | 398 KB |
| Startseite mit Bestand, br | neu | 64 | 6,6 s (6,4 bis 6,7) | 4,5 s | 54 ms | 821 KB |
| Startseite mit Bestand, br | alt | 74 | 5,1 s (5,1 bis 5,5) | 3,5 s | 2 ms | 636 KB |
| Anmeldung, ohne Kompression | neu | 56 | 13,9 s (13,8 bis 14,6) | 13,9 s | 0 ms | 2009 KB |
| Anmeldung, ohne Kompression | alt | 64 | 11,3 s (11,3 bis 11,4) | 8,3 s | 0 ms | 1285 KB |
| Startseite mit Bestand, ohne Kompression | neu | 54 | 12,9 s (12,6 bis 13,0) | 10,7 s | 56 ms | 2406 KB |
| Startseite mit Bestand, ohne Kompression | alt | 61 | 10,0 s (9,9 bis 11,6) | 8,4 s | 0 ms | 1804 KB |

In der hochgerechneten Messart von Lighthouse (br): Anmeldung 3,6 gegen 3,5 s, Startseite mit Bestand 4,6 gegen 3,3 s, Leistung 88 gegen 88 und
74 gegen 91. Beide Messarten zeigen den Rückschritt mit Bestand; bei der Anmeldung zeigt sich der Unterschied vor allem beim ersten Inhalt.

Neun Ansichten mit Bestand, gedrosselt, br, je 3 Durchgänge:

| Ansicht | Leistung neu / alt | Grösster Inhalt neu / alt | Zugänglichkeit neu / alt |
|---|---|---|---|
| `/` | 64 / 74 | 6,6 / 5,2 s | 100 / 100 |
| `/diagnostik` | 64 / 84 | 6,6 / 3,6 s | 100 / 95 |
| `/tests` | 62 / 72 | 8,9 / 5,5 s | 100 / 100 |
| `/tests/cooper_12min` | 62 / 68 | 9,7 / 6,6 s | 100 / 100 |
| `/verlauf` | 64 / 70 | 8,0 / 6,4 s | 100 / 100 |
| `/performance` | 58 / 73 | 7,1 / 5,2 s | 100 / 100 |
| `/analyse` | 63 / 67 | 7,7 / 6,8 s | 100 / 100 |
| `/bericht` | 60 / 70 | 9,0 / 6,4 s | 100 / 100 |
| `/plan` | 62 / 70 | 8,5 / 6,3 s | 100 / 100 |

Best Practices 92 auf allen Ansichten beider Bauten. Auf `/` und `/diagnostik` verschiebt sich das Layout neu um 0,10 (alt 0,00).
Ein Soll für diese Werte steht in keinem Auftrag; verlangt ist der Vergleich. Spätere Starts kommen aus dem Service Worker und sind nicht gemessen.

### Was der erste Start lädt (Anmeldung, br)

| Datei | neu | alt |
|---|---|---|
| Startpaket `index` | 400 KB, davon 54 % ausgeführt | 310 KB, 51 % |
| zweite Sprachdatei `de.extra` | 125 KB | nicht bei der Anmeldung (angemeldet 61 KB) |
| Anmeldebildschirm, Anmeldung, Workbox | 9 KB | im Startpaket, Workbox 2 KB |

Mit Bestand kommt in beiden Bauten das Supabase-Paket dazu (53 KB, 13 % ausgeführt).

Nicht für die Anmeldung nötig, aber im neuen Startpaket (KB unkomprimiert): Testkatalog 219, Vergleichswerte 144, übrige Daten 75, Fachlogik 133
(11 ausgeführt), Prüfung der Daten mit zod 81, Speicher und Abgleich 147 (41 ausgeführt), Startseite 20, Übersicht 12, Trainer 5.
Klarster Einzelfund: Die Anmeldung braucht 27 Texte (rund 1,3 KB) aus `de.extra` und lädt dafür die ganze Datei (`src/App.tsx`, `loadExtra`).

Wiederholen: `scripts/cloud/startmessung.mjs` und `scripts/cloud/lighthouse.mjs`.

## Probelauf mit fünf Aufträgen

Lauf 51367913054 auf `b0422423`, alle fünf rot, **kein Mangel der App gefunden**:

| Auftrag | Ergebnis | Ursache |
|---|---|---|
| suite an | 3 rot | `protein-alter.spec.ts` erwartet die Programmseite, die es nur in der Vorschau gibt: Prüffall |
| suite aus | dieselben 3, dazu `r12PerformanceA11y` 3 und `r12PerformanceLecks` 4 | Bewegungsbildschirme sind bei «aus» abgeschaltet: Prüffall |
| firefox 2/6 | 100 grün, 1 rot | CDP gibt es nur in Chromium: Prüffall |
| webkit 2/6 | 98 grün, 1 rot, 2 wacklig | wie Firefox |
| auslieferung | 4 grün, 13 rot | Prüfbau zeigt auf den Platzhalter, Richtlinie und Prüffälle nennen den echten Server: Umgebung |

Die Auslieferung ist geklärt: Mit gleichem Platzhalter in Richtlinie und Prüffällen laufen örtlich auf `0027ec56` alle 17 Fälle grün. Der Ablauf tut das
jetzt auch, auf GitHub noch nicht gelaufen. Vor dem Endlauf brauchen die Prüffälle der ersten beiden Zeilen eine Unterscheidung nach Bauart.

## Pilotrollen

Drehbuch: [pilot/PILOT.md](pilot/PILOT.md) (zwölf Rollen). Erst auf dem Endstand, sonst zählt der Erstversuch nicht.

1. Bau mit `scripts/cloud/bau.sh`, Auslieferung über `scripts/auslieferungsServer.mjs`, je Rolle ein leeres Browserprofil.
2. Je Rolle eine frische Instanz. Sie bekommt nur Rollenkarte, Gerät, Adresse und fiktiven Zugang, keinen Zugriff auf das Repository.
   Budget: 40 Bedienschritte oder 20 Minuten.
3. Drei Rollen gleichzeitig (4 Kerne), vier Runden. Die Spalten «Bezug» und «Erfolg» kennt nur die Auswertung, eine andere Instanz.
4. Erstversuch und Wiederholung getrennt. Das Ergebnis ist keine Nutzerforschung.

Offen: C04 verlangt ein zweites Gerät. Das geht nur am lokalen Stack, also nach Lauf 5.

## Reihenfolge auf dem Endstand

1. Lauf 6, dann 1 bis 4 gleichzeitig auslösen und 5 hier starten.
2. Rote Fälle trennen: Mangel der App, Mangel des Prüffalls, Umgebung. Ein Mangel der App beendet die Abnahme des betroffenen Pakets.
3. Lauf 7, sobald 1 bis 5 ohne neuen schweren Mangel sind.
4. Matrix §7 je Paket nachführen, Zahlen an den Abschlussbericht.
