# Fremdprüfung `cloud/diagnostik` (21808a89f) gegen `cloud/design-behebung-7`

Nicht vom Erbauer. Prüffälle: `tests/abnahme-diagnostik.spec.ts` (`test.fail` = offener Befund).

## Urteil: nicht bestanden

## Befunde

**B1 — Die Regel schaltet «offen» heute vollständig ab (schwer).** Der Bestand hat keinen einzigen Eintrag der Art `norm` (400 empirisch, 129 Orientierung, 46 modelliert, 0 Norm). `open` ist damit für jede Person falsch:
- Lever-Panel, «Heute», Performance: nie eine offene Achse.
- Gruppen-Heatmap: nie ein Muster.
- `planBlock` überspringt jede Achse mit `not_open`; der berechnete Block der Vorschau bekommt keine Einheiten, `focusDimension` ist immer leer.

Die Regel selbst entspricht E5. Die Folge ist in `docs/offen.md` nicht genannt (dort steht nur der alte Zusatz «nicht sichtbar») und braucht eine Entscheidung. Die angepassten Prüffälle arbeiten mit erfundenen Normen und bemerken das nicht.

**B2 — Alte Wortlaute behaupten Falsches (schwer, 8 Sprachen).** `performance.cards.gapNone` sagt weiter «Keine Achse mit hoher Anforderung unter der Referenzmitte» und erscheint, sobald irgendetwas eingestuft ist, auch bei einem Wert unter P10. `performance.dimensions.open` nennt ebenfalls die Referenzmitte. Ähnlich: `coachDash.heatmap.noPattern`, `coachToday.pattern.none` («unter der Anforderung»).

**B3 — Heatmap ohne Norm liest sich als Entwarnung (mittel).** Eingeordnete zählen im Nenner (`covered`), obwohl sie nicht offen sein können: «0 von 4», «Kein Muster». `patternKnown` müsste eine Norm verlangen.

**B4 — Alter der Messung (mittel, heute verdeckt durch B1).** `requirementGap` nutzt das 18-Monate-Fenster, `staerken.ts` die Höchstalter je Test. Eine 16 Monate alte Messung ist «offen», im Stärkenprofil ruht sie.

**B5 — Messfehler und fehlende Norm (Hinweis).** Berücksichtigt ist nur die Stichprobenbreite der Gruppe (Wert auf P25 ist nicht offen), nicht der Messfehler der Person. Ohne Norm sagt `athleteToday.gap.none` richtig «keine geprüfte Norm zeigt …»; dass es gar keine Norm gibt, erfährt man nicht. Ein Abbruch öffnet keine Achse (geprüft). Norm und empirischer Vergleich nebeneinander: die Achse folgt dem führenden Vergleich, `staerken.ts` der Norm; nur gelesen, nicht geprüft.

**B6 — Rangfolgen über verschiedene Tests bestehen weiter (mittel).** `week.win.title`/`week.drop.title` «Größter belegter Fortschritt/Rückgang» (`weekReview.ts`, sortiert nach Prozent), `coachDash.proof.bestGain` «Grösste belegte Verbesserung» (`coachProof.ts`), `yearReview.ts` und `largestRegression` wählen weiter nach Prozent (Wortlaut jetzt neutral). `docs/offen.md` nennt nur die neuen Wortlaute.

## Ohne Befund

- Testvorschläge: alte Messung gilt nicht mehr als «noch nichts vorliegt», `overdue` bleibt. Achsen nur mit Messungen ausserhalb des Fensters erhalten keinen Zusatz `feeds_weak_axis` mehr.
- `biggestChange`: keine Fundstelle mehr.
- `checkLocale`: alle sieben Sprachen stimmig; die geänderten Schlüssel sind überall nachgezogen.

## Angepasste Prüffälle

- `requirementGap.spec.ts`: der Grenzfall «genau an der Schwelle» entfiel; hier ersetzt (Wert auf P25).
- `mathematik-a.spec.ts`: die Eigenschaftsprüfung setzt `moeglichkeit` zufällig und prüft nur die Durchreichung. Die Herleitung prüft `diagnostik-schwerpunkt.spec.ts`.
- `coachSignals.spec.ts`: erfundene Norm statt Orientierung; kein schwächerer Schutz, aber kein Fall gegen den echten Bestand (ergänzt).

## Lauf

Prüfbau `scripts/cloud/bau.sh` (Vorschau), `phone`, ein Arbeiter, 20 betroffene Dateien: 274 bestanden, 20 übersprungen, 6 rot.

| Fall | Ausgangszweig | Einordnung |
|---|---|---|
| `trainerGruppe.spec.ts:51`, `:93` | grün | **neu rot**: kein Muster mehr (B1) |
| `advantage.spec.ts:96` | grün | **neu rot**: Start nennt den Stand der Achse nicht mehr (B1) |
| `trainerAlltag.spec.ts:198` | grün | wackelig, Wiederholung 3/3 grün |
| `umbau-w3-diagnostikpfad.spec.ts:66`, `:165` | rot | vorbestehend bzw. Bauart |

