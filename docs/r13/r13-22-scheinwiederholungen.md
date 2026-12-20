# R13.22-S · Scheinwiederholungen durch Seitenwechsel und falsch geschätzte Gelenkpunkte

Stand 2026-12-20. Paket R13.22-S (höchste Priorität der Betreiberergänzung, Punkt 2). Produktcode:
`src/domain/cycleStability.ts` (neu), kleine Haken in `src/domain/repCounter.ts`, neuer Grund
`unstable` in `src/domain/motionModels/types.ts`, Texte in allen acht Sprachen, `MOTION_ALGO_VERSION` 1.1.0 → **1.2.0**.
Prüfstand: `tools/motion-validation/scheinwdh/`. Aggregierte Ergebnisse: `docs/r13/r13-22-s/*.json`.
Kein Merge in `main`, kein Deployment.

**Kurzfassung.** Die Scheinwiederholungen in Ruhe entstehen überwiegend aus **kleinen, unruhigen Zyklen** (Umfang knapp über
dem Mindestumfang, Quellenwechsel der Körperseite mit Winkelsprung bzw. ein Weg, der weit länger ist als hin und zurück).
Der Zähler verwirft solche Zyklen jetzt als «nicht bewertbar: Messung unruhig» und zeigt sie im Prüfmodus. **Keine**
Wartezeit, **keine** Mindestgeschwindigkeit, **keine** Mindestdauer. Im synthetischen Negativsatz sinken die
Scheinzählungen bei Seitenflackern in Ruhe von 122–133 auf 33–34 (je 42 Fälle, neue Keime), in den Positivkontrollen und an realen
Entwicklungsdaten geht keine richtig gezählte Wiederholung verloren — außer 0 bis 3 von 192 bei Sätzen mit starkem Flackern.
**Ungelöst bleiben** ein Rest glatter Wanderungen ohne Quellensprung (Grenze der Einzelsignal-Auswertung) sowie echte Beugungen
(Hantel aufnehmen/ablegen, Positionswechsel), die gar kein Seitenfehler sind (Übungsprüfung, R13.22-N).

## 1. Ursachen (Befund)

Alle Zahlen dieses Abschnitts: synthetisch, Entwicklungssatz «klein» (Keime ab 9000).

| Aspekt | Befund |
|---|---|
| Zeitliche Stabilität der Gelenkpunkte | Wandert die verdeckte (ferne) Seite, ändert sich der Zählwinkel mit; die Glättung (`stepStream`) macht daraus eine glatte Bewegung. Allein das erzeugt Zyklen. |
| Kontinuität der Körperseite | `boundAngle` wechselt die Seite, wenn die andere ≥ 0,2 Sichtbarkeit besser ist, ≥ 0,5 s lang (`SIDE_SWITCH_VIS`/`SIDE_SWITCH_S`). Mit der Seite springt der Zählwinkel (Versatz der geschätzten Seite, 0,04–0,08 Rumpflängen ≈ 12–40°). **Der Sprung selbst ist der Schein-Weg.** «stabil» (R13.20-K) verhindert den Wechsel, nicht aber die Zählung. |
| Segmentlängen | Im Prüfstand nicht als eigene Ursache getrennt gemessen; als Schwelle taugt eine Proportion nur, wenn die erste verlässliche bekannt ist (pose-abhängig, siehe Variante `versatz`: verliert echte Wiederholungen). |
| Winkelsprünge | In der Diagnose am Entwicklungssatz fing die Regel unten (§4) 37 von 67 falsch gezählten Zyklen, darunter 27 von 30 Scheinzählungen in Ruhe, und 4 von 374 richtigen (alle durch Flackern selbst verformt). |
| Zeitweise Verdeckung | Sichtbarkeit wechselt zwischen den Seiten; im Generator ist die **Sichtbarkeit gegenläufig zum wahren Fehler** (die verrauschte Seite bekommt in «nah»-Fenstern 0,9). Reine Sichtbarkeits-Seitenwahl kann hier nicht gewinnen. |
| Erkannt ↔ nicht erkannt | Aussetzer (0,1–0,4 s) und mittlere Sichtbarkeit (`verdeckt_ruhe`) erzeugen im Negativsatz 0 Scheinzählungen (keine Ursache). |
| Kamerabewegung | Verwackeln, Einrichten der Kamera: 0 Scheinzählungen (die Auswertung bezieht Gelenke aufeinander, nicht aufs Bild). |
| Personenwechsel | Vorbeilaufende Person, Erkennung wechselt zwischen zwei Personen: 0 Scheinzählungen (Identitätsprüfung des Skelettmoduls). |

