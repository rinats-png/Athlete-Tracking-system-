# Bewertungsarchitektur: sechs getrennte Auswertungen

Stand 23.12.2026, zuletzt `cloud/b-referenzen-2`. Gebaut und geprüft vom Erbauer, **nicht abgenommen**.
Grundlage: Betreiberentscheidungen 23.12. ([Abschnitt 2](masterauftraege/08-BETREIBERENTSCHEIDUNGEN-2312.md), [Entscheide 02 bis 05, 22, 24, 25](masterauftraege/09-BETREIBERENTSCHEIDUNGEN-2312-1300.md)).

| Wo | Was |
|---|---|
| `src/domain/evaluation.ts` | Schnittstelle: `evaluateResult()` liefert je Ergebnis alle sechs Auswertungen |
| [forschung/AUSWERTUNGSARTEN.md](forschung/AUSWERTUNGSARTEN.md) | alle 161 Tests mal sechs Arten mit Grund und Quelle, erzeugt mit `npm run status:auswertungen -- --stand` |
| `src/domain/rankDisplay.ts` | wie genau ein Platz gezeigt wird: Bereiche zwischen Marken der Quelle und Viertel, nie ein einzelner Rang |
| `src/domain/referenceClass.ts` | welche Quelle modelliert und welche abgezählt ist |
| `src/domain/protocolDeviation.ts` | abweichender Ablauf und abweichende Zahl der Versuche |
| `src/data/observationReferences.ts` | Beobachtungswerte ohne Einordnung (FMS) |
| `docs/forschung/auswertungsarten.json` | fachliche Zuordnungen, die der Code nicht hergibt |
| [forschung/GRUPPENSTATISTIK.md](forschung/GRUPPENSTATISTIK.md) | Unsicherheit je Gruppengrösse |
| `tests/bewertungsarten.spec.ts` | Prüffälle je Art; einer bricht ab, wenn die Übersicht veraltet ist |

## Die sechs Arten

| Art | Frage | Bezugsgrösse | Stufe (Schwach bis Elite) |
|---|---|---|---|
| A Norm (`norm`) | Wo liege ich in einer geprüften Norm? | Gruppe, für die die Quelle selbst eine Norm aufstellt | ja |
| B Empirisch (`empirical`) | Wo liege ich in einem geeigneten Datensatz? | abgezählte Personen, etwa ein Wettkampffeld | nein |
| Modelliert (`modelled`) | Wo liege ich in einer gerechneten Verteilung? | Werte aus einem Modell oder simulierten Daten, auch wenn die Quelle sie Norm nennt | nein, keine Normfreigabe |
| C Orientierung (`orientation`) | Wie liegt mein Wert zu veröffentlichten Werten? | Gruppe einer Studie, Protokoll oder Gruppe passt nicht genau | nein |
| D Entwicklung (`development`) | Was hat sich geändert? | eigene frühere Messungen | nein |
| E Ziel (`goal`) | Wie weit ist es noch? | selbst gesetzter Wert | nein |

## Regeln

1. **Nie verrechnen.** Jede Auswertung hat einen `basisKey`. Nur bei gleichem Schlüssel dürfen Werte in ein Diagramm oder einen Mittelwert.
   Beim Fremdvergleich enthält er Art, Sorte der Zahl (Platz, Abstand zu Median oder Mittel), Studie, Geschlecht, Alter, Gewichtsklasse und Gruppe.
   Verschiedene Tests teilen ihn nur bei Platz oder Klasse in derselben Gruppe. Abstände in Prozent tragen den Test im Schlüssel und kommen nie gemeinsam in ein Netz.
   Ein Netz über mehrere Tests nimmt bei Entwicklung und Ziel nur `net`: das Urteil gegen den eigenen Ausgangswert (mit Zeitraum an jeder Achse) oder den Anteil des eigenen Wegs zum Ziel. Nie Rohwerte oder Prozentänderungen verschiedener Tests.