`abnahme-methodenklassen.spec.ts` braucht andere Bauten und wurde nicht fertig geprüft. a11y-Fälle nicht gelaufen. Kein Bildschirmabgleich.

## Nachprüfung 46707a0a2

### Urteil: nicht bestanden (ein neuer Befund N1)

| Befund | Stand |
|---|---|
| B1 «offen» überall aus | behoben: Lücke, Muster und Plan laufen als «Orientierung aus Gruppenvergleich» (unter P50), getrennt von `open` |
| B2 Referenzmitte | behoben, 8 Sprachen. Rest: `coachDash.heatmap.intro` sagt weiter «unter der Anforderung» |
| B3 «Kein Muster» ohne Norm | behoben |
| B4 Messalter | behoben (`requirementGapOf`, `zuAlt`). Angezeigt werden weiter Stand und Gruppe aus allen Messungen, eingestuft wird nur aus frischen |
| B5 Messfehler der Person | offen, siehe unten |
| B6 Rangfolgen | Wortlaute behoben; Auswahl nach Prozent bleibt, in `docs/offen.md` genannt |

**N1 — Planweg nennt die Orientierung «belegte Lücke» (schwer, 8 Sprachen).** `openDimensions`/`focusDimension` enthalten jetzt auch Orientierungsachsen. `PlanGateScreen` gibt sie an `gate.alt.block.whyGap` weiter: «weil eine belegte Lücke bei … liegt». Abhilfe wie bei `gap_orientation` in `coachRecommend.ts`. Daneben unscharf: `coachRec` Untertitel «belegter Lücke», `plan.intro` «für deine Lücken», `whySeveral` «Achsen sind offen».

**Kennzeichnung** sonst vorhanden: Lever-Panel, Heute, Performance, Heatmap (△ statt ▲), Trainer-Muster, Planvorschau, Plan-Empfehlung.

**Zur Entscheidung des Nutzers:** Aus der Orientierung entstehen wieder Planeinheiten. `staerken.ts` leitet aus demselben Vergleich nichts ab, die Doktrin verlangt «Ohne gemessene Lücke … wird nichts geplant», und der alte Satz «Orientierung reicht dafür nicht» wurde gestrichen. `docs/offen.md` beschreibt das, führt es aber nicht als offene Entscheidung.

**B5:** kein Hindernis, solange keine Norm im Bestand ist und die Orientierung so heisst. Die Schwelle P50 hat keinen Rand: 49,9 gilt, 50 nicht. Vor der ersten Norm entscheiden.

**Geänderte Erwartungen:** keine Abschwächung bei `requirementGap`, `mathematik-a`, `coachSignals`, `advantage` (nur fester Tag). `trainerGruppe` prüft die neuen Wortlaute und schliesst «offen» aus. Der Norm-Weg der Heatmap war danach ohne Fall; ergänzt.

**Lauf:** 7 betroffene Dateien: 61 bestanden, 6 übersprungen; 2 rot: mein neuer Fall (Testdaten, korrigiert) und `advantage.spec.ts:180` (bei Wiederholung grün, wackelig). Danach `abnahme-diagnostik` und dieser Fall 19/19 grün. `checkLocale` und `tsc -b` ohne Befund. Die übrigen Dateien des ersten Laufs nicht erneut gelaufen.

## Prüfung e5c833681 (Entscheidung 24.12., 19:00, Punkt 1)

### Urteil: nicht bestanden

**P2 — Übernommener Block (schwer, im Browser belegt).** `/plan/block` nennt keine Grundlage: die neue Notiz wird zwar gespeichert, aber dort nicht angezeigt. Stattdessen steht bei jeder Orientierungseinheit «Die Dosierung stammt aus der Regel „Maximalkraft ab 80 % 1RM“ … KYDON hat sie nicht verändert», obwohl keine Dosis vorgegeben ist.

**P1 — Nicht nur hinter dem Vorschauschalter (mittel).** `planBlock`, `openDimensions`, `whyOrientation` und `gap_orientation` fragen den Modus nicht ab. Im Bau `VITE_TRAINING_PLAN=on` entstehen aus Orientierung Einheiten, sobald Regeln geprüft sind (Prüffall). Heute ohne Wirkung auf den berechneten Plan, weil keine Regel geprüft ist; geprüfte Bibliothekspläne würden schon empfohlen (nur gelesen).

| Forderung | Befund |
|---|---|
| Keine Sätze, Last, Puls aus Orientierung | berechneter Plan erfüllt (auch nach Export/Import). Methodenname nennt «80 % 1RM», durch Hinweis erklärt, der im Block fehlt |
| Keine Steigerung | keine Vorgabe, also nichts zu steigern; `adaptation` greift nur an Satz-, RPE- oder Daueranteilen (gelesen) |
| Keine Defizitdiagnose | Planweg-Wortlaute neutral |
| Nutzer wählt | erfüllt |
| Grundlage sichtbar | Vorschau ja (Norm, empirisch, Orientierung, Modell getrennt); Block nein (P2). KYDON-Coach und Lücke nennen auch Modelle «Gruppenvergleich» |
| Faktoren | Vorschau trennt ehrlich; gerechnet werden nur Sportart, Alter, Trainingsalter, Tage. KYDON-Coach ohne diese Liste |
| Diagnostik unabhängig | erfüllt, keine Planung nötig |

