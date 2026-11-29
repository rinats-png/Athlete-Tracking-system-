# KYDON: Hallmark / Skandi

**Separater, klickbarer Designentwurf. Stand 29. November 2026.**

`index.html` mit `preview.css`, `preview.js` und `assets/` zusammen öffnen
bzw. lokal statisch ausliefern. Es gibt keinen Buildschritt, keine neue
App-Abhängigkeit und keinen externen Dienst. Die Vorschau ist nicht in die
React-App eingebaut und nicht veröffentlicht.

## Was enthalten ist

Zwölf eigenständige Hauptansichten: Heute, Training, Testen, Leistung,
Bewegung, Kalender, Fuel, Tagebuch, Gesundheit, Trainer, Bibliothek und
Mehr. Dazu eine dunkle Workout-Ansicht, Kontextdialoge und Hell/Dunkel.
Die Bedienelemente führen zu Ansichten, filtern, öffnen Erklärungen oder
sagen ausdrücklich, dass der dargestellte Produktablauf nicht angebunden
ist. Der Demo-Timer lässt sich starten, pausieren und zurücksetzen.

Einige zusätzliche Module der echten App werden unter Mehr nur eingeordnet
und in einem Dialog erläutert. **Der Entwurf ist nicht die vollständige
Neugestaltung sämtlicher Detailmasken, Rollen oder Grenzfälle.** Vor einer
Integration müssen alle bestehenden Routen und Freischaltungen zugeordnet
werden. Insbesondere ist die Vorschau-Navigation noch keine beschlossene
Änderung des bestehenden Lupen-Docks.

Alle Werte und Profile sind synthetisch. Es gibt keine Anmeldung, kein
Auslesen von Dateien, keine Kamera- oder Bluetooth-Anforderung, keinen
Service Worker, keine dauerhafte Datenspeicherung und keine App-API-Aufrufe.
Im Auswahlfeld Ansicht werden Beispiel, Leer, Laden und Fehler lediglich
als Gestaltungszustände dargestellt. Ein gezeichnetes Gelenkschema ist
keine ausgewertete Aufnahme. Fehlende Messfehler, Referenzen und fachliche
Freigaben werden nicht ersetzt.

## Gestalterische Herkunft

- KYDON-Basis: `d951eec986f17c9cc47ac6e58dae4c9903deb5af`.
- Designquelle: `src/styles/theme.css`, insbesondere die bestehenden
  Mondstein-/Mondlicht-Farben, Fontrollen und Radien.
- Produktgrenzen: `CLAUDE.md`, `docs/produktdoktrin.md`,
  `docs/design-ruhig.md`, `docs/offen.md` und die vorhandenen Bereichsdokumente.
