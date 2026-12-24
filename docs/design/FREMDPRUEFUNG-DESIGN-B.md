# Fremdprüfung Design Teil B

Geprüft: `origin/cloud/design-b` (`ca472d39`) gegen `origin/cloud/design-stand` (`ef36417b`). Nicht selbst gebaut, nur Prüffälle und dieser Bericht.

**Ergebnis: nicht abnahmereif.** Ein Rückschritt (B1) und eine Lücke bei den Coach-Rechten (B2).

## Umfang

- Prüfbau `scripts/cloud/bau.sh` (Planvorschau und Zuweisen an), nur Chromium, erfundene Daten.
- `tests/abnahme-design-b.spec.ts`: 023, 024, 029–033, 035, 036, 040, 042, 043, 045, 048, 050, 053, 059, 061, 065, 067, 088 je 320/390/820/1440 hell und dunkel, fr/nl/da bei 320, axe (390, hell und dunkel), Erreichbarkeit mit Tab, Seitenfehler. **Alle 21 grün.** Gezielte Fälle: 3 grün, **2 rot (B1, B2)**.
- 21 vorhandene betroffene Prüfdateien (Coach, Testtag, Pläne, Trainingsstart, Player, Workout, Doppeltippen): **262 von 262 grün**.
- `npm run lint` grün, `checkLocale` für en, es, fr, nl, da, nb, sv grün.
- Vergleich mit der privaten Referenz bei 390 hell per Augenschein.

**Nicht geprüft:** Firefox, WebKit, echte Geräte, 200 % Zoom, Fokussichtbarkeit (nur Erreichbarkeit), Querformat. 029–033 und 040 nur ohne aktiven Block. 035 im ausgeschalteten Zustand (im Prüfbau nicht herstellbar). 104 nur über die vorhandenen Fälle. Fehlerzustände ausser «ohne Verbindung» nicht ausgelöst.

## Befunde

### B1 (hoch) Kopfzeile: Kennung gleichnamiger Personen wird abgeschnitten

`src/features/coach/AthleteSwitcher.tsx`: `clip` wurde durch `line-clamp-2` ersetzt. Bei langem Namen läuft der Name über zwei Zeilen, die Kennung `#…` fällt in die dritte und ist weg (320 und 390 px); eine angeschnittene dritte Zeile bleibt sichtbar. Zwei gleichnamige Personen sind dann nicht unterscheidbar. Gegenprobe mit der alten Datei: Kennung sichtbar. Fall «023 Kopfzeile».
Vorschlag: Name für sich begrenzen, Kennung in eigener, nie begrenzter Zeile.

### B2 (mittel) Gruppentest: Liste nennt auch Gesperrte

`GroupTestScreen.tsx`, neue Liste `group-roster`: Sie zeigt alle aktiven Personen und zählt sie, auch ohne Einwilligung oder über der Stufe. Kommentar und Stand sagen «wer gemessen wird». Erst nach der Testwahl erscheint die Sperre. Fall «059».
Vorschlag: Sperrgrund wie in der Eingabezeile (`locked`, `consentStatus`) auch hier zeigen.

### B3 (mittel) 023: Personen rutschen unter den Falz

Die Vorlage zeigt die Athletenliste direkt unter «Athlet hinzufügen». Die sieben Werkzeugzeilen füllen dagegen bei 390×844 den ganzen Bildschirm; vorher war es ein kompaktes Raster. Vorschlag: Liste vor die Werkzeuge oder Werkzeuge kompakt.

### Gering

- 061 leer: Die Erklärung `testDay.intro` (Gruppen, wer wann wo steht) ist entfallen.
- 024: «Gruppenbe-richt» trennt bei 390 in der Kachel.
- Stand, 043: «angeglichen» gilt nur für die Karte; «Zuletzt trainiert» aus der Vorlage fehlt.

### Trainingslogik

Der Diff ändert keine Fachlogik, keine Regeln, keine Satzerfassung: keine neuen Vorgaben als Messwert, keine neue Regel. Der doppelte «Lauf starten» entfällt nur, wenn der Vorschlag der Einheit denselben Weg anbietet (nicht eigens durchgespielt).

## Offene Ansichten: Ist der Grund stichhaltig?

Die Tabelle in `STAND-B.md` nennt 29 Nummern in 21 Zeilen, nicht 22.

