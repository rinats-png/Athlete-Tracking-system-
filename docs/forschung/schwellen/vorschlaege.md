# Vorschläge zu den Schwellen ohne tragende Quelle

Zu jeder Schwelle, die in [schwellen.md](schwellen.md) das Urteil «ohne Quelle» oder «abweichend» trägt, steht hier genau ein Vorschlag. Die Liste ist zum Abarbeiten gedacht: Datei, Zeile, Änderung, sichtbarer Text, Folgen.

**Stand:** KI-Lesung, keine Fachprüfung. Freigegeben oder umgesetzt ist damit nichts. Die Zeilennummern gelten für den Stand `eaa8e495`; vor dem Ändern den Wortlaut in «Heute im Code» suchen. Sichtbare Texte sind nur deutsch vorgeschlagen und brauchen alle 8 Sprachen.

**Vorgehen:** Risikogruppe und Grenzen für «besser/schlechter» wurden von zwei Lesungen unabhängig bearbeitet und danach entschieden. Die übrigen Gruppen hatten eine Lesung und ein prüfendes Endurteil. Ein neuer Wert aus einer Quelle verlangt immer zwei unabhängige Lesungen und eine freie Lizenz.

**Arten:** (a) freie Quelle mit Fundstelle; (b) vorsichtige Hausregel mit sichtbarem Text «KYDON-Regel, nicht wissenschaftlich geprüft: …», bei reiner Technik nur ein Kommentar im Code; (c) streichen, weil mehr behauptet als belegt ist.

| Teil | (a) | (b) | (c) | schon erledigt | gesamt |
|---|---:|---:|---:|---:|---:|
| 1. Risikogruppe: Trainingsdosis, Steigerung und Schmerz | 0 | 6 | 4 | 1 | 11 |
| 2. Risikogruppe: Belastung und Laufen | 0 | 8 | 3 | 1 | 12 |
| 3. Risikogruppe: Essen, Trinken und Gewicht | 2 | 6 | 0 | 1 | 9 |
| 4. Risikogruppe: Erholung, Ausbelastung und Aufwärmen | 1 | 12 | 1 | 0 | 14 |
| 5. Risikogruppe: Schutzregeln, die fehlen oder neu sind | 0 | 17 | 2 | 0 | 19 |
| 7. Aussagen in Katalogtexten und Messvorschriften | 0 | 3 | 12 | 1 | 16 |
| **Summe** | 3 | 52 | 22 | 4 | 81 |

Noch in Arbeit: B1, B2, C3, C1, C2, C5.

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
- **77, Lauftempo aus einem Test: Hinweis bei Strecken über Halbmarathon:** Soll KYDON für Strecken über Halbmarathon gar kein Tempo aus einem Test mehr vorschlagen (maxM 42195 auf 21100)? Vorschlag bis dahin: Tempo bleibt, mit Warnhinweis.

## 1. Risikogruppe: Trainingsdosis, Steigerung und Schmerz

### 3. Power-Training: falsche Obergrenze je Satz

`src/data/trainingRules.ts:158` · **(c) streichen** · Risikogruppe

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

`src/domain/emphasis.ts:44` · **(c) streichen** · Risikogruppe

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