- [Hallmark](https://github.com/Nutlope/hallmark), geprüfter Stand
  `04977e15f3dfd6ee4b74c887dac3eb52665d6c92`, App-Screen / Brand-Modus.
  Originales Brand-Scaffold und statischer Original-Linter wurden verwendet;
  die Regeln zu Zuständen, dunklem Modus, Diagrammen und Abschlussprüfung
  wurden auf die Vorschau angewandt. Keine Hallmark-Paketinstallation in KYDON.

Die skandinavische Richtung verändert Abstände, Dichte, Reihenfolge und
Zurückhaltung, nicht die Marke. Keine neue Gold-/Beigepalette und keine
generierte Sportfoto-Serie. Eine frühere Verwendung von Hallmark im
Bestand ist aus den geprüften Belegen nicht bestätigt.

## Schriften und Symbole

Die sieben WOFF2-Dateien stammen unverändert aus Kydons bestehendem
`marketing/instagram/fonts/`. Saira Condensed bleibt die Überschrift,
IBM Plex Sans die Leseschrift, IBM Plex Mono der Zahlenstil. Die zugehörigen
OFL-Texte aus den im Projekt vorhandenen Fontpaketen liegen unter
`assets/fonts/LICENSE-*.txt`.

Die 31 vereinfachten SVG-Symbole orientieren sich am bestehenden
Lucide-/Feather-Stil; sie sind keine behaupteten bytegleichen Paketkopien.
Der zugehörige Lizenzhinweis steht in `assets/LICENSE-lucide.txt`. Bei der
Produktintegration die bereits vorhandenen `lucide-react`-Komponenten
verwenden. Diagramme und beschriftetes Gelenkschema wurden für diesen
Entwurf erstellt und zeigen ausschließlich Beispieldaten bzw. Schemata.

## Tatsächlich ausgeführte Prüfungen

| Prüfung | Nachweis und Grenze |
|---|---|
| Baseline-Typprüfung | `npm ci --ignore-scripts --no-audit --no-fund`, danach `npm run lint`: erfolgreich. 939 für die Typprüfung benötigte Textdateien am Basiscommit per Git-Blob-Hash identisch geprüft. Kein vollständiger Produkttest. |
| JavaScript-Syntax | `node --check preview.js`: erfolgreich. |
| Hallmark, statisch | Originales `sloplint.mjs` auf **index.html und preview.css**, `--scope app --genre modern-minimal`: 0 FAIL, 0 REFLEX, 0 WARN. Dynamisches JavaScript-Markup ist nicht von diesem statischen Scan abgedeckt. |
| Browser-Navigation | Alle zwölf Hauptansichten geöffnet, Desktop- und Mobilaufnahmen erstellt. |
| Responsive | 1440 und 375 Pixel für die Hauptansichten; zusätzlich gezielte Fälle bei 320 und 768 Pixeln im responsiven Prüfrahmen. Keine physische Geräteprüfung. |
| Bedienung | Testsuche, Detaildialog mit Escape und Fokusrückgabe, Kalender-Tageswahl, Bewegungsmodus, Bibliotheksfilter und vier Datenzustände geprüft. |
| Timer | Start, beobachteter Zeitfortschritt, Pause und Rücksetzen auf 00:00 geprüft. |
| Hell/Dunkel | Sichtbar und anhand des tatsächlichen Theme-Zustands bestätigt. Training bleibt dunkel. |
| Ausgewählte Textkontraste | Rechnerisch mit den Originaltoken: Text 16,17:1 hell / 14,40:1 dunkel, Nebentext 6,28:1 / 6,63:1, primäre Aktion 4,80:1 / 12,68:1. Das ist keine Prüfung aller möglichen Zustands-/Flächenkombinationen. |
| Unabhängige Prüfung | Quelltext und ausgewählte Desktop-/Mobilbilder separat geprüft. Fokusverlust und zu kleine mobile Diagrammtexte wurden dabei gefunden und korrigiert. |

Die Browserprüfung verwendet den verwalteten Vorschau-Browser. Der
Hallmark-eigene Render-/Puppeteer-Modus wurde nicht parallel gestartet.
Automatischer statischer Scan und tatsächliche Browserprüfung sind deshalb
getrennt ausgewiesen. Der lokale Prüfrahmen ist kein Teil dieses Entwurfs
und wird nicht ins Repository übernommen.

Die Prüfung ist **keine vollständige WCAG-Abnahme**, kein fachlicher
Validierungsnachweis, keine Freigabe realer Gesundheitsdaten und kein
Nachweis der Funktionsgleichheit mit der bestehenden App. Vollbuild,
Produkt-E2E, Datenbank-RLS, echte Geräte und produktive Server wurden in
diesem Vorbereitungsschnitt nicht abgenommen.

## Spätere Übernahme

Nicht diese HTML-Datei anstelle der App ausliefern. Den Entwurf in
vorhandene React-Primitives, Bildschirme, Routen und den bestehenden
Theme-Mechanismus übersetzen. Fachlogik, Datenwege, Rechte und Texte
bleiben eigenständige Prüfgegenstände. Neue dauerhaft integrierte Texte
gehören weiterhin in alle acht Sprachen.

Startauftrag, Prüfprioritäten, Werkzeugauswahl und Aufwandsspannen:
[`docs/wiederanlauf.md`](../../docs/wiederanlauf.md).