**Merkmale der Scheinzyklen** (`diagnose.mjs`, 441 gezählte Zyklen, davon 67 falsch): richtige Zyklen Median Umfang 133°, Weg-Effizienz
(2·Umfang/Weglänge) 1,08; falsche Zyklen Median 47°, Effizienz 0,73, Median 3 Richtungswechsel. Der Umfang allein trennt nicht
(flache echte Wiederholungen, bewusst verkürzte Bewegungen: R13.22-T); Umfang **und** Unruhe trennen.

## 2. Der eingefrorene Negativsatz (vor jeder Lösung festgelegt)

`tools/motion-validation/scheinwdh/negativsatz.ts`, synthetisch (Generator `tests/motion`) bzw. daraus durch Eingriffe auf Punkte,
Sichtbarkeit und Zeit verändert; keine Dateinamen als Eingabe, keine realen Daten. Keime 9000 + 100·Übung + 10·Gruppe + Wiederholung
(Störungen ab 9900). Umfang «klein» (3 Übungen × 2 Personen, 120 Negativ- und 120 Positivläufe) und «voll» (6 × 4).
`keimVersatz` erzeugt unabhängige Wiederholungen (5000, 8000).

Negativ (erwartet 0): `still30`, `still60`, `seitenwechsel_ruhe` (Sichtbarkeit wechselt, verdeckte Seite falsch geschätzt; vier
Spielarten), `seitentausch_ruhe` (links/rechts kippt), `fernseite_wandert`, `kamera_einrichten`, `hantel_aufnehmen`, `hantel_ablegen`,
`vorbeilaufend`, `personenwechsel`, `verdeckt_ruhe`, `positionswechsel`, `verwackeln_ruhe`.
Positiv (müssen bleiben): `standard`, `schnell` (Tempo 0,45), `kb_schnell` (Kettlebell-Schwung 0,4 s), `satz_seitenflackern`,
`satz_verwackeln`, `satz_verdeckt`, `satz_aussetzer`, `satz_vor_nach`, `satz_vorbeilaufend`.

**Zählung nach Zeit, nicht nach Anzahl** (`vergleicheZaehlung`): eine gezählte Scheinbewegung bei verworfener echter Wiederholung ist
falsch positiv **und** übersehen (nicht «zufällig richtige Summe»). Die Gesamtzahl gleich wahr, aber nicht richtig zugeordnet, wird als
`zufaelligRichtigeSumme` mitgeführt (in den Dateien unter `docs/r13/r13-22-s/`).

Der Prüfstand zählt **über den echten App-Weg** (`motionPipeline` → `countPrepared`), nicht über die Kurzwege der früheren Prüfstände.

## 3. Lösungsvarianten (Prüfstand, `varianten.ts`)

Alle gegen den App-Weg, nur die Quelle des Zählwinkels bzw. ein Nachfilter wurde ersetzt. Entwicklungssatz «klein»:
`seitenwechsel_ruhe` = Scheinzählungen / Fälle mit Scheinzählung / Fälle (12); `satz_seitenflackern` = richtig / wahr (48).

