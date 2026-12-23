# Fachliche Zahlen ohne Quelle in src/domain und src/data

KI-Lesung in zwei getrennten Durchgängen mit abschließendem Urteil. Freigegeben oder eingebaut ist damit nichts; der Code wurde nicht geändert. «Abstract» oder «sekundär» heißt: der Volltext wurde nicht gelesen.

245 Einträge. Urteil: ohne Quelle 148, abweichend 33, belegt 30, statistische Konvention 22, Plausibilitätsgrenze 12. Dringlichkeit: hoch 15, mittel 52, niedrig 178.

«Ohne Quelle» heißt: keine gefunden, nicht: falsch. Dringlich ist ein Eintrag nur, wenn eine unbelegte oder falsche Aussage beim Nutzer ankommt.

## Dringlichkeit hoch

### Text (src/data/methodEvidence.ts:59)

- **Wert:** 10–18 Jahre; kein Normbereich; Tests special_judo_fitness_test, grip_strength, gi_grip_hang
- **Verwendung:** Zeigt bei SJFT, Griffkraft und Judogi-Hang eine Registerstudie als Verfahrensbeleg samt Hinweis, es gebe keinen Normbereich.
- **Urteil:** abweichend. Alter und aufgezählte Messgrößen stimmen. Falsch: (1) Der SJFT kommt im Register nicht vor, die Studie steht aber beim SJFT als «Methodenbeleg». (2) «Für keine dieser Größen ist ein numerischer Normbereich veröffentlicht» ist nicht haltbar: Das Register nennt beim Judogi-Klimmzug selbst Vergleichswerte, allerdings ohne Quelle. Passend ist die Zuordnung zur Griffkraft (im Register als Handkraft geführt, in der Aufzählung der App aber vergessen) und zur Griffausdauer am Anzug (isometrischer Judogi-Klimmzug mit gebeugten Armen).
- **Vorschlag:** Kleinste Lösung: 'special_judo_fitness_test' aus testSlugs streichen. Dazu in der Aufzählung «Handkraft» ergänzen und den Hinweis ändern auf «Das Register liefert dafür keine belegte Norm.» (alle 8 Sprachen).
- **Quelle:** Studienregister ClinicalTrials.gov –: [Effects of Neuroathletic Training on Judokas](https://clinicaltrials.gov/study/NCT07095153) (Registereintrag: Outcome Measures, Description, Status; gelesen: voll). Dort: NCT07095153
- **Zweitlesung:** gleich

### Text (src/data/methodEvidence.ts:71)

- **Wert:** Ringerinnen 16–22; special_wrestling_fitness_test
- **Verwendung:** Zeigt beim Ringer-Fitnesstest eine Registerstudie als Verfahrensbeleg.
- **Urteil:** abweichend. Die Aufzählung der Endpunkte stimmt, aber keiner davon ist der Test, bei dem die Studie als Methodenbeleg steht. Laut Register (Stand 11/2025) hatte die Studie noch nicht begonnen; das sagt die App nicht.
- **Vorschlag:** Eintrag entfernen (samt nicht mehr gebrauchter Übersetzungen). Ohne Eintrag blendet die Seite den Abschnitt von selbst aus.
- **Quelle:** Studienregister ClinicalTrials.gov –: [Inspiratory Muscle Training in Elite Freestyle Female Wrestling Athletes](https://clinicaltrials.gov/study/NCT07083258) (Registereintrag: Outcome Measures, Description, Status; gelesen: voll). Dort: NCT07083258
- **Zweitlesung:** gleich

### Text (src/data/sportRationale.ts:97)

- **Wert:** begrenzend ist regelmässig die Kraftausdauer, nicht die Laufleistung
- **Verwendung:** Sagt HYROX-Nutzern, woran ihre Leistung begrenzt ist.
- **Urteil:** ohne Quelle. Kein Beleg für die Aussage gefunden. Eine kleine Studie (11 Freizeitathleten, simuliertes Rennen) fand Zusammenhänge der Gesamtzeit mit VO₂max, Ausdauerumfang und Körperfett, nicht mit Griffkraft oder Muskelmasse; die Läufe dauerten länger als die Stationen. Das reicht nicht, um die Laufleistung zum Begrenzer zu erklären, wohl aber, um den Satz nicht stehen zu lassen.
- **Vorschlag:** Halbsatz ersatzlos streichen: «… macht das Format diagnostisch ungewöhnlich gut zugänglich.» Keine Gegenbehauptung einsetzen. Getrennt davon Produktentscheid: Die Gewichtung im Sportprofil (Kraftausdauer 1, Ausdauer 0,9; src/data/sportProfiles.ts) ist eine Festlegung der App und folgt aus dieser Studie weder so noch anders.
- **Quelle:** Brandt T, Ebel C, Lebahn C, Schmidt A 2025: [Acute physiological responses and performance determinants in Hyrox – a new running-focused high intensity functional fitness trend](https://doi.org/10.3389/fphys.2025.1519240) (Abstract, Ergebnisse, Korrelationstabelle, Diskussion; gelesen: teilweise). Dort: Laufanteil 51,2 von 86,5 min (Mediane); VO2max rho = -0,71
- **Zweitlesung:** gleich

### power_30_70 (src/data/trainingRules.ts:149)

- **Wert:** 30–70 % 1RM, repsPerSet 1–24 Einheiten, Wochen, %
- **Verwendung:** Obergrenze der Wiederholungen je Satz in jedem Power-Block, auch in drei Planvorlagen (planTemplates.ts:98, :136, :161).
- **Urteil:** abweichend. Nein. 24 ist das Produkt aus Wiederholungen und Sätzen. Schon drei Sätze zu 24 ergäben 72, das Dreifache.
- **Vorschlag:** repsPerSet entfernen und die 24 als Obergrenze für Wiederholungen mal Sätze führen; Texte plan.block.strengthMax und limit0 in allen acht Sprachen berichtigen («höchstens 24 Wiederholungen über alle Sätze»). Regelversion erhöhen, gespeicherte Blöcke mit maxRepsPerSet beachten. Bis dahin genügt es, die Regel zu sperren.
- **Quelle:** Currier u. a. 2026: [ACSM Position Stand. Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults](https://doi.org/10.1249/MSS.0000000000003897) (Abstract; gelesen: voll). Dort: 80; 2–3; 2; 30–70; 24
- **Zweitlesung:** gleich

### blockCompare 'unchanged' (src/domain/cockpit.ts:144)

- **Wert:** folgt BLOCK_THRESHOLD 1 %
- **Verwendung:** Meldet dem Trainer/Athleten ein Kraftplateau.
- **Urteil:** abweichend. Kein Unterschied nachgewiesen ist nicht dasselbe wie gleich geblieben. Der Wert 4,2 % (Grgic 2020) ist NICHT übertragbar und darf nicht als Schwelle oder als `sem` eingesetzt werden: er gilt für das gemessene, nicht für das aus Wdh. + RIR geschätzte 1RM; für einen Einzeltest, nicht für ein Blockmittel; er ist ein Median über Studien und Übungen mit der Spanne 0,5–12,1 %; mit Krafterfahrung ist der Median 3,3 %, ohne 5,5 %. Er taugt nur als Hinweis, dass 1 % zu eng ist. Zur Wiederholbarkeit des e1RM aus Wdh. + RIR im Trainingslog wurde auch in der Nachsuche keine passende Quelle gefunden.
- **Vorschlag:** Produktentscheid. Kleinste Lösung: Signal `plateau` (cockpit.ts:141-147) und Regel `strength_plateau` (insightEngine.ts:452-476) abschalten; der Blockvergleich im Trainingslog bleibt. WICHTIG: beide nicht einfach an «within_noise» der neuen Regel hängen, sonst meldeten sie bei fast jeder Übung ein Plateau, weil das der Normalfall ist. Eine echte Plateau-Aussage bräuchte eine begründete kleinste bedeutsame Änderung; dafür gibt es hier keine Quelle.
- **Quelle:** Grgic, Lazinica, Schoenfeld, Pedisic 2020: [Test-Retest Reliability of the One-Repetition Maximum (1RM) Strength Assessment: a Systematic Review](https://doi.org/10.1186/s40798-020-00260-z) (Abstract/Results (CC BY); gelesen: teilweise). Dort: CV 0,5-12,1 %, Median 4,2 %
- **Zweitlesung:** gleich

### SUBMAXIMAL_RPE (src/domain/dataQuality.ts:26)

- **Wert:** 8 RPE 1–10
- **Verwendung:** Markiert Maximaltests als fraglich.
- **Urteil:** ohne Quelle. Grenze 8 ohne Quelle. Schwerer wiegt: Bei bewusst submaximalen Tests ist der Vorbehalt sachlich falsch, denn eine niedrige RPE ist dort richtig.
- **Vorschlag:** Submaximale Tests aus isMaximalTest ausnehmen (Kennzeichen am Test statt Kategorie). Grenze 8 als Festlegung der App kennzeichnen.
- **Zweitlesung:** entfällt (keine Quelle)

### reps > 10 (src/domain/dataQuality.ts:73)

- **Wert:** 10 Wiederholungen
- **Verwendung:** Setzt Status «Mit Vorbehalt» und den Text «1RM aus vielen Wiederholungen geschätzt — grössere Streuung» (ResultScreen.tsx:132, TestCard.tsx:63, Bericht, CSV).
- **Urteil:** ohne Quelle. Falsch angewandt: Bei den betroffenen Tests ist die Wiederholungszahl selbst der Messwert, ein 1RM wird nicht geschätzt. Folgen: Ergebnisse fallen in insightEngine.ts:266 und :308 heraus, der Test wird wieder empfohlen (nextTest.ts:177).
- **Vorschlag:** Regel an Tests mit Kennzahl one_rm_kg binden. Da deren Eingabe bei 10 endet, bleibt sie dann wirkungslos; einfacher ist, sie zu entfernen.
- **Zweitlesung:** entfällt (keine Quelle)

### Auswahl der verglichenen Messungen (comparableByProtocol); ebenso raceSim.ts:86-93 (src/domain/durability.ts:119)

- **Wert:** keine Trennung nach Vorgaben -
- **Verwendung:** Bestimmt, welche früheren Messungen in Median und Streuung des Erhalts eingehen.
- **Urteil:** abweichend. Widerspricht der eigenen Regel in protocolMatch.ts: CONDITION_FIELDS trennt combat_rounds nach Rundendauer, brick_bike_run nach Radminuten und Laufstrecke, repeated_sprint_bike nach Sprintzahl. Der Erhalt trennt nur berichtigte Anleitungen. Auch die Rundenzahl (3 bis 5) geht ungetrennt ein und fehlt in CONDITION_FIELDS. Die HYROX-Auswertung filtert gar nicht, auch nicht nach vermerkter Abweichung oder Abbruch.
- **Vorschlag:** Vor dem Rechnen je Quelle `comparableResults(results, source)` aus change.ts verwenden (jüngste Messung gibt das Protokoll vor), in `durabilitySeries`/`durabilityPoints` und in `hyroxBreakdown`. Bei combat_rounds zusätzlich nur Messungen mit gleicher Rundenzahl wie die jüngste vergleichen. Keine neue Zahl.
- **Zweitlesung:** entfällt (keine Quelle)

### EMPHASIS sessionsPerWeek / weeksToRetest (src/domain/emphasis.ts:41)

- **Wert:** 2–5 Einheiten/Woche; 4–6, 6–8, 8–12 Wochen Einheiten, Wochen
- **Verwendung:** Sagt dem Nutzer, wie oft je Achse trainieren und wann nachmessen.
- **Urteil:** ohne Quelle. Einheiten pro Woche je Achse ohne Quelle. Der Code nennt die Zeitfenster eine Faustregel. Berührt CLAUDE.md Regel 11 (keine Trainingsregel ohne Quelle, ungeprüfte nur hinter dem Vorschauschalter).
- **Vorschlag:** Einheiten pro Woche aus dem Text nehmen; Zeitfenster mit dem vorhandenen Hinweis behalten. «Gut belegt» ausdrücklich auf die Messungen beziehen. Ob ein Umfang genannt wird, ist Produktentscheid und braucht dann eine Quelle.
- **Zweitlesung:** entfällt (keine Quelle)

### Math.max(3, own) (src/domain/raceSim.ts:109)

- **Wert:** 3 % der eigenen Medianzeit
- **Verwendung:** Station gilt als 'slower'/'faster', wenn ihre Zeit mehr als max(3 %, eigene Nachweisgrenze) vom Median früherer Simulationen abweicht; die größte 'slower' wird als eigene Bremse genannt.
- **Urteil:** ohne Quelle. Keine Quelle für 3 %; Brandt 2025 maß jede Person einmal und sagt nichts zur Wiederholbarkeit. Die Grenze aus change.ts gilt für einen Einzelvergleich gegen ein Mittel; hier sind es acht Vergleiche gegen den Median.
- **Vorschlag:** Dieselbe Regel wie bei der Ermüdungsresistenz, ohne neue Zahl: Eine Station heißt erst «langsamer/schneller», wenn sie in den BEIDEN jüngsten Simulationen jenseits der Grenze auf derselben Seite liegt, gemessen am Mittel der Simulationen davor. Je Wert `judgeDifference({ value, base: mittel, baseCount: n, scatter: ownScatter(frühere), lower: true, step: 1 })` in Sekunden (1 s = Ableseschritt der Zeitfelder); `Math.max(3, own)` und `?? 0` entfallen. `ownLimiter` und der Hinweis folgen daraus. Fehlalarm in der Simulation dann 1,6–3,3 % je Auswertung. Die 3 NICHT ersatzlos ohne die Bestätigung streichen: dann stiege er auch bei ruhigen Stationen auf 14–18 %. Eine strengere Einzelgrenze wäre möglich, change.ts bietet aber nur das 0,975-Quantil. Folge (Produktentscheid): Urteil ab sechs statt fünf Simulationen, vorher «ohne Urteil». Zwischenlösung: nur den Hinweis `hyrox_station_slower` und `ownLimiter` abschalten. Texte (Median → Mittel, «mindestens 3 %») in 8 Sprachen und tests/raceSim.spec.ts:96-104 anpassen.
- **Quelle:** Brandt, Ebel, Lebahn, Schmidt 2025: [Acute physiological responses and performance determinants in Hyrox – a new running-focused high intensity functional fitness trend](https://doi.org/10.3389/fphys.2025.1519240) (Abstract; gelesen: voll (Zweitlesung), abstract (Erstlesung)). Dort: keine Angabe zur Wiederholbarkeit
- **Zweitlesung:** gleich

### ratingFromBand (src/domain/referenceSelection.ts:43)

- **Wert:** 5 Bänder eins zu eins auf Schwach/Durchschnitt/Gut/Sehr gut/Elite Stufe
- **Verwendung:** Übersetzt Bänder einer Quelle in App-Stufen.
- **Urteil:** abweichend. Nein. «Poor» (5. bis 20. Perzentil) erscheint als «Durchschnitt», «Regular» (20. bis 80.) als «Gut». Das ist günstiger als die Quelle und widerspricht der eigenen Perzentilregel (unter 15,9 «Schwach», unter 50 «Durchschnitt»). Das Bandwort der Quelle steht zwar daneben, die Stufe widerspricht ihm aber. Außerdem steht darunter immer der Satz «Die Stufen liegen bei −1, 0, +1 und +2 Standardabweichungen» (ResultScreen.tsx:258); für Bänder stimmt er nicht.
- **Vorschlag:** Kleinste Lösung: bei Bändern keine App-Stufe vergeben, nur das Band der Quelle zeigen. Alternativ das Bandwort übersetzen. Keine neue Zahl nötig.
- **Quelle:** Sterkowicz-Przybycień, Fukuda, Franchini 2019: [Meta-Analysis to Determine Normative Values for the Special Judo Fitness Test in Male Athletes](https://doi.org/10.3390/sports7080194) (Methoden (Statistik); Tabelle 3; gelesen: voll). Dort: Perzentilgrenzen 95 / 80 / 20 / 5
- **Zweitlesung:** entfällt (keine Quelle)

### hardSessions12w >= 3, Anteil >= 0.5 (src/domain/runFinding.ts:48)

- **Wert:** 3; 50 %
- **Verwendung:** Befund «harte Einheiten an der Schwelle».
- **Urteil:** ohne Quelle. Gemessen wird nur, ob der Schwellenpuls erreicht wurde. Der Text schließt daraus «viel Reiz bei wenig Erholung dazwischen»; Erholung oder Abstand zwischen Einheiten geht nicht ein. Schwellen 3 und 50 % ohne Quelle.
- **Vorschlag:** Halbsatz «— viel Reiz bei wenig Erholung dazwischen» in allen 8 Sprachen streichen; der Rest des Satzes ist reine Zählung. Mindestzahlen 3 und 50 % als Festlegung der App kennzeichnen.
- **Zweitlesung:** entfällt (keine Quelle)

### form < -25; volume_jump basis 'evidenced' (src/domain/runFinding.ts:60)

- **Wert:** -25 Formpunkte
- **Verwendung:** Befunde «Umfang gesprungen» und «stark belastet» tragen die Marke «Belegt durch deine Daten».
- **Urteil:** ohne Quelle. Umfang: Der Sprung in Prozent ist gerechnet, die Marke deckt aber auch den Folgesatz «Größere Sprünge fallen vielen Läufern auf, bevor der Körper nachkommt». Die im Code genannte Studie (Nielsen et al. 2014, Laufanfänger) ist nach Angabe von Code und Register explorativ und statistisch nicht signifikant (HR 1,59; 95-%-KI 0,96–2,66; hier nicht erneut am Original gelesen) und trägt ihn nicht. Form: «stark belastet» hängt an der eigenen Grenze −25; Einheiten ohne Puls gehen mit geschätzter Last ein. Beides ist keine Belegung durch Daten.
- **Vorschlag:** basis in beiden Befunden auf 'hint' setzen (zwei Wörter im Code, Marke «Hinweis, keine Diagnose» besteht schon in 8 Sprachen). Folgesatz zum Umfang streichen. Keine neue Zahl nötig. Dasselbe gilt für easy_too_hard (runFinding.ts:33): «locker» ist nach Tempo, Länge und Namen vermutet, die Zone aus einem geschätzten Schwellenpuls.
- **Zweitlesung:** entfällt (keine Quelle)

### w.runs >= 3 (src/domain/runMetrics.ts:378)

- **Wert:** 3 Läufe je Woche
- **Verwendung:** Zählt eine Woche als getroffen; der Befundtext «steady» sagt, das Wochenziel sei erreicht.
- **Urteil:** abweichend. Kein Literaturproblem, sondern Widerspruch im Code: Gezählt werden Wochen mit mindestens 3 Läufen, gesagt wird «In {{hits}} der letzten 6 Wochen hast du dein Wochenziel erreicht». Das Wochenziel ist aber eine Kilometerzahl. Betroffene Texte in src/i18n/de.extra.json: runs.finding.steady.text (2872), runs.dash.week.sub (2745), runs.dash.week.ringsAlt, runs.finding.num.weeksHit («Wochen erreicht»), runs.insight.consistency.text («{{hits}} von 6 Wochen erreicht»). Zusätzlich: steady ist der Auffangbefund (runFinding.ts:84–94) und erscheint auch bei 0 von 6 Wochen, dann ebenfalls mit «Du bleibst dran … ein gutes Zeichen».
- **Vorschlag:** Kleinste Lösung, nur Text (alle 8 Sprachen): «In {{hits}} der letzten 6 Wochen bist du mindestens dreimal gelaufen.», entsprechend «Wochen mit mindestens drei Läufen» in den vier anderen Texten. Den Satz «Nichts sticht heraus …» und «Du bleibst dran» nicht zeigen, wenn hits 0 ist. Ob stattdessen gegen das Kilometerziel gezählt werden soll, ist Produktentscheid. Die Zahl 3 bleibt eine Festlegung der App.
- **Zweitlesung:** entfällt (keine Quelle)

### BLOCK_THRESHOLD (src/domain/training.ts:178)

- **Wert:** 1 % (Betrag der e1RM-Änderung)
- **Verwendung:** Unterhalb heißt der 28-Tage-Vergleich 'unchanged', sonst 'up'/'down'; speist Plateau-Signal im Cockpit und strength_plateau.
- **Urteil:** abweichend. Nein. Die 1 % haben keine Quelle. Der Wert 4,2 % (Grgic 2020) ist NICHT übertragbar und darf nicht als Schwelle oder als `sem` eingesetzt werden: er gilt für das gemessene, nicht für das aus Wdh. + RIR geschätzte 1RM; für einen Einzeltest, nicht für ein Blockmittel; er ist ein Median über Studien und Übungen mit der Spanne 0,5–12,1 %; mit Krafterfahrung ist der Median 3,3 %, ohne 5,5 %. Er taugt nur als Hinweis, dass 1 % zu eng ist. Zur Wiederholbarkeit des e1RM aus Wdh. + RIR im Trainingslog wurde auch in der Nachsuche keine passende Quelle gefunden. Eine Wiederholung RIR mehr oder weniger verschiebt den e1RM bereits um 2,5–3,0 % (1/(30 + Wdh + RIR), eigene Rechnung), Restwiederholungen werden im Mittel um 0,95 unterschätzt (Halperin 2021).
- **Vorschlag:** In `blockCompare` die feste Grenze streichen und die vorhandenen Funktionen aus change.ts nutzen, ohne neue Zahl: (1) je Trainingstag ein Bestwert, zeitlich sortiert, je Block; (2) `limit = detectionLimit(ownScatter(prev), prev.length, schritt, cur.length)`: der vierte Parameter `valueCount` ist genau für ein Mittel gegen ein Mittel da; `judgeDifference` passt hier nicht, weil es ihn nicht weiterreicht; (3) `schritt` = e1RM-Änderung durch eine Wiederholung bei der zuletzt benutzten Last (Last/30, folgt aus der schon verwendeten Formel); ohne ihn gäbe es bei lauter gleichen Sätzen kein Urteil; (4) /Differenz/ > limit: «up»/«down», sonst «within_noise»; weniger als MIN_POINTS_FOR_ERROR (4) Trainingstage im früheren Block: kein Urteil, nur die beiden Mittel und die Differenz zeigen; BLOCK_MIN_SESSIONS gilt weiter für den jüngsten Block. Text statt «unverändert»: «kein Unterschied über deine übliche Schwankung hinaus» (alle 8 Sprachen). BLOCK_THRESHOLD entfällt. Anzupassen: tests/training.spec.ts:64-77 und der Vergleichsnachbau in tests/r11Performance.spec.ts:27.
- **Quelle:** Grgic, Lazinica, Schoenfeld, Pedisic 2020: [Test-Retest Reliability of the One-Repetition Maximum (1RM) Strength Assessment: a Systematic Review](https://doi.org/10.1186/s40798-020-00260-z) (Abstract/Results (CC BY); gelesen: teilweise). Dort: CV 0,5-12,1 %, Median 4,2 %
- **Quelle:** Halperin, Malleron, Har-Nir, Androulakis-Korakakis et al. 2021: [Accuracy in Predicting Repetitions to Task Failure in Resistance Exercise: A Scoping Review and Exploratory Meta-analysis](https://doi.org/10.1007/s40279-021-01559-x) (Abstract; gelesen: abstract). Dort: 0,95 Wdh.; Streuung zwischen Personen 1,45 Wdh.
- **Zweitlesung:** gleich; die Zweitlesung ergänzt: nur 15 der 32 Studien nennen einen CV, und er ist nicht 1:1 übertragbar

## Dringlichkeit mittel

### minAmplitudeDeg / MIN_AMPLITUDE_DEG; crunch 15, jumping_jack 60, butterfly 100 %, C&J 150 % (src/data/cameraExercises.ts:216)

- **Wert:** 35; 15; 60; 100; 150 Grad bzw. % Körperlänge
- **Verwendung:** Mindestweg, damit eine Wiederholung zählt.
- **Urteil:** ohne Quelle. Keine externe Quelle; Wert stammt aus eigener synthetischer Prüfung bzw. Gestaltung.
- **Vorschlag:** als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen
- **Zweitlesung:** entfällt (keine Quelle)

### carbsPerKg Kampf-, Fecht- und Teamsport (src/data/fuelRules.ts:241)

- **Wert:** 4–7, 3–6, 5–10, 4–7, 5–8 u. a. g/kg/Tag
- **Verwendung:** Tages-Kohlenhydratziel je Disziplin.
- **Urteil:** ohne Quelle. Die genauen Bänder je Disziplin stehen weder in Ricci 2025 noch in den gelesenen Teilen von Thomas 2016; es sind Arbeitsbereiche. Der Code führt teils selbst «extrapolation, low»; combat_weight trägt «moderate». Football/Court-Quellen wurden nicht je Band geprüft.
- **Vorschlag:** Bänder als Festlegung der App kennzeichnen; bei combat_weight die Evidenz von 'moderate' auf 'low' setzen, weil das Band selbst nicht belegt ist (fuelRules.ts:241). Team- und Fechtbänder als nicht einzeln geprüft führen.
- **Quelle:** Ricci et al. 2025: [International society of sports nutrition position stand: nutrition and weight cut strategies for mixed martial arts and other combat sports](https://doi.org/10.1080/15502783.2025.2467909) (PMC11894756, Abschnitt Vorbereitung; gelesen: teilweise). Dort: 3–5; 8–12; >= 3–4
- **Zweitlesung:** abweichend: Zweitlesung nennt nur die Untergrenze 3–4 g/kg und 4–7 g/kg nach dem Wiegen

### Text (src/data/methodEvidence.ts:88)

- **Wert:** FTP, PPO «im Labor und im Feld»
- **Verwendung:** Zeigt beim FTP- und Rampentest eine Registerstudie als Verfahrensbeleg.
- **Urteil:** abweichend. FTP und Spitzenleistung sind registrierte (sekundäre) Endpunkte. Nicht im Register stehen «im Labor und im Feld» sowie das 20-Minuten- und das Rampenprotokoll, bei denen die Studie als Methodenbeleg erscheint.
- **Vorschlag:** «im Labor und im Feld» streichen und im Hinweis ergänzen: «Das Register nennt die Messgrößen, aber kein Testprotokoll.» Weitergehend (Produktentscheid): Überschrift und Einleitung des Abschnitts für alle Einträge auf «Registrierte Studien mit dieser Messgröße» abschwächen.
- **Quelle:** Studienregister ClinicalTrials.gov –: [Aerobic Short or Long High Intensity Interval Training](https://clinicaltrials.gov/study/NCT04075929) (Registereintrag: Outcome Measures, Description, Status; gelesen: voll). Dort: NCT04075929
- **Zweitlesung:** gleich

### Blocklängen und Einstiegswochen (src/data/planTemplates.ts:48)

- **Wert:** 6/6/8/6/6/6/6; Taper 2; Comeback 4; Einstieg Woche 3-7 Wochen
- **Verwendung:** Aufbau der Planvorlagen.
- **Urteil:** ohne Quelle. Vorlagen sind als 'ungeprüft' gekennzeichnet.
- **Vorschlag:** als Festlegung kennzeichnen; vor Freigabe je Vorlage belegen
- **Zweitlesung:** entfällt (keine Quelle)

### Achsen fight_endurance (Z. 114) und run_economy (Z. 132) (src/data/profileAxes.ts:114)

- **Wert:** — Achse
- **Verwendung:** Neun Disziplinen (u. a. Judo, BJJ, 10 km, Marathon, Triathlon) führen eine dieser Achsen im Profil.
- **Urteil:** ohne Quelle. Beide Achsen lesen Kennzahlen, die kein Test speichert; nur sportScores.ts bildet sie, und das ruft niemand auf. Die Achsen bleiben deshalb immer leer.
- **Vorschlag:** Kleinste Lösung: beide Achsen aus den Disziplinen nehmen, bis es einen belegten Wert gibt. Die Sammelwerte anzuschließen wäre falsch, ihre Skalen sind unbelegt. Achsenwahl ist Produktentscheid.
- **Zweitlesung:** entfällt (keine Quelle)

### Aufwärmen etwa 10 Minuten (src/data/protocolV1.ts:78)

- **Wert:** 10 min
- **Verwendung:** Vorschrift für v1.0-Tests.
- **Urteil:** ohne Quelle. Keine allgemeine Dauer gefunden; widerspricht nicht, aber beim Sprint steht zusätzlich «mindestens 15 Minuten».
- **Vorschlag:** Als Festlegung kennzeichnen und mit der Sprintvorschrift abgleichen.
- **Zweitlesung:** entfällt (keine Quelle)

### Wiederholungsmessung frühestens nach 48 Stunden (src/data/protocolV1.ts:82)

- **Wert:** 48 Stunden
- **Verwendung:** Vorschrift für alle v1.0-Tests.
- **Urteil:** ohne Quelle. Keine Mindestfrist belegt; 1RM-Studien nutzten auch 1 Tag. Für Sprung, Sprint, Ausdauer nicht geprüft.
- **Vorschlag:** Als Festlegung der App kennzeichnen.
- **Quelle:** Grgic, Lazinica, Schoenfeld, Pedisic 2020: [Test–Retest Reliability of the One-Repetition Maximum (1RM) Strength Assessment: a Systematic Review](https://doi.org/10.1186/s40798-020-00260-z) (Methoden/Ergebnisse, Tabelle 1; gelesen: voll). Dort: 1–10 Tage; 1–5 min
- **Zweitlesung:** gleich

### dimensionWeights (alle Disziplinen, auch sportProfilesAdditions) (src/data/sportProfiles.ts:12)

- **Wert:** 0.4–1.0 relative Höhe
- **Verwendung:** Bestimmt Anforderungskontur, offene Achsen und Heatmap.
- **Urteil:** ohne Quelle. Gewichte ohne Publikation, teilweise offengelegt.
- **Vorschlag:** Den vorhandenen Hinweis auch in Übersicht und Heatmap zeigen; «Wo acht Wochen am meisten bringen» durch eine beschreibende Formulierung ersetzen.
- **Zweitlesung:** entfällt (keine Quelle)

### Leistungsaussagen je Disziplin (z. B. «erklärt am wenigsten von allen Laufdistanzen», Z. 105 «belastbarste Referenzwerte über alle Bevölkerungsgruppen», «über zehn Minuten leistungsbegrenzend») (src/data/sportRationale.ts:125)

- **Wert:** — Aussage
- **Verwendung:** Begründet Profile gegenüber dem Nutzer.
- **Urteil:** ohne Quelle. Kategorische Vergleiche ohne Quelle; nicht einzeln recherchiert.
- **Vorschlag:** Als Einschätzung formulieren («aus der Wettkampfstruktur abgeleitet»), Superlative streichen.
- **Zweitlesung:** entfällt (keine Quelle)

### Text (src/data/testCatalog.ts:238)

- **Wert:** Misst anaerobe Kapazität und Ausdauerleistung
- **Verwendung:** Sagt, was der 2000-m-Test abbildet.
- **Urteil:** abweichend. Überwiegend Ausdauer; der anaerobe Anteil ist klein, und eine Zeitfahrt misst die anaerobe Kapazität nicht gesondert.
- **Vorschlag:** «Überwiegend Ausdauerleistung, mit kleinerem anaerobem Anteil.»
- **Quelle:** de Campos Mello F, de Moraes Bertuzzi RC, Grangeiro PM, Franchini E 2009: [Energy systems contributions in 2,000 m race simulation: a comparison among rowing ergometers and water](https://doi.org/10.1007/s00421-009-1172-9) (Abstract; gelesen: abstract). Dort: 84/7/9 %
- **Zweitlesung:** gleich

### loadKg min 20 (auch Kraft-1RM Z. 259) (src/data/testCatalog.ts:290)

- **Wert:** 20 kg
- **Verwendung:** Lehnt kleinere Lasten ab.
- **Urteil:** Plausibilitätsgrenze. Kann gültige Werte ausschließen (Anfänger, Kinder, leichtere Stangen unter 20 kg).
- **Vorschlag:** Untergrenze senken; der Wert ist Produktentscheid.
- **Zweitlesung:** entfällt (keine Quelle)

### Text (src/data/testCatalogDocument.ts:140)

- **Wert:** Abfall/Differenz «ist die eigentliche Aussage»; 60 s gegen 3 min zeigt Frequenz oder Ausdauer; Zwischensumme macht aussagekräftiger; 30-s-Würfe = entscheidender Kampfabschnitt
- **Verwendung:** Leitet den Nutzer zur Deutung von Schlag-, Uchi-komi- und Wurftests an (auch Zeile 97, testProtocols.ts:131, testCatalogSportSpecific.ts:194).
- **Urteil:** ohne Quelle. Kein Beleg genannt und keine Literatursuche durchgeführt. Gleichartige Deutung beim Rückenschwimmen («zeigt, ob eine Schwäche an der Ausdauer liegt oder an der Lage») und beim Schmetterling in derselben Datei.
- **Vorschlag:** «zeigt, ob» durch «kann ein Hinweis sein, ob» ersetzen; «den entscheidenden Abschnitt» durch «einen Abschnitt». Unterschiede nur deuten, wenn sie über dem Messfehler liegen.
- **Zweitlesung:** entfällt (keine Quelle)

### 10 min bei ca. 70 % der Schwelle, 15 min Einfahren; wöchentlich ohne Erholungskosten (Z. 510) (src/data/testCatalogDocument.ts:514)

- **Wert:** 10; 70; 15 min, %
- **Verwendung:** Vorschrift und Aussage zum Wirkungsgradtest.
- **Urteil:** ohne Quelle. Keine Quelle; «ohne Erholung zu kosten» ist eine Leistungsbehauptung.
- **Vorschlag:** Abschwächen («belastet wenig») und als Festlegung kennzeichnen.
- **Zweitlesung:** entfällt (keine Quelle)

### Text (src/data/testCatalogDocument.ts:580)

- **Wert:** 25-m-Bahn hat doppelt so viele Wenden und ist schneller Wenden
- **Verwendung:** Erklärt beim 100-m-Schwimmen, warum die Bahnlänge zählt.
- **Urteil:** abweichend. Die Zahl ist falsch: Über 100 m sind es drei Wenden gegen eine. «Schneller» ist für Freistil belegt, für die drei anderen Lagen nicht eigens geprüft.
- **Vorschlag:** «… eine 25-m-Bahn hat mehr Wenden als eine 50-m-Bahn (drei statt einer) und ergibt dadurch meist eine schnellere Zeit.» In allen 8 Sprachen.
- **Quelle:** Wolfrum M, Knechtle B, Rüst CA, Rosemann T, Lepers R 2013: [The effects of course length on freestyle swimming speed in elite female and male swimmers](https://doi.org/10.1186/2193-1801-2-643) (Abstract; gelesen: abstract). Dort: 2,0 ± 0,6 %
- **Zweitlesung:** gleich

### Text (src/data/testCatalogExtended.ts:194)

- **Wert:** 20 m Höhenunterschied verschieben die Zeit deutlicher als ein Trainingsblock m
- **Verwendung:** Warnt, Strecken mit anderem Profil zu vergleichen.
- **Urteil:** abweichend. Ein anderes Höhenprofil verändert die Zeit, das ist gedeckt. Wie stark, hängt davon ab, ob Start und Ziel gleich hoch liegen und wie steil die Stücke sind. Für «deutlicher als ein Trainingsblock» gibt es keine Quelle. Derselbe Vergleich steht unbelegt auch bei der Griffausdauer am Anzug (src/data/testCatalogExtended.ts:105).
- **Vorschlag:** «Immer dieselbe Strecke nutzen: Ein anderes Höhenprofil verändert die Zeit.» Vergleich mit dem Trainingsblock an beiden Stellen streichen.
- **Quelle:** Minetti AE, Moia C, Roi GS, Susta D, Ferretti G 2002: [Energy cost of walking and running at extreme uphill and downhill slopes](https://doi.org/10.1152/japplphysiol.01177.2001) (Regressionsgleichung Cr(i); gelesen: teilweise). Dort: Cr = 155.4i^5 - 30.4i^4 - 43.3i^3 + 46.3i^2 + 19.5i + 3.6
- **Zweitlesung:** abweichend: 0,2 % gegen unter 0,1 % beim Rundkurs

### Läufe 2–15 min, >=30 min Pause (auch Z. 108 und Feldgrenzen 30–1800 s) (src/data/testCatalogFieldV2.ts:104)

- **Wert:** 2–15; 30 min
- **Verwendung:** Gültigkeit der Läufe für die kritische Geschwindigkeit.
- **Urteil:** ohne Quelle. 30 min Pause und 1200/2400/3600 m entsprechen Kordi et al.; das Fenster 2–15 min selbst wurde nicht am Originaltext bestätigt.
- **Vorschlag:** 30 min als «wie bei Kordi u. a. 2019» behalten; Fenster als Festlegung kennzeichnen, bis die im Formelregister genannten Quellen geprüft sind.
- **Quelle:** Kordi, Menzies, Galbraith 2019: [Comparison of Critical Speed and D′ Derived From 2 or 3 Maximal Tests](https://doi.org/10.1123/ijspp.2017-0809) (Abstract; gelesen: abstract). Dort: 30 min
- **Zweitlesung:** gleich

### Schätzfehler VO2max ±5 ml/kg/min (src/data/testCatalogFieldV2.ts:212)

- **Wert:** 5 ml/kg/min
- **Verwendung:** Sagt, wie weit die IFT-Schätzung vom Labor abweichen kann.
- **Urteil:** abweichend. ±5 entspricht gerundet dem Standardschätzfehler, nicht der möglichen Abweichung. In der Quelle liegt die Schätzung im Mittel 4,08 zu hoch, Einzelne bis rund 9,6.
- **Vorschlag:** Text an das Formelregister angleichen: «In einer Studie mit 20 Fußballern lag die Schätzung im Mittel 4,1 ml/kg/min zu hoch, Standardfehler 4,9» (Cheng u. a. 2025).
- **Quelle:** Cheng, Lin, Song, Pan 2025: [Re-examining the reliability and validity of 30-15IFT for VO2max prediction in male collegiate soccer players: a pilot study](https://doi.org/10.3389/fphys.2025.1668250) (Abstract, Ergebnisse; gelesen: voll). Dort: 4.91; +4.08; −1.41 bis 9.56
- **Zweitlesung:** abweichend: Zweitlesung sieht keine Deckung für «±5» als Abweichung

### Text (src/data/testCatalogSportSpecific.ts:419)

- **Wert:** im HYROX-Format die einzige Station mit direkter Leistungsmessung; stärker anaerob als 2000 m
- **Verwendung:** Beschreibt den 1000-m-Rudertest.
- **Urteil:** abweichend. SkiErg und Rudern sind beide Ergometerstationen mit Monitor. «Einzige Station mit direkter Leistungsmessung» ist damit falsch. «Stärker anaerob als 2000 m» ist plausibel wegen der kürzeren Dauer, aber ohne eigene Quelle.
- **Vorschlag:** Den Satz «Im HYROX-Format die einzige Station mit direkter Leistungsmessung.» streichen.
- **Quelle:** HYROX (Veranstalter) 2026: [HYROX Singles Rulebook Season 26/27](https://maintain.hyrox.com/rulebooks/HYROX_RulebookSingles_EN.pdf) (4.1 Divisions; 9.1 SkiErg; 9.5 Rowing; gelesen: teilweise). Dort: zwei Stationen mit Monitor
- **Zweitlesung:** gleich

### «Über Stunden ist die Schwelle der bessere Prädiktor als die VO2max» (src/data/testCatalogSportSpecific.ts:467)

- **Wert:** — Aussage
- **Verwendung:** Begründet den 30-min-Test.
- **Urteil:** ohne Quelle. Keine passende Übersicht gefunden.
- **Vorschlag:** Streichen oder neutral formulieren.
- **Zweitlesung:** entfällt (keine Quelle)

### mittlere HF der letzten 20 von 30 min = Schwellen-HF (src/data/testCatalogSportSpecific.ts:471)

- **Wert:** 20; 30 min
- **Verwendung:** Anweisung zur Schwellen-HF.
- **Urteil:** ohne Quelle. Originalarbeit (vermutlich McGehee) nicht gefunden/gelesen.
- **Vorschlag:** «gebräuchliche Schätzung» ohne Beleg als Faustregel kennzeichnen.
- **Zweitlesung:** entfällt (keine Quelle)

### 15 min Aufwärmen, 3–4 Steigerungen; 3 Versuche, 3–5 min Pause (src/data/testProcedure.ts:328)

- **Wert:** 15; 3–5 min
- **Verwendung:** Sprintvorschrift.
- **Urteil:** ohne Quelle. Keine Primärquelle gelesen. Der Satz «Ohne diese Pause misst man Ermüdung» ist stärker als belegt.
- **Vorschlag:** Als Festlegung kennzeichnen, Behauptungssatz abschwächen.
- **Zweitlesung:** entfällt (keine Quelle)

### Versuchs- und Pausenzeiten ohne origin (Griff 3–5 s/30–60 s, 20 s Sprintpause, 6×20 s/10 s, 5-min-Ruhe-HRV u. a.) (src/data/testProcedureLibrary.ts:31)

- **Wert:** diverse s, min
- **Verwendung:** Messvorschriften.
- **Urteil:** ohne Quelle. Nur der Reaktionstest trägt origin; die übrigen Zahlen sind teils «App-Standard» benannt, teils nicht. Einzelprotokolle wurden hier nicht am Original geprüft (Dauer-Gruppe prüft je Test).
- **Vorschlag:** Je Test origin ergänzen oder «App-Standard» schreiben.
- **Zweitlesung:** entfällt (keine Quelle)

### vo2_4x4 (src/data/trainingRules.ts:46)

- **Wert:** 4×4 min, 90–95 % HFmax, 3 min; 1–3/Woche; 6–8 Wochen; 1 Trainingsjahr Einheiten, Wochen, %
- **Verwendung:** Vorschau-Trainingsregel (review: unreviewed).
- **Urteil:** abweichend. Intervall und Intensität stimmen. Studie: 3 Einheiten/Woche über 8 Wochen; Untergrenzen 1/Woche und 6 Wochen sowie 1 Trainingsjahr stehen nicht darin.
- **Vorschlag:** Spannen auf die Quelle setzen oder Untergrenzen als Festlegung kennzeichnen.
- **Quelle:** Helgerud u. a. 2007: [Aerobic High-Intensity Intervals Improve VO2max More Than Moderate Training](https://doi.org/10.1249/mss.0b013e3180304570) (Abstract; gelesen: abstract). Dort: 3; 8
- **Zweitlesung:** gleich

### AVAILABILITY_MIN_POINTS / DROP_POINTS / NEWCOMER_DAYS (src/domain/availability.ts:60)

- **Wert:** 3; 15; 45 Messungen, Punkte, Tage
- **Verwendung:** Trainer sieht «sinkende» Verfügbarkeit und Neuzugänge.
- **Urteil:** ohne Quelle. Keine Quelle; die Skala ist eine Selbsteinschätzung.
- **Vorschlag:** Als Festlegung der App kennzeichnen; Abfall später gegen eigene Streuung.
- **Zweitlesung:** entfällt (keine Quelle)

### velocityErrRel95: Sockel 0,02, 0,5 Bild Zeitfehler (src/domain/barPath.ts:1336)

- **Wert:** 0.02; 0.5; 1.96 Anteil
- **Verwendung:** 95-%-Band der Geschwindigkeit; entscheidet, ob ein Tempoverlust gezeigt wird.
- **Urteil:** ohne Quelle. Sockel aus eigener Python-Prüfung (Bias −2,4 %); im Code als Untergrenze bezeichnet.
- **Vorschlag:** nach Referenzmessung durch eigene Streuung ersetzen
- **Zweitlesung:** entfällt (keine Quelle)

### FRONT_RATIO_HIGH (src/domain/biomech/measure.ts:75)

- **Wert:** 0.8 Schulterbreite / Rumpflänge
- **Verwendung:** Schätzt ohne Frontkalibrierung, wie weit die Person von vorn weggedreht steht; daraus folgt der Ansichtsanteil der Unsicherheit frontaler Merkmale (z. B. Seitenunterschied der Ellbogen).
- **Urteil:** abweichend. Der Kommentar nennt 0,8 ein bewusst GROSSES Verhältnis, damit die Drehung eher überschätzt wird. Das trifft nicht zu: Das Modell von Drillis und Contini ergibt 0,259/0,288 = 0,90, und signals.ts:160 nennt für die eigenen künstlichen Figuren von vorn 0,73–1,06, als Median 0,94 (signals.ts:206). Bei 0,94 meldet die Formel bis etwa 31° Drehung 0°; der Ansichtsfehler fällt dann weg und u wird zu klein.
- **Vorschlag:** Kommentar berichtigen und die Annahme mit signals.ts vereinheitlichen (dort steht die eigene Spanne bereits, keine neue Zahl nötig). Oder: ohne Frontkalibrierung für Merkmale mit Ansichtsfehler keinen Seitenvergleich anbieten, wie heute schon bei knee_fppa (Produktentscheid).
- **Quelle:** Almeida, Ascenso, Oliveira, Ferreira, Spahiu 2025: [Validation of the Drillis & Contini correlation model in current anthropometric data](https://cnb2025.tecnico.ulisboa.pt/prog_cnb2025_web/abstracts_cnb225/ID_387_794_Resumo%20CNB2025%20-%20Drillis%20%20Contini_Final.pdf) (Abbildung 1 (Modell von Drillis und Contini 1966, Höhen und Längen als Anteil der Körperhöhe H); gelesen: sekundaer). Dort: 0,530; 0,285; 0,039; 0,818; 0,186; 0,259
- **Zweitlesung:** entfällt (Quelle nur im Endurteil gelesen)

### DURABILITY_MIN_CHANGE_PP (src/domain/durability.ts:39)

- **Wert:** 3 Prozentpunkte Retention
- **Verwendung:** Untergrenze: erst wenn die letzten zwei Punkte um mehr als max(3 PP, eigene Nachweisgrenze) vom Median der früheren abweichen, gilt die Retention als verbessert/verschlechtert.
- **Urteil:** ohne Quelle. Keine Quelle nennt 3 Prozentpunkte. Die gefundenen Werte sind relative Streuungen anderer Kennzahlen und nicht in Prozentpunkte Erhalt umrechenbar. Ein Zählschritt macht mehr aus als 3 Punkte (eigene Rechnung): Zirkel 20/15 Wdh. 5,0; SJFT A = 6, C = 9 bis 15,0; Kampfrunden 60/48 1,7; Rad 900/700 W 0,1.
- **Vorschlag:** DURABILITY_MIN_CHANGE_PP ersatzlos streichen. Zeile 206: `const detectable = detectionLimit(ownScatter(baseline), baseline.length, schrittPp)`; bei null Urteil «unknown». Kleinster Zählschritt: Änderung des Erhalts, wenn einer der beiden Eingabewerte um einen Ableseschritt anders wäre, der größere der beiden Fälle. Er folgt aus den Feldschritten im Katalog (Ganzzahl = 1, sonst `step`) und ist keine neue Festlegung. Beide jüngsten Werte müssen weiterhin jenseits der Grenze liegen. Als Bezug das Mittel statt des Medians (Zeile 207), weil `detectionLimit` dafür gebaut ist (performanceAssessment.ts:126-134 begründet dasselbe). Fehlalarme ohne echte Veränderung bleiben in der Simulation unter 1 %. Texte durability.method und Registereintrag durability_retention_pct anpassen («mindestens ein Zählschritt» statt 3 Prozentpunkte), 8 Sprachen; tests/durability.spec.ts:110 anpassen.
- **Quelle:** Coleman, Wiles, Nunn, Smith 2005: [Reliability of Sprint Test Indices in Well-Trained Cyclists](https://doi.org/10.1055/s-2004-821226) (Abstract; gelesen: abstract). Dort: CV Spitzenleistung 4,5 %, mittlere Leistung 2,4 %, Ermüdungsindex 17,2 %
- **Quelle:** Glaister, Howatson, Lockey, Abraham et al. 2007: [Familiarization and Reliability of Multiple Sprint Running Performance Indices](https://doi.org/10.1519/r-20336.1) (Abstract; gelesen: abstract). Dort: CV 26,43 % (ICC 0,66); Sprintzeiten CV 1,34-2,24 %
- **Quelle:** Glaister, Howatson, Pattison, McInnes 2008: [The Reliability and Validity of Fatigue Measures During Multiple-Sprint Work: An Issue Revisited](https://doi.org/10.1519/jsc.0b013e318181ab80) (Tab. 1 und 2 (Autorenfassung), prozentualer Sprintabfall (F4); gelesen: teilweise). Dort: F4: 31,7 % (35 s Pause), 37,4 % (65 s); Anstieg erster-letzter Sprint: 107,2 / 145,7 %; schnellster-langsamster: 25,3 %
- **Quelle:** McGawley, Bishop 2006: [Reliability of a 5 x 6-s maximal cycling repeated-sprint test in trained female team-sport athletes](https://doi.org/10.1007/s00421-006-0284-8) (Abstract; gelesen: abstract). Dort: Gesamtarbeit CV 5,5 % -> 2,8 %; für den Abfall keine Zahl im Abstract
- **Quelle:** Štefanovský, Poliak, Augustovičová, Kraček 2021: [Test and Re-Test Reliability of the Special Judo Fitness Test](https://doi.org/10.2478/afepuc-2021-0009) (Abstract; Ergebnisse, Tab. 1; gelesen: voll (Zweitlesung), abstract (Erstlesung)). Dort: Fehler: Index 4,5 %, Würfe gesamt 5,1 %, Serie A 5,9 %, B 6,0 %, C 5,9 %; Cronbachs α je Serie 0,641 / 0,512 / 0,644
- **Quelle:** Agostinho et al. (zitiert Iredale 2003) 2018: [Comparison of special judo fitness test and dynamic and isometric judo chin-up tests' performance ...](https://doi.org/10.12965/jer.1836020.010) (Methods; gelesen: sekundaer). Dort: Würfe gesamt 2,58 %, Index 4,85 %
- **Zweitlesung:** gleich; ergänzt: SJFT-Werte im Volltext bestätigt, angegeben ist dort Cronbachs α, nicht ICC

### BRICK_FRESH_MAX_DAYS (src/domain/durability.ts:43)

- **Wert:** 56 Tage
- **Verwendung:** Höchstalter des frischen 5-km-Laufs als Bezug für den Koppellauf.
- **Urteil:** ohne Quelle. Keine Quelle zur Haltbarkeit eines 5-km-Bezugs. Bezug ist immer 5 km, der Koppellauf kann eine andere Strecke haben: der Quotient enthält dann auch den Streckenunterschied. Laursen 2007 (5-km-Zeitlauf, 2,0 %) sagt zum Höchstalter nichts.
- **Vorschlag:** 56 Tage als Festlegung kennzeichnen (behalten). Erhalt nur rechnen, wenn `runDistanceM` 5000 ist; sonst nur die Laufpace zeigen. Das ist eine Folge der eigenen Definition, keine neue Zahl.
- **Quelle:** Laursen, Francis, Abbiss, Newton et al. 2007: [Reliability of time-to-exhaustion versus time-trial running tests in runners](https://doi.org/10.1249/mss.0b013e31806010f5) (Abstract; gelesen: abstract). Dort: 2,0 %
- **Zweitlesung:** gleich

### Quellen repeated_sprint_bike / fatigue_circuit_4x30s (src/domain/durability.ts:130)

- **Wert:** lastSprint/peak bzw. Satz4/Satz1 % Retention
- **Verwendung:** Quotient aus zwei Einzelwerten dient als Ermüdungsresistenz.
- **Urteil:** ohne Quelle. Quotienten aus Erst/Spitze und Letztem gehören zu den unzuverlässigsten Ermüdungsmaßen; am Lauf hatte der prozentuale Sprintabfall (alle Sprints) die beste Stützung, der Vergleich erster-letzter die schlechteste. Kein Befund für den 4x30-s-Zirkel.
- **Vorschlag:** Kennzahl als Festlegung der App benennen und im Register ergänzen, dass Erst-Letzt-Quotienten stark schwanken (Glaister 2008, Lauf). Urteil nur gegen die eigene Streuung, siehe durability-min-change. Keine Umstellung der Formel ohne eigene Prüfung.
- **Quelle:** Glaister, Howatson, Pattison, McInnes 2008: [The Reliability and Validity of Fatigue Measures During Multiple-Sprint Work: An Issue Revisited](https://doi.org/10.1519/jsc.0b013e318181ab80) (Tab. 1 und 2 (Autorenfassung), prozentualer Sprintabfall (F4); gelesen: teilweise). Dort: F4: 31,7 % (35 s Pause), 37,4 % (65 s); Anstieg erster-letzter Sprint: 107,2 / 145,7 %; schnellster-langsamster: 25,3 %
- **Quelle:** Coleman, Wiles, Nunn, Smith 2005: [Reliability of Sprint Test Indices in Well-Trained Cyclists](https://doi.org/10.1055/s-2004-821226) (Abstract; gelesen: abstract). Dort: CV Spitzenleistung 4,5 %, mittlere Leistung 2,4 %, Ermüdungsindex 17,2 %
- **Quelle:** McGawley, Bishop 2006: [Reliability of a 5 x 6-s maximal cycling repeated-sprint test in trained female team-sport athletes](https://doi.org/10.1007/s00421-006-0284-8) (Abstract; gelesen: abstract). Dort: Gesamtarbeit CV 5,5 % -> 2,8 %; für den Abfall keine Zahl im Abstract
- **Zweitlesung:** gleich

### SJFT-Retention C/(2A) (src/domain/durability.ts:138)

- **Wert:** (C/30 s)/(A/15 s) % Retention
- **Verwendung:** Würfe pro Sekunde letzte gegen erste Serie.
- **Urteil:** ohne Quelle. Keine Studie zur Zuverlässigkeit dieses Quotienten gefunden; die Serienwürfe einzeln streuen mit 5,9-6 % Messfehler (kleine Stichprobe), ein Quotient aus zweien mehr. Ganzzahlige Würfe machen grobe Stufen (A wenige Würfe).
- **Vorschlag:** Als Festlegung der App kennzeichnen; Untergrenze ein Zählschritt nach durability-min-change, damit ein einzelner Wurf nie ein Urteil trägt.
- **Quelle:** Štefanovský, Poliak, Augustovičová, Kraček 2021: [Test and Re-Test Reliability of the Special Judo Fitness Test](https://doi.org/10.2478/afepuc-2021-0009) (Abstract; Ergebnisse, Tab. 1; gelesen: voll (Zweitlesung), abstract (Erstlesung)). Dort: Fehler: Index 4,5 %, Würfe gesamt 5,1 %, Serie A 5,9 %, B 6,0 %, C 5,9 %; Cronbachs α je Serie 0,641 / 0,512 / 0,644
- **Zweitlesung:** gleich in den Fehlerwerten; abweichend: die Kennwerte je Serie sind Cronbachs α, nicht ICC

### SUBMAXIMAL_RPE (src/domain/flags.ts:50)

- **Wert:** 8 RPE 1-10
- **Verwendung:** Test mit RPE unter 8 gilt als nicht ausbelastet (auch dataQuality.ts).
- **Urteil:** ohne Quelle. Keine Quelle im Code; keine gezielte Suche.
- **Vorschlag:** Eine gemeinsame Konstante; Text neutral fassen («RPE unter 8 angegeben, vielleicht nicht ausbelastet») und als Festlegung kennzeichnen.
- **Zweitlesung:** entfällt (keine Quelle)

### STRIKE_LIMITS (src/domain/gait.ts:907)

- **Wert:** −1.6; 8.0 Grad
- **Verwendung:** Ordnet den Fußaufsatz als Vorfuß, Mittelfuß oder Ferse ein.
- **Urteil:** belegt. Zahlen stimmen. Geltung: aus 9 Mittelfußversuchen mit 3D-Markern abgeleitet, hier auf 2D-Video-Winkel übertragen; die App zeigt nur dann eine Klasse, wenn Winkel ± Band eindeutig ist.
- **Vorschlag:** behalten mit Quelle; schmale Grundlage (9 Mittelfußkontakte) und anderes Messverfahren in den Grenzen nennen
- **Quelle:** Altman, Davis 2012: [A kinematic method for footstrike pattern detection in barefoot and shod runners](https://doi.org/10.1016/j.gaitpost.2011.09.104) (Methode und Ergebnisse (Festlegung der Klassen); gelesen: voll). Dort: −1,6°; 8,0°
- **Zweitlesung:** gleich

### FRONTAL_PERSPECTIVE_SHARE = 1/cos 33° − 1 (src/domain/gaitProfile.ts:88)

- **Wert:** 0.19 Anteil
- **Verwendung:** Verbreitert das Fehlerband der Beckenneigung von vorn in der Laufanalyse (gaitProfile.ts:285, gezeigt in GaitResult.tsx:189).
- **Urteil:** abweichend. Die Geometrie stimmt (1/cos 33° − 1 = 0,192). Die 33° gelten aber nur für das Schulter-Rumpf-Verhältnis 0,78 der künstlichen Lauffigur (arccos 0,65/0,78 = 33,6°). Mit 0,90 nach Drillis und Contini ließe die Ansichtserkennung bis 44° zu, der Bildwinkel wäre dann bis 38 % zu groß statt 19 %. gaitView.ts beschreibt nur den Fall schmalerer Schultern.
- **Vorschlag:** Grenze im Kommentar und in den Hinweisen zum Wert ergänzen; Annahme mit motionModels/signals.ts abstimmen und das Band aus derselben Spanne ableiten; an echten Aufnahmen prüfen
- **Quelle:** Almeida, Ascenso, Oliveira, Ferreira, Spahiu 2025: [Validation of the Drillis & Contini correlation model in current anthropometric data](https://cnb2025.tecnico.ulisboa.pt/prog_cnb2025_web/abstracts_cnb225/ID_387_794_Resumo%20CNB2025%20-%20Drillis%20%20Contini_Final.pdf) (Abbildung 1 (Modell von Drillis und Contini 1966, Höhen und Längen als Anteil der Körperhöhe H); gelesen: sekundaer). Dort: 0,530; 0,285; 0,039; 0,818; 0,186; 0,259
- **Zweitlesung:** entfällt (Quelle nur im Endurteil gelesen)

### Annahmen des künstlichen Läufers (Rauschen, Fußfaktor, Kameraneigung); Rauschen aus Video auf 0.3–25 px begrenzt (src/domain/gaitSynthetic.ts:97)

- **Wert:** 3 px; 1.5; 0.5; 40 px / Faktor
- **Verwendung:** Erzeugt das Fehlerband, das neben jedem Laufwert steht.
- **Urteil:** ohne Quelle. Keine externe Quelle; Wert stammt aus eigener synthetischer Prüfung bzw. Gestaltung.
- **Vorschlag:** als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen
- **Zweitlesung:** entfällt (keine Quelle)

### HRV_SETTLE_S; HRV_MIN_ANALYSIS_S (src/domain/hrv.ts:39)

- **Wert:** 30; 60 s
- **Verwendung:** Eingewöhnung und Mindestauswertdauer der RMSSD-Messung; Text «ab einer Minute verlässlich (Esco & Flatt 2014)».
- **Urteil:** abweichend. Die 60 s sind belegt, die Eingewöhnung von nur 30 s ist es durch diese Quelle nicht (Ruhephase deutlich länger). Geprüft wurde lnRMSSD.
- **Vorschlag:** Text: «Eine Minute stimmte bei College-Athleten nach zehn Minuten Ruhe im Liegen gut mit fünf Minuten überein (Esco & Flatt 2014)». Die 30 s Einschwingen als Festlegung der App kennzeichnen.
- **Quelle:** Esco, Flatt 2014: [Ultra-short-term heart rate variability indexes at rest and post-exercise in athletes: evaluating the agreement with accepted recommendations](https://pmc.ncbi.nlm.nih.gov/articles/PMC4126289/) (Methode und Abstract (Journal of Sports Science and Medicine); gelesen: teilweise). Dort: 60 s
- **Zweitlesung:** gleich

### AXIS_GAP_THRESHOLD; >=3 Achsen; Evidenz >=3 'strong', 2 'moderate' (60-61); 2 Testvorschläge (src/domain/insights.ts:49)

- **Wert:** 10; 3; 3/2 Punkte/Werte
- **Verwendung:** Nennt Stärken-Schwächen-Lücke und Belegstärke.
- **Urteil:** ohne Quelle. Keine Quelle; 'strong' ab 3 Messungen überzeichnet die Belegstärke (change.ts verlangt 5 für ein Urteil).
- **Vorschlag:** Statt «gut/eingeschränkt belegt» die Zahl der Messungen nennen; der Text `insights.basedOn` ist dafür schon vorhanden. 10 Punkte als Festlegung behalten.
- **Zweitlesung:** entfällt (keine Quelle)

### DEFAULT_RETEST_INTERVAL_DAYS; RETEST_AFTER_DAYS (164) (src/domain/insights.ts:351)

- **Wert:** 90; 120 Tage
- **Verwendung:** Wann neu testen vorgeschlagen wird.
- **Urteil:** ohne Quelle. Kommentar behauptet, 90 Tage reichten, damit Änderung größer als Rauschen ist - unbelegt. Drei Abstände (42/90/120) nebeneinander.
- **Vorschlag:** Halbsatz zur Messstreuung in Kommentar und Text streichen (8 Sprachen), «Voreinstellung dieser App» behalten. Vereinheitlichung der Abstände ist ein Produktentscheid.
- **Zweitlesung:** entfällt (keine Quelle)

### KneeHipRatio 0.8 / 0.85 / 0.5 / 0.6; hipDescends 0.05; dropPerKnee 0.8 (src/domain/motionModels/models.ts:44)

- **Wert:** 0.8; 0.85; 0.5; 0.6; 0.05; 0.8 Verhältnis / Rumpflängen
- **Verwendung:** Unterscheidet Kniebeuge, Kreuzheben, Hüftbeugen, Swing; sonst zählt die Wiederholung nicht.
- **Urteil:** ohne Quelle. Keine externe Quelle; Wert stammt aus eigener synthetischer Prüfung bzw. Gestaltung.
- **Vorschlag:** als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen
- **Zweitlesung:** entfällt (keine Quelle)

### Rumpfneigung 20/35/45/50/55°; armAway 40°; Oberarm 35/40°; Knie 130/140°; Ellbogen 130/140°; armsSteady 50°; Oberarmlänge 0.42/0.3 (src/domain/motionModels/models.ts:84)

- **Wert:** 20–140 Grad / Rumpflängen
- **Verwendung:** Pflichtmerkmale je Übungsmodell.
- **Urteil:** ohne Quelle. Keine externe Quelle; Wert stammt aus eigener synthetischer Prüfung bzw. Gestaltung.
- **Vorschlag:** als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen
- **Zweitlesung:** entfällt (keine Quelle)

### RACK_LOW, RACK_HIGH (src/domain/motionModels/models.ts:318)

- **Wert:** −0.4; 0.5 Rumpflängen über der Schulter
- **Verwendung:** Zone, in der die Hand als «Ablage auf den Schultern» gilt; Pflicht beim Umsetzen und Stoßen und bei der Kettlebell.
- **Urteil:** ohne Quelle. Aus künstlichen Abläufen (+0,3 bis +0,4) gesetzt.
- **Vorschlag:** als Festlegung der App kennzeichnen (im Code bereits so beschrieben); an echten Aufnahmen prüfen
- **Zweitlesung:** entfällt (keine Quelle)

### CLEAN_RACK_HOLD_S, KB_RACK_HOLD_S (src/domain/motionModels/models.ts:327)

- **Wert:** 0.5; 0.3 s
- **Verwendung:** Mindestdauer der Ablage, die Umsetzen und Stoßen vom Reißen trennt.
- **Urteil:** ohne Quelle. Im Code ausdrücklich «Annahme, nicht vermessen».
- **Vorschlag:** als Festlegung der App kennzeichnen (im Code bereits so beschrieben); an echten Aufnahmen prüfen
- **Zweitlesung:** entfällt (keine Quelle)

### KCAL_PER_KG (src/domain/nutrition.ts:32)

- **Wert:** 7700 kcal/kg
- **Verwendung:** Schätzt aus Gewichtsverlauf und Protokoll den beobachteten Tagesumsatz.
- **Urteil:** abweichend. Athleten sind meist schlank; der Faktor ist für sie vermutlich zu hoch. Kurzfristige Gewichtsschwankungen (Wasser) kommen hinzu.
- **Vorschlag:** Im Text zum beobachteten Umsatz ergänzen: «grobe Näherung, bei wenig Körperfett ungenauer». Keine neue Zahl. Eine Spanne nur, wenn dafür eine Quelle vorliegt.
- **Quelle:** Hall 2008: [What is the required energy deficit per unit weight loss?](https://doi.org/10.1038/sj.ijo.0803720) (Abstract; gelesen: abstract). Dort: 32,2 MJ/kg (rund 7700 kcal/kg)
- **Zweitlesung:** gleich

### MIFFLIN_ERROR_PCT (src/domain/nutrition.ts:42)

- **Wert:** 10 %
- **Verwendung:** Nutzertext «Schätzfehler etwa ±10 %».
- **Urteil:** abweichend. ±10 % liest sich als Obergrenze; die Quelle sagt nur, dass viele, nicht alle, innerhalb von 10 % liegen.
- **Vorschlag:** Text: «trifft bei vielen, nicht allen Erwachsenen auf etwa 10 % genau». Produktentscheid: unter 19 Jahren keinen Wert zeigen oder den Geltungsbereich nennen.
- **Quelle:** Frankenfield, Roth-Yousey, Compher 2005: [Comparison of Predictive Equations for Resting Metabolic Rate in Healthy Nonobese and Obese Adults: A Systematic Review](https://doi.org/10.1016/j.jada.2005.02.005) (Abstract; gelesen: abstract). Dort: within 10 % (Anteil der Personen, keine Fehlergrenze)
- **Quelle:** Mifflin, St Jeor, Hill, Scott 1990: [A new predictive equation for resting energy expenditure in healthy individuals](https://doi.org/10.1093/ajcn/51.2.241) (Titel/DOI geprüft, Inhalt nicht gelesen; gelesen: sekundaer)
- **Zweitlesung:** gleich

### PAL_LEVELS (Vorgabe 1.55) (src/domain/nutrition.ts:45)

- **Wert:** 1.2 / 1.375 / 1.55 / 1.725 / 1.9
- **Verwendung:** Multipliziert den Ruheumsatz zum Tagesbedarf.
- **Urteil:** abweichend. Die App-Stufen stammen nicht aus dieser Quelle und liegen tiefer (1.2 unter der Untergrenze 1.40; Maximum 1.9 statt 2.40). Eine Quelle für die fünf Stufen wurde nicht gefunden.
- **Vorschlag:** Kleinste Lösung: im Text ergänzen, dass die Stufen eine übliche Rechnerkonvention ohne geprüfte Quelle sind. Umstellung auf FAO-Klassen ist Produktentscheid (ändert angezeigte Bedarfswerte).
- **Quelle:** FAO/WHO/UNU 2004: [Human energy requirements (FAO/WHO/UNU)](https://www.fao.org/4/y5686e/y5686e07.htm) (Tabelle 5.3; gelesen: teilweise). Dort: 1.40–2.40
- **Zweitlesung:** gleich

### sleepLean / SLEEP_TARGET_MINUTES (src/domain/readiness.ts:134)

- **Wert:** günstig >= 7 h, ungünstig < 6 h; Ziel 480 min h
- **Verwendung:** Stuft den Schlaf im Check-in als günstig/mittel/ungünstig ein, unabhängig vom Alter.
- **Urteil:** abweichend. Für Erwachsene passt die Grenze 7 h; beide Empfehlungen gelten für regelmäßigen Schlaf, die App stuft eine einzelne Nacht ein. Bei Minderjährigen wird 7:00 h als günstig und 6:00–6:59 h als mittel geführt, beides unter der Empfehlung für 13–18 Jahre (8–10 h je 24 h, also samt Nickerchen). Mit 18 Jahren überlappen die beiden Papiere. Ungünstig unter 6 h und das Ziel 8 h sind Festlegungen der App; sie stehen nicht in den gelesenen Empfehlungen.
- **Vorschlag:** Kleinste Lösung: Unter 18 Jahren (Alter am Testtag über ageAt, minor-Regel vorhanden) die Schlafdauer nur als Zahl zeigen, ohne günstig/mittel/ungünstig. Kommt ohne neue Schwelle und ohne Gesundheitsaussage aus. Alternative als Produktentscheid: günstig für 13–17 erst ab 8 h, für 6–12 ab 9 h (Paruthi et al. 2016). In keinem Fall einen Rat oder eine Warnung zum Schlaf ausgeben. Offen und mitzuentscheiden: Verhalten ohne Geburtsdatum. 6 h und 8 h als Festlegung der App kennzeichnen.
- **Quelle:** Watson et al. 2015: [Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement](https://doi.org/10.5665/sleep.4716) (PMC4434546, Empfehlung; gelesen: teilweise). Dort: >= 7 h
- **Quelle:** Paruthi et al. 2016: [Recommended Amount of Sleep for Pediatric Populations: A Consensus Statement](https://doi.org/10.5664/jcsm.5866) (PMC4877308, Empfehlungen; gelesen: teilweise). Dort: 9–12 h; 8–10 h
- **Zweitlesung:** gleich

### RATING_THRESHOLDS (src/domain/referenceSelection.ts:23)

- **Wert:** 97.7 / 84.1 / 50 / 15.9 Perzentil
- **Verwendung:** Vergibt «Elite», «sehr gut», «gut», «durchschnittlich», «schwach».
- **Urteil:** statistische Konvention. Zahlen entsprechen z = +2, +1, 0, -1 der Normalverteilung; die Wörter sind App-Setzung. «Elite» relativ zu einer Bevölkerungsreferenz ist keine Aussage über Leistungssport.
- **Vorschlag:** Schwellen behalten. Produktentscheid: «Elite» bei Bevölkerungsreferenzen anders benennen.
- **Zweitlesung:** entfällt (keine Quelle)

### PARTIAL_REP_MIN_SHARE (src/domain/repCounter.ts:102)

- **Wert:** 0.5 Anteil am Median-Umfang
- **Verwendung:** Kürzere Zyklen werden als Teilwiederholung nicht gezählt.
- **Urteil:** ohne Quelle. Keine externe Quelle; Wert stammt aus eigener synthetischer Prüfung bzw. Gestaltung.
- **Vorschlag:** als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen
- **Zweitlesung:** entfällt (keine Quelle)

### >=6 lockere Läufe & >=50 % über Z2; Fortschritt <= -10 s/km, >=10 Läufe; VDOT-Hinweis <= 90 Tage (src/domain/runFinding.ts:24)

- **Wert:** 6; 50 %; 10 s/km; 10; 90 d
- **Verwendung:** Ab wann ein Befund erscheint und als belegt gilt.
- **Urteil:** ohne Quelle. Festlegungen der App. Der Fortschrittsbefund prüft die Differenz nicht gegen die Streuung des Tempos bei gleichem Puls, trägt ab 10 Läufen aber «evidenced». Der Text selbst wertet nicht.
- **Vorschlag:** Kleinste Lösung: basis bei progress immer 'hint'. Später gegen die eigene Streuung prüfen (Hausregel 7).
- **Zweitlesung:** entfällt (keine Quelle)

### HIGH_INTENSITY_BUDGET / DEFAULT_FREQUENCY / DEFAULT_BLOCK_WEEKS / MIN_MEASUREMENTS; Nachbartag-Sperre (140,192) (src/domain/trainingPlan.ts:28)

- **Wert:** 3 / 1 / 6 / 2 Einheiten/Wochen
- **Verwendung:** Begrenzt harte Einheiten je Woche und deren Nachbarschaft zu harten Runden.
- **Urteil:** ohne Quelle. Laut Code Produktentscheidung; Abstandsregel zum Kombinationstraining dort ohne Quelle. Keine gezielte Suche.
- **Vorschlag:** Zahlen behalten als Festlegung hinter dem Vorschauschalter; den Literaturverweis im Kommentar mit Quelle belegen oder streichen.
- **Zweitlesung:** entfällt (keine Quelle)

### runs.insight.gear; Strich bei 700 km (src/features/runs/RunsDashboard.tsx Zeile 700) (src/i18n/de.extra.json:2918)

- **Wert:** 600–800; 700; Skala 800 km
- **Verwendung:** Rät, den Laufschuh zu prüfen.
- **Urteil:** ohne Quelle. Keine Quelle für eine Kilometergrenze gefunden.
- **Vorschlag:** Kleinste Lösung: «Faustregel ohne feste Grenze» in den Text und Marke auf 'hint'. Sauberer, aber Produktentscheid: Kilometer nur als Zahl zeigen, ohne Strich und Warnfarbe.
- **Quelle:** Taunton et al. 2003: [A prospective study of running injuries: the Vancouver Sun Run «In Training» clinics](https://doi.org/10.1136/bjsm.37.3.239) (Abstract, PMC1724633; gelesen: abstract). Dort: keine
- **Zweitlesung:** gleich

### SINCLAIR_COEFFICIENTS (cycle 2021-2024, A und b beider Geschlechter) (src/lib/metrics/strength.ts:66)

- **Wert:** 2021–2024
- **Verwendung:** Sinclair-Punkte für alle Hebungen, auch ab 2025.
- **Urteil:** abweichend. Für 2025–2028 gibt es neue Tafeln; die App rechnet mit dem abgelaufenen Zyklus. Wirkung gegen den heutigen Code: Frauen 50 kg/60 kg Last 92,31 → 90,66 (−1,65 Punkte, −1,8 %); 60/80 108,23 → 107,53 (−0,70); 75/90 107,30 → 107,64 (+0,34); 90/100 110,27 → 111,10 (+0,82). Männer 60/90 138,46 → 140,50 (+2,04, +1,5 %); 75/110 145,88 → 147,93 (+2,05); 90/130 156,29 → 158,29 (+1,99); 110/150 165,83 → 167,59 (+1,76). Die App nennt den Zyklus im Formelregister und schreibt, 2025–2028 sei «zu prüfen»; sie behauptet also nichts Falsches, der Wert ist aber veraltet. Zudem rechnet sie mit einer Einzelhebung (geschätztes 1RM), nicht mit dem Zweikampf.
- **Vorschlag:** Entscheidung des Nutzers, weil gespeicherte Werte und Verläufe betroffen sind. Empfehlung bei Zustimmung: Koeffizienten nach Datum der Hebung wählen (bis Ende 2024 alter, danach neuer Zyklus), Zyklus am Ergebnis nennen, Werte verschiedener Zyklen nicht als Verbesserung oder Verschlechterung vergleichen, DERIVE_VERSION erhöhen. Vorher möglichst ein IWF-Dokument gegenlesen. Kleinste Zwischenlösung: Registertext von «ist zu prüfen» auf «für 2025–2028 gibt es neue Werte, die App rechnet noch mit 2021–2024» ändern.
- **Quelle:** Alberta Weightlifting Association, Kopie beim polnischen Verband (pzpc.pl) –: [Male Sinclair Coefficients (2025-2028)](https://pzpc.pl/download/file/7343) (ganze Tafel Körpermasse → Koeffizient, Kopf «Affiliated with the WCH and IWF»; gelesen: sekundaer). Dort: 1693 Tafelwerte, alle auf 5e-7 getroffen mit A = 0,700767819 und b = 201,159
- **Quelle:** Alberta Weightlifting Association, Kopie beim polnischen Verband (pzpc.pl) –: [Female Sinclair Coefficients (2025-2028)](https://pzpc.pl/download/file/7344) (ganze Tafel Körpermasse → Koeffizient, Kopf «Affiliated with the WCH and IWF»; gelesen: sekundaer). Dort: 1361 Tafelwerte, alle auf 5e-7 getroffen mit A = 0,674107991 und b = 163,918
- **Quelle:** rpetraining.com (privater Rechner) –: [Sinclair calculator](https://rpetraining.com/sinclair-calculator) (Erläuterungstext; gelesen: sekundaer). Dort: wie genannt
- **Zweitlesung:** nur in der Zweitlesung enthalten

### SINCLAIR_COEFFICIENTS.female.b (src/lib/metrics/strength.ts:68)

- **Wert:** 153.655 kg
- **Verwendung:** Sinclair-Punkte der Frauen.
- **Urteil:** abweichend. Der Code kombiniert A aus 2021–2024 mit b aus 2017–2020. Wirkung (Körpermasse, Last): 50 kg, 60 kg: 92,31 statt 92,36 Punkte; 60 kg, 80 kg: 108,23 statt 108,28; 75 kg, 90 kg: 107,30 statt 107,34; 90 kg, 100 kg: 110,27 statt 110,30. Die Anzeige mit einer Nachkommastelle ändert sich in rund einem Drittel der Fälle um 0,1. Männerwerte stimmen. Der Prüffall tests/sportwissenschaft.spec.ts:195–196 schreibt den falschen Wert fest; docs/r11/sportwissenschaft.md (K4) führt ihn ebenfalls und sagt selbst, das Dokument sei nicht geprüft.
- **Vorschlag:** Tippfehlerkorrektur b = 153.757 (sekundär belegt), Prüffall auf 1,353466 bei 60 kg, Quelle im Register und in K4 anpassen, DERIVE_VERSION erhöhen (metricContract.ts:162–174 verlangt das). Gespeicherte Werte (result.metrics) werden nicht neu gerechnet; ob alte Frauenwerte nachgerechnet werden, ist Entscheidung des Nutzers. Wird ohnehin auf 2025–2028 umgestellt, beides in einem Schritt.
- **Quelle:** BC Weightlifting (Verbandsseite, nicht die IWF) 2021: [Sinclair Formula (Zyklus 2021–2024)](https://bcweightlifting.ca/sinclair-formula) (Konstanten; gelesen: sekundaer). Dort: b = 153.757
- **Quelle:** Alberta Weightlifting Association, Kopie beim polnischen Verband (pzpc.pl) –: [Female Sinclair Coefficients (2021-2024)](https://pzpc.pl/download/file/5813) (ganze Tafel Körpermasse → Koeffizient, Kopf «Affiliated with the WCH and IWF»; gelesen: sekundaer). Dort: 1259 Tafelwerte, alle auf 5e-7 getroffen mit A = 0,787004341 und b = 153,757
- **Quelle:** Alberta Weightlifting Association, Kopie beim polnischen Verband (pzpc.pl) –: [Male Sinclair Coefficients (2021-2024)](https://pzpc.pl/download/file/5814) (ganze Tafel Körpermasse → Koeffizient, Kopf «Affiliated with the WCH and IWF»; gelesen: sekundaer). Dort: 1617 Tafelwerte, alle auf 5e-7 getroffen mit den Männerwerten der App
- **Quelle:** Alberta Weightlifting Association (Kopie bei BC Weightlifting) 2017: [The Sinclair Coefficients for the Olympiad January 1, 2017 to December 31, 2020](https://bcweightlifting.ca/documents/sinclair/Sinclair_Coefficients_2017.pdf) (Seite 1, Tabelle A und b; gelesen: teilweise). Dort: b Frauen = 153,655
- **Zweitlesung:** gleich

## Dringlichkeit niedrig

| Datei | Zahl | Wert | Urteil | Vorschlag |
|---|---|---|---|---|
| mehrere, siehe konstante:0 | barPath.ts:98 BLUR_SIGMA, :466 BINS; barPathBody.ts:53–54 LEFT_HIP, RIGHT_HIP; biomech/calibration.ts:38–39 CALIBRATION_BUFFER_S, CALIBRATION_WINDOW_S, :74 MARGIN; biomech/collector.ts:27 BUFFER_S; biomech/frontReps.ts:39 TRUNK_KEEP; biomech/measure.ts:46 SG5_TAU; feedback/catalog.ts:87 STAGE_SYNTH; gait.ts:68 MP_POINTS; gaitKinematics.ts:101 CYCLE_POINTS; jump.ts:81 JUMP_MAX_FRAMES; motionRecord.ts:82–100 MOTION_REP_DETAIL_MAX, DETAIL_HEAD, MOTION_FEATURE_MAX, MOTION_DETAILED_SETS, MOTION_WORKOUT_BUDGET_CHARS, CALIBRATION_MAX, CALIBRATION_PER_VIEW, CALIBRATION_KEYS_MAX, :717 MOTION_ENTRIES_MAX; repCounter.ts:950 QUALITY_KEEP | s. Code gemischt | ohne Quelle | behalten |
| src/data/cameraExercises.ts:190 | IPF_SQUAT_DEPTH (Hüftpunkt tiefer als Kniepunkt) | Hüfte y > Knie y – | abweichend | behalten; überholten Satz in limitations («das PDF selbst ist nicht gelesen») berichtigen; vor Freigabe gegen Videos mit Kampfrichterurteil prüfen |
| src/data/cameraExercises.ts:206 | returnFraction | 0.8 Anteil | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/data/cameraExercises.ts:436 | conditions.flight fraction | 0.1 Anteil Beinlänge | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/data/coachSettings.ts:29 | DEFAULT_TEST_MAX_AGE_DAYS / MAX_REQUIRED_TESTS (42); testMaxAge 14-730 | 120; 6 Tage; Tests | ohne Quelle | als Festlegung kennzeichnen (ist einstellbar) |
| src/data/heartRateStraps.ts:23 | HEART_RATE_STRAPS | Fähigkeiten je Gurt  | ohne Quelle | als Herstellerangabe kennzeichnen |
| src/data/measurementError.ts:39 | Alter = Mittel der Quelle ± 2 SD; nur zweitgelesene Werte; minEarlier 2 bzw. 1; Stufenzuordnung | ±2 SD; 2; 1 SD / Messungen | statistische Konvention | behalten, als Festlegung kennzeichnen |
| src/data/methodEvidence.ts:43 | Text | 10/20/30 m; SJ/CMJ u. a.  | belegt | Behalten mit Quelle; «10 Männer, 18–30 Jahre» ergänzen. |
| src/data/methodEvidence.ts:103 | Text | Kinder 6–18  | abweichend | «20-m-Shuttle-Run» aus der Liste nehmen und als «Belastung: 20-m-Shuttle-Run; gemessen davor und danach: …» schreiben. |
| src/data/observations.ts:85 | Grenzen der Messgrößen (CK 10–50000, HRV 1–300, Ruhepuls 25–120, Fett 2–60 %, fettfreie Masse 20–120 kg, u. a.) | diverse diverse | Plausibilitätsgrenze | Behalten. |
| src/data/paceRules.ts:74 | minM 1500, maxM 42195, maxAgeDays 365; Text «gültig für etwa 3,5–230 min» | 1500; 42195; 365; 3,5–230 m; d; min | ohne Quelle | als Festlegung bzw. Sekundärangabe kennzeichnen |
| src/data/progressionRules.ts:40 | repsOverTarget / consecutiveSessions | 2 / 2 Wdh. / Einheiten | ohne Quelle | Fundstelle im Lehrbuch nachprüfen (dann sekundär/Lehrbuch) |
| src/data/references.ts:412 | Perzentil-Klemme | 1–99 Perzentil | statistische Konvention | Behalten. |
| src/data/sportRationale.ts:65 | Text | 1500 m: aerobes Rennen mit anaerobem Finale  | belegt | Behalten mit Quelle; Trainingssatz als Einschätzung kennzeichnen. |
| src/data/sportRationale.ts:121 | Text | erste Distanz, auf der Ökonomie über VO2max dominiert; 10-km-Zeit sagt nur so gut voraus wie Ökonomie  | ohne Quelle | Als Einschätzung formulieren oder streichen. |
| src/data/sportRationale.ts:177 | Text | Sprint: durchgehend nahe Schwelle, Wechsel anteilig am teuersten; Olympisch: Lauf nach Rad ist Kernfrage  | ohne Quelle | Als Einschätzung kennzeichnen. |
| src/data/supplements.ts:20 | beta_alanine Belastungsdauer | 0,5–10 min | belegt | behalten mit Quelle |
| src/data/testBatteries.ts:222 | MINUTES_PER_TEST und durationMinutes 90–150 (ab Z. 46) | 15; 90–150 min | ohne Quelle | Durch Bausteinrechnung (Dauer-Auftrag) ersetzen. |
| src/data/testCatalog*.ts:0 | übrige Feldgrenzen (HF 30–240 bzw. 80–240, RPE 1–10, Zeiten, Distanzen, Wiederholungen) | diverse diverse | Plausibilitätsgrenze | Behalten. |
| src/data/testCatalog.ts:182 | Text | Robuster Feldtest zur Schätzung der VO2max  | belegt | Behalten mit Quelle; auf Wunsch «robust» durch «gebräuchlich» ersetzen. |
| src/data/testCatalogAdditions.ts:383 | Text | Verbreiteter Behörden- und Militärstandard (2414 m)  | ohne Quelle | «Zeitlauf über 2414 m, unter anderem im US-Militär verwendet.» |
| src/data/testCatalogAdditions.ts:408 | Text | 5 km stärker von der aeroben Schwelle geprägt als der Cooper-Test  | ohne Quelle | Auf «Zeitlauf über 5 km. Längeres Zeitfenster als der Cooper-Test.» kürzen. |
| src/data/testCatalogDocument.ts:69 | SWFT 3×30 s, 20 s Pause | 30; 20 s | belegt | Behalten mit Quelle; Variante und Puppe/Partner benennen; keine Werte der 15/30/30-Fassung übertragen. |
| src/data/testCatalogDocument.ts:434 | exzentrische Belastung braucht mehrere Tage Erholung; nicht in der Wettkampfwoche | mehrere Tage Tage | ohne Quelle | Behalten als Hinweis. |
| src/data/testCatalogExtended.ts:73 | Text | Kurz- und Langbahn unterscheiden sich um mehrere Sekunden (400/200 m) s | belegt | CSS-Text behalten mit Quelle. Beim 100-m-Schwimmen: «Zeiten von Kurz- und Langbahn sind nicht vergleichbar.» |
| src/data/testCatalogExtended.ts:190 | Text | 2 Meilen = Laufdisziplin des US Army Fitness Test, offizielle Punktetabellen  | belegt | Behalten mit Quelle; Testname «Army Fitness Test (seit 2025)». |
| src/data/testCatalogFieldV2.ts:136 | Text | Tempo der letzten 30 s schätzt die kritische Geschwindigkeit s | belegt | Behalten mit Quelle. |
| src/data/testCatalogFieldV2.ts:183 | Text | Mannschaftssporttest für die aerobe Leistungsfähigkeit  | ohne Quelle | «gebräuchlicher Ausdauertest im Rugby», ohne Validitätsbehauptung, oder Quelle nach Lektüre ergänzen. |
| src/data/testCatalogFieldV2.ts:270 | Text | Index der Pulsreaktion, kein Mass für die Ausdauerleistung  | belegt | Text behalten mit Quelle. Werte aus dieser Studie nicht zum Vergleich heranziehen; welche Durchführung gelten soll, ist bei der Formelprüfung des Ruffier-Index zu klären. |
| src/data/testCatalogFieldV2.ts:614 | Text | 60 cm Box; Freckleton et al. 2014 cm | belegt | Behalten mit Quelle, keine Risikogrenze ableiten. Ausführung am Original von 2014 prüfen, bevor je Vergleichswerte übernommen werden. |
| src/data/testCatalogFieldV2.ts:657 | Text | Messfehler ist gross  | belegt | Behalten mit Quelle. |
| src/data/testCatalogFieldV2.ts:685 | Text | 10, 20 oder 30 kg kg | belegt | Behalten mit Quelle und Saison. |
| src/data/testCatalogFieldV2.ts:751 | Text | Puppenmasse bestimmt das Ergebnis mehr als alles andere; Schlittenreibung unterscheidet sich erheblich; Ballgewicht/Zielhöhe ändern die Zeit erheblich  | ohne Quelle | Behalten; «sie bestimmt das Ergebnis mehr als alles andere» ersetzen durch «sie beeinflusst das Ergebnis». |
| src/data/testCatalogLibrary.ts:204 | punchPowerWkg 5–2000 | 5–2000 W/kg | Plausibilitätsgrenze | Einheit/Spanne mit Gerätebezug prüfen. |
| src/data/testCatalogLibrary.ts:227 | vo2max 15–95 | 15–95 ml/kg/min | Plausibilitätsgrenze | Behalten oder leicht weiten. |
| src/data/testCatalogProgram.ts:171 | Text | Opener etwa 90 % des Ziel-Maximums % | ohne Quelle | Als Faustregel kennzeichnen: «als Faustregel etwa 90 % des Ziel-Maximums». |
| src/data/testCatalogRaceSim.ts:77 | Text | 8 x 1 km + SkiErg 1000, Schieben 50, Ziehen 50, BBJ 80, Rudern 1000, Carry 200, Lunges 100, Wall Balls 100 m / Wdh. | belegt | Behalten mit Quelle und Saison. |
| src/data/testCatalogSportSpecific.ts:500 | FTP = 95 % der 20-min-Leistung, «etablierte Feldschätzung der Schwellenleistung» (auch testProcedureLibrary Z. 518) | 95 % | abweichend | Behalten; «Schwellenleistung» im Kurztext durch «FTP» ersetzen. |
| src/data/testCatalogSportSpecific.ts:527 | Text | Rampentest stärker von anaerober Kapazität beeinflusst als 20-min-Test  | ohne Quelle | Als Einschätzung kennzeichnen oder Quelle nachtragen. |
| src/data/testProcedure.ts:257 | 3 bis 5 Minuten Pause; 3–5 bzw. 6 Einzelversuche (auch protocolV1 Z. 86) | 3–5 min; 5/6 Versuche min, Versuche | belegt | Behalten mit Quelle (als Praxis, nicht Norm). |
| src/data/testProcedure.ts:278 | 8 leicht, 5 mittel, 3 schwer, 1 nahe Maximum | 8/5/3/1 Wdh. | ohne Quelle | Als Beispiel der App formulieren. |
| src/data/testProcedure.ts:378 | 30 s (Sprung), 3 min (Agilität), 10–15 min Einlaufen (Z. 416/448), 3–5 Probesprünge | 30 s; 3 min s, min | ohne Quelle | Als Festlegung kennzeichnen. |
| src/data/testProcedure.ts:433 | 20 cm Aufbaufehler verschiebt die Zeit deutlich | 20 cm | ohne Quelle | «deutlich» streichen oder ohne Zahl formulieren. |
| src/data/trainingRules.ts:81 | rst_30m | 3×6×30 m, 2/Woche, 6 Wochen, Pause 0–60 s Einheiten, Wochen, % | belegt | Behalten; 60 s als Grenze der eingeschlossenen Studien benennen, Jahreszahl angleichen. |
| src/data/trainingRules.ts:115 | max_strength_80 | >=80 %, 2–3 Sätze, 2/Woche Einheiten, Wochen, % | belegt | Werte behalten. Einschränkung «Reihenfolge legt die Quelle nicht fest» berichtigen: Die Quelle nennt Krafttraining zu Beginn der Einheit. |
| src/data/trainingRules.ts:178 | plyo_combat | 2–3/Woche, 4–12 Wochen, 1 Trainingsjahr Einheiten, Wochen, % | belegt | Dosis behalten; Trainingsjahr als Festlegung kennzeichnen; Einstufung «direkt» für Judo und Ringen fachlich prüfen lassen. |
| src/domain/activeWorkout.ts:63 | FORGOTTEN_HOURS; LONG_SESSION_BUFFER_MIN (80); Höchstplan 24 h | 3; 60 h; min | ohne Quelle | Behauptung streichen |
| src/domain/activityFiles.ts:107 | Puls 30–230 (max 60–230), Kadenz 1–300 (<120 bei Lauf verdoppelt), Distanz 1–1 000 000 m, Dauer 7 d, Höhe 0–20000, kcal 1–50000; activityImport.ts Z. 275; liveHr.ts Z. 10; runTrack.ts (30 m, 12 m/s); targetPace.ts Z. 30 | wie genannt  | Plausibilitätsgrenze | behalten; Grenzen vereinheitlichen |
| src/domain/adaptation.ts:25 | ±10/20/30; >=3 Tage, >=2 Rückmeldungen in 14 Tagen; Mittel <=2 -> +10, >=4 -> -10; Schmerz -10 (41-49,86-104) | 10/20/30 % (Wunschstufe) | ohne Quelle | Behalten; als Festlegung kennzeichnen. Umbenennung in «leicht/mittel/deutlich» wäre ein Produktentscheid. |
| src/domain/analytics.ts:75 | MIN_TREND_POINTS; Urteil ab 5 Tagen | 3; 5 Messungen | statistische Konvention | behalten |
| src/domain/analytics.ts:331 | RECENCY_FULL_DAYS / ZERO; vier Teile gleich gewichtet; balance = 100 - Spannweite | 90 / 540; 1:1:1:1 Tage | ohne Quelle | Kommentar berichtigen; Grenzen als Festlegung kennzeichnen. |
| src/domain/barPath.ts:842 | RADIUS_TOLERANCE, AMBIGUITY_RATIO, MAX_REP_GAP_S, MIN_REP_COVERAGE, minTravel 0.15 m, PERSPECTIVE_CORRECT_BELOW 0.97, Unschärfe/Suchradius/Beschleunigung 25 m/s² | 0.15; 0.7; 0.1 s; 0.6; 0.15 m; 0.97 gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/barPath.ts:908 | plateM Vorgabe; Eingabe 20–60 cm | 0.45 m | ohne Quelle | behalten; IWF-Regelwerk selbst öffnen und Fundstelle bestätigen |
| src/domain/barPath.ts:1151 | DIP_MIN_REL, DIP_Z (Geschwindigkeitsminimum, «sticking region») | 0.06; 3 Anteil / σ | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/barPath.ts:1785 | RELEASE_MIN_STAGE | 5 Stufe | statistische Konvention | behalten |
| src/domain/biomech/calibration.ts:42 | CALIBRATION_LIMITS, Puffer 8 s, Fenster 3 s | 20 Bilder; 1.5 s; 0.12; 0.45; 0.8; 0.5; 0.08; 3 Wdh. gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/biomech/catalog.ts:121 | MAX_U | deg 12; rel 0.15; ratio 0.25; s 0.25 Grad / Anteil / s | abweichend | als Festlegung der App kennzeichnen; Wade nur als Anlass nennen |
| src/domain/biomech/catalog.ts:129 | ERR_POSE (Nutzertext zur Fehlerquelle) | Hüfte 3,7°, Knie 5,1° Grad | abweichend | Text ergänzen: «gemessen mit OpenPose im Gang; für das Modell der App nicht bekannt», auch in biomech/sources.ts:300. Vor einer späteren Anzeige zwingend. |
| src/domain/biomech/catalog.ts:152 | FPPA-Messfehlertext | SEM 2,7–3,0°; 7,5–8,9° Grad | belegt | behalten mit Quelle; «manuelle Auswertung» ergänzen |
| src/domain/biomech/frontReps.ts:36 | FRONT_MIN_DROP_PERCENT | 25 % Rumpflänge | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/biomech/measure.ts:33 | MIN_FRAMES, MIN_COVERAGE, NOISE_K | 6; 0.6; 2.5 Bilder / Anteil / Faktor | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/biomech/measure.ts:41 | COMPETE_Z = 1,96·√2; Maximumquantil 0,95^(1/m); SG5-Koeffizienten | 1.96·√2; 0.95; [-3,12,17,12,-3]/35 – | statistische Konvention | behalten |
| src/domain/biomech/measure.ts:74 | FRONT_RATIO_LOW, SAGITTAL_TRAVEL, MIN_THIGH_IN_IMAGE 0.5, MIN_EXTENSION_DEG 15, Phasenschwellen 10 %/50 %, Haltezeit 5 % Umfang | 0.6; 0.3; 0.5; 15° gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/biomech/observations.ts:29 | START_REPS | 2 Wiederholungen | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben) |
| src/domain/biomech/release.ts:62 | FEATURE_RELEASES (Abweichungsprozente aus eigener Messung), 2,5–6 m | 56; −11; 15; −10; −12; 4 m % / m | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/change.ts:48 | MIN_POINTS_FOR_ERROR / MIN_POINTS_FOR_VERDICT / COMPARISON_WINDOW | 4 / 5 / 4 Werte | statistische Konvention | behalten, als Festlegung kennzeichnen |
| src/domain/change.ts:60 | DETECTION_FACTOR; 1,96·SEM·√(1+1/n) (196); t0,975 | 2,77; 1,96 Faktor | statistische Konvention | behalten; Mehrfachprüfung dort lösen, wo mehrere Kennzahlen zugleich beurteilt werden (siehe racesim-floor) |
| src/domain/coach.ts:62 | THIN_DATA_CONFIDENCE; MAX_BULK_NAMES (154) | 60; 250 Punkte | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/coachProof.ts:91 | PROOF_WINDOW_DAYS | 365 Tage | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/coachRecommend.ts:56 | EVENT_PHASE_WEEKS; Trainingsalter <1 J. (218); Phasenstrafe 2; 2 Alternativen | 12; 1; 2; 2 Wochen/Jahre | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/coachToday.ts:92 | PRIORITY_LIMIT; Matrix 5/4; Gruppe ab 2 (116) | 3; 5/4; 2 Anzahl | ohne Quelle | behalten |
| src/domain/cockpit.ts:59 | sleepDropPct / energyDropPct / stressRisePct | 15 / 15 / 25 % gegen 28-Tage-Basis | ohne Quelle | Behalten als Festlegung. Später möglich: Vergleich gegen die eigene Streuung statt Prozent, weil Energie und Stress Stufenskalen sind (Produktentscheid). |
| src/domain/cockpit.ts:62 | weightChangePctWeek | 1 % Körpergewicht/Woche | ohne Quelle | vor Aktivierung Quelle beschaffen |
| src/domain/cockpit.ts:63 | adherenceBelow / minCompletenessPct | 4 von 5; 70 Skala; % von 14 Tagen | ohne Quelle | auf eine Grenze vereinheitlichen und als Festlegung kennzeichnen |
| src/domain/cockpit.ts:84 | BASELINE_DAYS / RECENT_DAYS / MIN_RECENT / MIN_BASELINE; EFFECT_MIN_BEFORE/AFTER/WINDOW (194-196) | 28/7/3/10; 4/2/28 Tage / Werte | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/combinedMetrics.ts:21 | MAX_DAYS_APART | 30 Tage | ohne Quelle | als Festlegung kennzeichnen, Abstand anzeigen |
| src/domain/communityCohort.ts:166 | minSample (kein Vorgabewert) | — n | statistische Konvention | Vor Einbau Mindestzahl begründen. |
| src/domain/cycleStability.ts:24 | ROM 2, Sprung 12°/0.25, Effizienz 0.8, Umkehrungen 2, Wende 6° | wie genannt  | ohne Quelle | als Festlegung der App kennzeichnen |
| src/domain/dataQuality.ts:115 | 3·SD und RELATIVE_OUTLIER_FLOOR, mind. 3 Vorwerte | 3 SD; 25 %; 3 SD, Anteil | statistische Konvention | Als Festlegung behalten. |
| src/domain/depthReliability.ts:81 | DEFAULT_DEPTH | 0.5; 15; 0.06; 0.25; 0.2; 1 s; 0.25; 2 s; 120°/s; 0.5 s gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/development.ts:36 | DEVELOPMENT_WEEKS | 12 Wochen | ohne Quelle | Behalten. |
| src/domain/deviceProtocol.ts:71 | MIN_CYCLES (Geräteprüfprotokoll) | 20 Zyklen | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/diagnosticProfile.ts:94 | Punkte +3/+1/+2/+1/-2; START 3 | 3 Punkte, Tests | ohne Quelle | Als Festlegung behalten. |
| src/domain/diary.ts:149 | akut/chronisch 7/28, >=50 % Einträge, Trend ab 3; nutrition.ts OBSERVED_MIN_DAYS 14, Fenster 28, Spanne 21, 2 Wägungen | wie genannt d | statistische Konvention | als Festlegung der App kennzeichnen |
| src/domain/durability.ts:41 | DURABILITY_MIN_BASELINE | 4 (plus 2 jüngste) Messungen | statistische Konvention | als Festlegung kennzeichnen (behalten) |
| src/domain/durability.ts:154 | Mindestrunden / Lauf 1-2 gegen 7-8 | 3 Runden; je 2 Läufe Runden/Läufe | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/durability.ts:246 | confidence / cooldownDays | 0,8 ab 8 Punkten, sonst 0,6; 28 Tage Anteil / Tage | ohne Quelle | als Festlegung der App kennzeichnen |
| src/domain/feedback/catalog.ts:57 | CONFIRM_REPS, LIGHT_HOLD_S, CAPTURE_COOLDOWN_S, MIN_GAP_S, MAX_IN_SET, HINT_DISPLAY_S, HISTORY_MIN_REPS, übrige Prioritäten | 2; 2 s; 20 s; 8 s; 2; 4 s; 3 Wdh. / s | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/feedback/catalog.ts:78 | UNCERTAIN_FACTOR; MIN_OBSERVATION_QUALITY 0.6; romUncertainty 2×Rauschen, mind. 1; Referenz = erste zwei | 2; 0.6; 2; 1 Faktor | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/feedback/catalog.ts:224 | TECHNIQUE_PRIORITY | 25 Rang | ohne Quelle | behalten (Gestaltung, Produktentscheid) |
| src/domain/feedback/observe.ts:58 | ROM_ROUNDING | 1 Grad bzw. Einheit | statistische Konvention | behalten |
| src/domain/formProjection.ts:69 | MAX_HORIZON_FACTOR / DAYS; 95-%-Vorhersageintervall | 2 / 365 Faktor/Tage | statistische Konvention | behalten, als Festlegung kennzeichnen |
| src/domain/fuelPlan.ts:79 | preCarbs, Ladung, Trinken, rasche Auffüllung, Protein je Mahlzeit, Rehydrierung | 1–4 g/kg; 10–12 g/kg 36–48 h bei >90 min; 5–10 ml/kg; 1.0–1.2 g/kg/h 4 h bei <8 h; 0.3 g/kg; 1250–1500 ml je kg  | belegt | behalten mit Quelle |
| src/domain/fuelPlan.ts:88 | Rennen >= 120 min bei g60_90 | 120; 60–90 min; g/h | abweichend | Zeile 88 streichen: Die allgemeine Staffel intraSessionBand gibt über 150 min ohnehin 60–90 g/h. (Vermerk 23.12.2026: «60–90» ist überholt. Thomas et al. nennen über 2,5–3 h nur «bis 90», keine Untergrenze; die App zeigt 30–90, die 30 als KYDON-Setzung.) |
| src/domain/fueling.ts:44 | CARB_BANDS | 3–5 / 5–7 / 6–10 / 8–12 g/kg/Tag | belegt | behalten mit Quelle |
| src/domain/fueling.ts:56 | PROTEIN_BAND | 1.6–2.2 g/kg/Tag | abweichend | Behalten; im Quellentext ergänzen, dass Morton et al. Krafttraining untersucht haben und Thomas et al. allgemein 1,2–2,0 g/kg nennen. |
| src/domain/fueling.ts:116 | intraSessionBand | <45 keine; <75 klein; <=150 30–60; darüber 60–90 min; g/h | belegt | behalten mit Quelle (Vermerk 23.12.2026: «darüber 60–90» ist überholt, jetzt 30–90; die 30 über 150 min ist eine KYDON-Setzung) |
| src/domain/fueling.ts:192 | Hinweisregeln: >=2 Einheiten/14 d, Sperre 14 d, giScore >=2 zweimal, je 2 Wägungen zwei Wochen; fuelPlan: Turnierlücke <10/<30 min, Verträglichkeit <=1 | wie genannt  | ohne Quelle | als Festlegung der App kennzeichnen |
| src/domain/gait.ts:89 | GAIT_DEFAULTS und Ereigniserkennung (0.3/0.75 Sichtbarkeit, flach 15–55 %, Toleranzen) | 0.3; 0.75; 0.25; 0.15; 0.55; 0.2; 0.15 gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/gait.ts:698 | Kadenz = 120 / Doppelschrittdauer; Schrittlänge = v / (Kadenz/60) | 120; 60 Schritte/min | belegt | behalten |
| src/domain/gait.ts:924 | GAIT_MIN_FPS; MIN_FPS_EVENT_ANGLE 60; MIN_FPS_CYCLE 25 | 100; 60; 25 Bilder/s | ohne Quelle | als Festlegung der App kennzeichnen (bereits so) |
| src/domain/gait.ts:928 | GAIT_MIN_DURATION_S, GAIT_MAX_OBLIQUE, Warnschwellen 0.2/0.05, mind. 3 Kontakte, MIN_CYCLES 3, MIN_STEP_INTERVALS 8 | 5 s; 0.25; 0.2; 0.05; 3; 8 gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/gaitProfile.ts:88 | Bänder: 1,96·SE, t-Quantil, √(B1²+B2²); Untergrenze 1 Bildintervall | 1.96 – | statistische Konvention | behalten |
| src/domain/gaitTimebase.ts:37 | GAP_FACTOR | 1.5 Vielfaches des Medianabstands | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben) |
| src/domain/gaitTimebase.ts:39 | VARIABLE_JITTER, SLOW_MIN_FACTOR | 0.05; 1.2 Variationskoeffizient; Verhältnis | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben) |
| src/domain/gaitView.ts:38 | FRONTAL_SHOULDER_RATIO, CROSSES_LEGS, APPROACH_SCALE | 0.65; 1; 0.15 Verhältnis | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/groupCompare.ts:27 | COMPARABLE_WINDOW_DAYS | 180 Tage | ohne Quelle | Als Festlegung behalten. |
| src/domain/groupHeatmap.ts:68 | PATTERN_MIN_ATHLETES / SHARE | 4; 0.5 Athleten, Anteil | ohne Quelle | Behalten als Festlegung. |
| src/domain/groupStats.ts:20 | MIN_FOR_SPREAD; lineare Quantile | 4 Werte | statistische Konvention | Behalten. |
| src/domain/health.ts:178 | EA_SOURCE; HEALTH_MIN_AGE 18 | 18 Jahre | ohne Quelle | Behalten; 18 als Produktfestlegung führen. |
| src/domain/insightEngine.ts:154 | confidence 0,9/0,6/0,3 u. a.; cooldown 3-30 Tage | 0,9/0,6/0,3 Anteil/Tage | ohne Quelle | als Festlegung kennzeichnen; nicht als Wahrscheinlichkeit zeigen |
| src/domain/insightEngine.ts:224 | Qualität 60 Tage; Bestleistung 14 (260); Regression ab 6 Werten, letzte 2 (309-313); Marker >=2 (379); 3 von 4 Tagen (404) | 60/14/6/2/3 Tage/Werte | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/insightEngine.ts:436 | pct >= 50; ab 14 Tagen | 50 % von 14 Tagen | ohne Quelle | Als Festlegung kennzeichnen; Vereinheitlichung mit dem Cockpit ist ein Produktentscheid. |
| src/domain/jump.ts:66 | JUMP_MIN_FPS | 100 Bilder/s | ohne Quelle | als Festlegung der App kennzeichnen; im Kommentar nur «120 Hz (Balsalobre-Fernández 2015)» als gelesen führen |
| src/domain/jump.ts:69 | JUMP_MAX_REL_BAND | 0.1 Anteil | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/jump.ts:76 | JUMP_FLIGHT_RANGE_S / JUMP_CONTACT_RANGE_S; Standweite 0,2–4 m | 0.1–1.0 s; 0.05–1.5 s; 0.2–4 m s / m | Plausibilitätsgrenze | behalten; als Festlegung gekennzeichnet |
| src/domain/jump.ts:87 | VIS, STILL_S, STILL_REL, Schwelle max(3σ; 1 % Beinlänge), 98-%-Perzentil, 6 %/15 % Bodentoleranz, Flug < 60 ms, Gipfel < max(2 thr; 3 %), DJ-Fallhöhe 8 %, Posenanteil 0,3/0,8, unregelmäßig 0,25/0,1 | 0.5; 0.3 s; 2.5 %; … gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/jump.ts:94 | LEG_PRIOR_M, G_TOLERANCE | 0.6–1.02 m; Faktor 1.6 m / Faktor | Plausibilitätsgrenze | Wert behalten; Quelle im Kommentar als «sekundär gelesen» führen und Rechenweg (0,285 − 0,039) ergänzen; 1,6 und die Körperhöhenspanne bleiben Festlegung |
| src/domain/jump.ts:100 | LANDING_DROP_REL, SJ_DIP_REL, SJ_HOLD_S | 0.03; 0.03; 0.5 s Anteil Beinlänge / s | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/jump.ts:805 | Flugzeit-Höhe g·T²/8 (g = 9,81), RSI = Höhe/Kontaktzeit | g·T²/8 cm | belegt | behalten; Voraussetzung weiter anzeigen |
| src/domain/load.ts:90 | Wochenänderung >=3 Tage; übliche Woche = Mittel 4 Vorwochen, >=2 (101-102); Monotonie >=5 Tage (113) | 3; 4/2; 5 Tage/Wochen | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/load.ts:136 | Fenster 7/28/90; minSample 3/10/30; Ziel 80 %; 12 Wochen | 3/10/30 Tage | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/load.ts:151 | LOAD_SPIKE_PCT | 30 % über üblicher Woche | ohne Quelle | siehe Register |
| src/domain/metricContract.ts:66 | 0,7 / 0,4; Vollständigkeit < 0,7 (138) | 0,7 / 0,4 Anteil | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/motionModels/evaluate.ts:34 | MIN_CYCLE_FRAMES 4, MIN_MEAN_VISIBILITY 0.6, VIEW_CONFLICT_SHARE 0.6, AFTER_WINDOW_S 1, DROP_PER_KNEE_MIN_DEG 20, ONE_HAND_SHARE 0.5, RATIO_MIN_HIP_FLEX 15° | s. Konstante gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/motionModels/evaluate.ts:60 | ROBUST_FROM | 8 Bilder | ohne Quelle | als Festlegung der App kennzeichnen (kurze Begründung im Kommentar ergänzen) |
| src/domain/motionModels/evaluate.ts:74 | UNCERTAIN_VISIBILITY | 0.75 Sichtbarkeit 0–1 | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben) |
| src/domain/motionModels/evaluate.ts:75 | UNCERTAIN_DEG, UNCERTAIN_REL | 5; 0.05 Grad; Rumpflängen bzw. Anteil | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben) |
| src/domain/motionModels/models.ts:126 | Segmentanteile in Begründungen: Beine 0.491, Rumpf 0.288, Oberarm 0.186 der Körperhöhe | 1.7; 0.65 Rumpflängen | belegt | behalten; Quelle als sekundär gelesen kennzeichnen |
| src/domain/motionModels/models.ts:318 | Handlagen −0.65 … 0.75, Stand/Schritt 0.6, Schultern/Hände ruhig 0.5/0.4 | −0.65…0.75; 0.6; 0.5; 0.4 Rumpflängen / s | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/motionModels/signals.ts:178 | VIEW_DEPTH_FRONT_MAX_DEG, VIEW_DEPTH_SIDE_MIN_DEG | 25; 65 Grad | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben); an echten Aufnahmen prüfen |
| src/domain/motionModels/signals.ts:206 | VIEW_SHOULDER_FRONT, VIEW_HIP_FRONT, VIEW_FOOT_SIDE | 0.94; 0.42; 0.5 Rumpflängen | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben); an echten Aufnahmen prüfen |
| src/domain/motionModels/signals.ts:209 | VIEW_SEGMENTS_FRONT_MAX_DEG, VIEW_SEGMENTS_SIDE_MIN_DEG | 38; 62 Grad | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben); an echten Aufnahmen prüfen |
| src/domain/motionRecord.ts:652 | PAST_SETS_MAX | 12 Sätze | ohne Quelle | als Festlegung der App kennzeichnen |
| src/domain/nextTest.ts:69 | DEFAULT_RETEST_DAYS; Gewichte 3/2,5/2,5/2/1; Bonus <=1,5 (175); frisch < Intervall/2; Labor -2 | 42 Tage | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/ownAdaptation.ts:57 | OWN_CAP_PCT; Sätze 1-20, Wdh. 1-100, Dauer 1-600 | 30 % | Plausibilitätsgrenze | als Festlegung kennzeichnen |
| src/domain/performanceAssessment.ts:138 | DIXON_Q95_N4 | 0,829 Q-Wert | belegt | behalten mit Quelle |
| src/domain/performanceAssessment.ts:161 | Stufen 1/2/<5/>=5; Trend ab 3 (176) | 1/2/3/5 Messungen | statistische Konvention | behalten |
| src/domain/performanceScore.ts:37 | MIN_AXES_FOR_SCORE | 3 Achsen | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/performanceView.ts:40 | 70 / 40; COVERAGE_WINDOW_DAYS 548 (55); 3 letzte Änderungen | 70/40; 548 Punkte; Tage | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/progression.ts:66 | PROGRESSION_MAX_GAP_DAYS; Schmerzfenster (80) | 14; 14 Tage | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/raceSim.ts:154 | rounds.length < 3 / Lauf 1-2 vs 7-8 | 3; 2+2 Runden/Läufe | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/reactionTime.ts:37 | REACTION_PROTOCOL | einfach 8+20, Wahl 8+40, ISI 1000–3000 Durchgänge / ms | belegt | behalten mit Quelle; Kommentar «im Volltext gegenlesen» kann entfallen |
| src/domain/reactionTime.ts:43 | ANTICIPATION_MS, TIMEOUT_MS | 100; 2000 ms | ohne Quelle | als Festlegung der App kennzeichnen (bereits so) |
| src/domain/reactionTime.ts:47 | OUTLIER_Z, OUTLIER_MIN_MS, 1,4826·MAD | 3; 50 ms robuste Streuungen / ms | statistische Konvention | behalten; als Festlegung gekennzeichnet lassen |
| src/domain/reactionTime.ts:55 | MIN_VALID_SHARE, MAX_FALSE_STARTS, rts>=3, refreshHz ±5 % | 0.5; 10; 3; 5 % Anteil / Anzahl | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/readinessContext.ts:36 | BASELINE_DAYS 28, MIN 7, Alter <= 2 d, Band z = 1, Mindeststreuungen; checkin.ts: 28/3 Tage, 7/2 Werte, 1 Punkt | 28; 7; 2; 1  | statistische Konvention | als Festlegung der App kennzeichnen |
| src/domain/referenceSelection.ts:256 | rank() | 100/80/60; A30 B20 C10; +5/+2 Punkte | ohne Quelle | Als Festlegung der App belassen. |
| src/domain/repCounter.ts:91 | MIN_VISIBILITY (auch SIGNAL_MIN_VISIBILITY, MIN_POINT_VISIBILITY, BODY_MIN_VISIBILITY, DEFAULT_QUALITY 0.5/0.8) | 0.5 Sichtbarkeit 0–1 | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/repCounter.ts:312 | VIEW_FRONT_MIN (= signals FRONT_MIN) | 0.5 Verhältnis / Grad | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/repCounter.ts:313 | VIEW_SIDE_MAX (= signals SIDE_MAX) | 0.3 Schulterbreite / Rumpflänge | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben) |
| src/domain/repCounter.ts:602 | MAX_TIMED_GAP_S, RISE_MEDIAN_N, TOP_TOLERANCE_DEG, SIDE_SWITCH_VIS | 0.24 s; 3; 3°; 0.2 gemischt | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/repCounter.ts:862 | velocityLossPercent (schnellste der ersten zwei gegen letzte); Band: 40 künstliche Läufe, 99-%-Punkt, mind. 80 % gefunden | 2 Wdh.; 40; 0.99; 0.8 – | ohne Quelle | als Festlegung der App kennzeichnen; Band beibehalten |
| src/domain/repCounter.ts:909 | SIDE_SWITCH_S | 0.5 s | ohne Quelle | als Festlegung der App kennzeichnen (im Code bereits so beschrieben) |
| src/domain/repTempo.ts:96 | TEMPO_SIM_RUNS, MIN_FOUND, 99-%-Punkt, mind. 3 Wdh.; Referenz = erste zwei | 40; 0.8; 0.99; 3 – | statistische Konvention | behalten; Kennzeichnung als Untergrenze beibehalten |
| src/domain/runMetrics.ts:120 | >=4900 m, VDOT >= Bestwert-2.5, 365 d (Zeile 111: 150 d); acuteChronic >=35 d; Wochenserie >=3; Schuh zuletzt <90 d | wie genannt  | ohne Quelle | als Festlegung der App kennzeichnen |
| src/domain/runMetrics.ts:669 | restHr ?? 50; HFmax <= 215 (Zeile 170) | 50; 215 bpm | ohne Quelle | Behalten; Plausibilitätsgrenzen bei Gelegenheit vereinheitlichen. |
| src/domain/runMetrics.ts:695 | paceAtVo2Fraction 0.62–0.70 | 62–70 % VDOT-VO2 | ohne Quelle | als Festlegung der App kennzeichnen (angelehnt an Daniels) |
| src/domain/seasonPlan.ts:42 | CHECKPOINT_WEEKS; Fenster ±7 Tage; max. 4 Tests (Formcheck 2) | 12/6/2 Wochen vor Wettkampf | ohne Quelle | Begründung streichen, als Festlegung kennzeichnen |
| src/domain/setLog.ts:31 | Wdh. 300; Last 0-1000 kg; RIR 0-10; RPE 1-10; Dauer <=36000 s; Distanz <=100000 m | 300 u. a. - | Plausibilitätsgrenze | behalten |
| src/domain/setLog.ts:77 | RIR <= 5, sonst null | 5 Wdh. in Reserve | ohne Quelle | Grund dokumentieren oder angleichen |
| src/domain/skeleton/filter.ts:99 | DEFAULT_FILTER (One Euro), DEFAULT_PLAUSIBILITY/TRACKER/SWAP/IDENTITY/NEAR_SIDE/PROFILE | 1 Hz/β5; 0.5 Hz/β3; … Hz / Rumpflängen | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/skeleton/zeroPhase.ts:147 | DEFAULT_ZERO_PHASE (cutoffHz 6; maxGapS 0.24; padLen 9; maxJitter 0.05) | 6 Hz | belegt | behalten mit Quelle; für Sprung/Sprint prüfen (im Code genannt) |
| src/domain/smoothing.ts:124 | DEFAULT_STREAM (Hampel + Polynom) | 0.12 s; k 3.5; Ordnung 2 s | ohne Quelle | als Festlegung der App kennzeichnen (ist im Code so gekennzeichnet); an echten Aufnahmen bzw. durch eigene Streuung prüfen |
| src/domain/sportScores.ts:64 | SCORE_SCALES gripRelative/gripHang/fatigueDrop/paceRatio | 0.4–1.0; 20–120 s; 40–5 %; 1.15–0.92 kg/kg, s, %, Verhältnis | ohne Quelle | Vor einer Anzeige belegen oder die ungenutzte Rechnung entfernen (Produktentscheid). |
| src/domain/sportScores.ts:70 | SCORE_SCALES.fightIndex | 16 -> 0 Punkte, 8 -> 100 (Kommentar: «sehr gut» bis «Weltklasse») Index | abweichend | Kommentar Z. 69 berichtigen (16 ist laut Quelle «Very poor», nicht «sehr gut»). Vor einer Anzeige die Skala neu begründen und den SWFT nicht auf der SJFT-Skala rechnen; alternativ die ungenutzte Rechnung entfernen (Produktentscheid). |
| src/domain/studentT.ts:8 | T975, z = 1,959964, Cornish-Fisher | t(0,975; 1…30) – | statistische Konvention | behalten |
| src/domain/targetValue.ts:37 | Kommentar 'Beasley-Springer-Moro, Genauigkeit 4·10⁻⁴'; p_low | 0,02425 - | abweichend | Kommentar berichtigen |
| src/domain/targetValue.ts:95 | Standard-Perzentilanker; Klemmung 0,0001-0,9999 (43) | 10,25,50,75,90,99 Perzentile | statistische Konvention | behalten |
| src/domain/testDay.ts:24 | MAX_PARTICIPANTS / MAX_GROUP_SIZE | 250 / 6 Personen | Plausibilitätsgrenze | behalten |
| src/domain/training.ts:46 | E1RM_RELIABLE_MAX_REPS | 10 Wdh. + RIR | belegt | behalten mit Quelle (Geltung nennen) |
| src/domain/training.ts:62 | 1 + (Wdh+RIR)/30; effort<=1 | 30 Divisor | ohne Quelle | Behalten; im Kommentar ergänzen, dass die Originalarbeit zur Formel nicht am Original geprüft ist. |
| src/domain/training.ts:179 | BLOCK_DAYS / BLOCK_MIN_SESSIONS / setsPerMuscle days | 28; 2; 7 Tage; Einheiten; Tage | ohne Quelle | 28 und 7 Tage als Festlegung kennzeichnen; Mindestzahl des früheren Blocks über MIN_POINTS_FOR_ERROR. |
| src/domain/trainingBlock.ts:265 | MOVE_GRACE_DAYS; Nachbartag 1; event_close 2; crowded >=2 (268-284); openToDo 14 (245); Bericht +14 Tage (449) | 14; 1; 2; 2 Tage | ohne Quelle | als Festlegung kennzeichnen |
| src/domain/trainingBlock.ts:556 | Wochen 1-26; Dauer<=600 min; Sätze 1-20; Wdh. 1-100; <=10 Teile; Erinnerung <=720 min (355) | 26/600/20/100/10/720 - | Plausibilitätsgrenze | behalten |
| src/domain/workoutClock.ts:68 | CLOCK_PRESETS | 12×3:00/1:00, 3×5:00/1:00, 5×6:00, 8×20/10 u. a. s | ohne Quelle | behalten |
| src/features/nutrition/FuelingPanels.tsx:132 | massLossPct > 2 | 2 % Körpermasse | belegt | behalten mit Quelle |
| src/lib/metrics/endurance.ts:147 | TRAINING_ZONES | 0.81/0.89/0.96/1.02/1.2 Anteil Schwellen-HF | ohne Quelle | entfernen (ungenutzt), nach Prüfung |
