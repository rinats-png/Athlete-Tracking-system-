# Bewertungsarchitektur: fünf getrennte Auswertungen

Stand 23.12.2026, Zweig `cloud/b-bewertung`. Gebaut und geprüft vom Erbauer, **nicht abgenommen**. Kein Bildschirm benutzt die Schnittstelle bisher.
Grundlage: [Betreiberentscheidungen 23.12., Abschnitt 2](masterauftraege/08-BETREIBERENTSCHEIDUNGEN-2312.md).

| Wo | Was |
|---|---|
| `src/domain/evaluation.ts` | Schnittstelle: `evaluateResult()` liefert je Ergebnis alle fünf Auswertungen |
| [forschung/AUSWERTUNGSARTEN.md](forschung/AUSWERTUNGSARTEN.md) | alle 161 Tests mal fünf Arten mit Grund und Quelle, erzeugt mit `npm run status:auswertungen -- --stand` |
| `src/domain/rankDisplay.ts` | wie genau ein Platz gezeigt wird; `RANK_RULE` stellt zwischen «nur Marken» und «gerechneter Rang mit Bereich» um |
| `docs/forschung/auswertungsarten.json` | fachliche Zuordnungen, die der Code nicht hergibt |
| [forschung/GRUPPENSTATISTIK.md](forschung/GRUPPENSTATISTIK.md) | Unsicherheit je Gruppengrösse |
| `tests/bewertungsarten.spec.ts` | Prüffälle je Art; einer bricht ab, wenn die Übersicht veraltet ist |

## Die fünf Arten

| Art | Frage | Bezugsgrösse | Stufe (Schwach bis Elite) |
|---|---|---|---|
| A Norm (`norm`) | Wo liege ich in einer geprüften Norm? | Gruppe, für die die Quelle selbst eine Norm aufstellt | ja |
| B Empirisch (`empirical`) | Wo liege ich in einem geeigneten Datensatz? | Datensatz, etwa ein Wettkampffeld | nein |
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
   Unter 120 Personen heisst das nur Mitte und Abstand. Zwischen zwei Marken liefert die Schnittstelle den Bereich («zwischen P50 und P75»), keinen gerechneten Rang wie «P62», bis der Betreiber entschieden hat.
5. **Entwicklung nur gegen den Messfehler** (`src/domain/change.ts`). Vorher heisst es «beobachtet» oder «vorläufig».
6. **Ziel mit Sicherheit.** `certainty` sagt, ob der Abstand grösser ist als die Schwankung einer Messung.
7. **Güte der Messung und Güte der Quelle bleiben zwei Angaben.**
8. **Ohne Rechenregel keine Auswertung.** Für Tests in `UNDEFINED_MEASURE` (heute `taaa_test`) gibt es weder Entwicklung noch Ziel; der Wert bleibt sichtbar.

## Zählung

Aus dem Skript. Ein Test kann mehrere Arten tragen, die Zeilen ergeben zusammen nicht 161.

| Art | ja | bedingt | nein, keine passende Quelle | fachlich nicht sinnvoll |
|---|---|---|---|---|
| Norm | 0 | 15 | 141 | 5 |
| Empirisch | 3 | 10 | 143 | 5 |
| Orientierung | 21 | 37 | 98 | 5 |
| Entwicklung | 88 | 72 | 0 | 1 |
| Ziel | 88 | 72 | 0 | 1 |

Ohne sinnvolle Auswertung ist **1** Test (`taaa_test`). Für 137 Tests gibt es Entwicklung und Ziel, aber keinen Fremdvergleich.

- Kniebeuge und Kreuzheben zählen nur noch als empirisch: Kleine Wettkampfgruppen (unter 120 Personen) galten vorher als Orientierung (Mangel BW-2 der Abnahme).
- **ja** heisst: für mindestens eine passende Person heute möglich, mit einer passenden Messung nachgerechnet.
- **bedingt** bei Norm, Empirisch und Orientierung: Quelle vorhanden, noch nicht eingebaut oder mit offener Bedingung. Bei Entwicklung und Ziel: möglich, wenn Gerät, Vorgabe oder Aufbau gleich bleiben.
- Die ursprünglich 47 bedingten Orientierungen sind einzeln gegen den Bestand geprüft (Register, `BEDARF-98.md`, Verzeichnis der Datensätze; Originalarbeiten nicht neu gelesen).
  Dreizehn sind jetzt «nein», weil es keine passenden Werte oder zu wenige Personen gibt oder dagegen entschieden ist: `cooper_12min`, `threshold_run_30min`, `ksat_karate`, `taikt_kick_test`,
  `marathon_finish_time`, `hr_recovery_60s`, `fencing_endurance_test`, `jjapt`, `special_wrestling_fitness_test`, `single_leg_hop`, `fv_profile_jump`, `repeated_sprint_ability`, `illinois_agility`. Bei den übrigen 34 nennt die Übersicht, was fehlt: Festlegung in der App 12, Auskunft 8, Rechte 7, Volltext 6, Rohdaten 1.
  Zwölf hat die Sitzung Referenzen mit ihren Akten abgeglichen. 18 hat eine weitere Sitzung an den Originalarbeiten gegengelesen (`docs/forschung/orientierung/gegenpruefung.md` auf `cloud/b-recherche`, Stand f66d827a),
  drei davon doppelt. 20 hat nur der Erbauer geprüft. Alles KI-Lesung, keine fachliche Freigabe. Nach der Gegenlesung kann nur `deadlift_3rm_aft` (Frauen 18 bis 29) ohne weitere Entscheidung eingebaut werden.