**Regel-Wochenhäufigkeit (Hinweis, Entscheidung offen).** Zwei Einheiten je Woche kommen aus der Regel; das ist ein Methodenwert, nicht individuell, aber eine Umfangsvorgabe, die `plan-no-dose` nicht erwähnt.

**Bibliothekspläne (Entscheidung offen).** Wählt der Mensch eine Orientierung, rückt der KYDON-Coach passende Pläne mit eigenen Sätzen und Lasten nach vorn. Kennzeichnung als Orientierung vorhanden; ob das «allein keine individuelle Belastung» erfüllt, sollte der Betreiber entscheiden (nur gelesen).

**Geänderte Erwartungen `planTorAblauf`:** nicht abgeschwächt. Die Dosis-Erwartung ist durch «keine Dosis», Grundlage und Wahl ersetzt. Die Block-Ansicht prüft niemand (ergänzt: P2).

**Lauf** (Prüfbau Vorschau, ein Arbeiter): `planTorAblauf`, `trainingPlan`, `abnahme-diagnostik` 58/58 grün (P1, P2 als `test.fail`); `diagnostik-planen`, `coachRecommend` ohne Browser grün; `checkLocale` sauber. `tsc -b` bei überlastetem Rechner nicht abgeschlossen.

## Nachprüfung d40c45b89 (P1, P2, Häufigkeit, Bibliothekspläne)

**Ergebnis: integrierbar.** Der Befund betrifft nur diese Punkte und ist keine Abnahme.

- **P1 behoben:** Aus einer Orientierung plant nur die Vorschau (`planBlock`, `openDimensions`, `focusDimension`), auch bei geprüfter Regel.
- **P2 behoben:** Der Block nennt Art und Gruppe der Grundlage und behauptet keine Dosierung aus der Regel. Längste Notiz über alle Referenzen und 8 Sprachen: 178 von 200 Zeichen, nichts wird abgeschnitten.
- **Häufigkeit:** Sie ist leer voreingestellt, die Regel schlägt nur vor; ohne Wahl entsteht keine Einheit.
- **Bibliothekspläne:** Die Hauptempfehlung aus Orientierung ist als eigene Wahl gekennzeichnet.

Geprüft mit Vorschaubau: `planTorAblauf`, `trainingPlan`, `abnahme-diagnostik`, `diagnostik-planen`, `coachRecommend` 75/75 grün; `checkLocale` für 7 Sprachen und `tsc -b` ohne Fehler.

Hinweise, nicht blockierend: Die Alternativkarten tragen den Satz zur eigenen Wahl nicht (sie nennen auch keine Begründung). Gruppennamen liegen nur deutsch und englisch vor, in den übrigen Sprachen steht der deutsche Name (bestand schon).

## Nachprüfung der Integration 1d8266bd1 (Korrekturen des Integrators)

**Ergebnis: kein Prüffall abgeschwächt. `abnahme-ladezeit` ist freigabefähig.** Keine Abnahme.

- `abnahme-ladezeit`: geändert sind nur drei Zeilen mit der erwarteten Überschrift (französischer Gruss, enger gefasst als vorher); Zeit- und Größengrenzen unverändert.
- `score`: `insights.noFindings` wird von keinem Bildschirm mehr gezeigt; geprüft werden jetzt die gezeigten Leertexte.
- `sessionWhy`: Die Regeleinheit trägt nun eine Vorgabe, wie sie jede der fünf Regeln erzeugt. Der Zweig ohne Dosis (`why-nodose`) wird nirgends ausdrücklich erwartet.
- `abnahme-methodenklassen` Nr. 19 und `langzeit-ui`: nur die Eingaben des Menschen (Schwerpunkt, Häufigkeit) ergänzt, keine Erwartung entfernt.
- Code (`performanceAssess`, `communityCohort`, `raceSim`, Offen-Wortlaut de): kein Fehler gefunden. Ein Abbruch wird weiter nicht in die Kohorte gezählt und bekommt weder Bezug noch Urteil.

Lauf mit Vorschaubau (Browser unter Sperre): die fünf Fälle sowie `raceSim`, `schwellen-wettkampf`, `abnahme-design-5`, `r12-funktionen`, `formelklaerung`, `messalter`: 192 grün, 30 übersprungen (andere Bauschalter); Kohortenfälle aus `mathematik-a` 6/6. Die Schalterstellungen `off` und `on` liefen nicht.

Hinweis (Produkt, nicht durch diese Korrektur entstanden): Die HYROX-Analyse zeigt eine abgebrochene jüngste Simulation ohne Abbruchvermerk.
