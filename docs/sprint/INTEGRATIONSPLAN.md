# Integrationsplan (Stand 24.12.2026, Nachmittag)

Nur Probemischung mit `git merge-tree`; nichts zusammengeführt, nichts abgenommen. Ziel ist `cloud/integration`
(`ed396167c`), nicht `main`. Jeder Schritt braucht vorher seine Abnahme; keine Einspielung ohne Freigabe des Betreibers.

## Zweige

| Zweig | Stand | Schema | Neue Migrationen | Startpaket (Byte, einzeln gebaut) |
|---|---|---|---|---|
| `cloud/integration` | `ed396167c` | 52 | bis `20261223190000` | 1529990 |
| `cloud/serverschutz-alte-apps` | `3653db6f3` | 52 | `20261223200000`–`230000` | 1529990 |
| `cloud/abgleich-abschluss` | `2842915dc` | **58** | `20261222130000`–`150000`, `20261223100000`, `20261223240000` | 1519043 |
| `cloud/srv-1-app` | `0b8a24213` | 53 | dieselben `…130000`–`150000`, inhaltsgleich | 1532130 |
| `cloud/srv-1-server` | `3a553ead0` | 52 | `20261224100000`–`120000` | 1466095 (alte Basis) |
| `cloud/b-speichervoll` | `311457a9e` | 52 | keine | 1531582 |
| `cloud/design-stand` | `ef36417b8` | 52 | keine | 1491223 |
| `cloud/kl-1-loeschen` | `ce5b3a103` | 42 (Basis `main`) | keine | nicht gebaut |

Grenze Startpaket: 1500 KiB = 1536000 Byte. Die Einzelwerte lassen sich nicht addieren: nach Schritt 2, 5 und 6 neu messen.

## Reihenfolge und Konflikte (nacheinander gemischt)

| Nr. | Schritt | Konflikte | Hinweis |
|---|---|---|---|
| 1 | `serverschutz-alte-apps` | `docs/offen.md` | nur SQL, Tests, Doku |
| 2 | `abgleich-abschluss` | `docs/offen.md` | bringt App-Kopf `kydon-schema/<n>`, Personenkennung, Schema 58; enthält `srv-1-app` bis auf 6 Commits |
| 3 | Rest `srv-1-app` (6 Commits ab `a1a482ff7`) | `src/lib/supabase/healthSync.ts`, `shareRetraction.ts` | Schema bleibt 58; nicht den ganzen Zweig gegen eine ältere Basis mischen (dann rund 47 Konfliktdateien) |
| 4 | `srv-1-server` | `docs/offen.md` | `supabase/.temp/cli-latest` nicht übernehmen |
| 5 | `b-speichervoll` | `GroupTestScreen.tsx`, `KioskScreen.tsx`, `AppDataProvider.tsx` | «nur Gesichertes gilt als gespeichert» in den neuen Speicherkern übertragen, nicht Textkonflikt wegklicken |
| 6 | `design-stand` | 27 Dateien: `App.tsx`, `AppShell.tsx`, `AppDataProvider.tsx`, `domain/change.ts`, 8 `*.extra.json`, Bildschirme, `tests/referenceGaps.spec.ts` | zuletzt, damit die Oberfläche auf die fertige Logik trifft; danach `checkLocale` je Sprache |
| 7 | `cloud/ci-audit` | `AppShell.tsx` (nach Schritt 6) | Nachladen von «Neu bei KYDON», Kamera-Rückruf beim Kalibrieren |

Die Zählung ab Schritt 2 ist näherungsweise: die Probe rechnet mit unaufgelösten Markierungen der Schritte davor weiter.
`design-stand` vor `abgleich-abschluss` verschiebt die 17 gemeinsamen Konfliktdateien nur in den Abgleich-Schritt.

`kl-1-loeschen` **nicht** in die Integration mischen: alte Basis, 15 Konfliktdateien. Der Serverteil bis `4fb61e283` ist
über `abgleich-abschluss` schon enthalten. Es fehlt nur `ce5b3a103` (ältere Abos enden bei der Kontolöschung mit:
`_shared/stripe.ts`, `delete-account/index.ts`, zwei Prüffälle); den gezielt nachziehen und prüfen lassen.

## Migrationsnummern

- Über die geplanten Zweige keine doppelte Nummer. Ergebnis der Probe: `20261222100000`–`150000`, `20261223100000`,
  `190000`, `200000`–`240000`, `20261224100000`–`120000`.