2. **Kein Ersatz.** Fehlt eine Art, steht der Grund da (`reason`). Eine andere rückt nicht nach.
3. **Norm nur mit Anspruch.** Eine Norm braucht das Kennzeichen `normative`, ein passendes Protokoll und Güte A oder B. Die Art hängt an Bindung und Güte der Quelle, nie an der Zahl der Personen; die Grösse bestimmt nur, wie viel gezeigt wird.
4. **Kein Rang aus Mittelwert und Streuung.** Bei B und C darf der Platz in der benannten Gruppe stehen (Viertel, Rang mit Bereich, Abstand zur Mitte), so fein, wie Entscheidung 06 es für die Grösse zulässt, immer mit Gruppe, Personenzahl und Quelle. Nie Note, Stufe, Punktzahl, Ampelfarbe oder eine Folge daraus (Klärung der Abnahme zu Kriterium B4, 23.12.).
   Unter 120 Personen heisst das nur Mitte und Abstand. Ab 120 steht der belegte Bereich da («zwischen P50 und P75»), nie ein einzelner Rang.
   Das **Viertel in Worten** gibt es zurzeit nur im Wettkampffeld. Eine Studie bekommt es erst, wenn sie selbst sagt, dass ihre Quartile an Personen abgezählt sind, und Gruppe, Haltung und Kennzahl passen.
   **An einer Grenze stehen beide Seiten.** Liegt der Wert im 95-%-Bereich einer Marke, nennt die App beide Viertel und den Grund, bei feineren Marken den Bereich über die Marke hinweg.
   Liegt er in den Bereichen zweier Viertelgrenzen, gibt es kein Viertel. Das ist keine Schwelle, die Breite folgt aus der Personenzahl (`rankInterval`).
   Den Messwert dazu rechnet die App aus den Nachbarmarken. Bei den zwölf Gruppen von Pratt deckt sich das mit unabhängig gerechneten Bereichen (`docs/forschung/QUARTILPRUEFUNG.md` auf `cloud/s-quartile`);
   bei den Wettkampfgruppen stimmt die Breite im Mittel, einzelne Gruppen weichen wegen vieler gleicher Lasten um die Hälfte ab.
5. **Entwicklung nur gegen den Messfehler** (`src/domain/change.ts`). Vorher heisst es «beobachtet» oder «vorläufig».
6. **Ziel mit Sicherheit.** `certainty` sagt, ob der Abstand grösser ist als die Schwankung einer Messung.
7. **Güte der Messung und Güte der Quelle bleiben zwei Angaben.**
8. **Ohne Rechenregel keine Auswertung.** Für Messungen, deren Zahl keine Rechenregel hat (`isUndefinedMeasure`, heute nur alte Punktwerte von `taaa_test`), gibt es weder Entwicklung noch Ziel; der Wert bleibt sichtbar.

## Zählung

Aus dem Skript. Ein Test kann mehrere Arten tragen, die Zeilen ergeben zusammen nicht 162.

| Art | ja | bedingt | nein, keine passende Quelle | fachlich nicht sinnvoll |
|---|---|---|---|---|
| Norm | 0 | 18 | 139 | 5 |
| Empirisch | 3 | 10 | 144 | 5 |
| Modelliert | 3 | 0 | 154 | 5 |
| Orientierung | 17 | 32 | 108 | 5 |
| Entwicklung | 90 | 72 | 0 | 0 |
| Ziel | 90 | 72 | 0 | 0 |

Ohne sinnvolle Auswertung ist kein Test. Für 142 Tests gibt es Entwicklung und Ziel, aber keinen Fremdvergleich.

- Kniebeuge und Kreuzheben zählen nur noch als empirisch: Kleine Wettkampfgruppen (unter 120 Personen) galten vorher als Orientierung (Mangel BW-2 der Abnahme).
- **ja** heisst: für mindestens eine passende Person heute möglich, mit einer passenden Messung nachgerechnet.
- **bedingt** bei Norm, Empirisch und Orientierung: Quelle vorhanden, noch nicht eingebaut oder mit offener Bedingung. Bei Entwicklung und Ziel: möglich, wenn Gerät, Vorgabe oder Aufbau gleich bleiben.
- Die ursprünglich 47 bedingten Orientierungen sind einzeln geprüft: **24 sind «nein»**, 23 bleiben bedingt. Neun gestrichene hat der Erbauer am Bestand bestimmt und die Sitzung Referenzen mit ihren Akten abgeglichen.
  39 hat eine weitere Sitzung an den Originalarbeiten gegengelesen (`docs/forschung/orientierung/gegenpruefung.md` auf `cloud/b-recherche`, Stand a64bbf53). Die übrigen acht (sieben gestrichene und `bosco_jump_60s`) sind nur mit den Akten abgeglichen.
- **Regel bei abweichendem Ablauf (Koordination, 23.12.2026):** Fragt die App jede Bedingung ab, die die Quelle nennt, bleibt der Vergleich («ja»). Sonst ist er «bedingt» und wird zurückgehalten. Eine andere Versuchszahl sperrt nicht, sie wird gekennzeichnet (Betreiberentscheid 25).
  Die Bedingungen je Test stehen in `docs/forschung/auswertungsarten.json` unter `quelle_bedingungen`; das Skript prüft am Code, ob die App sie verlangt.
  «Ja» sind damit `vertical_jump_reach`, `seated_med_ball_throw`, `pull_up_max_reps` (mit sichtbarem Hinweis auf den Balken) und `shuttle_5x5m` (nur mit der Variante «in der Halle»). `judogi_chin_up_reps` ist zurückgehalten, weil die Quelle anders zählt.
  `plank_hold`, `strength_10rm`, `shuttle_5_10_5`: Vergleich nur in der eigenen Variante mit dem Ablauf der Quelle. `farmers_carry`: kein Fremdvergleich.
