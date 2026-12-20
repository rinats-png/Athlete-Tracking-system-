# Vollbild-Workout: die Uhr dominiert

Stand: 27. Oktober 2026 · **Gebaut: Ansatz A + C, mit Querformat und
Sperre** (Entscheidung des Auftraggebers, 27.10.). Migration v46 und Sportfoto
als Ersatzbild nach Empfehlung. Aufnahmen: `mockups-neu/vollbild-timer/app/`.

## Umsetzung (Stand des Codes)

| Teil | Wo |
|---|---|
| Ergebnis (Runden, Wdh gesamt, Strecke), Runden aus der Uhr | `src/domain/workoutResult.ts` |
| Schema 46: `rounds`, `reps`, `distanceM` an der Tagebuch-Einheit | `src/lib/store/schema.ts` |
| Bühne: Gedrückthalten, Sperre, Segmente, Kennzahlen, Querformat | `src/features/workout/Stage.tsx` |
| «Ergebnis eintragen» (vorausgefüllt, «gemessen», Notiz, RPE Pflicht) | `src/features/workout/FinishSheet.tsx` |
| Rundenuhr im Vollbild (+10 s, Pause, Weiter, danach …) | `src/features/workout/ClockScreen.tsx` |
| Lauf im Vollbild | `src/features/workout/RunScreen.tsx` |
| Kraft: Karte (C) → «Vollbild» oder nach links wischen → Satz (A) | `src/features/plan/SetLogger.tsx`, `src/features/workout/SetStage.tsx` |
| Pause im Vollbild mit Laufzeit und Bild der nächsten Übung | `src/features/workout/RestRing.tsx` |
| Prüffälle | `tests/vollbild.spec.ts`, `tests/workoutResult.spec.ts` |

Beenden während die Uhr läuft nur durch Gedrückthalten; in der Pause oder
am Ende reicht ein Tipp. Mit Tastatur oder Vorlesehilfe löst der Knopf
sofort aus. Der Player behält seinen eigenen Abschluss (Rückmeldung,
Schmerz, Sätze); Runden aus Uhr oder Lauf im Player gehen dort (noch) nicht
in die Einheit ein, nur Dauer, RPE und Strecke.

## Auftrag

Startet ein Training, ist die Uhr der Bildschirm: Zeit, Runde, Wdh, Pause,
eventuell ein Bild der Übung. Nach dem Beenden lassen sich die restlichen
Ergebnisse eintragen (Runden, Wdh, Strecke …), nicht nur die Anstrengung.

## Bestand (was es schon gibt)

| Art | Bildschirm | Vollbild heute | Abschluss heute |
|---|---|---|---|
| Rundenuhr, Tabata, EMOM, AMRAP, Intervalle | `ClockScreen` `/plan/uhr` | ja, Phasenfarbe | `FinishSheet`: nur RPE |
| Lauf (GPS) | `RunScreen` `/plan/lauf` | ja, große Anzeige | `FinishSheet`: nur RPE |
| Geplante Einheit | `SessionPlayerScreen` `/plan/heute` | **nein** (Liste, Uhr nur bei Intervallblöcken) | RPE, Sätze aus dem Satz-Log |
| Freies Kraft-Training | `/plan/frei/neu` | **nein** | RPE, Sätze |
| Kamera-Zähler | `/plan/kamera` | ja | `FinishSheet` |

Dazu `QuickTimerPanel` (Schnell-Timer überall), `WorkoutSummaryScreen`
(`/plan/fertig`), Wake Lock, Ton- und Sprachsignale. Übungsbilder liegen für
72 Übungen vor (`src/data/exerciseImages.ts`); ohne Bild: Sportfoto oder nichts.

Lücke: Player und freies Kraft-Training haben keinen Vollbild-Modus, und der
Abschluss fragt überall nur die RPE ab.

## Vergleich (Mobbin, iOS)