| Variante | Idee | seitenwechsel_ruhe | satz_seitenflackern | Urteil |
|---|---|---|---|---|
| `app` (Stand vor R13.22-S) | – | 30 / 6 / 12 | 44/48 (5 falsch pos.) | Ausgang |
| `versatz` | Versatz zwischen beiden Seiten an das erste verlässliche Verhältnis binden | 10 / 5 / 12 | **27/48** | verliert zu viele echte Wiederholungen (pose-abhängiger Versatz summiert sich) |
| `versatz_ausfall` | wie `versatz`, bei Ausfall auf die App-Wahl | 34 / 5 / 12 | 42/48 | wirkungslos |
| `schnell` | schneller Seitenwechsel (0,1 s) bei großer Lücke | 28 / 7 / 12 | 44/48 | wirkungslos |
| `gesamt` | Seite nach Gesamtsichtbarkeit (Zeitkonstante 0,1 s) | 29 / 7 / 12 | 43/48 | wirkungslos |
| `punktprobe` | Punktsprünge links/rechts (> 0,12 Rumpflängen in 0,5 s): schwächeren Punkt auf Sichtbarkeit 0 | 23 / 7 / 12 | 43/48 | schwach |
| `sprung` | Zyklen mit Quellenwechsel und Sprung ≥ 12° zählen nicht (jede Größe) | 8 / 3 / 12 | **6/48** | löscht fast alle echten Wiederholungen bei Flackern |
| `schnell_sprung`, `gesamt_sprung` | Kombinationen | 3–4 | 2–5/48 | wie `sprung` |
| **Zyklus-Ruhe** (Produkt) | knapp **und** unruhig → nicht bewertbar | **7 / 4 / 12** | 42/48 (0 falsch pos.) | **gewählt** |

Warum die Seitenwahl nicht reicht: Die Sichtbarkeit sagt hier wenig über den Fehler; wer die Seite «richtig» wählt, hat die Bewegung
der Gegenseite, die selbst falsch geschätzt sein kann. Warum nicht «jeder Sprung»: Echte Wiederholungen enthalten legitime
Seitenwechsel (ein Bein verdeckt das andere). Erst die **Kopplung an einen knappen Umfang** trennt.

Nicht umgesetzt (Begründung): Personen-Identitätsprüfung und Kamerabewegung per globaler Verschiebung — im Negativsatz 0 Scheinzählungen,
also kein Bedarf; die vorhandene Identitätsprüfung (`skeleton/identity`) bleibt.

## 4. Gewählte Lösung: Zyklus-Ruhe

`src/domain/cycleStability.ts` (rein). Pro Zyklus werden mitgemessen: Weglänge des geglätteten Zählwerts, Richtungswechsel (≥ 6°),
Quellenwechsel der Körperseite samt Sprung im Rohwinkel. Ein Zyklus wird **nicht gezählt**, wenn

1. sein Umfang **unter dem Doppelten des Mindestumfangs der Regel** liegt (`STABILITY_ROM_FACTOR` = 2; bei 35° also < 70°) **und**
2. entweder ein Quellenwechsel mit Sprung ≥ min(12°, ¼ des Umfangs) vorkam, **oder** die Weg-Effizienz (2·Umfang/Weglänge) < 0,8
   bei ≥ 2 Richtungswechseln.

Er bleibt als `skipped` mit `assessment.reason = 'unstable'` (`unassessable`, Perspektive «eingeschränkt beobachtbar») im Zähler und ist
damit im **Prüfmodus** sichtbar (`motionModel.reason.unstable`, acht Sprachen); die manuelle Korrektur in der Trainingsansicht
bleibt unverändert. Ein bereits abgelehnter oder nicht bewertbarer Zyklus bleibt, wie er ist. Gilt nur für Winkel in Grad
(`isDegreeMeasure`); bei «Prozent einer Körperstrecke» (Handhöhe, Spreizung) bedeuten Umfang und Sprung etwas anderes — ein erster Entwurf
ohne diese Einschränkung löschte alle fünf Wiederholungen von `kettlebell_clean_press` bei 12 Bildern/s (Prüffall `cameraCounter.spec.ts`,
«die vier neuen Regeln ebenso»); der Fehler wurde durch diesen Prüffall gefunden und behoben.

Einheitlich: dieselbe Stelle (`stepReps`) für App, Prüfmodus (`motionSession`/`stepPipeline`) und Prüfstand; kein zweiter Zähler.
Zwei Einstellwerte (12°, ¼ Umfang) wurden am Entwicklungssatz «klein» und an der K-Gruppe von R13.20-K festgelegt
(Abschnitt 6, «Grenzen der Belegung»).

