# Hantelweg in der App (E3)

Stand 28.10.2026. Freigegeben vom Auftraggeber am 28.10. (Weg der
Bewegungsanalyse: E3 «Hantel mit Maßstab»). Vorbild und Prüfstand ist das
Python-Werkzeug `bewegungsanalyse/bewegung/hantel.py`; die App rechnet
dieselbe Kette in TypeScript, ohne neue Bibliothek, ganz auf dem Gerät.

## Was der Nutzer sieht

Training → «Hantelweg messen» (`/plan/hantelweg`), auch im Übungsdetail
jeder Langhantelübung mit senkrechtem Hantelweg (Kniebeuge, Kreuzheben,
Bankdrücken, Drücken, Rudern, Gewichtheben; nicht bei Halteübungen —
`barPathSuits`).

1. Aufnahmehinweis: seitlich, Hantelachse zur Kamera (Scheibe rund), ganze
   Scheibe im Bild, wenn möglich 60 Bilder/s.
2. Video aufnehmen (Kamera-App über `capture`) oder wählen.
3. Optional die Scheibe im ersten Bild antippen; Scheibendurchmesser
   (Standard 45 cm, 20–60 cm).
4. Auswerten: das Video läuft sichtbar und verlangsamt, Bild für Bild;
   Fortschritt, Abbrechen.
5. Ergebnis im ruhigen Design: Bahn als SVG über dem ersten Bild,
   Wiederholungen, Tempo je Wiederholung **relativ zur schnellsten**,
   Tempoverlust im Satz mit Messfehler, Hinweise.

**Absolute Werte** (m/s mittel und Spitze, Weg cm, seitliche Spanne cm,
Bildrate, Scheibe in px, Maßstabsfehler) erscheinen nur im Vorschaubau
(`VITE_TRAINING_PLAN=preview`), mit «ungeprüft» und Fehlerband (±).

## Freigabe (Regel 7 und 11, Doktrin Nachtrag 1)

- Prüfstatus in `src/data/barPathValidation.ts` (`BAR_PATH_VALIDATION`,
  `review: unreviewed`), Sichtbarkeit in `absoluteVisible()`
  (`src/domain/barPath.ts`): geprüft → überall, ungeprüft → nur Vorschau.
- Ungeprüft bleiben die **absoluten** Werte: der Maßstab hängt an der
  Scheibe, die Erkennung am echten Video; geprüft ist nur an gerenderten
  Scheiben. Das relative Tempo ist skalenfrei (der Maßstab kürzt sich heraus)
  und wird immer gezeigt, mit dem Wort «Schätzung».
- Tempoverlust = schnellste gegen letzte Wiederholung (mittlere
  konzentrische Geschwindigkeit; Sánchez-Medina & González-Badillo 2011,
  Volltext nicht geprüft). Liegt er im Messfehler, sagt die App das und
  nennt keinen Wert. Weil die schnellste von selbst etwas zu hoch liegt, wächst
  das Band mit der Zahl der Wiederholungen (Faktor 1,96 bei zwei, 2,44 bei fünf,
  2,74 bei zwölf; `bestOfZ975`). **Keine Empfehlung** daraus (kein «Satz beenden bei x %»):
  dafür gäbe es keine geprüfte Regel.
- Kein Vergleich zwischen Tagen: der käme erst über `domain/change.ts`, wenn
  der Messfehler gegen ein Messgerät bekannt ist.
- Freigabe: Messung gegen Linearwegaufnehmer oder Kraftmessplatte, dann
  `review` mit Name und Datum setzen.

## Datenschutz und Speicherung

- Das Video wird als `blob:`-Adresse lokal geöffnet, nie hochgeladen, nie
  gespeichert; beim Verlassen wird die Adresse freigegeben.
- **Ab Schema 48 auf Wunsch die Zusammenfassung** (Knopf «Zusammenfassung
  speichern», `barPathEntry` in `src/domain/barPath.ts`, Liste
  `src/features/motion/MotionEntryList.tsx`): Wiederholungen, relatives
  Tempo je Wiederholung, Tempoverlust mit Band und Messfehler-Urteil,
  Bildrate, Scheibendurchmesser, Übung; m/s nur, wenn sie gezeigt werden
  durften (Vorschau oder geprüft). Nie Bahn, Bild oder Video. Jeder Eintrag
  trägt fest `unvalidated: true` und `analysisVersion`
  (`BAR_PATH_ANALYSIS_VERSION`). Die Liste zeigt die letzten 10 Einträge mit
  Datum, löschbar, **ohne Vergleich zwischen Tagen** (Regel 7: der
  Messfehler aus echten Sätzen fehlt). Ein Feld am Satz (`mcv`) bleibt
  offen bis zur Prüfung gegen ein Messgerät.

## Messkette (`src/domain/barPath.ts`, rein)

