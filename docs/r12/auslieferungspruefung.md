# Prüfung unter Auslieferungsbedingungen (R12.19h)

Stand 20.12.2026. Auftrag: [r13/entscheidungen-2026-12-20.md](../r13/entscheidungen-2026-12-20.md) Punkt 1.

**Anlass.** Lauf-, Hantel- und Sprunganalyse öffneten im Betrieb kein Video, obwohl
alle Prüffälle bestanden (R12.16 T2-3, [performance.md](performance.md) §11): die CSP
hatte kein `media-src`, und `vite preview` liefert `public/_headers` nicht aus. Kein
Prüffall sah je die Kopfzeilen, mit denen Netlify die App ausliefert.

## 1 Aufbau

| Teil | Datei | Aufgabe |
|---|---|---|
| Prüfserver | `scripts/auslieferungsServer.mjs` | liefert einen fertigen Bau aus wie Netlify: `_headers` (Pfadmuster `*`/`:name`, alle passenden Regeln, gleiche Kopfzeilen mit «, » verbunden), `_redirects` (Umschreiben 200, Weiterleitung 3xx, vorhandene Datei geht einer Regel ohne `!` vor), Netlifys Vorgabe `Cache-Control: public, max-age=0, must-revalidate`, ETag/304, Range, `application/wasm`. Nur Node, keine Abhängigkeit. |
| Konfiguration | `playwright.auslieferung.config.ts` | eigenes Projekt `auslieferung`, Port **4340** (`KYDON_AUSLIEFERUNG_PORT`), nur `tests/auslieferung*.spec.ts`; Service Worker erlaubt; künstliche Kamera und Mikrofon; **alle fremden Namen gesperrt** (`--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`, `--no-proxy-server`). |
| Prüffälle | `tests/auslieferung.spec.ts`, `tests/auslieferungGeraete.spec.ts`, Helfer `tests/auslieferungHelfer.ts` | siehe §3. Jeder CSP-Verstoß (`securitypolicyviolation` in der Seite, «Refused to …» in der Konsole von Seite und Service Worker) und jeder Permissions-Policy-Verstoß lässt den Fall scheitern. |
| Startbefehl | `scripts/auslieferungspruefung.sh` | baut und prüft die Build-Konfigurationen nacheinander. |
| Pixel-Test | `scripts/pixel/start-pixel-test.sh` (R12.19d) | nimmt diesen Server als ersten Kandidaten (`--dist` gleichwertig zu `--dir`). |

`npm run preview` und `playwright.config.ts` bleiben unverändert in Gebrauch; dort
sind die neuen Dateien ausgenommen (`testIgnore`), weil sie die Kopfzeilen brauchen.

**Bewusst ohne `page.route`.** Jede Abfangregel schaltet in Chromium den
HTTP-Zwischenspeicher ab, und was der Service Worker beantwortet, sähe sie nicht.
Fremde Herkünfte sperrt deshalb der Browser selbst; das produktive Supabase-Projekt
ist unerreichbar (Namensauflösung scheitert), mitgeschrieben wird nur, wer es versucht.

## 2 Startbefehl

```bash
scripts/auslieferungspruefung.sh                 # alle drei Konfigurationen
scripts/auslieferungspruefung.sh betrieb         # nur eine
scripts/auslieferungspruefung.sh pruef -g Kamera # mit Playwright-Argumenten

# vorhandenen Bau prüfen, ohne neu zu bauen:
KYDON_DIST=/tmp/claude-0/r1219h-dist npx playwright test -c playwright.auslieferung.config.ts --workers=1

# nur den Server (zum Ansehen im Browser):
node scripts/auslieferungsServer.mjs --dir <Bau> --port 4340
```

| Konfiguration | Variablen | Zweck |
|---|---|---|
| `pruef` | `scripts/pruefbau.sh`: `.env.example` + `VITE_TRAINING_PLAN=preview` | der Bau, gegen den alle übrigen Prüffälle laufen |
| `betrieb` | genau `netlify.toml [build.environment]`, sonst keine `VITE_*` | so baut Netlify (Variablen aus der Netlify-Oberfläche sind hier nicht bekannt) |
| `ohne-plan` | wie `betrieb`, `VITE_TRAINING_PLAN=off` | Rücknahme der Testphase laut `netlify.toml` |