`src/data/planTemplates.ts:52` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/trainingRules.ts:57` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/trainingPlan.ts:28` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/progressionRules.ts:40` · **(c) streichen** · Risikogruppe

- **Heute im Code:** `repsOverTarget: 2,`
- **Änderung:** Zurückgenommen wird die Aufforderung, nicht die Regel; Werte 2 und 2 und Vorschauschalter bleiben. 1) setlog.progression.title: «Vorschau · ungeprüft: 2-für-2-Regel erfüllt» statt «Zeit für mehr Last?». 2) setlog.progression.why, letzter Satz: «Das ist keine Empfehlung: Ob und um wie viel du steigerst, entscheidest du, und nur bei sauberer Technik.» 3) setlog.progression.source: siehe sichtbarer_text. 4) limitations ergänzen: «Zwei freie Studien (10.1371/journal.pone.0354725, 10.7717/peerj.21376) haben die Regel bei krafterfahrenen jungen Erwachsenen angewandt; geprüft haben sie ihre Wirkung nicht.» Beide nicht als Wirkungsbeleg in sourceIds führen, evidence LOW/expert und unreviewed bleiben. Version 1.0.1. 5) Nebenfund, eigener kleiner Schritt: recentLastSets (progression.ts:28) schliesst nur Aufwärmsätze aus; ein Drop-Satz mit weniger Last kann als letzter Satz zählen und den Hinweis falsch auslösen. Auch kind «drop» ausschliessen, mit Prüffall.
- **Sichtbarer Text:** 2-für-2-Regel, NSCA (Haff & Triplett 2016). In Studien angewandt, ihre Wirkung ist nicht geprüft. Fachlich noch nicht geprüft.
- **Begründung:** Beide Belege selbst im Volltext nachgelesen (Methodenteil). PLOS One: 30 Sportstudierende mit mindestens zwei Jahren Krafttraining, nur Kniebeuge; alle Gruppen nutzten die Regel, und die Sätze gingen bis zum Abbruch ohne genanntes Wiederholungsziel. PeerJ: 12 Küstenruderer ohne Kontrollgruppe, Regel nur für einen Teil der Übungen und nur bei sauberer Technik. Beide beschreiben die Bedingung wie der Code, keine vergleicht sie mit einer anderen: Beschreibung, keine Wirkung. Die App zeigt sie allen, auch Einsteigern, bei allen Lastübungen. Gruppe und Verwendung passen also nicht, darum nicht a.
- **Weitere Stellen:** src/data/progressionRules.ts:41; src/data/progressionRules.ts:46; src/domain/progression.ts:28; src/domain/progression.ts:43; src/features/plan/SetLogger.tsx:476; src/features/plan/SetLogger.tsx:584; src/features/plan/startFlow.ts:78; src/features/workout/StartSheet.tsx:137; docs/training-engine.md:235
- **Textschlüssel:** setlog.progression.title; setlog.progression.why; setlog.progression.source
- **Folgen:** playerTools.spec.ts:173–175 verlangt «ungeprüft», das Ziel in Klammern und «NSCA»: bleibt erfüllt. docs/training-engine.md:235 ergänzen. Keine Daten, keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Schützt mehr: keine Aufforderung zur Steigerung, Technikbedingung sichtbar; Sperren bei Schmerz, Pause und Entlastung bleiben. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: a, aber mit verschiedenen Quellen. Entschieden c: beide Quellen tragen nur den Wortlaut der Bedingung, nicht die Verwendung für alle. Technik-Satz aus B übernommen.

### 115. Training anpassen: Stufen und Vorschläge

`src/domain/adaptation.ts:48` · **(c) streichen** · Risikogruppe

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

`src/domain/coachRecommend.ts:56` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/progression.ts:66` · **schon erledigt** · Risikogruppe

- **Heute im Code:** `export const PROGRESSION_MAX_GAP_DAYS = 14`
- **Änderung:** Nichts ändern. Der Kommentar über ProgressionBlocker nennt die 14 Tage schon «eine Produktfestlegung, keine Trainingsregel».
- **Begründung:** Die Sperre unterdrückt nur den Steigerungshinweis nach Schmerz oder Pause. Sie gibt nichts frei, und niemand sieht eine Zahl.
- **Weitere Stellen:** src/domain/progression.ts:80; src/domain/progression.ts:82; src/features/plan/SetLogger.tsx:481; src/features/plan/startFlow.ts:86
- **Schutz:** Gleich, wirkt nur bremsend. Bleibt hinter Vorschauschalter. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Keine Abweichung, selbst am Code bestätigt.

### 227. Reserve-Wiederholungen über 5

`src/domain/setLog.ts:103` · **(b) KYDON-Regel kennzeichnen**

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