| Ansicht | Urteil |
|---|---|
| 027, 037, 038, 039, 046 | **Kein Grund** («nicht erneut geändert»). Umsetzbar: 027 Bildmotiv und zwei Kacheln; 039 kompaktere Zeilen, Suche; 046 zwei Wege statt nur «Training starten»; 037, 038 Aufbau weicht ab, reine Darstellung |
| 028, 034, 041, 049, 051, 052, 096, 060, 062, 063, 064, 066, 095 | Stichhaltig (mehr Funktion als die Vorlage, Uhrlogik, neue Rechnungen, Testtagbetrieb) |
| 032 | Teilweise: die Vorlage zeigt auch leer einen Monatskalender; umsetzbar |
| 036 | Teilweise: «Deine Messungen» ist aus vorhandenen Daten umsetzbar |
| 043 | Teilweise: «Zuletzt trainiert» umsetzbar |
| 044 | Teilweise: Chips behalten ist richtig; zwei Kacheln darüber wären möglich |
| 047 | Teilweise: Motive stichhaltig; die Katalogsuche der Vorlage ist nicht erwähnt |
| 072 | Schwach: ein anderer Kopf wäre reine Darstellung, ohne Eingriff ins Log |
| 098, 102 | Vertretbar; 102 hier nicht angesehen |
| 020, 073, 097 | Vertretbar als ausserhalb des Auftrags; bei 020 und 073 wäre die Bildkarte klein |

## Wiederholen

```bash
scripts/cloud/bau.sh <ordner>
KYDON_DIST=<ordner> KYDON_PORT=<eigen> npx playwright test tests/abnahme-design-b.spec.ts --project=phone --workers=1 --trace off
```

## Nachprüfung `6925bdb06` (knapp)

Auf Anweisung nur Funktion, Überlagerung, Sicherheit und 104. Keine Gestaltungsurteile mehr; die 18 offenen Gründe sind nicht neu bewertet.

| Punkt | Ergebnis |
|---|---|
| B1 Kennung in der Kopfzeile | behoben (Fall grün) |
| B2 Gesperrte in der Gruppentest-Liste | behoben für fehlende Einwilligung (Fall grün); Sperre durch die Stufe nur im Code gesehen |
| B3 023 Liste im ersten Bildschirm | teilweise: 390×844 eine Zeile, 320×700 keine |
| 36 Ansichtenfälle (Breiten, hell/dunkel, axe, Tab, fr/nl/da) | grün |
| 25 vorhandene Prüfdateien | 282 grün, 3 unter hoher Last rot, einzeln wiederholt grün |

**Fehler neu (gering):** 047, Katalogsuche ohne Treffer zeigt eine leere Karte ohne Satz (Fall rot).

**Hinweis Sicherheit:** 023: Die Signale zur Verfügbarkeit stehen jetzt unter der ganzen Athletenliste (bei grossen Kadern weit unten). Die Änderungen berühren keine Daten-, Rechte- oder Serverlogik.

### 104

- N2 (rohe Übungskennungen): behoben, Fall grün.
- N3 (Taste deckt Gewichtsfeld): keine Überdeckung bei 320×568, 390×844 mit 200 % Schrift und 844×390.
- N4 (bekannt): bei 200 % Schrift liegt «Satz bestätigen» unter dem Rand; mit Sicherheitshinweis nicht neu gemessen.
- V1 (Kamera, Escape): im Code an `useDialogFocus` angeschlossen, **nicht durchgespielt**.
- V3 (doppeltes «Lauf starten»): im Code behoben.

### Zeittest `abnahme-gruppen:515`

Last auf dem Rechner 60–85, ein Fenster mit wenig Last gab es nicht; Wandzeiten sind damit wertlos. Gemessen wurde stattdessen Rechenzeit des Seiten-Threads ohne Drosselung, abwechselnd `design-stand` und `design-b`, zwei vollständige Paare: Trainerübersicht 624/526 ms gegen 443/491 ms, Gruppentest 444/324 gegen 284/323 ms, Athletenwahl 46/101 gegen 54/43 ms. **Kein Hinweis auf eine Verlangsamung.** Die Grenze von 10 s Wandzeit ist damit nicht nachgewiesen; bei ruhigem Rechner wiederholen.