- Drei weitere gelten bis zur Antwort des Betreibers als bedingt statt «ja», weil der Ablauf der Quelle abweicht: `plank_hold` (Quelle zählt jeden Formfehler), `strength_10rm` (Suchweg in der App nicht festgelegt), `multiple_jump_test` (bester von drei Durchgängen gegen einen).
  Die Sitzung Referenzen blendet diese Vergleiche aus; auf diesem Zweig stehen die Einträge noch im Bestand. `t_test_agility` bleibt «ja», die App erfasst aber nicht, ob die Kegel berührt wurden.

## Warum zurzeit keine Gruppe eine Einstufung ergibt

Eine Stufe verlangt genug Personen **und** ein passendes Protokoll. Von 589 Gruppen tragen 406 mindestens Viertel, und alle 406 sind als Orientierung gebunden:
352 aus Wettkämpfen (OpenPowerlifting), 54 aus acht Studien. Es ist kein technischer Fehler. Die Sitzung Referenzen kommt unabhängig auf dieselben Zahlen.

**Das entspricht Entscheidung 06.** Dort bleiben «die statistische Unsicherheit und fachliche Eignung zusätzliche Voraussetzungen»; die Grösse allein genügt nicht.
Offen bleibt der Wortlaut «Quartile und grobe Leistungseinstufung» ab 120: Die Wettkampfgruppen nennen das Viertel in Worten, die 54 Studiengruppen zeigen Rang oder Bereich ohne das Wort «Viertel».

### Stimmt die Bindung «Orientierung» inhaltlich?

Alle acht Studien mit ihren 54 Gruppen geprüft, anhand der Angaben im Bestand (Protokoll, Auswahl, Hinweis) gegen die Anleitung der App. Die Originalarbeiten sind dafür nicht neu gelesen. **Nichts ist hochgestuft.**

| Quelle | Gruppen | Bindung | Vorschlag |
|---|---|---|---|
| Tomkinson 2025, Griffkraft | 20 | berechtigt | Am nächsten an einer Norm (A): Die Quelle nennt ihre Werte Normen, Haltung und Alter passen. Offen: Perzentile aus simulierten Daten; die App verlangt weder die zweite Hand noch ein hydraulisches Gerät |
| Dodds 2014, Griffkraft | 6 | berechtigt | bleibt C: gilt nur für genau 5, 10 und 15 Jahre, gemischte Geräte, mit 15 wurde niemand gemessen |
| Pratt 2021, Griffkraft stehend | 12 | vorsichtig | Kandidat für B: Haltung und Kennzahl passen, zwei statt drei Versuche, keine Zufallsauswahl |
| Tremblay 2018, Unterarmstütz | 10 | berechtigt | bleibt C: Die Quelle zählt jeden Formfehler, die App nur das Absinken der Hüfte |
| Piper 2021, Bankdrücken 10RM | 1 | berechtigt | bleibt C: enge Einzelgruppe, Suchweg in der App nicht festgelegt |
| Aandstad 2021, Klimmzüge | 2 | berechtigt | bleibt C: Balken statt Stange, bei der Musterung mehr Fitte |
| Nikolaidis 2018, Wingate | 2 | berechtigt | bleibt C: Start und Haltung nennt die Quelle nicht, die App fragt die Bremsart nicht ab |
| Schwesig 2019, Laktatstufentest | 1 | berechtigt | bleibt C: Stufendauer und Steigerung legt die App nicht fest |

Heute erfüllt also keine Quelle die Bedingungen für A. Für die 12 Gruppen von Pratt wäre B vertretbar; das bringt einen treffenderen Namen, aber weiterhin keine Stufe.

**Zweite Sicht (Sitzung Referenzen, sie hat die Bindungen eingebaut):** gleiche Zahlen. Auch dort ist Tomkinson der einzige Kandidat für eine Norm, dagegen sprechen die zusammengefassten
Länder und umgerechneten Werte. Bei Pratt, Tremblay und Piper hält sie «Orientierung» für richtig. Den eigenen Vorschlag B für Tremblay und Piper habe ich nach der Gegenlesung
der Originale zurückgezogen. Strittig bleibt nur Pratt (zwei statt drei Versuche), 12 Gruppen.

## Offen

| Punkt | Wartet auf |
|---|---|
| 20 bedingte Orientierungen sind nur vom Erbauer geprüft | Sitzung Referenzen oder fachliche Prüfung |
| Sollen die 54 Studiengruppen das Viertel in Worten nennen? | Betreiber |
| Rang zwischen den Marken ab 200 Personen: «P62» oder nur «zwischen P50 und P75»? Die Schnittstelle zeigt bis dahin nur den Bereich, die vorhandene Vergleichszeile (`BenchmarkRow.tsx`) bei Orientierungen noch den Rang | Betreiber; danach stellt Bereich A `RANK_RULE` ein und schliesst `BenchmarkRow.tsx` an |
| Tomkinson als Norm: simulierte Daten zulässig? Zweite Hand und Gerät verlangen? | Betreiber, fachliche Prüfung |
| 12 Gruppen (Pratt) von C nach B | Betreiber, fachliche Prüfung |
| `taaa_test` auf Tritte je Intervall umstellen (Schemaänderung) | Betreiber |
| Texte des Fremdvergleichs (`evaluationGapKey`, `comparisonLimitKey`, `evaluation.rank`) liegen in acht Sprachen bereit und müssen angezeigt werden | Bereich C |
| Vorhandene Anzeigen rechnen Stufen noch ohne das Kennzeichen `normative`. Heute ohne Wirkung, weil kein Eintrag eine Stufe trägt; vor der ersten Norm anzugleichen | Bereich A mit Referenzen |
| Von den acht Fragen nach einem Test beantwortet die Schnittstelle Entwicklung, Vergleich, Ziel und Verlässlichkeit. Training und Zeitpunkt des nächsten Tests gehören nicht hinein | Zuordnung durch die Koordination |
