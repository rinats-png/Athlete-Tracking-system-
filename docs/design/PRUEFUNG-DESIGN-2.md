# Unabhängige Prüfung: drei neu gestaltete Ansichten (Runde 2)

Stand: Zweig `cloud/s-design-pruefung-2` auf 57f88426, Produktionsbau, nur Chromium. Kein Produktcode geändert.
Ansichten: 098 Trainer-Start `/`, 102 laufende Uhr `/plan/uhr`, 104 Satzerfassung (`/plan/frei/…` und Plan-Player).
Prüffälle zu den Mängeln: `tests/abnahme-design-2.spec.ts` (rot, solange der Mangel besteht).

## Mängel

| Nr. | Schwere | Ansicht | Schritte | erwartet / gesehen | Datei:Zeile |
|---|---|---|---|---|---|
| M1 | hoch, neu | 104 | Freies Training, Katalog, Laufplan 5 km Basis, erste Einheit (nur Ausdauerblöcke) | Überschrift, Schliessen und Laufzeit wie zuvor. Gesehen: nichts davon, nur Blocktext und «Abschliessen». Ursache: der Kopf wird an den Satz-Log übergeben, der ohne Satz-Übung nichts zeichnet. Betrifft nach den Plandaten alle Einheiten ohne Satz-Übung in Lauf-, Hyrox-, Ganzkörper- und einem Kraftdreikampf-Plan. | `src/features/plan/SetLogger.tsx:391`, `:628`; `FreeTraining.tsx:328` |
| M2 | mittel, neu | 104 | Freies Training, gemischte Einheit (z. B. Kampfsport Schlagkondition, erste) | Überschrift oben. Gesehen: der Ausdauertext steht ohne Zusammenhang über der Überschrift, direkt unter der App-Leiste. Die Überschrift ist jetzt der Übungsname, der Einheitsname nur noch die kleine Zeile. | `src/features/plan/FreeTraining.tsx:325` |
| M3 | mittel, vorbestehend | 104 | Kniebeuge, Gewichtsfeld: 100000, 10000000 oder 1000000000000 | Meldung «nur 0 bis 1000», sonst nichts. Gesehen: Tausende «25 +» in der Scheibenzeile; rund eine Minute Stillstand; beim grössten Wert «Dieser Bereich lässt sich gerade nicht öffnen». Neuladen hilft, bestätigte Sätze bleiben, die Eingabe ist weg. | `src/features/plan/SetLogger.tsx:708-711`, `src/domain/plates.ts:33` |
| M4 | gering, neu | 098 | Trainer-Start ansehen | Vorbehalt zum Messstand sichtbar («Sie sind kein Urteil über eine Person»). Gesehen: nur noch hinter ⓘ. | `src/features/coach/CoachToday.tsx:108` |
| M5 | gering, teils vorbestehend | 104 | Gewicht 1500, -5 oder «90kg», Wiederholungen 8 | Die Taste nennt nur, was gespeichert würde. Gesehen: «1.500 kg × 8», «-5 kg × 8», «— kg × 8». Gespeichert wird nichts, die Meldung sagt das. Bei «90kg» nennt sie den Wertebereich statt «keine Zahl». | `src/features/plan/SetLogger.tsx:613-617` |
| M6 | gering, neu | 098 | Testtag in fünf Tagen | Als «Nächster Testtag» benannt. Gesehen: nur Datum und Titel. | `src/features/coach/CoachToday.tsx:96` |

Vorbestehend (alter Bau verhält sich gleich), ohne eigenen Prüffall:

- Plan-Player bei 320×690, oberster Scrollstand: «Satz bestätigen» liegt über den mittleren drei Zielen der unteren Navigation.
- Plan-Player und gemischte Einheit mit Sicherheitshinweis: die klebende Taste verdeckt beim ersten Blick den Hinweis oder die Werte; Scrollen gibt sie frei.
- 200 % Schrift: in «Alle Sätze» sind die Felder 34 px breit, die Werte nicht lesbar; im Vollbild wird der Übungsname zu «Knie…».
- Vollbild im Querformat 844×390: die Taste ragt 20 px unter den Rand, durch Scrollen ganz erreichbar.
- Trainer-Start: «1 Athleten · 1 Stationen» (`src/i18n/de.json:2364`).
- Uhr: Escape schliesst das Abschlussblatt nicht.
- axe auf der Satzerfassung: Überschriftenfolge (mässig), leerer Tabellenkopf (gering).
- Blocktext enthält eine rohe Übungskennung («EX_SPD_093»).