**Warum keine Mindestdauer/Mindestgeschwindigkeit.** Eine feste Mindestdauer 0,5 s löscht 24 von 144 schnellen Wiederholungen
(Kettlebell-Schwung 0,36–0,44 s, `varianten.test.mjs`). Hier hängt nichts an Zeit oder Tempo: Prüffall «schnelle gültige Wiederholung
(0,36 s, 100°) zählt» (`tests/motion/zyklusRuhe.spec.ts`).

## 5. Ergebnisse (vorher/nachher, Intervalle)

«vorher» = derselbe Code ohne Zyklus-Ruhe (die als unruhig verworfenen Zyklen werden wieder mitgezählt, Variante `ohne_ruhe`; keine zweite
Zählung). Wilson-Intervalle (95 %) für Anteile, Bootstrap über Personen (Körperbauten des Generators) für Raten je Minute.
**«Person» ist hier ein Körperbau des Generators, kein Mensch.**

### 5.1 Synthetisch, Negativsatz (nur Generator)

| Satz | Seitenflackern in Ruhe: Scheinzählungen | Fälle mit Scheinzählung (Wilson) | je Minute (Bootstrap Person) | alle Negativgruppen |
|---|---|---|---|---|
| Entwicklung «klein» (Keim 9000 ff., **Schwellen hier eingestellt**) | 32 → 7 (12 Fälle) | 7/12 [0,32–0,81] → 4/12 [0,14–0,61] | 3,7 [1,7–4,4] → 0,8 [0,2–1,5] | 54 → 23 |
| Wiederholung «voll», Keim +5000 (**erst nach Einstellen gerechnet**) | 133 → 33 (42 Fälle) | 28/42 [0,52–0,79] → 15/42 [0,23–0,51] | 4,2 [2,9–5,6] → 1,0 [0,6–1,5] | 176 → 71 |
| Bestätigung «voll», Keim +8000 (**nach Festlegen der endgültigen Fassung**) | 122 → 34 (42 Fälle) | 27/42 [0,49–0,77] → 15/42 [0,23–0,51] | 3,9 [3,2–4,5] → 1,1 [0,8–1,5] | 160 → 69 |

Schlechteste «Person» (Scheinzählungen je Minute, alle Negativgruppen), Median je «Person»: Entwicklung 1,03 / 0,64 → 0,34 / 0,27;
Keim 5000: 0,81 / 0,57 → 0,25 / 0,22; Keim 8000: 0,60 / 0,56 → 0,33 / 0,20.

Gruppen ohne Scheinzählung vorher wie nachher (alle drei Sätze): `still30`, `still60`, `seitentausch_ruhe`, `fernseite_wandert`,
`kamera_einrichten`, `vorbeilaufend`, `personenwechsel`, `verwackeln_ruhe` (und `verdeckt_ruhe`, einmalig 1 → 0).
`positionswechsel`: 11 → 5 / 21 → 16 / 17 → 15.

Positivkontrollen (richtig nach Zeit zugeordnet / wahr, Keim 5000 und 8000): `standard`, `schnell`, `kb_schnell`, `satz_verwackeln`,
`satz_aussetzer`, `satz_vorbeilaufend`, `satz_verdeckt`, `satz_vor_nach` **unverändert**. `satz_seitenflackern`: 168/192 [0,82–0,92] →
165/192 [0,80–0,90] (Keim 5000), 166 → 166 (Keim 8000), 44/48 → 42/48 (Entwicklung); falsch positive 29 → 18, 21 → 15, 5 → 0. Die verlorenen
echten Wiederholungen sind durch das Flackern selbst stark verformte Messungen (Umfang 39–53°) — also Messartefakte, die der Zähler jetzt
als «unruhig» anzeigt statt zu zählen. Der Verlust liegt innerhalb der Intervallbreite, ist aber **nicht null**.

### 5.2 Reale Entwicklungsdaten (`reale-daten.json`)

Nur Entwicklungs- und Kalibrierungsgruppen; Testgruppen gesperrt und nicht geöffnet. Beachte: Die Daten des Mehrfach-Prüfsatzes sind
aus **Markern** abgeleitete Punkte (M, F), nicht Ausgaben eines Posenmodells. Sie prüfen deshalb, dass kein richtiger Zyklus verloren geht
und fremde Bewegungen nicht mehr zählen — den Seitenfehler selbst prüfen sie nicht.