- **Regel bei angenommener Altersgrenze (Koordination, 23.12.2026):** Nennt die Quelle eine Grenze nicht, gibt es keinen Fremdvergleich, auch nicht mit Hinweis. Das betrifft ganz `run_1_5_mile`, `squat_jump`, `weighted_pull_up_1rm`, `lactate_step_test`, `fv_profile_ergometer`, `bronco_shuttle_1200m`, `multiple_jump_test` und je eine Gruppe bei `row_2000m` und `wingate_30s`. Regel und Ausnahmen: `alterAngenommen` in `src/data/referencesBase.ts`.
  Wie viele Vergleiche nutzbar sind, sagt `npm run status:referenzen`.
- Nicht alle «ja» sind schon von einer zweiten Sitzung geprüft (Zusatzvarianten, TAAA, Cooper-Test, 5-10-5, 2,4 km: offen). `inverted_row_max_reps` war nicht prüfbar (nur Kurzfassung zugänglich). `t_test_agility`: Die App erfasst nicht, ob die Kegel berührt wurden.
- Ohne weitere Entscheidung einbauen lässt sich nur `deadlift_3rm_aft` (Frauen 18 bis 29). Alles ist KI-Lesung, keine fachliche Freigabe.

## Warum zurzeit keine Gruppe eine Einstufung ergibt

Eine Stufe verlangt genug Personen **und** ein passendes Protokoll. Von 567 Gruppen tragen 395 Marken einer Verteilung, und alle 395 sind als Orientierung gebunden:
352 aus Wettkämpfen (OpenPowerlifting), 43 aus sechs Studien. (Vor dem Referenzpaket vom 23.12.: 589, 406 und 54 aus acht Studien; Tremblay und Piper sind seither gesperrt.) Es ist kein technischer Fehler. Die Sitzung Referenzen kommt unabhängig auf dieselben Zahlen.

**Das entspricht Entscheidung 06.** Dort bleiben «die statistische Unsicherheit und fachliche Eignung zusätzliche Voraussetzungen»; die Grösse allein genügt nicht.
Der Wortlaut «Quartile und grobe Leistungseinstufung» ab 120 ist entschieden (Entscheid 03): Viertel in Worten nur bei echten Quartilen und passender Gruppe, ohne Note.

### Stimmt die Bindung «Orientierung» inhaltlich?

Alle acht Studien mit ihren damals 54 Gruppen geprüft, anhand der Angaben im Bestand (Protokoll, Auswahl, Hinweis) gegen die Anleitung der App. Die Originalarbeiten sind dafür nicht neu gelesen. **Nichts ist hochgestuft.**

| Quelle | Gruppen | Bindung | Vorschlag |
|---|---|---|---|
| Tomkinson 2025, Griffkraft | 20 | berechtigt | Am nächsten an einer Norm (A): Die Quelle nennt ihre Werte Normen, Haltung und Alter passen. Offen: Perzentile aus simulierten Daten; die App verlangt weder die zweite Hand noch ein hydraulisches Gerät |
| Dodds 2014, Griffkraft | 6 | berechtigt | bleibt C: gilt nur für genau 5, 10 und 15 Jahre, gemischte Geräte, mit 15 wurde niemand gemessen |
| Pratt 2021, Griffkraft stehend | 12 | vorsichtig | bleibt C: nicht belegt, wie die Tabelle entstand. Haltung und Kennzahl passen, zwei statt drei Versuche, keine Zufallsauswahl |
| Tremblay 2018, Unterarmstütz | 10 | berechtigt | bleibt C: Die Quelle zählt jeden Formfehler, die App nur das Absinken der Hüfte |
| Piper 2021, Bankdrücken 10RM | 1 | berechtigt | bleibt C: enge Einzelgruppe, Suchweg in der App nicht festgelegt |
| Aandstad 2021, Klimmzüge | 2 | berechtigt | bleibt C: Balken statt Stange, bei der Musterung mehr Fitte |
| Nikolaidis 2018, Wingate | 2 | berechtigt | bleibt C: Start und Haltung nennt die Quelle nicht, die App fragt die Bremsart nicht ab |
| Schwesig 2019, Laktatstufentest | 1 | berechtigt | bleibt C: Stufendauer und Steigerung legt die App nicht fest |