`src/domain/trainingBlock.ts:265` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const MOVE_GRACE_DAYS = 14`
- **Änderung:** Werte behalten. 1) cal.warn.event_close: «Nah am Wettkampf: Diese Einheit bewusst planen.» Die Wirkungsaussage «kosten Frische» entfällt; der Text passt so auch für leichte Einheiten am Wettkampftag. 2) Unter der Warnliste (nach PlanCalendarScreen.tsx:396, nur wenn Warnungen da sind) cal.warnNote mit dem sichtbaren Text zeigen. 3) Kommentar an Zeile 265, kurzer Verweis darauf an 245, 283 und 449.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Diese Hinweise sollen dich aufmerksam machen. Sie sperren nichts und geben nichts frei.
- **Kommentar im Code:** // Tagesfenster (Nachholen 14, Vorschau 14, Nachbartag 1, Wettkampf 2, voll ab 2, Bericht +14): Festlegungen von KYDON ohne Studienbeleg.
- **Begründung:** Die Hinweise mahnen nur zu weniger Häufung, das ist eine Bremse. Nachholfrist, Vorschau und Berichtsfenster sind Bedienfestlegungen ohne Dosis; «besser/schlechter» bleibt im Bericht am Messfehler (changeReport).
- **Weitere Stellen:** src/domain/trainingBlock.ts:245; src/domain/trainingBlock.ts:282; src/domain/trainingBlock.ts:283; src/domain/trainingBlock.ts:284; src/domain/trainingBlock.ts:311; src/domain/trainingBlock.ts:449; src/features/plan/PlanCalendarScreen.tsx:250; src/features/plan/PlanCalendarScreen.tsx:393
- **Textschlüssel:** cal.warn.event_close; cal.warnNote (neu)
- **Folgen:** calendarSetlog.spec prüft nur die Warnschlüssel und bleibt. Keine Daten, keine Schemaversion. Texte in allen 8 Sprachen (de, en, es, fr, nl, sv, da, nb), danach checkLocale und npm run lint.
- **Schutz:** Gleich, alle Warnungen lösen unverändert aus. Bleibt hinter Vorschauschalter (bei ungeprüften Plänen steht das Kennzeichen oben im Kalender). Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: b. Ein gemeinsamer Hinweis (A) statt Kennzeichnung in jeder Warnung (B), das bleibt lesbar. Wirkungsaussage gestrichen wie bei beiden.

## 2. Risikogruppe: Belastung und Laufen

### 11. Harte Läufe: Aussage über Erholung und Rangfolge der Befunde

`src/domain/runFinding.ts:48` · **(c) streichen** · Risikogruppe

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

`src/domain/runFinding.ts:45` · **(c) streichen** · Risikogruppe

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

`src/domain/runMetrics.ts:378` · **(c) streichen** · Risikogruppe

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

`src/domain/activeWorkout.ts:63` · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const FORGOTTEN_HOURS = 3 / export const LONG_SESSION_BUFFER_MIN = 60 / const MAX_PLANNED_MIN = 24 * 60`
- **Änderung:** Werte und sichtbare Texte behalten. Im Kommentar activeWorkout.ts Zeilen 70-78 die Behauptung zum üblichen Überziehen («üblicherweise …», «bis etwa einer halben Stunde», «eher vergessen als trainiert») durch den Kommentar ersetzen. In docs/training-starten.md Zeilen 177-179 denselben Satz auf «eigene Festlegung, keine Studie» kürzen.
- **Kommentar im Code:** WARUM 60 MINUTEN: eigene Festlegung der Bedienung, keine Trainingsregel, keine Studie. Der Puffer bleibt unter der 3-h-Grundregel, damit eine vergessene lange Einheit nicht länger nachläuft als eine kurze.
- **Begründung:** Reine App-Mechanik: Die Einheit wird gesichert, nichts wird verworfen. Die Texte nennen die Frist und bitten bei angenommener Zeit schon um Prüfung.
- **Weitere Stellen:** src/domain/activeWorkout.ts:70-78 (Kommentar); src/domain/activeWorkout.ts:146-169; docs/training-starten.md:177-179; src/i18n/de.extra.json:5148-5153
- **Folgen:** Keine Prüffälle, keine Sprachen betroffen. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: Werte behalten, Behauptung im Kommentar streichen. Beide wollten einen sichtbaren KYDON-Zusatz; verworfen, weil es keine fachliche Aussage ist.

### 178. Hinweise: ab wie vielen Werten und Tagen

`src/domain/insightEngine.ts:224` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/load.ts:90` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/load.ts:135` · **(b) KYDON-Regel kennzeichnen**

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

`src/domain/load.ts:151` · **schon erledigt** · Risikogruppe

- **Heute im Code:** `export const LOAD_SPIKE_PCT = 30 / return { spike: pct > LOAD_SPIKE_PCT, pct: Math.round(pct) }`
- **Änderung:** Nichts zu tun. 30 % behalten.
- **Begründung:** load.detail.method sagt schon: «Die Hinweisschwelle von 30 % ist eine Festlegung von KYDON, kein Grenzwert aus der Literatur.» load.detail.spike sagt: «keine Aussage über Risiko». Register und Kommentar nennen sie vorläufig.
- **Weitere Stellen:** src/domain/load.ts:146-150; src/domain/formulaRegistry.ts:112-117; src/domain/insightEngine.ts:343; src/i18n/de.extra.json:1985; src/i18n/de.extra.json:1987
- **Schutz:** gleich. Fachprüfung nötig, falls die Grenze später geändert wird.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide Lesungen: erledigt. Am Code und Text bestätigt.

