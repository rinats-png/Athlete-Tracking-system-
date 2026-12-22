# Vorschläge zu den Schwellen ohne tragende Quelle

Zu jeder Schwelle, die in [schwellen.md](schwellen.md) das Urteil «ohne Quelle» oder «abweichend» trägt, steht hier genau ein Vorschlag. Die Liste ist zum Abarbeiten gedacht: Datei, Zeile, Änderung, sichtbarer Text, Folgen.

**Stand:** KI-Lesung, keine Fachprüfung. Freigegeben oder umgesetzt ist damit nichts. Die Zeilennummern gelten für den Stand `8647d057`; vor dem Ändern den Wortlaut in «Heute im Code» suchen. Sichtbare Texte sind nur deutsch vorgeschlagen und brauchen alle 8 Sprachen; dabei die ß-Schreibung der App verwenden (grösser → größer, ausser → außer).

**Vorgehen:** Risikogruppe und Grenzen für «besser/schlechter» wurden von zwei Lesungen unabhängig bearbeitet und danach entschieden. Die neuen Schutzregeln (L) und die übrigen Gruppen hatten eine Lesung und ein prüfendes Endurteil. Einige Schutzregeln setzt bereits eine eigene Sitzung um; vor dem Ändern nachsehen. Ein neuer Wert aus einer Quelle verlangt immer zwei unabhängige Lesungen und eine freie Lizenz.

**Arten:** (a) freie Quelle mit Fundstelle; (b) vorsichtige Hausregel mit sichtbarem Text «KYDON-Regel, nicht wissenschaftlich geprüft: …», bei reiner Technik nur ein Kommentar im Code; (c) streichen, weil mehr behauptet als belegt ist.

| Teil | (a) | (b) | (c) | schon erledigt | gesamt |
|---|---:|---:|---:|---:|---:|
| 1. Risikogruppe: Trainingsdosis, Steigerung und Schmerz | 0 | 6 | 4 | 1 | 11 |
| 2. Risikogruppe: Belastung und Laufen | 0 | 8 | 3 | 1 | 12 |
| 3. Risikogruppe: Essen, Trinken und Gewicht | 2 | 6 | 0 | 1 | 9 |
| 4. Risikogruppe: Erholung, Ausbelastung und Aufwärmen | 1 | 12 | 1 | 0 | 14 |
| 5. Risikogruppe: Schutzregeln, die fehlen oder neu sind | 0 | 17 | 2 | 0 | 19 |
| 6. Grenzen für «besser» und «schlechter», Unsicherheitsangaben | 0 | 20 | 10 | 0 | 30 |
| 7. Aussagen in Katalogtexten und Messvorschriften | 2 | 5 | 24 | 1 | 32 |
| 8. Kamera- und Signaltechnik | 1 | 45 | 2 | 1 | 49 |
| 9. Übrige Rechenregeln | 0 | 17 | 7 | 0 | 24 |
| **Summe** | 6 | 136 | 53 | 5 | 200 |

## Entscheidungen, die beim Betreiber liegen

Bis dahin gilt jeweils der Vorschlag unten; er ist ohne Antwort umsetzbar.

- **3, Power-Training: falsche Obergrenze je Satz:** Dürfen Trainingsregeln einzelne Dosisangaben aus nicht frei lizenzierten Quellen als Verweis nennen (heute so bei vo2_4x4, max_strength_80, power_30_70)? Falls nein, müssen alle diese Regeln gemeinsam weg, nicht nur diese.
- **115, Training anpassen: Stufen und Vorschläge:** Der Vorschlag «etwas schwerer» nach leichten Rückmeldungen stammt aus dem Produktkonzept (docs/trainingsbibliothek.md). Soll er entfallen, wie es Regel 11 verlangt, bis eine Quelle oder Fachprüfung vorliegt?
- **136, KYDON-Coach: Auswahl des Plans:** Ein Plan für Fortgeschrittene kann bei unter einem Jahr Trainingsalter trotz Warnung als bester Plan erscheinen. Soll er dann nie an erster Stelle stehen?
- **12, Umfangssprung und «stark belastet»: Einstufung und Folgesatz:** Soll der Umfangssprung auch unter 30 Wochenkilometern warnen? Heute sehen Anfänger diese Warnung nie. Dafür braucht es eine neue Untergrenze, für die keine Quelle vorliegt; eine Fachperson sollte sie festlegen. Empfehlung: ja.
- **13, Wochenziel «erreicht», obwohl nur Läufe gezählt werden:** Soll die Karte später das Erreichen des Kilometerziels zählen? Heute zählt sie Wochen mit drei Läufen; der neue Text sagt genau das.
- **223, Angenommener Ruhepuls 50 und das Wort «Frisch»:** Sollen «Frisch» und «Sehr frisch» umbenannt werden, zum Beispiel in «Weniger belastet» und «Deutlich weniger belastet» (auch «ausgeruht» in da, nb, sv)? Empfehlung: ja. Bis dahin steht der Satz darunter.
- **224, Lockeres Tempo aus dem stärksten Lauf:** Diese Tempoangabe liegt heute ausserhalb des Vorschauschalters. Soll sie wie andere ungeprüfte Trainingsregeln dahinter?
- **16, Kohlenhydrat-Spannen für Kampf-, Fecht- und Teamsport:** Sollen die eigenen Spannen je Sportart bleiben, oder soll die App für Kampf-, Fecht- und Teamsport nur die Spanne nach Belastung zeigen? Bis zum Entscheid bleiben sie, gekennzeichnet.
- **57, Grundumsatz-Formel: wie genau sie bei Sportlern ist:** Die Quelle rät bei Sportlern von Mifflin ab; am besten schnitt Ten-Haaf ab, aber nur in 3 Studien mit 177 Personen, darunter die Ursprungsstudie der Formel. Soll ein Wechsel geprüft werden? Bis dahin bleibt Mifflin mit dem neuen Hinweis.
- **162, Protein-Spanne 1,6–2,2 g/kg:** Soll es bei 1,6–2,2 g/kg bleiben oder auf die frei belegten 1,4–2,0 g/kg (ISSN 2017) gewechselt werden? Ohne Antwort bleibt 1,6–2,2, gekennzeichnet.
- **L2, Nahrungsergänzung wird auch Minderjährigen erklärt:** Sollen Unter-18-Jährige die Stoffliste gar nicht sehen (Vorschlag) oder nur mit dem Hinweis darüber?
- **L16, Mindestalter 16 für Einwilligungen:** Mindestalter 16 oder 18 für Einwilligung (Gesundheitsangaben und KI)? Durch Juristen klären lassen, auch für Österreich und die Schweiz.
- **L19, Schmerzsperre fehlt auf dem zweiten Gerät:** Soll eine neutrale Sperre ohne Grund («nicht steigern bis …») abgeglichen werden? Sie würde sicherer schützen, lässt aber auf Schmerz schliessen; vorher rechtlich klären (Art. 9 DSGVO).
- **4, Meldung «e1RM unverändert» (Plateau):** Steht schon in docs/offen.md:43 («e1RM unverändert» abschalten?). Empfehlung: ja.
- **9, HYROX-Station «langsamer als sonst»:** Steht schon in docs/offen.md:43 (Stationsurteil erst nach zwei Simulationen?). Empfehlung: ja.
- **19, Kampfausdauer und Laufökonomie: Achsen ohne Messwert:** Sollen «Kampfausdauer» und «Laufökonomie» gekennzeichnet im Profil bleiben (Vorschlag), oder ganz entfallen? Beim 10-km-Lauf bliebe ohne sie nur die Achse Ausdauer.
- **77, Lauftempo aus einem Test: Hinweis bei Strecken über Halbmarathon:** Soll KYDON für Strecken über Halbmarathon gar kein Tempo aus einem Test mehr vorschlagen (maxM 42195 auf 21100)? Vorschlag bis dahin: Tempo bleibt, mit Warnhinweis.
- **65, Sinclair-Punkte: Einzelübung statt Zweikampf, Faktoren 2021–2024:** Sinclair-Punkte entfernen oder auf 2025–2028 umstellen? Empfehlung: entfernen (nicht mehr rechnen und zeigen, alte gespeicherte Werte nicht löschen), weil KYDON keinen Zweikampf erfasst. Bei Umstellung: nur Zweitquellen vorhanden; Faktoren nach Datum der Hebung wählen, Werte verschiedener Zyklen nicht vergleichen, alte Werte nicht still nachrechnen. Bisher ist nichts entschieden (offen in docs/offen.md:42 und docs/r11/offene-entscheidungen.md A12, B13).
- **66, Sinclair bei Frauen: b aus dem falschen Zyklus:** Mit nr 65 beantworten. Bleibt Sinclair: b für neue Werte auf 153,757 berichtigen und alte Frauenwerte stehen lassen? Empfehlung: ja.

## Gemeinsam umsetzen

Diese Einträge betreffen dieselbe Stelle oder teilen sich einen Text.

- L3, 56, 57 (Umsatz erst ab 18)
- 5 und 45 (eine Liste nicht maximaler Tests)
- 20, 21, 107, 108 (ein gemeinsamer Hinweis)
- 4, 14, 238, 239 (eine Schwelle für Trainingsblöcke)
- 9 und 208 (HYROX-Methodentext)
- 41 und 44 (Ermüdungstext)
- 50, 153, 177, 190 («Belastbarkeit»)
- 140 und 179 (gleicher Wortlaut)
- 167 mit 165, 168, 170–172; 180 mit 183, 185; 191 mit den übrigen Zählergrenzen (je ein Hinweis)

## 1. Risikogruppe: Trainingsdosis, Steigerung und Schmerz

### 3. Power-Training: falsche Obergrenze je Satz

`src/data/trainingRules.ts`, Zeile 158 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `repsPerSet: [1, 24],`
- **Änderung:** 1) trainingRules.ts:158 löschen, keine Ersatzzahl eintragen. 2) limitations[0] (Zeile 167) und plan.rules.power_30_70.limit0 ersetzen durch: «Maximale konzentrische Bewegungsabsicht. Sätze und Wiederholungen legt KYDON nicht fest; eine Frequenz nennt die Quelle nicht.» 3) Regelversion 1.0.0 auf 1.1.0. 4) planText.ts:16: maxRepsPerSet nicht mehr anzeigen; bei b.sets != null plan.block.strength, sonst neuer Schlüssel plan.block.strengthOpen (sonst stünde «0 Sätze» da). So verschwindet die Zahl auch aus gespeicherten Blöcken. 5) plan.block.strengthMax löschen. 6) planFile.ts:330: im Zweig strength maxRepsPerSet auf beiden Seiten vor dem Vergleich auf null setzen; sonst würden früher exportierte Power-Einheiten beim Einlesen zu eigenen Einheiten ohne Regel und Prüfstatus. 7) docs/training-engine.md:56: «höchstens … Wiederholungen je Satz» streichen. 8) Der Bereich in % 1RM (Zeile 150 und 157) bleibt unverändert als einzelne, selbst formulierte Tatsache mit Verweis auf die Quelle, weiter «unreviewed».
- **Sichtbarer Text:** {{min}}–{{max}} % 1RM, maximale Bewegungsabsicht. Übung, Sätze und Wiederholungen wählt der Trainer.
- **Begründung:** Der Code macht aus einer Gesamtmenge eine Grenze je Satz und erlaubt so ein Mehrfaches; am Original (Zusammenfassung und Empfehlungstabelle) selbst nachgelesen. Die Quelle (10.1249/MSS.0000000000003897) steht unter CC BY-NC-ND (Crossref und Europe PMC), darum wird keine berichtigte Zahl neu übernommen. Der %1RM-Bereich ist in der Quelle richtig wiedergegeben und wird geführt wie die anderen Regeln: vo2_4x4 (Verlagsquelle) und max_strength_80 (dieselbe Quelle) nennen ebenfalls einzelne Dosisangaben in eigenen Worten mit DOI, ohne Tabelle oder Wortlaut. Das ist ein Verweis, keine Übernahme eines Datenbestands. Eine freie Quelle für genau diesen Bereich fand ich nicht; die freie Kampfsport-Übersicht (10.3390/ijerph20043516) beschreibt nur uneinheitliche Lasten einzelner Studien.
- **Weitere Stellen:** src/data/trainingRules.ts:150; src/data/trainingRules.ts:157; src/data/trainingRules.ts:167; src/domain/trainingPlan.ts:123; src/features/plan/planText.ts:16; src/domain/planFile.ts:330; src/domain/ownAdaptation.ts:119; src/lib/store/schema.ts:907; src/data/planTemplates.ts:98; src/data/planTemplates.ts:136; src/data/planTemplates.ts:161; docs/training-engine.md:56
- **Textschlüssel:** plan.block.strengthMax (löschen); plan.block.strengthOpen (neu); plan.block.strength; plan.rules.power_30_70.limit0
- **Folgen:** Feld maxRepsPerSet bleibt im Schema (nullable): keine Migration, keine Schemaversion. Neue Prüffälle: Power-Block zeigt weder «je Satz» noch «0 Sätze»; alte Plandatei mit maxRepsPerSet bleibt eine Regel-Einheit. trainingPlan.spec prüft limit0. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Schützt mehr: die viel zu weite Obergrenze entfällt, keine neue Menge wird empfohlen. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: c, gleiche Umsetzung. Offen war der %1RM-Bereich: er bleibt als Verweis, weil sonst aus gleichem Grund auch max_strength_80 und vo2_4x4 fallen müssten. Die Gesamtmenge wird nicht ergänzt.

### 8. Schwerpunkt: Einheiten pro Woche ohne Quelle

`src/domain/emphasis.ts`, Zeile 44 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `sessionsPerWeek: [2, 3],`
- **Änderung:** 1) sessionsPerWeek aus Interface (Zeile 28) und allen sechs Achsen löschen. 2) minSessions/maxSessions in InsightsPanel.tsx:173–174 und ReportScreen.tsx:566–567 löschen. 3) emphasis.volume durch den sichtbaren Text ersetzen. 4) emphasis.disclaimer: «Performance-Empfehlung, keine medizinische oder trainingsplanerische Beratung. Benannt sind nur die Qualitäten der Achse, kein Umfang, keine Übungen, Sätze oder Wiederholungen.» 5) emphasis.confidence.high/medium/low: «Achse mindestens dreimal gemessen» / «Achse zweimal gemessen» / «Achse höchstens einmal gemessen». 6) Dateikommentar: Zeilen 14–15 (Fenster, in dem sich eine Veränderung einstellen kann) und 18–19 (Umfang als Bandbreite) streichen. weeksToRetest bleibt.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Wiederholungsmessung nach {{minWeeks}}–{{maxWeeks}} Wochen.
- **Begründung:** Ein Trainingsumfang ohne Quelle verletzt harte Regel 11 und steht hier sogar ohne Vorschauschalter. «Gut belegt» meint nur die Zahl der Messungen (insights.ts, evidenceFrom), klingt aber wie ein Beleg für die Empfehlung. Das Zeitfenster ist nur ein Terminvorschlag zum Nachmessen.
- **Weitere Stellen:** src/domain/emphasis.ts:14; src/domain/emphasis.ts:18; src/domain/emphasis.ts:28; src/domain/emphasis.ts:49; src/domain/emphasis.ts:54; src/domain/emphasis.ts:59; src/domain/emphasis.ts:64; src/domain/emphasis.ts:69; src/features/analysis/InsightsPanel.tsx:172; src/features/analysis/InsightsPanel.tsx:187; src/features/report/ReportScreen.tsx:565; src/features/report/ReportScreen.tsx:580; tests/flags-emphasis.spec.ts:194; tests/flags-emphasis.spec.ts:209; tests/flags-emphasis.spec.ts:219
- **Textschlüssel:** emphasis.volume; emphasis.disclaimer; emphasis.confidence.high; emphasis.confidence.medium; emphasis.confidence.low
- **Folgen:** flags-emphasis.spec.ts: Zeilen 194, 195 und 209 streichen, Schlüsselliste Zeile 219 anpassen, Kommentar und Titel der beiden Fälle anpassen. Keine gespeicherten Daten, keine Schemaversion. (profile.sessionsPerWeek ist etwas anderes und bleibt.) Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Gleich: eine unbelegte Umfangsempfehlung entfällt, keine Schutzregel betroffen. Fachprüfung nötig für die Zeitfenster.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: c. Bei den Messbasis-Texten Lesung B gewählt (nennt die Tatsache statt eines Urteils), an die Schwellen im Code angepasst.

### 18. Planvorlagen: Blocklängen und Einstiegswochen

`src/data/planTemplates.ts`, Zeile 52 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `weeks: 2,`
- **Änderung:** Werte behalten. 1) tpl.structureNote durch den sichtbaren Text ersetzen: der heutige Satz «Zahlen stehen nur dort, wo eine Regel des Registers sie nennt» stimmt nicht, denn Wochen und Häufigkeit offener Einheiten (perWeek) stehen auch ohne Regel da. 2) An die drei *_return.sum anhängen: «Nach Verletzung oder Krankheit vorher ärztlich abklären.» 3) hybrid_return.sum: «und Kampfrunden» streichen, die Vorlage enthält keine (Zeile 72). 4) Kommentar über taper setzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Blocklänge, Einstiegswochen und Häufigkeit offener Einheiten. Die Dosis legst du oder dein Trainer fest.
- **Kommentar im Code:** // Blocklängen (Taper 2, Rückkehr 4, sonst 6 bis 8 Wochen), Einstiegswochen und perWeek offener Plätze: Festlegungen von KYDON ohne Studienbeleg.
- **Begründung:** Blockende und spätere Einstiegswochen begrenzen und verzögern Belastung; offene Plätze nennen keine Intensität und keinen Umfang. Darum als Bremse zulässig, aber nicht als Wirkung ausgegeben. Die Kennzeichnung «Fachlich noch nicht geprüft» ist auf Karte und Detailseite wirklich zu sehen.
- **Weitere Stellen:** src/data/planTemplates.ts:66; src/data/planTemplates.ts:69; src/data/planTemplates.ts:70; src/data/planTemplates.ts:71; src/data/planTemplates.ts:72; src/data/planTemplates.ts:81; src/data/planTemplates.ts:106; src/features/plan/PlanTemplatesScreen.tsx:80; src/features/plan/PlanTemplatesScreen.tsx:125; src/features/plan/PlanTemplatesScreen.tsx:133; docs/training-engine.md:216
- **Textschlüssel:** tpl.structureNote; tpl.t.grappling_return.sum; tpl.t.striking_return.sum; tpl.t.hybrid_return.sum
- **Folgen:** planTemplates.spec bleibt. Keine Daten, keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Schützt mehr: Hinweis zur Abklärung vor der Rückkehr. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Beide Lesungen: b. Ort: tpl.structureNote (B), da schon auf der Detailseite; A wollte tpl.note verdoppeln. Abklärungssatz aus B übernommen. Neu: zwei falsche Aussagen in den Texten berichtigt.

### 37. 4×4-Intervalle: Häufigkeit, Dauer, Trainingsalter

`src/data/trainingRules.ts`, Zeile 57 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `frequencyPerWeek: [1, 3],`
- **Änderung:** Werte behalten, nicht auf die Häufigkeit der Studie anheben. 1) Vierten Eintrag in limitations und Schlüssel plan.rules.vo2_4x4.limit3 mit dem sichtbaren Text ergänzen. 2) Kommentar an den drei Feldern setzen. 3) Regelversion bleibt 1.0.0, weil sich keine Dosis ändert.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: nur eine Einheit je Woche und erst ab einem Jahr Training. Die Evidenzangabe gilt für das Programm der Studie, nicht für diese geringere Häufigkeit.
- **Kommentar im Code:** // Untergrenzen (1 je Woche, 6 Wochen) und 1 Trainingsjahr: Festlegungen von KYDON, nicht aus helgerud_2007. Geplant wird nur die untere Häufigkeit; blockDurationWeeks wird nicht ausgewertet.
- **Begründung:** Die Regel hat Quelle, Evidenzangabe und Prüfstatus (Regel 11). Ohne Quelle sind nur die Untergrenzen und das Trainingsalter, und beide bremsen: geplant wird eine statt mehrerer Einheiten, ohne Angabe zum Trainingsalter gar keine. Die Stufe «hoch» daneben darf aber nicht für die geringere Häufigkeit gelten.
- **Weitere Stellen:** src/data/trainingRules.ts:53; src/data/trainingRules.ts:62; src/domain/trainingPlan.ts:187; src/domain/planFit.ts:104; src/domain/trainingRules.ts:38; src/features/plan/PlanPreviewScreen.tsx:147; src/features/plan/SessionWhy.tsx:53
- **Textschlüssel:** plan.rules.vo2_4x4.limit3 (neu)
- **Folgen:** trainingPlan.spec.ts:136 verlangt limit3 in den Sprachdateien. sessionWhy.spec erwartet Version 1.0.0 und bleibt. Keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Gleich, Zahlen unverändert. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b, Werte behalten. Text neu: A nannte die Obergrenze, die nie geplant wird; B sagte «die Wirkung kann geringer sein», was ohne Beleg ist.

### 63. Wochenbudget für harte Einheiten

`src/domain/trainingPlan.ts`, Zeile 28 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const HIGH_INTENSITY_BUDGET = 3`
- **Änderung:** Werte behalten (3 / 1 / 6 / 2, Nachbartag-Sperre). 1) plan.budget: «KYDON-Regel, nicht wissenschaftlich geprüft: höchstens {{max}} harte Einheiten je Woche. Geplant sind {{used}}, harte Runden zählen mit.» 2) why.day durch den sichtbaren Text ersetzen. 3) Verweis «Concurrent-Training-Literatur» in trainingPlan.ts:23 und docs/training-engine.md:80 streichen und durch «Festlegung von KYDON» ersetzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: höchstens eine Einheit je Tag, kein hoher Reiz neben harten Runden, höchstens drei hohe Reize je Woche. Nennt die Regel keine Häufigkeit, plant KYDON eine Einheit je Woche.
- **Kommentar im Code:** // Budget 3, Frequenz 1, 6 Wochen, ab 2 Messungen, Nachbartag-Sperre: Festlegungen von KYDON ohne Studienbeleg.
- **Begründung:** Budget, Nachbartag-Sperre und Mindestzahl an Messungen bremsen nur. Häufigkeit 1 und Blocklänge 6 sind Vorgaben ohne Quelle: 1 ist die kleinste planbare Zahl und wird neu offen genannt. Der Literaturverweis nennt keine Quelle und muss weg.
- **Weitere Stellen:** src/domain/trainingPlan.ts:23; src/domain/trainingPlan.ts:29; src/domain/trainingPlan.ts:30; src/domain/trainingPlan.ts:112; src/domain/trainingPlan.ts:140; src/domain/trainingPlan.ts:187; src/domain/trainingPlan.ts:192; src/domain/planFit.ts:104; src/domain/planFit.ts:111; src/domain/planFit.ts:117; src/features/plan/PlanPreviewScreen.tsx:107; src/features/plan/SessionWhy.tsx:64; docs/training-engine.md:80
- **Textschlüssel:** plan.budget; why.day
- **Folgen:** Kein Prüffall hängt am alten Wortlaut (gesucht). Keine Daten, keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Gleich, Grenzen unverändert. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b. Texte nach B (Kennzeichnung am Anfang), ergänzt um die Häufigkeit 1, die keine Bremse, sondern eine Vorgabe ist.

### 78. 2-für-2-Regel: Hinweis auf mehr Last

`src/data/progressionRules.ts`, Zeile 40 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `repsOverTarget: 2,`
- **Änderung:** Zurückgenommen wird die Aufforderung, nicht die Regel; Werte 2 und 2 und Vorschauschalter bleiben. 1) setlog.progression.title: «Vorschau · ungeprüft: 2-für-2-Regel erfüllt» statt «Zeit für mehr Last?». 2) setlog.progression.why, letzter Satz: «Das ist keine Empfehlung: Ob und um wie viel du steigerst, entscheidest du, und nur bei sauberer Technik.» 3) setlog.progression.source: siehe sichtbarer_text. 4) limitations ergänzen: «Zwei freie Studien (10.1371/journal.pone.0354725, 10.7717/peerj.21376) haben die Regel bei krafterfahrenen jungen Erwachsenen angewandt; geprüft haben sie ihre Wirkung nicht.» Beide nicht als Wirkungsbeleg in sourceIds führen, evidence LOW/expert und unreviewed bleiben. Version 1.0.1. 5) Nebenfund, eigener kleiner Schritt: recentLastSets (progression.ts:28) schliesst nur Aufwärmsätze aus; ein Drop-Satz mit weniger Last kann als letzter Satz zählen und den Hinweis falsch auslösen. Auch kind «drop» ausschliessen, mit Prüffall.
- **Sichtbarer Text:** 2-für-2-Regel, NSCA (Haff & Triplett 2016). In Studien angewandt, ihre Wirkung ist nicht geprüft. Fachlich noch nicht geprüft.
- **Begründung:** Beide Belege selbst im Volltext nachgelesen (Methodenteil). PLOS One: 30 Sportstudierende mit mindestens zwei Jahren Krafttraining, nur Kniebeuge; alle Gruppen nutzten die Regel, und die Sätze gingen bis zum Abbruch ohne genanntes Wiederholungsziel. PeerJ: 12 Küstenruderer ohne Kontrollgruppe, Regel nur für einen Teil der Übungen und nur bei sauberer Technik. Beide beschreiben die Bedingung wie der Code, keine vergleicht sie mit einer anderen: Beschreibung, keine Wirkung. Die App zeigt sie allen, auch Einsteigern, bei allen Lastübungen. Gruppe und Verwendung passen also nicht, darum nicht a.
- **Weitere Stellen:** src/data/progressionRules.ts:41; src/data/progressionRules.ts:46; src/domain/progression.ts:28; src/domain/progression.ts:43; src/features/plan/SetLogger.tsx:486; src/features/plan/SetLogger.tsx:594; src/features/plan/startFlow.ts:78; src/features/workout/StartSheet.tsx:137; docs/training-engine.md:235
- **Textschlüssel:** setlog.progression.title; setlog.progression.why; setlog.progression.source
- **Folgen:** playerTools.spec.ts:173–175 verlangt «ungeprüft», das Ziel in Klammern und «NSCA»: bleibt erfüllt. docs/training-engine.md:235 ergänzen. Keine Daten, keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Schützt mehr: keine Aufforderung zur Steigerung, Technikbedingung sichtbar; Sperren bei Schmerz, Pause und Entlastung bleiben. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: a, aber mit verschiedenen Quellen. Entschieden c: beide Quellen tragen nur den Wortlaut der Bedingung, nicht die Verwendung für alle. Technik-Satz aus B übernommen.

### 115. Training anpassen: Stufen und Vorschläge

`src/domain/adaptation.ts`, Zeile 48 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `if (mean <= 2) return { ...base, eligible: true, reason: 'too_easy', suggestedPct: 10 }`
- **Änderung:** Zwei Aussagen entfallen, alle Bremsen bleiben. 1) Nebenfund adapt.manualNote: «kein Multiplikator» ist falsch. Bei Ausdauerteilen rechnet adaptation.ts:109 Dauer mal (1 + Prozent/100); bei eigenen Dauereinheiten ebenso (ownAdaptation.ts:202). adapt.manualNote durch den sichtbaren Text ersetzen. ownAdapt.manualNote: «KYDON-Regel, nicht wissenschaftlich geprüft: ±10 ändert Wiederholungen um eins, ±20 einen Satz, ±30 zwei Sätze; Intervalle ändern die Wiederholungen, reine Dauer-Einheiten die Minuten um diese Prozentzahl. Nur für kommende Termine.» Kommentare in adaptation.ts:11 und ownAdaptation.ts:17 sowie docs/trainingsbibliothek.md:58 anpassen. 2) Vorschlag zur Steigerung: in Zeile 48 suggestedPct auf null; adapt.review.too_easy: «Deine Rückmeldungen ({{n}}) sagen: eher leicht. Ob du etwas änderst, entscheidest du oder dein Trainer.» Der eigene Wunsch +10/+20/+30 bleibt möglich, in den Regelgrenzen und bei Schmerz gesperrt. Rücknahmevorschläge (-10) bleiben. Teil 1 ist sofort umsetzbar, Teil 2 erst nach Antwort auf die Betreiberfrage.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: ±10 ändert die Anstrengung (RPE ±1), ±20 einen Satz, ±30 zwei Sätze; bei Ausdauerteilen ändert sich die Dauer um diese Prozentzahl. Immer nur innerhalb der Regelgrenzen und nur für kommende Einheiten.
- **Kommentar im Code:** // Stufen, 3 Tage, 2 Rückmeldungen, 14 Tage, Mittel 2 und 4: Festlegungen von KYDON ohne Studienbeleg.
- **Begründung:** Schmerzsperre, Wartezeit und Rücknahme bremsen und sind als eigene Regel zulässig. «Vorschlag: etwas schwerer» ist dagegen eine Empfehlung zu mehr Belastung ohne Quelle; nach harter Regel 11 ist das c. Ein Hinweistext, der die Rechnung falsch beschreibt, muss unabhängig davon berichtigt werden.
- **Weitere Stellen:** src/domain/adaptation.ts:11; src/domain/adaptation.ts:25; src/domain/adaptation.ts:41; src/domain/adaptation.ts:45; src/domain/adaptation.ts:46; src/domain/adaptation.ts:47; src/domain/adaptation.ts:49; src/domain/adaptation.ts:86; src/domain/adaptation.ts:109; src/domain/ownAdaptation.ts:17; src/domain/ownAdaptation.ts:202; src/features/library/AdjustPanel.tsx:50; src/features/library/AdjustPanel.tsx:64; src/features/plan/OwnAdjustPanel.tsx:61; tests/library.spec.ts:359; tests/r11-langzeit.spec.ts:860; docs/trainingsbibliothek.md:58
- **Textschlüssel:** adapt.manualNote; ownAdapt.manualNote; adapt.review.too_easy
- **Folgen:** Teil 2: library.spec.ts:359 auf null ändern; r11-langzeit.spec.ts:860 verlangt mehr als 10 Anpassungen, danach neu laufen lassen und die Mindestzahl prüfen. Progressionssperre nutzt nur negative Werte, unverändert. Gespeicherte Anpassungen bleiben. Keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Schützt mehr: KYDON schlägt von selbst keine Steigerung mehr vor, Schmerzsperre unverändert. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Beide Lesungen: b, alles behalten und Text berichtigen. Textberichtigung übernommen und auf ownAdapt.manualNote erweitert (dort fehlte bei A die Stelle). Abweichend entschieden: der automatische Steigerungsvorschlag ist keine Bremse und fällt unter Regel 11.

### 136. KYDON-Coach: Auswahl des Plans

`src/domain/coachRecommend.ts`, Zeile 56 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const EVENT_PHASE_WEEKS = 12`
- **Änderung:** Werte behalten. Neuen Schlüssel coachRec.ruleNote mit dem sichtbaren Text unter coachRec.noAuto zeigen (CoachRecommendation.tsx:113). Kommentar an Zeile 56.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Auswahl folgt eigenen Festlegungen, zum Beispiel Wettkampfphase ab 12 Wochen vor dem Termin. Unter einem Jahr Trainingsalter warnt KYDON vor Plänen für Fortgeschrittene.
- **Kommentar im Code:** // 12 Wochen, Einsteiger unter 1 Jahr, Phasenstrafe 2, 2 Alternativen: Festlegungen von KYDON. Reine Rangfolge, keine Dosis.
- **Begründung:** Die Werte ordnen vorhandene Pläne und dosieren nichts; die Einsteigergrenze warnt nur. Keine Quelle, keine Wirkungsaussage. Regel 11 ist eingehalten: ungeprüfte Pläne erscheinen nur in der Vorschau (Zeile 227), und «Fachlich ungeprüft» steht auf jeder Plankarte.
- **Weitere Stellen:** src/domain/coachRecommend.ts:192; src/domain/coachRecommend.ts:218; src/domain/coachRecommend.ts:223; src/domain/coachRecommend.ts:229; src/domain/coachRecommend.ts:231; src/features/plan/CoachRecommendation.tsx:81; src/features/plan/CoachRecommendation.tsx:113
- **Textschlüssel:** coachRec.ruleNote (neu); coachRec.reason.phase_base; coachRec.reason.level_beginner; coachRec.reason.level_high
- **Folgen:** Ein neuer Schlüssel. coachRecommend.spec bleibt. Keine Daten, keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Gleich. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b. Berichtigt: B nahm an, die Grenze führe Einsteiger zum leichteren Plan. Das stimmt nicht sicher, denn Sportart und Lücke zählen vor den Warnungen (Zeile 229).

### 207. Keine Steigerung nach Pause oder Schmerz

`src/domain/progression.ts`, Zeile 66 · **schon erledigt** · Risikogruppe

- **Heute im Code:** `export const PROGRESSION_MAX_GAP_DAYS = 14`
- **Änderung:** Nichts ändern. Der Kommentar über ProgressionBlocker nennt die 14 Tage schon «eine Produktfestlegung, keine Trainingsregel».
- **Begründung:** Die Sperre unterdrückt nur den Steigerungshinweis nach Schmerz oder Pause. Sie gibt nichts frei, und niemand sieht eine Zahl.
- **Weitere Stellen:** src/domain/progression.ts:80; src/domain/progression.ts:82; src/features/plan/SetLogger.tsx:491; src/features/plan/startFlow.ts:86
- **Schutz:** Gleich, wirkt nur bremsend. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Keine Abweichung, selbst am Code bestätigt.

### 227. Reserve-Wiederholungen über 5

`src/domain/setLog.ts`, Zeile 103 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `rir: s.rir != null && s.rir <= 5 ? s.rir : null,`
- **Änderung:** Verhalten behalten, nur den Kommentar über Zeile 103 setzen. Nicht auf 5 kappen.
- **Kommentar im Code:** // Das Trainingslog kennt RIR nur 0–5 (schema.ts). Höhere Werte bleiben «nicht eingeschätzt» und werden nicht auf 5 gekappt; der e1RM rechnet dann mit 0 und fällt eher zu tief aus.
- **Begründung:** Reine Speichergrenze. Fehlt die Angabe, rechnet setEffort mit 0 Reserve (training.ts:50), das geschätzte Maximum fällt also eher zu tief aus.
- **Weitere Stellen:** src/domain/setLog.ts:37; src/lib/store/schema.ts:839; src/lib/store/schema.ts:982; src/domain/training.ts:50; src/domain/workoutImport.ts:302; src/features/training/WorkoutEditor.tsx:218
- **Folgen:** Keine. Ein Angleichen auf 0–10 bräuchte Migration und Schemaversion +1.
- **Schutz:** Gleich.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Keine Abweichung, beide b mit gleichem Kommentar.

### 240. Hinweise beim Verschieben im Kalender

`src/domain/trainingBlock.ts`, Zeile 274 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const MOVE_GRACE_DAYS = 14`
- **Änderung:** Werte behalten. 1) cal.warn.event_close: «Nah am Wettkampf: Diese Einheit bewusst planen.» Die Wirkungsaussage «kosten Frische» entfällt; der Text passt so auch für leichte Einheiten am Wettkampftag. 2) Unter der Warnliste (nach PlanCalendarScreen.tsx:396, nur wenn Warnungen da sind) cal.warnNote mit dem sichtbaren Text zeigen. 3) Kommentar an Zeile 265, kurzer Verweis darauf an 245, 283 und 449.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Diese Hinweise sollen dich aufmerksam machen. Sie sperren nichts und geben nichts frei.
- **Kommentar im Code:** // Tagesfenster (Nachholen 14, Vorschau 14, Nachbartag 1, Wettkampf 2, voll ab 2, Bericht +14): Festlegungen von KYDON ohne Studienbeleg.
- **Begründung:** Die Hinweise mahnen nur zu weniger Häufung, das ist eine Bremse. Nachholfrist, Vorschau und Berichtsfenster sind Bedienfestlegungen ohne Dosis; «besser/schlechter» bleibt im Bericht am Messfehler (changeReport).
- **Weitere Stellen:** src/domain/trainingBlock.ts:254; src/domain/trainingBlock.ts:291; src/domain/trainingBlock.ts:292; src/domain/trainingBlock.ts:293; src/domain/trainingBlock.ts:320; src/domain/trainingBlock.ts:458; src/features/plan/PlanCalendarScreen.tsx:250; src/features/plan/PlanCalendarScreen.tsx:393
- **Textschlüssel:** cal.warn.event_close; cal.warnNote (neu)
- **Folgen:** calendarSetlog.spec prüft nur die Warnschlüssel und bleibt. Keine Daten, keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Gleich, alle Warnungen lösen unverändert aus. Bleibt hinter Vorschauschalter (bei ungeprüften Plänen steht das Kennzeichen oben im Kalender). Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b. Ein gemeinsamer Hinweis (A) statt Kennzeichnung in jeder Warnung (B), das bleibt lesbar. Wirkungsaussage gestrichen wie bei beiden.

## 2. Risikogruppe: Belastung und Laufen

### 11. Harte Läufe: Aussage über Erholung und Rangfolge der Befunde

`src/domain/runFinding.ts`, Zeile 48 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `if (i.hardSessions12w >= 3 && i.hardAtOrAboveThreshold / i.hardSessions12w >= 0.5) { / if (m.form && m.form.value < -25) {`
- **Änderung:** 1) runs.finding.hard_too_hard.text: den Halbsatz «— viel Reiz bei wenig Erholung dazwischen» streichen und durch den sichtbaren Text ersetzen. 3 und 50 % bleiben, basis bleibt hint. 2) In findFinding die Reihenfolge der bestehenden Blöcke ändern, ohne neue Zahl: zuerst overload (heute Zeilen 60-71), dann volume_jump (36-47), dann easy_too_hard (24-35), dann hard_too_hard (48-59), danach progress und steady wie heute. 3) docs/laeufe.md Zeile 88 auf diese Reihenfolge nachführen. 4) Neuer Prüffall in tests/runsDashboard.spec.ts: 5 harte Läufe über der Schwelle in der letzten Woche mit Form unter −25 ergeben overload, nicht hard_too_hard; ebenso overload vor easy_too_hard.
- **Sichtbarer Text:** {{above}} von {{total}} harten Einheiten erreichten im Schnitt den Schwellenpuls von {{thr}} Schlägen. KYDON-Regel, nicht wissenschaftlich geprüft: Hinweis ab 3 harten Einheiten in 12 Wochen, wenn mindestens die Hälfte so hoch lag.
- **Kommentar im Code:** // Reihenfolge: Schutzhinweise zuerst (overload, volume_jump), damit kein anderer Befund sie verdeckt. / // KYDON-Regel: ab 3 harten Einheiten in 84 Tagen, mindestens die Hälfte mit Ø-Puls ab Schwelle. Abstände zwischen den Einheiten gehen nicht ein.
- **Begründung:** Der Code nutzt nur Anzahl und Durchschnittspuls, keine Abstände. Die Aussage über wenig Erholung ist also nicht gerechnet. Nachgerechnet mit erfundenen Läufen: 5 harte Läufe in einer Woche, Form −43, angezeigt wird «Harte Einheiten liegen an der Schwelle» statt «stark belastet». Auch easy_too_hard verdeckt overload (Form −51) und einen Umfangssprung von +200 %.
- **Weitere Stellen:** src/domain/runFinding.ts:24; src/domain/runFinding.ts:36; src/domain/runFinding.ts:60; src/domain/runMetrics.ts:504 (harte Läufe nach Namen); src/domain/runMetrics.ts:515-517; src/features/runs/RunsDashboard.tsx:604-610; src/i18n/de.extra.json:2884; docs/laeufe.md:88
- **Textschlüssel:** runs.finding.hard_too_hard.text
- **Folgen:** Alle 8 Sprachen (src/i18n/<lang>.extra.json), danach node scripts/checkLocale.mjs je Sprache. Der bestehende Prüffall zum Umfangssprung bleibt gültig (nachgerechnet: dort heute schon overload, Form −30, kein Sprung). Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (die Schutzhinweise stehen neu zuoberst; das Wort «Stark belastet» bleibt zusätzlich in der Formkurve, der Sprung zusätzlich im Wochenbild). Fachprüfung nötig. Liegt nicht hinter dem Vorschauschalter (Auswertung vorhandener Läufe, keine Planregel).
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: Halbsatz streichen. Lesung b meldete die Verdeckung nur als Hinweis; am Code und durch Rechnung bestätigt und als Änderung aufgenommen. Der Zusatz von Lesung a zur Erholung entfällt (Kürze; die Zahl harter Tage hintereinander steht schon im Feld Intensität). Hinweis: «hart» wird nur am Namen der Einheit erkannt.

### 12. Umfangssprung und «stark belastet»: Einstufung und Folgesatz

`src/domain/runFinding.ts`, Zeile 45 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `basis: 'evidenced', / basis: 'evidenced', / if (m.form && m.form.value < -25) { / basis: 'evidenced', / return last.km >= 30 && avg > 0 && last.km > avg * 1.3 ? { start: last.start, km: last.km, pct: Math.round((last.km / avg - 1) * 100) } : null`
- **Änderung:** 1) runFinding.ts Zeilen 33, 45, 69: basis 'hint' statt 'evidenced'. 2) volume_jump.text: den Satz «Größere Sprünge fallen vielen Läufern auf, bevor der Körper nachkommt.» streichen und «KYDON-Regel, nicht wissenschaftlich geprüft: Achte nach so einem Sprung genauer auf Beschwerden.» anfügen. 3) overload.text: «KYDON-Regel, nicht wissenschaftlich geprüft: Hinweis bei einer Form unter −25.» anfügen. 4) easy_too_hard.text: den Satz «Wer locker meint, läuft hier oft schon im mittleren Bereich.» ersetzen durch «KYDON-Regel, nicht wissenschaftlich geprüft: Was locker ist, schätzt KYDON aus Tempo, Länge und Namen.» 5) runs.dash.findingNote (steht unter jedem Befund): «KYDON-Regel, nicht wissenschaftlich geprüft: Einen Umfangssprung meldet KYDON erst ab 30 Wochenkilometern und mehr als 30 % Zuwachs. Darunter gibt es keine Warnung.» anfügen. 6) formulaRegistry run_volume_jump: source 'provisional', reference null (Prüffall verlangt das bei provisional), Nielsen et al. (2014) mit Fundstelle in note nennen; Rest der note bleibt. Keine Zahl ändern.
- **Sichtbarer Text:** Die letzte Woche war {{pct}} Prozent über dem Schnitt davor: {{km}} km. KYDON-Regel, nicht wissenschaftlich geprüft: Achte nach so einem Sprung genauer auf Beschwerden.
- **Kommentar im Code:** // basis 'hint': Die Zahlen stammen aus den Daten, die Grenzen (30 %, 30 km, −25) und die Deutung sind KYDON-Regeln.
- **Begründung:** Die Marke «Belegt durch deine Daten» deckt auch selbst gewählte Grenzen und Deutungen. Der Folgesatz ist nicht belegt; die im Code genannte Studie ist dort selbst als explorativ und nicht signifikant beschrieben. Am Code geprüft: volumeJump verlangt 30 km in der letzten Woche. Von 5 auf 29 km (+480 %) kommt keine Warnung, von 10 auf 31 km schon. Wer weniger läuft, etwa viele Anfänger, sieht diese Warnung nie; auch die Form blieb in den Beispielen weit über −25. Das muss dort stehen, wo es jeder sieht, nicht nur im ausgelösten Befund.
- **Weitere Stellen:** src/domain/runMetrics.ts:353-359; src/domain/runMetrics.ts:263; src/features/runs/RunsDashboard.tsx:78; src/features/runs/RunsDashboard.tsx:96; src/i18n/de.extra.json:2739; src/i18n/de.extra.json:2874; src/i18n/de.extra.json:2879; src/i18n/de.extra.json:2889; src/domain/formulaRegistry.ts:252-257; docs/laeufe.md:88
- **Textschlüssel:** runs.finding.volume_jump.text; runs.finding.overload.text; runs.finding.easy_too_hard.text; runs.dash.findingNote; runs.dash.basis.hint
- **Folgen:** Alle 8 Sprachen (src/i18n/<lang>.extra.json), danach node scripts/checkLocale.mjs je Sprache. tests/runsDashboard.spec.ts lässt beide basis-Werte zu. Registerwechsel: Name metrics.run_volume_jump besteht in allen Sprachen, erscheint neu in der Profilliste der vorläufigen Formeln; tests/disciplines.spec.ts laufen lassen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (gleiche Warnungen, die Lücke unter 30 km ist neu offen genannt). Fachprüfung nötig. Liegt nicht hinter dem Vorschauschalter (Auswertung vorhandener Läufe, keine Planregel).
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: basis hint, Folgesatz streichen. Register: Lesung a (umstellen) gegen b (lassen); umgestellt, weil Vergleichsbasis und 30 km eigene Festlegungen sind, gleich wie beim Eintrag load_spike. Dabei muss reference null werden, das fehlte bei a. Den Satz zu Beschwerden von b übernommen, weil er schützt. Neue Funde: Bei einem Import von nur 3 gleichen Wochen zählen Wochen davor als 0 km und lösen fälschlich «+100 %» aus (eher zu viel Warnung, eigener Auftrag). «Letzte Woche» rechnet ab der jüngsten Einheit, nicht ab heute.

### 13. Wochenziel «erreicht», obwohl nur Läufe gezählt werden

`src/domain/runMetrics.ts`, Zeile 378 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `const hit = weeks.map((w) => w.runs >= 3) / "text": "In {{hits}} der letzten 6 Wochen hast du dein Wochenziel erreicht. Nichts sticht heraus — das ist hier ein gutes Zeichen."`
- **Änderung:** Nur Texte, keine Rechnung, keine neuen Schlüssel, keine neue Befundart. steady.lead = «Gerade», steady.accent = «kein Hinweis», steady.text = sichtbarer Text. num.weeksHit = «Wochen mit 3+ Läufen». week.sub = «Kilometer je Woche und Wochen mit mindestens drei Läufen». week.ringsAlt = «Diese Woche {{week}} Prozent des Kilometerziels, {{hits}} von 6 Wochen mit mindestens drei Läufen». week.ringConsistency = «Letzte 6 Wochen mit 3+ Läufen». insight.consistency.text = «{{hits}} von 6 Wochen mit mindestens drei Läufen.» Es entfallen: «Wochenziel erreicht», «Du bleibst dran», «Nichts sticht heraus — das ist hier ein gutes Zeichen».
- **Sichtbarer Text:** In {{hits}} der letzten 6 abgeschlossenen Wochen bist du mindestens dreimal gelaufen. Kein Hinweis ist keine Entwarnung.
- **Kommentar im Code:** // Zählt Wochen mit mindestens drei Läufen. Das ist NICHT das Wochenziel (Kilometer, derivedWeeklyGoal) und keine Trainingsempfehlung.
- **Begründung:** Gezählt werden Läufe, das Wochenziel ist eine Kilometerzahl. Der Befund ist der Auffangfall: Nachgerechnet erscheint er mit «gutes Zeichen» auch bei 0 von 6 Wochen und sogar nach einem Sprung von 5 auf 29 km. Ein Lob ist damit bei verfehltem Ziel und bei übersehener Belastung möglich. Ein neutraler Text stimmt für jede Zahl von 0 bis 6, darum braucht es keinen Sonderfall.
- **Weitere Stellen:** src/domain/runMetrics.ts:362-364 (Wochenziel = Kilometerschnitt); src/domain/runFinding.ts:85-94; src/domain/runFinding.ts:125; src/features/runs/RunsDashboard.tsx:279-312; src/i18n/de.extra.json:2772; src/i18n/de.extra.json:2774; src/i18n/de.extra.json:2776; src/i18n/de.extra.json:2897-2899; src/i18n/de.extra.json:2917; src/i18n/de.extra.json:2937
- **Textschlüssel:** runs.finding.steady.lead; runs.finding.steady.accent; runs.finding.steady.text; runs.finding.num.weeksHit; runs.dash.week.sub; runs.dash.week.ringsAlt; runs.dash.week.ringConsistency; runs.insight.consistency.text
- **Folgen:** Alle 8 Sprachen (src/i18n/<lang>.extra.json), danach node scripts/checkLocale.mjs je Sprache. tests/runMetrics.spec.ts zur Zählung bleibt gültig. Kein Prüffall auf den Wortlaut gefunden. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (eine falsche Entwarnung fällt weg). Fachprüfung nötig nur, falls die Zahl 3 je als Empfehlung gelten soll.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: Aussage zurücknehmen, Zahl behalten. Sie wollten für 0 Wochen neue Schlüssel oder eine neue Befundart; ein einziger neutraler Text löst es kleiner. Kein KYDON-Zusatz, weil nur gezählt und nichts beurteilt wird.

### 113. Vergessenes Training: Frist von 3 Stunden

`src/domain/activeWorkout.ts`, Zeile 69 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const FORGOTTEN_HOURS = 3 / export const LONG_SESSION_BUFFER_MIN = 60 / const MAX_PLANNED_MIN = 24 * 60`
- **Änderung:** Werte und sichtbare Texte behalten. Im Kommentar activeWorkout.ts Zeilen 70-78 die Behauptung zum üblichen Überziehen («üblicherweise …», «bis etwa einer halben Stunde», «eher vergessen als trainiert») durch den Kommentar ersetzen. In docs/training-starten.md Zeilen 177-179 denselben Satz auf «eigene Festlegung, keine Studie» kürzen.
- **Kommentar im Code:** WARUM 60 MINUTEN: eigene Festlegung der Bedienung, keine Trainingsregel, keine Studie. Der Puffer bleibt unter der 3-h-Grundregel, damit eine vergessene lange Einheit nicht länger nachläuft als eine kurze.
- **Begründung:** Reine App-Mechanik: Die Einheit wird gesichert, nichts wird verworfen. Die Texte nennen die Frist und bitten bei angenommener Zeit schon um Prüfung.
- **Weitere Stellen:** src/domain/activeWorkout.ts:76-84 (Kommentar); src/domain/activeWorkout.ts:153-176; docs/training-starten.md:177-179; src/i18n/de.extra.json:5283-5288
- **Folgen:** Keine Prüffälle, keine Sprachen betroffen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: Werte behalten, Behauptung im Kommentar streichen. Beide wollten einen sichtbaren KYDON-Zusatz; verworfen, weil es keine fachliche Aussage ist.

### 178. Hinweise: ab wie vielen Werten und Tagen

`src/domain/insightEngine.ts`, Zeile 224 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `const since = shift(ctx.today, -60) / const since = shift(ctx.today, -14) / if (!test || series.length < 6) continue / const recent = series.slice(-2) / if (context.markers < 2) return [] / if (d.withValue < 3 || d.outside < 3) return []`
- **Änderung:** Alle Werte behalten. An hints.noAdvice den sichtbaren Text anfügen (steht unten auf der Seite, auch wenn kein Hinweis offen ist). Kommentar über die Regelliste setzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wie vielen Werten und Tagen ein Hinweis kommt, hat KYDON selbst gewählt. Kein Hinweis ist keine Entwarnung.
- **Kommentar im Code:** // Zeitfenster und Mindestzahlen der Auslöser sind KYDON-Regeln, nicht aus der Literatur. Ein Rückgang zählt nur jenseits der Nachweisgrenze (change.ts).
- **Begründung:** Kein Einzelwert löst ein Urteil aus, und ein Rückgang wird gegen den Messfehler geprüft. Das vermeidet Fehlalarme, kann aber Warnungen verspäten. Darum der zweite Satz.
- **Weitere Stellen:** src/domain/insightEngine.ts:403; src/domain/insightEngine.ts:434-436; src/features/insights/InsightsScreen.tsx:73-76; src/i18n/de.extra.json:1711
- **Textschlüssel:** hints.noAdvice
- **Folgen:** Alle 8 Sprachen (src/i18n/<lang>.extra.json), danach node scripts/checkLocale.mjs je Sprache. Kein Prüffall auf den Wortlaut von noAdvice gefunden. Regelversionen bleiben, weil sich kein Auslöser ändert. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Auslöser unverändert). Fachprüfung nötig für die Hinweise zu Belastung und Erholung.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Gleicher Vorschlag, anderer Ort: Lesung a Einleitung, Lesung b Schlusszeile. Schlusszeile gewählt, weil dort schon steht, was ein Hinweis nicht ist. Den Satz zur Entwarnung von a übernommen.

### 187. Wochenlast: Mindestzahl an Einträgen

`src/domain/load.ts`, Zeile 90 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `const changeValue = prevWeek.load > 0 && prevWeek.daysWithEntry >= 3 ? ((thisWeek.load - prevWeek.load) / prevWeek.load) * 100 : null / const previousFour = weeks.slice(7, 11).filter((w) => w.daysWithEntry >= 3) / const typicalWeek = previousFour.length >= 2 ? previousFour.reduce((s, w) => s + w.load, 0) / previousFour.length : null / if (dayLoads.length >= 5) {`
- **Änderung:** Werte und Texte behalten. Nur den Kommentar vor Zeile 90 einfügen.
- **Kommentar im Code:** // KYDON-Festlegung, nicht aus Foster: Mindestzahl erfasster Tage (3 je Woche, 2 von 4 Vorwochen, 5 für die Monotonie). Darunter wird nichts gerechnet, damit Lücken nicht als Ruhe zählen.
- **Begründung:** Die Mindestzahlen halten Werte aus zu wenigen Einträgen zurück. Sie stehen schon sichtbar da: «mindestens zwei der vier Vorwochen mit je drei Einträgen» und «ab 5 erfassten Tagen». Die Hinweisschwelle von 30 % ist im selben Text als Festlegung von KYDON benannt.
- **Weitere Stellen:** src/domain/load.ts:118; src/domain/load.ts:155; src/features/load/LoadScreen.tsx; src/i18n/de.extra.json:1974; src/i18n/de.extra.json:1977; src/i18n/de.extra.json:1987
- **Folgen:** Keine Prüffälle, keine Sprachen betroffen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich. Fachprüfung nötig, falls die Mindestzahlen später geändert werden.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen wollten den Methodentext neu schreiben. Verworfen: Die Angaben stehen schon ehrlich da, es wäre nur anderer Wortlaut.

### 188. Lastsummen: ab wie vielen Tagen sie erscheinen

`src/domain/load.ts`, Zeile 135 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `{ key: 'load_${days}d', algorithm: LOAD_ALGORITHM, algorithmVersion: LOAD_VERSION, unit: 'AU', minSample: min, targetSample: Math.ceil(days * 0.8) }, / for (let i = 11; i >= 0; i--) { / load7: sum(7, 3), / load28: sum(28, 10), / load90: sum(90, 30),`
- **Änderung:** Werte behalten. Nur den Kommentar vor Zeile 135 einfügen.
- **Kommentar im Code:** // KYDON-Festlegung der Anzeige: Summen erst ab 3/10/30 erfassten Tagen (7/28/90 Tage), 80 % als Ziel für volle Belastbarkeit. Keine Literaturwerte.
- **Begründung:** Reine Summen mit Mindestfüllung, ohne Urteil. Anzahl der Werte und Lücken stehen schon bei jeder Zahl.
- **Weitere Stellen:** src/domain/load.ts:73-79
- **Folgen:** Keine. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a mit sichtbarem Text, Lesung b nur Kommentar. Nur Kommentar: Es ist Anzeigelogik, keine fachliche Aussage.

### 189. Hinweis auf hohe Belastungswoche ab 30 %

`src/domain/load.ts`, Zeile 151 · **schon erledigt** · Risikogruppe

- **Heute im Code:** `export const LOAD_SPIKE_PCT = 30 / return { spike: pct > LOAD_SPIKE_PCT, pct: Math.round(pct) }`
- **Änderung:** Nichts zu tun. 30 % behalten.
- **Begründung:** load.detail.method sagt schon: «Die Hinweisschwelle von 30 % ist eine Festlegung von KYDON, kein Grenzwert aus der Literatur.» load.detail.spike sagt: «keine Aussage über Risiko». Register und Kommentar nennen sie vorläufig.
- **Weitere Stellen:** src/domain/load.ts:146-150; src/domain/formulaRegistry.ts:112-117; src/domain/insightEngine.ts:343; src/i18n/de.extra.json:1985; src/i18n/de.extra.json:1987
- **Schutz:** gleich. Fachprüfung nötig, falls die Grenze später geändert wird.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: erledigt. Am Code und Text bestätigt.

### 223. Angenommener Ruhepuls 50 und das Wort «Frisch»

`src/domain/runMetrics.ts`, Zeile 669 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `const restHr = opts.restHr ?? 50 / const vals = acts.filter(isRunOrTrail).map((a) => a.maxHr).filter((v): v is number => v != null && v <= 215).sort((a, b) => b - a) / return form < -25 ? 'very_loaded' : form <= -10 ? 'building' : form <= 5 ? 'balanced' : form <= 15 ? 'fresh' : 'very_fresh'`
- **Änderung:** Werte behalten. 1) runs.dash.data.formula: sichtbaren Text anfügen. 2) runs.dash.form.note: «KYDON-Regel, nicht wissenschaftlich geprüft: Die Grenzen der Wörter hat KYDON selbst gewählt. «Frisch» heisst nur weniger Belastung als zuvor und ist keine Freigabe.» anfügen; in jeder Sprache das dort benutzte Wort für «Frisch» einsetzen. 3) Kommentare an Zeile 168 und 669. 215 nicht auf 230 anheben.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ohne eigenen Ruhepuls im Profil rechnet KYDON mit 50 Schlägen. Das verändert Belastung und Formkurve.
- **Kommentar im Code:** // Zeile 669: 50 = KYDON-Annahme ohne Profilwert, geht in Belastung, Form und den Befund overload ein. / // Zeile 168: 215 = eigener Messfehlerfilter nur für die Anzeige «Maximalpuls»; Import lässt bis 230 zu.
- **Begründung:** Die 50 steht schon als «angenommen» da, aber nicht, dass Belastung und Form daran hängen. Nachgerechnet verschiebt ein Ruhepuls von 40 bis 70 die Form in den Beispielen um höchstens etwa 4 Punkte; nur knapp an der Grenze −25 kippt der Befund. «Frisch» und «Sehr frisch» können als Freigabe gelesen werden: Nach 14 Tagen Pause zeigte die Rechnung «Sehr frisch», auch wenn die Pause von Krankheit oder Verletzung kam oder Einheiten fehlen. Auf Dänisch, Norwegisch und Schwedisch steht sogar «ausgeruht» (udhvilet, uthvilt, utvilad). Das wird nicht gemessen.
- **Weitere Stellen:** src/domain/runMetrics.ts:213-222; src/domain/runMetrics.ts:671; src/domain/runMetrics.ts:683; src/features/runs/RunsDashboard.tsx:119-141; src/features/runs/RunsDashboard.tsx:176; src/features/runs/RunsDashboard.tsx:713-714; src/i18n/de.extra.json:2745-2758; src/i18n/de.extra.json:2843-2845; docs/laeufe.md:79-80
- **Textschlüssel:** runs.dash.data.formula; runs.dash.form.note; runs.dash.form.words.fresh; runs.dash.form.words.very_fresh
- **Folgen:** Alle 8 Sprachen (src/i18n/<lang>.extra.json), danach node scripts/checkLocale.mjs je Sprache. tests/runMetrics.spec.ts:273-276 bleibt gültig. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (keine stille Freigabe durch «Frisch»). Fachprüfung nötig. Liegt nicht hinter dem Vorschauschalter (Auswertung vorhandener Läufe, keine Planregel).
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: Werte behalten, Annahme erklären; Lesung a stufte sie als unkritisch ein und nannte die Wirkung auf die Form nicht. Der Hinweis zu 215 entfällt im sichtbaren Text, weil es reine Technik ist. Neu: Satz zu «Frisch».

### 224. Lockeres Tempo aus dem stärksten Lauf

`src/domain/runMetrics.ts`, Zeile 695 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `easyPace: pred ? { fast: Math.round(paceAtVo2Fraction(pred.vdot.vdot, 0.7)), slow: Math.round(paceAtVo2Fraction(pred.vdot.vdot, 0.62)) } : null, / "easy": "Lockeres Tempo: {{fast}} bis {{slow}} pro km",`
- **Änderung:** Rechnung behalten. runs.dash.pred.easy durch den sichtbaren Text ersetzen: nur noch die Obergrenze {{fast}}, die langsamere Zahl {{slow}} entfällt in der Anzeige. RunsDashboard.tsx:348 darf slow weiter übergeben oder weglassen. Kommentar ergänzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Locker heisst hier nicht schneller als {{fast}} pro km. Fühlt es sich nicht locker an, lauf langsamer.
- **Kommentar im Code:** // KYDON-Regel: 70 % des VDOT nur als Obergrenze für lockere Läufe; angelehnt an Daniels, Lehrbuch nicht am Original geprüft. Der VDOT kann bis 150 Tage alt sein.
- **Begründung:** Eine Tempospanne ohne Quelle ist eine Empfehlung; das lässt harte Regel 11 nicht zu. Als Obergrenze bremst die Zahl nur. Der stärkste Lauf kann 150 Tage alt sein, nach einer Pause ist das Tempo also eher zu schnell. Darum der zweite Satz.
- **Weitere Stellen:** src/domain/runMetrics.ts:84-90; src/domain/runMetrics.ts:108 (currentVdot, bis 150 Tage alt); src/features/runs/RunsDashboard.tsx:348; docs/laeufe.md:80
- **Textschlüssel:** runs.dash.pred.easy
- **Folgen:** Alle 8 Sprachen (src/i18n/<lang>.extra.json), danach node scripts/checkLocale.mjs je Sprache. Der Platzhalter {{slow}} entfällt in allen Sprachen gleich. tests/runMetrics.spec.ts prüft nur die Rechnung. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (nur noch Bremse, keine Mindestgeschwindigkeit). Fachprüfung nötig. Liegt nicht hinter dem Vorschauschalter (Auswertung vorhandener Läufe, keine Planregel).
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Beide Lesungen wollten die Spanne als Schätzung stehen lassen. Enger entschieden: nur die bremsende Grenze bleibt.

### 242. Uhrvorlagen für Runden und Intervalle

`src/domain/workoutClock.ts`, Zeile 100 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `/** Gängige Formate als Startpunkt; jede Zahl bleibt änderbar. */ / export const CLOCK_PRESETS: Record<string, ClockSpec> = { / boxing: { kind: 'rounds', workS: 180, restS: 60, rounds: 12, warnS: 10, prepS: 10 }, / mma: { kind: 'rounds', workS: 300, restS: 60, rounds: 3, warnS: 10, prepS: 10 }, / grappling: { kind: 'rounds', workS: 360, restS: 60, rounds: 5, warnS: 10, prepS: 10 }, / tabata: { kind: 'tabata', workS: 20, restS: 10, rounds: 8, warnS: 3, prepS: 10 }, / emom: { kind: 'emom', workS: 60, restS: 0, rounds: 10, warnS: 5, prepS: 10 }, / amrap: { kind: 'amrap', workS: 720, restS: 0, rounds: 1, warnS: 10, prepS: 10 }, / intervals: { kind: 'intervals', workS: 40, restS: 20, rounds: 10, warnS: 3, prepS: 10 },`
- **Änderung:** Werte behalten. Nur den Kommentar in Zeile 67 ersetzen.
- **Kommentar im Code:** /** Übliche Formate als Startpunkt, keine Trainingsregel und kein geprüftes Wettkampfreglement (Rundenzeiten unterscheiden sich nach Verband, Alter und Klasse); jede Zahl bleibt änderbar. */
- **Begründung:** Reine Uhr-Einstellungen. Die Knöpfe nennen nur Runden und Zeiten und behaupten weder Wirkung noch Reglement.
- **Weitere Stellen:** src/domain/workoutClock.ts:83-92; src/features/workout/ClockScreen.tsx:96-97; src/features/workout/ClockScreen.tsx:260-266; tests/workout.spec.ts
- **Folgen:** Keine. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a mit neuem sichtbarem Hinweis, Lesung b nur Kommentar. Nur Kommentar: App-Mechanik ohne fachliche Aussage. Hinweis: Die Uhr öffnet ohne Auswahl mit Boxen 12 × 3:00, für alle Altersgruppen gleich.

### 64. Laufschuh prüfen ab einer Kilometerzahl

`src/i18n/de.extra.json`, Zeile 2945 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `"text": "{{name}} hat {{km}} km. Ab etwa 600 bis 800 km lohnt ein Blick auf den Zustand." / "sub": "Kilometer je Paar — der Strich markiert 700 km" / <i className="absolute inset-y-0 left-0 rounded-pill" style={{ width: '${Math.min(100, (s.km / 800) * 100)}%', background: s.km >= 600 ? 'var(--warning)' : 'var(--accent)' }} /> / <i className="absolute inset-y-[-2px] w-[2px] bg-ink-muted" style={{ left: '${(700 / 800) * 100}%' }} /> / out.push({ key: 'gear', value: { type: 'number', n: Math.round(s.km), digits: 0 }, unit: 'km', params: { name: s.name, km: Math.round(s.km) }, basis: 'evidenced' })`
- **Änderung:** 1) runs.insight.gear.text = sichtbarer Text; «600 bis 800» entfällt. 2) RunsDashboard.tsx:700 (Strich bei 700 km) entfernen. 3) runs.dash.shoes.sub = «Kilometer je Paar. KYDON-Regel, nicht wissenschaftlich geprüft: Ab 600 km farbig markiert.» 4) runFinding.ts:131 basis 'hint'. Farbe ab 600 km bleibt, 800 bleibt nur Balkenlänge.
- **Sichtbarer Text:** {{name}} hat {{km}} erfasste km. KYDON-Regel, nicht wissenschaftlich geprüft: Ab 600 km lohnt ein Blick auf den Zustand. Die Zahl allein ist kein Grund für neue Schuhe.
- **Kommentar im Code:** // KYDON-Regel: eine Marke bei 600 km (unteres Ende der bisherigen Angabe), keine belegte Verschleissgrenze. 800 ist nur die Balkenskala.
- **Begründung:** Der Hinweis lädt zum Hinschauen ein. Ein Kauflink steht nicht dabei. Eine Schutzwirkung der Kilometerzahl ist aber nicht belegt, und Farbe, Strich und Spanne zusammen wirken wie ein Ablaufdatum. Darum bleibt eine einzige frühe Marke, und der Text sagt, dass die Zahl allein keinen Kauf begründet.
- **Weitere Stellen:** src/features/runs/RunsDashboard.tsx:687-707; src/domain/runFinding.ts:129-132
- **Textschlüssel:** runs.insight.gear.text; runs.dash.shoes.sub
- **Folgen:** Alle 8 Sprachen (src/i18n/<lang>.extra.json), danach node scripts/checkLocale.mjs je Sprache. Kein Prüffall auf Wortlaut oder Strich gefunden. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Hinweis weiter ab 600 km, dem früheren Ende)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: alles behalten und kennzeichnen (b). Lesung b: Spanne und Strich streichen (c). Entschieden: Hinweis bleibt als Hausregel (b), Spanne und Strich fallen wie bei Lesung b. Er schützt höchstens schwach; der letzte Satz verhindert, dass er verkauft.

## 3. Risikogruppe: Essen, Trinken und Gewicht

### 16. Kohlenhydrat-Spannen für Kampf-, Fecht- und Teamsport

`src/data/fuelRules.ts`, Zeile 241 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `evidence: ev('moderate', ['ricci2025', 'reale2017', 'thomas2016'], 'consensus', 'related_sport'),`
- **Änderung:** 1) Alle Spannen unverändert lassen. 2) Evidenz auf ev('low', <gleiche Quellen>, 'extrapolation', <gleiche specificity wie heute>) bei combat_weight (Z. 241), football (287), team_court (297), rugby (307), volleyball (317). Bei combat_weight bleibt 'related_sport', bei den vier anderen 'general_athlete' (Vorgabe von ev; nicht auf 'related_sport' anheben). ruleVersion dieser fünf Regeln auf 1.0.1; das Datum «durchgesehen am» nicht ändern, denn eine Fachdurchsicht fand nicht statt. 3) Abzeichen richtigstellen (gilt für ALLE Regeln, auch Ausdauer): FuelingPanels Z. 227 und 289 zeigen match.specificity, also «Gleiche Sportart» bzw. «direkt, aus derselben Sportart». In src/domain/fuel.ts eine reine Funktion shownSpecificity(match) ergänzen, die von match.specificity und rule.evidence.specificity die schwächere liefert (same_sport < related_sport < general_athlete), und an beiden Stellen verwenden. fuelRuleFor selbst nicht ändern (tests/fuelRules.spec.ts prüft dessen Rückgabe). 4) Neuen Text fueling.rule.houseBand direkt unter den Zahlen zeigen, wenn rule.group 'g6_combat', 'intermittent' oder 'team' ist. 5) fueling.rule.scope: «Ein Massstab nach Konsensuspapieren, kein individueller Sollwert» wird «Ein grober Massstab, kein individueller Sollwert»; Rest bleibt. fueling.rule.none: «noch keine belegte Regel» wird «noch keine Regel». 6) formulaRegistry fuel_sport_carbs_g_per_kg: Kampf-, Fecht- und Teamspannen mit aufführen; docs/fuel.md nachführen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Diese Spanne hat KYDON für deine Sportart gesetzt. An harten Tagen kann mehr nötig sein.
- **Kommentar im Code:** // Spanne je Disziplin: Festlegung von KYDON. Die Quellen nennen Belastungsstufen oder Untergrenzen, nicht diese Spanne.
- **Begründung:** Ricci 2025 (CC BY 4.0) nennt für Kampfsport 4–5 g/kg als möglichen Startwert in der allgemeinen Vorbereitung und 3–4 g/kg als Untergrenze im Trainingslager; eine Tagesspanne 4–7 steht dort nur für die Zeit nach dem Wiegen. Für die anderen Disziplinen wurde ebenfalls keine eigene Spanne gefunden. Die Zahlen bleiben, nur der Anspruch sinkt. Nebenfund bestätigt: Keine einzige Regel trägt 'same_sport', trotzdem zeigt die App bei direkter Zuordnung immer «Gleiche Sportart».
- **Weitere Stellen:** src/data/fuelRules.ts:287; src/data/fuelRules.ts:297; src/data/fuelRules.ts:307; src/data/fuelRules.ts:317; src/features/nutrition/FuelingPanels.tsx:225; src/features/nutrition/FuelingPanels.tsx:227; src/features/nutrition/FuelingPanels.tsx:289; src/domain/fuel.ts:20-28; src/domain/evidence.ts:13; src/domain/formulaRegistry.ts:133-137; docs/fuel.md (Stufe 4: «Konsensus, mittel»)
- **Textschlüssel:** fueling.rule.scope; fueling.rule.none; fueling.rule.evidence.specificity.*; fueling.rule.houseBand (neu)
- **Folgen:** Texte in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. Prüffälle: neuer Fall für shownSpecificity (marathon → general_athlete, trail_running → general_athlete, judo → related_sport) und low/extrapolation für die fünf Regeln; bestehende Fälle bleiben gültig. Keine Daten, keine Schemaversion. Offen: Auch diese Kohlenhydratspannen sind für Jugendliche nicht geprüft; dafür ist hier keine Änderung vorgeschlagen (Fachprüfung).
- **Schutz:** schützt mehr: gleiche Zahlen, Hinweis auf höheren Bedarf, ehrliche Abzeichen. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide b, Zahlen behalten. Abweichung: Nur Lesung B meldete das falsche Abzeichen; im Code bestätigt und aufgenommen. Lesung A wollte bei Teamsport 'related_sport'; abgelehnt, das wäre näher als die Regeldaten selbst sagen.

### 56. Beobachteter Umsatz: 7700 kcal je kg

`src/domain/nutrition.ts`, Zeile 32 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const KCAL_PER_KG_BODY_MASS = 7700`
- **Änderung:** 1) Zahl 7700 behalten. 2) Neuen Text nutrition.reference.observedRule zeigen, wenn ein beobachteter Wert da ist (NutritionScreen, bei Z. 241). 3) nutrition.reference.why ersetzen durch: «Beide Umsätze sind Schätzungen. Der aus deinen Einträgen steht vorne, der aus der Formel daneben.» Kommentare nutrition.ts Z. 28–29 und NutritionScreen Z. 42 anpassen. 4) nutrition.reference.observedMeta ersetzen durch: «aus {{days}} Tagen mit Mahlzeiten und {{delta}} kg Unterschied zwischen erster und letzter Woche (Abstand 21 Tage)». Platzhalter bleiben gleich. 5) Unter 18 (isMinor aus src/domain/minor.ts mit data.profile.birthDate und today): keinen beobachteten Umsatz und keine MetricMeta zeigen, statt observedNeeds den Text adultsOnly aus nr 57. observedTdee selbst nicht ändern.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Grobe Schätzung mit 7700 kcal je kg Gewichtsänderung. Wasser, wenig Körperfett oder fehlende Mahlzeiten können sie stark verschieben.
- **Kommentar im Code:** // 7700 kcal/kg: Faustzahl, für Sportler nicht geprüft; Festlegung von KYDON. Beim Abnehmen eher zu hoher, beim Zunehmen eher zu tiefer Umsatz.
- **Begründung:** Keine freie Quelle für diesen Faktor bei Sportlern. Beim Abnehmen ergibt ein zu hoher Faktor eher einen zu hohen Umsatz und legt keine Unterversorgung nahe; beim Zunehmen ist es umgekehrt, darum der Hinweis. Nebenfunde bestätigt: Die Rechnung teilt durch 21 Tage (OBSERVED_WEIGHT_SPAN_DAYS), der Text sagt bei der Gewichtsänderung «über 28 Tage»; 28 Tage ist nur das Fenster der Einträge. «Gemessen schlägt geschätzt» ist falsch, der eigene Metrikvertrag führt den Wert als Schätzung (estimate: true). Unter 18 kommt Wachstum hinzu: Gewichtszunahme senkt den angezeigten Umsatz unter die tatsächliche Zufuhr.
- **Weitere Stellen:** src/domain/nutrition.ts:28-29; src/domain/nutrition.ts:125; src/features/nutrition/NutritionScreen.tsx:42; src/features/nutrition/NutritionScreen.tsx:60; src/features/nutrition/NutritionScreen.tsx:61; src/features/nutrition/NutritionScreen.tsx:221; src/features/nutrition/NutritionScreen.tsx:224-228; src/features/nutrition/NutritionScreen.tsx:241; docs/ausbau.md:114; docs/ausbau.md:636; docs/r12/abnahmemappe/formeln.md:356
- **Textschlüssel:** nutrition.reference.why; nutrition.reference.observedMeta; nutrition.reference.observedRule (neu); nutrition.reference.adultsOnly (neu, siehe nr 57)
- **Folgen:** Zwei Texte geändert, einer neu, in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. Rechnung, algorithmVersion und gespeicherte Daten unverändert. Neuer Prüffall: Profil unter 18 zeigt keinen beobachteten Umsatz. Prüffall «die Referenz ist kein Ziel» (tests/nutrition.spec.ts:155 ff.) verbietet Wörter wie «zu wenig» auf dieser Seite; der neue Text hält das ein. Überschneidet sich mit L3 (Altersgrenze an derselben Stelle): nur einmal umsetzen.
- **Schutz:** schützt mehr: Vorbehalt sichtbar, kein Umsatz für bekannte Minderjährige. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Beide b, Zahl behalten. 28 gegen 21 Tage meldete nur Lesung B; im Code bestätigt. Die Annahme beider Lesungen, der hohe Faktor sei auf der sicheren Seite, gilt nur beim Abnehmen. Die Altersgrenze stammt aus Gruppe L (L3), nicht aus den Lesungen hier; übernommen, damit unter 18 nicht nur die unsicherere Zahl stehen bleibt.

### 57. Grundumsatz-Formel: wie genau sie bei Sportlern ist

`src/domain/nutrition.ts`, Zeile 42 · **(a) freie Quelle** · Risikogruppe

- **Heute im Code:** `export const MIFFLIN_ERROR_PCT = 10`
- **Änderung:** 1) MIFFLIN_ERROR_PCT löschen, samt Import (NutritionScreen Z. 13) und Parameter {{error}} (Z. 242). Kopfkommentar nutrition.ts Z. 20 anpassen. 2) nutrition.reference.formula ersetzen durch: «Grundumsatz nach Mifflin-St Jeor 1990: 10·kg + 6,25·cm − 5·Jahre ± Konstante. In Studien mit erwachsenen Sportlerinnen und Sportlern lag die Formel nur bei rund der Hälfte innerhalb von ±10 % des gemessenen Werts (O’Neill u. a. 2023, CC BY 4.0). Nimm sie als grobe Schätzung. Der PAL ist eine Selbstauskunft, keine Messung.» 3) bmrMifflin (nutrition.ts Z. 90): if (ageYears < ADULT_AGE) return null; ADULT_AGE aus src/domain/consent.ts importieren, keine neue Zahl. 4) NutritionScreen Z. 230: Ist die Person nach isMinor unter 18, statt nutrition.reference.missing den neuen Text adultsOnly zeigen: «KYDON-Regel, nicht wissenschaftlich geprüft: Unter 18 Jahren zeigt KYDON keinen geschätzten Umsatz. Die Studien zur Formel haben Erwachsene untersucht.»
- **Neuer Wert:** Statt «Schätzfehler etwa ±10 %»: rund die Hälfte innerhalb von ±10 % (gewichtetes Mittel 52,17 %; 414 Personen, 6 Studien). Unter 18 Jahren kein Wert (eigene Setzung).
- **Sichtbarer Text:** Bei erwachsenen Sportlerinnen und Sportlern lag die Formel nur bei rund der Hälfte innerhalb von ±10 % des gemessenen Werts (O’Neill u. a. 2023). Nimm sie als grobe Schätzung.
- **Kommentar im Code:** // Kein fester Fehlerwert: bei Sportlern rund die Hälfte innerhalb ±10 % (O'Neill 2023, Table 3, CC BY 4.0). / // Unter ADULT_AGE keine Zahl: Festlegung von KYDON. Mifflin wurde an 19- bis 78-Jährigen aufgestellt; 18-Jährige liegen knapp darunter.
- **Quelle:** titel: Accuracy of Resting Metabolic Rate Prediction Equations in Athletes: A Systematic Review with Meta-analysis; autoren: O’Neill, Corish, Horner; jahr: 2023; doi: 10.1007/s40279-023-01896-z; fundstelle: PMC10687135: Table 3 (Precision, weighted mean); Inclusion Criteria; Abschnitt «Equations that Performed Poorly»; Conclusion; was_sie_sagt: Anteil innerhalb ±10 % des gemessenen Ruheumsatzes. Mifflin-St Jeor mit Alter, Gewicht, Grösse (die Formel der App): gesamt 52,17 % (6 Studien, 414 Personen), Männer 49,80 % (6 Studien, 251), Frauen 55,83 % (4 Studien, 163). Mifflin mit fettfreier Masse (nicht in der App): gesamt 44,88 % (303), Männer 49,03 % (155), Frauen 40,54 % (148). Zum Vergleich, jeweils gesamt: Ten-Haaf (Alter, Gewicht, Grösse) 80,22 % (3 Studien, 177), De Lorenzo 63,69 % (190), Cunningham 1980 54,08 % (233), Harris-Benedict 53,67 % (490), Owen 41,24 % (354). Mifflin wich im Mittel signifikant von der Messung ab; die Autoren zählen die Formel zu denen, die man bei Sportlern meiden sollte.; gruppe: Wettkampf- und Freizeitsportler beider Geschlechter, eingeschlossen «> 18 years old», unter 65; Messung mit indirekter Kalorimetrie; lizenz: CC BY 4.0; lizenz_beleg: Lizenztext im PMC-Volltext; Crossref (vor, tdm) CC BY 4.0; Europe PMC «cc by»; gelesen: teilweise
- **Begründung:** Gruppe, Formel und Messweise passen genau; «Schätzfehler etwa ±10 %» liest sich als Grenze und ist widerlegt. Kein Unterschied nach Geschlecht im Text nötig: 50 und 56 % sind beide «rund die Hälfte», und die Autoren sehen bei Mifflin keinen Einfluss des Geschlechts auf die Genauigkeit. Altersgrenze 18: Die App führt überall unter 18 als minderjährig (ADULT_AGE in src/domain/consent.ts:26, isMinor in src/domain/minor.ts:12 als Entscheid des Inhabers vom 5.10.2026, HEALTH_MIN_AGE in schema.ts:1289). 19 stammt nur aus der Stichprobe von Mifflin 1990 (19–78 Jahre, Abstract gelesen) und wäre eine zweite Grenze für ein einziges Lebensjahr; die Lücke bei 18-Jährigen steht im Kommentar.
- **Weitere Stellen:** src/domain/nutrition.ts:20; src/domain/nutrition.ts:89-96; src/features/nutrition/NutritionScreen.tsx:13; src/features/nutrition/NutritionScreen.tsx:38-39; src/features/nutrition/NutritionScreen.tsx:58; src/features/nutrition/NutritionScreen.tsx:230; src/features/nutrition/NutritionScreen.tsx:242; docs/ausbau.md:111; tests/nutrition.spec.ts:37; tests/r12-ablauf-rest.spec.ts:102
- **Textschlüssel:** nutrition.reference.formula; nutrition.reference.missing; nutrition.reference.adultsOnly (neu)
- **Folgen:** Ein Text geändert, einer neu, in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. Neuer Prüffall: 17 Jahre null, 18 Jahre Wert. Bestehende Fälle nutzen 25 und 30 Jahre, das Demoprofil ist von 1994; sie bleiben gültig. Keine gespeicherten Daten, keine Schemaversion. Überschneidet sich mit L3 (Altersgrenze an derselben Stelle): nur einmal umsetzen.
- **Schutz:** schützt mehr: ehrlicher Fehler, kein Formelumsatz unter 18. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide a mit gleicher Quelle und gleichem Wert, von mir an Table 3 nachgelesen. Altersgrenze: A unter 19, B unter 18; entschieden für 18, wie sonst in der App. Ort: im Rechenkern statt im Bildschirm (Fachlogik nur in src/domain).

### 58. Aktivitätsstufen (PAL)

`src/domain/nutrition.ts`, Zeile 45 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const PAL_LEVELS = [1.2, 1.375, 1.55, 1.725, 1.9] as const`
- **Änderung:** Stufen und Vorgabe unverändert. Neuen Text nutrition.reference.palRule direkt unter der Auswahl zeigen (NutritionScreen nach Z. 240). Kommentar bei der Konstante ergänzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die fünf Stufen sind eine grobe Einteilung. Bei viel Training kann dein Bedarf deutlich höher sein.
- **Kommentar im Code:** // Fünf Stufen: übliche Rechnerkonvention ohne geprüfte Quelle, Festlegung von KYDON. Nicht nach unten erweitern.
- **Begründung:** Für diese fünf Stufen wurde keine Quelle gefunden. Der Hinweis zeigt in die sichere Richtung: eher mehr Bedarf als angezeigt.
- **Weitere Stellen:** src/domain/nutrition.ts:98; src/lib/store/schema.ts:1239; src/lib/store/schema.ts:2761; src/features/nutrition/NutritionScreen.tsx:234-240
- **Textschlüssel:** nutrition.reference.pal; nutrition.reference.palLevels.*; nutrition.reference.palRule (neu)
- **Folgen:** Ein neuer Text in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. Prüffälle, Schema und Daten unverändert.
- **Schutz:** schützt mehr: warnt vor zu tiefer Schätzung. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide gleich (b); Text gekürzt.

### 139. Signal schnelle Gewichtsänderung (ausgeschaltet)

`src/domain/cockpit.ts`, Zeile 62 · **schon erledigt** · Risikogruppe

- **Heute im Code:** `weightChangePctWeek: 1,`
- **Änderung:** Nichts ändern. Vor einem Einschalten: Quelle oder sichtbare Kennzeichnung, Regel für Minderjährige und neue Prüfung.
- **Kommentar im Code:** Vorhanden (cockpit.ts Z. 48–55): nennt die 1 % einen Startwert ohne Quelle.
- **Begründung:** GEWICHTSTREND_SIGNAL_AKTIV = false; Signal und Regler erscheinen nicht. Der bestehende Kommentar nennt den Mangel schon.
- **Weitere Stellen:** src/domain/cockpit.ts:48-55; src/domain/cockpit.ts:129-133; src/features/cockpit/CockpitScreen.tsx:267
- **Schutz:** gleich: Signal bleibt aus.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** A: erledigt, B: zusätzlicher Kommentar. Entschieden: erledigt, der Kommentar sagt das Nötige bereits.

### 160. Kohlenhydrate im Rennen ab zwei Stunden

`src/domain/fuelPlan.ts`, Zeile 88 · **(a) freie Quelle** · Risikogruppe

- **Heute im Code:** `if (i.rule.intra === 'g60_90' && i.durationMin >= 120) band = { kind: 'range', lo: 60, hi: 90 }`
- **Änderung:** Zeile 88 ersatzlos streichen. Dann gilt auch im Rennen die Dauerstaffel intraSessionBand: bis 150 min 30–60 g/h, darüber wie heute. Neuer Prüffall: triathlon_long, Rennen 130 min → 30–60 (180 min → Wert der Staffel).
- **Neuer Wert:** 120–150 min: 30–60 g/h statt 60–90 g/h
- **Kommentar im Code:** // Auch im Rennen gilt die Dauerstaffel: bei 2–3 h rund 60 g/h, mehr erst bei sehr langer Belastung (Jeukendrup 2014).
- **Quelle:** titel: A Step Towards Personalized Sports Nutrition: Carbohydrate Intake During Exercise; autoren: Jeukendrup; jahr: 2014; doi: 10.1007/s40279-014-0148-z; fundstelle: PMC4008807: Abstract; Abschnitt «Prolonged Exercise and Multiple Transportable Carbohydrates»; Legende zu Abb. 1; was_sie_sagt: Bei 2–3 h rund 60 g/h, bei Ultra-Ausdauer rund 90 g/h mit mehreren Kohlenhydratarten. Der Nutzen der Mischungen zeigt sich meist erst ab 2,5 h. Als allgemeine Leitlinie über 1 h führt der Text 30–60 g/h an (ACSM). Wer weniger trainiert ist, soll eher tiefer ansetzen.; gruppe: gut trainierte Ausdauersportler, Zufuhr während der Belastung; lizenz: CC BY (2.0); lizenz_beleg: Lizenztext im PMC-Volltext; Crossref creativecommons.org/licenses/by/2.0; Europe PMC «cc by»; gelesen: voll, Abb. 1 nur Legende
- **Begründung:** Die Sonderzeile ging über die eigene Quelle hinaus. Betroffen ist nur 70.3/Langdistanz mit 120–150 min, was praktisch kaum vorkommt.
- **Weitere Stellen:** src/data/fuelRules.ts:216; src/domain/fueling.ts:116-121
- **Textschlüssel:** fueling.rule.intra.g60_90 (bleibt)
- **Folgen:** Kein bestehender Prüffall trifft diese Zeile. Keine Texte, keine Daten. Nicht mitbestätigt: die Untergrenze 60 g/h über 150 min; sie ist in docs/forschung/formeln/formeln.md (Eintrag 23) schon als Abweichung geführt und gehört dort gelöst.
- **Schutz:** gleich: tiefere Menge nur in 120–150 min, entspricht der Quelle, weniger Magen-Darm-Risiko. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide a mit gleichem Wert, von mir am Volltext bestätigt. Beide schrieben auch «60–90 über 150 min» der Quelle zu; das trägt sie so nicht (keine Untergrenze 60) und ist hier ausgenommen.

### 162. Protein-Spanne 1,6–2,2 g/kg

`src/domain/fueling.ts`, Zeile 56 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const PROTEIN_BAND: [number, number] = [1.6, 2.2]`
- **Änderung:** 1) Spanne 1,6–2,2 behalten: Entscheid des Auftraggebers (docs/fuel.md §1 Nr. 5; fueling.ts Z. 50–55). 2) Neuen Text fueling.need.proteinRule unter der Proteinzahl zeigen, in «Bedarf nach Belastung» (Z. 84–91) und in «Regel deiner Disziplin» (Z. 247–249). 3) fueling.need.source: «; Protein: Morton et al. (2018)» und «, Protein 1,6–2,2 g/kg» entfernen, dafür anfügen: «Protein: Spanne von KYDON, angelehnt an Morton et al. (2018, Krafttraining). Die Internationale Gesellschaft für Sporternährung nennt für die meisten Trainierenden 1,4–2,0 g/kg (Jäger u. a. 2017, CC BY 4.0).» 4) FuelingPanels Z. 247: feste «1,6–2,2» aus PROTEIN_BAND bilden (formatNumber mit 1 Nachkommastelle). 5) Unter 18 (isMinor, src/domain/minor.ts) keine Proteinspanne: dailyFuelNeed und sportDailyNeed erhalten einen optionalen Parameter minor = false und liefern dann proteinG: null (Typ erweitern); planFuel liefert mit minor proteinPerMealG: null. An der Stelle der Spanne steht fueling.need.proteinMinor: «KYDON-Regel, nicht wissenschaftlich geprüft: Unter 18 Jahren zeigt KYDON keine Proteinspanne. Frag dazu eine Ernährungsfachperson.» Die gegessene Menge bleibt sichtbar. Ohne Geburtsdatum bleibt die Spanne mit Text aus Punkt 2. 6) formulaRegistry fuel_carbs_g_per_kg: im Feld note «Protein: eigene Festlegung, auf alle Sportarten übertragen» ergänzen; docs/fuel.md Z. 145–150 (Kennzeichnung offen) schliessen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Protein 1,6–2,2 g/kg gilt hier für alle Sportarten gleich. Die Forschung dahinter betrifft Krafttraining bei Erwachsenen.
- **Kommentar im Code:** // Entscheid des Auftraggebers (docs/fuel.md §1 Nr. 5), auf alle Sportarten übertragen. ISSN 2017 (CC BY 4.0) nennt 1,4–2,0 für die meisten Trainierenden. Nur Erwachsene.
- **Begründung:** Der Entscheid wird nicht überstimmt, nur ehrlich benannt. ISSN-Stellungnahme (Jäger u. a. 2017, 10.1186/s12970-017-0177-8, PMC5477153, CC BY 4.0) am Original geprüft: 1,4–2,0 g/kg/Tag «is sufficient for most exercising individuals», bezogen auf gesunde Trainierende und den Muskelaufbau bzw. -erhalt. Sie trägt also weder 1,6 noch 2,2 als Grenzen. Kinder und Jugendliche kommen in ihrem Volltext nicht vor; auch die Meta-Analyse hinter dem Entscheid betrifft Erwachsene. Darum unter 18 keine Zahl.
- **Weitere Stellen:** src/domain/fueling.ts:20; src/domain/fueling.ts:50-55; src/domain/fueling.ts:106; src/domain/fuel.ts:39; src/domain/fuelPlan.ts:113 (0,3 g/kg je Mahlzeit); src/features/nutrition/FuelingPanels.tsx:58; src/features/nutrition/FuelingPanels.tsx:84-91; src/features/nutrition/FuelingPanels.tsx:247-249; src/features/nutrition/FuelingPanels.tsx:433-438; src/domain/formulaRegistry.ts:125-131; docs/fuel.md:18; docs/fuel.md:145-150
- **Textschlüssel:** fueling.need.source; fueling.need.proteinRule (neu); fueling.need.proteinMinor (neu)
- **Folgen:** Ein Text geändert, zwei neu, in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. tests/fuelRules.spec.ts:17 und die Grammwerte bleiben gültig. Neuer Prüffall: unter 18 kein proteinG und kein proteinPerMealG. Keine Schemaversion.
- **Schutz:** Erwachsene gleich; unter 18 mehr: keine ungeprüfte Zielspanne. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Beide b, Spanne behalten. Keine Lesung behandelte Jugendliche; ergänzt, Grenze 18 wie in nr 57. ISSN-Werte nannte nur Lesung B; am Original bestätigt und als Einordnung in die Quellenzeile genommen.

### 164. Wann Hinweise zur Verpflegung erscheinen

`src/domain/fueling.ts`, Zeile 201 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `if (below.length < 2) return []`
- **Änderung:** 1) Alle Zahlen unverändert. 2) Den sichtbaren Text an die drei body-Texte der Hinweise anhängen. 3) An fueling.tournament.evidence anhängen: «KYDON-Regel, nicht wissenschaftlich geprüft: Die Grenzen bei 10 und 30 Minuten hat KYDON gesetzt.» 4) An fueling.profile.gutN anhängen: «KYDON-Regel, nicht wissenschaftlich geprüft: Als vertragen gelten höchstens leichte Beschwerden (0 oder 1 von 3).» 5) fueling.profile.feelWithin: «in der Spanne» wird «in der Spanne oder darüber», denn belowBand === false (fuelPlan.ts Z. 167) zählt auch höhere Zufuhr mit. 6) Kommentar bei den Regeln.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wann dieser Hinweis erscheint, hat KYDON festgelegt.
- **Kommentar im Code:** // Mindestzahlen und Fristen (2 Fälle in 14 Tagen, Pause 14 Tage, giScore >= 2, 2 Wägungen je Woche; Turnier 10/30 min): Festlegungen von KYDON. Nicht so ändern, dass Hinweise seltener erscheinen.
- **Begründung:** Auslöser für Hinweise, keine Befunde. Zwei Fälle sind früh genug und doch kein Einzelfall. Unter zehn Minuten Pause nur Flüssigkeit ist die vorsichtige Seite.
- **Weitere Stellen:** src/domain/fueling.ts:180; src/domain/fueling.ts:197; src/domain/fueling.ts:200; src/domain/fueling.ts:218; src/domain/fueling.ts:221-222; src/domain/fueling.ts:240; src/domain/fueling.ts:251; src/domain/fuelPlan.ts:150-151; src/domain/fuelPlan.ts:167; src/domain/fuelPlan.ts:209; src/features/insights/InsightCard.tsx:57
- **Textschlüssel:** hints.rule.fueling_below_plan.body; hints.rule.gi_issue_pattern.body; hints.rule.weight_rate_outside_target.body; fueling.tournament.evidence; fueling.profile.gutN; fueling.profile.feelWithin
- **Folgen:** Texte in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. Keine Logikänderung, Prüffälle und Daten unverändert.
- **Schutz:** gleich: Auslöser unverändert. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide b. Der Zusatz von B «Kein Hinweis heisst nicht, dass alles passt» entfällt, weil der Text nur neben einem erschienenen Hinweis steht. Nebenfund von B zu feelWithin im Code bestätigt und aufgenommen.

### 176. Gesundheitsbereich erst ab 18

`src/lib/store/schema.ts`, Zeile 1289 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const HEALTH_MIN_AGE = 18`
- **Änderung:** 18 behalten, keine Schwelle zur Energieverfügbarkeit einführen. An health.age.tooYoung den sichtbaren Text anhängen ({{age}} ist dort schon vorhanden). EA_SOURCE bleibt als Fundstelle des Begriffs.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Grenze von {{age}} Jahren hat KYDON gesetzt.
- **Kommentar im Code:** // 18: Festlegung von KYDON (Einwilligung, Art. 9 DSGVO), gleich wie ADULT_AGE und isMinor; kein wissenschaftlicher Wert.
- **Begründung:** Die Grenze schützt Minderjährige und sperrt auch bei unbekanntem Alter. Sie ist ein Entscheid zur Einwilligung, kein Forschungswert. Vom genannten Artikel (Loucks u. a. 2011) ist nur das Abstract gelesen; es enthält weder Schwelle noch Altersgrenze.
- **Weitere Stellen:** src/domain/health.ts:79-90; src/domain/health.ts:169; src/features/health/HealthScreen.tsx:57-59; src/features/health/EnergyPanel.tsx:85-87; tests/health.spec.ts:105-114
- **Textschlüssel:** health.age.tooYoung
- **Folgen:** Ein Text in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. Prüffälle, Daten und Schema unverändert.
- **Schutz:** gleich: Sperre bleibt.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide b und inhaltlich gleich; Text vereinheitlicht. Hauptstelle ist schema.ts:1289 (Lesung B), nicht health.ts:169.

## 4. Risikogruppe: Erholung, Ausbelastung und Aufwärmen

### 59. Schlafdauer im Check-in: strengere Grenze unter 18 Jahren

`src/domain/readiness.ts`, Zeile 134 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `const sleepLean: ReadinessLean = n >= 7 / 8 ? 'favourable' : n < 6 / 8 ? 'unfavourable' : 'middle'`
- **Änderung:** 1) readinessParts(readiness, ageYears: number | null = null). 2) Nur bei der Schlafdauer: ageYears unter 13: unter 540 min 'unfavourable', ab 540 'favourable'. 13 bis 17: unter 480 'unfavourable', ab 480 'favourable'. Kein 'middle' unter 18. Ab 18 oder ohne Alter wie heute (unter 360 ungünstig, ab 420 günstig). In Minuten vergleichen, nicht über normalised. 3) ReadinessBreakdown bekommt ageYears = ageAt(Geburtsdatum, assessment.performedOn). In AssessmentDetailScreen über ReadinessSummary durchreichen; in ReportScreen das vorhandene age (Zeile 129) nutzen. 4) Unter der Aufschlüsselung den Regeltext zeigen, nur wenn eine Schlafdauer da ist: unter 18 readiness.sleepRuleMinor, sonst readiness.sleepRule. 5) SLEEP_TARGET_MINUTES und readinessScore bleiben.
- **Neuer Wert:** bis_12_unguenstig_unter_min: 540; 13_bis_17_unguenstig_unter_min: 480; ab_18_oder_ohne_alter: unverändert 360/420
- **Sichtbarer Text:** Unter 18: «KYDON-Regel, nicht wissenschaftlich geprüft: Für diese eine Nacht gilt unter 8 h (bis 12 Jahre unter 9 h) als «ungünstig». Die Stundengrenzen nutzt die US-Behörde CDC für den üblichen Schlaf.» Ab 18 oder ohne Alter: «KYDON-Regel, nicht wissenschaftlich geprüft: Für diese eine Nacht gilt unter 6 h als «ungünstig», ab 7 h als «günstig».»
- **Kommentar im Code:** // Unter 18: 9 h (6–12 J.) und 8 h (13–17 J.) nach Wheaton u. a. 2018, MMWR 67(3), doi 10.15585/mmwr.mm6703a1 (gemeinfrei). Dort für den üblichen Schlaf an Schultagen; die Anwendung auf EINE Nacht ist eine KYDON-Regel. Unter 6 Jahren keine eigene Grenze. Ohne Geburtsdatum Erwachsenenregel (wie minor.ts). 6 h und Ziel 8 h: KYDON-Festlegung.
- **Begründung:** Es gibt eine freie Quelle für die Zahlen, aber nicht für die Verwendung. Wheaton u. a. 2018 (MMWR, doi 10.15585/mmwr.mm6703a1, PMC5812312, Methodenteil selbst gelesen) nennt kurzen Schlaf: unter 9 h bei 6–12 und unter 8 h bei 13–18 Jahren, Selbstangabe für eine übliche Schulnacht. Lizenzvermerk im Artikel: gemeinfrei. Gleiche Grenzen für 6–17 in MMWR 2021 (doi 10.15585/mmwr.mm7038a1). KYDON stuft eine einzelne Nacht ein, darum b statt a. Paruthi 2016 (doi 10.5664/jcsm.5866) nennt dieselben Untergrenzen, steht aber unter «© 2016 American Academy of Sleep Medicine» ohne freie Lizenz; deshalb nicht als Quelle nutzen.
- **Weitere Stellen:** src/domain/availability.ts:80; src/domain/minor.ts:6; src/domain/readiness.ts:126; src/domain/readiness.ts:131; src/domain/readiness.ts:31; src/domain/readiness.ts:57; src/features/assessments/AssessmentDetailScreen.tsx:297; src/features/assessments/ReadinessBreakdown.tsx:25; src/features/assessments/ReadinessBreakdown.tsx:57; src/features/assessments/ReadinessBreakdown.tsx:58; src/features/report/ReportScreen.tsx:540; tests/readiness.spec.ts:86
- **Textschlüssel:** readiness.lean.favourable; readiness.lean.unfavourable; readiness.disclaimer; neu: readiness.sleepRule; neu: readiness.sleepRuleMinor
- **Folgen:** Prüffälle in tests/readiness.spec.ts: 12/13 und 17/18 Jahre, 479/480 und 539/540 min, ohne Alter. Bestehender Fall (330 min) bleibt gültig. 2 neue Texte in 8 Sprachen. Keine gespeicherten Daten, keine Schemaversion. Rest: Die Zusammenfassung in % rechnet weiter mit Ziel 8 h, auch für Kinder bis 12; deren Schlafanteil ist dann bei 8 h schon voll, obwohl 8 h als ungünstig gilt.
- **Schutz:** schützt mehr (unter 18 früher «ungünstig», «günstig» erst ab der Empfehlung); Erwachsene gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** A wollte eigene Stufen (14–17: 7 h/8 h; bis 13: 8 h/9 h), B unter 18 nie «günstig». Entschieden: Altersgrenze 13 und Untergrenzen 9 h/8 h wie B, weil sie zur gemeinfreien CDC-Quelle passen; A liesse 7–8 h als «mittel» stehen. «Günstig» ab der Grenze bleibt wie bei Erwachsenen, sonst stünde bei 9 h Schlaf fälschlich «mittel».

### 138. Cockpit: Startwerte für Schlaf, Energie und Stress

`src/domain/cockpit.ts`, Zeile 59 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `sleepDropPct: 15, / energyDropPct: 15, / stressRisePct: 25,`
- **Änderung:** Werte behalten. Text cockpit.thresholds.why ersetzen. Er gilt für alle Schwellen der Tafel, auch nr 140.
- **Neuer Wert:** 15 / 15 / 25 % (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Alle Startwerte sind gewählt, nicht belegt; stell sie passend zu diesem Menschen ein. Kein Signal heisst nicht, dass alles in Ordnung ist.
- **Kommentar im Code:** // KYDON-Regel ohne Quelle: Startwerte. Prozent auf Stufenskalen (Energie, Stress) ist eine Vereinfachung.
- **Begründung:** Ein Signal heisst nur «hinschauen» und die Schwelle ist einstellbar. Höhere Werte würden seltener warnen, tiefere sind nicht belegbar.
- **Weitere Stellen:** src/data/demoSeed.ts:531; src/domain/cockpit.ts:115; src/domain/cockpit.ts:119; src/domain/cockpit.ts:123; src/features/cockpit/CockpitScreen.tsx:262; src/features/cockpit/CockpitScreen.tsx:264; src/lib/store/AppDataProvider.tsx:1172; src/lib/store/schema.ts:1193; src/lib/store/schema.ts:1194; src/lib/store/schema.ts:1195; src/lib/store/schema.ts:2333; src/lib/store/schema.ts:2759
- **Textschlüssel:** cockpit.thresholds.why
- **Folgen:** 1 Text in 8 Sprachen. Keine Daten, keine Schemaversion.
- **Schutz:** gleich; der Text verhindert zusätzlich eine falsche Entwarnung. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleicher Vorschlag. Text von B mit dem Satz gegen falsche Entwarnung, auf zwei Sätze gekürzt.

### 140. Tagebuch: Grenzen für Umsetzung und Vollständigkeit

`src/domain/cockpit.ts`, Zeile 63 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `adherenceBelow: 4, / minCompletenessPct: 70,`
- **Änderung:** Beide Stufen behalten (70 % im Cockpit, einstellbar; 50 % im Hinweis). Cockpit: Kennzeichnung über den Text von nr 138. hints.rule.data_incomplete.body ersetzen; «Unter der Hälfte lassen sich Verläufe kaum lesen» entfällt.
- **Neuer Wert:** 4 von 5; 70 %; 50 % (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Unter der Hälfte weist KYDON auf Lücken im Tagebuch hin. Erfasst sind {{pct}} % der letzten 14 Tage.
- **Kommentar im Code:** // KYDON-Regel: Cockpit meldet unter 70 % (einstellbar), dieser Hinweis erst unter 50 %. Zwei Stufen, gewollt.
- **Begründung:** Es geht um die Datenlage, nicht um Gesundheit. Zwei Meldestufen widersprechen sich nicht. Der Satz über kaum lesbare Verläufe ist nicht belegt.
- **Weitere Stellen:** src/domain/cockpit.ts:137; src/domain/cockpit.ts:154; src/domain/insightEngine.ts:436; src/features/cockpit/CockpitScreen.tsx:270; src/features/cockpit/CockpitScreen.tsx:271; src/lib/store/schema.ts:1197; tests/cockpit.spec.ts:51
- **Textschlüssel:** cockpit.thresholds.why; hints.rule.data_incomplete.body
- **Folgen:** 1 weiterer Text in 8 Sprachen. Keine Daten.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** A liess den Hinweistext stehen. B folgt: der unbelegte Satz entfällt.

### 141. Cockpit: Rechenfenster und Mindestzahlen

`src/domain/cockpit.ts`, Zeile 84 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `const BASELINE_DAYS = 28 / const RECENT_DAYS = 7 / /** Ein Vergleich von sieben gegen achtundzwanzig Tage braucht in beiden Fenstern Substanz. */ / const MIN_RECENT = 3 / const MIN_BASELINE = 10`
- **Änderung:** Werte behalten, nur Kommentar ergänzen (bei Zeile 84 und 194).
- **Neuer Wert:** 28/7/3/10; 4/2/28 (unverändert)
- **Kommentar im Code:** // KYDON-Festlegung ohne Literaturbeleg: 7 gegen 28 Tage, mindestens 3 bzw. 10 Werte; Wirkung ab 4 Werten davor (wie MIN_POINTS_FOR_ERROR in change.ts) und 2 danach. Die 28 Tage enthalten die letzten 7; das dämpft die Abweichung.
- **Begründung:** Reine Rechentechnik. Die Mindestzahlen verhindern Aussagen aus zu wenigen Werten. «7 gegen 28» und «nötig: 4 und 2» stehen schon in der Oberfläche; dort steht auch der Regeltext von nr 138.
- **Weitere Stellen:** src/domain/change.ts:48; src/domain/cockpit.ts:108; src/domain/cockpit.ts:194; src/domain/cockpit.ts:209; src/domain/cockpit.ts:263; src/domain/cockpit.ts:91
- **Folgen:** Keine.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleich. Die Verknüpfung der Konstanten mit change.ts (A) ist nicht nötig, der Kommentar genügt.

### 45. RPE unter 8: Hinweis «nicht ausbelastet»

`src/domain/flags.ts`, Zeile 50 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const SUBMAXIMAL_RPE = 8`
- **Änderung:** 1) SUBMAXIMAL_RPE = 8 nur einmal: in der neuen Datei src/domain/testEffort.ts (siehe nr 5); flags.ts und dataQuality.ts importieren sie. 2) flags.ts:99: Bedingung ergänzen um !lowEffortIsFine(result.testSlug). NICHT isMaximalTest verwenden: sonst verschwände der Hinweis bei 44 weiteren Tests mit RPE-Feld, etwa wingate_30s oder row_1000m, die maximal sind. 3) flags.submaximal_effort und quality.submaximal ersetzen. 4) In den beiden anderen Texten «nicht ausbelastet war» zu «vielleicht nicht ausbelastet war».
- **Neuer Wert:** 8
- **Sichtbarer Text:** flags.submaximal_effort: «KYDON-Regel, nicht wissenschaftlich geprüft: RPE {{rpe}} ist unter 8, vielleicht nicht ausbelastet.» quality.submaximal: «KYDON-Regel, nicht wissenschaftlich geprüft: Bei RPE unter 8 war der Test vielleicht nicht ausbelastet.»
- **Kommentar im Code:** // KYDON-Regel ohne Quelle: Unter RPE 8 war ein Maximaltest vielleicht nicht ausbelastet. Nur ein Vorbehalt, der Wert bleibt.
- **Begründung:** Die Grenze löscht nichts und markiert eher zu viel. Heute steht «nicht ausbelastet» als Tatsache da; eine Selbstangabe trägt das nicht.
- **Weitere Stellen:** src/domain/dataQuality.ts:26; src/domain/dataQuality.ts:67; src/domain/durability.ts:121; src/domain/flags.ts:99; src/features/analysis/AnalysisScreen.tsx:220; tests/flags-emphasis.spec.ts:155
- **Textschlüssel:** flags.submaximal_effort; quality.submaximal; hints.rule.measurement_quality_low.body; insights.recommendation.improve_data_quality
- **Folgen:** 4 Texte in 8 Sprachen. tests/flags-emphasis.spec.ts:155 und tests/validation.spec.ts:116 bleiben gültig. Neuer Prüffall: hr_drift_test mit RPE 5 ohne Markierung, wingate_30s mit RPE 5 weiter mit Markierung. Nichts wird gespeichert.
- **Schutz:** gleich (Datenqualität, keine Schutzwarnung)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide wollten isMaximalTest auch in flags.ts. Dagegen entschieden: Das hätte bei maximalen Tests anderer Kategorien den Hinweis entfernt. Stattdessen nur die Ausnahmeliste.

### 5. Bewusst schonende Tests nicht mehr als «nicht ausbelastet» melden

`src/domain/dataQuality.ts`, Zeile 26 · **(c) streichen**

- **Heute im Code:** `const SUBMAXIMAL_RPE = 8 ; return test.category === 'max_strength' || test.protocol.mode === 'attempts' || test.category === 'endurance'`
- **Änderung:** Es entfällt für sechs Tests die Aussage «RPE unter 8: nicht ausbelastet», der Status «Mit Vorbehalt» daraus und die Empfehlung zur Wiederholung. Neue Datei src/domain/testEffort.ts mit EINER Liste und zwei Angaben je Test: niedrige RPE in Ordnung (ja/nein) und Start ohne Bestätigung (ja/nein). Niedrige RPE in Ordnung: submax_efficiency_bike, hr_drift_test, vt1_talk_test, opener_simulation, downhill_run_test, lactate_step_test. Start ohne Bestätigung, unverändert: reaction_simple_tap, reaction_choice_tap, vt1_talk_test, submax_efficiency_bike, hr_drift_test. opener_simulation, downhill_run_test und lactate_step_test verlangen die Startbestätigung weiter. Funktionen lowEffortIsFine(slug) und startsWithoutConfirmation(slug). isMaximalTest in dataQuality.ts gibt bei lowEffortIsFine false zurück; needsEffortConfirmation in features/tests/preparation.ts liest dieselbe Liste, das Set SUBMAXIMAL dort entfällt.
- **Neuer Wert:** niedrige_rpe_in_ordnung: submax_efficiency_bike; hr_drift_test; vt1_talk_test; opener_simulation; downhill_run_test; lactate_step_test; start_ohne_bestaetigung: reaction_simple_tap; reaction_choice_tap; vt1_talk_test; submax_efficiency_bike; hr_drift_test
- **Kommentar im Code:** // Diese Tests gehen nach ihrer eigenen Vorschrift nicht oder nicht zwingend bis zur Ausbelastung; eine tiefe RPE ist dort kein Mangel. Neuer Test nur mit Beleg aus dem Katalogtext. Eine tiefe RPE hebt die Startbestätigung nicht auf.
- **Begründung:** Beleg je Test aus dem Katalog. submax_efficiency_bike: «ungefähr 70 % der Schwelle». hr_drift_test: «gleichbleibendes, ruhiges Tempo». vt1_talk_test: gewertet wird die erste Stufe, auf der Sprechen nicht mehr mühelos ist. opener_simulation: «Kein Maximalversuch». downhill_run_test: «kontrolliert schnell», also ausdrücklich begrenzt, auch wenn auf Zeit. lactate_step_test: gewertet wird die Geschwindigkeit an der Schwelle, kein Abbruch bis zur Erschöpfung verlangt; tests/anleitungen.spec.ts:56 verbietet «bis zur Ausbelastung» sogar. NICHT in die Liste: swim_incremental, denn testProcedureLibrary.ts schreibt «Bis Tempo nicht mehr gehalten wird», gewertet wird die letzte vollständige Stufe. ruffier_dickson_test und hr_recovery_60s haben kein RPE-Feld; ein Eintrag wäre wirkungslos.
- **Weitere Stellen:** src/data/testCatalogDocument.ts:434; src/data/testCatalogDocument.ts:444; src/data/testCatalogDocument.ts:484; src/data/testCatalogFieldV2.ts:223; src/data/testCatalogProgram.ts:158; src/domain/analytics.ts:370; src/domain/dataQuality.ts:26; src/domain/dataQuality.ts:67; src/domain/dataQuality.ts:82; src/domain/durability.ts:121; src/domain/flags.ts:99; src/domain/insightEngine.ts:226; src/domain/insights.ts:258; src/domain/nextTest.ts:177; src/features/tests/preparation.ts:19; src/lib/export/csv.ts:81; tests/umbau-w3-vorbereitung.spec.ts:44; tests/validation.spec.ts:116
- **Textschlüssel:** quality.submaximal; flags.submaximal_effort
- **Folgen:** Prüffälle: alle sechs mit RPE 5 gültig, swim_incremental und back_squat_1rm mit RPE 5 weiter fraglich; tests/umbau-w3-vorbereitung.spec.ts (Startliste) bleibt unverändert gültig. Status wird berechnet: keine Migration. Betroffen auch nextTest, insightEngine, analytics, CSV-Ausgabe; durability nutzt keinen der sechs Tests.
- **Schutz:** gleich (Startbestätigung unverändert, nur falsche Vorbehalte entfallen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** A nahm hr_recovery_60s auf, B zusätzlich downhill, lactate und swim_incremental. Am Katalogtext entschieden: downhill und lactate ja, swim_incremental nein (B hatte die Vorschrift in testProcedureLibrary übersehen), hr_recovery_60s unnötig. Hängt mit nr 45 zusammen; nur gemeinsam umsetzen.

### 20. Aufwärmen etwa 10 Minuten

`src/data/protocolV1.ts`, Zeile 78 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `'Standardisiertes Aufwärmen von etwa 10 Minuten; Inhalt bei der Wiederholung gleich halten.',`
- **Änderung:** Wert behalten. Gemeinsamer Text procedure.houseRule für nr 20, 21, 107 und 108: einmal in ProcedureBody (src/features/tests/ProcedurePanel.tsx) unter der Vorschrift und einmal im Testtag-Ausdruck (src/features/coach/TestDayDetailScreen.tsx, nach der dl). Nicht in ProcedureContent, weil ObservationScreen diese Komponente für Beobachtungswerte mitbenutzt.
- **Neuer Wert:** etwa 10 min (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Aufwärmen, Aufwärmsätze, Pausen und Wiederholungsabstände legt KYDON fest, soweit hier keine Quelle steht.
- **Kommentar im Code:** // KYDON-Regel ohne Quelle: etwa 10 min, damit jede Messung gleich vorbereitet ist. Sprinttests haben eigene 15 min.
- **Begründung:** Ein festes Aufwärmen ist vorsichtiger als keines. Nachgerechnet über den ganzen Katalog: Kein Test zeigt «etwa 10 Minuten» und «mindestens 15 Minuten» zugleich, der frühere Widerspruch besteht nicht.
- **Weitere Stellen:** src/data/protocolV1.ts:168; src/data/protocolV1.ts:270; src/data/testProcedure.ts:1112; src/data/testProcedure.ts:328; src/features/tests/ProcedurePanel.tsx:69; src/features/tests/ProcedurePanel.tsx:95
- **Textschlüssel:** neu: procedure.houseRule
- **Folgen:** 1 neuer Text in 8 Sprachen, gemeinsam für nr 20, 21, 107, 108. Anleitungssätze und Inhaltsübersetzungen bleiben.
- **Schutz:** gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleicher Vorschlag, Text gekürzt. Neu: Ort ProcedureBody statt ProcedureContent.

### 21. Wiederholung frühestens nach 48 Stunden

`src/data/protocolV1.ts`, Zeile 82 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `'Wiederholungsmessung frühestens nach 48 Stunden, möglichst zur selben Tageszeit.',`
- **Änderung:** Wert behalten. Gemeinsamer Text procedure.houseRule für nr 20, 21, 107 und 108: einmal in ProcedureBody (src/features/tests/ProcedurePanel.tsx) unter der Vorschrift und einmal im Testtag-Ausdruck (src/features/coach/TestDayDetailScreen.tsx, nach der dl). Nicht in ProcedureContent, weil ObservationScreen diese Komponente für Beobachtungswerte mitbenutzt.
- **Neuer Wert:** 48 h (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Aufwärmen, Aufwärmsätze, Pausen und Wiederholungsabstände legt KYDON fest, soweit hier keine Quelle steht.
- **Kommentar im Code:** // KYDON-Regel: 48 h Abstand zur Erholung, keine belegte Mindestfrist.
- **Begründung:** Die Frist bremst zu frühe Maximalversuche. Kürzer wäre weniger vorsichtig, und keine Quelle belegt eine kürzere Frist für alle Tests.
- **Weitere Stellen:** src/data/protocolV1.ts:168; src/data/protocolV1.ts:271; src/data/testProcedure.ts:1112; src/domain/nextTest.ts:69; src/features/tests/ProcedurePanel.tsx:69
- **Textschlüssel:** neu: procedure.houseRule
- **Folgen:** 1 neuer Text in 8 Sprachen, gemeinsam für nr 20, 21, 107, 108. Anleitungssätze und Inhaltsübersetzungen bleiben.
- **Schutz:** gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleich.

### 34. 30-Minuten-Lauf: Schätzung der Schwellen-Herzfrequenz

`src/data/testCatalogSportSpecific.ts`, Zeile 473 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `de: 'Nach Aufwärmen 30 Minuten maximal gleichmässig laufen. Die mittlere Herzfrequenz der letzten 20 Minuten ist die gebräuchliche Schätzung der Schwellenherzfrequenz.',`
- **Änderung:** In instructions (de, en) den zweiten Satz ersetzen; «gebräuchliche Schätzung» entfällt. Der englische Text ist Schlüssel: in allen 7 Dateien src/i18n/content/*.json Schlüssel und Übersetzung nachführen.
- **Neuer Wert:** letzte 20 von 30 min, als grobe Schätzung (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die mittlere Herzfrequenz der letzten 20 Minuten ist nur eine grobe Schätzung der Schwellenherzfrequenz.
- **Kommentar im Code:** // KYDON-Regel ohne Quelle: 20 von 30 min. hrLast20min wird nur erfasst, nicht weiterverrechnet.
- **Begründung:** Keine freie Quelle für diese Auswertung gefunden. Im Code geprüft: hrLast20min steht nur als Eingabefeld, trainingZonesFromThresholdHr wird nirgends aufgerufen. Es entsteht also keine Trainingszone daraus.
- **Weitere Stellen:** src/data/testCatalogSportSpecific.ts:450; src/data/testCatalogSportSpecific.ts:466; src/i18n/content/en.json:1868; src/lib/metrics/endurance.ts:157
- **Textschlüssel:** content: «After warming up, run 30 minutes …»
- **Folgen:** 7 Inhaltsdateien. Keine Daten, keine Schemaversion.
- **Schutz:** gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleicher Vorschlag; Fassung von B, weil sie mit der Kennzeichnung beginnt.

### 90. Bergablauf: mehrere Tage Erholung, nicht vor dem Wettkampf

`src/data/testCatalogDocument.ts`, Zeile 434 · **(a) freie Quelle** · Risikogruppe

- **Heute im Code:** `de: 'Dieselbe Strecke wie beim Bergauflauf, in umgekehrter Richtung, kontrolliert schnell. Nicht in der Woche vor einem Wettkampf durchführen: die exzentrische Belastung braucht mehrere Tage Erholung. Bei Beschwerden abbrechen.',`
- **Änderung:** instructions de/en: mittleren Satz durch den sichtbaren Text ersetzen; «Bei Beschwerden abbrechen.» bleibt am Schluss. summary (Zeile 430) auf «Die exzentrische Seite des Geländelaufs: kontrolliert schnell bergab.» kürzen; der Vergleich mit der Steigleistung und «selten gemessen» sind unbelegt. Schlüssel in 7 content-Dateien nachführen. Quelle mit Lizenz ins Quellenverzeichnis.
- **Neuer Wert:** mehrere Tage (bestätigt); Wochenfrist unverändert als KYDON-Regel
- **Sichtbarer Text:** Nicht in der Woche vor einem Wettkampf durchführen (Vorsichtsregel von KYDON): Nach schnellem Bergablaufen kann die Muskelkraft mehrere Tage vermindert sein.
- **Kommentar im Code:** // «Mehrere Tage»: Bontemps u. a. 2020, doi 10.1007/s40279-020-01355-z (CC BY 4.0). «Eine Woche» ist eine KYDON-Vorsichtsregel, nicht aus der Quelle.
- **Quelle:** titel: Downhill Running: What Are The Effects and How Can We Adapt? A Narrative Review; autoren: Bontemps, Vercruyssen, Gruet, Louis; jahr: 2020; doi: 10.1007/s40279-020-01355-z; fundstelle: Abschnitt «Functional Muscular Alterations Following Downhill Running» mit Fig. 1; Key Points; Zusammenfassung; was_sie_sagt: Nach Bergablaufen ist die Maximalkraft mehrere Tage vermindert, bis zur vollen Erholung bis zu 4–5 Tage. Trainierte oder daran Gewöhnte haben meist weniger Muskelschaden.; gruppe: Übersicht vieler, meist kleiner Studien, vor allem Laufband; Median 12 % Gefälle, 40 min, 11,3 km/h. Einfluss von Alter und Geschlecht laut Autoren ungeklärt.; lizenz: CC BY 4.0; lizenz_beleg: Lizenzvermerk im Artikel (PMC7674385), Crossref und Europe PMC: CC BY 4.0; gelesen: teilweise
- **Begründung:** Am Original geprüft: Die Quelle trägt «mehrere Tage», auf Kraft bezogen. Die Wochenfrist steht dort nicht, ist aber länger als die genannte Erholungszeit und damit vorsichtig. Der Test kann kürzer sein als die Studienläufe; darum «kann».
- **Weitere Stellen:** src/data/sportProfiles.ts:718; src/data/testCatalogDocument.ts:430
- **Textschlüssel:** content: «The same course as the uphill test …»; content: «The eccentric side of trail running …»
- **Folgen:** 2 Sätze in 7 content-Dateien. Keine Daten.
- **Schutz:** gleich (Warnung bleibt vollständig). Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** A sah eine Quelle, B nur eine Hausregel. Quelle selbst gelesen: a für «mehrere Tage», Hausregel für die Woche. Kürzung der summary von B übernommen.

### 102. Opener-Simulation: höchstens etwa 90 % des Ziel-Maximums

`src/data/testCatalogProgram.ts`, Zeile 171 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `summary: { de: 'Je ein Versuch in Kniebeuge, Bankdrücken und Kreuzheben mit dem geplanten Opener (etwa 90 % des Ziel-Maximums) unter Wettkampfkommandos. Kein Maximalversuch.', en: '…about 90 % of the target maximum… Not a max attempt.' },`
- **Änderung:** summary de/en: Klammer «(etwa 90 % des Ziel-Maximums)» streichen, sichtbaren Text nach «Kein Maximalversuch.» anhängen. Schlüssel in 7 content-Dateien nachführen. Die Startbestätigung bleibt (siehe nr 5).
- **Neuer Wert:** höchstens etwa 90 % (statt etwa 90 %)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Nimm höchstens etwa 90 % des Ziel-Maximums und nie mehr, als du heute sicher schaffst.
- **Kommentar im Code:** // KYDON-Regel ohne Quelle: 90 % ist eine Obergrenze, bezogen auf das Ziel-Maximum aller drei Übungen.
- **Begründung:** Das Ziel-Maximum kann über dem heutigen Maximum liegen; dann wären 90 % schon sehr schwer. Als Obergrenze mit Bezug auf heute bremst die Zahl. Gefundene Literatur nennt nur ein Zweitzitat zur Kniebeuge von Elitehebern und trägt das nicht.
- **Weitere Stellen:** src/data/testCatalogProgram.ts:158; src/data/testClassification.ts:822; src/data/testProcedure.ts:1042; src/domain/assessment.ts:172
- **Textschlüssel:** content: «One attempt each in squat, bench press and deadlift …»
- **Folgen:** 1 Text in 7 content-Dateien. Keine Daten. Testvorschrift, keine Trainingsregel der Engine; der Vorschauschalter ist nicht betroffen.
- **Schutz:** schützt mehr (Obergrenze und Bezug auf heute). Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** A behielt «etwa 90 %», B macht daraus eine Obergrenze. B, weil es mehr schützt.

### 107. Aufwärmsätze vor dem 1RM (8/5/3/1)

`src/data/testProcedure.ts`, Zeile 278 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `de: 'Allgemein aufwärmen, dann Aufwärmsätze mit steigender Last: etwa 8 Wiederholungen leicht, 5 mittel, 3 schwer, 1 nahe am erwarteten Maximum.',`
- **Änderung:** Wert behalten. Gemeinsamer Text procedure.houseRule für nr 20, 21, 107 und 108: einmal in ProcedureBody (src/features/tests/ProcedurePanel.tsx) unter der Vorschrift und einmal im Testtag-Ausdruck (src/features/coach/TestDayDetailScreen.tsx, nach der dl). Nicht in ProcedureContent, weil ObservationScreen diese Komponente für Beobachtungswerte mitbenutzt. Im Kommentar um Zeile 271 den Hinweis auf übliches Vorgehen durch den neuen Kommentar ersetzen.
- **Neuer Wert:** 8/5/3/1 (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Aufwärmen, Aufwärmsätze, Pausen und Wiederholungsabstände legt KYDON fest, soweit hier keine Quelle steht.
- **Kommentar im Code:** // KYDON-Regel ohne gelesene Quelle: Aufwärmschema als Beispiel.
- **Begründung:** Stufenweise steigern ist vorsichtiger als direkt schwer zu heben. «Etwa» steht schon dabei.
- **Weitere Stellen:** src/data/testProcedure.ts:271; src/data/testProcedure.ts:537; src/data/testProcedure.ts:589; src/features/coach/TestDayDetailScreen.tsx:379; src/features/tests/ProcedurePanel.tsx:69
- **Textschlüssel:** neu: procedure.houseRule
- **Folgen:** 1 neuer Text in 8 Sprachen, gemeinsam für nr 20, 21, 107, 108. Anleitungssätze und Inhaltsübersetzungen bleiben.
- **Schutz:** gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleich.

### 108. Pausen und Einlaufen bei Sprung, Agilität und Lauf

`src/data/testProcedure.ts`, Zeile 378 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `de: 'Drei gültige Versuche mit mindestens 30 Sekunden Pause. Gewertet wird der höchste.',`
- **Änderung:** Wert behalten. Gemeinsamer Text procedure.houseRule für nr 20, 21, 107 und 108: einmal in ProcedureBody (src/features/tests/ProcedurePanel.tsx) unter der Vorschrift und einmal im Testtag-Ausdruck (src/features/coach/TestDayDetailScreen.tsx, nach der dl). Nicht in ProcedureContent, weil ObservationScreen diese Komponente für Beobachtungswerte mitbenutzt.
- **Neuer Wert:** 30 s; 3 min; 10–15 min; 3–5 Probesprünge (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Aufwärmen, Aufwärmsätze, Pausen und Wiederholungsabstände legt KYDON fest, soweit hier keine Quelle steht.
- **Kommentar im Code:** // KYDON-Regel ohne gelesene Quelle: Mindestpausen und Aufwärmdauer.
- **Begründung:** Es sind Mindestpausen und Aufwärmvorgaben; kürzen wäre weniger vorsichtig.
- **Weitere Stellen:** src/data/testProcedure.ts:328; src/data/testProcedure.ts:372; src/data/testProcedure.ts:416; src/data/testProcedure.ts:448; src/data/testProcedure.ts:449; src/data/testProcedure.ts:709; src/data/testProcedure.ts:941; src/features/tests/ProcedurePanel.tsx:69
- **Textschlüssel:** neu: procedure.houseRule
- **Folgen:** 1 neuer Text in 8 Sprachen, gemeinsam für nr 20, 21, 107, 108. Anleitungssätze und Inhaltsübersetzungen bleiben.
- **Schutz:** gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleich.

### 225. Testtermine 12, 6 und 2 Wochen vor dem Wettkampf

`src/domain/seasonPlan.ts`, Zeile 42 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const CHECKPOINT_WEEKS: Record<CheckpointKind, number> = { / foundation: 12, / specific: 6, / form: 2,`
- **Änderung:** Werte behalten. Im Kopfkommentar von seasonPlan.ts streichen: «kurz genug vor dem Tag, dass er ihn nicht stört» und alles ab «Sie folgen dem Wiederholungsabstand …». In CompetitionPanel unter der Liste der Kontrollpunkte den neuen Text zeigen.
- **Neuer Wert:** 12/6/2 Wochen; ±7 Tage; höchstens 4 Tests, Formcheck 2 (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Testtermine 12, 6 und 2 Wochen vor dem Wettkampf sind ein Vorschlag.
- **Kommentar im Code:** // KYDON-Festlegung ohne Literaturbeleg: 12/6/2 Wochen, Fenster ±7 Tage, höchstens 4 Tests (Formcheck 2).
- **Begründung:** Reine Planung, keine Freigabe. Die Begründung im Kommentar stimmt nicht: Zwischen 6 und 2 Wochen liegen nur 28 Tage, nicht 42.
- **Weitere Stellen:** src/domain/nextTest.ts:69; src/domain/seasonPlan.ts:16; src/domain/seasonPlan.ts:65; src/domain/seasonPlan.ts:77; src/features/overview/CompetitionPanel.tsx:123; src/features/overview/CompetitionPanel.tsx:20; src/features/overview/CompetitionPanel.tsx:40
- **Textschlüssel:** neu: competition.houseRule
- **Folgen:** 1 neuer Text in 8 Sprachen. Keine Daten.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleich; B strich zusätzlich die Behauptung, der Formcheck störe nicht. Übernommen.

## 5. Risikogruppe: Schutzregeln, die fehlen oder neu sind

### L1. Peak Week prüft das Alter nicht

`src/features/health/PeakWeekScreen.tsx`, Zeile 39 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `const { health, peakWeeks, savePeakWeek, deletePeakWeek } = useAppData()`
- **Änderung:** In PeakWeekScreen useAppData um data ergänzen und ageAllows(data.profile.birthDate) aus src/domain/health.ts prüfen. Bei false: Neu-Knopf und alle Eingaben (NewWeek, Tag eintragen) ausblenden und das Alterspanel mit dem neuen Text und Knopf zu /profil zeigen. Vorhandene Einträge bleiben lesbar und löschbar. Die Texte health.age.* nicht wiederverwenden: sie begründen die Sperre mit Art. 9 DSGVO und dem Gesundheitsbereich. Neuer Schlüssel peak.age.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Peak Week gibt es erst ab 18 Jahren. Ohne Geburtsdatum bleibt der Bereich zu.
- **Quelle:** titel: Patterns of weight cycling in youth Olympic combat sports: a systematic review; autoren: Lakicevic u. a.; jahr: 2022; doi: 10.1186/s40337-022-00595-w; fundstelle: «Practical recommendations and conclusions» (PMC9131524); was_sie_sagt: Unterstützt den dort zitierten Konsens der ACSM, Minderjährige vom Gewichtmachen abzuhalten, und fordert ein Verbot von Methoden über Austrocknung.; gruppe: jugendliche Kampfsportler; lizenz: CC BY 4.0; lizenz_beleg: Crossref: CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt: Gate an /peakweek (App.tsx:222) prüft nur die Preisstufe; MoreScreen:53 verlinkt direkt. Nur der Weg über /gesundheit ist ab 18. docs/rechtspruefung-art9-mdr.md empfiehlt die ganze Schicht samt Peak Week ab 18. Die freie Quelle betrifft Gewichtmachen im Jugend-Kampfsport, nicht Bodybuilding; sie stützt nur die Richtung, nicht die Zahl 18. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/App.tsx:222; src/features/health/HealthScreen.tsx:42; src/features/more/MoreScreen.tsx:53; src/domain/health.ts:87
- **Textschlüssel:** health.age.title; health.age.tooYoung; health.age.noBirthDate; peak.intro
- **Folgen:** Neuer Schlüssel in 8 Sprachen. Prüffälle health.spec und gesundheitAblauf.spec nutzen asElite (Erwachsene) und sollten weiterlaufen; neuer Prüffall für 16 Jahre und ohne Geburtsdatum. a11y-axe und analytics-client rufen die Seite nur auf. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Befund bestätigt. Anders als die Lesung: eigener Text statt health.age.*, und bestehende Einträge bleiben ausdrücklich sichtbar.

### L2. Nahrungsergänzung wird auch Minderjährigen erklärt

`src/features/nutrition/FuelingPanels.tsx`, Zeile 571 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `{SUPPLEMENTS.map((sup) => (`
- **Änderung:** In SupplementPanel isMinor(data.profile.birthDate, localDay()) aus src/domain/minor.ts nutzen. Bei true: Liste (Zeile 571 ff.) und Fussnote fueling.supplements.note weglassen, Anti-Doping-Kasten behalten, neuen Text zeigen. Ohne Geburtsdatum: Liste wie heute, neuer Text darüber. Zusätzlich fueling.context.notes.hot_caffeine bei Minderjährigen im Plan weglassen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Unter 18 zeigt KYDON keine Angaben zu leistungssteigernden Mitteln. Besprich das mit deinen Eltern und einer Ärztin oder einem Arzt.
- **Begründung:** Bestätigt: keine Altersprüfung in FuelHub/SupplementPanel. Die Seite empfiehlt nichts und nennt keine Dosis, sagt aber «Kann Ausdauer … verbessern». Die Quellen sind im Code als nicht nachgeprüft markiert.
- **Weitere Stellen:** src/data/supplements.ts:20; src/features/nutrition/FuelingPanels.tsx:554
- **Textschlüssel:** fueling.supplements.why; fueling.supplements.note; fueling.supplements.items.*
- **Folgen:** Neuer Schlüssel fueling.supplements.minor in 8 Sprachen; Prüffälle fuel*.spec für beide Alter. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Befund bestätigt. Ergänzt: der Koffein-Hinweis bei Hitze. Text gekürzt.

### L3. Kalorienumsatz für Minderjährige

`src/features/nutrition/NutritionScreen.tsx`, Zeile 58 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `const bmr = bmrMifflin({ weightKg: weight, heightCm: data.profile.heightCm, ageYears: ageFromBirthDate(data.profile.birthDate), sex: data.profile.sex })`
- **Änderung:** Entfällt unter 18: Kachel «Berechneter Umsatz», Formelzeile, PAL-Auswahl und Kachel «Beobachteter Umsatz» samt MetricMeta (NutritionScreen Zeilen 224–241). Die gegessene Menge bleibt. bmrMifflin liefert bei ageYears < 18 null. Im Bildschirm isMinor prüfen, sonst erscheint fälschlich «braucht Gewicht, Grösse …» (nutrition.reference.missing).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Unter 18 zeigt KYDON keinen Kalorienumsatz. Kinder und Jugendliche wachsen noch; Fragen zum Essen klärst du mit deinen Eltern und einer Ärztin oder einem Arzt.
- **Begründung:** Bestätigt: weder bmrMifflin noch der Bildschirm prüfen das Alter; ab Geburtsdatum erscheint auch für ein Kind eine Kalorienzahl mit «±10 %». Kein Beleg für diese Gruppe im Code. Der beobachtete Umsatz rechnet Gewichtsänderung mit einem festen kcal-Wert je kg um; bei Wachstum ist das ebenfalls unbelegt.
- **Weitere Stellen:** src/domain/nutrition.ts:90; src/domain/nutrition.ts:98; src/domain/nutrition.ts:110
- **Textschlüssel:** nutrition.reference.tdee; nutrition.reference.tdeeMeta; nutrition.reference.formula; nutrition.reference.observed
- **Folgen:** Neuer Schlüssel nutrition.reference.minor in 8 Sprachen. nutrition.spec, sportwissenschaft.spec und sportwissenschaft-r12.spec rechnen bmrMifflin; neuer Prüffall mit 17 Jahren, Altersraster in r12 prüfen. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt. Der Satz «Die Formel gilt für Erwachsene» steht nicht im Text, weil die Quelle in diesem Lauf nicht gelesen wurde.

### L4. Gewichtsband für Minderjährige

`src/features/nutrition/FuelingPanels.tsx`, Zeile 146 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `function WeightBandPanel({ day }: { day: string }) {`
- **Änderung:** WeightBandPanel: bei isMinor(data.profile.birthDate, localDay()) nur Titel und neuen Text zeigen, keine Felder und keine Lage im Band. In weightRateOutsideTarget (src/domain/fueling.ts:235 ff.) zuerst: if (isMinor(ctx.profile.birthDate, ctx.today)) return []. Gespeichertes Band nicht löschen. FUELING_VERSION erhöhen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Unter 18 gibt es kein Gewichtsband. Besprich Fragen zum Gewicht mit deinen Eltern und einer Ärztin oder einem Arzt.
- **Quelle:** titel: Patterns of weight cycling in youth Olympic combat sports: a systematic review; autoren: Lakicevic u. a.; jahr: 2022; doi: 10.1186/s40337-022-00595-w; fundstelle: «Practical recommendations and conclusions» (PMC9131524); was_sie_sagt: Unterstützt den dort zitierten Konsens der ACSM, Minderjährige vom Gewichtmachen abzuhalten, und fordert ein Verbot von Methoden über Austrocknung.; gruppe: jugendliche Kampfsportler; lizenz: CC BY 4.0; lizenz_beleg: Crossref: CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt: ein Kind kann bis −2 % je Woche eintragen; bei langsamerer Abnahme steht dort «Über deinem Band», nach zwei Wochen kommt ein Hinweis. Das drängt zum Abnehmen. Die freie Quelle stützt die Richtung für jugendlichen Kampfsport. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/domain/fueling.ts:240; src/features/nutrition/FuelingPanels.tsx:176; src/lib/store/schema.ts:1246
- **Textschlüssel:** fueling.weight.title; fueling.weight.why; fueling.weight.note; fueling.weight.position.above; hints.rule.weight_rate_outside_target.title
- **Folgen:** Neuer Schlüssel fueling.weight.minor in 8 Sprachen; Prüffall in fueling.spec. Keine Schemaversion, keine Änderung am Regelkontext.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt, mit Korrektur: das Geburtsdatum liegt schon im Regelkontext (insightEngine.ts, InsightContext.profile.birthDate); er muss nicht erweitert werden.

### L5. Gewichtsband bis −2 % je Woche ohne Warnung

`src/features/nutrition/FuelingPanels.tsx`, Zeile 177 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `min={-2}`
- **Änderung:** Eingabegrenzen und Schema lassen. Wenn band.minPctWeek < −1: Text unter den Feldern als Warnung (text-warning). Die Zahl als benannte Konstante in src/domain/fueling.ts ablegen, nicht aus der verstellbaren Cockpit-Einstellung lesen.
- **Neuer Wert:** -1
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Mehr als 1 % Abnahme je Woche ist viel. Sprich vorher mit Sportmedizin oder Ernährungsfachpersonal.
- **Kommentar im Code:** KYDON-Hausregel, eigene Setzung: 1 % je Woche wie der Vorgabewert weightChangePctWeek im Cockpit. Nur Warnung, keine Freigabe darunter.
- **Begründung:** Bestätigt: min/max ±2 und kein Hinweis. Die 1 % ist keine neue Zahl, sondern der Vorgabewert des Cockpits (domain/cockpit.ts:62). Sie sperrt nichts und erklärt weniger als 1 % nicht für unbedenklich.
- **Weitere Stellen:** src/features/nutrition/FuelingPanels.tsx:186; src/lib/store/schema.ts:1246
- **Textschlüssel:** fueling.weight.min; fueling.weight.note
- **Folgen:** Neuer Schlüssel fueling.weight.fastLoss in 8 Sprachen; ein Prüffall. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Bestätigt; eigene Setzung klar benannt.

### L6. Schwerer nach der Einheit: keine Warnung

`src/features/nutrition/FuelingPanels.tsx`, Zeile 132 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `{f.massLossPct != null && f.massLossPct > 2 && ' · ${t('fueling.sessions.lossAbove2')}'}`
- **Änderung:** In SessionFuelingPanel bei f.massLossPct < 0 «Massezunahme x %» statt «Masseverlust −x %» schreiben (zweiter Schlüssel neben fueling.sessions.sweat) und text-warning setzen. Den Warntext einmal unter der Liste zeigen, wenn die jüngste gewogene Einheit eine Zunahme hat, nicht an jeder alten Zeile.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Du bist in der Einheit schwerer geworden; trink nicht mehr als nötig. Bei Erbrechen, starkem Kopfschmerz oder Verwirrtheit wähle den Notruf.
- **Quelle:** titel: Exercise-Associated Hyponatremia: 2017 Update; autoren: Hew-Butler u. a.; jahr: 2017; doi: 10.3389/fmed.2017.00021; fundstelle: Abschnitt Vorbeugung, «monitoring of weight changes» (PMC5334560); was_sie_sagt: Während der Belastung soll niemand an Gewicht zunehmen. Eine Zunahme zeigt, dass mehr getrunken als verloren wurde; dann weniger trinken.; gruppe: Sporttreibende, vor allem lange Ausdauerbelastung; lizenz: CC BY 4.0; lizenz_beleg: Europe PMC: cc by, OpenAlex: cc-by (Crossref ohne Angabe); gelesen: teilweise
- **Begründung:** Bestätigt: nur > 2 % Verlust wird markiert; eine Zunahme erscheint als «Masseverlust −0,5 %». Die App nennt die Zunahme an zwei anderen Stellen selbst ein Warnzeichen. Kleidung oder Essen können sie auch erklären; der Text stellt darum keine Diagnose. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/domain/fueling.ts:149; src/domain/fueling.ts:151
- **Textschlüssel:** fueling.sessions.sweat; fueling.rule.hyponatremia; fueling.plan.fluidDuring
- **Folgen:** Zwei neue Schlüssel in 8 Sprachen; Prüffall in fueling.spec und an der Oberfläche. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt. Freie Quelle gefunden, aber nur eine Lesung, darum b statt a. Warntext einmal statt je Zeile.

### L7. Abbruchhinweise ohne Brustschmerz und Atemnot

`src/data/testProcedure.ts`, Zeile 103 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `de: 'Bei Schmerz, Schwindel oder wenn die Bewegung nicht mehr sauber gelingt: abbrechen. Ein abgebrochener Versuch wird nicht eingetragen.',`
- **Änderung:** Neuer i18n-Schlüssel prep.warningSigns, gezeigt in PreparationPanel im Feld «abort» (nach Zeile 76), wenn needsEffortConfirmation(test). Die Vorschriften in src/data nicht ändern. Damit steht er in TestRunScreen und TestDetailScreen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Brich sofort ab bei Brustschmerz, ungewöhnlicher Atemnot, Herzstolpern oder Ohnmachtsgefühl. Bei Ohnmacht oder wenn es nicht rasch nachlässt, wähle den Notruf.
- **Quelle:** titel: Pediatric exercise testing: Practical recommendations for indications, protocols, and interpretation (A narrative review); autoren: Sadatinejad und Zeinaloo; jahr: 2027; doi: 10.1016/j.ijcrp.2026.200737; fundstelle: Abschnitt 3.2 (Gegenanzeigen) und 3.6 (Abbruch) (PMC13850598); was_sie_sagt: Kein Belastungstest bei akutem fieberhaftem Infekt. Abbruch unter anderem bei ischämischem Brustschmerz, ausgeprägter Atemnot (dort mit Sättigungsabfall), Schwindel und Beinahe-Ohnmacht.; gruppe: Kinder 3–18 Jahre im klinischen Belastungslabor; Übersichtsarbeit, kein Konsens; lizenz: CC BY 4.0; lizenz_beleg: Crossref (vor): CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt: von allen Abbruchtexten nennt nur sjft Brustschmerz (testProcedureLibrary.ts:117); Atemnot nennt keiner. Die freie Quelle ist eine Übersicht zum klinischen Kindertest, passt also nicht genau. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/data/testProcedure.ts:137; src/data/testProcedure.ts:171; src/data/testProcedure.ts:205; src/data/testProcedure.ts:468; src/data/testProcedure.ts:1082; src/data/testProcedureLibrary.ts:117
- **Textschlüssel:** prep.abort
- **Folgen:** Ein Schlüssel in 8 Sprachen; Prüffall umbau-w3-vorbereitung.spec. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt. Ort geändert: nicht in procedureFor/withProtocolV1, denn src/data darf needsEffortConfirmation aus src/features nicht importieren.

### L8. Vor dem Maximaltest wird nicht nach Fieber gefragt

`src/i18n/de.extra.json`, Zeile 6616 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `"confirm": "Dieser Test geht an die Leistungsgrenze. Ich habe die Abbruchhinweise gelesen, fühle mich heute fit genug und höre bei Beschwerden auf.",`
- **Änderung:** prep.confirm nicht ändern. Neuer Schlüssel prep.notToday als eigene Zeile direkt über dem Häkchen im Block effort-gate (TestRunScreen ab Zeile 302). Das Häkchen bleibt die einzige Bestätigung; nichts davon wird gespeichert (sonst Gesundheitsangabe).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Teste nicht mit Fieber oder Infekt. Bei Herzleiden, in der Schwangerschaft oder nach ärztlichem Sportverbot kläre den Test vorher ärztlich ab.
- **Quelle:** titel: Sports, Myocarditis and COVID-19: Diagnostics, Prevention and Return-to-play Strategies; autoren: Schmidt u. a.; jahr: 2022; doi: 10.1055/a-1810-5314; fundstelle: Abschnitt «Preventive training breaks» (PMC9713464); was_sie_sagt: Expertenmeinung: Sport ganz aussetzen bei erhöhter Temperatur, Atemnot und anderen Beschwerden unterhalb des Halses oder im ganzen Körper.; gruppe: Sportlerinnen und Sportler; Übersichtsarbeit, kein Konsens; lizenz: CC BY 4.0; lizenz_beleg: Crossref (vor): CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt: Fieber, Infekt, Herzleiden und Schwangerschaft kommen vor keinem Test vor; «fit genug» fragt nicht danach. Zwei freie Quellen stützen «nicht bei Fieber» (Schmidt 2022 im Feld quelle, dazu Sadatinejad 2027, 10.1016/j.ijcrp.2026.200737, Abschnitt 3.2). Herzleiden und Schwangerschaft: ohne geprüften Beleg, vorsichtige Setzung. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/features/tests/TestRunScreen.tsx:159; src/features/tests/TestRunScreen.tsx:310; src/features/tests/preparation.ts:18
- **Textschlüssel:** prep.confirm; prep.suitabilityNote
- **Folgen:** Neuer Schlüssel in 8 Sprachen; Prüffälle nutzen effort-gate und bleiben gültig. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt. Eigene Zeile statt eines langen Häkchen-Texts.

### L9. Gruppentest, Kiosk und Stationsblatt ohne Sicherheitshinweis

`src/features/coach/GroupTestScreen.tsx`, Zeile 115 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `fehlt`
- **Änderung:** Bei needsEffortConfirmation(test) denselben Hinweis (neuer Schlüssel prep.groupWarning) zeigen: GroupTestScreen oben im Panel der Eingabeliste, KioskScreen über der Namensliste. Zusätzlich im Druckblatt StationSheet (TestDayDetailScreen, nach procedure.valid) den Hinweis und procedure.abort drucken. Kein Häkchen, keine Sperre (harte Regel 8).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Wer Fieber, einen Infekt oder Beschwerden hat, macht heute keinen Maximaltest. Bei Brustschmerz, Atemnot, Schwindel oder Schmerz sofort abbrechen.
- **Quelle:** titel: Pediatric exercise testing: Practical recommendations for indications, protocols, and interpretation (A narrative review); autoren: Sadatinejad und Zeinaloo; jahr: 2027; doi: 10.1016/j.ijcrp.2026.200737; fundstelle: Abschnitt 3.2 (Gegenanzeigen) und 3.6 (Abbruch) (PMC13850598); was_sie_sagt: Kein Belastungstest bei akutem fieberhaftem Infekt. Abbruch unter anderem bei ischämischem Brustschmerz, ausgeprägter Atemnot (dort mit Sättigungsabfall), Schwindel und Beinahe-Ohnmacht.; gruppe: Kinder 3–18 Jahre im klinischen Belastungslabor; Übersichtsarbeit, kein Konsens; lizenz: CC BY 4.0; lizenz_beleg: Crossref (vor): CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt: beide Bildschirme zeigen weder Vorbereitung noch Abbruchhinweise. Neu gefunden: das gedruckte Stationsblatt lässt die Abbruchhinweise ebenfalls weg (nur Versuche und Gültigkeit). (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/features/coach/KioskScreen.tsx:92; src/features/coach/TestDayDetailScreen.tsx:379; src/features/tests/preparation.ts:27
- **Folgen:** Schlüssel in 8 Sprachen; Prüffälle group-test, Kiosk, Testtag-Druck. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt und um das Stationsblatt erweitert.

### L10. Keine Hitzewarnung vor Ausdauertests

`src/features/tests/PreparationPanel.tsx`, Zeile 71 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `fehlt`
- **Änderung:** Neuer Schlüssel prep.heat im Feld «abort» von PreparationPanel, nur für Tests der Dimension Ausdauer und Ausbelastungstests im Freien. Keine Gradzahl. Die Testliste als kleine benannte Menge neben SUBMAXIMAL pflegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Verschiebe diesen Test bei grosser Hitze. Bei Verwirrtheit in der Hitze sofort abbrechen, kühlen und den Notruf wählen.
- **Quelle:** titel: Consensus Recommendations on Training and Competing in the Heat; autoren: Racinais u. a.; jahr: 2015; doi: 10.1007/s40279-015-0343-6; fundstelle: Tab. 2 und «Summary of the Main Recommendations for Event Organizers» (PMC4473280); was_sie_sagt: Feste Teilnahmegrenzen über Sportarten hinweg sind schwer festzulegen. Bei unerwartet grosser Hitze Teilnehmende warnen oder eine Absage erwägen; wer krank ist oder gerade einen Infekt hatte, hat ein erhöhtes Risiko.; gruppe: Sportveranstaltungen in Hitze (Konsens, Expertenmeinung); lizenz: CC BY 4.0; lizenz_beleg: Crossref: CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt: Hitze kommt nur als Vergleichsstörung (testProcedure.ts:478 und 763), in der Laufprognose und bei der Verpflegung vor. Der freie Konsens stützt Warnen und Verschieben und rät von einer festen Grenze für alle ab. Kühlen und Notruf bei Verwirrtheit: Vorsichtsregel, an dieser Quelle nicht belegt. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/data/testProcedure.ts:478; src/data/testProcedure.ts:763; src/data/fuelContext.ts:36
- **Folgen:** Schlüssel in 8 Sprachen; Prüffall Vorbereitung. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Bestätigt. Echter Konsens unter CC BY gefunden; trotzdem b, weil nur eine Lesung und Veranstaltungen statt Einzeltests.

### L11. WBGT: falsche ACSM-Grenze von 28 °C

`src/data/testProcedureLibrary.ts`, Zeile 1669 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `scoring: bi("°C WBGT. Quelldatei nennt >28 °C als in Registerbeschreibung erwähnte ACSM-bezogene Wettkampfverschiebungsgrenze; lokale Regeln haben Vorrang.", "°C WBGT. The source file names >28 °C as an ACSM-related threshold for postponing competition, mentioned in the register description; local rules take precedence."),`
- **Änderung:** In src/data/testProcedureLibrary.ts:1669 streichen: de ab «Quelldatei nennt … Wettkampfverschiebungsgrenze;», en entsprechend. Neu: «°C WBGT. Lokale Regeln haben Vorrang.» / «°C WBGT. Local rules take precedence.» Der englische Text ist Schlüssel in src/i18n/content/*.json: Eintrag in en.json (7446–7448) und in da, es, fr, nb, nl, sv (je Zeile 1863) mit ändern.
- **Begründung:** Die Zahl stammt nur aus einer Registerbeschreibung. Der freie Hitzekonsens (Racinais u. a. 2015, 10.1007/s40279-015-0343-6, Tab. 2) führt für die ACSM andere, höhere und nach Gruppe getrennte Grenzen auf; 28 °C steht dort für Tennispausen. Die Zuschreibung ist also wahrscheinlich falsch. Keine neue Grenze einsetzen: der Konsens rät von einer festen Grenze für alle ab.
- **Weitere Stellen:** src/features/observations/ObservationScreen.tsx:208; src/data/observations.ts:156; src/i18n/content/en.json:7446
- **Textschlüssel:** observation.keys.wbgt_c; observation.meaning.wbgt_c
- **Folgen:** 8 Sprachen (Inhaltsdateien), checkLocale. Kein Prüffall sucht den Wortlaut. Keine Schemaversion.
- **Schutz:** gleich: eine falsch zugeschriebene Zahl entfällt; der Hinweis auf lokale Regeln bleibt. Fachprüfung nötig, ob ein allgemeiner Hitzehinweis (L10) auch hier stehen soll.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Korrektur: Die Lesung hielt den Text für nicht sichtbar. Er ist sichtbar: ObservationScreen zeigt ihn über ProcedureContent unter /beobachtung, sobald WBGT gewählt ist.

### L12. Notfallzeile ohne Brustschmerz und Atemnot

`src/i18n/de.extra.json`, Zeile 1310 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `"safety": "Bei Ohnmacht, Verwirrtheit, anhaltendem Erbrechen, Herzrasen oder starken Schmerzen: ärztliche Hilfe — nicht diese App. Dieser Hinweis steht immer hier; die App liest deine Einträge nicht, um zu entscheiden, ob sie ihn zeigt."`
- **Änderung:** health.symptoms.safety in 8 Sprachen: «Brustschmerz, Atemnot» voranstellen und «ärztliche Hilfe» durch «Notruf oder ärztliche Hilfe» ersetzen. Sonst nichts.
- **Sichtbarer Text:** Bei Brustschmerz, Atemnot, Ohnmacht, Verwirrtheit, anhaltendem Erbrechen, Herzrasen oder starken Schmerzen: Notruf oder ärztliche Hilfe — nicht diese App. Dieser Hinweis steht immer hier; die App liest deine Einträge nicht, um zu entscheiden, ob sie ihn zeigt.
- **Quelle:** titel: Sudden Cardiac Death in Athletes: From the Basics to the Practical Work-Up; autoren: Kochi u. a.; jahr: 2021; doi: 10.3390/medicina57020168; fundstelle: Abschnitt zur Vorsorgeuntersuchung, AHA-Liste (PMC7918885); was_sie_sagt: Nennt Brustschmerz, Ohnmacht und Atemnot als Herz-Beschwerden, nach denen gefragt werden soll.; gruppe: Sportlerinnen und Sportler; Übersichtsarbeit; lizenz: CC BY 4.0; lizenz_beleg: Crossref (vor): CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt (DailyPanels, symptom-safety). Zwei wichtige Warnzeichen fehlen. Die Zeile sehen nur Erwachsene mit Gesundheitsbereich und Einwilligung für Symptome, darum mittel. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/features/health/DailyPanels.tsx:76
- **Textschlüssel:** health.symptoms.safety
- **Folgen:** Ein Schlüssel in 8 Sprachen; Prüffälle health/gesundheit auf Wortlaut prüfen.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt. Ausnahme vom Textmuster: kein Vorsatz «nicht wissenschaftlich geprüft», weil das eine bestehende Notfallzeile abschwächen würde.

### L13. Trainingsregeln beachten das Lebensalter nicht

`src/data/trainingRules.ts`, Zeile 104 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `'Läufe bis 10 Sekunden, Pause bis 60 Sekunden; Alter 14 bis 35 Jahre, 2 bis 12 Wochen.',`
- **Änderung:** EvidenceRule um ageRange?: [number, number] ergänzen (rst_30m: [14, 35]); RuleQuery um ageYears. Bekanntes Alter ausserhalb: Regel nicht wählbar. Unbekanntes Alter: wie heute, die Grenze steht als Text da. max_strength_80 nicht sperren, aber bei isMinor den Text an der Einheit zeigen (PlanPreviewScreen, SessionWhy). Alter durchreichen in trainingPlan.ts:165, planFit.ts:94, planFile.ts:281 und ihren Aufrufern (PlanPreviewScreen, PlanTemplatesScreen, usePlanReader).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Unter 18 nur mit fachkundiger Aufsicht und sauberer Technik trainieren. Keine Maximalversuche allein.
- **Begründung:** Bestätigt: eligibleRules prüft nur Trainingsjahre; die eigene Altersangabe der Regel steht nur als Text (limit0). Beide Regeln sind ungeprüft und nur in der Vorschau sichtbar, darum mittel. Keine neue Zahl: 14–35 steht schon in der Regel.
- **Weitere Stellen:** src/domain/trainingRules.ts:32; src/data/trainingRules.ts:115; src/domain/trainingPlan.ts:165; src/domain/planFit.ts:94; src/domain/planFile.ts:281
- **Textschlüssel:** plan.rules.rst_30m.limit0; plan.rules.max_strength_80.title
- **Folgen:** Prüffälle zum Regelregister, zu Plan und Vorlagen; Text in 8 Sprachen. Bestehende Pläne bleiben. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Bestätigt; planFile.ts als weitere Stelle ergänzt.

### L14. Volljährig ab 18 (Einwilligung, Messsperre)

`src/domain/consent.ts`, Zeile 26 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const ADULT_AGE = 18`
- **Änderung:** Beibehalten, keine Codeänderung.
- **Begründung:** 18 ist die vorsichtige Grenze. Ohne Geburtsdatum wird gewarnt, nicht gesperrt; das ist eine begründete, im Code dokumentierte Abwägung.
- **Weitere Stellen:** src/domain/consent.ts:74; src/domain/communityCohort.ts:108; src/features/coach/GroupTestScreen.tsx:115; src/features/coach/KioskScreen.tsx:92; src/features/tests/TestRunScreen.tsx:175
- **Textschlüssel:** consent.needsGuardian; consent.noBirthDate; consent.warn; consent.blocked
- **Folgen:** keine
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt: Sperre nur bei bekanntem Alter unter 18 ohne Einwilligung, sonst Warnung (consent.ts:74–87). Kein Handlungsbedarf; der vorgeschlagene Kommentar steht sinngemäss schon in der Datei.

### L15. Unter 18 keine Pulsfreigabe

`src/domain/minor.ts`, Zeile 12 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `return age < 18`
- **Änderung:** Beibehalten, keine Codeänderung. isMinor für L2, L3, L4 und L13 wiederverwenden.
- **Begründung:** Bestätigt; die Entscheidung des Inhabers steht als Kommentar in der Datei. Ohne Geburtsdatum liefert isMinor false; das ist dort bewusst so festgehalten.
- **Weitere Stellen:** src/features/plan/AssignmentShares.tsx:22; src/features/plan/PlanOffersPanel.tsx:34
- **Textschlüssel:** offers.minor
- **Folgen:** keine
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt, kein Handlungsbedarf.

### L16. Mindestalter 16 für Einwilligungen

`src/features/shared/SensitiveConsent.tsx`, Zeile 82 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `<span>{t('sensitiveConsent.age')}</span>`
- **Änderung:** Zahl nicht ändern, nichts lockern. Entscheidung abwarten.
- **Begründung:** 16 ist die höchste Altersgrenze aus Art. 8 DSGVO, laut Kommentar im Code. Am Gesetzestext habe ich das in diesem Auftrag nicht geprüft. Es ist eine Selbstangabe ohne Prüfung.
- **Weitere Stellen:** src/features/shared/SensitiveConsent.tsx:137; src/features/shared/AiConsent.tsx:49; src/lib/sensitiveConsent.ts:67
- **Textschlüssel:** aiConsent.age; sensitiveConsent.age; sensitiveConsent.ageNeeded
- **Folgen:** keine
- **Schutz:** gleich
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Bestätigt; offen in docs/offen.md:550. Rechtslage hier nicht geprüft.

### L17. Kein VO2max-Schätzwert unter 8 Jahren

`src/lib/metrics/endurance.ts`, Zeile 44 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const LEGER_MIN_AGE = 8`
- **Änderung:** Beibehalten, keine Codeänderung.
- **Begründung:** Unter 8 Jahren gibt es keine Zahl. Das ist die vorsichtige Seite ausserhalb der Stichprobe.
- **Weitere Stellen:** src/lib/metrics/endurance.ts:46; src/lib/metrics/endurance.ts:67
- **Folgen:** keine
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt: unter 8 Jahren oder ohne Alter kommt null. Der Kommentar im Code erklärt es bereits samt Quelle (hier nicht neu gelesen).

### L18. Kein Gewichtmachen unter 18, keine Anleitung

`src/i18n/de.extra.json`, Zeile 2297 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `"body": "Wiegen, Gewichtsabnahme und Abkochen gehören in die Hand von Sportmedizin und Ernährungsfachpersonal, bei unter 18-Jährigen nicht als akute Maßnahme. KYDON rechnet dazu nichts und gibt keine Anleitung — auch keinen Zeitplan nach dem Wiegen. Zum Nachlesen:"`
- **Änderung:** Beibehalten, keine Änderung.
- **Quelle:** titel: Patterns of weight cycling in youth Olympic combat sports: a systematic review; autoren: Lakicevic u. a.; jahr: 2022; doi: 10.1186/s40337-022-00595-w; fundstelle: «Practical recommendations and conclusions» (PMC9131524); was_sie_sagt: Unterstützt den dort zitierten Konsens der ACSM, Minderjährige vom Gewichtmachen abzuhalten, und fordert ein Verbot von Methoden über Austrocknung.; gruppe: jugendliche Kampfsportler; lizenz: CC BY 4.0; lizenz_beleg: Crossref: CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt; der Satz schützt und rechnet nichts. Die freie Quelle stützt die Richtung. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/features/nutrition/FuelingPanels.tsx:293; src/data/fuelRules.ts:240
- **Textschlüssel:** fueling.weightClass.title; fueling.weightClass.body
- **Folgen:** keine
- **Schutz:** gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt, kein Handlungsbedarf.

### L19. Schmerzsperre fehlt auf dem zweiten Gerät

`src/domain/sensitiveData.ts`, Zeile 83 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `completions: b.completions.map((c) => ({ ...c, avgHr: null, maxHr: null, pain: false })),`
- **Änderung:** Schmerzmarke weiterhin nicht ohne Einwilligung senden. Wenn readSensitiveConsent().state nicht «granted» ist, den neuen Text zeigen: in AdjustPanel und OwnAdjustPanel immer über Vorschlag und Wunsch, im SetLogger beim Hinweis «Last steigern». reviewFeedback darf dann keinen automatischen Vorschlag +10 machen: ein Parameter painKnown (false ohne Einwilligung) macht aus too_easy «kein Vorschlag». Ein eigener Wunsch bleibt möglich, mit dem Text darüber. Der Einwilligungstext bleibt unverändert.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Schmerzmeldungen von anderen Geräten sind hier nicht sichtbar. Steigere nicht, wenn du in den letzten 14 Tagen Schmerzen hattest.
- **Kommentar im Code:** pain: false heisst nach dem Abgleich ohne Einwilligung «unbekannt», nicht «kein Schmerz». Steigerungssperren dürfen sich darauf nicht verlassen.
- **Begründung:** Bestätigt und mit dem echten Code nachgerechnet: Auf Gerät 1 sperrt die Schmerzmeldung (Vorschlag −10, +10 gesperrt). Nach dem Abgleich ohne Einwilligung steht auf Gerät 2 pain=false; dieselben Rückmeldungen ergeben dort den Vorschlag +10, die Sperre ist offen, progressionBlockers ist leer. Gerät 1 behält seine Marke. Die App sagt aber «Schmerzen … (dann wird nichts gesteigert)»; dieses Versprechen gilt nur auf dem Gerät der Meldung. Dasselbe trifft ein neues Gerät und einen Trainer, der den Bestand ohne Einwilligung sieht.
- **Weitere Stellen:** src/domain/documentMerge.ts:102; src/domain/adaptation.ts:46; src/domain/adaptation.ts:86; src/domain/ownAdaptation.ts:155; src/domain/progression.ts:80; src/features/library/AdjustPanel.tsx:22; src/features/plan/OwnAdjustPanel.tsx:23; src/features/plan/SetLogger.tsx:491
- **Textschlüssel:** adapt.pain; adapt.review.pain; adapt.blocked; sensitiveConsent.without
- **Folgen:** Neuer Schlüssel adapt.painUnknown in 8 Sprachen. Prüffälle: sensitiveConsent.spec, Anpassung, Fortschritt (Zwei-Geräte-Fall). Keine Schemaversion. Eine auf Gerät 2 angenommene Steigerung kann über den Plan auch auf Gerät 1 ankommen; nicht im Browser geprüft.
- **Schutz:** schützt mehr, ohne Gesundheitsangaben zu senden. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Neuer Eintrag aus dem Endurteil; in der Lesung nicht enthalten.

## 6. Grenzen für «besser» und «schlechter», Unsicherheitsangaben

### 4. Meldung «e1RM unverändert» (Plateau)

`src/domain/cockpit.ts`, Zeile 144 · **(c) streichen**

- **Heute im Code:** `if (block.verdict === 'unchanged') {`
- **Änderung:** 1) cockpit.ts: Schleife Zeile 141–147 und 'plateau' aus SignalKey (73) entfernen, dazu die dann ungenutzten Importe blockCompare und exerciseSummary, das Feld exerciseKey am Signal und den ungenutzten Parameter workouts (oder ihn mit _ behalten). 2) insightEngine.ts: Regel strengthPlateau und ihren Eintrag in der Liste (516) entfernen. 3) Sonderfälle 'plateau' in CockpitScreen.tsx:53–55 und :131 sowie 'strength_plateau' in InsightCard.tsx:132–135 entfernen. 4) Vier Texte löschen. 5) DECISION_TRIGGERS 'plateau' im Schema und cockpit.triggers.plateau behalten: Gespeicherte Entscheidungen tragen den Anlass, und er bleibt von Hand wählbar. 6) Der Vergleich in den Bestwerten bleibt und folgt nr 14.
- **Begründung:** «Kein erkennbarer Unterschied» ist mit der ehrlichen Schwelle aus nr 14 der Normalfall und kein Befund. Bei einem echten Zuwachs von 2,5 % steht er trotzdem in 73 bis 92 % der Fälle da (eigene Simulation simulation/b1_sim.ts, Ergebnis b1_ergebnis.txt; Annahmen: Normalverteilung, unabhängige Messungen, 20 000 Durchläufe je Fall, Streuung angenommen statt gemessen). Eine Plateau-Meldung daraus wäre meist falsch. Heute (1 %) meldet sie auch bei echtem Zuwachs von 2,5 % noch in 8 bis 22 % der Fälle «unverändert». Dieselbe Schwelle für Blockvergleich und Plateau heisst darum: Vergleich ja, Meldung nein.
- **Weitere Stellen:** src/domain/cockpit.ts:73; src/domain/cockpit.ts:141-147; src/domain/insightEngine.ts:452-476; src/domain/insightEngine.ts:516; src/features/insights/InsightCard.tsx:132-135; src/features/cockpit/CockpitScreen.tsx:53-55; src/features/cockpit/CockpitScreen.tsx:131; src/lib/store/schema.ts:1160 (bleibt); docs/offen.md:43
- **Textschlüssel:** cockpit.signals.plateau (löschen); hints.rule.strength_plateau.title (löschen); hints.rule.strength_plateau.body (löschen); hints.why.e1rm_flat_two_blocks (löschen); cockpit.triggers.plateau (bleibt)
- **Folgen:** Kein Prüffall erwartet Signal oder Regel (gesucht; der Prototyp ohne beides brachte keinen neuen Fehler ausser denen aus nr 14). Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (eine Beschreibung ohne Vorgabe entfällt). Fachprüfung nötig, falls je wieder eine Plateau-Regel kommt.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: c, gleich. Offen war nur, ob «within_noise» die Meldung weitertragen darf: nein, siehe Simulation.

### 6. Vorbehalt «aus vielen Wiederholungen geschätzt»

`src/domain/dataQuality.ts`, Zeile 73 · **(c) streichen**

- **Heute im Code:** `if (reps != null && reps > 10) {`
- **Änderung:** Bedingung ersetzen durch: if (reps != null && reps > 10 && isEstimatedMax(result)). isEstimatedMax gibt es schon in protocolMatch.ts, dataQuality.ts importiert bereits aus dieser Datei. Es entfällt der Vorbehalt bei Tests, deren Ergebnis die Wiederholungszahl selbst ist. Die Zahl 10 bleibt.
- **Kommentar im Code:** // Nur wo aus Last und Wiederholungen ein 1RM gerechnet wird. Bei Klimmzügen ist die Zahl selbst das Ergebnis. 10: Festlegung von KYDON.
- **Begründung:** Der Hinweis «1RM geschätzt» erscheint heute mit 20 Wiederholungen bei 18 Tests, die gar kein 1RM schätzen (alle Katalogtests durchgerechnet: Klimmzüge, Dips, Burpees, Wurf- und Schlagtests u. a.), danach bei keinem. Folge heute: Gültige Ergebnisse fallen aus Bestwert- und Rückgangsregel heraus und der Test wird erneut empfohlen. Eingaben für 1RM-Tests enden bei 10 oder weniger; die Regel wirkt dort nur noch bei übernommenen Daten.
- **Weitere Stellen:** src/domain/protocolMatch.ts:64 (isEstimatedMax); src/domain/insightEngine.ts:266; src/domain/insightEngine.ts:308; src/domain/nextTest.ts:177
- **Textschlüssel:** quality.estimatedFromManyReps (bleibt)
- **Folgen:** Neue Prüffälle: Klimmzüge 25 → kein Vorbehalt; Kniebeuge-1RM mit 12 Wiederholungen → Vorbehalt bleibt (beides am Prototyp gesehen). Bestehende Prüffälle blieben gleich. Keine Texte, keine Daten, keine Schemaversion.
- **Schutz:** schützt mehr: Ein echter Rückgang bei diesen 18 Tests wird nicht mehr übergangen.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: c. Statt einer neuen Bedingung wird die vorhandene Funktion isEstimatedMax benutzt.

### 7. Vergleich nur unter gleichen Vorgaben

`src/domain/durability.ts`, Zeile 119 · **(c) streichen**

- **Heute im Code:** `const valid = comparableByProtocol(results)`
- **Änderung:** Es entfallen Urteile über Messungen mit verschiedenen Vorgaben. 1) durability.ts: nach dem Qualitätsfilter je Kennung in [...DURABILITY_SOURCES, 'run_5k'] comparableResults(good, slug) aus change.ts verwenden, zusammenführen, nach Datum sortieren. comparableByProtocol davor bleibt. 2) protocolMatch.ts:44: combat_rounds: ['roundSeconds', 'restSeconds']. 3) protocolKey: bei combat_rounds die Zahl der ausgefüllten Runden (round1Actions bis round5Actions) mit aufnehmen. 4) hyroxBreakdown: sims aus comparableResults(results, 'hyrox_simulation') bilden und frühere Messungen mit assessQuality 'questionable' weglassen. Die jüngste Simulation bleibt immer sichtbar; ist sie selbst fraglich, gibt es kein Urteil. 5) Satz im gemeinsamen Text (nr 41) und in sportAnalysis.hyrox.method (nr 208): «Verglichen werden nur Messungen mit gleichen Vorgaben.»
- **Kommentar im Code:** // Andere Vorgaben sind eine andere Messung (Regel wie in change.ts). Bei Runden zählen auch Pause und Rundenzahl.
- **Begründung:** Die App trennt Vorgaben sonst überall, hier nicht. Mit kürzerer Pause oder fünf statt drei Runden sinkt die letzte Runde, ohne dass sich die Person verändert hat. Keine neue Zahl.
- **Weitere Stellen:** src/domain/raceSim.ts:86-93; src/domain/protocolMatch.ts:44; src/domain/protocolMatch.ts:87-99; src/domain/groupStats.ts:49
- **Textschlüssel:** durability.method; sportAnalysis.hyrox.method
- **Folgen:** Prototyp: Wechsel von Pause oder Rundenzahl beginnt eine neue Reihe, kein bestehender Prüffall fällt dadurch. protocolKey wird nur gerechnet, nicht gespeichert. Punkt 2 und 3 trennen auch den normalen Vergleich der Kampfrunden (gewollt); Runden ohne Pausenangabe bilden eine eigene Reihe. Neue Prüffälle: andere Pause, andere Rundenzahl, abgebrochene HYROX-Simulation. Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (keine Verschlechterung aus geänderten Vorgaben)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: b mit Text, Lesung b: c. Gewählt c, weil ein falscher Vergleich entfällt und keine Regel ohne Quelle bleibt. Rundenzahl gehört in protocolKey statt in einen Sonderfilter, dann stimmt auch der Einzelvergleich.

### 9. HYROX-Station «langsamer als sonst»

`src/domain/raceSim.ts`, Zeile 109 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `detectablePct = round1(Math.max(3, own))`
- **Änderung:** 1) Ab sechs vergleichbaren Simulationen: Bezug sind alle ausser den beiden jüngsten (mindestens 4). «slower» nur, wenn BEIDE jüngsten Simulationen über Median + Grenze liegen, «faster» nur, wenn beide darunter liegen. Grenze unverändert max(3 %, detectionLimit(ownScatter(frühere in % des Medians), Anzahl)); mit Rundungstoleranz 1e-9 und ungerundet vergleichen. 2) Unter sechs Simulationen: Bezug für die Zahl wie heute alle früheren, Urteil bleibt 'within_noise' («ohne Urteil»). 3) priorSims ist die Zahl der Simulationen im Bezug. 4) Hinweisregel: beide Simulationen als Beleg (evidence); RACE_SIM_VERSION auf 1.1.0. 5) Texte: verdict.slower «in beiden jüngsten Simulationen langsamer, als deine Streuung erklärt (ab {{detectable}} %)», faster entsprechend; hints…body «In der jüngsten Simulation {{delta}} % über deinem eigenen Median, auch die davor lag darüber. Erkennbar ist eine Veränderung ab {{detectable}} %.»; hints.why «Beide jüngsten Simulationen liegen über der Grenze für diese Station.»; hyrox.method wie sichtbarer_text plus nr 208.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ein Urteil gibt es ab sechs Simulationen und nur, wenn die beiden jüngsten auf dieselbe Seite abweichen. Die Abweichung muss grösser sein als deine übliche Schwankung und mindestens 3 % betragen.
- **Kommentar im Code:** // 3 %: Festlegung von KYDON, keine Quelle. Zwei Simulationen, weil bei acht Stationen sonst fast jede fünfte Auswertung falsch «langsamer» meldet.
- **Begründung:** Fehlalarm = mindestens eine von acht Stationen «langsamer» ohne echte Veränderung. Heute: 0 % bei 0,5 % Schwankung je Station, 1 bis 2 % bei 1 %, 12 bis 16 % bei 2 %, 15 bis 19 % ab 3 %. Heute ohne die 3 %: immer 14 bis 19 %. Neu (zwei Läufe, mindestens 3 %): 0 bis 2,9 %. Über die Simulationen 6 bis 12 hinweg meldet die heutige Regel in 71 % der Fälle mindestens einmal falsch, die neue in 13 %. Eine echte Verlangsamung um 20 % in beiden Läufen findet sie in 83 %, um 10 % in 30 % der Fälle (eigene Simulation simulation/b1_sim.ts, Ergebnis b1_ergebnis.txt; Annahmen: Normalverteilung, unabhängige Messungen, 20 000 Durchläufe je Fall, Streuung angenommen statt gemessen). Auch mit gemeinsamer Tagesform (2,1 %) und schweren Ausreissern (1,9 %) bleibt sie tief. Wird jemand stetig langsamer, meldet sie häufiger (15 %), das ist gewollt. Wie stark Stationen wirklich schwanken, ist nicht veröffentlicht: Die freie Suche fand keine Wiederholungsstudie. Die 3 % bleiben, weil sie Fehlalarme bei ruhigen Stationen auf 0 drücken und bei gleichbleibenden Zeiten (Streuung 0) die einzige Grenze sind.
- **Weitere Stellen:** src/domain/raceSim.ts:38; src/domain/raceSim.ts:94-111; src/domain/raceSim.ts:117; src/domain/raceSim.ts:199-223; src/features/sport/SportAnalysisScreen.tsx:118; docs/offen.md:43
- **Textschlüssel:** sportAnalysis.hyrox.method; sportAnalysis.verdict.slower; sportAnalysis.verdict.faster; hints.rule.hyrox_station_slower.body; hints.why.station_beyond_own_noise
- **Folgen:** tests/raceSim.spec.ts:96 anpassen: 178/182/180/181 plus EINE 215 → kein Urteil; plus 214 und 215 → sledPush «slower» und ein Hinweis (am Prototyp gesehen). Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr vor falschen Hinweisen; ein echter Rückgang wird einen Lauf später gemeldet. Kein Einfluss auf Trainingsvorgaben. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: zwei bestätigende Läufe. Sie wollten die 3 % streichen (Lesung b: c) und auf das Mittel wechseln. Entschieden: 3 % und Median bleiben, denn das Mittel bringt nichts Messbares und ohne die 3 % steigen die Fehlalarme bei ruhigen Stationen von 0 auf 1 bis 3 %. Ein Mindestschritt von 1 s ist neben 3 % überflüssig. Keine Zahl aus dem HYROX-Regelwerk benutzt.

### 10. Judotest SJFT: Bänder der Quelle als App-Stufe

`src/domain/referenceSelection.ts`, Zeile 55 · **(c) streichen**

- **Heute im Code:** `return RATING_LEVELS[Math.round(((steps - rankFromBest) / steps) * (RATING_LEVELS.length - 1))]`
- **Änderung:** Es entfällt die Umrechnung der Bänder in «Schwach» bis «Elite»; gezeigt wird nur der Bandname der Quelle. 1) ratingFromBand samt Kommentar und beide Re-Exporte löschen; candidateOf (393) liefert bei Bändern level null. 2) Neuer RatingGap 'source_band', gesetzt wenn primary vorhanden und primary.level null ist; basis bleibt 'band'. 3) Neuer Text rating.gap.source_band. 4) Wo heute die Stufe steht, bei basis 'band' den Bandnamen zeigen statt «—»: ReportScreen:389, AssessmentSummaryScreen:133, OnePagerScreen:177, TestCard:114, SportScreen:154, TestDetailScreen:221. 5) ResultScreen: bei basis 'band' rating.basisBand plus rating.gap.source_band zeigen; die Stufenleiter und rating.caveat (Standardabweichungen) dort weglassen; ebenso die Leiter in TestDetailScreen:229. Frühere Einordnung (191) auch ohne Stufe mit dem Band zeigen. 6) BenchmarkRow: bei Bändern keine Stufe, der Bandname steht dort schon.
- **Sichtbarer Text:** Die Quelle teilt in eigene Bänder ein. KYDON rechnet sie nicht in eine Stufe um.
- **Kommentar im Code:** // Bänder einer Quelle sind keine App-Stufen: andere Grenzen. Nur den Bandnamen zeigen.
- **Begründung:** Am Original gelesen (Sterkowicz-Przybycień, Fukuda, Franchini 2019, doi 10.3390/sports7080194, PMC6723689, CC BY 4.0 laut Artikel): Excellent = beste 5 %, Good = nächste 15 %, Regular = mittlere 60 %, Poor = nächste 15 %, Very poor = schwächste 5 %. Die App-Stufen trennen bei den Perzentilen 15,9 / 50 / 84,1 / 97,7. «Regular» (20 bis 80) reicht über Durchschnitt und Gut, «Good» (80 bis 95) über Gut und Sehr gut, «Excellent» (ab 95) über Sehr gut und Elite, «Poor» (5 bis 20) über Schwach und Durchschnitt. Nur «Very poor» liegt ganz in einer Stufe. Heute heisst die Mitte der Gruppe «Gut» und die besten 5 % heissen «Elite»: zu günstig. Eine ehrliche Eins-zu-eins-Zuordnung gibt es nicht. Die vier hinterlegten Tabellen (Würfe und Index, Junioren und Senioren) stimmen mit Tabelle 3 überein und bleiben. Betroffen ist heute nur der SJFT; die anderen Bandtabellen (SWFT, sieben Bänder) sind gesperrt.
- **Weitere Stellen:** src/domain/referenceSelection.ts:37-56; src/domain/referenceSelection.ts:173 (RatingGap); src/domain/referenceSelection.ts:393; src/domain/referenceSelection.ts:443-460 (gap); src/domain/rating.ts:47; src/features/shared/BenchmarkRow.tsx:5; src/features/shared/BenchmarkRow.tsx:56; src/features/diagnostics/ResultScreen.tsx:191-200; src/features/diagnostics/ResultScreen.tsx:247-261; src/features/tests/TestDetailScreen.tsx:221-233; src/features/report/ReportScreen.tsx:389; src/features/report/OnePagerScreen.tsx:177; src/features/assessments/AssessmentSummaryScreen.tsx:133; src/features/shared/TestCard.tsx:114; src/features/diagnostics/SportScreen.tsx:154; src/features/diagnostics/TargetAndShare.tsx:105
- **Textschlüssel:** rating.gap.source_band (neu); rating.basisBand; rating.caveat
- **Folgen:** Am Prototyp fallen genau diese Prüffälle und sind anzupassen: rating.spec.ts:83, umbau-auswahl.spec.ts:50 und :190 (Richtung über den Bandindex prüfen), umbau-referenzen.spec.ts:37 (Judo-Würfe: Bandindex statt Stufe), umbau-refint.spec.ts:210, umbau-d5.spec.ts:236, bewertungsengine.spec.ts:267, :301 (erlauben: primary ohne Stufe nur mit Grund source_band) und :710. Dazu die Bildschirmfälle umbau-d5.spec.ts:271 (Bandname statt Stufe im Bericht). Gespeicherter Referenzstempel bleibt gültig, REFERENCE_VERSION bleibt (Werte unverändert). Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (keine zu günstige Stufe); Vergleich und Werte bleiben sichtbar
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: c. Lesung b wollte einen eigenen Bandtext; übernommen als kurzer Grund. Der Bandname bleibt englisch wie in der Quelle.

### 14. Blockvergleich e1RM: Schwelle 1 %

`src/domain/training.ts`, Zeile 178 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const BLOCK_THRESHOLD = 0.01`
- **Änderung:** 1) BLOCK_THRESHOLD streichen. 2) Je Block und Trainingstag nur den besten e1RM zählen (Map Tag → Wert), den früheren Block vor ownScatter nach Tag sortieren. 3) Früherer Block unter MIN_POINTS_FOR_ERROR (4, change.ts) Trainingstagen oder jüngster Block unter BLOCK_MIN_SESSIONS (2) Tagen → 'insufficient' (die Anzeige blendet das schon aus). 4) Grenze = detectionLimit(ownScatter(prev), prev.length, previous / 30, cur.length); previous / 30 ist eine Wiederholung nach Epley. Liegt |current − previous| nicht darüber (Toleranz 1e-9) → 'within_noise', sonst 'up'/'down'. 5) BlockVerdict 'unchanged' → 'within_noise'. Text: «letzte 4 Wochen: kein Unterschied zu den 4 davor, der über deine übliche Schwankung hinausgeht». up/down unverändert. 6) formulaRegistry e1rm_block_compare: Formel «Mittel der besten e1RM je Trainingstag, 28 gegen 28 Tage davor; Unterschied erst über der eigenen Nachweisgrenze (change.ts), mindestens eine Wiederholung», 1 % und die Notiz dazu streichen, source bleibt 'provisional'. 7) nr 4 entfernt die Plateau-Meldung; damit gibt es nur noch diese eine Schwelle.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Reserve (RIR) zählt als Wiederholungen. Verglichen werden die letzten 4 Wochen mit den 4 davor, ab vier Trainingstagen im früheren Block; ein Unterschied gilt erst über deiner üblichen Schwankung.
- **Kommentar im Code:** // Gleiche Regel wie change.ts: eigene Streuung, mindestens eine Wiederholung (Epley: 1/30). Tage statt Einheiten, damit zwei Einheiten am selben Tag nicht doppelt zählen.
- **Begründung:** Ohne echte Veränderung meldet die 1-%-Grenze in 31 bis 74 % der Fälle «über» oder «unter». Die neue Regel meldet in 0,2 bis 3,4 % falsch, bei Tagesform, die über mehrere Tage anhält, in 6 bis 9 %. Ein echter Zuwachs von 5 % wird bei 12 Tagen je Block in 69 bis 95 % der Fälle erkannt, bei 4 Tagen nur in 18 bis 36 % (eigene Simulation simulation/b1_sim.ts, Ergebnis b1_ergebnis.txt; Annahmen: Normalverteilung, unabhängige Messungen, 20 000 Durchläufe je Fall, Streuung angenommen statt gemessen); zusätzlich angenommen: Kniebeuge 100 kg × 5, RIR auf ganze Zahlen geschätzt. Der Mindestschritt senkt Fehlalarme bei anhaltender Tagesform und ist die einzige Grenze, wenn alle früheren Tage gleich sind. CLAUDE.md verlangt genau diesen Massstab (Regel 7).
- **Weitere Stellen:** src/domain/training.ts:175; src/domain/training.ts:181; src/domain/training.ts:196-219; src/features/training/TrainingScreen.tsx:57; src/features/training/TrainingScreen.tsx:87; src/features/training/TrainingScreen.tsx:200-204; src/domain/formulaRegistry.ts:279-285
- **Textschlüssel:** training.best.block.unchanged (ersetzen durch within_noise); training.best.why (gemeinsam mit nr 238 und 239)
- **Folgen:** Am Prototyp fallen genau: training.spec.ts:63 (je Block 2 Tage → jetzt «insufficient»; auf 4 frühere Tage erweitern: gleich → within_noise, 110 statt 100 kg → up), r11Performance.spec.ts:46 und r11-langzeit.spec.ts:685 (Vergleichsrechnung nachführen). sportwissenschaft.spec.ts:306 bleibt (provisional). Zusammen mit nr 4, 238, 239 umsetzen; sichtbarer_text ersetzt den Text aus nr 239, damit das Kennzeichen nur einmal steht. Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr vor falschen Aussagen; reine Beschreibung, keine Trainingsvorgabe. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a wollte judgeDifference um valueCount erweitern, Lesung b detectionLimit direkt: Letzteres, weil es valueCount schon kann und change.ts unberührt bleibt. Lesung b wollte unter 4 Tagen beide Mittel zeigen: nein, ausblenden wie heute.

### 38. Verfügbarkeit: Entwarnungstext für Trainer

`src/domain/availability.ts`, Zeile 62 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const AVAILABILITY_DROP_POINTS = 15`
- **Änderung:** Zahlen und Rechnung unverändert (3, 15, 45). 1) steady ersetzen durch sichtbarer_text. 2) declining berichtigen: «{{name}}: {{latest}} nach zuvor {{baseline}}, {{drop}} Punkte unter der eigenen Linie. Auch der Termin davor lag darunter.» (heute klingt es, als hätten beide Termine diesen Abstand). availabilityIntro bleibt («keine Freigabe, keine Sperre»).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Zurzeit kein Hinweis auf einen deutlichen Abfall. Das ist keine Entwarnung: Kleinere oder einmalige Abfälle und Personen mit weniger als drei Einschätzungen meldet die Regel nicht.
- **Kommentar im Code:** // 3 Einschätzungen, 15 Punkte, 45 Tage: Festlegung von KYDON, keine Quelle. Kein Hinweis heisst nicht «alles in Ordnung».
- **Begründung:** Der heutige Satz «Niemand liegt zurzeit unter seiner eigenen Linie» ist falsch: Er steht auch da, wenn jemand 14 Punkte darunter liegt oder nur ein Termin tief war, und schliesst Personen ohne genug Einschätzungen mit ein. Die Regel übersieht viel: Einen echten Abfall um 15 Punkte an zwei Terminen meldet sie in 13 bis 46 %, um 25 Punkte in 39 bis 95 % der Fälle. Ohne Veränderung meldet sie in 0,3 bis 11 %, je nach Schwankung der Person (eigene Simulation simulation/b1_sim.ts, Ergebnis b1_ergebnis.txt; Annahmen: Normalverteilung, unabhängige Messungen, 20 000 Durchläufe je Fall, Streuung angenommen statt gemessen); Schwankung 5, 10 und 15 Punkte angenommen. Eine andere Zahl wäre ebenso unbelegt.
- **Weitere Stellen:** src/domain/availability.ts:60; src/domain/availability.ts:64; src/domain/availability.ts:103; src/features/coach/CoachSignals.tsx:43-55
- **Textschlüssel:** coachDash.signals.steady; coachDash.signals.declining
- **Folgen:** tests/coachSignals.spec.ts prüft nur die Rechnung, bleibt gültig. Kein Prüffall nennt den alten Satz (gesucht). Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (falsche Entwarnung entfällt); Zahlen gleich. Keine Freigabe, keine Sperre. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b, Zahlen behalten. Text gekürzt; falscher Text bei declining zusätzlich berichtigt.

### 41. Ermüdungsresistenz: Untergrenze 3 Prozentpunkte

`src/domain/durability.ts`, Zeile 39 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const DURABILITY_MIN_CHANGE_PP = 3`
- **Änderung:** 1) Die 3 behalten, dazu ein Zählschritt für gezählte Werte: detectable = max(3, zählschritt, detectionLimit(...) ?? 0). zählschritt = grösste Änderung des Erhalts am jüngsten Punkt, wenn erster oder letzter Wert um 1 höher oder tiefer wäre; nur für Wiederholungen, Aktionen und Würfe (Rate vorher mit 15 bzw. 30 s in Würfe zurückrechnen). Für Watt und Zeiten 0, dort ist der Schritt immer kleiner als 3 Punkte. Vergleich mit Toleranz 1e-9 wie change.ts. Vorlage: simulation/b1_prototyp.diff (countStepPp). 2) Median und «beide jüngsten Werte» bleiben. 3) DURABILITY_VERSION 1.1.0. 4) Hinweistext durability_improved: zweiter Teil wie bei worsened «erkennbar ist eine Veränderung ab {{detectable}} Prozentpunkten» (heute behauptet er, die Zahl komme immer aus der Streuung). 5) formulaRegistry: Untergrenze und Zählschritt als Festlegung nennen, HYROX und Runden ergänzen. 6) durability.method, ganzer neuer Text (ersetzt den heutigen, Kennzeichen nur einmal; gilt für nr 7, 41, 42, 43, 44, 152): «Ermüdungszirkel: Satz 4 zu Satz 1. Wiederholter Sprint: letzter zu höchstem Sprint. SJFT: Wurfrate der Serie C zu Serie A. Brick über 5 km: frische 5-km-Pace (höchstens 56 Tage davor) zur Laufpace nach dem Rad. HYROX: Läufe 1–2 zu Läufen 7–8. Runden: letzte zur ersten, ab drei Runden. Verglichen werden nur Messungen mit gleichen Vorgaben. KYDON-Regel, nicht wissenschaftlich geprüft: Der Erhalt aus so wenigen Werten ist grob und hat keine Norm. Eine Veränderung zählt erst, wenn die beiden jüngsten Werte weiter vom Median deiner früheren Werte abweichen, als deine Schwankung erklärt: mindestens 3 Prozentpunkte und mehr, als eine Wiederholung, ein Wurf oder eine Aktion ausmacht.»
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Eine Veränderung zählt erst, wenn die beiden jüngsten Werte weiter vom Median deiner früheren Werte abweichen, als deine Schwankung erklärt. Nötig sind mindestens 3 Prozentpunkte und mehr, als eine Wiederholung, ein Wurf oder eine Aktion ausmacht.
- **Kommentar im Code:** // 3 Prozentpunkte: Festlegung von KYDON, keine Quelle. Behalten, weil sie Fehlhinweise bei ruhigen Reihen verhindert und kaum echte Rückgänge verdeckt.
- **Begründung:** Behalten macht weniger falsche Hinweise. Falscher Rückgang bei ruhigen Reihen (Rad 1 %, HYROX-Läufe 0,7 % Schwankung): mit 3 Punkten 0,0 %, ohne 0,2 bis 0,4 %. Bei stärker schwankenden Reihen gleich (0,1 bis 0,4 %), weil dort die eigene Streuung entscheidet. Kosten: Ein echter Rückgang um 5 Punkte wird bei ruhigen Reihen um 0,3 bis 4 Punkte seltener erkannt, um 10 Punkte gleich gut. Der Zählschritt senkt beim SJFT falsche Urteile je Auswertung von zusammen 1,0 auf 0,1 % (eigene Simulation simulation/b1_sim.ts, Ergebnis b1_ergebnis.txt; Annahmen: Normalverteilung, unabhängige Messungen, 20 000 Durchläufe je Fall, Streuung angenommen statt gemessen). Unterschiede unter 0,3 Punkten sind Zufall. Ehrliche Grenze: Bei wenig genauen Reihen erkennt die Regel echte Rückgänge selten (−10 Punkte: 2 bis 23 %).
- **Weitere Stellen:** src/domain/durability.ts:206-213; src/domain/formulaRegistry.ts:119-124; src/features/load/DurabilityPanel.tsx:54; tests/durability.spec.ts:110
- **Textschlüssel:** durability.method; hints.rule.durability_improved.body
- **Folgen:** tests/durability.spec.ts bleibt gültig, auch Zeile 110 (Prototyp). Neue Prüffälle siehe nr 44. Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr vor falschen Hinweisen, sonst gleich; steuert nichts
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: 3 streichen, Zählschritt und Mittel einführen (a: b, b: c). Entschieden: 3 behalten UND Zählschritt; Median behalten, das Mittel ändert die Raten nicht messbar.

### 42. Koppellauf: Bezug auf frischen 5-km-Lauf

`src/domain/durability.ts`, Zeile 43 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const BRICK_FRESH_MAX_DAYS = 56`
- **Änderung:** 56 Tage behalten. Einen Punkt nur rechnen, wenn v.runDistanceM === 5000 ist; sonst keiner (die Laufpace steht weiter am Ergebnis). Bezugsläufe run_5k nach nr 7 nur mit gleichem Verfahren. Text: Brick-Satz im gemeinsamen durability.method (nr 41).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Der Brick-Vergleich gilt nur bei 5 km Lauf nach dem Rad. Bezug ist dein frischer 5-km-Lauf aus den 56 Tagen davor.
- **Kommentar im Code:** // 56 Tage: Festlegung von KYDON, keine Quelle. Nur 5 km gegen 5 km, sonst misst der Quotient auch die Strecke.
- **Begründung:** Die Laufstrecke ist frei von 1 bis 21,1 km wählbar. Über 10 km ist die Pace auch ohne Ermüdung langsamer als über 5 km; der Erhalt wäre dann falsch tief. Das ist eine Folge der eigenen Definition, keine neue Zahl. Zur Haltbarkeit eines 5-km-Bezugs fand niemand eine Quelle.
- **Weitere Stellen:** src/domain/durability.ts:157-169; src/data/testCatalogSportSpecific.ts:685
- **Textschlüssel:** durability.method; durability.empty
- **Folgen:** Prüffall durability.spec.ts:77–84 nutzt 5000 m und bleibt. Neuer Prüffall: 10 000 m → kein Punkt (am Prototyp gesehen). Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (kein falscher Rückgang wegen anderer Strecke); 56 Tage gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Umsetzung in beiden Lesungen gleich, a: b, b: c. Gewählt b, weil die ungeprüften 56 Tage bleiben und benannt werden.

### 43. Erhalt aus zwei Einzelwerten (Zirkel, Sprint)

`src/domain/durability.ts`, Zeile 130 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `p = point(r, num(v.repsSet1), num(v.repsSet4), 'reps', r.testSlug)`
- **Änderung:** Rechnung unverändert. Kennzeichen im gemeinsamen durability.method (nr 41): «Der Erhalt aus so wenigen Werten ist grob und hat keine Norm.» Im Formelregister ergänzen: Quotienten aus zwei Einzelwerten schwanken stark, Urteil nur gegen die eigene Streuung.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Der Erhalt aus nur zwei Werten ist grob und schwankt von Mal zu Mal. Es gibt dafür keine Norm.
- **Kommentar im Code:** // Erster gegen letzten Wert: Festlegung von KYDON, nie ohne eigene Streuung beurteilen.
- **Begründung:** Kein belegter Messfehler für genau diese Quotienten. Die Simulation zeigt die Folge: Bei 1 Wiederholung Schwankung je Satz (20 zu 15) erkennt die App einen echten Rückgang um 10 Punkte nur in 6 bis 9 % der Fälle, meldet aber auch kaum falsch (0,2 bis 0,4 %).
- **Weitere Stellen:** src/domain/durability.ts:133; src/domain/formulaRegistry.ts:119-124
- **Textschlüssel:** durability.method
- **Folgen:** Kein Prüffall betroffen. Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (nur ehrlicher Text)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b, Rechnung lassen. Texte zusammengelegt.

### 44. SJFT: ein einzelner Wurf darf nicht entscheiden

`src/domain/durability.ts`, Zeile 138 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `p = point(r, a == null ? null : a / 15, c == null ? null : c / 30, 'throws_per_s', r.testSlug)`
- **Änderung:** Rechnung unverändert. Untergrenze durch den Zählschritt aus nr 41. Text im gemeinsamen durability.method (nr 41).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Beim SJFT vergleicht KYDON die Wurfrate der letzten Serie mit der ersten. Ein einzelner Wurf macht viel aus und zählt allein nicht als Veränderung.
- **Kommentar im Code:** // Wenige ganze Würfe: Einer in Serie A ändert den Erhalt um etwa 12 bis 17 Punkte. Festlegung von KYDON.
- **Begründung:** Heute kann ein Wurf entscheiden: viermal 6 und 10 Würfe, dann zweimal 7 und 10 ergibt 83,3 gegen 71,4 %, also «schlechter», denn die Streuung ist 0 und es gelten nur 3 Punkte. Am Prototyp mit Zählschritt (11,9): kein Urteil. Drei Würfe weniger in Serie C bleiben ein Rückgang.
- **Weitere Stellen:** src/domain/durability.ts:135-139; src/domain/durability.ts:206
- **Textschlüssel:** durability.method
- **Folgen:** Neue Prüffälle: 4 × (6, 10) und 2 × (7, 10) → within_noise; 4 × (6, 10) und 2 × (6, 7) → worsened (beide am Prototyp gesehen). Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr vor falschen Hinweisen
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b, gleich; hängt an nr 41.

### 152. Was als Anfang und Ende zählt (HYROX, Runden)

`src/domain/durability.ts`, Zeile 154 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `if (rounds.length >= 3) p = point(r, rounds[0], rounds[rounds.length - 1], 'actions', r.testSlug)`
- **Änderung:** Werte unverändert. durability.method nennt heute weder HYROX noch Runden; der gemeinsame Text aus nr 41 ergänzt beide.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: HYROX vergleicht die Läufe 1–2 mit den Läufen 7–8. Bei Runden zählt die letzte gegen die erste, ab drei Runden.
- **Kommentar im Code:** // Mindestens 3 Runden und je 2 Läufe: Festlegung von KYDON, reine Beschreibung.
- **Begründung:** Keine Quelle, aber nur eine Beschreibung ohne Vorgabe. Zahlen behalten.
- **Weitere Stellen:** src/domain/durability.ts:142-143; src/domain/raceSim.ts:118-119; src/domain/raceSim.ts:154
- **Textschlüssel:** durability.method
- **Folgen:** Kein Prüffall betroffen. Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b, gleich.

### 153. Hinweise: «gute Belastbarkeit»

`src/domain/durability.ts`, Zeile 246 · **(c) streichen**

- **Heute im Code:** `confidence: series.points.length >= 8 ? 0.8 : 0.6,`
- **Änderung:** Die Angabe «gute/mittlere Belastbarkeit» entfällt an allen Hinweisen. Umsetzung einmal, zusammen mit nr 177 (C5): InsightCard.tsx:62 löschen, confidenceLabel aus insightEngine.ts (Zeilen 11, 127, 580) entfernen. Hier nur zusätzlich den Kommentar an durability.ts:246 und raceSim.ts:192 und :218. confidence (Reihenfolge) und cooldownDays 28 (Wiederholsperre) bleiben. «Datenmenge: hoch/mittel/gering» steht nur in MetricMeta (nr 190).
- **Kommentar im Code:** // Nur für die Reihenfolge der Hinweise: Festlegung von KYDON, keine Wahrscheinlichkeit, nicht anzeigen. 28 Tage: Wiederholsperre.
- **Begründung:** Selbst im Code geprüft: Die Zahl ist bei vielen Regeln fest gesetzt (1 bei fälligen Entscheiden, 0,9, 0,7, 0,6) und hat nichts mit einer geprüften Sicherheit zu tun. Bei der HYROX-Station steht heute «gute Belastbarkeit», sobald sechs frühere Simulationen da sind; gerade dann sind 17 bis 19 % der Auswertungen falsch, mehr als mit weniger Daten (15 bis 16 %, Schwankung ab 3 %) (eigene Simulation simulation/b1_sim.ts, Ergebnis b1_ergebnis.txt; Annahmen: Normalverteilung, unabhängige Messungen, 20 000 Durchläufe je Fall, Streuung angenommen statt gemessen). Bei der Ermüdungsresistenz sinkt die Rate mit mehr Punkten kaum (0,4 auf 0,2 %).
- **Weitere Stellen:** src/domain/durability.ts:230; src/domain/raceSim.ts:178; src/domain/raceSim.ts:192; src/domain/raceSim.ts:206; src/domain/raceSim.ts:218; src/domain/insightEngine.ts:11; src/domain/insightEngine.ts:127; src/domain/insightEngine.ts:580; src/features/insights/InsightCard.tsx:62
- **Textschlüssel:** metric.confidence.* (bleiben für MetricMeta, Wortlaut nach nr 190)
- **Folgen:** Kein Prüffall nennt confidenceLabel an Hinweisen (gesucht); am Prototyp ohne die Zeile kein neuer Fehler. Keine Sprachänderung aus diesem Eintrag, keine Daten.
- **Schutz:** schützt mehr (keine falsche Sicherheit); Reihenfolge und Sperre gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: weg bei fünf Regeln, Lesung b: behalten mit Erklärung. Abgleich mit nr 177 (C5): ganz entfernen. Nach eigener Prüfung übernommen, denn dieselbe Schwäche haben alle Hinweisregeln; ein Sonderfeld für fünf Regeln wäre mehr Code.

### 208. Sportanalyse: Lauf- und Rundenabfall

`src/domain/raceSim.ts`, Zeile 154 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `if (rounds.length < 3) return null`
- **Änderung:** Werte unverändert. 1) sportAnalysis.hyrox.method neu, ganzer Text (mit nr 7 und 9, Kennzeichen nur einmal): «Der Laufabfall vergleicht die Läufe 7–8 mit den Läufen 1–2. Verglichen werden nur Simulationen mit gleichen Vorgaben. KYDON-Regel, nicht wissenschaftlich geprüft: Ein Urteil gibt es ab sechs Simulationen und nur, wenn die beiden jüngsten auf dieselbe Seite abweichen. Die Abweichung muss grösser sein als deine übliche Schwankung und mindestens 3 % betragen (beim Laufabfall 3 Prozentpunkte).» 2) Neuer Schlüssel sportAnalysis.combat.method, als kleiner Absatz unten im Kasten der Kampfsport-Runden (dort steht heute keine Regel): sichtbarer_text.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Der Rundenabfall vergleicht die letzte Runde mit der ersten, ab drei Runden. Ein Urteil gibt es ab sechs Messungen mit gleichen Vorgaben.
- **Kommentar im Code:** // Mindestens 3 Runden und je 2 Läufe: Festlegung von KYDON, gleich wie in durability.ts.
- **Begründung:** Keine Quelle, aber nur eine Beschreibung. In der Sportanalyse erscheint durability.method nicht, darum braucht es den Satz dort. Sechs Messungen folgen aus vier früheren und zwei jüngsten Werten im Code.
- **Weitere Stellen:** src/domain/raceSim.ts:118-119; src/features/sport/SportAnalysisScreen.tsx:146
- **Textschlüssel:** sportAnalysis.hyrox.method; sportAnalysis.combat.method (neu)
- **Folgen:** Kein Prüffall betroffen; der neue Schlüssel muss in allen Sprachen stehen. Alle 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b, gleiche Aussage. Lesung a wollte den Satz an combat.empty hängen; der verschwindet mit der ersten Messung, darum eigener Schlüssel.

### 39. Hantel: Messfehler beim Tempoverlust

`src/domain/barPath.ts`, Zeile 1336 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `return 0.02 + 1.96 * Math.sqrt(scale * scale + timing * timing + noise * noise)`
- **Änderung:** 1) In compare() (Zeile ~1668) die feste 1,96 durch z ersetzen: const z = lossZ(measuredReps.length - 1); bandPct = best === r ? 0 : 100 * z * Math.hypot(relOnly(best), relOnly(r)) * (r.meanVelocity / best.meanVelocity). 2) lossZ(m) = Normalquantil von 1 − 0,025/m, m mindestens 1. Dafür die vorhandene Funktion probit aus src/domain/biomech/measure.ts nach src/domain/studentT.ts verschieben und von beiden Stellen nutzen, nicht neu schreiben. Prüfwerte: m=1 1,960; 2 2,241; 3 2,394; 4 2,498; 7 2,690; 9 2,773. 3) velocityErrRel95 samt 1,96, Sockel 0,02 und relOnly NICHT ändern: relOnly rechnet mit derselben 1,96 zurück. 4) BAR_PATH_ANALYSIS_VERSION auf 1.2.0. 5) Sichtbaren Text als neuen Schlüssel unter der Verlustzeile zeigen (8 Sprachen).
- **Neuer Wert:** z = Φ⁻¹(1 − 0,025/(n − 1)) statt 1,96; n = Zahl gemessener Wiederholungen
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Das Fehlerband wird breiter, je mehr Wiederholungen verglichen werden. Es ist eine Untergrenze.
- **Kommentar im Code:** /** Vergleich gegen die schnellste von n Wiederholungen: Die schnellste ist ausgewählt, darum Bonferroni über n − 1. Eigene Setzung. Der Sockel von 2 % ist hier bewusst nicht enthalten (gemeinsamer Fehler kürzt sich im Verhältnis); er wäre keine Korrektur für die Auswahl. */
- **Begründung:** Selbst nachgerechnet (b2_tempo.py; Annahmen: alle Wiederholungen gleich schnell, unabhängige normalverteilte Fehler von 3 %, Band kennt die wahre Streuung): Die letzte Wiederholung gilt mit 1,96 fälschlich als langsamer in 3,0 % (n=2), 5,4 % (n=3), 8,9 % (n=5), 14,9 % (n=10), 22 % (n=20). Mit Bonferroni überall höchstens 3 %. change.ts lässt höchstens 5 % zu. Der 2-%-Sockel allein genügt nicht (n=10 6 %, n=20 10 %). Gegenprobe an der echten Kette (b2_hantelkette.ts, 32 saubere künstliche Videos mit je 8 gleich schnellen Wiederholungen): mit 1,96 kein Fehlalarm, das Band ist dort viel breiter als die Streuung. Das sagt nichts über echte Videos; die Korrektur ist Vorsicht, kein nachgewiesener Fehler.
- **Weitere Stellen:** src/domain/barPath.ts:1660; src/domain/barPath.ts:1665; src/domain/barPath.ts:1857; src/domain/biomech/measure.ts:49; src/features/motion/BarPathScreen.tsx:380; src/features/motion/MotionEntryList.tsx:73
- **Textschlüssel:** barPath.result.loss; barPath.result.lossBand; barPath.result.lossNoise; barPath.result.approx; motionLog.bar.loss; motionLog.bar.lossNoise
- **Folgen:** Kleine Verluste werden seltener gemeldet: bei n=10 und 3 % Streuung wird ein echter Verlust von 10 % noch in 63 statt 87 % erkannt, ab 20 % praktisch immer. Die Liste je Wiederholung («≈») nutzt dieselbe Funktion; dort bleibt die Rate «irgendeine Zeile falsch» höher (Simulation ~21 % statt ~68 % bei n=10). Prüffälle barPath, vorzeichen, storeSchema48/49, motionRecord, r12Performance laufen lassen; neuen Fall mit gleich schnellen Wiederholungen ergänzen. Alte Einträge behalten Wert und Version 1.1.0.
- **Schutz:** höher (seltener falsche Aussage «langsamer»)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Lesung a: Lücke beim Sockel; Lesung b: Bonferroni. Entscheid: Bonferroni; Sockel nur im Kommentar erklärt.

### 47. Laufanalyse von vorn: Fehler durch schräge Kamera

`src/domain/gaitProfile.ts`, Zeile 88 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const FRONTAL_PERSPECTIVE_SHARE = 1 / Math.cos((33 * Math.PI) / 180) - 1`
- **Änderung:** 1) export const FRONTAL_PERSPECTIVE_SHARE = 0.9 / 0.65 - 1. 2) gaitProfile bekommt zusätzlich shoulderRatio (wie hipRatio). Zeile ~279: Beckenwert auch weglassen (off('view','pelvicObliquity')), wenn shoulderRatio endlich und < FRONTAL_SHOULDER_RATIO ist. RunAnalysisScreen.tsx:242 und :249 geben ev.detected.shoulderRatio mit. Der Grund: Wer «von vorn» selbst wählt, umgeht heute die Ansichtsprüfung, dann ist die Drehung unbegrenzt. 3) Text gait.pelvic.sub kürzen auf «Bildwinkel der Hüftlinie, mittlere Bewegung über {{n}} Doppelschritte.» und den sichtbaren Text anfügen (8 Sprachen). 4) Kommentare in gaitView.ts:17–25 und gaitProfile.ts anpassen («33°» gilt nur für ein Verhältnis von 0,78). 5) GAIT_ANALYSIS_VERSION erhöhen (gemeinsam mit nr 48).
- **Neuer Wert:** 0,385 statt 0,192; dazu Sperre bei shoulderRatio < 0,65
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Eine schräge Kamera macht den Winkel zu gross. Dafür rechnen wir bis zu 39 % Fehler ein.
- **Kommentar im Code:** /** Eigene Setzung: Schulterbreite/Rumpflänge bis 0,9; ab 0,65 im Bild gilt die Ansicht als frontal, die Vergrösserung ist dann höchstens 0,9/0,65 − 1. Nicht an Posenpunkten geprüft. */
- **Begründung:** 19 % gelten nur bei einem Verhältnis Schulter/Rumpf von rund 0,78. Breitere Schultern erlauben mehr Drehung, bevor die Ansicht als schräg gilt. Am freien Datensatz ANSUR II (US-Heer 2012, 4082 Männer, 1986 Frauen; b2_schulter.py) selbst gerechnet: Mittel 0,77 und 0,75, 95. Perzentil 0,87 und 0,84; 36 % liegen über 0,78, nur 1,1 % über 0,9. 0,9 ist also eine vorsichtige Wahl. Kein «a»: ANSUR misst Knochenpunkte (Akromion, Trochanter), die App Punkte einer Posenerkennung, und Soldaten sind nicht alle Läufer. Das Original Drillis/Contini wurde nicht gelesen.
- **Weitere Stellen:** src/domain/gaitProfile.ts:279; src/domain/gaitProfile.ts:285; src/domain/gaitView.ts:17; src/domain/gaitView.ts:38; src/features/motion/RunAnalysisScreen.tsx:242; src/features/motion/RunAnalysisScreen.tsx:249; src/features/motion/GaitResult.tsx:189; tests/gaitPro.spec.ts:474
- **Textschlüssel:** gait.pelvic.sub
- **Folgen:** Band der Beckenbewegung wird breiter; bei selbst gewählter, aber schräger Ansicht erscheint kein Wert. tests/gaitPro.spec.ts:474 rechnet mit der Konstante und passt weiter; neuer Fall für shoulderRatio unter 0,65. Gespeicherte Werte bleiben.
- **Schutz:** höher (breiteres Band, zusätzliche Sperre)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** 19 % (heute) gegen 38,5 %. Entscheid: 38,5 % mit 0,9 als eigener Setzung, am freien Datensatz auf Plausibilität geprüft; Sperre ist eigener Zusatz.

### 48. Laufanalyse: Fehlerband bei unruhigem Video

`src/domain/gaitSynthetic.ts`, Zeile 97 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `noisePx: 3,`
- **Änderung:** noisePx 3 in den Vorgaben des Kunstläufers bleibt. 1) errorBandForVideo (~615) und errorBandFrontal (~709): Ist factor oder noiseRel nicht endlich oder factor ≤ 0, oder ist noiseRel/factor > 25, den zweiten Lauf NICHT rechnen und alle Bandwerte (auch kin, section95, stepAsym95, stepSd95Ms, toeOff95Pct, pelvic95) als NaN zurückgeben, noisePx NaN, found/expected 0. Die Untergrenze 0,3 bleibt (sie macht das Band breiter). 2) Ebenso kein Band, wenn dropShare > 0,6, lowVisShare > 0,6 oder jitter > 0,45 gemessen wurde; das Feld conditions behält die gekappten Werte. 3) gait.ts gaitReport: neuer Grund 'no_band'. Jede Kennzahl ohne endliches Band wird { shown: false, reason: 'no_band' } (cadence, contactTime, footStrike, stepLength). In Zeile ~1037 den Ersatz «Number.isFinite(band.strikeMean95) ? band.strikeMean95 : 0» durch band.strikeMean95 ersetzen; ist band.strikeStep95 nicht endlich, ebenfalls kein Fussaufsatz. 4) GaitResult: gait.video.bandText/bandFrontal nur bei endlichem noisePx zeigen, sonst den sichtbaren Text. 5) GAIT_ANALYSIS_VERSION auf 1.2.0; tests/gaitPro.spec.ts:81 anpassen.
- **Neuer Wert:** über 25 px oder ohne Rauschwert: kein Band, kein Messwert (statt Rechnung mit 25 bzw. 3 px)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Bei zu unruhigen Bildpunkten zeigen wir keinen Wert. Das Fehlerband wäre sonst zu schmal.
- **Kommentar im Code:** /** Ausserhalb des nachgebildeten Bereichs (über 25 px) oder ohne Rauschwert gibt es kein Band, also keinen Wert. 25 px ist eine eigene Setzung. Nie ersatzweise mit 25 oder 3 px rechnen: das Band würde zu schmal. */
- **Begründung:** Selbst nachgerechnet mit der Messkette der App (b2_laufrauschen.ts; künstlicher Läufer, 60 B/s, je 24 Läufe): Bei 50 px wahrem Rauschen beträgt der Fehler der Schrittfrequenz 5,2, das gekappte Band aber 2,0 Schritte/min; bei 75 px 39 gegen 2,0. Beim Fussaufsatz 208° gegen 93°. Ohne Rauschwert rechnet die App mit 3 px (Frequenz ±0,7, Aufsatz ±5,8°), also dem besten Fall.
- **Weitere Stellen:** src/domain/gaitSynthetic.ts:615; src/domain/gaitSynthetic.ts:644; src/domain/gaitSynthetic.ts:709; src/domain/gait.ts:1035; src/domain/gait.ts:1065; src/features/motion/GaitResult.tsx:254; src/features/motion/RunAnalysisScreen.tsx:141
- **Textschlüssel:** gait.omit.no_band; gait.video.bandText; gait.video.bandFrontal
- **Folgen:** Sehr unruhige Videos ergeben keinen Wert mehr; Text gait.omit.no_band gibt es schon. gaitProfile behandelt NaN bereits als no_band, Abschnitte ohne endliches Band entfallen bereits. Speichern bleibt gültig (nicht gezeigte Werte sind null). Prüffälle: gaitPro.spec.ts:57–66 (gekappte conditions bleiben; Bandwerte dort dann NaN), :312, :396, gait.spec.ts:177, r12BandWorker.spec.ts:116; neu: noiseRel NaN und 0,3. Schon bei 10 px lag der Fehler in der Simulation bis etwa 17 % über dem Band; das Band bleibt eine Untergrenze.
- **Schutz:** höher (im Zweifel kein Wert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesungen b mit verschiedener Tiefe. Entscheid: Kern aus Lesung a (kein Band statt Kappung); Punkte 2 und 3 sind eigener Zusatz.

### 50. Analyse: «gut belegt» nach Zahl der Messungen

`src/domain/insights.ts`, Zeile 60 · **(c) streichen**

- **Heute im Code:** `if (measurements >= 3) return 'strong'`
- **Änderung:** Entfällt: die Wörter «gut belegt» und «eingeschränkt belegt». 1) insights.evidence.strong/.moderate nicht mehr anzeigen (InsightsPanel.tsx:127, :160; ReportScreen.tsx:467, :477, :574); bei Befunden bleibt «n Messungen» (insights.basedOn). Trennzeichen davor mit entfernen. 2) insights.evidence.weak bleibt als Warnung, neuer Wortlaut «bisher nur eine Messung». 3) InsightsPanel.tsx:187: emphasis.confidence.high/medium nicht mehr anzeigen; low bleibt als Warnung «bisher wenig Messungen». Ungenutzte Schlüssel in 8 Sprachen löschen. 4) insights.findingsMethod: Satz «Ab 10 Punkten Abstand wird sie hier genannt.» durch den sichtbaren Text ersetzen. 5) InsightCard: nichts hier; die Zeile entfällt mit nr 177 (C5). Codewerte strong/moderate/weak bleiben für die Reihenfolge.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Eine Achse wird ab 10 Punkten Abstand zu den übrigen genannt.
- **Kommentar im Code:** /** Nur Datenmenge, keine Belegstärke; nicht als «belegt» anzeigen. AXIS_GAP_THRESHOLD ist eine eigene Setzung und nicht gegen den Messfehler geprüft. */
- **Begründung:** Drei Messungen belegen allein nichts. src/domain/change.ts sagt dasselbe und urteilt erst ab fünf Messungen und gegen die eigene Streuung. Bei vier Empfehlungsarten steht «strong» fest im Code, ganz ohne Messungszahl.
- **Weitere Stellen:** src/domain/insights.ts:49; src/features/analysis/InsightsPanel.tsx:127; src/features/analysis/InsightsPanel.tsx:160; src/features/analysis/InsightsPanel.tsx:187; src/features/report/ReportScreen.tsx:467; src/features/report/ReportScreen.tsx:477; src/features/report/ReportScreen.tsx:574; tests/insights.spec.ts:252
- **Textschlüssel:** insights.evidence.*; emphasis.confidence.*; insights.findingsMethod
- **Folgen:** tests/insights.spec.ts:252 sucht «gut belegt|eingeschränkt belegt|schwach belegt» und muss auf die Messungszahl umgestellt werden; :74 prüft den Codewert und bleibt. checkLocale in 8 Sprachen.
- **Schutz:** gleich (Warnung bei nur einer Messung bleibt)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a streicht alles, Lesung b behält die Warnung. Entscheid: Lob weg, Warnung bleibt. Mit nr 177 (C5) abgestimmt und im Code geprüft.

### 51. Abstand bis zum nächsten Test

`src/domain/insights.ts`, Zeile 351 · **(c) streichen**

- **Heute im Code:** `export const DEFAULT_RETEST_INTERVAL_DAYS = 90`
- **Änderung:** Entfällt: die Behauptung, der Abstand sei so gewählt, dass eine Veränderung grösser als die Messstreuung entstehen kann. insights.nextBasis.last_assessment neu (8 Sprachen): «{{days}} Tage nach der letzten abgeschlossenen Diagnostik. Der Abstand ist eine Voreinstellung dieser App, keine Vorgabe aus der Literatur.» Im Kommentar ~346–349 denselben Halbsatz streichen. 90 und 120 Tage bleiben.
- **Kommentar im Code:** /** Voreinstellung dieser App, keine Quelle. Ob sich in 90 Tagen etwas über den Messfehler hinaus ändert, ist nicht geprüft. */
- **Begründung:** Niemand hat 90 Tage gegen die Messstreuung gerechnet. Nach change.ts hängt die Schwelle von der eigenen Streuung ab, nicht von der Zeit.
- **Weitere Stellen:** src/domain/insights.ts:164; src/features/analysis/InsightsPanel.tsx:76; src/domain/nextTest.ts:69
- **Textschlüssel:** insights.nextBasis.last_assessment
- **Folgen:** tests/insights.spec.ts:254 sucht «Voreinstellung dieser App» und passt weiter. nextTest.ts:69 nutzt 42 Tage für einen anderen Zweck; nicht vereinheitlichen ohne Produktentscheid.
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Kein Unterschied in der Sache.

### 62. Laufen: «belegt durch deine Daten» beim Fortschritt

`src/domain/runFinding.ts`, Zeile 82 · **(c) streichen**

- **Heute im Code:** `basis: m.paceAtHr.runsInBand >= 10 ? 'evidenced' : 'hint',`
- **Änderung:** Entfällt: die Marke «Belegt durch deine Daten» beim Befund progress. Zeile 82 wird: basis: 'hint',. An runs.finding.progress.text anfügen (8 Sprachen): «Ob das mehr ist als deine normale Schwankung, ist nicht geprüft.» Schwellen (10 s/km, 6 Läufe) bleiben, sie bremsen nur.
- **Neuer Wert:** 'hint'
- **Kommentar im Code:** // Immer Hinweis: 10 s/km und die Zahl der Läufe sind eigene Setzungen, nicht gegen die eigene Streuung geprüft (change.ts).
- **Begründung:** Zehn Läufe belegen allein keinen Fortschritt. Hausregel 7 verlangt den Vergleich mit dem Messfehler; hier werden zwei Mediane ohne Band verglichen.
- **Weitere Stellen:** src/domain/runFinding.ts:24; src/domain/runFinding.ts:72; src/features/runs/RunsDashboard.tsx:78
- **Textschlüssel:** runs.dash.basis.evidenced; runs.finding.progress.text
- **Folgen:** tests/runsDashboard.spec.ts:53 und :80 lassen beide Werte zu. Andere Befundarten bleiben unverändert. Später: Urteil über change.ts.
- **Schutz:** höher (vorsichtigere Aussage)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Kein Unterschied in der Sache.

### 123. Bewegungsmerkmale: ab wann kein Wert mehr

`src/domain/biomech/catalog.ts`, Zeile 121 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const MAX_U: Record<FeatureValue['unit'], number> = { deg: 12, rel: 0.15, ratio: 0.25, s: 0.25 }`
- **Änderung:** Werte behalten, nur den Kommentar darüber (Zeilen 115–120) ersetzen.
- **Kommentar im Code:** /** Eigene Anzeigegrenzen für alle vier Einheiten: darüber kein Wert. Anlass für 12°: Wade 2023 (Sprunggelenk beim Gehen); kein Beleg für eine allgemeine Grenze. */
- **Begründung:** Die Grenze unterdrückt nur unsichere Werte. Eine Quelle für genau diese Verwendung gibt es nicht.
- **Weitere Stellen:** src/domain/biomech/catalog.ts:165; src/domain/biomech/collector.ts:116; src/domain/biomech/collector.ts:166
- **Folgen:** Keine Rechenänderung, keine Prüffälle betroffen.
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Kein Unterschied.

### 130. Kamera: Vergleich mit dem Satzbeginn

`src/domain/biomech/observations.ts`, Zeile 29 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const START_REPS = 2`
- **Änderung:** Wert behalten, Kommentar ergänzen. Sichtbaren Text als feedback.sum.startRule einmal unter der Wiederholungstabelle zeigen (SetFeedbackSummary.tsx, nach feedback.sum.tempoNote), 8 Sprachen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Verglichen wird mit dem Satzbeginn, meist den ersten zwei Wiederholungen.
- **Kommentar im Code:** /** Eigene Setzung: Bezug ist das Mittel der ersten zwei Wiederholungen; die Unsicherheit beider Seiten geht ins Urteil ein. */
- **Begründung:** Die Beobachtungen speisen Hinweise in der Satzauswertung (CameraCounter.tsx:559 und detect.ts:188), sind also mittelbar sichtbar. Ein Urteil fällt nur ausserhalb des Messfehlers.
- **Weitere Stellen:** src/domain/biomech/observations.ts:68; src/domain/repCounter.ts:864; src/domain/feedback/detect.ts:188; src/features/workout/CameraCounter.tsx:559; src/features/workout/feedback/SetFeedbackSummary.tsx:85
- **Textschlüssel:** feedback.sum.romError; feedback.sum.tempoNote
- **Folgen:** Keine Rechenänderung.
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar; Lesung b: sichtbarer Satz. Entscheid b, weil die Wirkung bis in die Hinweise reicht.

### 155. Kamera: Wort «vermutlich» in Hinweisen

`src/domain/feedback/catalog.ts`, Zeile 78 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const UNCERTAIN_FACTOR = 2`
- **Änderung:** Werte behalten, Kommentar an UNCERTAIN_FACTOR, MIN_OBSERVATION_QUALITY (0,6) und romUncertainty. Sichtbaren Text als feedback.sum.uncertainRule unter der Überschrift «Hinweise» zeigen, nur wenn ein Hinweis mit «vermutlich» dabei ist. 8 Sprachen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: «Vermutlich» heisst, der Unterschied liegt nur knapp über dem geschätzten Messfehler.
- **Kommentar im Code:** /** Eigene Setzung, nur für die Wortwahl: bis zum Doppelten des Messfehlers «vermutlich». Der Messfehler selbst ist eine Untergrenze. */
- **Begründung:** Der Faktor macht die Aussage nur vorsichtiger. Eine Quelle gibt es nicht.
- **Weitere Stellen:** src/domain/feedback/quality.ts:15; src/domain/feedback/observe.ts:73; src/domain/feedback/observe.ts:80; src/domain/feedback/detect.ts:294; src/features/workout/feedback/hintText.ts:57; src/features/workout/feedback/SetFeedbackSummary.tsx:133
- **Textschlüssel:** feedback.sum.hints
- **Folgen:** Keine Rechenänderung.
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide mit Text; Wortlaut von Lesung b gekürzt.

### 174. Trainer: Muster in der Gruppe

`src/domain/groupHeatmap.ts`, Zeile 68 · **(c) streichen**

- **Heute im Code:** `export const PATTERN_MIN_ATHLETES = 4`
- **Änderung:** Entfällt: der Satz «Das sind nicht {{open}} Einzelbefunde — das ist eine Aussage über das Programm.» in coachDash.heatmap.patternBody (8 Sprachen). 4 und 0,5 bleiben. In coachDash.heatmap.method den Satz «Muster ab {{min}} Athleten und der Hälfte der Eingeordneten.» durch den sichtbaren Text ersetzen. Kopfkommentar groupHeatmap.ts:13 ebenso berichtigen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ein Muster heisst: mindestens {{min}} Athleten und die Hälfte der Eingeordneten.
- **Kommentar im Code:** /** Eigene Setzung, nur eine Zählung. Keine Aussage über Ursache oder Programm. */
- **Begründung:** Dass mehrere Athleten dieselbe Lücke haben, zeigt keine Ursache. Es kann auch an Auswahl, Alter oder Sportart liegen. Die Mindestzahl selbst schützt vor Mustern aus sehr kleinen Gruppen.
- **Weitere Stellen:** src/domain/groupHeatmap.ts:13; src/domain/groupHeatmap.ts:69; src/domain/groupHeatmap.ts:115; src/features/coach/GroupHeatmapScreen.tsx:74
- **Textschlüssel:** coachDash.heatmap.patternBody; coachDash.heatmap.method
- **Folgen:** Kein Prüffall nennt den gestrichenen Satz (gesucht). checkLocale in 8 Sprachen.
- **Schutz:** gleich (Schwellen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: c (Ursachensatz weg); Lesung b: b (nur Regel nennen). Entscheid: beides. Keine Überlappung mit nr 177 oder nr 190: andere Texte, andere Bildschirme.

### 181. Sprung: ab wann kein Wert gezeigt wird

`src/domain/jump.ts`, Zeile 69 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const JUMP_MAX_REL_BAND = 0.1`
- **Änderung:** Wert behalten. jump.result.omit.band durch den sichtbaren Text ersetzen (8 Sprachen). Der Zusatz «mehr Bilder je Sekunde nötig» entfällt: Bei der Weite zählen Bildrauschen und Massstab.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Über 10 % Messunsicherheit zeigen wir keinen Wert.
- **Kommentar im Code:** /** Eigene Setzung: Ist das halbe Band grösser als 10 % des Werts, gibt es keinen Wert. Kein Gütesiegel für gezeigte Werte. */
- **Begründung:** Die Grenze hält nur unsichere Werte zurück.
- **Weitere Stellen:** src/domain/jump.ts:812; src/domain/jump.ts:822; src/domain/jump.ts:1089; src/features/motion/JumpResult.tsx:53; src/features/motion/JumpResult.tsx:154; src/features/motion/MotionEntryList.tsx:68
- **Textschlüssel:** jump.result.omit.band
- **Folgen:** Kein Prüffall nennt den Text (gesucht). Gilt auch für gespeicherte Einträge (MotionEntryList).
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a mit Text, b nur Kommentar. Entscheid a, weil der heutige Text bei der Weite falsch ist.

### 190. Kennzahlen: Wort «Belastbarkeit»

`src/domain/metricContract.ts`, Zeile 66 · **(c) streichen**

- **Heute im Code:** `if (confidence >= 0.7) return 'HIGH'`
- **Änderung:** Entfällt: «gute/mittlere/geringe Belastbarkeit». metric.confidence neu (8 Sprachen): HIGH «Datenmenge: hoch», MEDIUM «Datenmenge: mittel», LOW «Datenmenge: gering». Grenzen, Codewerte, Warnfarbe bei LOW und die Warnung zu Lücken bleiben. Anzeige danach nur noch in MetricMeta; in InsightCard entfällt sie mit nr 177 (C5).
- **Kommentar im Code:** /** Eigene Setzung. Anteil der Zielmenge mal Vollständigkeit: nur Datenmenge, keine Aussage zur Richtigkeit. */
- **Begründung:** Gerechnet wird nur Anteil der Zielmenge mal Vollständigkeit (Zeile 92). Der Kommentar im Code sagt selbst, das sei keine statistische Sicherheit. «Datenmenge» trifft das; im Trainingsbereich könnte man «Belastbarkeit» zudem als Aussage über den Körper lesen.
- **Weitere Stellen:** src/domain/metricContract.ts:67; src/domain/metricContract.ts:92; src/domain/metricContract.ts:138; src/features/shared/MetricMeta.tsx:26; src/features/insights/InsightCard.tsx:62
- **Textschlüssel:** metric.confidence.LOW; metric.confidence.MEDIUM; metric.confidence.HIGH
- **Folgen:** tests/metricContract.spec.ts prüft nur Codewerte; durability.spec.ts:124 nur die Testkennung. nr 177 selbst geprüft: InsightCard.tsx:62 ist die einzige weitere Anzeige; dort sind die Zahlen gesetzt, «Datenmenge» wäre falsch. Gleiches Wort für nr 153 (B1) verwenden, falls dort etwas stehen bleibt. «Belastbarkeit» steht auch in analysis.confidence, summaryLine, methodConfidence und overallNote; gehört nicht zu dieser Nummer.
- **Schutz:** gleich (Warnungen bleiben)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: b mit «viele Daten» und Zusatzsatz; Lesung b: c mit «Datenmenge». Entscheid b, in Einklang mit nr 177 (C5).

### 205. Gesamtzahl erst ab drei Achsen

`src/domain/performanceScore.ts`, Zeile 37 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const MIN_AXES_FOR_SCORE = 3`
- **Änderung:** Wert behalten. In ScoreSummary im Fall ohne Zahl unter score.tooFew den sichtbaren Text als score.minRule zeigen (8 Sprachen).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Eine Gesamtzahl gibt es erst ab 3 belegten Achsen.
- **Kommentar im Code:** /** Eigene Setzung: unter drei belegten Achsen keine Gesamtzahl. */
- **Begründung:** Die Regel hält nur eine Zahl zurück. Der Hinweis gehört dorthin, wo die Zahl fehlt.
- **Weitere Stellen:** src/domain/performanceScore.ts:72; src/domain/performanceScore.ts:105; src/features/shared/ScoreSummary.tsx:24
- **Textschlüssel:** score.tooFew; score.caveat
- **Folgen:** Keine Rechenänderung.
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Ort des Texts: a unter der Zahl, b im Fall ohne Zahl. Entscheid b.

### 206. Datenlage: Stufen und Planfreigabe

`src/domain/performanceView.ts`, Zeile 40 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `const level: ConfidenceLevel = score >= 70 ? 'HIGH' : score >= 40 ? 'MODERATE' : 'LOW'`
- **Änderung:** Alle Zahlen unverändert. In der Karte «Datenbasis» (PerformanceScreen.tsx) den sichtbaren Text als performance.basis.rule zeigen (8 Sprachen). In gate.note genügt der vorhandene Satz «Festlegungen der App, keine Literaturwerte». Dazu gate.level.ANALYZE.body berichtigen: «Ab guter Datenzuverlässigkeit» wird «Ab mittlerer Datenzuverlässigkeit», denn planGate.ts:69 verlangt MODERATE.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Stufe zeigt, wie vollständig und aktuell deine Messungen sind. Sie sagt nicht, wie fit oder gesund du bist.
- **Kommentar im Code:** /** Eigene Setzungen: 70/40 Punkte, 548 Tage. 40 wirkt auf die Planfreigabe (planGate.ts:69): nie senken ohne Fachprüfung. */
- **Begründung:** Ab 40 Punkten kann die Freigabe eines berechneten Plans mit entscheiden. Eine Quelle gibt es nicht. Eine höhere Zahl wäre auch nur gesetzt; darum bleibt die Grenze, die Pflichtmessungen gelten zusätzlich.
- **Weitere Stellen:** src/domain/performanceView.ts:55; src/domain/performanceView.ts:94; src/domain/planGate.ts:69; src/features/performance/PerformanceScreen.tsx:69; src/features/today/AthleteToday.tsx:221; src/features/plan/PlanGateScreen.tsx:89; src/domain/mondayBrief.ts:34; src/domain/askKydon.ts:163
- **Textschlüssel:** performance.basis.noTotal; gate.level.ANALYZE.body; gate.reliability
- **Folgen:** Keine Rechenänderung; Freigabe wie heute. Trainingsregeln bleiben hinter dem Vorschauschalter.
- **Schutz:** gleich, Schutz nicht gesenkt; Fachprüfung nötig
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Lesung a nennt die Punkte, b erklärt die Bedeutung. Entscheid: Bedeutung, mit klarer Abgrenzung zur Gesundheit.

### 214. Auswahl der Vergleichsgruppe: Rangpunkte

`src/domain/referenceSelection.ts`, Zeile 262 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `function rank(c: ReferenceComparison, disciplineIds: string[]): number {`
- **Änderung:** Punkte behalten, Kommentar in Zeile 261 ergänzen.
- **Kommentar im Code:** /** Eigene Sortierordnung: Athletenkohorte der eigenen Sportart vor Bevölkerung, dann Datenqualität, dann Methode. Die Punkte sind nur Rangzahlen, kein Gütemass. */
- **Begründung:** Die Punkte erscheinen nirgends und ordnen nur. Die gewählte Gruppe steht am Wert.
- **Weitere Stellen:** src/domain/referenceSelection.ts:271; src/domain/referenceSelection.ts:282
- **Folgen:** Keine.
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Kein Unterschied.

### 219. Kamera: Messfehler beim Tempoverlust

`src/domain/repCounter.ts`, Zeile 862 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export function velocityLossPercent(reps: Rep[]): number | null {`
- **Änderung:** Rechnung und Zahlen unverändert. In feedback.sum.pace.note den Satz «Die Messunsicherheit ist eine Untergrenze.» durch den sichtbaren Text ersetzen (8 Sprachen). Kommentar bei simulatedLossBand (~1132) berichtigen. workout.camera.loss nicht ändern: Dessen Zeile (lossLineText) wird nirgends aufgerufen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Der Messfehler stammt aus künstlichen Sätzen. Er ist eine Untergrenze.
- **Kommentar im Code:** // Eigene Setzungen: 40 Läufe, mindestens 80 % gefunden. Bei 40 Läufen ist ceil(0,99·40) − 1 der grösste Lauf, kein echter 99-%-Punkt.
- **Begründung:** Bezug ist die schnellere der ersten zwei Wiederholungen, und die künstliche Prüfung bildet diese Auswahl nach. Der Fehler aus nr 39 besteht hier darum nicht.
- **Weitere Stellen:** src/domain/repCounter.ts:1035; src/domain/repCounter.ts:1121; src/domain/repCounter.ts:1131; src/domain/repCounter.ts:1136; src/features/workout/feedback/SetFeedbackSummary.tsx:119
- **Textschlüssel:** feedback.sum.pace.note
- **Folgen:** Keine Rechenänderung.
- **Schutz:** gleich (Zahlen unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Ort des Texts: a an workout.camera.loss, b an feedback.sum.pace.note. Entscheid b, weil nur dieser Text erscheint.

## 7. Aussagen in Katalogtexten und Messvorschriften

### 0. Judo-Fitnesstest: falscher Studienverweis

`src/data/methodEvidence.ts`, Zeile 52 · **(c) streichen**

- **Heute im Code:** `testSlugs: ['special_judo_fitness_test', 'grip_strength', 'gi_grip_hang'],`
- **Änderung:** 1) methodEvidence.ts:52: 'special_judo_fitness_test' aus testSlugs streichen; grip_strength und gi_grip_hang bleiben. 2) outcomes und caveat nach «ersetzungen» ändern.
- **Begründung:** Selbst im Register gelesen (NCT07095153): kein Special Judo Fitness Test. Handkraft und Judogi-Klimmzug (Halten mit gebeugten Armen) sind Endpunkte. Das Register nennt beim Klimmzug eigene Vergleichswerte ohne Quelle. Darum ist auch «kein Normbereich veröffentlicht» falsch.
- **Weitere Stellen:** src/features/tests/TestDetailScreen.tsx:164
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. Beim Judo-Fitnesstest verschwindet der Abschnitt «Methodenbeleg» von selbst. tests/methodEvidence.spec.ts bleibt gültig (der Hinweis muss «kein», «nicht» oder «ohne» enthalten).
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a; am Register bestätigt.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 1. Ringer-Fitnesstest: falscher Studienverweis

`src/data/methodEvidence.ts`, Zeile 68 · **(c) streichen**

- **Heute im Code:** `testSlugs: ['special_wrestling_fitness_test'],`
- **Änderung:** Den ganzen Eintrag NCT07083258 löschen (methodEvidence.ts, Block ab der Klammer in Zeile 67 bis zur schliessenden Klammer vor dem Eintrag NCT04075929). Nichts einsetzen.
- **Begründung:** Selbst im Register gelesen (NCT07083258): Endpunkte sind Atemmuskulatur, Lunge, Rumpf und Gleichgewicht. Kein Ringertest. Die Studie war laut Register noch nicht gestartet (Stand 11/2025).
- **Weitere Stellen:** src/features/tests/TestDetailScreen.tsx:164
- **Folgen:** Die drei alten Inhaltsschlüssel (Feld «ersetzungen») in src/i18n/content/en, es, fr, nl, da, nb und sv.json entfernen. Danach checkLocale. Die Testseite blendet den Abschnitt von selbst aus. Kein Prüffall nennt den Eintrag.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a; am Register bestätigt.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 2. HYROX: «Kraftausdauer begrenzt, nicht das Laufen»

`src/data/sportRationale.ts`, Zeile 97 · **(c) streichen**

- **Heute im Code:** `de: 'Acht 1-km-Läufe im Wechsel mit acht standardisierten Kraftausdauerstationen. Die Standardisierung macht das Format diagnostisch ungewöhnlich gut zugänglich; begrenzend ist regelmässig die Kraftausdauer, nicht die Laufleistung.',`
- **Änderung:** Den Halbsatz «; begrenzend ist regelmässig die Kraftausdauer, nicht die Laufleistung» streichen. Beim Neufassen auch «ungewöhnlich» weglassen (Vergleich ohne Beleg). Keine Gegenbehauptung.
- **Begründung:** Der Satz hat keine Quelle und kann die Trainingswahl lenken. Die frühere Prüfung fand eine kleine Studie, die ihn nicht stützt; sie beweist aber auch nicht das Gegenteil. Das HYROX-Regelwerk wurde nicht abgerufen.
- **Weitere Stellen:** src/features/diagnostics/SportScreen.tsx:112; src/features/diagnostics/BatteryScreen.tsx:84; src/features/assessments/AssessmentCreateScreen.tsx:244; src/features/assessments/AssessmentCreateScreen.tsx:356; src/features/tests/TestCatalogScreen.tsx:181
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. Die Gewichte im Sportprofil bleiben (nr 22).
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a; Kürzung übernommen, nichts Neues behauptet.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 17. Radtests: «im Labor und im Feld» steht nicht im Register

`src/data/methodEvidence.ts`, Zeile 91 · **(c) streichen**

- **Heute im Code:** `de: 'Functional Threshold Power und Peak Power Output, im Labor und im Feld.',`
- **Änderung:** 1) outcomes und caveat des Eintrags NCT04075929 nach «ersetzungen» ändern. 2) evidence.hint in allen 8 Sprachen ersetzen (Feld «neue_oberflaechentexte»). 3) Dateikommentar methodEvidence.ts Zeile 4–5 und 16–18: «dass eine Messgrösse erfasst wird, nicht unbedingt mit unserem Ablauf». Titel «Methodenbeleg» und testSlugs bleiben.
- **Begründung:** Selbst im Register gelesen (NCT04075929): VO2max primär, FTP und Spitzenleistung sekundär. Kein Ablauf und keine Feldmessung genannt.
- **Weitere Stellen:** src/data/methodEvidence.ts:4; src/data/methodEvidence.ts:16; src/i18n/de.extra.json:1203
- **Textschlüssel:** evidence.hint
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. Zusätzlich evidence.hint in src/i18n/de, en, es, fr, nl, da, nb, sv.extra.json. tests/methodEvidence.spec.ts:63 sucht «nicht, dass es einen Normwert dafür gibt»; der neue Satz enthält das weiter.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a. Ihr Hinweistext hätte den Prüffall gebrochen und dem Sprint-Eintrag widersprochen (dort sind die Strecken genannt); deshalb «nicht unbedingt mit diesem Ablauf».
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 19. Kampfausdauer und Laufökonomie: Achsen ohne Messwert

`src/data/profileAxes.ts`, Zeile 114 · **(c) streichen**

- **Heute im Code:** `source: { kind: 'metric', metricKey: 'fight_endurance_score', direction: 'higher_is_better' },`
- **Änderung:** Keine Achse entfernen. Zurückgenommen wird nur die Aussage «noch nicht gemessen — die grösste Unbekannte». / 1) profileAxes.ts: Feld `pending?: boolean` in ProfileAxis, bei fight_endurance und run_economy auf true; dazu `isPendingAxis(axisId)`. / 2) LeverPanel.tsx:62–67: Achsen mit pending aus der Liste lever.unmeasured nehmen und in einer eigenen Zeile mit lever.pending zeigen. / 3) PerformanceScreen.tsx:142–143: bei pending performance.dimensions.pending statt performance.dimensions.unmeasured. / 4) TrainingFocuses.tsx:311: bei pending performance.dimensions.pending statt focus.unmeasured. / 5) nextTest.ts:145–148 (weakest): Achsen mit pending überspringen. Heute gilt eine solche Achse für immer als die offenste; kein Test kann sie füllen, und die wirklich schwächste Achse wird nicht mehr berücksichtigt. / 6) askKydon.ts:140: Achsen mit pending nicht als «noch nicht gemessen» zählen. / 7) AnalysisScreen.tsx:131: axisLabel(d, t, locale) statt t(`dimensions.${d}`); für Kennzahlachsen gibt es dort keinen Schlüssel. / Keine Kennzahl anschliessen, axisIds unverändert.
- **Sichtbarer Text:** Dafür hat KYDON noch keinen Messwert:
- **Kommentar im Code:** // Kein Test speichert diese Kennzahl. Die Achse gilt als «noch nicht messbar», bis ein belegter Wert angeschlossen ist.
- **Begründung:** Kein Test speichert fight_endurance_score oder run_economy_score; sportScoresFor() wird in der App nirgends aufgerufen. Die Achsen bleiben in neun Disziplinen immer leer. Die Kennzeichnung genügt. Ein Entfernen liesse dem 10-km-Lauf nur eine Achse.
- **Weitere Stellen:** src/data/profileAxes.ts:132; src/data/sportProfiles.ts:234; src/data/sportProfiles.ts:293; src/data/sportProfiles.ts:639; src/data/sportProfiles.ts:658; src/data/sportProfiles.ts:675; src/data/sportProfiles.ts:691; src/data/sportProfiles.ts:709; src/data/sportProfiles.ts:984; src/data/sportProfiles.ts:1002; src/features/overview/LeverPanel.tsx:62; src/features/performance/PerformanceScreen.tsx:142; src/features/coach/TrainingFocuses.tsx:311; src/domain/nextTest.ts:145; src/domain/askKydon.ts:140; src/features/analysis/AnalysisScreen.tsx:131; src/domain/sportScores.ts:178
- **Textschlüssel:** lever.unmeasured; lever.pending (neu); performance.dimensions.unmeasured; performance.dimensions.pending (neu); focus.unmeasured
- **Folgen:** Neue Schlüssel lever.pending und performance.dimensions.pending in allen 8 Sprachen (de, en, es, fr, nl, da, nb, sv). Prüffälle requirementGap, trainerGruppe:83/175–177, trainingFocus:150 und sport-scores bleiben unverändert gültig. Neuer Fall in nextTest.spec.ts: 10 km, Ausdauer gemessen, die leere Achse verdrängt sie nicht. Heatmap und Gruppenbericht bleiben (Strich und «keine Messung» stimmen). Keine Schemaversion.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a wollte die Achsen aus neun Disziplinen streichen. Anders entschieden: kennzeichnen statt streichen. Zwei Folgefehler neu gefunden (nächster Test, Achsenname in der Analyse).
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 22. Gewichte der Sportarten: Herkunft überall zeigen

`src/data/sportProfiles.ts`, Zeile 213 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `dimensionWeights: { relative_strength: 1, strength_endurance: 0.9, power: 0.7, max_strength: 0.6, endurance: 0.5, agility: 0.4 },`
- **Änderung:** Gewichte unverändert. 1) Neuer Schlüssel lever.weightsNote; zeigen in LeverPanel.tsx in der Kurzfassung (nach lever.where, Zeile 78) und in GroupHeatmapScreen.tsx nach coachDash.heatmap.method (Zeile 53). 2) lever.intro ersetzen. 3) Kommentar requirementGap.ts:8 «wo acht Wochen am meisten bringen» streichen. lever.method bleibt.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Wie stark eine Disziplin eine Achse verlangt, ist eine Voreinstellung dieser App.
- **Begründung:** Die Gewichte sind eine Voreinstellung ohne Publikation. Auf der Analyseseite und bei der Planfreigabe (gate.note) steht das schon, in der Übersicht und der Trainer-Heatmap fehlt es. «Wo acht Wochen am meisten bringen» verspricht eine Wirkung, die requirementGap.ts selbst verneint.
- **Weitere Stellen:** src/features/overview/LeverPanel.tsx:49; src/features/overview/LeverPanel.tsx:78; src/features/coach/GroupHeatmapScreen.tsx:53; src/domain/requirementGap.ts:8; src/domain/planGate.ts:59; src/features/plan/PlanGateScreen.tsx:103 (schon gekennzeichnet)
- **Textschlüssel:** lever.intro; lever.weightsNote (neu); lever.method (bleibt); gate.note (bleibt); profile.provisionalWeights (bleibt)
- **Folgen:** lever.intro und lever.weightsNote in src/i18n/de, en, es, fr, nl, da, nb, sv.json. checkLocale. Kein Prüffall nennt den alten Einleitungssatz. Keine Daten, keine Schemaversion.
- **Schutz:** gleich. Die Gewichte bestimmen die Pflichtbereiche der Planfreigabe mit; sie bleiben unverändert. Fachprüfung nötig. Bleibt hinter Vorschauschalter.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a; übernommen. Ergänzt: Die Gewichte wirken auch auf die Planfreigabe (planGate.ts), dort ist die Kennzeichnung schon vorhanden.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 23. Sportart-Texte: Superlative und Ursachen ohne Beleg

`src/data/sportRationale.ts`, Zeile 125 · **(c) streichen**

- **Heute im Code:** `de: 'Multifaktoriell: Ökonomie, Ermüdungsresistenz, Körperzusammensetzung und Renneinteilung wirken zusammen. Eine einzelne Testzahl erklärt die Leistung hier am wenigsten von allen Laufdistanzen.',`
- **Änderung:** 1) Die Sätze nach «ersetzungen» kürzen. Übrige Sätze bleiben. 2) Neuer Schlüssel sport.rationaleNote, an allen fünf Anzeigen direkt nach dem Text: SportScreen.tsx:112, BatteryScreen.tsx:84, AssessmentCreateScreen.tsx:244 und :356, TestCatalogScreen.tsx:181. Am einfachsten über eine gemeinsame Hilfsfunktion in src/features/shared, die Text und Hinweis zusammensetzt; Hinweis nur, wenn rationaleFor() einen Text liefert. 3) Kopfkommentar von sportRationale.ts ergänzen.
- **Sichtbarer Text:** Einschätzung von KYDON, nicht wissenschaftlich geprüft.
- **Kommentar im Code:** Die Texte sind Einschätzungen von KYDON ohne Literaturbeleg und werden so gekennzeichnet (sport.rationaleNote).
- **Begründung:** Vergleiche, Superlative und Ursachen ohne Quelle. Zeile 25 ist sachlich falsch: Die App misst auch beim Rudern Leistung in Watt. Zeile 25 ist ein Kategorietext und wird heute auf keiner Seite angezeigt (alle Aufrufe fragen nach der Disziplin); der Text wird trotzdem korrigiert.
- **Weitere Stellen:** src/features/diagnostics/SportScreen.tsx:112; src/features/diagnostics/BatteryScreen.tsx:84; src/features/assessments/AssessmentCreateScreen.tsx:244; src/features/assessments/AssessmentCreateScreen.tsx:356; src/features/tests/TestCatalogScreen.tsx:181
- **Textschlüssel:** sport.rationaleNote (neu)
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. Der 10-km-Satz steht zweimal im Code (sportRationale.ts:117 und testCatalogSportSpecific.ts) mit demselben Schlüssel; beide zusammen ändern. sport.rationaleNote in src/i18n/de, en, es, fr, nl, da, nb, sv.json. Kein Prüffall nennt die alten Sätze.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Lesung a sah nur eine von fünf Anzeigen. Ersatzsätze gekürzt, damit nichts Neues behauptet wird. Mit dem Hinweis dürfen vorsichtige Sätze bleiben. Neu gefunden: 10-km-Test, Boxen, 5 km, Halbmarathon, Trail, Bahn, Schmetterling, Handball.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 24. 2000 m Rudern: vor allem Ausdauer

`src/data/testCatalog.ts`, Zeile 245 · **(a) freie Quelle**

- **Heute im Code:** `de: 'Klassischer Ruderergometer-Test über 2000 m. Misst anaerobe Kapazität und Ausdauerleistung.',`
- **Änderung:** Zweiten Satz ersetzen. Keine Prozentzahl anzeigen: Die Gruppe ist klein und gut trainiert.
- **Neuer Wert:** Aussage «überwiegend Ausdauer» (Beleg: aerob 81,32 ± 2,48 %); keine Zahl im Text
- **Quelle:** titel: Cumulative endpoint and reconstructed 500-m energy-system contributions from individualized pacing-matched trials in 2000-m rowing ergometry; autoren: Lin, Ma, Yuan, Yi; jahr: 2026; doi: 10.3389/fphys.2026.1840466; fundstelle: Tabelle 5, Spalte 2000 m; Methode: Ergometer; was_sie_sagt: Geschätzte Anteile über 2000 m: aerob 81,32 ± 2,48 %, glykolytisch 12,80 ± 2,32 %, Phosphagen 5,88 ± 1,10 %.; gruppe: 12 trainierte männliche Ruderer eines Provinzteams; Concept2 Modell D, 2000 m maximal; Anteile indirekt geschätzt; lizenz: CC BY 4.0; lizenz_beleg: Lizenztext im Volltext (PMC13657997) und Crossref; gelesen: teilweise
- **Begründung:** Messweise passt (Ruderergometer, 2000 m maximal). Übernommen wird nur die Richtung, nicht die Zahl. «Misst anaerobe Kapazität» stimmt nicht: Die Zeit trennt die Anteile nicht.
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Zuerst ohne Blick auf Lesung a gelesen: 81,32 ± 2,48 % aerob. Lesung a nennt denselben Wert. Satz angepasst: Die Quelle schätzt Energieanteile, der Test selbst misst sie nicht.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 26. Testtexte: Deutungen ohne Beleg

`src/data/testCatalogDocument.ts`, Zeile 140 · **(c) streichen**

- **Heute im Code:** `de: 'Eine volle Runde statt einer Minute. Der Unterschied zum 60-Sekunden-Test ist die eigentliche Aussage: wer beide macht, sieht, ob die Frequenz oder die Ausdauer begrenzt.',`
- **Änderung:** Die Sätze nach «ersetzungen» ändern (Deutsch und Englisch). Tests, Felder und Berechnungen bleiben unverändert.
- **Begründung:** «Zeigt, ob», «entscheidend» und «aussagekräftiger» behaupten eine Deutung, die kein Beleg stützt. Beim Rad-Sprint sagt der Text, der Abfall sei der eigentliche Messwert; gespeicherter Hauptwert ist aber die Spitzenleistung.
- **Weitere Stellen:** src/data/testCatalogDocument.ts:93; src/data/testCatalogDocument.ts:97; src/data/testCatalogDocument.ts:267; src/data/testCatalogDocument.ts:540; src/data/testCatalogDocument.ts:593; src/data/testCatalogDocument.ts:601; src/data/testCatalogDocument.ts:609; src/data/testProtocols.ts:131; src/data/testCatalogSportSpecific.ts:171; src/data/testCatalogSportSpecific.ts:196; src/data/testCatalogSportSpecific.ts:215
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. Die Vorlage in testProtocols.ts:131 ergibt drei Schlüssel (Schläge 60 s, Tritte 60 s, Schläge 3 min); alle drei ersetzen.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a nannte acht Stellen. Auch «kann ein Hinweis darauf sein, ob …» ist unbelegt und entfällt. Neu dazu: Seilspringen, Rad-Sprint, Hang am gestreckten Arm und der Nebensatz «am häufigsten» beim Uchi-komi.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 27. Submaximaler Radtest: «ohne Erholung zu kosten»

`src/data/testCatalogDocument.ts`, Zeile 510 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `de: 'Leistung je Herzschlag bei fester Wattzahl. Der einzige Test dieser Liste, der sich wöchentlich wiederholen lässt, ohne Erholung zu kosten — und genau deshalb für die Verlaufsbeobachtung der nützlichste.',`
- **Änderung:** 1) summary: die Aussagen «wöchentlich … ohne Erholung zu kosten» und «der nützlichste» streichen. 2) instructions: Kennzeichnung voranstellen; die Zahlen 10 min, etwa 70 % und 15 min und die Warnung vor harten Einheiten und Hitze bleiben.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Zehn Minuten bei fest eingestellter Leistung, ungefähr 70 % der Schwelle, nach 15 Minuten Einfahren.
- **Begründung:** «Ohne Erholung zu kosten» ist eine Freigabe ohne Quelle. Die Vorschrift selbst ist eine Festlegung von KYDON; feste Zahlen halten die Messungen vergleichbar.
- **Weitere Stellen:** src/data/testCatalogDocument.ts:514
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** schützt mehr (eine unbelegte Entwarnung zur Erholung entfällt; Warnungen bleiben). Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a. «Deshalb gut wiederholbar» aus Lesung a nicht übernommen: Auch das ist nicht belegt.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 28. 100 m Schwimmen: Zahl der Wenden falsch

`src/data/testCatalogDocument.ts`, Zeile 580 · **(c) streichen**

- **Heute im Code:** `de: '100 m in der angegebenen Lage, maximal. Bahnlänge eintragen — eine 25-m-Bahn hat doppelt so viele Wenden wie eine 50-m-Bahn und ergibt dadurch eine schnellere Zeit. Zugzahl mitzählen lassen, wenn jemand am Beckenrand steht.',`
- **Änderung:** Halbsatz nach «ersetzungen» ändern.
- **Begründung:** Selbst gerechnet: Wenden = Strecke / Bahnlänge − 1. Über 100 m sind es 3 gegen 1, nicht doppelt so viele. «Schneller» ist nur für Freistil belegt; der Satz steht bei Rücken, Brust und Schmetterling und entfällt.
- **Weitere Stellen:** src/domain/protocolMatch.ts:46
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. protocolMatch.ts:46–48 trennt die Bahnlängen schon.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a; nachgerechnet und übernommen.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 29. Vergleich mit einem Trainingsblock

`src/data/testCatalogExtended.ts`, Zeile 194 · **(c) streichen**

- **Heute im Code:** `de: 'Nach lockerem Einlaufen 3,22 km (zwei Meilen) so schnell wie möglich, auf ebener Strecke oder Bahn. Strecke und Untergrund festhalten — ein Höhenunterschied von zwanzig Metern verschiebt die Zeit deutlicher als ein Trainingsblock.',`
- **Änderung:** An drei Stellen den Grössenvergleich streichen (2-Meilen-Lauf, Griffausdauer am Anzug, Cooper-Test). Der Hinweis auf gleiche Bedingungen bleibt.
- **Begründung:** Wie stark Höhenprofil, Stoff oder Wetter im Vergleich zu einem Trainingsblock wirken, hat keine Quelle. Der Vergleich könnte eine echte Verschlechterung wegerklären.
- **Weitere Stellen:** src/data/testCatalogExtended.ts:105; src/data/testProcedure.ts:763
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a; alle drei Stellen bestätigt, auch die neu gefundene testProcedure.ts:763 (Cooper-Test).
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 30. Kritische Geschwindigkeit: Läufe von 2 bis 15 Minuten

`src/data/testCatalogFieldV2.ts`, Zeile 108 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `de: 'Zwei oder drei maximale Läufe verschiedener Länge auf der Bahn, z. B. 1200, 2400 und 3600 m, mit mindestens 30 Minuten Pause dazwischen. Jeder Lauf muss zwischen 2 und 15 Minuten dauern; kürzere oder längere Läufe zählen nicht. Strecke und Zeit je Lauf eintragen.',`
- **Änderung:** Zahlen unverändert (2–15 min, mindestens 30 min Pause, CS_MIN_SECONDS, CS_MAX_SECONDS, Eingabegrenzen). 1) instructions nach «ersetzungen». 2) Kommentar bei CS_MIN_SECONDS (fieldPhysiology.ts:52). 3) formulaRegistry.ts:297: nach «je 2–15 min» ergänzen «(Zeitfenster: Festlegung von KYDON)».
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Nur Läufe von 2 bis 15 Minuten zählen.
- **Kommentar im Code:** // Fenster 2–15 min: Festlegung von KYDON. In einer Übersicht (10.3389/fspor.2025.1520914) für das Rad genannt, für das Laufen nicht geprüft.
- **Begründung:** Zu kurze und zu lange Läufe verfälschen die Rechnung; das Fenster verwirft sie. Selbst gelesen: Eine Übersicht (Frontiers in Sports and Active Living 2025, 10.3389/fspor.2025.1520914, CC BY, Abschnitt zu Versuchsdauern) nennt 2–15 min, aber aus einer Radstudie. Kordi u. a. 2019 (nur Abstract, selbst gelesen): 3600, 2400 und 1200 m mit je 30 min Erholung, 14 Läufer. Das ist die verwendete Pause, keine geprüfte Mindestpause.
- **Weitere Stellen:** src/data/testCatalogFieldV2.ts:104 (bleibt); src/domain/fieldPhysiology.ts:52; src/domain/fieldPhysiology.ts:149; src/domain/formulaRegistry.ts:297
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. Der Text im Formelregister ist nur deutsch und keine Inhaltstabelle; dort ist nichts zu übersetzen. Keine Rechenänderung, Prüffälle unberührt.
- **Schutz:** gleich. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a kannte Kordi nur aus der früheren Prüfung; jetzt am Abstract bestätigt. Kennzeichnung nur beim Zeitfenster, weil die 30 Minuten einem veröffentlichten Ablauf entsprechen. Falsch in a: Der Formeltext muss nicht übersetzt werden. Für a fehlt eine zweite Lesung und eine Laufquelle.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 31. 30-15 IFT: Schätzung liegt eher zu hoch

`src/data/testCatalogFieldV2.ts`, Zeile 212 · **(a) freie Quelle**

- **Heute im Code:** `de: '30 Sekunden Pendellauf, 15 Sekunden Pause, mit steigendem Tempo. Ergebnis ist die Endgeschwindigkeit; daraus eine geschätzte VO2max. Gegenüber einer Labormessung kann sie um etwa ±5 ml/kg/min danebenliegen; das ist nicht der Messfehler zwischen zwei Testtagen.',`
- **Änderung:** Die letzten zwei Sätze der summary nach «ersetzungen» ändern. Nichts vom Schätzwert abziehen. IFT_VO2MAX_SEE und Formelregister bleiben.
- **Neuer Wert:** Mittlere Abweichung +4,08; 95-%-Grenzen −1,41 bis +9,56 ml/kg/min (im Text gerundet: 4, 1 darunter, 10 darüber)
- **Kommentar im Code:** // Die SEE von 4,9 (Cheng 2025) enthält den Versatz von +4,1 weitgehend; beide nicht addieren.
- **Quelle:** titel: Re-examining the reliability and validity of 30-15IFT for VO2max prediction in male collegiate soccer players: a pilot study; autoren: Cheng, Lin, Song, Pan, Wang, Li; jahr: 2025; doi: 10.3389/fphys.2025.1668250; fundstelle: Tabelle 3 und Absatz zu den Bland-Altman-Diagrammen; SEE im Abstract; Gleichung in der Methode; was_sie_sagt: Schätzung minus Laufband: +4,08 ml/kg/min, 95-%-Grenzen −1,41 bis 9,56 (Mittel 54,05 gegen 49,97). SEE 4,91.; gruppe: 20 männliche Collegefussballer, 19,5 ± 1,3 Jahre; Laufband mit Atemgasmessung; dieselbe Gleichung (Buchheit 2008) und derselbe Ablauf wie in der App; lizenz: CC BY 4.0; lizenz_beleg: Lizenztext im Volltext (PMC12575123) und Crossref; gelesen: teilweise
- **Begründung:** Vorzeichen geprüft: Die Schätzung liegt über dem Laborwert (54,05 gegen 49,97). «±5» klingt nach gleicher Abweichung nach oben und unten und passt nicht. Eine mittlere Überschätzung allein würde die Streuung verschweigen; deshalb stehen Mittel und Spanne da. Im Code ist ±5 nur Text; die Konstante IFT_VO2MAX_SEE wird nirgends verwendet.
- **Weitere Stellen:** src/domain/fieldPhysiology.ts:170 (bleibt); src/domain/formulaRegistry.ts:327 (bleibt)
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion. Kein Prüffall nennt «±5» beim IFT.
- **Schutz:** schützt mehr (warnt vor Überschätzung)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Zuerst ohne Blick auf Lesung a gelesen: +4,08, −1,41 bis 9,56, SEE 4,91, n = 20. Lesung a hat dieselben Werte. Nicht übernommen: «Für andere Gruppen ist das nicht geprüft» — die Quelle nennt selbst Studien an anderen Gruppen. «Zu eng» stimmt so auch nicht; falsch ist vor allem die Mitte.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 32. 1000 m Rudern: «einzige Station mit Leistungsmessung»

`src/data/testCatalogSportSpecific.ts`, Zeile 421 · **(c) streichen**

- **Heute im Code:** `de: 'Kürzeres Zeitfenster als die 2000 m und dadurch stärker anaerob geprägt. Im HYROX-Format die einzige Station mit direkter Leistungsmessung.',`
- **Änderung:** Zweiten Satz streichen.
- **Begründung:** Die App führt im HYROX-Profil selbst den Ski-Ergometer über 1000 m, auch ein Ergometer. «Einzige» ist nicht haltbar. Das Regelwerk wurde wegen der Sperre nicht abgerufen.
- **Weitere Stellen:** src/data/testCatalogDocument.ts:298; src/data/sportProfiles.ts:519
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur Lesung a; allein aus dem Code bestätigt, ohne Regelwerk.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 33. 30-Minuten-Lauf: «Schwelle sagt besser voraus»

`src/data/testCatalogSportSpecific.ts`, Zeile 469 · **(c) streichen**

- **Heute im Code:** `de: 'Maximale Distanz in 30 Minuten. Über Stunden ist die Schwelle der bessere Prädiktor als die maximale Sauerstoffaufnahme — und dieser Test kommt ohne Labor an sie heran.',`
- **Änderung:** Zweiten Satz ersetzen. Nur sagen, was die App tut.
- **Begründung:** Der Vergleich mit der maximalen Sauerstoffaufnahme hat keine Quelle. Aus dem Test bildet die App nur die mittlere Pace (avg_pace_s_per_km).
- **Weitere Stellen:** src/data/sportRationale.ts:133 (siehe nr 23)
- **Folgen:** Inhaltstexte: Deutsch und Englisch stehen im Code, der englische Satz ist der Schlüssel. In src/i18n/content/en, es, fr, nl, da, nb und sv.json den alten Schlüssel (Feld «ersetzungen», inhaltsschluessel_alt) durch den neuen englischen Satz ersetzen und neu übersetzen. Danach checkLocale für alle Sprachen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (keine Schutzregel betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a schrieb «dient als Näherung für dein Schwellentempo». Nicht übernommen: Auch das ist im Code nicht belegt.
- **Wortlaut alt/neu (de, en):** in vorschlaege.json, Felder «ersetzungen» und «neue_oberflaechentexte»

### 35. Sprinttest: Satz «misst man Ermüdung statt Schnelligkeit»

`src/data/testProcedure.ts`, Zeile 337 · **(c) streichen**

- **Heute im Code:** `de: 'Drei Versuche mit voller Pause (3 bis 5 Minuten). Gewertet wird der schnellste. Ohne diese Pause misst man Ermüdung statt Schnelligkeit.',`
- **Änderung:** In testProcedure.ts Z. 337/338 nur den letzten Satz streichen. de neu: «Drei Versuche mit voller Pause (3 bis 5 Minuten). Gewertet wird der schnellste.» en neu: 'Three attempts with full recovery (3 to 5 minutes). The fastest counts.' Aufwärmen, Versuche und Pausen bleiben. Ihre Kennzeichnung kommt aus nr 36.
- **Kommentar im Code:** // Aufwärmen, Versuche, Pausen: eigene Setzung, keine Quelle.
- **Begründung:** Der Ursachensatz hat keine Quelle und ist zu absolut. Die Zahlen sind vorsichtig (langes Aufwärmen, lange Pause) und bleiben.
- **Weitere Stellen:** src/data/testProcedure.ts:338; src/data/testProcedure.ts:598-601 (10 m, 20 m, 30 m, 40 yd)
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Three attempts with full recovery (3 to 5 minutes). The fastest counts. Without that rest you measure fatigue, not speed.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich (Zahlen und Abbruchregeln unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a sagte b mit eigenem Text. Es entfällt nur ein Satz, darum c. Der sichtbare Hinweis steht einmal zentral bei nr 36, nicht doppelt.

### 36. Messvorschriften: eine zentrale Zeile «keine Quelle hinterlegt»

`src/data/testProcedureLibrary.ts`, Zeile 35 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `timeSpec: bi("3–5 s je Versuch; 30–60 s Pause.", "3–5 s per attempt; 30–60 s rest."),`
- **Änderung:** Keine Zahl ändern. 1) ProcedurePanel.tsx, ProcedureContent, Z. 105-109: {procedure.origin ? (bestehende Zeile) : (<p gleiche Klasse data-testid="procedure-no-source">{t('procedure.noSource')}</p>)}. Das deckt Testdetail, Testdurchführung und Beobachtungswerte ab. 2) TestDayDetailScreen.tsx, StationSheet: es baut die Vorschrift selbst und zeigt weder Herkunft noch Hinweis. Nach der </dl> (nach Z. 400) dieselbe Zeile ergänzen: {!procedure.origin && <p className="mt-1 text-[10px]">{t('procedure.noSource')}</p>}. 3) Neuer Schlüssel procedure.noSource in {de,en,es,fr,nl,da,nb,sv}.extra.json, Abschnitt procedure. Sonst nichts.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Für Zeiten, Versuche und Pausen ist hier keine Quelle hinterlegt. Halte sie bei jeder Messung gleich.
- **Kommentar im Code:** // Ohne `origin` ist keine Quelle hinterlegt: das steht dann sichtbar da.
- **Begründung:** Heute trägt nur die Reaktionszeit eine Herkunft (testProcedureLibrary.ts:1729). Bei allen anderen fehlt jeder Hinweis. Eine zentrale Zeile macht das ehrlich sichtbar.
- **Weitere Stellen:** src/features/tests/ProcedurePanel.tsx:69 ProcedureContent (Änderung); src/features/tests/ProcedurePanel.tsx:105 (origin-Zeile); src/features/tests/TestDetailScreen.tsx:159 ProcedurePanel (abgedeckt); src/features/tests/TestRunScreen.tsx:285 ProcedureDetails (abgedeckt); src/features/observations/ObservationScreen.tsx:208 ProcedureContent (abgedeckt); src/features/coach/TestDayDetailScreen.tsx:379-400 StationSheet, Druckblatt (Änderung); src/features/tests/PreparationPanel.tsx:28 und 51 (Dauer, Aufbau, Abbruch; steht in TestDetailScreen.tsx:101 und TestRunScreen.tsx:283 immer auf demselben Bildschirm wie die Vorschrift, keine zweite Zeile); src/domain/meaning.ts:194 (nur erster Satz «Was gleich bleiben muss», keine Zahl zu Pausen, keine Änderung); src/data/testProcedureLibrary.ts:32, 404, 868, 1608; src/data/protocolV1.ts (Zusatzregeln, angehängt in testProcedure.ts withProtocolV1)
- **Textschlüssel:** procedure.noSource (neu, 8 Sprachen); procedure.origin (bleibt); procedure.genericHint (bleibt)
- **Folgen:** Ein neuer Schlüssel in 8 Sprachen. Kein Schema. Neuer Prüffall: Zeile sichtbar beim 20-m-Sprint, nicht sichtbar bei reaction_simple_tap; einmal auf dem Stationsblatt. Die Zeile steht auch bei allgemeinen Vorschriften unter genericHint; das widerspricht sich nicht.
- **Schutz:** gleich (Abbruchregeln werden im Text bewusst nicht als ungeprüft genannt, damit sie niemand übergeht)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a liess TestDayDetailScreen offen: geprüft, das Stationsblatt nutzt ProcedureContent nicht und braucht die Zeile selbst. «Aufwärmen» durch «Zeiten» ersetzt, weil viele Vorschriften (z. B. Beobachtungswerte) kein Aufwärmen nennen.

### 71. Höchstalter einer Messung (120 Tage) und höchstens 6 Pflichttests

`src/data/coachSettings.ts`, Zeile 29 · **schon erledigt**

- **Heute im Code:** `export const DEFAULT_TEST_MAX_AGE_DAYS = 120`
- **Änderung:** Nichts ändern.
- **Begründung:** Schon gekennzeichnet: coachRec.maxAgeNote steht in CoachRecommendation.tsx:102 immer unter der Testliste («eine Produkteinstellung, kein Normwert»), coachMaxAge.intro in CoachMaxAgeSheet.tsx:44. In allen 8 Sprachen geprüft. Die 6 ist nur eine Obergrenze je Profil und im Code begründet.
- **Weitere Stellen:** src/domain/testMaxAge.ts:72; src/features/plan/CoachRecommendation.tsx:102; src/features/plan/CoachMaxAgeSheet.tsx:47; src/domain/coachRecommend.ts:145
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Keine Abweichung; Lesung a bestätigt.

### 72. Brustgurte: «Empfohlen» und «Welche Gurte funktionieren»

`src/data/heartRateStraps.ts`, Zeile 24 · **(c) streichen**

- **Heute im Code:** `{ id: 'polar_h10', name: 'Polar H10', rr: true, recommended: true, note: 'dualBluetooth' },`
- **Änderung:** Es entfällt die Auszeichnung «Empfohlen» beim Polar H10 und die Aussage zur Qualität günstiger Gurte. App: 1) heartRateStraps.ts: Feld recommended (Z. 19) und recommended: true (Z. 24) entfernen. 2) HrvMeasureScreen.tsx:328 (Marke) entfernen, Schlüssel hrv.straps.recommended in 8 Sprachen löschen. 3) hrv.straps.title: «Welche Gurte in der Regel funktionieren». 4) hrv.strapNote.budget: «Günstig. Vor dem Kauf prüfen, ob der Gurt Schlagabstände sendet.» 5) Neue Zeile hrv.straps.unchecked über hrv.straps.browsers (Z. 338). Landingpage: landing/index.html:501 die Marke <span class="straps__rec"> entfernen, straps.recommended in landing/src/i18n/{de,en,es,fr,nl,da,nb,sv}.ts und .straps__rec in landing/src/style.css:567 löschen; unter der Liste (index.html:508) die gleiche Zeile als straps.unchecked in 8 Sprachen. Geräteliste und «HRV + Puls / nur Puls» bleiben.
- **Sichtbarer Text:** Von KYDON nicht geprüft: Angaben zu Geräten können veraltet sein. Es gilt die Angabe des Herstellers.
- **Kommentar im Code:** // Allgemeine Geräteangaben, je Gerät nicht belegt und nicht selbst geprüft; darum keine Empfehlung.
- **Begründung:** Je Gerät ist im Code kein Beleg und keine eigene Prüfung hinterlegt; eine Empfehlung für ein einzelnes Produkt braucht beides. Der Hinweis auf die zwei Bluetooth-Verbindungen (dualBluetooth) bleibt und hilft bei der Wahl.
- **Weitere Stellen:** src/data/heartRateStraps.ts:19; src/features/hrv/HrvMeasureScreen.tsx:321, 328, 338; landing/index.html:501-508; landing/src/style.css:567; landing/src/i18n/de.ts:269 (und en, es, fr, nl, da, nb, sv)
- **Textschlüssel:** hrv.straps.title; hrv.straps.recommended (entfällt); hrv.straps.unchecked (neu); hrv.strapNote.budget; Landing: straps.recommended (entfällt), straps.unchecked (neu)
- **Folgen:** Alle drei App-Sätze stehen in allen 8 Sprachen ({de,en,es,fr,nl,da,nb,sv}.extra.json), ebenso die Marke auf der Landingpage. tests/hrv.spec.ts:118 prüft nur den Namen «Polar H10» und bleibt grün. Kein Schema. Die Landingpage hat einen eigenen Bau.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a wollte «Empfohlen» wegen einer H10-Vergleichsstudie behalten. Entschieden: entfällt. Die Studie ist nur von a und nur teilweise gelesen, vergleicht die Gurte der Liste nicht miteinander und steht nicht im Code. a führte die Landingpage nur als Text; die Marke steht dort fest in index.html:501.

### 75. Studienhinweis beim Beep-Test: Lauf fälschlich als Messgrösse

`src/data/methodEvidence.ts`, Zeile 107 · **(c) streichen**

- **Heute im Code:** `de: '20-m-Shuttle-Run, FVC, FEV1, FEV1/FVC, FEF25/75, PEF, SDNN, RMSSD, pNN50, LF/HF, Blutdruck und Herzfrequenz.',`
- **Änderung:** Z. 107/108 ersetzen. de: «FVC, FEV1, FEV1/FVC, FEF25, FEF75, FEF25–75, PEF, SDNN, RMSSD, pNN50, TP, LF, HF, LF/HF, Blutdruck und Herzfrequenz. Gemessen vor und nach einem 20-m-Shuttle-Run; der Lauf ist die Belastung.» en: 'FVC, FEV1, FEV1/FVC, FEF25, FEF75, FEF25–75, PEF, SDNN, RMSSD, pNN50, TP, LF, HF, LF/HF, blood pressure and heart rate. Measured before and after a 20 m shuttle run; the run is the exercise load.' Es entfällt der Shuttle-Run als registrierte Messgrösse.
- **Begründung:** Heutiger Text bestätigt. Register NCT06549192 selbst gelesen (22.12.2026): 17 Hauptendpunkte, kein Shuttle-Run, keine Nebenendpunkte; der Lauf ist als Intervention eingetragen. Alter 6 bis 18 stimmt. Der Satz steht unter der Überschrift «Registrierte Messgrössen» (evidence.outcomes) und ist dort falsch.
- **Weitere Stellen:** src/data/methodEvidence.ts:108; src/features/tests/TestDetailScreen.tsx:174
- **Textschlüssel:** evidence.outcomes (bleibt); src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «20 m shuttle run, FVC, FEV1, FEV1/FVC, FEF25/75, PEF, SDNN, RMSSD, pNN50, LF/HF, blood pressure and heart rate.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich (Studie mit Kindern: kein Wert, keine Freigabe betroffen)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a bestätigt. Wortlaut umgestellt, damit nach der Überschrift «Registrierte Messgrössen» zuerst die Messgrössen stehen. c, weil kein Wert übernommen wird.

### 77. Lauftempo aus einem Test: Hinweis bei Strecken über Halbmarathon

`src/data/paceRules.ts`, Zeile 73 · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `maxM: 42195,`
- **Änderung:** Umfang nicht ändern: maxM 42195, minM 1500 und maxAgeDays 365 bleiben. 1) paceRules.ts: neues Feld im Typ PaceRule und in der Regel: cautionAboveM: 21100; version 1.1.0 -> 1.2.0. 2) startFlow.ts:110 paceOffers: im Objekt test das Feld caution: targetM != null && targetM > PACE_RULES[0].cautionAboveM ergänzen (Typ PaceOffers mitziehen). 3) StartSheet.tsx nach Z. 184 (im Block start-sheet-pace-why): wenn paceOffers.test.caution, eigene Zeile data-testid="start-sheet-pace-caution" mit t('startSheet.paceCaution') in text-warning. 4) limitations, letzter Eintrag: «Gültig für etwa 3,5–230 min Belastungsdauer.» ersetzen durch «Bereich 1500 m bis Marathon: Festlegung der App; der Volltext von 1981 ist nicht gelesen. Über Halbmarathon oft zu schnell (Vickers & Vertosick 2016).» 5) docs/training-starten.md Z. 125 ff. nachführen.
- **Neuer Wert:** cautionAboveM 21100 (nur Hinweis; Rechnung unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Bei Strecken über Halbmarathon kann dieses Tempo zu schnell sein. Nimm es nicht als feste Vorgabe.
- **Kommentar im Code:** // 21100: eigene Setzung, ab hier nur Hinweis. Anlass: Vickers & Vertosick 2016, doi:10.1186/s13102-016-0052-y.
- **Begründung:** Die obere Grenze ganz zu senken nimmt eine Funktion weg, deren Bereich (1,5 bis 42,2 km) in docs/training-starten.md und docs/offen.md festgehalten ist. Das soll der Betreiber entscheiden. Ein Hinweis genau dort, wo die Schätzung unsicher ist, ist die kleinste ehrliche Lösung. Hinweis zur Quelle (PubMed, Vickers & Vertosick 2016, https://doi.org/10.1186/s13102-016-0052-y, selbst gelesen): bei Freizeitläufern passte Riegel bis Halbmarathon, beim Marathon war die Zeit für etwa die Hälfte mindestens 10 Minuten zu schnell. Dort galten k = 1,07 und das längste frühere Rennen; die App rechnet mit eigenen Exponenten aus Tests bis 5 km. Darum b, nicht a.
- **Weitere Stellen:** src/domain/targetPace.ts:148 (keine Änderung); src/features/plan/startFlow.ts:110-119; src/features/workout/StartSheet.tsx:176-185; docs/training-starten.md:125-128; src/domain/runMetrics.ts:142 und src/features/runs/RunsDashboard.tsx:333 (Marathonprognose, eigene Anzeige, hier nicht geändert)
- **Textschlüssel:** startSheet.paceCaution (neu, 8 Sprachen); startSheet.testWhy (bleibt); plan.review.unreviewed (bleibt)
- **Folgen:** Ein neuer Schlüssel in 8 Sprachen. tests/trainingStartFlow.spec.ts:99 ff. und tests/riegel.spec.ts bleiben grün. Neuer Prüffall: 30 km mit Hinweis, 10 km ohne. Kein Schema.
- **Schutz:** schützt mehr (zusätzlicher Warnhinweis). Fachprüfung nötig; bleibt hinter Vorschauschalter, Kennzeichnung start-sheet-pace-review ist an der Stelle sichtbar
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Lesung a wollte maxM auf 21100 senken. Entschieden: nicht senken, sondern kennzeichnen, und die Senkung als Betreiberfrage stellen. Zusätzlicher Grund: die Läufe-Übersicht (RunsDashboard) zeigt weiter Marathonprognosen; nur eine Stelle zu sperren wäre uneinheitlich. Bis Halbmarathon genügt die heutige Kennzeichnung (Quelle, Evidenz niedrig, «Fachlich noch nicht geprüft»).

### 81. Halbmarathon: Aussage, was die Leistung bestimmt

`src/data/sportRationale.ts`, Zeile 121 · **(c) streichen**

- **Heute im Code:** `de: 'Erste Distanz, auf der Ökonomie und Ermüdungsresistenz über die reine Sauerstoffaufnahme dominieren. Die 10-km-Zeit sagt die Halbmarathonzeit nur so gut voraus, wie die Ökonomie hält.',`
- **Änderung:** Text ersetzen. de: «21,1 km, gut doppelt so lang wie 10 km. Die 10-km-Zeit sagt die Halbmarathonzeit nur ungefähr voraus.» en: '21.1 km, a little more than twice 10 km. A 10 km time predicts the half marathon time only roughly.' Es entfällt: «Erste Distanz, auf der Ökonomie und Ermüdungsresistenz … dominieren» und «nur so gut voraus, wie die Ökonomie hält».
- **Begründung:** Rangfolge der Einflüsse und der Zusammenhang mit der Ökonomie haben keine Quelle.
- **Weitere Stellen:** src/features/diagnostics/SportScreen.tsx:112; src/features/tests/TestCatalogScreen.tsx:181; src/features/assessments/AssessmentCreateScreen.tsx:244; src/features/diagnostics/BatteryScreen.tsx:84
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «The first distance where economy and fatigue resistance dominate over raw oxygen uptake. A 10 km time predicts the half only as far as economy holds.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: c bestätigt. Ihr Ersatztext («KYDON schaut besonders auf Laufökonomie …») wäre eine neue Behauptung; ersetzt durch Streckenangabe und vorsichtige Einschränkung.

### 82. Triathlon Sprint und Olympisch: «durchgehend nahe der Schwelle»

`src/data/sportRationale.ts`, Zeile 177 · **(c) streichen**

- **Heute im Code:** `de: '750 m / 20 km / 5 km. Kurz genug, dass durchgehend nahe der Schwelle gefahren und gelaufen wird — die Wechsel kosten hier anteilig am meisten.',`
- **Änderung:** Sprint (Z. 177/178) de: «750 m / 20 km / 5 km. Weil die Gesamtzeit kurz ist, fallen die Wechsel anteilig stärker ins Gewicht.» en: '750 m / 20 km / 5 km. Because total time is short, transitions take up a larger share of it.' Olympisch (Z. 181/182) de: «1,5 / 40 / 10 km. Drei getrennte Bestzeiten zeigen nicht, wie gut jemand nach dem Rad noch läuft.» en: '1.5 / 40 / 10 km. Three separate personal bests do not show how well someone still runs after the bike.' Es entfallen die Intensitätsaussage und «Die diagnostische Kernfrage».
- **Begründung:** «Durchgehend nahe der Schwelle» ist nicht belegt und liest sich wie eine Vorgabe. Der grössere Anteil der Wechsel folgt aus der kürzeren Gesamtzeit.
- **Weitere Stellen:** src/data/sportRationale.ts:181; src/features/diagnostics/SportScreen.tsx:112
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «750 m / 20 km / 5 km. Short enough to ride and run near threshold throughout — transitions cost proportionally the most here.»; src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «1.5 / 40 / 10 km. The core diagnostic question is running performance after the bike — a value three separate personal bests do not show.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** schützt mehr (Intensitätsaussage entfällt)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: c bestätigt, Wortlaut gekürzt und ohne «KYDON schaut besonders auf».

### 84. Dauer von Testbatterien: nur grobe Schätzung

`src/data/testBatteries.ts`, Zeile 222 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `const MINUTES_PER_TEST = 15`
- **Änderung:** Zahlen behalten. 1) DiagnosticsHub.tsx:119 und SportScreen.tsx:228: «{n} min» durch t('assessments.minutes', { count: … }) ersetzen. 2) assessments.minutes_one/_other: de «ca. {{count}} Min.», übrige Sprachen entsprechend; wirkt auch in AssessmentCreateScreen.tsx:360. 3) BatteryScreen.tsx: unter dem Kopf (Z. 89) eine kleine Zeile battery.durationRule. battery.duration und assessments.estimate sagen schon «Geschätzt» und bleiben. 4) Kommentar bei MINUTES_PER_TEST: «eigenen, genauer geschätzten Zeiten» -> «eigenen, ebenfalls nur geschätzten Zeiten».
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Dauer ist nur grob geschätzt.
- **Kommentar im Code:** // Eigene Setzung für die Planung, nicht gemessen.
- **Begründung:** Die Dauer ist eine Planungszahl und nie gemessen. Sie sperrt nichts. An zwei Stellen steht sie heute ohne «geschätzt» oder «ca.».
- **Weitere Stellen:** src/data/testBatteries.ts:46-163 (durationMinutes 90-150); src/data/testBatteries.ts:247; src/features/diagnostics/DiagnosticsHub.tsx:119; src/features/diagnostics/SportScreen.tsx:228; src/features/diagnostics/BatteryScreen.tsx:89; src/features/assessments/AssessmentCreateScreen.tsx:153, 360, 454
- **Textschlüssel:** assessments.minutes_one; assessments.minutes_other; battery.durationRule (neu, 8 Sprachen); battery.duration (bleibt); assessments.estimate_* (bleibt)
- **Folgen:** Zwei geänderte und ein neuer Schlüssel in 8 Sprachen. Kein Schema. Prüffälle zu Diagnostik und Testbatterien laufen lassen.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: b bestätigt; battery.duration bleibt unverändert, weil es schon «Geschätzte Dauer» heisst. Zusätzlich gefunden: AssessmentCreateScreen.tsx:153 rechnet mit 20 statt 15 Minuten je Test (freie Auswahl); beides eigene Setzung, dort als Schätzung beschriftet, keine Änderung nötig.

### 87. 1,5-Meilen-Lauf: «Verbreiteter Behörden- und Militärstandard»

`src/data/testCatalogAdditions.ts`, Zeile 391 · **(c) streichen**

- **Heute im Code:** `de: 'Zeitlauf über 2414 m. Verbreiteter Behörden- und Militärstandard.',`
- **Änderung:** Z. 391/392 ersetzen. de: «Zeitlauf über 2414 m (1,5 Meilen).» en: 'Timed run over 2414 m (1.5 miles).' Es entfällt der Satz zum Behörden- und Militärstandard.
- **Begründung:** Für die Verbreitung ist keine Quelle hinterlegt.
- **Weitere Stellen:** src/data/testCatalogAdditions.ts:392
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Timed run over 2414 m. A common standard in tactical and military testing.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a bestätigt.

### 88. 5-km-Lauf: «stärker von der aeroben Schwelle geprägt»

`src/data/testCatalogAdditions.ts`, Zeile 416 · **(c) streichen**

- **Heute im Code:** `de: 'Zeitlauf über 5 km. Längeres Zeitfenster als der Cooper-Test und dadurch stärker von der aeroben Schwelle geprägt.',`
- **Änderung:** Z. 416/417 ersetzen. de: «Zeitlauf über 5 km auf vermessener, flacher Strecke.» en: 'Timed 5 km run on a measured, flat route.' Es entfällt der ganze Vergleich mit dem Cooper-Test.
- **Begründung:** Der Vergleich zur Schwelle hat keine Quelle. Die Strecke steht so schon in der Anleitung.
- **Weitere Stellen:** src/data/testCatalogAdditions.ts:417
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Timed 5 km run. A longer time domain than the Cooper test and therefore more shaped by the aerobic threshold.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: c bestätigt. Ihr Ersatz («dauert länger als 12 Minuten») bringt nichts für den Nutzer und entfällt auch.

### 94. Bronco-Test: «für die aerobe Leistungsfähigkeit»

`src/data/testCatalogFieldV2.ts`, Zeile 183 · **(c) streichen**

- **Heute im Code:** `de: 'Fünf Durchgänge 20-40-60 m Pendellauf ohne Pause, 1200 m insgesamt. Mannschaftssporttest für die aerobe Leistungsfähigkeit.',`
- **Änderung:** Z. 183/184, zweiter Satz. de: «… 1200 m insgesamt. Ausdauertest aus dem Mannschaftssport.» en: '… 1200 m in total. An endurance test from team sport.' Es entfällt der Anspruch, die aerobe Leistungsfähigkeit zu messen. Einordnung unter Ausdauer (testClassification.ts:842) bleibt.
- **Begründung:** Keine gelesene Prüfung gegen eine gemessene Sauerstoffaufnahme hinterlegt. «Ausdauertest» beschreibt nur die Aufgabe.
- **Weitere Stellen:** src/data/testClassification.ts:842
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Five sets of 20-40-60 m shuttles without rest, 1200 m in total. A team-sport test of aerobic capacity.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Lesung a bestätigt.

### 99. Übertriebene Aussagen zu Gewicht, Untergrund und Gelände

`src/data/testCatalogFieldV2.ts`, Zeile 751 · **(c) streichen**

- **Heute im Code:** `de: 'Puppe oder Partner von hinten unter den Achseln greifen und 20 m rückwärts ziehen. Masse der Puppe eintragen und bei Wiederholung gleich lassen — sie bestimmt das Ergebnis mehr als alles andere.',`
- **Änderung:** Nur die Stärke streichen, die Aufforderung zum Festhalten bleibt. FieldV2 Z. 751: «— sie bestimmt das Ergebnis mehr als alles andere» -> «— sie beeinflusst das Ergebnis» ('it affects the result'). Extended Z. 160: «unterscheidet sich erheblich» -> «kann sich unterscheiden» ('can differ'). Extended Z. 194: «ein Höhenunterschied von zwanzig Metern verschiebt die Zeit deutlicher als ein Trainingsblock» -> «Höhenunterschiede verändern die Zeit» ('elevation changes the time'). SportSpecific Z. 315: «unterscheiden sich erheblich» -> «können sich unterscheiden» ('can differ'). Z. 374: «beides verändert die Zeit erheblich» -> «beides kann die Zeit verändern» ('both can change the time'). Z. 533: «sie verändert das Ergebnis erheblich» -> «sie kann das Ergebnis verändern» ('it can change the result'). Additions Z. 395: «verändern das Ergebnis deutlich» -> «können das Ergebnis verändern» ('can change the result').
- **Begründung:** Rangfolge und Stärke sind nicht untersucht. Der Hinweis, Bedingungen gleich zu halten, bleibt sinnvoll.
- **Weitere Stellen:** src/data/testCatalogExtended.ts:160; src/data/testCatalogExtended.ts:194; src/data/testCatalogSportSpecific.ts:315; src/data/testCatalogSportSpecific.ts:374; src/data/testCatalogSportSpecific.ts:533; src/data/testCatalogAdditions.ts:395; jeweils die englische Zeile dazu
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Grip the dummy or partner from behind under the arms and drag 20 m backwards. Enter the dummy mass and keep it the same when retesting — it drives the result more than anything else.»; src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «On a 25 m lane, each task down and back: sprint · drag a 41 kg sled backwards · lateral shuffle · carry two 18 kg kettlebells · sprint. No rest between segments, timed from the start to the final line. Record weights and surface: sled friction differs considerably between artificial turf and a gym floor.»; src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «After an easy warm-up, run 3.22 km (two miles) as fast as possible on a level course or track. Record the course and surface — twenty metres of elevation shift the time more than a training block does.»; src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Push a sled with fixed load over a measured distance. Record the surface in the note — turf and concrete differ considerably.»; src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «75 repetitions for time, full squat and target height reached. Record ball weight and target height — both change the time considerably.»; src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «One-minute steps with a fixed increment until failure. Record the increment in the note — it changes the result considerably.»; src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «After warming up, cover the distance as fast as possible, pacing evenly. Use a track or a measured flat route; terrain and wind change the result markedly.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a bestätigt. Zwei gleichartige Stellen zusätzlich gefunden: Extended Z. 194 (20 Höhenmeter gegen Trainingsblock) und Additions Z. 395.

### 104. FTP-Test: «etablierte Feldschätzung der Schwellenleistung»

`src/data/testCatalogSportSpecific.ts`, Zeile 502 · **(c) streichen**

- **Heute im Code:** `de: 'Die etablierte Feldschätzung der Schwellenleistung: 95 % der mittleren Leistung über 20 Minuten. Kein Laborwert.',`
- **Änderung:** 95 % bleibt, das ist die Rechenvorschrift. summary Z. 502/503 de: «Gebräuchliche Schätzung der FTP: 95 % der mittleren Leistung über 20 Minuten. Kein Laborwert, keine gemessene Schwelle.» en: 'Common estimate of FTP: 95 % of mean power over 20 minutes. Not a lab value, not a measured threshold.' formulaRegistry.ts:65: «Etablierte Schätzung der Schwellenleistung» -> «Gebräuchliche Schätzung der FTP»; der Rest der Notiz bleibt. Es entfällt die Gleichsetzung mit der Schwellenleistung.
- **Begründung:** Das Formelregister sagt selbst, dass der Wert für den Einzelnen nicht mit einer gemessenen Schwelle austauschbar ist. Der Kurztext darf nicht mehr behaupten.
- **Weitere Stellen:** src/domain/formulaRegistry.ts:65; src/data/testProcedureLibrary.ts:518
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «The established field estimate of threshold power: 95 % of mean power over 20 minutes. Not a lab value.»; formulaRegistry ftp_watt note (Code, nur deutsch)
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich. Fachprüfung nötig
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a bestätigt.

### 105. Rampentest: «weniger belastend» und «anaerobe Kapazität»

`src/data/testCatalogSportSpecific.ts`, Zeile 529 · **(c) streichen** · Risikogruppe

- **Heute im Code:** `de: 'Stufenweise Steigerung bis zur Ausbelastung. Kürzer und weniger belastend als ein 20-Minuten-Test, dafür stärker von der anaeroben Kapazität beeinflusst.',`
- **Änderung:** Z. 529/530 ersetzen. de: «Steigerung in Stufen von einer Minute bis zur Ausbelastung.» en: 'Increase in one-minute steps to exhaustion.' Es entfallen «Kürzer und weniger belastend als ein 20-Minuten-Test» und «stärker von der anaeroben Kapazität beeinflusst».
- **Begründung:** Heutiger Text bestätigt. Alle drei Vergleiche haben keine Quelle. «Weniger belastend» kann bei einem Test bis zur Ausbelastung zu Unrecht beruhigen. Die Stufendauer steht schon in der Anleitung (Z. 533).
- **Weitere Stellen:** src/data/testCatalogSportSpecific.ts:530
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Stepwise increase to exhaustion. Shorter and less taxing than a 20-minute test, but more influenced by anaerobic capacity.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** schützt mehr (Entlastungsaussage entfällt)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: c bestätigt. Auch «kürzer» entfällt, weil die Dauer von der Stufenhöhe abhängt und nicht belegt ist.

### 109. Aufbau mit Massband: «schon 20 cm verschieben die Zeit deutlich»

`src/data/testProcedure.ts`, Zeile 433 · **(c) streichen**

- **Heute im Code:** `de: 'Massband statt Schrittmass: schon 20 cm Abweichung im Aufbau verschieben die Zeit deutlich.',`
- **Änderung:** Z. 433/434 ersetzen. de: «Massband statt Schrittmass: Abweichungen im Aufbau verändern die Zeit.» en: 'Measure the layout with a tape, not by paces: differences in the layout change the time.' Es entfallen die Zahl 20 cm und «deutlich».
- **Begründung:** Die Grösse der Wirkung ist nicht belegt. Dass eine andere Strecke eine andere Zeit gibt, ist klar.
- **Weitere Stellen:** src/data/testProcedure.ts:434
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Measure the layout with a tape, not by paces: even 20 cm changes the time noticeably.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a bestätigt.

## 8. Kamera- und Signaltechnik

### 15. Mindestweg, damit eine Wiederholung zählt

`src/data/cameraExercises.ts`, Zeile 216 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `minAmplitudeDeg: 35, / export const MIN_AMPLITUDE_DEG = 35`
- **Änderung:** Werte behalten. Gemeinsamen sichtbaren Hinweis einbauen und Kommentar am Feld minAmplitudeDeg ergänzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Erkennungsschwelle von KYDON, keine Norm. Nicht an echten Aufnahmen geprüft.
- **Begründung:** Der Mindestweg verhindert, dass Zittern oder kleine Bewegungen als Wiederholung zählen. Er ist nur an künstlichen Daten bzw. eigenen Prüfsätzen abgestimmt. Ein kleinerer Wert würde eher zu viel zählen.
- **Weitere Stellen:** src/domain/repCounter.ts:93; src/domain/repCounter.ts:138; src/data/cameraExercises.ts:380; src/data/cameraExercises.ts:390; src/data/cameraExercises.ts:461; src/data/cameraExercises.ts:476; src/data/cameraExercises.ts:488
- **Textschlüssel:** workout.camera.ruleNote (neu)
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Nur eine Lesung; am Code geprüft. Wert bleibt, weil keine Quelle ihn ersetzt. Er steuert, was als Wiederholung zählt, darum sichtbarer Hinweis.

### 40. Annahme zur Schulterbreite ohne Frontkalibrierung

`src/domain/biomech/measure.ts`, Zeile 75 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const FRONT_RATIO_LOW = 0.6 / export const FRONT_RATIO_HIGH = 0.8`
- **Änderung:** 1) src/domain/biomech/measure.ts:75: FRONT_RATIO_HIGH = 1.06 (oberes Ende der eigenen Spanne 0,73–1,06 aus motionModels/signals.ts:161). FRONT_RATIO_LOW bleibt. 2) src/domain/biomech/release.ts: elbow_flex_turn_lr und elbow_flex_diff bei pull_up und lat_pulldown auf «nurPruefmodus» sperren. Dafür eine kleine Menge ohne Prozentangabe, die featureStatus vor FEATURE_RELEASES abfragt (keine Abweichungszahl erfinden). 3) Den Kommentar measure.ts:64–73 und docs/r12/biomechanik.md:97–98 angleichen. 4) Gemeinsamen Hinweis feedback.sum.ruleNote zeigen (nr 127).
- **Neuer Wert:** 1.06
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ist die Aufnahme zu unsicher, zeigt KYDON keinen Wert. Hinweise zur Bewegung kommen meist erst nach zwei auffälligen Wiederholungen.
- **Kommentar im Code:** Eigene Setzung: oberes Ende der Spanne der eigenen künstlichen Körper (0,73–1,06). Ohne Frontkalibrierung wird die Drehung eher überschätzt, u eher zu groß. Echte Aufnahmen können außerhalb der Spanne liegen. Seitenvergleich am Ellbogen bei Klimmzug und Latzug gesperrt: Liegen die Arme nicht in der Bildebene, deckt u die Drehung nicht ab, auch nicht mit Frontkalibrierung.
- **Begründung:** u ist wirklich zu klein. Der Median der eigenen Körper ist 0,94, also grösser als 0,8; eine leichte Drehung wird dann als null geschätzt. Eigene Rechnung mit symmetrischer Bewegung, 10–30° Drehung und 4 Körpern: Der Hinweis «links und rechts verschieden» kam beim Klimmzug falsch in 13 von 24 Sätzen, beim Latzug in 14 von 24. Mit 1,06 noch 3 und 4 von 24. Mit richtigem eigenem Verhältnis (wie nach Frontkalibrierung) 12 und 16 von 24. Der Wert allein löst es also nicht, und eine Kalibrierung auch nicht. Mit der Sperre sind es 0. Beim Schulterdrücken kam kein falscher Hinweis.
- **Weitere Stellen:** src/domain/biomech/measure.ts:263; src/domain/biomech/collector.ts:97; src/domain/motionModels/signals.ts:206; src/domain/biomech/index.ts:33; docs/r12/biomechanik.md:97; src/domain/biomech/release.ts:86; src/features/workout/CameraCounter.tsx:558; tests/biomech.spec.ts:338; tests/biomechCalibration.spec.ts:216
- **Textschlüssel:** feedback.sum.ruleNote (neu); feedback.hint.sideDiff
- **Folgen:** In einer Kopie geprüft (biomech, biomechCalibration, biomechRelease, biomechWiring, feedback): 113 grün, 2 rot. Anpassen: tests/biomech.spec.ts:338 und tests/biomechCalibration.spec.ts:216 (Hüftverschiebung ohne Frontkalibrierung hat keinen Wert, Grund view). Neuer Prüffall: Klimmzug und Latzug symmetrisch, gedreht, kein sideDiff-Hinweis. Ohne Frontkalibrierung fällt die Hüftverschiebung in fast allen Fällen weg. Gesperrte Werte werden weiter gespeichert und im Prüfmodus gezeigt, dort ohne Abweichungszeile. Keine Schemaversion. Neuer Schlüssel feedback.sum.ruleNote in 8 Sprachen, einmal in src/features/workout/feedback/SetFeedbackSummary.tsx zeigen. Ein Text für nr 40, 127, 129, 131, 154 und 156. checkLocale. Werte und gespeicherte Daten bleiben.
- **Schutz:** schützt mehr (breiteres Band, weniger falsche Hinweise; harte Regel 7)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Die Lesung a wollte nur 1,06. Die eigene Rechnung (sim/c1_front.ts, c1_front_kal.ts, c1_seiten.ts, c1_seiten_gesperrt.ts) zeigt, dass das nicht reicht. Darum zusätzlich die Sperre. Nur künstliche Körper ohne Perspektive.

### 52. Knie und Hüfte müssen zusammen beugen

`src/domain/motionModels/models.ts`, Zeile 49 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `value: 0.8, / value: 0.05, / value: 0.8,`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis (nr 15) zeigen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Erkennungsparameter von KYDON (basis parameter), nur synthetisch abgestimmt, keine Technikgrenze.
- **Begründung:** Die Merkmale verwerfen Zyklen, die nicht zur gewählten Übung passen; das schützt vor falschen Zählungen. Die Werte stammen nur vom künstlichen Körper.
- **Weitere Stellen:** src/domain/motionModels/models.ts:239; src/domain/motionModels/models.ts:394; src/domain/motionModels/models.ts:423; src/domain/motionModels/models.ts:447
- **Textschlüssel:** workout.camera.ruleNote (neu); motionModel.rejected
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Nur eine Lesung; am Code geprüft. Wert bleibt, weil keine Quelle ihn ersetzt. Er steuert, was als Wiederholung zählt, darum sichtbarer Hinweis.

### 53. Winkelgrenzen zur Erkennung der Übung

`src/domain/motionModels/models.ts`, Zeile 89 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `value: 55, / value: 40, / value: 20, / value: 50,`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis (nr 15) zeigen. Kein Text darf diese Winkel als richtige Technik darstellen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Erkennungsparameter von KYDON, keine Idealwinkel und keine Norm.
- **Begründung:** Die Merkmale verwerfen Zyklen, die nicht zur gewählten Übung passen; das schützt vor falschen Zählungen. Die Werte stammen nur vom künstlichen Körper.
- **Weitere Stellen:** src/domain/motionModels/models.ts:535; src/domain/motionModels/models.ts:713; src/domain/motionModels/models.ts (MOTION_MODELS ab Zeile 332)
- **Textschlüssel:** workout.camera.ruleNote (neu); motionModel.rejected
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Nur eine Lesung; am Code geprüft. Wert bleibt, weil keine Quelle ihn ersetzt. Er steuert, was als Wiederholung zählt, darum sichtbarer Hinweis.

### 54. Handhöhe in der Ablage

`src/domain/motionModels/models.ts`, Zeile 318 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `const RACK_LOW = -0.4 / const RACK_HIGH = 0.5`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis (nr 15) zeigen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Erkennungsparameter von KYDON, aus künstlichen Abläufen; nicht vermessen.
- **Begründung:** Die enge Zone trennt Umsetzen und Stossen vom Reissen. Liegt die Hand ausserhalb, wird eher nicht gezählt als falsch gezählt.
- **Weitere Stellen:** src/domain/motionModels/models.ts:829; src/domain/motionModels/models.ts:881
- **Textschlüssel:** workout.camera.ruleNote (neu)
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Nur eine Lesung; am Code geprüft. Wert bleibt, weil keine Quelle ihn ersetzt. Er steuert, was als Wiederholung zählt, darum sichtbarer Hinweis.

### 55. Haltezeit in der Ablage

`src/domain/motionModels/models.ts`, Zeile 327 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `const CLEAN_RACK_HOLD_S = 0.5 / const KB_RACK_HOLD_S = 0.3`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis (nr 15) zeigen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Annahme von KYDON, nicht vermessen.
- **Begründung:** Die Mindestdauer verhindert, dass ein Reissen als Umsetzen und Stossen zählt. Sehr schnelle Ausführungen werden eher nicht gezählt, das ist die vorsichtige Richtung.
- **Weitere Stellen:** src/domain/motionModels/models.ts:830; src/domain/motionModels/models.ts:882
- **Textschlüssel:** workout.camera.ruleNote (neu)
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Nur eine Lesung; am Code geprüft. Wert bleibt, weil keine Quelle ihn ersetzt. Er steuert, was als Wiederholung zählt, darum sichtbarer Hinweis.

### 61. Teilwiederholung unter der Hälfte des Umfangs

`src/domain/repCounter.ts`, Zeile 102 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const PARTIAL_REP_MIN_SHARE = 0.5`
- **Änderung:** Wert behalten. Gemeinsamen Hinweis (nr 15) zeigen. Die vorhandenen Texte bleiben.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** KYDON-Regel: Anteil am Median der gezählten Wiederholungen; nur an eigenen Daten gewählt.
- **Begründung:** Zählt lieber eine Wiederholung zu wenig: Ein Zyklus unter der Hälfte des üblichen Umfangs im Satz zählt nicht. Die Stufe stammt aus eigenen Prüfsätzen.
- **Weitere Stellen:** src/domain/repCounter.ts:111; src/domain/repCounter.ts:536; tests/motion/teilwiederholung.spec.ts:74; tests/motion/teilwiederholung-faelle.spec.ts:127
- **Textschlüssel:** workout.camera.ruleNote (neu)
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Abweichung von der Lesung a: motionModel.reason.partialRep wird nicht geändert. Die Regel steht schon in motionModel.partial und feedback.sum.maybePartial, mit dem Hinweis auf +1.

### 67. Technische Werte der Bildauswertung

`src/domain/barPath.ts`, Zeile 98 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `const BLUR_SIGMA = 1.2 / const BINS = 72`
- **Änderung:** Behalten. Kein sichtbarer Text.
- **Kommentar im Code:** Technischer Parameter, keine fachliche Schwelle.
- **Begründung:** Reine Technik: Bildverarbeitung, Punktindizes, Puffer und Speichergrenzen. Keine fachliche Aussage.
- **Weitere Stellen:** src/domain/barPathBody.ts:53; src/domain/biomech/calibration.ts:38; src/domain/biomech/calibration.ts:74; src/domain/biomech/collector.ts:27; src/domain/biomech/frontReps.ts:39; src/domain/biomech/measure.ts:46; src/domain/feedback/catalog.ts:87; src/domain/gait.ts:68; src/domain/jump.ts:81; src/domain/motionRecord.ts:82; src/domain/motionRecord.ts:717; src/domain/repCounter.ts:950
- **Folgen:** Nur Kommentar. Keine Prüffälle, Daten, Schemaversion oder Sprachen betroffen.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Reine Technik bestätigt. Werte aus der Sammlung, die Messwerte zeigen oder verbergen, stehen einzeln unter nr 122, 127, 129 und 154.

### 68. Kniebeugentiefe ohne Wettkampf-Etikett

`src/data/cameraExercises.ts`, Zeile 188 · **(c) streichen**

- **Heute im Code:** `const DEPTH: PositionCondition = { feature: 'depthReached', window: 'rep', test: { kind: 'below', a: same('hip'), b: same('knee') } }`
- **Änderung:** Das Etikett «Wettkampfregel» entfällt in allen sichtbaren und gesprochenen Texten. workout.camera.criterion.ipf_squat_depth = «Hüftpunkt unter Kniepunkt». workout.camera.say.criterion.ipf_squat_depth = «{{count}}. Hüftpunkt nicht unter dem Kniepunkt.» Neuer Text workout.camera.criterionNote unter der Kriteriumszeile (CameraCounter.tsx:760) und in der Zusammenfassung. cameraExercises.ts:201: «das PDF selbst ist nicht gelesen» ersetzen durch «Wortlaut am PDF 2026 (Version 3) gelesen; fachlich nicht abgezeichnet». Blockkommentar darüber ebenso. feedback/catalog.ts techniqueSpec.why: «die Grenze stammt aus der Quelle, nicht aus KYDON» ersetzen durch «die Regel stammt aus der Quelle, die Näherung über Gelenkpunkte von KYDON». Bedingung, Kennung und review unreviewed bleiben.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera vergleicht nur Gelenkpunkte. Das ist kein Kampfrichterurteil und kann zu großzügig sein.
- **Kommentar im Code:** Näherung an die IPF-Regel über Gelenkpunkte; kein Regelurteil.
- **Begründung:** Die IPF-Regel meint die Körperoberflächen (am PDF 2026 v3 gelesen, Squat, Rules of Performance 3). Die App vergleicht Gelenkpunkte, die Abweichung ist nicht vermessen. Das kann zu grosszügig sein und darf nicht wie ein Kampfrichterurteil wirken.
- **Weitere Stellen:** src/data/cameraExercises.ts:190; src/data/cameraExercises.ts:201; src/data/cameraExercises.ts:219; src/domain/repCounter.ts:1237; src/features/workout/CameraCounter.tsx:628; src/features/workout/CameraCounter.tsx:184; src/features/workout/CameraCounter.tsx:760; src/features/workout/feedback/hintText.ts:61; src/domain/feedback/catalog.ts:249; src/domain/biomech/catalog.ts:248; src/domain/biomech/catalog.ts:254
- **Textschlüssel:** workout.camera.criterion.ipf_squat_depth; workout.camera.say.criterion.ipf_squat_depth; workout.camera.criterionNote (neu)
- **Folgen:** 2 Texte geändert, 1 neu, je 8 Sprachen (en heute «Depth per IPF competition rule» und «Competition depth not reached.»). checkLocale. tests/feedback.spec.ts und tests/cameraCounter.spec.ts nutzen nur die Kennung. Auch nachziehen: biomech/catalog.ts:248 und 254, docs/kamera-zaehler.md:79–90, docs/quellenpruefung.md:54, docs/offen.md. Landingpage, public, content und marketing: kein solcher Text gefunden.
- **Schutz:** schützt mehr (kein scheinbares Regelurteil)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Berichtigung der Lesung a: Der Text ist heute in der ausgelieferten App sichtbar, weil der Vorschauschalter offen steht. Am Bildschirm steht «Regel ungeprüft · Vorschau», bei der Ansage fehlt die Kennzeichnung. Darum muss die Ansage selbst neutral sein.

### 69. Rückweg von 80 Prozent

`src/data/cameraExercises.ts`, Zeile 206 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `const base = { returnFraction: 0.8, record: [] as AngleId[], conditions: [] as PositionCondition[], criteria: [] as TechniqueCriterion[] } / returnFraction: 0.8,`
- **Änderung:** Wert behalten. Gemeinsamen Hinweis (nr 15) zeigen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Erkennungsschwelle von KYDON, keine Norm.
- **Begründung:** Erst 80 % Rückweg zählen verhindert, dass halb beendete Bewegungen zählen.
- **Weitere Stellen:** src/domain/repCounter.ts:139; src/domain/repCounter.ts:794; src/domain/repCounter.ts:801; src/domain/repCounter.ts:1077
- **Textschlüssel:** workout.camera.ruleNote (neu)
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Nur eine Lesung; am Code geprüft. Wert bleibt, weil keine Quelle ihn ersetzt. Er steuert, was als Wiederholung zählt, darum sichtbarer Hinweis.

### 70. Füße vom Boden beim Sprung

`src/data/cameraExercises.ts`, Zeile 436 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `conditions: [{ feature: 'flight', window: 'after', test: { kind: 'rise', point: mid('ankle'), fraction: 0.1, scale: ['hip', 'ankle'] } }],`
- **Änderung:** Wert behalten. Gemeinsamen Hinweis (nr 15) zeigen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Erkennungsschwelle von KYDON für «Füsse vom Boden»; keine Messung der Sprunghöhe.
- **Begründung:** Die Füsse müssen sichtbar steigen (10 % der Beinlänge), damit Zittern nicht als Sprung zählt. Das ist keine Sprunghöhe.
- **Textschlüssel:** workout.camera.feature.flight; workout.camera.ruleNote (neu)
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Nur eine Lesung; am Code geprüft. Wert bleibt, weil keine Quelle ihn ersetzt. Er steuert, was als Wiederholung zählt, darum sichtbarer Hinweis.

### 118. Grenzen der Hantelbahn

`src/domain/barPath.ts`, Zeile 842 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const RADIUS_TOLERANCE = 0.15 / export const AMBIGUITY_RATIO = 0.7 / export const MAX_REP_GAP_S = 0.1 / export const MIN_REP_COVERAGE = 0.6 / export const PERSPECTIVE_CORRECT_BELOW = 0.97 / const minTravel = opts.minTravelM ?? 0.15`
- **Änderung:** Werte behalten. Kurzen Hinweis im Ergebnis der Hantelbahn zeigen (neuer Schlüssel barPath.ruleNote).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Als Wiederholung zählt ein Hantelweg ab 15 cm. Fehlt die Scheibe zu lange im Bild, zeigt KYDON für diese Wiederholung kein Tempo.
- **Kommentar im Code:** Konstruktionsgrenzen von KYDON, nicht aus echten Videos abgeleitet.
- **Begründung:** Die Grenzen verwerfen unsichere Bilder und Wiederholungen, statt Werte zu erfinden. Sie stammen aus künstlichen Messreihen.
- **Weitere Stellen:** src/domain/barPath.ts:922; src/domain/barPath.ts:964; src/domain/barPath.ts:998; src/domain/barPath.ts:1496; src/domain/barPath.ts:1579; src/domain/barPathBody.ts:114; tests/barPathMessung.spec.ts:12; src/features/motion/BarPathScreen.tsx:458
- **Textschlüssel:** barPath.ruleNote (neu); barPath.abs.note
- **Folgen:** 1 neuer Text in 8 Sprachen, checkLocale. Werte unverändert, Prüffälle bleiben. Keine Schemaversion.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Text der Lesung a verworfen: «Lücken werden nicht ergänzt» stimmt nicht. Lücken bis 0,1 s überbrückt der Filter, und bis 40 Prozent der Bilder dürfen fehlen.

### 119. Scheibendurchmesser 45 cm

`src/domain/barPath.ts`, Zeile 908 · **(a) freie Quelle**

- **Heute im Code:** `this.plateM = opts.plateM ?? 0.45 / return Number.isFinite(v) && v >= 20 && v <= 60 ? v / 100 : null`
- **Änderung:** 45 cm behalten. barPath.plateSource: «45 cm ist der übliche Durchmesser großer Wettkampfscheiben. Andere Scheiben vorher nachmessen.» In src/data/barPathValidation.ts iwf_equipment (Zeile 54 und in sourceIds, Zeile 98) durch die PeerJ-Quelle ersetzen, fullTextChecked true. docs/r12/hantelanalyse.md:137 angleichen. Eingabegrenzen 20–60 cm bleiben.
- **Neuer Wert:** 0.45
- **Sichtbarer Text:** 45 cm ist der übliche Durchmesser großer Wettkampfscheiben. Andere Scheiben vorher nachmessen.
- **Kommentar im Code:** Vorgabe 450 mm: übliche Regelscheibe nach 10.7717/peerj.17789 (Methoden, Equipment). Die Quelle setzt das Maß voraus, sie misst die Scheibe nicht.
- **Quelle:** titel: Validation of a commercially available mobile application for velocity-based resistance training; autoren: Trowell, Carruthers Collins, Hendy, Drinkwater; jahr: 2024; doi: 10.7717/peerj.17789; fundstelle: PMC11283170, Methods, Abschnitt Equipment; was_sie_sagt: Die geprüfte App verfolgt übliche Regelscheiben von 450 mm Durchmesser; eine solche Scheibe muss auf der Stange und aussen sein.; gruppe: Kniebeuge und Bankdrücken mit Langhantel, Videoverfolgung der Scheibe; lizenz: CC BY 4.0; lizenz_beleg: Lizenztext CC BY 4.0 im Volltext bei PubMed Central gelesen; gelesen: ja (Methoden im Volltext selbst gelesen)
- **Begründung:** Die freie, begutachtete Arbeit prüft eine App, die 450-mm-Scheiben im Video verfolgt. Das ist dieselbe Verwendung. Die Verbandsseite war nicht lesbar, darum entfällt der Verbandsbezug.
- **Weitere Stellen:** src/features/motion/BarPathScreen.tsx:225; src/data/barPathValidation.ts:54; src/data/barPathValidation.ts:98; docs/r12/hantelanalyse.md:137
- **Textschlüssel:** barPath.plateSource; barPath.plateNote
- **Folgen:** barPath.plateSource in 8 Sprachen, checkLocale. Wert unverändert, keine Daten betroffen.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Eigene Werte vor dem Vergleich notiert: 450 mm, gleich wie Lesung a. Einschränkung: Die Quelle setzt das Mass voraus und misst es nicht; ihre Zollangabe ist falsch gerundet. 45 cm bestimmt die gezeigten Werte in m/s und cm.

### 120. Ab wann ein Geschwindigkeitsminimum gemeldet wird

`src/domain/barPath.ts`, Zeile 1151 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const DIP_MIN_REL = 0.06 / export const DIP_Z = 3`
- **Änderung:** Werte behalten. An barPath.phase.note den KYDON-Satz anhängen. Im Kommentar «übliche Signifikanzschwelle» streichen (nicht belegt).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Gemeldet wird erst ein Abfall ab 6 % der Spitze, der klar über dem Messrauschen liegt.
- **Kommentar im Code:** Eigene vorsichtige Schwelle (3 Streuungen und 6 % der Spitze); an echten Videos ungeprüft.
- **Begründung:** Ein Minimum wird erst gemeldet, wenn es deutlich grösser ist als das Rauschen. So wird eher nichts gemeldet als etwas Falsches. Beide Zahlen stammen aus eigener künstlicher Messreihe.
- **Weitere Stellen:** src/domain/barPath.ts:1145; src/domain/barPath.ts:1469; src/data/barPathValidation.ts (elliott_1989, fullTextChecked false)
- **Textschlüssel:** barPath.phase.note; barPath.phase.dip
- **Folgen:** barPath.phase.note in 8 Sprachen, checkLocale. Keine Wertänderung.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Text der Lesung a war kein ganzer Satz und nannte die Zahl nicht; neu gefasst. Der Wert steuert, ob eine Beobachtung erscheint.

### 122. Wann eine Kalibrierung angenommen wird

`src/domain/biomech/calibration.ts`, Zeile 42 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const CALIBRATION_LIMITS = { / minFrames: 20, / minDurationS: 1.5, / /** Rumpflänge in Bildhöhen: darunter zu weit weg (Körper kleiner als etwa 40 % des Bildes). */ / minDistance: 0.12, / /** darüber zu nah (Körper passt nicht ganz ins Bild). */ / maxDistance: 0.45, / /** Anteil Bilder mit allen Kernpunkten im Bild. */ / minInFrame: 0.8, / minVisibility: 0.5, / /** Spannweite (10.–90. Perzentil) der Rumpfmitte in Rumpflängen. */ / maxSpread: 0.08, / minReps: 3, / } as const`
- **Änderung:** Werte behalten. Kurzen Satz an calib.optional anhängen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Angenommen wird nur eine ruhige Aufnahme mit gut sichtbarem Körper.
- **Kommentar im Code:** Eigene Annahmen von KYDON für die Aufnahmequalität, nicht vermessen.
- **Begründung:** Die Grenzen lehnen unruhige, zu nahe oder zu ferne Aufnahmen ab. Der Nutzer sieht die Ablehnung, darum ist es nicht reine Technik.
- **Weitere Stellen:** src/domain/biomech/calibration.ts:38
- **Textschlüssel:** calib.optional; calib.issue.*
- **Folgen:** calib.optional in 8 Sprachen, checkLocale. Werte, Prüffälle und Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Abweichung von der Lesung a: nicht reine Technik, darum ein kurzer Text.

### 124. Fremde Gradzahlen zum Messfehler

`src/domain/biomech/catalog.ts`, Zeile 129 · **(c) streichen**

- **Heute im Code:** `const ERR_POSE = 'systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten'`
- **Änderung:** Keine Gradzahl bleibt. ERR_POSE neu: «systematische Abweichung der Gelenkmitten der Posenerkennung; für das Modell der App nicht bekannt — nicht in u enthalten». src/domain/biomech/sources.ts, washabaugh2022.supports: «Größenordnung des Messfehlers» streichen und ergänzen: «andere Posenmodelle, beim Gehen; nicht auf das Modell der App übertragbar». docs/r12/biomechanik.md (Merkmalstabelle und Zeile 243) nachziehen.
- **Begründung:** 3,7° und 5,1° stammen aus Washabaugh 2022: andere Posenmodelle, nur Gehen. Neben den Merkmalen wirken sie wie die Genauigkeit der App. Deren Fehler ist unbekannt.
- **Weitere Stellen:** src/domain/biomech/catalog.ts:182; src/domain/biomech/sources.ts:295; src/domain/biomech/measure.ts:25; docs/r12/biomechanik.md
- **Folgen:** tests/biomech.spec.ts:505 gleicht docs/r12/biomechanik.md mit dem Katalog ab; nach der Änderung laufen lassen. Kein i18n, keine Daten.
- **Schutz:** gleich (nur Dokumentation)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Es bleibt keine Zahl. Das Feld errors zeigt die App nirgends an. Die Herkunft ist über die Projektunterlagen geprüft, nicht am Original; darum wird nichts Neues daraus behauptet.

### 126. Mindestweg der Zählung von vorn

`src/domain/biomech/frontReps.ts`, Zeile 36 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const FRONT_MIN_DROP_PERCENT = 25`
- **Änderung:** Behalten. Kein Text. Vor einem Anschluss an die Oberfläche neu prüfen und dann kennzeichnen.
- **Kommentar im Code:** Ist schon als Annahme beschrieben; ergänzen: «noch nicht an die Oberfläche angeschlossen».
- **Begründung:** Die Frontzählung ruft kein Bildschirm auf (nur Export und Prüffälle). Der Kommentar nennt die Zahl schon eine Annahme.
- **Weitere Stellen:** src/domain/biomech/frontReps.ts:52; src/domain/biomech/index.ts:32
- **Folgen:** Nur Kommentar. Keine Prüffälle, Daten, Schemaversion oder Sprachen betroffen.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt: kein Bildschirm ruft die Zählung von vorn auf. Darum nicht sichtbar.

### 127. Mindestzahl Bilder für einen Messwert

`src/domain/biomech/measure.ts`, Zeile 33 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const MIN_FRAMES = 6 / export const MIN_COVERAGE = 0.6 / export const NOISE_K = 2.5`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis feedback.sum.ruleNote zeigen, Kommentar ergänzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ist die Aufnahme zu unsicher, zeigt KYDON keinen Wert. Hinweise zur Bewegung kommen meist erst nach zwei auffälligen Wiederholungen.
- **Kommentar im Code:** Eigene Festlegung von KYDON; NOISE_K ist kein statistisches 95-%-Mass.
- **Begründung:** Zu wenige Bilder ergeben keinen Wert. Das Rauschen geht mit Faktor 2,5 vorsichtig in die Unsicherheit ein.
- **Weitere Stellen:** src/domain/biomech/measure.ts:151; src/domain/biomech/measure.ts:152; src/domain/biomech/measure.ts:219; src/domain/biomech/measure.ts:236; src/domain/biomech/collector.ts:23
- **Textschlüssel:** feedback.sum.ruleNote (neu)
- **Folgen:** Neuer Schlüssel feedback.sum.ruleNote in 8 Sprachen, einmal in src/features/workout/feedback/SetFeedbackSummary.tsx zeigen. Ein Text für nr 40, 127, 129, 131, 154 und 156. checkLocale. Werte und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Abweichung von der Lesung a: nicht reine Technik, weil es Messwerte oder Hinweise zeigt oder verbirgt. Ein gemeinsamer Hinweis genügt.

### 129. Annahmen zur Messunsicherheit

`src/domain/biomech/measure.ts`, Zeile 74 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const FRONT_RATIO_LOW = 0.6 / export const SAGITTAL_TRAVEL = 0.3 / export const MIN_THIGH_IN_IMAGE = 0.5 / export const MIN_EXTENSION_DEG = 15 / const thr = Math.max(0.05 * range, 2.5 * 0.7 * hi.sigma)`
- **Änderung:** Werte behalten (FRONT_RATIO_HIGH siehe nr 40). Gemeinsamen Hinweis feedback.sum.ruleNote zeigen, Kommentar ergänzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ist die Aufnahme zu unsicher, zeigt KYDON keinen Wert. Hinweise zur Bewegung kommen meist erst nach zwei auffälligen Wiederholungen.
- **Kommentar im Code:** Eigene Annahmen von KYDON, ungeprüft (bei compute.ts 702/738/774 ergänzen).
- **Begründung:** Mindestbedingungen und Fehlerschätzung: Im Zweifel entsteht kein Wert oder eine grössere Unsicherheit. FRONT_RATIO_LOW 0,6 liegt unter der eigenen Spanne und überschätzt die Drehung, wie beschrieben.
- **Weitere Stellen:** src/domain/biomech/compute.ts:702; src/domain/biomech/compute.ts:738; src/domain/biomech/measure.ts:256
- **Textschlüssel:** feedback.sum.ruleNote (neu)
- **Folgen:** Neuer Schlüssel feedback.sum.ruleNote in 8 Sprachen, einmal in src/features/workout/feedback/SetFeedbackSummary.tsx zeigen. Ein Text für nr 40, 127, 129, 131, 154 und 156. checkLocale. Werte und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Abweichung von der Lesung a: nicht reine Technik, weil es Messwerte oder Hinweise zeigt oder verbirgt. Ein gemeinsamer Hinweis genügt.

### 131. Gesperrte Merkmale

`src/domain/biomech/release.ts`, Zeile 66 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `{ featureId: 'hand_foot_x_max', ruleId: 'deadlift', status: 'nurPruefmodus', maxDeviationPct: 56, deviationAt4mPct: -1, causes: ['depthDiff', 'lateralOffset', 'handNotBar'], conditions: COND }, / { featureId: 'bar_path_x', ruleId: 'deadlift', status: 'eingeschraenkt', maxDeviationPct: -10, deviationAt4mPct: -1, causes: ['cameraHeight', 'handNotBar'], conditions: COND },`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis feedback.sum.ruleNote zeigen, Kommentar ergänzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ist die Aufnahme zu unsicher, zeigt KYDON keinen Wert. Hinweise zur Bewegung kommen meist erst nach zwei auffälligen Wiederholungen.
- **Kommentar im Code:** Eigene künstliche Messung; nie als Genauigkeit der App zeigen.
- **Begründung:** Die Einträge sperren Merkmale nur oder schränken sie ein. Die Prozente stammen aus eigenen künstlichen Messungen und stehen nur im Prüfmodus.
- **Weitere Stellen:** src/domain/biomech/release.ts:68; src/domain/biomech/release.ts:75; tests/biomechRelease.spec.ts; docs/r12/biomechanik.md
- **Textschlüssel:** feedback.sum.ruleNote (neu)
- **Folgen:** Neuer Schlüssel feedback.sum.ruleNote in 8 Sprachen, einmal in src/features/workout/feedback/SetFeedbackSummary.tsx zeigen. Ein Text für nr 40, 127, 129, 131, 154 und 156. checkLocale. Werte und gespeicherte Daten bleiben. Zusätzliche Sperren siehe nr 40.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Abweichung von der Lesung a: nicht reine Technik, weil es Messwerte oder Hinweise zeigt oder verbirgt. Ein gemeinsamer Hinweis genügt.

### 144. Unruhige Zyklen nicht zählen

`src/domain/cycleStability.ts`, Zeile 24 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const STABILITY_ROM_FACTOR = 2 / export const STABILITY_SOURCE_JUMP_DEG = 12 / export const STABILITY_SOURCE_JUMP_SHARE = 0.25 / export const STABILITY_MIN_EFFICIENCY = 0.8 / export const STABILITY_MIN_REVERSALS = 2 / export const STABILITY_TURN_DEG = 6`
- **Änderung:** Werte behalten. Der gemeinsame Hinweis aus nr 15 gilt auch hier.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Kamera zählt nur Bewegungen mit genug Weg, die zur Übung passen. Prüfe die Zahl und korrigiere sie, wenn nötig.
- **Kommentar im Code:** Eigene Filterwerte von KYDON aus dem Prüfstand, keine Norm.
- **Begründung:** Verworfen wird nur ein Zyklus, der klein und unruhig ist. Das steuert die gezeigte Zahl und ist darum nicht reine Technik.
- **Weitere Stellen:** src/domain/repCounter.ts:651
- **Textschlüssel:** workout.camera.ruleNote (neu); motionModel.reason.unstable
- **Folgen:** Neuer Schlüssel workout.camera.ruleNote in 8 Sprachen (src/i18n/*.extra.json), einmal in src/features/workout/CameraCounter.tsx beim Zählstand zeigen. Ein Text für nr 15, 52, 53, 54, 55, 61, 69, 70 und 144. checkLocale. Werte, Prüffälle und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Abweichung von der Lesung a: nicht reine Technik. Der gemeinsame Hinweis genügt.

### 146. Wann die geschätzte Tiefe benutzt wird

`src/domain/depthReliability.ts`, Zeile 81 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const DEFAULT_DEPTH: DepthParams = { / minVisibility: 0.5, / noiseFrames: 15, / maxNoiseTrunk: 0.06, / jumpTrunk: 0.25, / swapTrunk: 0.2, / swapHoldS: 1, / boneTol: 0.25, / boneWindowS: 2, / maxTurnDegPerS: 120, / onS: 0.5, / offS: 0.5, / } /`
- **Änderung:** Behalten. Kein Text.
- **Kommentar im Code:** Bereits als Erkennungsparameter beschrieben; keine Ergänzung nötig.
- **Begründung:** Reine Signalverarbeitung: entscheidet, ob die geschätzte Tiefe benutzt wird. Der Kommentar sagt schon, dass sie nicht an echten Aufnahmen geprüft ist.
- **Folgen:** Keine.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt als Technik: Aufruf nur über src/domain/motionPipeline.ts. Kein eigener Text.

### 154. Wann und wie oft Hinweise kommen

`src/domain/feedback/catalog.ts`, Zeile 34 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const CONFIRM_REPS = 2 / export const LIGHT_HOLD_S = 2 / export const CAPTURE_COOLDOWN_S = 20 / export const MIN_GAP_S = 8 / export const MAX_IN_SET = 2 / export const HINT_DISPLAY_S = 4 / export const UNCERTAIN_FACTOR = 2 / export const HISTORY_MIN_REPS = 3`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis feedback.sum.ruleNote zeigen. Im Kommentar zu MAX_IN_SET die Lernforschung als «hier nicht geprüft» markieren.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ist die Aufnahme zu unsicher, zeigt KYDON keinen Wert. Hinweise zur Bewegung kommen meist erst nach zwei auffälligen Wiederholungen.
- **Kommentar im Code:** Gestaltungsparameter von KYDON. Genannte Literatur nicht geprüft, keine Zahl daraus.
- **Begründung:** Gestaltung: wie oft und wie lange Hinweise erscheinen. Wenige, bestätigte Hinweise sind die zurückhaltende Wahl.
- **Textschlüssel:** feedback.sum.ruleNote (neu)
- **Folgen:** Neuer Schlüssel feedback.sum.ruleNote in 8 Sprachen, einmal in src/features/workout/feedback/SetFeedbackSummary.tsx zeigen. Ein Text für nr 40, 127, 129, 131, 154 und 156. checkLocale. Werte und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Abweichung von der Lesung a: nicht reine Technik, weil es Messwerte oder Hinweise zeigt oder verbirgt. Ein gemeinsamer Hinweis genügt.

### 156. Rang der Technikhinweise

`src/domain/feedback/catalog.ts`, Zeile 224 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const TECHNIQUE_PRIORITY = 25`
- **Änderung:** Werte behalten. Gemeinsamen Hinweis feedback.sum.ruleNote zeigen, Kommentar ergänzen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ist die Aufnahme zu unsicher, zeigt KYDON keinen Wert. Hinweise zur Bewegung kommen meist erst nach zwei auffälligen Wiederholungen.
- **Kommentar im Code:** Reihenfolge von KYDON, keine fachliche Schwelle.
- **Begründung:** Nur eine Reihenfolge: Messwerte gehen vor Urteilen. Sie bestimmt aber mit, welcher Hinweis im Satz erscheint. Ungeprüfte Technikhinweise sind heute in der ausgelieferten App sichtbar, gekennzeichnet als «Regel ungeprüft · Vorschau».
- **Textschlüssel:** feedback.sum.ruleNote (neu)
- **Folgen:** Neuer Schlüssel feedback.sum.ruleNote in 8 Sprachen, einmal in src/features/workout/feedback/SetFeedbackSummary.tsx zeigen. Ein Text für nr 40, 127, 129, 131, 154 und 156. checkLocale. Werte und gespeicherte Daten bleiben.
- **Schutz:** gleich (kein Wert geändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Abweichung von der Lesung a: nicht reine Technik, weil es Messwerte oder Hinweise zeigt oder verbirgt. Ein gemeinsamer Hinweis genügt.

### 165. Laufanalyse: Erkennung der Bodenkontakte

`src/domain/gait.ts`, Zeile 89 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z89: export const GAIT_DEFAULTS: GaitOptions = { | Z90: minVisibility: 0.3, | Z91: scoreVisibility: 0.75, | Z92: hampelShare: 0.25, | Z93: gapShare: 0.25, | Z94: flatFrom: 0.15, | Z95: flatTo: 0.55, | Z96: flatWidth: 0.2, | Z97: approachShare: 0.15,`
- **Änderung:** Kommentar direkt über GAIT_DEFAULTS einfügen. Werte unverändert. Sichtbar: der gemeinsame Satz gait.ruleNote aus nr 167 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wann ein Wert oder Hinweis erscheint, hat KYDON selbst festgelegt.
- **Kommentar im Code:** /** Erkennungsparameter dieser App (aus dem eigenen Prüfstand übernommen), keine Norm; an echten Videos nicht geprüft. flat*/approach*/…Share sind Anteile der Schrittzeit. */
- **Begründung:** Nicht reine Technik. Die Sichtbarkeitsgrenze 0,75 bestimmt, welche Kontakte zählen. Bleiben weniger als 3, zeigt die App keine Kontaktzeit und keinen Fussaufsatz. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/gait.ts:89; src/domain/gait.ts:554; src/domain/gait.ts:568; src/domain/gait.ts:574; src/domain/gait.ts:581; src/domain/gait.ts:583; src/domain/gait.ts:716; src/domain/gait.ts:728; src/domain/gait.ts:742; src/domain/gait.ts:743; src/domain/gait.ts:821; src/domain/gait.ts:857
- **Folgen:** Kein eigener Text; Umsetzung mit nr 167. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Sichtbarkeitsgrenze 0,75 bestimmt, welche Kontakte zählen. Bleiben weniger als 3, zeigt die App keine Kontaktzeit und keinen Fussaufsatz. Kommentar nötig, aber die sichtbare Seite fehlte.

### 167. Laufanalyse: Mindestbildraten

`src/domain/gait.ts`, Zeile 924 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z924: export const GAIT_MIN_FPS = { contact: 100, strike: 100 } as const`
- **Änderung:** 1) Neuer Schlüssel gait.ruleNote (Text siehe sichtbarer_text). Anzeigen: GaitResult.tsx als eigener kleiner Absatz direkt unter der Marke gait-unvalidated (immer sichtbar), und RunAnalysisScreen.tsx, Funktion Start, unter der Liste gait-hints. Dieser Satz gilt auch für nr 165, 168, 170, 171, 172. 2) gait.record.fpsWhy berichtigen, neu: «Kontaktzeit, Flugzeit und Fußaufsatz gibt es erst ab {{fps}} Bildern/s.» Der Teil «darunter nur die Schrittfrequenz» entfällt: laut METRIC_REQUIREMENTS (gaitProfile.ts) gibt es Winkel und Schrittzeiten ab 25 und die Kniebeugung beim Aufsatz ab 60 Bildern/s. 3) Kommentar über GAIT_MIN_FPS ersetzen (kommentar_im_code). Werte unverändert; die Kommentare in gaitProfile.ts bleiben.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wann ein Wert oder Hinweis erscheint, hat KYDON selbst festgelegt.
- **Kommentar im Code:** /** / * Mindestbildrate für Kontaktzeit und Fußaufsatz: eigene Festlegung dieser App / * (aus lauf.py, `min_bildrate_kontaktzeit`), keine Norm, an echten Videos nicht / * geprüft. Unter 100 Bildern/s ist ein Bild länger als 10 ms. Beim Fußaufsatz / * liegt der Fehler je Schritt in der künstlichen Prüfung bei 30/60 Bildern/s / * bei ±13,5° / ±10,6° (95 %), größer als der Abstand der Klassengrenzen (9,6°). / */
- **Begründung:** Die Mindestbildraten entscheiden, ob ein Messwert erscheint. Das ist nicht reine Technik. Sie sind vorsichtig: im Zweifel wird nichts gezeigt. Im Kommentar steht «die Kontaktzeit liegt bei 200–300 ms» ohne Quelle; das entfällt.
- **Weitere Stellen:** src/domain/gait.ts:1010; src/domain/gait.ts:1024; src/domain/gaitProfile.ts:82; src/domain/gaitProfile.ts:84; src/domain/gaitProfile.ts:93; src/domain/gaitProfile.ts:94; src/domain/gaitProfile.ts:95; src/domain/gaitProfile.ts:96; src/domain/gaitProfile.ts:97; src/domain/gaitProfile.ts:98; src/domain/gaitProfile.ts:99; src/domain/gaitProfile.ts:100; src/domain/gaitProfile.ts:101; src/domain/gaitProfile.ts:102; src/domain/gaitProfile.ts:103; src/domain/gaitProfile.ts:104; src/domain/gaitProfile.ts:105; src/domain/gaitProfile.ts:106; src/domain/gaitProfile.ts:107; src/features/motion/RunAnalysisScreen.tsx:353
- **Textschlüssel:** gait.ruleNote (neu); gait.record.fpsWhy; gait.omit.frame_rate; gait.omit.missing_frames
- **Folgen:** 8 Sprachen (de, en, fr, es, nl, da, sv, nb; je *.extra.json), checkLocale laufen lassen. Prüffälle: tests/gait.spec.ts und tests/gaitProScreen.spec.ts (prüfen gait-hints nur auf «Hüfthöhe», «240» und «Von vorn oder hinten»; bleiben gültig), Bildschirmbreite prüfen. Keine Werte, gespeicherten Daten oder Schemaversion.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt. Eine Lesung b gibt es nicht. Abweichend entschieden: Der Code ist als Festlegung gekennzeichnet, aber die Grenze blendet Werte aus und die Oberfläche sagt nicht, dass sie von KYDON stammt. Zudem ist gait.record.fpsWhy sachlich falsch, und die in Lesung a genannten Schlüssel gait.reason.* gibt es nicht (richtig: gait.omit.*).

### 168. Laufanalyse: Mindestdauer, schräge Kamera, Hinweise

`src/domain/gait.ts`, Zeile 926 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z926: export const GAIT_MIN_DURATION_S = 5 | Z928: export const GAIT_MAX_OBLIQUE = 0.25 | Z991: if (a.uncertainLegShare > 0.2) warnings.push('uncertain_legs') | Z992: if (a.swappedFrames > 0.2 * a.duration * a.frameRate) warnings.push('feet_swapped') | Z994: if ((opts.droppedShare ?? 0) > 0.05) warnings.push('dropped_frames') | Z1013: if (ct.length < 3) contactTime = { shown: false, reason: 'too_few_contacts' } | Z1031: if (ang.length < 3) footStrike = { shown: false, reason: 'too_few_contacts' }`
- **Änderung:** 1) gait.ts: Kommentar über GAIT_MIN_DURATION_S ersetzen (kommentar_im_code). 2) RunAnalysisScreen.tsx Zeile 352: «seconds: 5» durch «seconds: GAIT_MIN_DURATION_S» ersetzen und GAIT_MIN_DURATION_S in Zeile 13 aus @/domain/gait importieren. 3) Sichtbar: der gemeinsame Satz gait.ruleNote aus nr 167 deckt diese Zahlen mit ab; keinen zweiten Text anlegen. Werte unverändert. Freiwillig: gait.warn.short und gait.error.hint nennen die 5 s fest im Text; die 5 % fehlenden Bilder stehen doppelt (gait.ts:994 und RunAnalysisScreen.tsx:248). Beides stimmt heute überein.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wann ein Wert oder Hinweis erscheint, hat KYDON selbst festgelegt.
- **Kommentar im Code:** /** / * Mindestdauer (Aufnahmehinweis): unter 5 s wird nur gewarnt. Eine Frequenz gibt / * es erst, wenn mindestens ein Bein 3 Aufsätze hat. Diese Zahl, `GAIT_MAX_OBLIQUE` / * und die Warnschwellen in `gaitReport` (0,2, 0,05, mindestens 3 Kontakte) sind / * eigene Festlegungen dieser App, keine Norm, an echten Videos nicht geprüft. / */
- **Begründung:** Nicht reine Technik. Die Grenzen lösen sichtbare Hinweise aus. Eine schräge Kamera (über 0,25) blendet Winkel aus, zu wenige Kontakte oder Doppelschritte blenden Werte aus. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/gait.ts:926; src/domain/gait.ts:928; src/domain/gait.ts:989; src/domain/gait.ts:990; src/domain/gait.ts:1028; src/domain/gaitProfile.ts:85; src/domain/gaitProfile.ts:86; src/domain/gaitProfile.ts:248; src/domain/gaitProfile.ts:253; src/domain/gaitProfile.ts:260; src/domain/gaitProfile.ts:281; src/domain/gaitProfile.ts:285; src/domain/gaitProfile.ts:294; src/domain/gaitProfile.ts:301; src/domain/gaitProfile.ts:397; src/features/motion/RunAnalysisScreen.tsx:352; src/features/motion/RunAnalysisScreen.tsx:248
- **Textschlüssel:** gait.record.length; gait.warn.short; gait.warn.oblique; gait.warn.uncertain_legs; gait.warn.feet_swapped; gait.warn.dropped_frames; gait.omit.oblique; gait.omit.too_few_contacts; gait.omit.too_few_cycles; gait.error.hint
- **Folgen:** Anzeige bleibt gleich (5 s). Prüffall tests/gait.spec.ts. Text mit nr 167. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Grenzen lösen sichtbare Hinweise aus. Eine schräge Kamera (über 0,25) blendet Winkel aus, zu wenige Kontakte oder Doppelschritte blenden Werte aus. Kommentar nötig, aber die sichtbare Seite fehlte. «seconds: 5» in Zeile 352 bestätigt. Zusätzlich gefunden: der heutige Kommentar «unter 3 Aufsätzen je Bein gibt es keine Frequenz» ist ungenau; cadenceFromContacts rechnet auch mit nur einem Bein. In der Ansicht von vorn oder hinten fehlt der Hinweis «kürzer als 5 s» ganz (kein Teil dieser Änderung).

### 170. Laufanalyse: ab wann ein Bild als fehlend gilt

`src/domain/gaitTimebase.ts`, Zeile 37 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z37: export const GAP_FACTOR = 1.5`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Dateikopf, Abschnitt «FESTLEGUNGEN DIESER APP (technisch, nicht sportwissenschaftlich)», nennt 1,5 mit Herleitung. Sichtbar: der gemeinsame Satz gait.ruleNote aus nr 167 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wann ein Wert oder Hinweis erscheint, hat KYDON selbst festgelegt.
- **Begründung:** Nicht reine Technik. Die Zahl der fehlenden Bilder steht im Ergebnis und führt über 5 % zum Hinweis «Beim Lesen wurden Bilder übersprungen». Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/gaitTimebase.ts:142; src/domain/gaitTimebase.ts:146
- **Folgen:** Kein eigener Text; Umsetzung mit nr 167. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Zahl der fehlenden Bilder steht im Ergebnis und führt über 5 % zum Hinweis «Beim Lesen wurden Bilder übersprungen». Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 171. Laufanalyse: «variable Bildrate» und Zeitlupe

`src/domain/gaitTimebase.ts`, Zeile 39 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z39: export const VARIABLE_JITTER = 0.05 | Z41: export const SLOW_MIN_FACTOR = 1.2`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Dateikopf «FESTLEGUNGEN DIESER APP» nennt 5 % und Faktor 1,2 mit Begründung. Sichtbar: der gemeinsame Satz gait.ruleNote aus nr 167 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wann ein Wert oder Hinweis erscheint, hat KYDON selbst festgelegt.
- **Begründung:** Nicht reine Technik. Die 5 % bestimmen den sichtbaren Text «variable Bildrate». Der Faktor 1,2 bestimmt, ob Zeiten umgerechnet werden; darunter bleibt auch eine Angabe des Nutzers ohne Wirkung. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/gaitTimebase.ts:41; src/domain/gaitTimebase.ts:131; src/domain/gaitTimebase.ts:171; src/domain/gaitTimebase.ts:207
- **Folgen:** Kein eigener Text; Umsetzung mit nr 167. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die 5 % bestimmen den sichtbaren Text «variable Bildrate». Der Faktor 1,2 bestimmt, ob Zeiten umgerechnet werden; darunter bleibt auch eine Angabe des Nutzers ohne Wirkung. Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 172. Laufanalyse: Erkennung der Filmrichtung

`src/domain/gaitView.ts`, Zeile 38 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z38: export const FRONTAL_SHOULDER_RATIO = 0.65 | Z39: export const CROSSES_LEGS = 1 | Z40: export const APPROACH_SCALE = 0.15`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Dateikopf «FESTLEGUNGEN (technisch, an echten Videos noch zu prüfen, Stufe 3)» nennt alle drei. Sichtbar: der gemeinsame Satz gait.ruleNote aus nr 167 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ab wann ein Wert oder Hinweis erscheint, hat KYDON selbst festgelegt.
- **Begründung:** Nicht reine Technik. Die erkannte Ansicht bestimmt, welche Werte erscheinen (METRIC_REQUIREMENTS). Der Nutzer kann die Ansicht selbst ändern. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/gaitView.ts:114; src/domain/gaitView.ts:129; src/domain/gaitView.ts:130
- **Folgen:** Kein eigener Text; Umsetzung mit nr 167. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die erkannte Ansicht bestimmt, welche Werte erscheinen (METRIC_REQUIREMENTS). Der Nutzer kann die Ansicht selbst ändern. Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 180. Sprunganalyse: Mindestbildrate

`src/domain/jump.ts`, Zeile 66 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z66: export const JUMP_MIN_FPS = 100`
- **Änderung:** 1) Kommentar über JUMP_MIN_FPS ersetzen (kommentar_im_code). Wert 100 bleibt. 2) Neuer Schlüssel jump.ruleNote (Text siehe sichtbarer_text). Anzeigen: JumpResult.tsx im Bereich jump-timing als letzter kleiner Absatz (immer sichtbar), und JumpAnalysisScreen.tsx im Bereich jump-setup unter der Liste. Er gilt auch für nr 183 und 185. 3) docs/r12/sprungdiagnostik.md Zeile 61 und 84: «120–240 B/s» genau zuordnen: 120 Hz Balsalobre-Fernández 2015, 240 Bilder/s Haynes 2019 (iPhone 6), Gallardo-Fuentes 2016 Bildrate nicht nachgelesen. 4) docs/workout-player-vorschlaege.md Zeile 136: «bei 240 Hz (Balsalobre-Fernández 2015 …)» ist falsch; diese Arbeit nahm mit 120 Hz auf.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Mindestbildrate und die Grenzen für Hinweise hat KYDON selbst festgelegt.
- **Kommentar im Code:** /** / * Mindestens so viele echte Bilder je Sekunde, sonst keine Werte. Eigene / * Festlegung dieser App (wie `GAIT_MIN_FPS.contact`), nicht vermessen; keine / * der Arbeiten nennt eine Untergrenze. Zum Vergleich, beide mit Handmarkierung: / * Balsalobre-Fernández 2015 (doi:10.1080/02640414.2014.996184) nahm mit 120 Hz / * auf, Haynes 2019 (doi:10.23736/S0022-4707.18.08195-1) mit einem iPhone 6, / * dessen Kamera dort mit 240 Bildern/s angegeben ist. / */
- **Begründung:** 100 Bilder/s ist eine eigene Grenze: darunter zeigt die App keine Werte. Belegt sind nur Aufnahmeraten der Vergleichsarbeiten, keine Mindestrate. Mit 100 liegt die Grenze unter beiden; das ist kein Beleg für 100.
- **Weitere Stellen:** src/domain/jump.ts:293; docs/r12/sprungdiagnostik.md:61; docs/r12/sprungdiagnostik.md:84; docs/workout-player-vorschlaege.md:136
- **Textschlüssel:** jump.ruleNote (neu); jump.setup.slow; jump.timing.issue.fps; jump.result.omit.timing
- **Folgen:** 8 Sprachen (de, en, fr, es, nl, da, sv, nb; je *.extra.json), checkLocale laufen lassen. Prüffall tests/jumpScreen.spec.ts (nur Marke «nicht validiert»; bleibt gültig). Texte mit der festen 100 bleiben richtig. Keine Werte, gespeicherten Daten oder Schemaversion.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a wollte die Spanne streichen und nur 120 Hz nennen; sie las von den anderen Arbeiten nur die Zusammenfassung. Selbst am Original geprüft: Balsalobre-Fernández (Autorenfassung, Methode) 120 Hz. Haynes (angenommene Fassung, uhra.herts.ac.uk 7054) nennt iPhone 6 und in den Einschränkungen 240 fps. Damit tragen zwei von drei Quellen die Bildrate, nicht nur eine. Gallardo-Fuentes: Zusammenfassung ohne Bildrate, Volltext nicht frei; Quelle entfällt im Kommentar. Zudem fehlte der sichtbare Hinweis. Offen bleibt der bekannte Punkt aus docs/offen.md: genau 100 Bilder/s können durch Rundung abgelehnt werden.

### 183. Sprunganalyse: Stand, Flug und Aufnahmehinweise

`src/domain/jump.ts`, Zeile 83 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z83: const VIS = 0.5 | Z85: const STILL_S = 0.3 | Z87: const STILL_REL = 0.025 | Z401: if (poseShare < 0.3) return { ...base, signals: null, signalsIssue: 'no_person' } | Z423: const tol = (input.test === 'slj' ? 0.15 : 0.06) * legPx | Z428: const p98 = lowSorted.length ? lowSorted[Math.floor(0.98 * (lowSorted.length - 1))] : NaN | Z482: const thrPx = Math.max(3 * noisePx, 0.01 * legPx, 1) | Z751: const minPeak = Math.max(2 * sig.thrPx, 0.03 * sig.legPx) | Z761: if (peak < minPeak || dur < 0.06) { | Z788: if (!before.length || Math.max(...before.map((k) => sig.h[k])) < 0.08 * sig.legPx) return { ok: false, reason: 'dj_no_drop' } | Z289: const irregular = steps.length && finite(stepFile) ? steps.filter((d) => Math.abs(d - stepFile) > 0.25 * stepFile).length / steps.length : 0 | Z1111: if (clip.timing.irregular > 0.1) warnings.add('irregular_frames') | Z1112: if (sig && sig.poseShare < 0.8) warnings.add('pose_gaps')`
- **Änderung:** Sammelkommentar direkt über «const VIS» einfügen. Werte unverändert. Sichtbar: der gemeinsame Satz jump.ruleNote aus nr 180 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Mindestbildrate und die Grenzen für Hinweise hat KYDON selbst festgelegt.
- **Kommentar im Code:** // Erkennungsparameter dieser Auswertung (VIS, STILL_* und die Zahlen im Rumpf von / // Körpersignalen, Kontakten und Bericht): eigene Festlegungen, keine Norm, / // nur synthetisch geprüft.
- **Begründung:** Nicht reine Technik. Die Grenzen führen zu sichtbaren Meldungen (keine Person, kein ruhiger Stand, kein Fallen von der Box) und zu Hinweisen (Bildabstände, fehlende Person). Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/jump.ts:83; src/domain/jump.ts:85; src/domain/jump.ts:87; src/domain/jump.ts:312; src/domain/jump.ts:364; src/domain/jump.ts:368
- **Textschlüssel:** jump.warn.pose_gaps; jump.warn.irregular_frames; jump.warn.floor_from_contact; jump.signals.no_person; jump.signals.no_stand; jump.fail.dj_no_drop
- **Folgen:** Kein eigener Text; Umsetzung mit nr 180. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Grenzen führen zu sichtbaren Meldungen (keine Person, kein ruhiger Stand, kein Fallen von der Box) und zu Hinweisen (Bildabstände, fehlende Person). Kommentar nötig, aber die sichtbare Seite fehlte.

### 185. Sprunganalyse: Landung gebeugt, Gegenbewegung, Halten

`src/domain/jump.ts`, Zeile 98 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z98: const LANDING_DROP_REL = 0.03 | Z100: const SJ_DIP_REL = 0.03 | Z102: const SJ_HOLD_S = 0.5`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: jede der drei Konstanten ist mit «Gesetzt» bzw. «Erkennungsparameter, keine Norm» bezeichnet. Die Warnungen nennen die Zahlen nicht; der Verweis auf Linthorne in jump.warn.landing_flexed stützt nur die Richtung des Fehlers (hier nicht nachgeprüft). Sichtbar: der gemeinsame Satz jump.ruleNote aus nr 180 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Mindestbildrate und die Grenzen für Hinweise hat KYDON selbst festgelegt.
- **Begründung:** Nicht reine Technik. Die drei Grenzen lösen sichtbare Hinweise zur Ausführung aus. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/jump.ts:98; src/domain/jump.ts:100; src/domain/jump.ts:102; src/domain/jump.ts:965; src/domain/jump.ts:971; src/domain/jump.ts:980
- **Textschlüssel:** jump.warn.landing_flexed; jump.warn.sj_countermovement; jump.warn.sj_no_hold
- **Folgen:** Kein eigener Text; Umsetzung mit nr 180. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die drei Grenzen lösen sichtbare Hinweise zur Ausführung aus. Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte. Der Verweis auf Linthorne 2001 in jump.warn.landing_flexed wurde hier nicht am Original geprüft.

### 191. Kamerazähler: wann eine Wiederholung nicht bewertbar ist

`src/domain/motionModels/evaluate.ts`, Zeile 26 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z26: export const MIN_CYCLE_FRAMES = 4 | Z34: export const MIN_MEAN_VISIBILITY = 0.6 | Z42: export const VIEW_CONFLICT_SHARE = 0.6 | Z52: export const AFTER_WINDOW_S = 1 | Z58: export const DROP_PER_KNEE_MIN_DEG = 20 | Z87: export const ONE_HAND_SHARE = 0.5`
- **Änderung:** Code: nichts zu tun, jede Konstante ist als Verarbeitungsgrenze oder Erkennungsparameter begründet. Neuer Schlüssel feedback.sum.ruleNote (Text siehe sichtbarer_text). Anzeigen: SetFeedbackSummary.tsx als kleiner Absatz direkt unter feedback-summary-count, immer sichtbar (auch gezählte Wiederholungen beruhen auf diesen Grenzen). Das Livebild bleibt unverändert; dort steht schon «Schätzung». Der Satz gilt auch für nr 193, 194, 196 bis 199, 215 bis 218 und 220.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik: die Grenzen entscheiden, ob eine Wiederholung zählt, und der Grund steht sichtbar da («nicht bewertbar»). Die Werte bleiben.
- **Weitere Stellen:** src/domain/motionModels/evaluate.ts:26; src/domain/motionModels/evaluate.ts:34; src/domain/motionModels/evaluate.ts:42; src/domain/motionModels/evaluate.ts:58; src/domain/motionModels/evaluate.ts:87; src/domain/motionModels/evaluate.ts:280; src/domain/motionModels/evaluate.ts:324; src/domain/motionModels/evaluate.ts:326; src/domain/motionModels/evaluate.ts:369; src/domain/motionModels/evaluate.ts:381; src/domain/motionModels/evaluate.ts:383; src/domain/motionModels/evaluate.ts:389; src/domain/motionModels/evaluate.ts:406; src/domain/motionModels/signals.ts:281; src/domain/motionModels/signals.ts:351; src/domain/motionModels/signals.ts:362
- **Textschlüssel:** feedback.sum.ruleNote (neu); feedback.sum.notCounted; motionModel.skipped; motionModel.unassessable; motionModel.rejected; motionModel.reason.*
- **Folgen:** 8 Sprachen (de, en, fr, es, nl, da, sv, nb; je *.extra.json), checkLocale laufen lassen. Prüffälle zur Zusammenfassung nach dem Satz (data-testid feedback-summary) laufen lassen. Keine Werte, gespeicherten Daten oder Schemaversion.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt. Eine Lesung b gibt es nicht. Abweichend entschieden: Kennzeichnung im Code vorhanden und richtig, aber das Ergebnis ist sichtbar und trug nur die Marke «Schätzung aus dem Kamerabild», nicht die Herkunft der Grenzen.

### 192. Kamerazähler: extremstes Einzelbild weglassen

`src/domain/motionModels/evaluate.ts`, Zeile 60 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z60: const ROBUST_FROM = 8 | Z146: const robustMin = (e: Extremes) => (e.n >= ROBUST_FROM ? e.lo2 : e.lo1)`
- **Änderung:** Kommentar über ROBUST_FROM ersetzen. Wert 8 bleibt.
- **Kommentar im Code:** /** / * Ab so vielen Bildern zählen Minimum und Maximum ohne das extremste / * Einzelbild (Schutz gegen Ausreißer). Bei weniger Bildern bliebe vom Umfang / * zu wenig. 8 ist eine eigene Verarbeitungsgrenze, nicht vermessen. / */
- **Begründung:** Reine Signalverarbeitung bzw. Erkennung. Keine Norm, keine Aussage über die Person. Die Zahl hat heute keine Begründung.
- **Weitere Stellen:** src/domain/motionModels/evaluate.ts:60; src/domain/motionModels/evaluate.ts:146; src/domain/motionModels/evaluate.ts:147
- **Folgen:** Keine. Nur Kommentar im Code; keine Werte, Prüffälle, gespeicherten Daten, Schemaversion oder Sprachen betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, kein sichtbarer Text. Eine Lesung b gibt es nicht. Bestätigt: Rechenvorgabe, ohne eigene Meldung an der Oberfläche; wirkt nur mittelbar über das geglättete Signal.

### 193. Kamerazähler: «Erkennung unsicher»

`src/domain/motionModels/evaluate.ts`, Zeile 74 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z74: export const UNCERTAIN_VISIBILITY = 0.75`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Kommentar «Verarbeitungsgrenzen, nicht an Aufnahmen vermessen» mit Begründung. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik. Die Grenze bestimmt, ob «Erkennung unsicher» oder «passt nicht zur Übung» dasteht. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/motionModels/evaluate.ts:392
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Grenze bestimmt, ob «Erkennung unsicher» oder «passt nicht zur Übung» dasteht. Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 194. Kamerazähler: was als knapp verfehlt gilt

`src/domain/motionModels/evaluate.ts`, Zeile 75 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z75: const UNCERTAIN_DEG = 5 | Z76: const UNCERTAIN_REL = 0.05`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: derselbe Kommentarblock nennt 5° bzw. 0,05 oder 5 % als nicht vermessene Verarbeitungsgrenzen. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik. Die Grenze bestimmt, ob «Erkennung unsicher» oder «passt nicht zur Übung» dasteht. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/motionModels/evaluate.ts:75; src/domain/motionModels/evaluate.ts:76; src/domain/motionModels/evaluate.ts:80
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Grenze bestimmt, ob «Erkennung unsicher» oder «passt nicht zur Übung» dasteht. Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 196. Kamerazähler: Merkmale der Übungen

`src/domain/motionModels/models.ts`, Zeile 115 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z115: const HANDS_BELOW_HEAD: MotionRequirement = { | Z221: const STEP_STANCE: MotionRequirement = { | Z243: const SHOULDERS_STILL: MotionRequirement = { | Z254: const HANDS_FIXED: MotionRequirement = { | Z318: const RACK_LOW = -0.4 | Z319: const RACK_HIGH = 0.5`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Dateikopf: «SCHWELLEN: Erkennungsparameter oder Teil einer Merkmalsdefinition … Keine Idealwinkel, keine Normen, keine Technikurteile»; jedes Merkmal hat basis und why. Die why-Texte werden in der Oberfläche nicht angezeigt. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik. Die Merkmale bestimmen, ob eine Wiederholung zählt. Der Grund steht sichtbar da («passt nicht zur Übung …»). Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Merkmale bestimmen, ob eine Wiederholung zählt. Der Grund steht sichtbar da («passt nicht zur Übung …»). Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 197. Kamerazähler: Ansicht mit Tiefe

`src/domain/motionModels/signals.ts`, Zeile 178 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z178: export const VIEW_DEPTH_FRONT_MAX_DEG = 25 | Z179: export const VIEW_DEPTH_SIDE_MIN_DEG = 65`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Kommentar «Erkennungsparameter», Herleitung und Hinweis, dass erst reale Aufnahmen das Rauschen zeigen. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik. Die Ansicht kann eine Wiederholung ausschliessen («falsche Ansicht», «Kamera steht schräg»). Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/motionModels/signals.ts:178; src/domain/motionModels/signals.ts:179; src/domain/motionModels/signals.ts:266
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Ansicht kann eine Wiederholung ausschliessen («falsche Ansicht», «Kamera steht schräg»). Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 198. Kamerazähler: Bezugslängen für die Ansicht

`src/domain/motionModels/signals.ts`, Zeile 206 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z206: export const VIEW_SHOULDER_FRONT = 0.94 | Z207: export const VIEW_HIP_FRONT = 0.42 | Z208: export const VIEW_FOOT_SIDE = 0.5`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Kommentar: Mediane am eigenen Prüfstand (Bildgeometrie am Generator), an realen Aufnahmen nicht geprüft (Stufe 3). Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik. Aus den Längen folgt die Ansicht; sie kann eine Wiederholung ausschliessen. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/motionModels/signals.ts:206; src/domain/motionModels/signals.ts:207; src/domain/motionModels/signals.ts:208; src/domain/motionModels/signals.ts:233; src/domain/motionModels/signals.ts:234
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Aus den Längen folgt die Ansicht; sie kann eine Wiederholung ausschliessen. Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 199. Kamerazähler: Ansicht ohne Tiefe

`src/domain/motionModels/signals.ts`, Zeile 209 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z209: export const VIEW_SEGMENTS_FRONT_MAX_DEG = 38 | Z210: export const VIEW_SEGMENTS_SIDE_MIN_DEG = 62`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: derselbe Kommentarblock begründet 38° und 62° aus den Verteilungen des eigenen Prüfstands, als nicht an realen Aufnahmen geprüft bezeichnet. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik. Die Ansicht kann eine Wiederholung ausschliessen («falsche Ansicht», «Kamera steht schräg»). Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/motionModels/signals.ts:209; src/domain/motionModels/signals.ts:210; src/domain/motionModels/signals.ts:270
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Ansicht kann eine Wiederholung ausschliessen («falsche Ansicht», «Kamera steht schräg»). Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 200. Vergleich mit früheren Sätzen: höchstens 12

`src/domain/motionRecord.ts`, Zeile 652 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z652: export const PAST_SETS_MAX = 12`
- **Änderung:** 1) Kommentar über PAST_SETS_MAX ersetzen. Wert 12 bleibt. 2) Neuer Schlüssel feedback.sum.pastSetsNote (Text siehe sichtbarer_text, n = PAST_SETS_MAX). Anzeigen: SetFeedbackSummary.tsx im Bereich feedback-summary-history unter der Liste, nur wenn history.sets > 0.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Verglichen wird mit höchstens {{n}} früheren Sätzen.
- **Kommentar im Code:** /** / * Höchstens so viele frühere Sätze gehen in den Vergleich (neueste zuerst). Aus / * ihnen stammt auch die eigene Streuung, gegen die der Satz beurteilt wird. / * Eigene Festlegung dieser App, keine Norm, nicht vermessen. / */
- **Begründung:** Nicht nur eine Begrenzung der Rechnung: aus diesen Sätzen schätzt judgeSeries die Streuung. Die Zahl beeinflusst also, ob «höher», «niedriger» oder «im Messfehler» dasteht. Das Urteil läuft weiter nur gegen den Messfehler (Regel 7).
- **Weitere Stellen:** src/domain/motionRecord.ts:689; src/features/workout/CameraCounter.tsx:580; src/domain/feedback/history.ts
- **Textschlüssel:** feedback.sum.pastSetsNote (neu); feedback.sum.history; feedback.sum.verdict.*
- **Folgen:** 8 Sprachen (de, en, fr, es, nl, da, sv, nb; je *.extra.json), checkLocale laufen lassen. Prüffall tests/motionRecord.spec.ts nutzt die Konstante und bleibt gültig. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, «reine Begrenzung». Abweichend entschieden, weil ownScatter (domain/change.ts) nur diese Sätze nutzt und das Urteil sichtbar ist.

### 215. Kamerazähler: ab wann ein Körperpunkt erkannt ist

`src/domain/repCounter.ts`, Zeile 91 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z91: export const MIN_VISIBILITY = 0.5`
- **Änderung:** Nur in repCounter.ts den Kommentar über MIN_VISIBILITY ergänzen. Die anderen Stellen verweisen auf den Zähler; skeleton/quality.ts sagt schon «Erkennungsparameter … nicht vermessen». Werte unverändert. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Kommentar im Code:** /** Unter dieser Sichtbarkeit gilt ein Punkt als nicht erkannt. Erkennungsparameter dieser App, keine Norm, nicht vermessen. */
- **Begründung:** Nicht reine Technik. Fehlende Punkte führen zu «Körperpunkte verdeckt» und dazu, dass nicht gezählt wird. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/repCounter.ts:91; src/domain/repCounter.ts:196; src/domain/motionModels/signals.ts:34; src/domain/motionModels/signals.ts:142; src/domain/biomech/frame.ts:18; src/domain/biomech/frame.ts:73; src/domain/barPathBody.ts:52; src/domain/barPathBody.ts:59; src/domain/skeleton/quality.ts:44; src/lib/camera/quality.ts:123; src/lib/camera/quality.ts:237; src/lib/camera/telemetry.ts:405; src/features/workout/feedback/CameraFeedback.tsx:169; src/features/workout/feedback/CameraFeedback.tsx:202; src/domain/perspective.ts:124
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Fehlende Punkte führen zu «Körperpunkte verdeckt» und dazu, dass nicht gezählt wird. Kommentar nötig, aber die sichtbare Seite fehlte.

### 216. Kamerazähler: Ansicht von vorn

`src/domain/repCounter.ts`, Zeile 312 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z312: export const VIEW_FRONT_MIN = 0.5`
- **Änderung:** repCounter.ts: Kommentar über VIEW_FRONT_MIN und VIEW_SIDE_MAX ersetzen (ein Kommentar für nr 216 und 217). Werte unverändert; sie stehen gleich in signals.ts. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Kommentar im Code:** /** / * Ansicht aus Schulterbreite gegen Rumpflänge (beides im Bild): von vorn / * sind die Schultern breit, seitlich liegen sie fast übereinander. / * Erkennungsschwellen dieser App, keine Körpermaße, nicht an Aufnahmen / * vermessen (Begründung an `FRONT_MIN` in motionModels/signals.ts). / */
- **Begründung:** Nicht reine Technik. Die Ansicht steuert Aufstellhilfe und Zählung. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/repCounter.ts:312; src/domain/repCounter.ts:325; src/domain/motionModels/signals.ts:166; src/domain/motionModels/signals.ts:274; src/domain/biomech/frame.ts:62
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt. Eine Lesung b gibt es nicht. Nicht ganz bestätigt: der heutige Kommentar sagt «Erkennungsschwellen, keine Körpermasse», aber nicht, dass sie ungeprüft sind. Die Ansicht steuert Aufstellhilfe und Zählung. Darum Kommentar ergänzt und sichtbarer Satz.

### 217. Kamerazähler: Ansicht von der Seite

`src/domain/repCounter.ts`, Zeile 313 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z313: export const VIEW_SIDE_MAX = 0.3`
- **Änderung:** repCounter.ts: Kommentar über VIEW_FRONT_MIN und VIEW_SIDE_MAX ersetzen (ein Kommentar für nr 216 und 217). Werte unverändert; sie stehen gleich in signals.ts. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Kommentar im Code:** /** / * Ansicht aus Schulterbreite gegen Rumpflänge (beides im Bild): von vorn / * sind die Schultern breit, seitlich liegen sie fast übereinander. / * Erkennungsschwellen dieser App, keine Körpermaße, nicht an Aufnahmen / * vermessen (Begründung an `FRONT_MIN` in motionModels/signals.ts). / */
- **Begründung:** Nicht reine Technik. Die Ansicht steuert Aufstellhilfe und Zählung. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/repCounter.ts:226; src/domain/repCounter.ts:313; src/domain/repCounter.ts:326; src/domain/motionModels/signals.ts:167; src/domain/motionModels/signals.ts:257; src/domain/motionModels/signals.ts:274; src/domain/biomech/frame.ts:63
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt. Eine Lesung b gibt es nicht. Nicht ganz bestätigt: der heutige Kommentar sagt «Erkennungsschwellen, keine Körpermasse», aber nicht, dass sie ungeprüft sind. Die Ansicht steuert Aufstellhilfe und Zählung. Darum Kommentar ergänzt und sichtbarer Satz.

### 218. Kamerazähler: Lücken, Toleranz, Seitenwahl

`src/domain/repCounter.ts`, Zeile 605 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z605: const TOP_TOLERANCE_DEG = 3 | Z602: export const MAX_TIMED_GAP_S = 2 * DEFAULT_STREAM.halfWidthS | Z586: const RISE_MEDIAN_N = 3 | Z908: export const SIDE_SWITCH_VIS = 0.2`
- **Änderung:** Nur den Kommentar über TOP_TOLERANCE_DEG ergänzen. Die drei anderen sind schon als Verarbeitungsgrenze bzw. Erkennungsparameter begründet. Werte unverändert. Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Kommentar im Code:** /** Toleranz in Grad, innerhalb der die Ausgangsstellung als «noch da» gilt (Beginn des ersten Wegs). Erkennungsparameter dieser App, nicht vermessen. */
- **Begründung:** Nicht reine Technik. Die Lückengrenze (0,24 s) blendet Dauer und Tempo aus; der Median für die Flugphase wirkt auf die Zählung. Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/repCounter.ts:586; src/domain/repCounter.ts:602; src/domain/repCounter.ts:605; src/domain/repCounter.ts:689; src/domain/repCounter.ts:724; src/domain/repCounter.ts:726; src/domain/repCounter.ts:727; src/domain/repCounter.ts:737; src/domain/repCounter.ts:836; src/domain/repCounter.ts:908; src/domain/repCounter.ts:926; src/domain/repCounter.ts:970
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Die Lückengrenze (0,24 s) blendet Dauer und Tempo aus; der Median für die Flugphase wirkt auf die Zählung. Kommentar nötig, aber die sichtbare Seite fehlte.

### 220. Kamerazähler: Zeit bis zum Seitenwechsel

`src/domain/repCounter.ts`, Zeile 909 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z909: export const SIDE_SWITCH_S = 0.5`
- **Änderung:** Code: nichts zu tun, die Kennzeichnung steht schon dort. Beleg: Kommentar «Erkennungsparameter … Nicht an Aufnahmen vermessen». Sichtbar: der gemeinsame Satz feedback.sum.ruleNote aus nr 191 deckt diese Zahl mit ab; keinen zweiten Text anlegen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Welche Wiederholung die Kamera zählt, entscheidet KYDON nach eigenen Grenzen.
- **Begründung:** Nicht reine Technik. Dieselbe Zeit steuert, wann die App eine neue Ansicht meldet (perspective.ts VIEW_HOLD_S). Der Wert bleibt; er ist eine eigene Grenze ohne Quelle.
- **Weitere Stellen:** src/domain/repCounter.ts:909; src/domain/repCounter.ts:933; src/domain/perspective.ts:31
- **Folgen:** Kein eigener Text; Umsetzung mit nr 191. Keine Werte, gespeicherten Daten oder Schemaversion betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Selbst geprüft: Dieselbe Zeit steuert, wann die App eine neue Ansicht meldet (perspective.ts VIEW_HOLD_S). Kennzeichnung im Code vorhanden und richtig, aber die sichtbare Seite fehlte.

### 228. Skelett: Glättung und Ausreisser

`src/domain/skeleton/filter.ts`, Zeile 99 · **schon erledigt**

- **Heute im Code:** `Z99: export const DEFAULT_FILTER: Record<FilterClass, OneEuroParams> = {`
- **Änderung:** Nichts zu tun. Beleg: filter.ts, sides.ts, identity.ts, tracker.ts, segments.ts und plausibility.ts bezeichnen die Werte als Erkennungsparameter (synthetisch geprüft, keine Norm). Selbst geprüft: Hinweis steht im Dateikopf oder am Feld von filter.ts, sides.ts, identity.ts, tracker.ts, segments.ts, plausibility.ts und quality.ts.
- **Begründung:** Reine Signalverarbeitung bzw. Erkennung. Keine Norm, keine Aussage über die Person.
- **Weitere Stellen:** src/domain/skeleton/plausibility.ts:61; src/domain/skeleton/tracker.ts:129; src/domain/skeleton/sides.ts:58; src/domain/skeleton/sides.ts:274; src/domain/skeleton/identity.ts:47; src/domain/skeleton/segments.ts:186
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: erledigt, kein sichtbarer Text. Eine Lesung b gibt es nicht. Bestätigt: Rechenvorgabe, ohne eigene Meldung an der Oberfläche; wirkt nur mittelbar über das geglättete Signal.

### 230. Kamerazähler: Live-Glättung

`src/domain/smoothing.ts`, Zeile 124 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `Z124: export const DEFAULT_STREAM: StreamOptions = { halfWidthS: 0.12, k: 3.5, order: 2 }`
- **Änderung:** Kommentar direkt über DEFAULT_STREAM einfügen. Werte unverändert.
- **Kommentar im Code:** /** Live-Glättung: ±0,12 s, Hampel-Faktor 3,5, Polynom 2. Ordnung. Erkennungsparameter dieser App (Verzögerung gegen Zittern), keine Norm; an echten Aufnahmen nicht geprüft. */
- **Begründung:** Reine Signalverarbeitung bzw. Erkennung. Keine Norm, keine Aussage über die Person. An der Konstante steht heute kein Kommentar.
- **Weitere Stellen:** src/domain/repCounter.ts:602; src/domain/repCounter.ts:965; src/domain/repCounter.ts:982; src/domain/repCounter.ts:1025; src/domain/repCounter.ts:1057; src/domain/repCounter.ts:1069; src/domain/repCounter.ts:1121; src/domain/smoothing.ts:124; src/domain/smoothing.ts:146; src/domain/smoothing.ts:160; src/domain/smoothing.ts:171
- **Folgen:** Keine. Nur Kommentar im Code; keine Werte, Prüffälle, gespeicherten Daten, Schemaversion oder Sprachen betroffen.
- **Schutz:** gleich (keine Wertänderung; kein Schmerz-, Gesundheits- oder Freigabebezug)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Kommentar, kein sichtbarer Text. Eine Lesung b gibt es nicht. Bestätigt: Rechenvorgabe, ohne eigene Meldung an der Oberfläche; wirkt nur mittelbar über das geglättete Signal.

## 9. Übrige Rechenregeln

### 49. HRV-Messung: Zusage «ab einer Minute verlässlich»

`src/domain/hrv.ts`, Zeile 39 · **(c) streichen**

- **Heute im Code:** `export const HRV_SETTLE_S = 30`
- **Änderung:** Werte lassen. 1) hrv.method in allen 8 Sprachen: den Halbsatz «, ab einer Minute verlässlich (Esco & Flatt 2014)» streichen und den sichtbaren Text am Ende anfügen. 2) hrv.ts Kopfkommentar Zeilen 15–16: «und lässt sich schon aus einer Minute verlässlich bestimmen (Esco & Flatt 2014)» streichen. 3) formulaRegistry.ts:213: «; Esco & Flatt (2014)» streichen (steht im Bericht als Quelle). 4) Kommentar an HRV_SETTLE_S.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die ersten 30 Sekunden zählen nicht. Ausgewertet wird mindestens eine Minute.
- **Kommentar im Code:** // 30 s und 60 s: Festlegung von KYDON. Esco & Flatt 2014 prüften 60 s bei College-Athleten in Rückenlage mit EKG und nur lnRMSSD; das trägt keine allgemeine Zusage.
- **Begründung:** Die Zusage steht sichtbar unter der Messung und in allen 8 Sprachen (geprüft). Die Arbeit nennt 60 Sekunden «annehmbar» nur für lnRMSSD bei 23 College-Athleten in Ruhe. Sie prüfte weder den Brustgurt noch 30 Sekunden Einschwingen. Die App verlangt keine Ruhezeit davor.
- **Weitere Stellen:** src/domain/hrv.ts:41; src/domain/hrv.ts:137; src/domain/hrv.ts:144; src/features/hrv/HrvMeasureScreen.tsx:166; src/features/hrv/HrvMeasureScreen.tsx:211; src/features/hrv/HrvMeasureScreen.tsx:316; src/domain/formulaRegistry.ts (hrv_rmssd_ms)
- **Textschlüssel:** hrv.method
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich (nur die Zusage entfällt; der Satz «kein Befund und keine Trainingsfreigabe» bleibt)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; Ergebnis übernommen. Ergänzt: Auch der Kopfkommentar in hrv.ts nennt die Zusage. hrv.protocol.step4 bleibt unverändert. Abstract selbst gelesen, die Ruhezeit nur aus der früheren Prüfung übernommen.

### 65. Sinclair-Punkte: Einzelübung statt Zweikampf, Faktoren 2021–2024

`src/lib/metrics/strength.ts`, Zeile 66 · **(c) streichen**

- **Heute im Code:** `cycle: '2021-2024',`
- **Änderung:** SOFORT, ohne Entscheid (keine Rechnung, keine gespeicherten Werte): 1) metrics.sinclair_points in allen 8 Sprachen von «Sinclair-Punkte» auf den sichtbaren Text ändern. Dieser eine Schlüssel beschriftet die Zahl im Testlauf, im Ergebnis, im Sportmodul und im Bericht. 2) formulaRegistry.ts:217–221, source bleibt published. formula: «Geschätztes 1RM der Einzelübung × 10^(A · (log10(Körpermasse / b))²) unter b, sonst × 1; A und b 2021–2024, bei Frauen b = 153,655 aus 2017–2020 (Abweichung unter 0,1 %)». reference: «Tabellen der Alberta Weightlifting Association und BC Weightlifting (Zweitquellen; IWF-Dokument nicht eingesehen)». note: «Die Formel ist für den Zweikampf gedacht. Hier steht eine geschätzte Einzelübung; nicht mit offiziellen Sinclair-Punkten vergleichen. Für 2025–2028 gibt es neue Tabellen, die App rechnet noch mit 2021–2024.» 3) Kommentar in strength.ts. NACH ENTSCHEID (Empfehlung: entfernen): sinclair_points aus derivedMetrics (testCatalog.ts:303, testCatalogAdditions.ts:290) und sportModules.ts:91 nehmen; Zweig in derive.ts:85–93, SINCLAIR_COEFFICIENTS, sinclairCoefficient und sinclairPoints löschen. Alte result.metrics nicht löschen. Der Registereintrag und die Beschriftung bleiben, weil der Bericht alte Werte über die Schlüssel in result.metrics findet.
- **Sichtbarer Text:** Sinclair-Schätzung (Einzelübung, Faktoren 2021–2024)
- **Kommentar im Code:** // Zyklus 2021–2024, nur aus Zweitquellen belegt. Gedacht für den Zweikampf; hier auf ein geschätztes 1RM angewendet. Ersatz oder Entfernen: Betreiberentscheid (docs/offen.md).
- **Begründung:** Die App rechnet aus einem geschätzten 1RM einer einzelnen Übung, auch beim Umsetzen ohne Ausstossen. Die Formel ist für das Zweikampf-Total gemacht, und der Zyklus ist abgelaufen. Beschriftet ist die Zahl heute wie ein offizieller Wert. Die neuen Tabellen 2025–2028 sind lesbar, aber nur aus zweiter Hand und ohne Lizenzangabe; darum kein a.
- **Weitere Stellen:** src/lib/metrics/derive.ts:85; src/lib/metrics/strength.ts:71; src/lib/metrics/strength.ts:83; src/data/testCatalog.ts:303; src/data/testCatalogAdditions.ts:290; src/data/sportModules.ts:91; src/domain/formulaRegistry.ts:217; src/features/diagnostics/ResultScreen.tsx:136; src/features/tests/TestRunScreen.tsx:452; src/features/sport/SportModuleScreen.tsx:184; src/features/report/ReportScreen.tsx:686; src/lib/resultView.ts:15; src/lib/format.ts:212; tests/sportwissenschaft.spec.ts:187; tests/sportwissenschaft.spec.ts:305; docs/r11/sportwissenschaft.md:91; docs/offen.md:42
- **Textschlüssel:** metrics.sinclair_points
- **Folgen:** Sofortteil: 8 Sprachdateien, checkLocale; tests/sportwissenschaft.spec.ts:305 bleibt grün. Bei Entfernen: tests/sportwissenschaft.spec.ts:187–201 anpassen; DERIVE_VERSION +1; keine Schemaversion; docs/offen.md:42 nachführen.
- **Schutz:** gleich (keine Schutzfunktion)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: ganz entfernen, vorher nichts. Hier getrennt: ehrliche Beschriftung sofort, Entfernen nach Entscheid. metricMeaning.sinclair_points ist keine Lösung: Der Text erscheint bei diesen Tests nie, weil one_rm_kg zuerst kommt (ResultScreen.tsx:265).

### 66. Sinclair bei Frauen: b aus dem falschen Zyklus

`src/lib/metrics/strength.ts`, Zeile 68 · **(c) streichen**

- **Heute im Code:** `female: { a: 0.787004341, b: 153.655 },`
- **Änderung:** SOFORT: Rechnung nicht ändern. Die Aussage «Zyklus 2021–2024» für Frauen fällt weg: Kommentar an strength.ts:68 und Registertext aus nr 65 setzen; docs/r11/sportwissenschaft.md:93–95 (K4) berichtigen. NACH ENTSCHEID zu nr 65: Beim Entfernen erledigt. Bleibt Sinclair mit 2021–2024, dann b auf 153.757 setzen (Zweitquelle), Prüffall tests/sportwissenschaft.spec.ts:195–196 auf 1,353466, DERIVE_VERSION +1.
- **Kommentar im Code:** // b = 153.655 stammt aus 2017–2020; Tabellen 2021–2024 ergeben 153.757 (Zweitquellen, IWF nicht eingesehen). Wirkung unter 0,1 %.
- **Begründung:** Bestätigt, nicht nur vermutet, aber nur an Zweitquellen: Das Verbandsblatt 2017–2020 nennt 153,655. BC Weightlifting nennt für 2021–2024 153,757. Alle 1259 Werte der Frauentabelle 2021–2024 passen zu 153,757; mit 153,655 passen nur 3. Die IWF-Seite antwortet mit 403. Wirkung: höchstens 0,08 %, bei üblichen Lasten unter 0,1 Punkte.
- **Weitere Stellen:** src/lib/metrics/strength.ts:76; tests/sportwissenschaft.spec.ts:196; docs/r11/sportwissenschaft.md:94
- **Textschlüssel:** metrics.sinclair_points
- **Folgen:** Sofortteil: nur Kommentar, Register und Doku. Gespeicherte Werte bleiben.
- **Schutz:** gleich (keine Schutzfunktion)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a hielt die Mischung für eine Vermutung und wollte bei Ablehnung Frauen keinen Wert geben. Die Mischung ist jetzt nachgerechnet. Frauen auszuschliessen wäre bei unter 0,1 % unverhältnismässig.

### 117. Belastbarkeit des Profils und Ausgewogenheit

`src/domain/analytics.ts`, Zeile 331 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const RECENCY_FULL_DAYS = 90`
- **Änderung:** Werte lassen. 1) Kommentar analytics.ts:330 «(Monate)» berichtigen. 2) Den sichtbaren Text an analysis.confidenceFormula und report.methodConfidence anfügen (Zahlen sind RECENCY_FULL_DAYS und RECENCY_ZERO_DAYS). 3) analysis.balanceHint ersetzen durch «KYDON-Regel, nicht wissenschaftlich geprüft: 100 minus Abstand zwischen stärkster und schwächster gemessener Achse.»
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Aktualität zählt bis 90 Tage voll und fällt bis 540 Tage auf null.
- **Kommentar im Code:** /** Bis zu diesem Alter zählt die jüngste Messung voll (Tage), danach linear weniger. Festlegung von KYDON. */
- **Begründung:** Die Grenzen beschreiben nur die Datenlage. Die vier Anteile stehen schon einzeln mit Beleg daneben. Es fehlt nur der Hinweis, dass die Zahlen gesetzt sind.
- **Weitere Stellen:** src/domain/analytics.ts:332; src/domain/analytics.ts:447; src/domain/performanceView.ts:39; src/domain/coach.ts:113; src/features/report/ReportScreen.tsx:81; src/features/report/OnePagerScreen.tsx:53; src/features/analysis/AnalysisScreen.tsx:53
- **Textschlüssel:** analysis.confidenceFormula; report.methodConfidence; analysis.balanceHint
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion. tests/analytics.spec.ts:311 laufen lassen.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a hängte beides an analysis.confidenceFormula. Der Satz zur Ausgewogenheit gehört zu analysis.balanceHint, dort steht die Zahl. Bericht ergänzt.

### 134. Trainer: Hinweis «Datenlage dünn»

`src/domain/coach.ts`, Zeile 62 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const THIN_DATA_CONFIDENCE = 60`
- **Änderung:** 60 und 250 lassen. coach.ts:133: «Datenlage dünn» auch setzen, wenn nur eine gewertete Messung vorliegt: if (confidence < THIN_DATA_CONFIDENCE || data.results.filter((r) => r.score != null).length < 2). Kommentar Zeilen 52–61 berichtigen. Sichtbaren Text an coachDash.method anfügen. MAX_BULK_NAMES ist Technik.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: «Datenlage dünn» steht bei einer Belastbarkeit unter 60 oder bei nur einer gewerteten Messung.
- **Kommentar im Code:** // 60: Festlegung von KYDON. Eine einzelne frische Messung kommt je nach Test auf 54 bis 63, darum zählt eine einzelne Messung immer als dünn.
- **Begründung:** Der Kommentar behauptet, eine einzelne Messung bleibe unter 60. Das stimmt nicht für Reissen, Stossen und Umsetzen: Sie belegen drei Achsen und kommen auf 63 (nachgerechnet). Diese Athleten gelten heute nicht als dünn belegt. Die Ergänzung meldet nur mehr.
- **Weitere Stellen:** src/domain/coach.ts:133; src/domain/coach.ts:154; src/features/coach/BulkAddAthletes.tsx:78; src/features/coach/CoachDashboard.tsx:135
- **Textschlüssel:** coachDash.method; coachDash.reason.thin_data; coachToday.reason.thin_data
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion. Neuer Prüffall in tests/coach-dashboard.spec.ts: eine einzelne Messung snatch_1rm ergibt thin_data. Bestehende Fälle mit nur einer Messung in dieser Datei prüfen.
- **Schutz:** schützt etwas mehr (Hinweis erscheint auch bei nur einer Messung)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: nur Text, mit der Begründung, eine Einzelmessung liege immer darunter. Das ist widerlegt; darum die kleine Ergänzung ohne neue Punktgrenze.

### 135. Wirksamkeitsnachweis: Fenster zwölf Monate

`src/domain/coachProof.ts`, Zeile 91 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const PROOF_WINDOW_DAYS = 365`
- **Änderung:** Behalten, nur Kommentar. Das Fenster steht schon sichtbar da (von–bis).
- **Kommentar im Code:** // Anzeigefenster, Festlegung von KYDON.
- **Begründung:** Reines Auswertefenster. Es steht als von–bis auf der Seite und bei leerer Liste als «zwölf Monate». Das Urteil hängt an der eigenen Schwankung, nicht am Fenster.
- **Weitere Stellen:** src/domain/coachProof.ts:139
- **Textschlüssel:** coachDash.proof.window; coachDash.proof.empty
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen.

### 137. Trainer heute: Umfang der Übersicht

`src/domain/coachToday.ts`, Zeile 92 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const PRIORITY_LIMIT = 3`
- **Änderung:** Behalten, nur Kommentar.
- **Kommentar im Code:** // Umfang der Übersicht (Layout), keine fachliche Grenze.
- **Begründung:** Reine Darstellung. Die Zahl der markierten Athleten und der Weg zu allen stehen daneben.
- **Weitere Stellen:** src/domain/coachToday.ts:93; src/domain/coachToday.ts:94; src/domain/coachToday.ts:110; src/domain/coachToday.ts:116
- **Textschlüssel:** coachToday.priority.all
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen.

### 142. Kennzahlen aus zwei Tests: höchstens 30 Tage Abstand

`src/domain/combinedMetrics.ts`, Zeile 23 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const MAX_DAYS_APART = 30`
- **Änderung:** Wert lassen. Sichtbaren Text an sportModule.combinedNote anfügen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Verbunden werden nur Messungen, die höchstens 30 Tage auseinanderliegen. Bei CMJ und SJ muss es derselbe Tag sein.
- **Kommentar im Code:** * 30 Tage: Festlegung von KYDON, keine Quelle. (als Zeile in den bestehenden Kommentar)
- **Begründung:** Ein enges Fenster verbindet seltener Werte aus verschiedenen Trainingsphasen.
- **Weitere Stellen:** src/domain/combinedMetrics.ts:61; src/domain/sportModule.ts:115 (eigene Konstante 90 für Critical Speed, nicht Teil dieses Eintrags); src/features/sport/SportModuleScreen.tsx:135
- **Textschlüssel:** sportModule.combinedNote
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen. Die 90 Tage für die kritische Geschwindigkeit (sportModule.ts) sind eine eigene Regel und bleiben.

### 147. Entwicklung: zwölf Wochen in der Anzeige

`src/domain/development.ts`, Zeile 36 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const DEVELOPMENT_WEEKS = 12`
- **Änderung:** Behalten, nur Kommentar. Die Zahl steht schon sichtbar im Titel.
- **Kommentar im Code:** // Anzeigefenster, keine fachliche Grenze.
- **Begründung:** Reines Anzeigefenster.
- **Weitere Stellen:** src/domain/development.ts:44; tests/development.spec.ts:19
- **Textschlüssel:** dev.weeksTitle
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen.

### 148. Geräteprüfung: mindestens 20 Zyklen

`src/domain/deviceProtocol.ts`, Zeile 71 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const MIN_CYCLES = 20`
- **Änderung:** Behalten, nur Kommentar.
- **Kommentar im Code:** // Festlegung für die Geräteprüfung, keine externe Norm.
- **Begründung:** Nur im Prüfmodus für die Geräteprüfung, kein Urteil über eine Person. Mehr Zyklen zu verlangen ist vorsichtig.
- **Weitere Stellen:** src/domain/deviceProtocol.ts:87; src/domain/deviceProtocol.ts:309; src/features/pruefmodus/GuidedProtocol.tsx:214; src/lib/camera/deviceCheck.ts:493
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen. MIN_CYCLES in gaitProfile.ts ist eine andere Konstante.

### 149. Reihenfolge der vorgeschlagenen Starttests

`src/domain/diagnosticProfile.ts`, Zeile 94 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `score += 3`
- **Änderung:** Behalten, nur Kommentar.
- **Kommentar im Code:** // Reihungspunkte, Festlegung von KYDON; keine Bewertung.
- **Begründung:** Die Punkte ordnen nur Tests und sind nie zu sehen. Labortests rücken nach hinten. Sichtbar ist nur die Reihenfolge.
- **Weitere Stellen:** src/domain/diagnosticProfile.ts:34; src/domain/diagnosticProfile.ts:98; src/domain/diagnosticProfile.ts:102; src/domain/diagnosticProfile.ts:106; src/domain/diagnosticProfile.ts:109; src/domain/diagnosticProfile.ts:121; src/features/onboarding/OnboardingFlow.tsx:646; src/features/overview/OverviewScreen.tsx:133
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen.

### 173. Vergleich: Hinweis bei grossem Zeitabstand

`src/domain/groupCompare.ts`, Zeile 27 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const COMPARABLE_WINDOW_DAYS = 180`
- **Änderung:** Wert lassen, sichtbaren Text an compare.gaps.age_spread anhängen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Dieser Hinweis erscheint ab mehr als 180 Tagen Abstand.
- **Kommentar im Code:** // Warnschwelle, Festlegung von KYDON.
- **Begründung:** Die Regel warnt nur. Ohne Hinweis würden weit auseinanderliegende Messungen still verglichen.
- **Weitere Stellen:** src/domain/groupCompare.ts:171; src/features/coach/AthleteCompare.tsx:234; src/features/diagnostics/MeaningPanel.tsx:136
- **Textschlüssel:** compare.gaps.age_spread
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Warnung bleibt)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen. Zweite Anzeigestelle (MeaningPanel) ergänzt.

### 177. Hinweise: Angabe «gute Belastbarkeit»

`src/domain/insightEngine.ts`, Zeile 154 · **(c) streichen**

- **Heute im Code:** `confidence: r.evidence === 'strong' ? 0.9 : r.evidence === 'moderate' ? 0.6 : 0.3,`
- **Änderung:** 1) InsightCard.tsx:62 löschen; der Satz «Warum jetzt» bleibt. Das gilt für alle Hinweisregeln und erledigt damit auch die Anzeige aus nr 153 (B1) und den InsightCard-Teil von nr 50 (B2). 2) insightEngine.ts: ungenutztes Feld confidenceLabel (Zeilen 11, 127, 580) entfernen. confidence und cooldownDays bleiben für Rangfolge und Wiederholsperre. 3) Kommentar Zeile 86 ersetzen. Die Schlüssel metric.confidence.* bleiben für MetricMeta; ihr neuer Wortlaut «Datenmenge: hoch / mittel / gering» kommt aus nr 190 (B2).
- **Kommentar im Code:** /** 0–1, nur für die Rangfolge: gesetzte Werte, keine Wahrscheinlichkeit. Nicht anzeigen. */
- **Begründung:** Die Zahlen sind gesetzt, oft fest 0,9 oder 1. «Gute Belastbarkeit» behauptet eine Sicherheit, die niemand geprüft hat. Auch «Datenmenge» wäre hier falsch: Ein fälliger Entscheid trägt 1, ohne dass viele Daten vorliegen.
- **Weitere Stellen:** src/domain/insightEngine.ts:87; src/domain/insightEngine.ts:234; src/domain/insightEngine.ts:278; src/domain/insightEngine.ts:328; src/domain/insightEngine.ts:443; src/domain/insightEngine.ts:491; src/domain/insightEngine.ts:580; src/domain/raceSim.ts:192; src/domain/raceSim.ts:218; src/domain/durability.ts:246; src/features/insights/InsightCard.tsx:62
- **Textschlüssel:** metric.confidence.LOW; metric.confidence.MEDIUM; metric.confidence.HIGH
- **Folgen:** Kein Prüffall nennt confidenceLabel an Hinweisen (gesucht). tests/insightEngine.spec.ts und insights.spec.ts laufen lassen, npm run lint. Keine Sprachänderung aus diesem Eintrag, keine gespeicherten Daten.
- **Schutz:** gleich (Hinweise, Stufen und Sperrzeiten unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a übernommen. Abgleich: nr 153 Lesung a will die Angabe bei fünf Regeln entfernen, Lesung b behalten; nr 190 Lesung b schlägt «Datenmenge» vor. Darum hier ganz weg, «Datenmenge» nur in MetricMeta. Die Endurteile B1 und B2 lagen noch nicht vor.

### 179. Hinweis «Tagebuch lückenhaft» unter 50 %

`src/domain/insightEngine.ts`, Zeile 436 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `if (pct >= 50) return []`
- **Änderung:** Werte lassen. hints.rule.data_incomplete.body durch den sichtbaren Text ersetzen; «Unter der Hälfte lassen sich Verläufe kaum lesen» entfällt. Gleiche Änderung wie nr 140 (A4), nur einmal ausführen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Unter der Hälfte weist KYDON auf Lücken im Tagebuch hin. Erfasst sind {{pct}} % der letzten 14 Tage.
- **Kommentar im Code:** // Festlegung von KYDON.
- **Begründung:** Der alte Satz klingt wie eine belegte Aussage. Die Regel selbst ist nur ein Hinweis auf Lücken.
- **Weitere Stellen:** src/domain/insightEngine.ts:434; src/domain/cockpit.ts (minCompletenessPct: 70)
- **Textschlüssel:** hints.rule.data_incomplete.body
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Wortlaut an das Endurteil nr 140 (A4) angeglichen. Dort ist auch entschieden, 70 % im Cockpit und 50 % hier zu lassen; darum keine Betreiberfrage.

### 201. Wiederholung eines Tests nach 42 Tagen

`src/domain/nextTest.ts`, Zeile 69 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const DEFAULT_RETEST_DAYS = 42`
- **Änderung:** Werte lassen. In reminders.intervalsHint den Satz «Ohne Angabe gilt die Vorgabe von {{days}} Tagen.» durch den sichtbaren Text ersetzen. Gewichte nur im Kommentar kennzeichnen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Ohne Angabe gilt ein Test nach {{days}} Tagen als fällig.
- **Kommentar im Code:** // Voreinstellung und Reihungsgewichte: Festlegung von KYDON.
- **Begründung:** 42 Tage sind nur eine änderbare Erinnerungsfrist und keine Aussage, wann eine Anpassung messbar ist. Die Gewichte ordnen nur Vorschläge.
- **Weitere Stellen:** src/domain/reminders.ts:35; src/features/history/RemindersScreen.tsx:166; src/features/diagnostics/BatteryScreen.tsx:50; src/features/diagnostics/BatteryScreen.tsx:122; tests/reminders.spec.ts:39; tests/nextTest.spec.ts:55
- **Textschlüssel:** reminders.intervalsHint; battery.doneWithin
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion. tests/reminders.spec.ts und nextTest.spec.ts bleiben gültig.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a wollte den Text an reminders.intro. reminders.intervalsHint nennt die Zahl schon, neben der Einstellung.

### 210. Reaktionstest: zu früh und ausgelassen

`src/domain/reactionTime.ts`, Zeile 43 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const ANTICIPATION_MS = 100`
- **Änderung:** Werte lassen, sichtbaren Text an reaction.noNorms anhängen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Unter 100 ms gilt als vorweggenommen, ohne Tippen nach 2 Sekunden als ausgelassen.
- **Begründung:** Die Grenzen sortieren geratene und verpasste Durchgänge aus. Sie bewerten die Person nicht. Im Code stehen sie schon als Produktfestlegung.
- **Weitere Stellen:** src/domain/reactionTime.ts:45; src/domain/reactionTime.ts:97; src/domain/reactionTime.ts:98; src/features/tests/ReactionRunner.tsx:92; tests/reactionTime.spec.ts:43
- **Textschlüssel:** reaction.noNorms; reaction.discarded
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen.

### 212. Reaktionstest: ab wann es ein Ergebnis gibt

`src/domain/reactionTime.ts`, Zeile 55 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const MIN_VALID_SHARE = 0.5`
- **Änderung:** Werte lassen. Sichtbaren Text an reaction.tooFew anfügen. reaction.aborted nennt die Zahl der Fehlstarts schon. rts >= 3 und ±5 % sind Technik: nur Kommentar.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Für ein Ergebnis muss mindestens die Hälfte der Durchgänge gültig sein.
- **Kommentar im Code:** // Ausreisser erst ab 3 Werten; Bildrate auf übliche Werte runden (±5 %). Technik, Festlegung von KYDON.
- **Begründung:** Ohne die Hälfte gültiger Durchgänge gibt es lieber kein Ergebnis.
- **Weitere Stellen:** src/domain/reactionTime.ts:57; src/domain/reactionTime.ts:104; src/domain/reactionTime.ts:111; src/features/tests/ReactionRunner.tsx:127; src/features/tests/ReactionRunner.tsx:191
- **Textschlüssel:** reaction.tooFew; reaction.aborted
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a hängte den Text mit nr 210 an reaction.noNorms; das wären vier Sätze an einer Stelle. Jetzt steht er dort, wo das Ergebnis fehlt.

### 222. Laufprognose: welche Läufe zählen

`src/domain/runMetrics.ts`, Zeile 120 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `const pool = acts.filter((a) => diffDays(today, a.day) >= 0 && diffDays(today, a.day) < 365 && a.distanceM != null && a.distanceM >= 4900)`
- **Änderung:** Werte lassen. Sichtbaren Text an runs.dash.pred.note anfügen. Übrige Fenster nur im Kommentar. Die Zählung «mindestens drei Läufe» regelt nr 13, das lockere Tempo nr 224 (beide A2).
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Gerechnet wird aus deinem stärksten Lauf ab 3 km der letzten 150 Tage. Als Rennen zählen Läufe ab 4,9 km nahe an deinem Jahresbestwert.
- **Kommentar im Code:** // Auswahlregeln von KYDON, keine Norm.
- **Begründung:** Es sind Auswahlregeln, keine Norm. Der stärkste Lauf kann die Prognose optimistisch machen; darum bleibt der Satz «Spanne, keine Zusage» davor.
- **Weitere Stellen:** src/domain/runMetrics.ts:111; src/domain/runMetrics.ts:126; src/domain/runMetrics.ts:272; src/domain/runMetrics.ts:378; src/domain/runMetrics.ts:701; src/features/runs/RunsDashboard.tsx:340; tests/runMetrics.spec.ts:84
- **Textschlüssel:** runs.dash.pred.note
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen und gegen nr 13 und 224 abgegrenzt.

### 231. Ungenutzte Sammelwerte: Griff, Ermüdung, Laufökonomie

`src/domain/sportScores.ts`, Zeile 70 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `gripRelative: { low: 0.4, high: 1.0 },`
- **Änderung:** Behalten, nicht anzeigen. Kommentar ergänzen. (Kein Aufrufer in src; nur Prüffälle.)
- **Kommentar im Code:** // Unbelegte Platzhalter, wird nirgends angezeigt. Nicht ohne Quelle je Geschlecht/Alter anzeigen (CLAUDE.md Regel 6).
- **Begründung:** Die Spannen sind unbelegt, erreichen aber keinen Nutzer. Vor jeder Anzeige braucht es eine Quelle je Gruppe.
- **Weitere Stellen:** src/domain/sportScores.ts:88; src/domain/sportScores.ts:117; src/domain/sportScores.ts:152; tests/sport-scores.spec.ts:41; tests/messvarianten.spec.ts:119
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen. Kein Aufrufer in src gefunden. Entfernen wäre auch möglich, ist aber nicht nötig.

### 232. Kampfindex: Kommentar «sehr gut» bis «Weltklasse»

`src/domain/sportScores.ts`, Zeile 74 · **(c) streichen**

- **Heute im Code:** `fightIndex: { low: 16, high: 8 },`
- **Änderung:** Kommentar «16 (sehr gut) bis 8 (Weltklasse)» streichen und durch den Kommentarvorschlag ersetzen. Zahlen lassen, solange nichts angezeigt wird.
- **Kommentar im Code:** /** SJFT-/SWFT-Index auf 0–100, kleiner ist besser. Unbelegte Spanne, keine Leistungsstufen. Nicht anzeigen. */
- **Begründung:** Der Kommentar nennt Leistungsstufen ohne Quelle. Laut früherer Prüfung liegt 16 bei erwachsenen Judoka im schwächsten Bereich, nicht bei «sehr gut» (hier nicht neu gelesen).
- **Weitere Stellen:** src/domain/sportScores.ts:117; src/domain/sportScores.ts:132; tests/sport-scores.spec.ts:194
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen.

### 234. Normalverteilung: falscher Name im Kommentar

`src/domain/targetValue.ts`, Zeile 37 · **(c) streichen**

- **Heute im Code:** `* Näherung nach Beasley-Springer-Moro in der einfachen Form; die Genauigkeit`
- **Änderung:** Kommentar targetValue.ts:35–41 ersetzen: Es entfallen «Beasley-Springer-Moro» und «rund 4·10⁻⁴». Rechnung bleibt.
- **Kommentar im Code:** /** Umkehrung der Standardnormalverteilung nach P. J. Acklam (rationale Näherung). Abweichung im genutzten Bereich unter 1e-8. Die Genauigkeit der Referenzgruppe ist viel gröber. */
- **Begründung:** Selbst nachgerechnet: höchstens 4·10⁻⁹ Abweichung zwischen 0,0001 und 0,9999. Den Namen Acklam hat die frühere Prüfung am Quelltext bestätigt. Falsch ist nur der Kommentar.
- **Weitere Stellen:** src/domain/targetValue.ts:45; src/domain/targetValue.ts:87
- **Folgen:** Nur Kommentar. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a: b. Es wird eine falsche Aussage zurückgenommen, darum c; der Inhalt ist gleich.

### 238. Geschätztes 1RM mit Reserve-Wiederholungen

`src/domain/training.ts`, Zeile 62 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `return load * (1 + effort / 30)`
- **Änderung:** Formel lassen. Sichtbaren Text einmal an training.best.why anfügen; der zweite Satz gehört zu nr 239. Kommentar an training.ts:62.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Reserve (RIR) zählt als Wiederholungen. Der Vergleich nimmt die letzten 4 Wochen und die 4 davor.
- **Kommentar im Code:** // Epley-Faustformel, Originalarbeit nicht geprüft; RIR-Zusatz ist eine Heuristik von KYDON.
- **Begründung:** Der Wert bleibt als Schätzung gekennzeichnet, gilt nur bis 10 Wdh + RIR als Bestwert und steht nie neben einem gemessenen 1RM.
- **Weitere Stellen:** src/domain/training.ts:11; src/domain/training.ts:46; src/domain/training.ts:127; tests/sportwissenschaft.spec.ts:151; tests/training.spec.ts
- **Textschlüssel:** training.best.why
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich (Beschreibung, keine Trainingsvorgabe). Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a hatte zwei Texte mit zusammen vier Sätzen am selben Schlüssel (nr 238 und 239). Zu einem Text zusammengezogen; «grobe Schätzung» entfällt, weil «Geschätzt … kein gemessener 1RM» schon davor steht.

### 239. Blockvergleich: Fenster 4 Wochen

`src/domain/training.ts`, Zeile 179 · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const BLOCK_DAYS = 28`
- **Änderung:** Fenster lassen, nur Kommentar. Der sichtbare Text steht gemeinsam mit nr 238 an training.best.why und wird nur einmal eingefügt. Mindestzahl des früheren Blocks (dann 4 Trainingstage) und die 1-%-Grenze regelt nr 14 (B1); darum hier keine Mindestzahl nennen.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Reserve (RIR) zählt als Wiederholungen. Der Vergleich nimmt die letzten 4 Wochen und die 4 davor.
- **Kommentar im Code:** // 28 Tage, 2 Einheiten, 7 Tage: Festlegung von KYDON, keine Quelle.
- **Begründung:** Die Fenster beschreiben nur Zeiträume. «Sieben Tage, gezählt, nicht bewertet» steht bei den Wochenzahlen schon da.
- **Weitere Stellen:** src/domain/training.ts:161; src/domain/training.ts:181; src/domain/training.ts:212; src/features/training/TrainingScreen.tsx:87; src/features/training/TrainingScreen.tsx:92
- **Textschlüssel:** training.best.why
- **Folgen:** Text in allen 8 Sprachen (src/i18n/<sprache>.json bzw. .extra.json) nachführen, checkLocale. Keine gespeicherten Daten, keine Schemaversion. Zusammen mit nr 14 umsetzen.
- **Schutz:** gleich (Beschreibung, keine Trainingsvorgabe). Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a nannte im Text «ab 2 Einheiten je Block». Das wäre nach nr 14 falsch. blockCompare selbst ist durch nr 14 abgedeckt, kein Zusatz nötig.

### 244. Ungenutztes zweites Zonensystem

`src/lib/metrics/endurance.ts`, Zeile 147 · **(c) streichen**

- **Heute im Code:** `export const TRAINING_ZONES = [`
- **Änderung:** endurance.ts:142–161 löschen: TRAINING_ZONES, trainingZonesFromThresholdHr und den Kommentar darüber. Die Zonen in runMetrics.ts:195 bleiben die einzigen.
- **Begründung:** Toter Code mit zweitem, abweichendem Zonensystem. Der Kommentar behauptet eine Ausgabe im Trainer-Report, die es nicht gibt.
- **Weitere Stellen:** src/lib/metrics/endurance.ts:155; docs/r12/sportwissenschaft.md:82
- **Folgen:** Keine Aufrufer in src, tests, supabase und scripts (gesucht). npm run lint. docs/r11/sportwissenschaft.md V7 und docs/r12/sportwissenschaft.md:82 als erledigt nachführen.
- **Schutz:** gleich (Wert unverändert)
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Nur eine Lesung; übernommen.

## Weitere Stellen gleicher Art, ohne eigenen Vorschlag

Beim Prüfen aufgefallen, nicht im Einzelnen entschieden. Gleiches Vorgehen wie bei den genannten Nummern.

- «Belastbarkeit» steht auch in `summaryLine`, `methodConfidence`, `confidence` (Zeilen 297, 945, 979) und `overallNote` (`src/i18n/de.extra.json:7043`): wie Nr. 190 auf «Datenmenge» oder «Datenlage» prüfen.
- Begründungen in `src/data/sportProfiles.ts` (zum Beispiel «aussagekräftigere Form» bei Klimmzügen, «begrenzende Grösse» beim OCR-Griff) und `profileAxes.ts:147/174` («am Berg entscheidet»): wie Nr. 23.
- Die Läufe-Übersicht (`RunsDashboard`) zeigt Marathonprognosen ohne den Hinweis aus Nr. 77.
- Von vorn oder hinten gefilmt fehlt der Hinweis «kürzer als 5 s» ganz (Nr. 168).
- Umfangssprung: Bei einem Import von nur drei gleichen Wochen zählen die Wochen davor als 0 km und melden fälschlich +100 % (Nr. 12).

## Nachrechnungen

Die Fehlalarmraten stammen aus eigenen Simulationen mit angenommenen Streuungen; Skripte in [simulation/](simulation/).