- `20261223100000` ist auf `cloud/s-supabase-rolle` ein zweites Mal vergeben (`personal_profile`): vor dessen Aufnahme umnummerieren.
- `…130000`–`…100000` liegen vor dem schon vorhandenen `…190000`. Wo `…190000` bereits eingespielt ist (Testprojekt),
  verlangt `supabase db push` dafür `--include-all`; am leeren Stapel die Folge von vorn prüfen.

## Schema-Versionen

`main` 42, Integration 52, `srv-1-app` 53, `abgleich-abschluss` 58. 53 bis 58 sind eine Kette aus demselben Strang;
kein anderer der sechs Zweige vergibt eine davon neu. Weitere Migrationen ab 59.

## Einspielstufen des Serverschutzes (nicht die Reihenfolge der Zweige)

Nach `docs/sprint/SERVERSCHUTZ.md` und `SRV-1.md` (liegen auf den jeweiligen Zweigen):

1. `20261222100000`–`150000`, `20261223100000`, `20261223190000`.
2. **Stufe A** `…200000` (kleinere Schema-Version ändert nichts): wirkt ohne neue App.
3. `…210000` (Person löschen), `…240000` (Personenkennung).
4. App mit Kopf `kydon-schema/<n>` ausliefern (Stand nach Schritt 2 bis 3 oben).
5. **Stufe B** `…220000`, danach **Stufe C** `…230000`. Vorher verwürfe B auch neue Zusagen der neuen App still.
6. SRV-1 `20261224100000`–`120000`, dann Prüfung und Grenzen einzeln einschalten. Die Gesundheitsschicht schützt Stufe B
   erst mit SRV-1. `…120000` wirkt sofort.

Rückbau in der Folge C, B, `…210000`, A.

## Abhängigkeitsprüfung («Bekannte Schwachstellen»)

- **Rot** ist sie nur auf Zweigen mit dem Lockfile von `main` (`sofortkorrektur`, `kl-1-loeschen`, `main` selbst):
  `vite`, `react-router`, `source-map-js`, `zod` u. a.
- Dort reicht eine verträgliche Anhebung nicht: probeweise `npm audit fix` auf dem Lockfile von `main` lässt `zod` (hoch)
  stehen; alle 3er-Fassungen sind betroffen, Abhilfe ist zod 4 samt Code wie auf der Integration.
- **Integration: grün** (`npm audit --audit-level=high`, Ausgang 0). Keine Änderung an Paketen. Offene 4 mittlere:

| Paket | Warum keine Korrektur |
|---|---|
| `i18next` 24.2.3 | behoben erst ab 26.3.4 (Hauptversionssprung). Betrifft das tiefe Zusammenführen; die App übergibt `addResourceBundle` nur eigene, mitgelieferte Wörterbücher (`src/i18n/index.ts`). Eigener Schritt nach dem Abgleich |
| `workbox-build` 7.4.1 | nur Bauwerkzeug; neueste Fassung, als betroffen gemeldet wegen `glob` |
| `glob` 11.1.0 | nur Bauwerkzeug; `workbox-build` verlangt `^11`, die Behebung liegt ausserhalb |
| `minimatch` 10.2.6 | nur Bauwerkzeug; hängt an `glob` 11 |

`npm audit fix` ändert auf der Integration nichts; ein erzwungener Sprung (`--force`, `overrides`) wurde nicht gemacht.

## Ladezeit und ohne Netz

- Startpaket der Integration: 1494 KiB von 1500, also rund 6 KiB Luft. Schritt 7 gewinnt 1,8 KiB.
- Mehr geht ohne `App.tsx` und `src/lib` kaum. Grösster Posten zum Nachladen: Referenzdaten und ihre Texte
  (`forschung.generated`, `texte`, `openpowerlifting.generated`, rund 110 KiB). Vorschlag, nicht umgesetzt: eigener
  Baustein, Bewertung zeigt bis dahin «lädt» statt eines falschen Ergebnisses. Betrifft `src/data` und alle Bewertungsstellen.
- Ohne Netz geprüft (Chromium, Prüfbau): nachgeladener Hinweis, Kaltstart mit abgelaufenem Zugang.

## Offen

- Letzter CI-Lauf der Integration rot (`biomechCalibrationUi.spec.ts:88`, desktop): auf `cloud/ci-audit` behoben (Bild-Rückruf wurde beim Verlassen nicht abgemeldet).
- Fremdprüfungen: Serverschutz, Abschluss des Abgleichs (bisher keine Abnahme), SRV-1.
- App und die Migrationen liefen noch nie zusammen am echten Stapel auf dem zusammengeführten Stand.