### 223. Angenommener Ruhepuls 50 und das Wort «Frisch»

`src/domain/runMetrics.ts:669` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/runMetrics.ts:695` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/workoutClock.ts:68` · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `/** Gängige Formate als Startpunkt; jede Zahl bleibt änderbar. */ / export const CLOCK_PRESETS: Record<string, ClockSpec> = { / boxing: { kind: 'rounds', workS: 180, restS: 60, rounds: 12, warnS: 10, prepS: 10 }, / mma: { kind: 'rounds', workS: 300, restS: 60, rounds: 3, warnS: 10, prepS: 10 }, / grappling: { kind: 'rounds', workS: 360, restS: 60, rounds: 5, warnS: 10, prepS: 10 }, / tabata: { kind: 'tabata', workS: 20, restS: 10, rounds: 8, warnS: 3, prepS: 10 }, / emom: { kind: 'emom', workS: 60, restS: 0, rounds: 10, warnS: 5, prepS: 10 }, / amrap: { kind: 'amrap', workS: 720, restS: 0, rounds: 1, warnS: 10, prepS: 10 }, / intervals: { kind: 'intervals', workS: 40, restS: 20, rounds: 10, warnS: 3, prepS: 10 },`
- **Änderung:** Werte behalten. Nur den Kommentar in Zeile 67 ersetzen.
- **Kommentar im Code:** /** Übliche Formate als Startpunkt, keine Trainingsregel und kein geprüftes Wettkampfreglement (Rundenzeiten unterscheiden sich nach Verband, Alter und Klasse); jede Zahl bleibt änderbar. */
- **Begründung:** Reine Uhr-Einstellungen. Die Knöpfe nennen nur Runden und Zeiten und behaupten weder Wirkung noch Reglement.
- **Weitere Stellen:** src/domain/workoutClock.ts:59-65; src/features/workout/ClockScreen.tsx:74-75; src/features/workout/ClockScreen.tsx:184-190; tests/workout.spec.ts
- **Folgen:** Keine. Keine gespeicherten Daten, keine Schemaversion.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a mit neuem sichtbarem Hinweis, Lesung b nur Kommentar. Nur Kommentar: App-Mechanik ohne fachliche Aussage. Hinweis: Die Uhr öffnet ohne Auswahl mit Boxen 12 × 3:00, für alle Altersgruppen gleich.

### 64. Laufschuh prüfen ab einer Kilometerzahl

`src/i18n/de.extra.json:2945` · **(b) KYDON-Regel kennzeichnen**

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

`src/data/fuelRules.ts:241` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/nutrition.ts:32` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/nutrition.ts:42` · **(a) freie Quelle** · Risikogruppe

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