| App | Was wir übernehmen | Link |
|---|---|---|
| Ladder | Pause als riesige Zahl über dem Übungsvideo, «Next → Satz 2 von 3» oben | <https://mobbin.com/screens/f17aa38b-027a-4a2b-85e7-f1e80d2e7270> |
| Peloton Strength+ | Karte mit Bild, Wdh links, Ring-Uhr Mitte, Gewicht rechts | <https://mobbin.com/screens/ddbad8c8-8a68-4c12-98d5-6475e8e7bb74> |
| Peloton Strength+ | Wdh nachtragen mit großem Ziffernblock | <https://mobbin.com/screens/53c77e8d-cc5b-4cdd-8d88-a032c65ab4fa> |
| pushr | eine Zahl, sonst nichts; Pause und Abbruch unten | <https://mobbin.com/screens/d3d094ca-12b3-4fc4-afcf-c608545bb8c4> |
| Nike Run Club | Vollfarbe, Zahl quer, Runde/Pace/Zeit am Rand | <https://mobbin.com/screens/6b506d61-b2e1-4690-9cf8-23aa94a80a7e> |
| Tonal | Pause groß, Vor/Zurück, «End workout» | <https://mobbin.com/screens/50541d0f-6dd5-4652-946c-0d3b655e616f> |
| WHOOP | Ring «Active 00:08», «Cancel set / Discard workout» getrennt | <https://mobbin.com/screens/986a0a78-b1ed-49aa-b42e-95d9857f0154> |
| Hevy | Satztabelle mit Pausenuhr je Übung | <https://mobbin.com/screens/84d786e6-f113-40e0-af52-c30dc8404b2d> |
| Bevel | Pausenzeit zwischen den Sätzen sichtbar, Ziffernblock | <https://mobbin.com/screens/2081248a-e1a9-4822-8593-dfa1344a2212> |
| Ladder | Abschluss als Tabelle Zeit/Effort/Wdh/Gewicht | <https://mobbin.com/screens/3daed3ec-2832-48af-9f73-0aab0d428f51> |
| Runna | «Save Workout»: Werte geschätzt markiert, Notiz, Runden | <https://mobbin.com/screens/e94ca238-da5d-4b5b-ab82-49f6039f99e2> |
| Fitbit | «Workout complete! How hard was that?» als Sheet | <https://mobbin.com/screens/3fb894d6-d70f-4e5f-b8b6-35b80761c974> |

Muster, das fast alle teilen: **eine** Zahl dominiert; Kontext (Runde,
nächste Übung) klein oben; drei Knöpfe unten (zurück/Pause/vor); Beenden
abgesetzt und gegen Fehltipp geschützt; Abschluss als Sheet mit
vorausgefüllten, korrigierbaren Werten.

## Was auf den Schirm gehört

| Element | Uhr/Intervall | Lauf | Kraft (Satz) | Kraft (Pause) |
|---|---|---|---|---|
| Große Zahl | Restzeit Phase | Zeit oder Strecke (wählbar) | Wdh-Ziel bzw. gezählt | Restpause |
| Phase / Kontext | «Runde 3», «Arbeit 5/8» | Intervall 3/8 | «Satz 2 von 4 · Ziel 8» | «Als Nächstes Satz 3/4» |
| Fortschritt | Segmente je Runde | Segmente je Intervall | Segmente je Satz | Ring |
| Bild | abgedunkelt dahinter | – | oben, 40 % | klein unten |
| Zusatz | Schläge (Vorschau), Gesamt, Ende ca. | Pace, Puls | kg, letztes Mal | −15/+15 s |
| Knöpfe | −10 s · Pause · Überspringen | Runde · Pause | −/+ Wdh · **Satz fertig** | Weiter |
| Beenden | gedrückt halten | gedrückt halten | Menü | Menü |

Immer: Wake Lock, Ton/Sprache an/aus, Gesamtzeit oben, Fortsetzen nach
Neustart (läuft heute schon über `kydon.workout.active.v1`), Sperrschirm
gegen Fehltipp, Querformat nur Zahl und Phase.

## Ansätze (Mockups in `mockups-neu/vollbild-timer/`)

**A · Fokus-Uhr (ein Rahmen für alle)** — `teil-1.jpg`
Eine gemeinsame Bühne `WorkoutStage` mit festen Plätzen (Kopf, große Zahl,
Unterzeile, Kacheln, drei Knöpfe, Beenden). Jede Art liefert nur ihren
Zustand. Kraft: Satz-Schirm → «Satz fertig» → Pausen-Schirm.
Vorteil: überall gleich bedienbar, einmal bauen, einmal prüfen.
Nachteil: Player-Umbau am größten.

**B · Phasenfarbe je Art** — `teil-2.jpg` links
Der heutige `ClockScreen`-Stil (ganzer Schirm in Phasenfarbe) wird auf
Player und Kraft übertragen; Bild klein im Kreis.
Vorteil: auf 3 m Abstand lesbar, nah am Bestand.
Nachteil: für Kraft wenig Platz für kg/Wdh; jede Art bleibt eigener Code.