Bauverzeichnisse unter `KYDON_AUSLIEFERUNG_BASIS` (Vorgabe `/tmp/kydon-auslieferung`),
je mit `<Bau>.env` (Schalter). Kameraprüfungen warten bis `KYDON_KAMERA_MS`
(Vorgabe 300 000 ms): im Prüfbrowser rechnet die «GPU» in Software, unter Last
dauerte die erste Erkennung gemessen gut 2,5 min.

## 3 Geprüfte Bedingungen

Stand 20.12.2026, `--workers=1`, 4 Kerne unter Last anderer Agenten: **Prüfbau 17/17, Betriebsbau 17/17** (20,5 bzw. 12,2 min); **`ohne-plan` 11 bestanden, 6 übersprungen** (Kamerazähler, Modellnachladung, Mikrofon, Hantelweg, Sprung, Plan liegen im gesperrten Trainingsbereich; Kamera und Modell prüft dort der Prüfmodus-Fall, MP4 die Laufanalyse; die Offline-Modellnachladung ist in diesem Bau nicht abgedeckt). Gegenprobe: derselbe Bau mit der alten CSP ohne `media-src` → «Hantelweg» scheitert (das Video geht nicht auf) — die Prüfung hätte T2-3 gefunden.

| Bedingung | Prüffall | Ergebnis Prüfbau | Ergebnis Betriebsbau |
|---|---|---|---|
| Kopfzeilen kommen an (CSP, Permissions-Policy, COOP, XFO, Cache je Pfad, `application/wasm`, Modelle 200) | `auslieferung.spec.ts` «Kopfzeilen …» | bestanden | bestanden |
| Messkette wirkt: eingeschleustes Inline-Skript läuft nicht und wird als Verstoß gemeldet | «die Inhaltsrichtlinie greift wirklich» | bestanden | bestanden |
| Start und Navigation: **alle** Routen ohne Platzhalter aus `src/App.tsx` (automatisch, > 60) plus drei mit Platzhalter, Demo-Bestand, ohne CSP-/PP-Verstoß, ohne Seitenfehler, kein leerer Bildschirm | «Start und Navigation …» | bestanden **nach Korrektur B1** | bestanden |
| Permissions-Policy im Dokument: Kamera, Mikrofon, Standort, Wake Lock, Zwischenablage, Vollbild erlaubt; Bewegungssensoren, Zahlung, USB gesperrt; Bluetooth (s. B4) | «Permissions-Policy …» | bestanden | bestanden |
| Service Worker registriert, Vorab-Zwischenspeicher gefüllt; offline neu laden; offline ein nie geöffneter Bildschirm; **Messen ohne Netz** (Standweitsprung speichern); offline kommt das Dokument **mit** CSP und Permissions-Policy aus dem Zwischenspeicher | «Service Worker, Offline-Start …» | bestanden | bestanden |
| Fehlendes Asset → `index.html` (s. B3) | «Fehlende Assets …» | bestanden (dokumentiert das Verhalten) | bestanden |
| Kamerazähler: Kamera (künstlich), Modell `lite` und WebAssembly geladen, Erkennung läuft, Spur `live` | `auslieferungGeraete.spec.ts` «Kamerazähler startet» | bestanden | bestanden |
| Modellnachladung: vorher nichts im Zwischenspeicher `pose`; nach dem ersten Öffnen Modell + Laufzeit darin; offline neu geladen: Zähler und Erkennung aus dem Zwischenspeicher | «Modellnachladung …» | bestanden | bestanden |
| Mikrofon: Schlagzähler bekommt das Mikrofon (nur Vorschaubau) | «Mikrofon …» | bestanden | bestanden |
| Standort: Lauf bekommt GPS | «Standort …» | bestanden | bestanden |
| Laufanalyse: WebM (ffmpeg-Testbild) als `blob:` geöffnet, Modell `full` geladen, Bilder gelesen → «keine Person» (nicht «ließ sich nicht lesen») | «Laufanalyse …» | bestanden | bestanden |
| Hantelweg: Video geöffnet, erstes Bild gezeigt | «Hantelweg …» | bestanden | bestanden |
| Sprung: Video geöffnet, «Auswerten» erscheint (nur Vorschaubau) | «Sprung …» | bestanden | bestanden |
| MP4/H.264 (wie Telefone aufnehmen) | «MP4 …» | bestanden (Chrome for Testing hat H.264) | bestanden |
| Sicherung: JSON-Export (blob-Download) und Import | «Sicherung …» | bestanden | bestanden |
| Prüfmodus: Durchgang mit Kamera, Export JSON und CSV | «Prüfmodus …» | bestanden | bestanden |
| Trainingsplan: Import aus Datei, Export als Datei (nur Vorschaubau) | «Trainingsplan …» | bestanden | bestanden |
| Kein Kontakt zu fremden Herkünften außer dem eigenen Supabase-Projekt (das am Namensauflöser scheitert) | jeder Fall (`erwarteSauber`) | bestanden | bestanden |