`src/domain/nutrition.ts:45` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/cockpit.ts:62` · **schon erledigt** · Risikogruppe

- **Heute im Code:** `weightChangePctWeek: 1,`
- **Änderung:** Nichts ändern. Vor einem Einschalten: Quelle oder sichtbare Kennzeichnung, Regel für Minderjährige und neue Prüfung.
- **Kommentar im Code:** Vorhanden (cockpit.ts Z. 48–55): nennt die 1 % einen Startwert ohne Quelle.
- **Begründung:** GEWICHTSTREND_SIGNAL_AKTIV = false; Signal und Regler erscheinen nicht. Der bestehende Kommentar nennt den Mangel schon.
- **Weitere Stellen:** src/domain/cockpit.ts:48-55; src/domain/cockpit.ts:129-133; src/features/cockpit/CockpitScreen.tsx:267
- **Schutz:** gleich: Signal bleibt aus.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** A: erledigt, B: zusätzlicher Kommentar. Entschieden: erledigt, der Kommentar sagt das Nötige bereits.

### 160. Kohlenhydrate im Rennen ab zwei Stunden

`src/domain/fuelPlan.ts:88` · **(a) freie Quelle** · Risikogruppe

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

`src/domain/fueling.ts:56` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/fueling.ts:201` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/lib/store/schema.ts:1289` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `export const HEALTH_MIN_AGE = 18`
- **Änderung:** 18 behalten, keine Schwelle zur Energieverfügbarkeit einführen. An health.age.tooYoung den sichtbaren Text anhängen ({{age}} ist dort schon vorhanden). EA_SOURCE bleibt als Fundstelle des Begriffs.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Die Grenze von {{age}} Jahren hat KYDON gesetzt.
- **Kommentar im Code:** // 18: Festlegung von KYDON (Einwilligung, Art. 9 DSGVO), gleich wie ADULT_AGE und isMinor; kein wissenschaftlicher Wert.
- **Begründung:** Die Grenze schützt Minderjährige und sperrt auch bei unbekanntem Alter. Sie ist ein Entscheid zur Einwilligung, kein Forschungswert. Vom genannten Artikel (Loucks u. a. 2011) ist nur das Abstract gelesen; es enthält weder Schwelle noch Altersgrenze.
- **Weitere Stellen:** src/domain/health.ts:88-99; src/domain/health.ts:178; src/features/health/HealthScreen.tsx:57-59; src/features/health/EnergyPanel.tsx:85-87; tests/health.spec.ts:105-114
- **Textschlüssel:** health.age.tooYoung
- **Folgen:** Ein Text in 8 Sprachen (de, en, es, fr, nl, da, nb, sv), danach checkLocale. Prüffälle, Daten und Schema unverändert.
- **Schutz:** gleich: Sperre bleibt.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Beide b und inhaltlich gleich; Text vereinheitlicht. Hauptstelle ist schema.ts:1289 (Lesung B), nicht health.ts:178.

## 4. Risikogruppe: Erholung, Ausbelastung und Aufwärmen

### 59. Schlafdauer im Check-in: strengere Grenze unter 18 Jahren

`src/domain/readiness.ts:134` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/cockpit.ts:59` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `sleepDropPct: 15, / energyDropPct: 15, / stressRisePct: 25,`
- **Änderung:** Werte behalten. Text cockpit.thresholds.why ersetzen. Er gilt für alle Schwellen der Tafel, auch nr 140.
- **Neuer Wert:** 15 / 15 / 25 % (unverändert)
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Alle Startwerte sind gewählt, nicht belegt; stell sie passend zu diesem Menschen ein. Kein Signal heisst nicht, dass alles in Ordnung ist.
- **Kommentar im Code:** // KYDON-Regel ohne Quelle: Startwerte. Prozent auf Stufenskalen (Energie, Stress) ist eine Vereinfachung.
- **Begründung:** Ein Signal heisst nur «hinschauen» und die Schwelle ist einstellbar. Höhere Werte würden seltener warnen, tiefere sind nicht belegbar.
- **Weitere Stellen:** src/data/demoSeed.ts:531; src/domain/cockpit.ts:115; src/domain/cockpit.ts:119; src/domain/cockpit.ts:123; src/features/cockpit/CockpitScreen.tsx:262; src/features/cockpit/CockpitScreen.tsx:264; src/lib/store/AppDataProvider.tsx:1168; src/lib/store/schema.ts:1193; src/lib/store/schema.ts:1194; src/lib/store/schema.ts:1195; src/lib/store/schema.ts:2333; src/lib/store/schema.ts:2759
- **Textschlüssel:** cockpit.thresholds.why
- **Folgen:** 1 Text in 8 Sprachen. Keine Daten, keine Schemaversion.
- **Schutz:** gleich; der Text verhindert zusätzlich eine falsche Entwarnung. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Gleicher Vorschlag. Text von B mit dem Satz gegen falsche Entwarnung, auf zwei Sätze gekürzt.

### 140. Tagebuch: Grenzen für Umsetzung und Vollständigkeit

`src/domain/cockpit.ts:63` · **(b) KYDON-Regel kennzeichnen**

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

`src/domain/cockpit.ts:84` · **(b) KYDON-Regel kennzeichnen**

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

`src/domain/flags.ts:50` · **(b) KYDON-Regel kennzeichnen**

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

`src/domain/dataQuality.ts:26` · **(c) streichen**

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

`src/data/protocolV1.ts:78` · **(b) KYDON-Regel kennzeichnen**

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