| Datensatz | vorher | nachher |
|---|---|---|
| Mehrfach-Prüfsatz, real, **Negativ** (311 Fälle, 7 Personen): Fälle mit Zählung | 33 (10,6 % [7,7–14,5]) | 22 (7,1 % [4,7–10,5]) |
| – darunter ersetzt durch «bewusst abgelehnt» (unruhig) | 0 | 11 |
| Mehrfach-Prüfsatz, real, **Positiv** (98 Sätze, 15 Personen): richtig / wahr | 1065 / 1202 | 1065 / 1202 (unverändert) |
| Mehrfach-Prüfsatz, real verändert, Positiv (759 Sätze): richtig / wahr | 5246 / 6182 | 5246 / 6182 (unverändert) |
| Mehrfach-Prüfsatz, real verändert, Negativ (432 Fälle) | 28 mit Zählung | 28 (unverändert) |
| Mehrfach-Prüfsatz, synthetisch, Positiv: richtig / wahr | 1190 / 1228 | 1189 / 1228 (**1 Wiederholung verloren**: Kettlebell-Schwung, schräg, langer Rumpf) |
| Mehrfach-Prüfsatz, synthetisch, Negativ (155 Fälle) | 26 mit Zählung | 23 |
| MyDeadlift (Entwicklung, 131 Videos), MediaPipe: exakte Zahl | 103 | 103 (unverändert) |
| MyDeadlift (Entwicklung, 131 Videos), RTMPose: exakte Zahl | 120 | 120 (unverändert) |

Ermüdungs-Kniebeugen (M, Entwicklung und Kalibrierung) sind Teil des realen Mehrfach-Prüfsatzes (oben, Positiv): unverändert.
MyDeadlift hat Sollzahlen ohne Zeitmarken: dort sind nur Gesamtzahlen vergleichbar; zufällig richtige Summen sind möglich, hier ändert sich aber
nichts (kein Zyklus wurde verworfen).

### 5.3 Prüffälle

- `tests/motion/zyklusRuhe.spec.ts` (5): reine Prüfung der Regel, schnelle gültige Wiederholung bleibt, knapper zackiger Zyklus wird als
  «unruhig» sichtbar verworfen, derselbe Umfang gerade durchlaufen zählt.
- `tests/motion/scheinwiederholungen.spec.ts` (21): Negativgruppen (0 Scheinzählungen), Positivkontrollen, Flackern, und vier **erwartete
  Fehlschläge** (`test.fail`, nicht gelockert) für die Grenzen (§7).
- `tools/motion-validation/varianten/varianten.test.mjs`: der bisherige `todo`-Prüffall («Seitenwechsel in Ruhe …») ist ein echter Prüffall
  gegen den Produktzähler (Seitenwahl «fest»): 8 → 1 Scheinzählung in 6 Fällen (K-Gruppe von R13.20-K).

## 6. Grenzen der Belegung

- **Alles Synthetische ist vom selben Generator.** Die Negativsätze sind unabhängig *erzeugt* (andere Keime, andere Körperbauten, Eingriffe
  auf Punkte), aber Seitenversatz und Sichtbarkeit folgen den Annahmen des Generators. Ob echte Posenmodelle (MediaPipe, RTMPose) im
  Stand dieselben Scheinzyklen erzeugen, ist **an realen Videos nicht belegt**; die realen Daten dieses Pakets sind markerbasiert.
- **Eingestellt wurde am Entwicklungssatz** («klein») und an der K-Gruppe aus R13.20-K (Keim 7000 ff.). Danach wurde nur noch **bestätigt**:
  Keim +5000 erst nach dem Einstellen; Keim +8000 nach dem Festlegen der endgültigen Fassung (nur ein Viertel-Umfang-Zusatz, der am
  Keim +5000 nichts änderte). Der Rest-Befund (§7) wurde am Satz +5000 angesehen und **nicht** zur Nachstellung verwendet.
