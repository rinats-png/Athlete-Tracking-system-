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

Dabei gefunden: **RS-1 (mittel).** Rang und Viertel im Wettkampffeld werden gezeigt, aber ohne Regel und Referenzstand gespeichert. `referenceStampOf`
stempelt nur eine führende Einordnung, und keine der 567 heutigen Referenzen ist eine. Ein neuer Auszug der Quelle verschiebt den Rang, ohne dass
jemand davon erfährt. Nachstellen: Kraftdreikampf, Kniebeuge 180 kg, speichern, `reference` im Bestand fehlt. Als erwartet roter Fall geführt.

## Lighthouse

`scripts/cloud/lighthouse.mjs` misst als eingerichtete Person mit erfundenen Messungen, jeweils als Kaltstart (Service Worker und Cache leer).
Lighthouse wird nur für den Lauf geholt und ist keine Abhängigkeit des Projekts.

Probelauf, je Seite ein Durchgang, Vorgabe von Lighthouse für ein Telefon mit langsamem Netz:

| Bau | Leistung | Zugänglichkeit | Best Practices | Grösster Inhalt | Blockierzeit | Start (gzip) |
|---|---|---|---|---|---|---|
| ausgeliefert `fcb5f5c8` | 73 bis 75 | 100 | 96 | 8,0 s | 106 bis 177 ms | 382 KB |
| Integration `b0422423` | 65 bis 71 | 100 | 100 | 9,5 s | 178 bis 395 ms | 645 KB |
| `cloud/basis-8` `0027ec56` | 68 bis 73 | 100 | 100 | 9,3 s | 154 bis 302 ms | 634 KB |

Der erste Start ist also langsamer geworden. Der Prüfserver liefert unkomprimiert, die Sekunden sind darum zu hoch; der Vergleich der beiden
Bauten gilt. Spätere Starts kommen aus dem Service Worker und sind nicht betroffen. Das kleinere Startpaket in `cloud/basis-8`
ändert daran wenig. «Start» zählt HTML, JS und CSS, die in den ersten Sekunden nach dem Öffnen ohne Bestand geladen werden. Ein Soll für diese Werte steht in keinem Auftrag; verlangt ist der Vergleich.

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
