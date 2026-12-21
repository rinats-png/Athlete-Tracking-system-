# Website-Redesign W1 — Arbeitsstand

Branch `kydon-website-light`. Freigegebene Referenz: `docs/website-redesign-w1/video-17b/` (Commit `68eefcc`).

## Erledigt
- Dunkelmodus entfernt (`14ed7a3`); Entwicklungsabhängigkeiten gepinnt; Marke 17B (Signet, Wortmarke) in Kopf, Fuß und Abschluss.
- QR-Route `/go/`, Kampagnenprüfung, Testsuite (Chromium, Firefox, WebKit), axe, Lighthouse-Konfiguration.
- **Referenz umgesetzt** (`85066a2` und Folgecommits): elf Abschnitte, vier echte Sportvideos mit Überblendung alle 5,5 s, Pause, Wischen, Tastatur, reduzierte Bewegung, Autoplay-Sperre, Medienfehler (Startbild), Merch nur „Coming soon“ ohne Links, Bilder oder Preise, acht Sprachen, Tarife ohne Preise, Beispieldaten gekennzeichnet.
- Abschnittsvergleiche Referenz gegen Umsetzung (gerenderte Aufnahmen, Deutsch): 390, 768, 1024, 1440 px. Höhenabweichung je Abschnitt ≤ 4 px, Ausnahmen siehe unten.
- Zwei unabhängige Reviewer (Desktop 1440; Mobil 390 und Tablet 768): Befunde bearbeitet (Merch-Akzent „soon“, Szenenlinie, Absatzbreite, Tablet-Hero, Leitstand-Rahmen, Pakete mobil, Fuß).
- Zweite Reviewer-Runde nach den Korrekturen: **nicht durchgeführt** (siehe Offen).

## Messwerte (Lab, lokaler Preview-Build, je 3 Läufe)
| Lauf | Performance | A11y | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| Mobil | 0,99 / 0,99 / 0,99 | 1 | 1 | 1 | 2191 / 2107 / 2108 ms | 0 | 47–58 ms |
| Desktop | 1 / 1 / 1 | 1 | 1 | 1 | 471 / 468 / 469 ms | 0 | 0 |
- `/go/`: Performance 1, A11y 1, BP 1, SEO 0,63 (bewusst `noindex`).
- INP nicht gemessen (kein Lab-Wert in Lighthouse), Felddaten liegen nicht vor — nichts davon gilt als bestanden.
- Ursache früherer LCP-Werte > 2,5 s: Vorladen des Folgeclips konkurrierte mit dem ersten Bild; Folgeclip lädt jetzt erst 3 s nach dem Laden der Seite.
- axe (WCAG 2.2 AA) bei 390 und 1440 sowie `/go/` grün; Gesamtlauf Playwright: 142 bestanden, 32 übersprungen (Stichproben je Engine), 0 fehlgeschlagen.

## Abweichungen von der Referenz (bewusst)
- Kopfzeile zusätzlich mit Sprachwahl und Anmelde-Link (Referenz nur „Zur App“).
- „Gesundheitsdaten nur mit Einwilligung“ statt „ab 18“ (Altersgrenze 16/18 ist offene Betreiberentscheidung).
- Tarifname „Einstellungstest“ statt „Auswahltest“ (Benennung der App).
- Fußzeile: zusätzlich „Nutzungsbedingungen“ (rechtliche Pflichtlinks bleiben).
- Schaltflächen, Pillen und Fußlinks: Tippfläche 44 px, optisch wie Referenz.
- Wochentage 7 × < 44 px Breite (SC 2.5.8, ≥ 24 px) — passt sonst nicht in die Referenzkarte bei 390 px.
- Bei 320 px bricht die Hero-Aktionszeile um (Referenz +57 px).
- Merch „Coming soon“ in der Landessprache (fr, es, sv, da, nb, nl).

## Offen
- Zweite und dritte Reviewer-Runde auf gerenderten Aufnahmen (W1 verlangt drei).
- Echte Wiedergabe der Schleife Judo → Berglauf: im lokalen Chromium ohne H.264 nicht prüfbar (Test springt über); in Firefox/WebKit-Läufen nicht automatisiert bestätigt.
- Langsames Netz (gedrosselt) und Autoplay-Sperre nur über Code-Pfad, nicht als eigener Test.
- Seitenübergreifend: robots.txt, sitemap.xml, canonical und hreflang (brauchen öffentliche Domain und Sprach-URLs).
- Druckfreigabe der QR-Codes (Domain fehlt); `landing/qr/README.md` noch nicht geschrieben.
- Pexels-Quellenangaben im Dialog „Videoquellen“ vorhanden; Lizenzprüfung durch dich.
- Entfernte Alt-Abschnitte (Kreis, App-Bilder, Messfehler-Film, Profile, Trainer, Sportraster, HRV, mehr Funktionen, alte Preise) sind unter Commit `dfbfba9` abrufbar.