- Die gesperrten Testgruppen (MyDeadlift S04/S07, M S01/S06/S08, F05/F06/F10, N/P) wurden nicht geöffnet.
- Kein Videobild gesehen, keine Rohdaten im Repository.
- «Person» = Körperbau (4–5 Stück). Intervalle über so wenige Cluster sind Näherungen.
- **Nicht** nachgewiesen: Wirkung auf echten Smartphone-Aufnahmen (Pixel 10 Pro XL: R13.22-P), allgemeine Überlegenheit über Personen.

## 7. Was ungelöst bleibt

1. **Glatte Wanderung ohne Quellensprung.** Rest bei Seitenflackern in Ruhe: 33–34 Scheinzählungen in 42 Fällen (15 Fälle). Diese Zyklen
   sind glatt, haben einen Umfang von 35–60° und einen Richtungswechsel, also die Form einer flachen echten Wiederholung. Mit dem
   Einzelsignal (Zählwinkel) nicht trennbar; denkbar sind eine individuell kalibrierte Bewegungsspanne (Ausblick von R13.22-T) und der
   Vergleich beider Seiten über die Zeit. Der Schwellwert wurde dafür **nicht** verschoben (kein Lockern/Anziehen zur Statistik).
2. **Echte Beugungen sind keine Seitenfehler.** `hantel_aufnehmen` (6/15/11 Scheinzählungen je Satz), `hantel_ablegen`, `positionswechsel`,
   `satz_vor_nach` bleiben unverändert: Aufnehmen/Ablegen ist eine Hüft-/Kniebeugung, die unter einer Kniebeugen- oder Kreuzhebenregel zählt.
   Das gehört zur Übungsprüfung (R13.22-N) und zum Kontext (Satzgrenzen). Als `test.fail` im Prüffall festgehalten.
3. **Zeitweise verdeckte Kamera/Person** (kein Posenmodell im Prüfstand): nur Sichtbarkeitsmodell des Generators.
4. **Echte Geräte:** offen (R13.22-P).
5. Die Kopplung an den Mindestumfang bedeutet: ein Flackern, das einen Zyklus von ≥ 2 × Mindestumfang erzeugt, wird weiter gezählt.
   Teilwiederholungen als Sonderfall: R13.22-T (`partialRep`), dort ist die Abstimmung im selben Code (`repCounter.ts`, `extra.json`).

## 8. Aufwand und Folgen

- Ein zusätzlicher Zähler je Zyklus (Weg, Richtungswechsel, Quellenwechsel): vernachlässigbar.
- Neue sichtbare Wirkung: «nicht bewertbar (Messung unruhig …)» im Prüfmodus und in der Satzübersicht (`motionModel.reason.unstable`).
- Auswertungsfassung `MOTION_ALGO_VERSION` 1.2.0: Sätze verschiedener Fassung werden nicht verglichen.
- Keine Schemaänderung (kein Schema-Feld, keine Migration).

## 9. Reproduzierbarkeit

```bash
cd tools/motion-validation/scheinwdh
nice -n 19 node lauf.mjs --umfang klein --varianten app,ohne_ruhe --aus lauf.json          # Entwicklung
nice -n 19 node lauf.mjs --umfang voll --keim 5000 --varianten app,ohne_ruhe --teil 0/2 --aus h0.json   # Wiederholung (Teil 1/2 ebenso)
node statistik.mjs --name keim5000 --alt h0.json,h1.json --neu h0.json,h1.json --aus ergebnis.json --berichte <ordner>
node mydeadlift.mjs --aus md.json                                                              # MyDeadlift, Entwicklung
KYDON_RUHE=aus node ../mehrfach/index.mjs --variante scheinwdh/pruefsatz-variante.ts --name s-ohne-ruhe --gruppen entwicklung,kalibrierung
node ../mehrfach/index.mjs --variante scheinwdh/pruefsatz-variante.ts --name s-mit-ruhe --gruppen entwicklung,kalibrierung
node reale.mjs --md md.json --aus ../../../docs/r13/r13-22-s/reale-daten.json --berichte <ordner>
```

Dashboard-Berichte (Feld `art`): `/home/user/kydon-daten/_ergebnisse/berichte/r13-22-s-*-alt-neu.json` und
`r13-20v-s-{ohne,mit}-ruhe-*.json`.