**C · Karte + Wischen** — `teil-2.jpg` Mitte
Player bleibt eine Übungskarte (Bild groß, Wdh / Ring-Uhr / kg in der
Karte, wie Peloton). Nach links wischen = Vollbild-Uhr aus A.
Vorteil: Technik und Uhr gleichzeitig sichtbar.
Nachteil: zwei Ansichten, Wischen geht mit Kreide an den Fingern schlecht.

**Empfehlung: A, mit der Phasenfarbe aus B als Hintergrund.** Uhr-Arten
bekommen die Farbe (grün Arbeit, dunkel Pause, bernstein letzte 10 s),
Kraft bekommt Bild oben und Zahl Mitte. C nur als späteres Extra.

## Abschluss: Ergebnis eintragen — `teil-2.jpg` rechts, `teil-3.jpg` links

- Ein Sheet für alle Arten, Felder je Art. Gemessenes ist vorausgefüllt und
  als «gemessen» markiert, alles korrigierbar; Pflicht bleibt nur die RPE.
- Uhr/AMRAP: Runden (aus der Uhr), Wdh je Runde, zusätzliche Wdh (AMRAP:
  «12 Runden + 5»), Strecke optional, Notiz.
- Lauf: Strecke (GPS, korrigierbar), Intervalle geschafft, Notiz.
- Kraft: Sätze aus dem Satz-Log als Tabelle kg/Wdh/RIR, jede Zelle mit
  Ziffernblock; fehlende Sätze nachtragen; Zeit-/Streckensätze (seit v45).
- Danach wie heute `WorkoutSummaryScreen`, mit den eingetragenen Werten.
- Keine Bewertung im Abschluss. Vergleich mit früher nur über
  `domain/change.ts` (Regel 7), Normwerte gar nicht (Regel 6).

## Daten

- Kraft: passt in `workouts[].exercises[].sets` (reps, kg, durationS,
  distanceM seit v45). Keine Migration.
- Uhr und Lauf landen heute als Tagebuch-Einheit (`diarySessionSchema`:
  Art, Dauer, RPE, Notiz). Runden, Wdh und Strecke haben dort **kein Feld**.
  Vorschlag: **Migration v46**, drei optionale Felder an der Tagebuch-Einheit
  (`rounds`, `reps`, `distanceM`), Vorgabe `null`. Supabase: die Einheiten
  liegen im synchronisierten Dokument, also keine neue Tabelle, keine
  RLS-Änderung. Alternative ohne Migration: als `workout` mit Zeitsätzen
  ablegen. Das ist schief, weil eine Runde kein Satz ist.

## Bauweise

> Stand R12.0: gebaut als `src/features/workout/Stage.tsx` (Bühne),
> `SetStage.tsx` und `TimeStage.tsx`; die Anzeigelogik liegt in
> `src/domain/workoutClock.ts` und `src/domain/workoutResult.ts`. Die Namen
> unten sind der ursprüngliche Plan.

1. `src/domain/workoutStage.ts` (rein): aus Uhr-, Lauf- oder Satzzustand die
   Anzeige machen (große Zahl, Phase, Unterzeile, Fortschritt, Farbe).
   Prüffall in `tests/`.
2. `src/features/workout/WorkoutStage.tsx`: die Bühne (Plätze, Sperre,
   Querformat, Beenden halten, Bild über `exerciseImageUrl`).
3. `ClockScreen` und `RunScreen` auf die Bühne umstellen (Verhalten gleich,
   bestehende Prüffälle müssen grün bleiben).
4. `SessionPlayerScreen` und freies Kraft-Training: Knopf «Vollbild»; die
   Bühne zeigt den aktuellen Satz und die Pause (`RestRing` wird zur
   großen Uhr).
5. `FinishSheet` → `ResultSheet` mit Feldern je Art; Migration v46.
6. Texte in 8 Sprachen, `checkLocale`, Playwright-Prüffälle (Phone),
   Mockup-Aufnahmen.

Keine neue Bibliothek nötig. Die Fullscreen-API wird nur genutzt, wo es sie
gibt; auf iOS reicht `fixed inset-0` in der installierten PWA.

## Offen

- Runden/Wdh aus Uhr und Lauf auch in die Player-Einheit übernehmen
  (bräuchte Felder an der Plan-Erledigung, also eine weitere Migration).
- Die geplante Einheit selbst (Intervallblöcke der Regel) läuft noch mit der
  kleinen Uhr im Player; Vollbild dafür wäre der nächste Schritt.
