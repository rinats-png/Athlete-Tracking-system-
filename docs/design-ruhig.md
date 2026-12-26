# Ruhiges Design: neu geordnet, nichts weggelassen

Stand: 27. Oktober 2026 · **Entwurf, noch nicht gebaut.** Mockups:
`mockups-neu/ruhig/teil-1.jpg` … `teil-5.jpg`. Vorbild ist der
Vollbild-Workout-Entwurf (`docs/vollbild-workout.md`).

## Befund

Die App wirkt dicht: jeder Block trägt einen Erklärsatz, Karten stecken in
Karten, jeder Bereich hat ein Titelfoto, unten liegen bis zu sieben Symbole
und ein schwebender Plus-Knopf, Formulare stehen dauerhaft offen.

## Regeln

1. **Eine** Hauptaktion je Bildschirm, als einziger heller Knopf.
2. Über dem Falz höchstens drei Blöcke.
3. Zahl groß (Saira), Wort klein. Keine Sätze in Karten, höchstens eine
   Unterzeile.
4. Erklärungen hinter ⓘ (Sheet) oder als Aufklappfeld ⌄.
5. Keine Rahmen in Rahmen. Abstand statt Linien und Kopfzeilen-Etiketten.
6. Foto nur noch oben in Heute (Einheit), Test-Detail, Übung und Einheit.
7. Listen sind Zeilen mit einem Wert rechts.
8. Formulare als Sheet; selten Genutztes unter «Mehr Optionen».
9. Navigation: Heute · Training · ▶ Start · Test · Leistung. Alles andere
   (Woche, Tagebuch, Fuel, Gesundheit, Belastung, Läufe, Fragen, Termine,
   Peak Week, Freigaben, Einstellungen, Recht) unter «Mehr» hinter dem
   Avatar oben rechts, als geordnete Liste.
10. Pflicht-Hinweise bleiben **sichtbar**, nur kürzer: Messfehler als
    Etikett «± ?» neben jeder Veränderung, «fachlich ungeprüft» als
    Etikett im Kopf, «Selbsteinschätzung» unter dem Check-in. Der volle
    Text steht im Sheet bzw. im aufgeklappten Feld (Doktrin, Regel 7 und 11).

## Bildschirme im Entwurf

| Bildschirm | Neu geordnet |
|---|---|
| Heute | Einheit mit Start, drei Kennzahlen (Datenlage, Kerntests, Tage bis Wettkampf), Veränderungen als Zeilen, Check-in als eine Zeile; darunter «Als Nächstes» (nächster Test, größte Lücke, Woche) |
| Check-in | eine Frage je Schirm, große Antwort, Trainer-Schalter und Hinweis bleiben |
| Training | Woche als Leiste mit heutiger Einheit, vier Wege ohne Plan, Zuletzt, Kalender, Bestwerte |
| Plankalender | ein Tag je Zeile, Antippen zeigt Übungen, Start und Verschieben |
| Mein Plan | Einheiten-Liste; «Einheit hinzufügen» als Sheet |
| Test-Katalog | Suche, eine Chip-Zeile, Kerntest-Fortschritt, Bildkacheln mit Name und Stand |
| Test-Detail | drei Eckdaten, ein Knopf, Ablauf/Ausrüstung/Sportarten/Quelle aufklappbar |
| Leistung (Wert) | große Zahl, Verlauf, Messungen, Erklärung und Methode aufklappbar |
| Mehr | Profilkopf und drei Gruppen |
| Tagebuch | Werte als Zeilen, Eingabe nur in der angetippten Zeile |

## Umbau (Vorschlag)

1. Bausteine: `Row`, `Disclosure`, `InfoSheet`, `StatTile`, `Sheet`,
   neue Tab-Leiste mit Start-Knopf; Abstände und Flächen in `theme.css`.
2. Heute, Training, Test, Leistung, Mehr umstellen (je ein Schritt mit
   Prüffällen und Aufnahmen).
3. Übrige Bereiche (Woche, Tagebuch, Fuel, Gesundheit, Belastung, Läufe,
   Profil, Trainer-Seiten) nach denselben Bausteinen.
4. Erklärsätze wandern in die Sheets; die Texte selbst bleiben, nichts
   wird gelöscht. Neue Bedienwörter in 8 Sprachen.

Keine neue Bibliothek, keine Schemaänderung.

## Helligkeit (Rückmeldung 27.10.: «zu dunkel»)

Der Entwurf lag fast auf Schwarz (#0B100E), die Karten (#151B19) setzen sich
kaum ab. Das alte Design wirkt heller durch den grünen Schein oben und
hellere Flächen. Varianten in `mockups-neu/ruhig/helligkeit/`:

| Variante | Grund | Karten | Wirkung |
|---|---|---|---|
| Jetzt | #0B100E | #151B19 | schwer, wenig Tiefe |
| A · Lichtschein | #0E1513 + grüner Schein oben | #1C2622 | wie das alte Design, nur ruhiger |
| B · Graphit | #161E1B | #222C28 + feine Kante | kein Schwarz, neutral |
| C · Tiefgrün | #123129 → #0B1A16 | #15302A | Markenfarbe trägt den Grund |
| D · Hell + dunkler Sport | #F2F5F3 | weiß; Einheit, Timer, Workout dunkel | Alltag hell, Training im Fokus |

**Entschieden (Auftraggeber, 27.10.): A für Dunkel, D für Hell.** Umgesetzt
in `src/styles/theme.css` (Flächen, Linien, Atmosphäre; Kontrastprüfung
`tests/contrast.spec.ts` grün), Aufnahmen in `mockups-neu/farben/`.

Ursprüngliche Empfehlung: A oder C als Dunkel-Thema und D als Hell-Thema; der
Wechsel folgt der Geräteeinstellung (gibt es schon). Workout und Timer
bleiben in jedem Fall dunkel: dort zählt Kontrast auf Abstand.

## Offen

- Passt die Navigation (4 Bereiche + Start, «Mehr» hinter dem Avatar)?
- Titelfotos in den übrigen Bereichen ganz weg oder klein in der Zeile?
- Reihenfolge: zuerst Vollbild-Workout oder zuerst das ruhige Design?