`src/data/protocolV1.ts:82` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/testCatalogSportSpecific.ts:473` · **(b) KYDON-Regel kennzeichnen**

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

`src/data/testCatalogDocument.ts:434` · **(a) freie Quelle** · Risikogruppe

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

`src/data/testCatalogProgram.ts:171` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/testProcedure.ts:278` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/testProcedure.ts:378` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/seasonPlan.ts:42` · **(b) KYDON-Regel kennzeichnen**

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

`src/features/health/PeakWeekScreen.tsx:39` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `const { health, peakWeeks, savePeakWeek, deletePeakWeek } = useAppData()`
- **Änderung:** In PeakWeekScreen useAppData um data ergänzen und ageAllows(data.profile.birthDate) aus src/domain/health.ts prüfen. Bei false: Neu-Knopf und alle Eingaben (NewWeek, Tag eintragen) ausblenden und das Alterspanel mit dem neuen Text und Knopf zu /profil zeigen. Vorhandene Einträge bleiben lesbar und löschbar. Die Texte health.age.* nicht wiederverwenden: sie begründen die Sperre mit Art. 9 DSGVO und dem Gesundheitsbereich. Neuer Schlüssel peak.age.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Peak Week gibt es erst ab 18 Jahren. Ohne Geburtsdatum bleibt der Bereich zu.
- **Quelle:** titel: Patterns of weight cycling in youth Olympic combat sports: a systematic review; autoren: Lakicevic u. a.; jahr: 2022; doi: 10.1186/s40337-022-00595-w; fundstelle: «Practical recommendations and conclusions» (PMC9131524); was_sie_sagt: Unterstützt den dort zitierten Konsens der ACSM, Minderjährige vom Gewichtmachen abzuhalten, und fordert ein Verbot von Methoden über Austrocknung.; gruppe: jugendliche Kampfsportler; lizenz: CC BY 4.0; lizenz_beleg: Crossref: CC BY 4.0, Europe PMC: cc by; gelesen: teilweise
- **Begründung:** Bestätigt: Gate an /peakweek (App.tsx:222) prüft nur die Preisstufe; MoreScreen:53 verlinkt direkt. Nur der Weg über /gesundheit ist ab 18. docs/rechtspruefung-art9-mdr.md empfiehlt die ganze Schicht samt Peak Week ab 18. Die freie Quelle betrifft Gewichtmachen im Jugend-Kampfsport, nicht Bodybuilding; sie stützt nur die Richtung, nicht die Zahl 18. (Quelle nur als Hinweis: eine Lesung, Gruppe oder Verwendung passt nicht genau.)
- **Weitere Stellen:** src/App.tsx:222; src/features/health/HealthScreen.tsx:42; src/features/more/MoreScreen.tsx:53; src/domain/health.ts:96
- **Textschlüssel:** health.age.title; health.age.tooYoung; health.age.noBirthDate; peak.intro
- **Folgen:** Neuer Schlüssel in 8 Sprachen. Prüffälle health.spec und gesundheitAblauf.spec nutzen asElite (Erwachsene) und sollten weiterlaufen; neuer Prüffall für 16 Jahre und ohne Geburtsdatum. a11y-axe und analytics-client rufen die Seite nur auf. Keine Schemaversion.
- **Schutz:** schützt mehr. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Befund bestätigt. Anders als die Lesung: eigener Text statt health.age.*, und bestehende Einträge bleiben ausdrücklich sichtbar.

### L2. Nahrungsergänzung wird auch Minderjährigen erklärt

`src/features/nutrition/FuelingPanels.tsx:571` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/features/nutrition/NutritionScreen.tsx:58` · **(c) streichen** · Risikogruppe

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

`src/features/nutrition/FuelingPanels.tsx:146` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/features/nutrition/FuelingPanels.tsx:177` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/features/nutrition/FuelingPanels.tsx:132` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/testProcedure.ts:103` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/i18n/de.extra.json:6481` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/features/coach/GroupTestScreen.tsx:115` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/features/tests/PreparationPanel.tsx:71` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/testProcedureLibrary.ts:1669` · **(c) streichen** · Risikogruppe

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

`src/i18n/de.extra.json:1310` · **(b) KYDON-Regel kennzeichnen**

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