| Schritt | Umsetzung |
|---|---|
| Bild | RGBA → Graustufen (BT.601), Analysegröße: längere Seite 640 px |
| Kanten | Gauß σ 1,2, Sobel, Nicht-Maxima-Unterdrückung; Schwelle 18 % des 99. Perzentils, mindestens 20 |
| Kandidaten | Kreis-Hough über die Gradientenrichtung (beide Vorzeichen), nur im Radiusbereich; Radius aus dem Abstandshistogramm radialer Kanten |
| Verfeinerung | je 5°-Abschnitt der stärkste Kantenpunkt (subpixelgenau entlang des Gradienten), Ellipse (Kegelschnitt, kleinste Quadrate), zwei Durchgänge ohne Ausreißer; große Halbachse = Scheibenradius; Abdeckung des Umfangs ≥ 50 % |
| Wahl der Scheibe | Tipp: nächste Scheibe am Tipp. Ohne Tipp: 10 Stichproben, gewählt wird die Gruppe gleicher Größe und Lage mit der größten senkrechten Spanne (eine ruhende Scheibe im Hintergrund hat keine) |
| Verfolgung | Kalman, konstante Geschwindigkeit je Achse, echte Zeitabstände (variable Bildrate), Suche im Fenster um die Vorhersage; danach Rauch-Tung-Striebel (zweiseitig, ohne Phasenverschiebung) |
| Maßstab | Median des Durchmessers aus den ruhigsten 25 % der Bilder (Bewegungsunschärfe streckt die Scheibe) / Scheibendurchmesser |
| Wiederholungen | Wechsel der senkrechten Bahn mit mindestens 15 cm Hub (unten → oben) |
| Konzentrik | um die höchste Aufwärtsgeschwindigkeit; Beginn und Ende aus der Flanke 5–25 % der Spitze, linear bis null verlängert (am Nulldurchgang selbst ist die Kurve flach; gemessen war das Ende sonst ~15 ms zu spät, Bias −3 %) |
| Kennzahlen | Weg, mittlere (Weg/Dauer) und höchste konzentrische Geschwindigkeit, seitliche Spanne über die Wiederholung, größte seitliche Abweichung in der Konzentrik |
| Fehlerband | 95 %, relativ: 2 % Sockel + 1,96 · √(Maßstab² + Zeit² + Lage²); Maßstab = Streuung des Durchmessers / √n und 1 px / Durchmesser, Zeit = 0,5 / Bildrate / Dauer, Lage = √2 · Rauschen / Weg in px. Wie `pruefung.py`, aber als Formel statt Simulation am Gerät; die Prüffälle zeigen, dass die wahren Fehler darin liegen. Untergrenze für echte Videos |
| Hinweise | `tilted` (kleine/große Halbachse < 0,92, Kamera schräg), `lowFps` (< 50), `smallPlate` (< 50 px), `edge`, `fewDetections` (< 70 %), `noReps`, `notFound`; Tipp ohne Scheibe |

Videobilder liest `src/lib/videoFrames.ts` (gemeinsamer Leser, auch für
spätere Auswertungen): `requestVideoFrameCallback` mit `mediaTime`, das Video
hält nach jedem Bild an, bis gerechnet ist (Oberfläche bleibt flüssig); fehlen
Bilder, wird langsamer abgespielt; ohne Bild-Rückruf Suchen in 1/30-s-Schritten.
Das `<video>` hängt während der Auswertung sichtbar im Bildschirm (Browser
liefern Rückrufe nur für dargestellte Videos). Ablauf in
`src/features/motion/barPathRun.ts`, Bildschirm
`src/features/motion/BarPathScreen.tsx` (eigenes Teilpaket, Rechnung im
Teilpaket `barPath`, Startpaket unverändert).

## Prüfung (`tests/barPath.spec.ts`, künstliche Scheibe `tests/barPathSynth.ts`)

Nachbau von `synthetik.py` (`kuenstliche_hantel`): Kosinus-Bahn, Ermüdung
(Konzentrik 0,7 → 1,15 s), Bildrauschen σ 6, senkrechte Bewegungsunschärfe,
Person und Stange hinter der Scheibe, Störscheibe im Hintergrund, 640 × 360,
150 px/m (Scheibe 67,5 px), Hantelachse 15° gedreht. Gemessen am 28.10.:

| Fall | mittlere konz. Geschwindigkeit | Band (95 %) |
|---|---|---|
| 60 B/s | −1,3 … −0,4 % | 5,2–5,7 % |
| 30 B/s | −1,4 … −0,5 % | 6,0–7,5 % |
| 120 B/s, seitlich 5 cm | −1,1 … −0,6 % | 5,0 % |
| Scheibe 40 px | −1,0 … 0,0 % | 7,1–7,4 % |
| Hantelachse 28° (Hinweis «schräg») | −1,3 … +0,5 % | 5,2–5,7 % |
| Bildrauschen σ 14 | −1,1 … −0,5 % | 5,2–5,7 % |

Weg auf ±0,5 cm, seitliche Spanne auf ±0,3 cm, Maßstab auf 0,6 %. Dazu ein
Durchlauf im Browser: WebM (VP8) aus einem Canvas mit MediaRecorder
aufgenommen, durch den ganzen Bildschirm (Tipp, Auswertung, Ergebnis):
0,85 m/s gemessen bei 0,85 m/s gezeichnet, Tempoverlust 30 % bei 30 %.

**Was diese Prüfung nicht kann:** echte Scheiben (bunt, teilverdeckt,
Gegenlicht, mehrere nebeneinander), Kompression echter Telefonvideos,
Perspektive außerhalb der Scheibenebene. Deshalb bleibt m/s ungeprüft.

## Lizenz

Der Hantelweg nutzt **kein** MediaPipe-Modell: Kreis-Hough, Ellipse und
Kalman/RTS sind eigener Code ohne Modelldatei. Der Eintrag in
`public/third-party-notices.txt` nannte den Hantelweg bei MediaPipe; am
28.10.2026 berichtigt.

## Offen

- Prüfung gegen ein Messgerät (Linearwegaufnehmer) an echten Sätzen; danach
  `review` setzen und ggf. Kennzahlen am Satz speichern (Migration).
- Echte Hantelvideos zum Abgleich der Erkennung (auch für das Python-Werkzeug).
- Datenschutzerklärung: Satz zum lokalen Videozugriff (wie beim
  Kamerazähler, `docs/kamera-zaehler.md`) — nur nach Rückfrage.