**Web Worker:** die App startet keinen eigenen Worker (`new Worker` kommt im Code nicht
vor); MediaPipe rechnet im Hauptfaden. Einziger Worker ist der Service Worker
(`worker-src 'self'`), mit `importScripts('push-sw.js')` — beides geprüft über die
Registrierung und die Konsole des Service Workers.

## 4 Unterschiede Prüfumgebung ↔ Betrieb

| # | Unterschied | Hängt eine Funktion daran? | Jetzt abgedeckt? |
|---|---|---|---|
| U1 | **Kopfzeilen:** `vite preview` liefert `_headers` nicht aus — keine CSP, keine Permissions-Policy, kein COOP/CORP in allen übrigen ~2400 Prüffällen | ja: Videoanalyse (T2-3), zod-Probe (B1), jede künftige Ladeart | ja, diese Prüfung |
| U2 | **Rückfallregel:** beide liefern für jeden unbekannten Pfad `index.html`, auch für `/assets/fehlt.js` — Netlify aber mit `Cache-Control: immutable` (Regel `/assets/*`), vite preview mit `no-cache` | nachgeladene Teilpakete nach einer neuen Fassung (B3) | dokumentiert, Prüffall hält das Verhalten fest |
| U3 | **Cache-Control:** Betrieb `immutable` für `/assets/*`, `max-age=0, must-revalidate` sonst; vite preview überall `no-cache`; Prüffälle mit `route` arbeiten ganz ohne HTTP-Zwischenspeicher | Aktualisierung, Offline | Kopfzeilen geprüft; Laufzeit-Zwischenspeicher s. B2 |
| U4 | **Herkunft:** Betrieb `https://…netlify.app` bzw. eigene Domain, Prüfung `http://127.0.0.1` (sicherer Kontext). HSTS und `upgrade-insecure-requests` wirken unter http nicht | Service Worker, Kamera, Standort, Bluetooth verlangen sicheren Kontext — beide sind es | teilweise: HTTPS nicht nachgebildet (offen O2) |
| U5 | **Berechtigungen:** Prüfläufe erteilen sie vorab; im Betrieb fragt der Browser, Nutzer lehnen ab | Ablehnungspfade (Kamera «unterbrochen», Mikrofon «kein Zugriff», GPS «aus») | Ablehnungspfade in `cameraFake.spec.ts` u. a., nicht unter Kopfzeilen |
| U6 | **Geräte:** künstliche Kamera (Testbild), künstliches Mikrofon, gesetzter Standort; «GPU» in Software (SwiftShader) | Zählgenauigkeit, Bildrate, GPU-Rückfall | nein — nur Echtgerät (R12.19d) |
| U7 | **Codecs:** Prüfbrowser = Chrome for Testing; ob H.264 vorhanden ist, prüft der Fall selbst. Telefone liefern MP4/H.264, iPhones oft HEVC (`.mov`) | Videoanalyse mit echten Telefonvideos | MP4-Fall, wo der Browser es kann; HEVC nein (O3) |
| U8 | **Umgebungsvariablen:** Prüfbau setzt `VITE_RACE_WEATHER=on`, `VITE_CHECKIN_SHARE=on`, `VITE_BILLING=off`; Netlify setzt diese drei nicht. Rennwetter und Check-in-Freigabe sind im Betrieb aus — Prüffälle dafür prüfen also eine Fassung, die nicht ausgeliefert wird (laut `.env.example` so gewollt). Beim Paket-Upload (Weg 2 in `docs/auslieferung.md`) gilt `netlify.toml` gar nicht: dann trägt der Bau die Variablen der bauenden Maschine | Rennwetter, Check-in-Freigabe | Betriebsbau läuft hier mit; die Fachfälle der beiden Funktionen bleiben Prüfbau-Fälle |
| U9 | **Netz:** Prüfläufe sperren Supabase (`route.abort` bzw. hier Namensauflösung); im Betrieb ist der Dienst erreichbar — Anmeldung, Abgleich, Echtzeit (`wss`), Edge Functions, Beacon | alles mit Konto | CSP `connect-src` nennt Projekt-`https`/`wss` (statisch geprüft); Laufzeit mit echtem Dienst nicht (bewusst, kein Zugriff aufs produktive Projekt) |
| U10 | **Kompression, CDN, HTTP/2**, Netlifys eigene Kopfzeilen | nein (keine Funktion gefunden) | nein |
| U11 | **Browser:** nur Chromium; Safari/Firefox kennen manche Permissions-Policy-Namen nicht, Chromium auf Linux kennt `bluetooth` nicht (B4) | Bluetooth-Brustgurt | Kopfzeilentext geprüft |
| U12 | **Speicherstand:** jeder Fall startet leer bzw. mit Demo; im Betrieb liegen alte Zwischenspeicher einer früheren Fassung (`pose`, `voice`, `testbilder`) | Modell-/Laufzeitwechsel (B2) | nein — Vorschlag in B2 |