`src/data/trainingRules.ts:104` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/consent.ts:26` · **(b) KYDON-Regel kennzeichnen**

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

`src/domain/minor.ts:12` · **(b) KYDON-Regel kennzeichnen**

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

`src/features/shared/SensitiveConsent.tsx:82` · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `<span>{t('sensitiveConsent.age')}</span>`
- **Änderung:** Zahl nicht ändern, nichts lockern. Entscheidung abwarten.
- **Begründung:** 16 ist die höchste Altersgrenze aus Art. 8 DSGVO, laut Kommentar im Code. Am Gesetzestext habe ich das in diesem Auftrag nicht geprüft. Es ist eine Selbstangabe ohne Prüfung.
- **Weitere Stellen:** src/features/shared/SensitiveConsent.tsx:137; src/features/shared/AiConsent.tsx:49; src/lib/sensitiveConsent.ts:67
- **Textschlüssel:** aiConsent.age; sensitiveConsent.age; sensitiveConsent.ageNeeded
- **Folgen:** keine
- **Schutz:** gleich
- **Sicherheit des Urteils:** mittel
- **Abweichung der Lesungen:** Bestätigt; offen in docs/offen.md:483. Rechtslage hier nicht geprüft.

### L17. Kein VO2max-Schätzwert unter 8 Jahren

`src/lib/metrics/endurance.ts:44` · **(b) KYDON-Regel kennzeichnen**

- **Heute im Code:** `export const LEGER_MIN_AGE = 8`
- **Änderung:** Beibehalten, keine Codeänderung.
- **Begründung:** Unter 8 Jahren gibt es keine Zahl. Das ist die vorsichtige Seite ausserhalb der Stichprobe.
- **Weitere Stellen:** src/lib/metrics/endurance.ts:46; src/lib/metrics/endurance.ts:67
- **Folgen:** keine
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Bestätigt: unter 8 Jahren oder ohne Alter kommt null. Der Kommentar im Code erklärt es bereits samt Quelle (hier nicht neu gelesen).

### L18. Kein Gewichtmachen unter 18, keine Anleitung

`src/i18n/de.extra.json:2297` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/domain/sensitiveData.ts:83` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

- **Heute im Code:** `completions: b.completions.map((c) => ({ ...c, avgHr: null, maxHr: null, pain: false })),`
- **Änderung:** Schmerzmarke weiterhin nicht ohne Einwilligung senden. Wenn readSensitiveConsent().state nicht «granted» ist, den neuen Text zeigen: in AdjustPanel und OwnAdjustPanel immer über Vorschlag und Wunsch, im SetLogger beim Hinweis «Last steigern». reviewFeedback darf dann keinen automatischen Vorschlag +10 machen: ein Parameter painKnown (false ohne Einwilligung) macht aus too_easy «kein Vorschlag». Ein eigener Wunsch bleibt möglich, mit dem Text darüber. Der Einwilligungstext bleibt unverändert.
- **Sichtbarer Text:** KYDON-Regel, nicht wissenschaftlich geprüft: Schmerzmeldungen von anderen Geräten sind hier nicht sichtbar. Steigere nicht, wenn du in den letzten 14 Tagen Schmerzen hattest.
- **Kommentar im Code:** pain: false heisst nach dem Abgleich ohne Einwilligung «unbekannt», nicht «kein Schmerz». Steigerungssperren dürfen sich darauf nicht verlassen.
- **Begründung:** Bestätigt und mit dem echten Code nachgerechnet: Auf Gerät 1 sperrt die Schmerzmeldung (Vorschlag −10, +10 gesperrt). Nach dem Abgleich ohne Einwilligung steht auf Gerät 2 pain=false; dieselben Rückmeldungen ergeben dort den Vorschlag +10, die Sperre ist offen, progressionBlockers ist leer. Gerät 1 behält seine Marke. Die App sagt aber «Schmerzen … (dann wird nichts gesteigert)»; dieses Versprechen gilt nur auf dem Gerät der Meldung. Dasselbe trifft ein neues Gerät und einen Trainer, der den Bestand ohne Einwilligung sieht.
- **Weitere Stellen:** src/domain/documentMerge.ts:102; src/domain/adaptation.ts:46; src/domain/adaptation.ts:86; src/domain/ownAdaptation.ts:155; src/domain/progression.ts:80; src/features/library/AdjustPanel.tsx:22; src/features/plan/OwnAdjustPanel.tsx:23; src/features/plan/SetLogger.tsx:481
- **Textschlüssel:** adapt.pain; adapt.review.pain; adapt.blocked; sensitiveConsent.without
- **Folgen:** Neuer Schlüssel adapt.painUnknown in 8 Sprachen. Prüffälle: sensitiveConsent.spec, Anpassung, Fortschritt (Zwei-Geräte-Fall). Keine Schemaversion. Eine auf Gerät 2 angenommene Steigerung kann über den Plan auch auf Gerät 1 ankommen; nicht im Browser geprüft.
- **Schutz:** schützt mehr, ohne Gesundheitsangaben zu senden. Fachprüfung nötig.
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Neuer Eintrag aus dem Endurteil; in der Lesung nicht enthalten.

