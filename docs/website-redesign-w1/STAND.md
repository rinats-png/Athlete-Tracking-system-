# Website-Redesign W1 — Arbeitsstand

Branch `kydon-website-light`. Vorher-Stand: `d785cd0` (unverändert vor `14ed7a3`).

## Erledigt
- Dunkelmodus entfernt (`14ed7a3`): Umschalter, Systemerkennung, gespeicherte Wahl, `theme-init.js`, dunkle Bilder, dunkle Tokens. Browserprüfung mit Systemdunkelmodus: Hintergrund hell, kein Umschalter.
- Entwicklungsabhängigkeiten der Landingpage, exakt gepinnt: `@playwright/test` 1.66.1, `@axe-core/playwright` 4.14.1, `@lhci/cli` 0.18.0.
- Vorher-Bestand (`d785cd0`): Build grün. Telefon 390 px und Desktop 1440 px ohne Konsolenfehler. Telefon ohne horizontalen Überlauf (scrollWidth 390). Abschnitte: header, top, kreis, app, messen, film, training, trainer, sport, daten, kosten, hrv, Fußbereich.

## Marke (17B)
- Signet und Wortmarke in Kopf und Fußzeile, gestapeltes Logo im Hero, Favicon, Touch-Icon, Social-Bild und Metadaten umgesetzt (siehe `landing/README.md`).
- Probe: Build grün, keine Konsolenfehler, alle Markendateien laden, Seitenverhältnisse entsprechen den Originalen.

## Offen
- QR-Infrastruktur (konfigurierbare URL, Kampagnenroute, SVG/PNG, Scanprüfung).
- Gestalterischer Neubau: Training, Trainer-Leitstand, Kosten und Schluss sind nur auf helle Tokens umgestellt, nicht neu gestaltet.
- Testsuite (Playwright Chromium; Firefox und WebKit sind in `/opt/pw-browsers` nicht vorhanden und noch nicht installiert).
- Lighthouse-Läufe, axe-Läufe, Designreviews, Abschlusspaket.
- Ausgelieferte dunkle Sportbilder in `public/sport/*-dunkel.webp` sind ungenutzt und noch im Repo.