## 5 Befunde

| # | Schwere | Befund | Stand |
|---|---|---|---|
| B1 | niedrig | **zod-Probe verletzt die CSP bei jedem Start.** zod 4 prüft beim ersten Objektschema mit `new Function("")`, ob es Prüfer erzeugen darf; unter `script-src` ohne `'unsafe-eval'` wird das gesperrt und als Verstoß gemeldet («script-src eval @ index-*.js»). Funktional folgenlos (zod prüft dann ohne den schnellen Weg), aber jeder Start erzeugt einen Konsolenfehler, und echte Verstöße gingen im Rauschen unter. Gefunden vom Routen-Durchlauf. | **behoben:** `src/lib/zodOhneEval.ts` (`z.config({ jitless: true })`), in `src/main.tsx` vor dem ersten Schema eingebunden. Prüffall: Routen-Durchlauf und alle übrigen (jeder Verstoß scheitert). Keine Richtlinie gelockert. |
| B2 | mittel (schlummernd) | **Erkennungslaufzeit und Modelle ohne Fassung im Zwischenspeicher.** `/mediapipe/vision_wasm_internal.{js,wasm}` und `/models/pose_landmarker_{lite,full}.task` tragen feste Namen und liegen im Service Worker unter `CacheFirst`, Ablauf 1 Jahr (`vite.config.ts`, Cache `pose`). Wird `@mediapipe/tasks-vision` (im Bundle) aktualisiert oder ein Modell gleichen Namens ersetzt (R12.19a Skelett, R13), behalten bestehende Installationen bis zu einem Jahr die **alte** Laufzeit bzw. das alte Modell — neue JS-Schnittstelle gegen alte WebAssembly kann die Erkennung ganz brechen, ein altes Modell verfälscht still die Messung (am Satz stünde die neue Modellkennung). Heute nicht ausgelöst (1.1.0 fest). | offen — Vorschlag: Pfade mit Fassung (`/mediapipe/<tasks-vision-Version>/…`, `/models/<Prüfsumme>/…`) oder Cache-Name mit Fassung; betrifft `vite.config.ts` und `src/lib/pose.ts` (R12.19a/e) → Entscheidung Koordinator. |
| B3 | niedrig | **Fehlendes Teilpaket kommt als HTML mit `immutable`.** Die SPA-Regel `/* /index.html 200` gilt auch für `/assets/…`; ein nach einer neuen Fassung entferntes Teilpaket kommt als `text/html` (200) mit einem Jahr Cache-Dauer zurück. Der Browser weist es als Modul ab (`nosniff`); `RouteError` fängt das ab und bietet Neuladen an. Durch den Vorab-Zwischenspeicher selten. | offen — Vorschlag `_redirects`: vor der SPA-Regel `/assets/*  /404.html  404` (mit kleiner 404-Seite), dann bekommt ein fehlendes Teilpaket 404 statt HTML. Nicht geändert (Auslieferungsregel → Koordinator). |
| B4 | Hinweis | **`bluetooth` in der Permissions-Policy** ist Chromium auf Linux/Desktop unbekannt («Unrecognized feature: 'bluetooth'», Konsolenwarnung bei jedem Laden). Auf Android-Chrome bekannt und wirksam. Kein Fehler. | belassen; Prüffall prüft dann den Kopfzeilentext. |
| B6 | mittel | **Stiller Bau ohne Erkennung** (Hinweis aus R12.19d): `vite.config.ts` kopiert die Laufzeit nur, wenn `node_modules/@mediapipe/tasks-vision` da ist; sonst baut es ohne `public/mediapipe`, und die Kamera meldet «Erkennung läuft nicht». Die SPA-Regel verdeckte das in einer Statusprüfung (fehlende Datei → `index.html`, 200). | **abgesichert in der Prüfung:** der Prüfserver startet nicht, `scripts/auslieferungspruefung.sh` bricht ab, wenn `vision_wasm_internal.{js,wasm}` oder `pose_landmarker_{lite,full}.task` fehlen oder zu klein sind (`pruefeErkennung`); der Kopfzeilen-Fall prüft Typ und Größe statt nur 200; Prüffall `tests/pruefserverRegeln.spec.ts`. Der Bau selbst (`vite.config.ts`) scheitert weiterhin nicht — Vorschlag: `copyMediapipe` wirft, wenn die Quelle fehlt (Koordinator, berührt jeden Bau). |
| B5 | Hinweis | `upgrade-insecure-requests` und HSTS wirken unter `http://127.0.0.1` nicht; im Betrieb (HTTPS) ohne Wirkung auf eigene Anfragen. Kein Befund, nur nicht nachgebildet. | — |