## Was in Ordnung war

- Vorbelegte Zahlen zählen nicht; bestätigt wird genau die Dosis auf der Taste (auch «82,5»). Unlesbares und zu Grosses wird nicht gespeichert, die Eingabe bleibt stehen, auch nach Neuladen. Der alte Bau nahm bei «90kg» still 100 kg als Satz; das ist behoben.
- Neuladen, Zurück, Schliessen mitten im Satz; Satz nachträglich ändern und löschen; Übung ersetzen; Vollbild und zurück; Pausenuhr nach Neuladen.
- Eine Umschaltung kg/lb gibt es in der App nicht.
- Uhr: Zeit stimmt nach Neuladen und Pause; +10 Sek. geht nicht über den Phasenanfang; Weiter, Runden, Gesamtzeit stimmen; kurzes Tippen und Wegziehen beenden nicht, Halten öffnet den Abschluss; Eingabetaste öffnet ihn ohne Halten; Escape und Zurück beenden nichts.
- 27 wählbare Vorlagen gestartet, die Worte passen; «Leiter» startet ohne Übung nicht (Taste gesperrt).
- Trainer-Start mit 0, 1, 8, 60 Athleten: Aktuell, Zu prüfen, Überfällig und «markiert» stimmen mit den Daten; keine Reihung nach Leistung, keine Gesundheitsaussage. «markiert» nennt jetzt alle, vorher höchstens drei.
- 320/390/820/1440 px, 844×390, hell und dunkel, 8 Sprachen bei 320 px: kein Querlauf, keine Tippziele unter 44 px (eigene Messung, Grundschrift). Lange Zahlen im kleinen Listenfeld bei 320 px um 3 px beschnitten.
- Tastatur: Reihenfolge folgt dem Aufbau, Fokus sichtbar. axe auf Trainer-Start und Uhr ohne Verstösse.
- Ohne Netz nach erstem Besuch: Uhr startet und übersteht Neuladen, Satz wird gespeichert, keine fehlenden Bilder.
- Sperren (Methoden 17/20, Schmerz, Abbruch): durch die drei Ansichten nicht geändert, zugehörige Prüffälle grün.

## Abgleich mit der Referenz

| Ansicht | Urteil | Grund |
|---|---|---|
| 098 | übereinstimmend (Bild abweichend) | Testtagkarte, Messstand mit drei Zahlen, Zuerst ansehen, Schnellzugriff. Motiv statt Foto; bei drei Einträgen liegt der Schnellzugriff unter dem ersten Bildschirm. |
| 102 | übereinstimmend | Kennung, «Runde 1 von 3», dunkle Karte mit Ring, Pausieren, +10 Sek./Weiter, Halten. Zusätzlich Kopf mit Gesamtzeit und Sperre, Einordnung, Rundenstriche. |
| 104 | teilweise übereinstimmend | Aufbau gleich. Übungsname doppelt, Felder mit −/+ höher, Tasten Kamera und Ersetzen, «Abschliessen» weit unten; ohne Einstellung öffnet zuerst das Vollbild. |

## Bestehende Prüffälle

32 Dateien zu Trainer-Start, Uhr, Satzerfassung, Training, `abnahme-trainer-formeln`, `abnahme-training`, `nebenwerte`, `testtag-rettung`, `abnahme-methodenklassen`: **478 grün, 44 übersprungen, 0 rot** (neuer Bau). M1 und M2 fängt keiner davon.

`abnahme-design-2`: neuer Bau 5 rot (M1, M2, M3, M5, M6); alter Bau 2 rot (M3, M5), 3 grün.

## Urteil

| Ansicht | Urteil |
|---|---|
| 098 Trainer-Start | bestanden mit Mängeln (M4, M6) |
| 102 Uhr | bestanden |
| 104 Satzerfassung | **nicht bestanden** (M1; dazu M2, M3, M5) |

## Nicht geprüft

Firefox, WebKit, echte Geräte, echter Vorleser, Ton und Vibration, Kamerazählung, Mikrofon, Uhr nach echtem Bildschirm-Aus (nur gestellte Zeit), Schriftvergrösserung über die Systemeinstellung (nur `font-size` 200 %), Heatmap und Check-ins mit grossem Bestand, Testlauf der übrigen Prüffälle.