## 7. Aussagen in Katalogtexten und Messvorschriften

### 35. Sprinttest: Satz «misst man Ermüdung statt Schnelligkeit»

`src/data/testProcedure.ts:337` · **(c) streichen**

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

`src/data/testProcedureLibrary.ts:35` · **(b) KYDON-Regel kennzeichnen**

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

`src/data/coachSettings.ts:29` · **schon erledigt**

- **Heute im Code:** `export const DEFAULT_TEST_MAX_AGE_DAYS = 120`
- **Änderung:** Nichts ändern.
- **Begründung:** Schon gekennzeichnet: coachRec.maxAgeNote steht in CoachRecommendation.tsx:102 immer unter der Testliste («eine Produkteinstellung, kein Normwert»), coachMaxAge.intro in CoachMaxAgeSheet.tsx:44. In allen 8 Sprachen geprüft. Die 6 ist nur eine Obergrenze je Profil und im Code begründet.
- **Weitere Stellen:** src/domain/testMaxAge.ts:72; src/features/plan/CoachRecommendation.tsx:102; src/features/plan/CoachMaxAgeSheet.tsx:47; src/domain/coachRecommend.ts:145
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Keine Abweichung; Lesung a bestätigt.

### 72. Brustgurte: «Empfohlen» und «Welche Gurte funktionieren»

`src/data/heartRateStraps.ts:24` · **(c) streichen**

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

`src/data/methodEvidence.ts:107` · **(c) streichen**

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

`src/data/paceRules.ts:73` · **(b) KYDON-Regel kennzeichnen** · Risikogruppe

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

`src/data/sportRationale.ts:121` · **(c) streichen**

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

`src/data/sportRationale.ts:177` · **(c) streichen**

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

`src/data/testBatteries.ts:222` · **(b) KYDON-Regel kennzeichnen**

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

`src/data/testCatalogAdditions.ts:391` · **(c) streichen**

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

`src/data/testCatalogAdditions.ts:416` · **(c) streichen**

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

`src/data/testCatalogFieldV2.ts:183` · **(c) streichen**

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

`src/data/testCatalogFieldV2.ts:751` · **(c) streichen**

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

`src/data/testCatalogSportSpecific.ts:502` · **(c) streichen**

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

`src/data/testCatalogSportSpecific.ts:529` · **(c) streichen** · Risikogruppe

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

`src/data/testProcedure.ts:433` · **(c) streichen**

- **Heute im Code:** `de: 'Massband statt Schrittmass: schon 20 cm Abweichung im Aufbau verschieben die Zeit deutlich.',`
- **Änderung:** Z. 433/434 ersetzen. de: «Massband statt Schrittmass: Abweichungen im Aufbau verändern die Zeit.» en: 'Measure the layout with a tape, not by paces: differences in the layout change the time.' Es entfallen die Zahl 20 cm und «deutlich».
- **Begründung:** Die Grösse der Wirkung ist nicht belegt. Dass eine andere Strecke eine andere Zeit gibt, ist klar.
- **Weitere Stellen:** src/data/testProcedure.ts:434
- **Textschlüssel:** src/i18n/content/{en,es,fr,nl,da,nb,sv}.json, Schlüssel: «Measure the layout with a tape, not by paces: even 20 cm changes the time noticeably.»
- **Folgen:** Kein Schema, keine gespeicherten Daten. Der Satz steht auch in allen 7 anderen Sprachen (geprüft). Alten Schlüssel (= alter englischer Text) in den 7 Dateien src/i18n/content/ durch den neuen ersetzen, en.json über scripts/exportContent.ts neu erzeugen; checkLocale und tests/i18n.spec.ts laufen lassen. Kein Prüffall nennt den alten Wortlaut.
- **Schutz:** gleich
- **Sicherheit des Urteils:** hoch
- **Abweichung der Lesungen:** Lesung a bestätigt.