Keine Funktion gefunden, die nur wegen der Prüfumgebung funktioniert und im Betrieb an
CSP oder Permissions-Policy scheitert — außer dem bereits behobenen T2-3 und B1.
Geprüft durch den vollständigen Routen-Durchlauf und die Geräte-, Video- und Dateifälle.

## 6 Änderungen an `public/_headers`

**Keine.** Die Richtlinie aus R12.16 T2-3 (`media-src 'self' blob:`) reicht für alle
geprüften Abläufe; keine Ausnahme wurde ergänzt. Vorschlag B3 betrifft `_redirects`, nicht
`_headers`, und ist nicht umgesetzt.

## 7 Offene Punkte

- **O1** B2 (Fassung der Erkennungslaufzeit und Modelle im Zwischenspeicher) — Entscheidung Koordinator, vor dem nächsten Modell- oder Bibliothekswechsel.
- **O2** HTTPS nachbilden (selbst signiertes Zertifikat; Service Worker brauchen dann `--ignore-certificate-errors`), damit HSTS/`upgrade-insecure-requests` mitgeprüft werden. Nutzen gering.
- **O3** HEVC/`.mov` vom iPhone: kein Prüfbrowser kann es hier; gehört zum Echtgeräte-Ablauf (R12.19d).
- **O4** B3 (`_redirects` für fehlende Assets) — Entscheidung Koordinator. Seit 23.12. auf `cloud/b-nachladen-klein` umgesetzt: 404 unter `/assets/`.
- **O5** Laufzeit mit echtem Supabase (Anmeldung, Abgleich, Echtzeit) unter Kopfzeilen: nur gegen ein eigenes Prüfprojekt, nie gegen das produktive.
- **O6** Prüfung in die Pipeline aufnehmen (eigener Schritt nach dem Bau), sobald CI-Zeit dafür da ist.