Heute erfüllt also keine Quelle die Bedingungen für A. Pratt ist seit der Gegenprüfung vom 23.12. wieder Orientierung, Tomkinson und Dodds seit Entscheid 05 als modelliert. Beides ohne Stufe.

## Wie die Perzentile entstanden sind

Fünf Quellen hat ein unbeteiligter Prüfer (KI) im Volltext gelesen, ohne die Einordnung von KYDON zu kennen. Die übrigen Angaben stammen aus den Akten.

| Quelle | Entstehung | Klasse in der App |
|---|---|---|
| Tomkinson 2025, Griffkraft sitzend | Einzelwerte aus Mittel und Streuung simuliert, dann geglättet; P25 und P75 nicht gedruckt | modelliert |
| Dodds 2014, Griffkraft Kinder | geglättetes Modell, Werte für genaue Alter | modelliert |
| Houtkamp 2025, VO₂max | geglättetes Modell; zwei Werte der Tabelle sind wohl Druckfehler (Frauen 60–64 P75, Männer 70–75 P97) | modelliert |
| Weakley, 1,2-km-Shuttle-Lauf | aus einem gemischten Modell | modelliert |
| MoMo, DAFIS, Tremblay | aus Modellen (Akten) | modelliert, falls je wieder eingebaut |
| Pratt 2021, Griffkraft stehend | **vermutlich je Klasse abgezählt.** Die Arbeit nennt das Modell nur für ihre Kurven, für die Tabelle sagt sie nichts. Zwei Nachrechnungen sprechen unabhängig für Zählung; bewiesen ist es ohne Rohdaten nicht. Entscheid 04 verlangt eine «geeignete Datenbasis», deshalb zurückgenommen | Orientierung, ohne Viertelwort |
| OpenPowerlifting | an Personen abgezählt | empirisch, Wettkampffeld |

### Pratt je Gruppe

Für alle zwölf Gruppen passt der Ablauf: stehend, Arm gestreckt (`posture` 3), Mittel aus dem besten Wert jeder Hand (`grip_mean_kg`). Ohne die zweite Hand oder in anderer Haltung gibt es diesen Vergleich nicht.
Zwei statt drei Versuche und die fehlende Zufallsauswahl stehen am Vergleich.

| Gruppe | Personen Männer / Frauen | Eignung |
|---|---|---|
| 18–29, 30–39, 40–49, 50–59 | 730, 1132, 1018, 669 / 658, 1053, 1353, 1334 | geeignet |
| 60–69 | 365 / 811 | geeignet, Männer mit breiterer Grenzzone |
| 70–79 | 120 / 158 | geeignet, nur Viertel, Grenzzone am breitesten |
| ab 80 | 17 / 13 | nicht geeignet, keine Perzentile gedruckt, nicht im Bestand |

## Beobachtungswerte ohne Einordnung

Entscheid 22, zuerst beim FMS: eine Gruppe (Eishockeyprofis, Männer von 18 bis 38 Jahren) mit Median, Personenzahl und Quelle, als Text ohne Note, Rang, Farbe oder Diagnose. Ohne Geschlecht oder Alter erscheint nichts.
Zwei Gruppen von Frauen sind wieder entfernt: Beide Arbeiten nennen vom Alter nur Mittel und Streuung, keine Spanne. Eine Grenze wäre geschätzt.

## Messfehler aus der Literatur

Entscheid 24: Ein fremder Messfehler gilt nur bei passender Gruppe, Methode, demselben Gerät (bei gerätegebundenen Tests) und **derselben, bei jeder Messung genannten Prüfperson**.
Beide Angaben erfasst die App schon, eine Schemaänderung ist nicht nötig. Der Wert 0,97 cm beim Reichhöhensprung liegt weiter ausserhalb des Bestands (`cloud/b-messfehler-wert`).

## Offen

| Punkt | Wartet auf |
|---|---|
| `taaa_test` auf Tritte je Intervall umstellen (Schemaänderung) | Betreiber |
| Texte des Fremdvergleichs (`evaluationGapKey`, `comparisonLimitKey`) liegen in acht Sprachen bereit und müssen angezeigt werden | Bereich C |
| Vorhandene Anzeigen rechnen Stufen noch ohne das Kennzeichen `normative`. Heute ohne Wirkung, weil kein Eintrag eine Stufe trägt; vor der ersten Norm anzugleichen | Bereich A mit Referenzen |
| Von den acht Fragen nach einem Test beantwortet die Schnittstelle Entwicklung, Vergleich, Ziel und Verlässlichkeit. Training und Zeitpunkt des nächsten Tests gehören nicht hinein | Zuordnung durch die Koordination |
