# Einzelbewertung der Methoden 17, 20 und 63

Stand 23. Dezember 2026. Auftrag: Betreiberentscheidung 08, Nr. 10. **Entwurf einer KI, keine fachliche Freigabe.** Bis zum Entscheid des Betreibers sind alle drei im Bau wie die Auslieferung **nicht neu wählbar** (Uhr, Suche, direkte Adresse). Eine laufende Uhr und gespeicherte Einheiten bleiben bedienbar. Im Prüfbau mit `VITE_PLAN_ADVICE=preview` sind sie sichtbar.

Quellen über PubMed gelesen am 23. Dezember 2026: Mao 2022 und Ouergui 2020 im Volltext, Thurlow 2024 nur als Zusammenfassung, Thurlow 2023 am selben Tag erneut als Zusammenfassung (Volltext in der [Quellenprüfung](QUELLENPRUEFUNG-METHODEN.md)).

**Entschieden am 23. Dezember 2026 (Betreiberentscheidung 09, Nr. 13):** 17 und 20 nach der Sicherheitsprüfung mit Hinweis öffnen, 63 zurückhalten. Hinweis und Startsperre sind gebaut (`src/domain/clockGuard.ts`): belegtes Alter ab 18, Beschwerden der letzten 14 Tage, Rückfrage ohne Einwilligung, Bestätigung vor jedem Start. Die Klasse bleibt «experimentell», anders als in der letzten Spalte unten vorgeschlagen. Dieser Zweig öffnet beide (`released`); übernommen wird er erst nach dem Ja der Sicherheitsprüfung.

## Ergebnis

| Nr. | Vorlage | Empfehlung | Klasse heute | Klasse, falls der Betreiber folgt |
|---|---|---|---|---|
| 17 | 10 × 60 s hart, 60 s locker | freigeben als einstellbare Uhr, mit Hinweis | experimentell | untersucht (nur Sofortreaktion) |
| 20 | 6 × 30 m, 20 s Pause | freigeben als einstellbare Uhr, mit Hinweis | experimentell | untersucht |
| 63 | 3 × 10 × 6 s Tritte, 10 s Pause | als Vorlage zurückhalten, bis eine Fachperson geprüft hat | experimentell | bleibt experimentell |

Zu bedenken: Die freie Intervalluhr ist in jedem Bau offen. Dieselben Zeiten lassen sich dort schon heute von Hand einstellen, auch die von Nr. 63. Der Schalter betrifft also nur die benannte Vorlage mit Studienbezug, nicht die Belastung.

## Nr. 17: 10 × 60 s hart mit 60 s locker (`steady_60_60`)

- **Was sie tut:** zählt zehn gleiche Runden mit lockerer Pause. Sie nennt weder Leistung noch Tempo.
- **Quelle:** Mao 2022, [10.3389/fphys.2022.986920](https://doi.org/10.3389/fphys.2022.986920). 12 gesunde, aktive Männer (21,9 ± 2,6 Jahre), Rad, 90 % der Spitzenleistung, Pause bei 25 %. Herzfrequenz in der Spitze 91,8 ± 5,0 % des Maximums. Gemessen wurde nur die Sofortreaktion, keine Trainingswirkung. Die Autoren schliessen eine Verallgemeinerung aus.
- **Risiko:** hohe Herz-Kreislauf-Belastung. Die Studie schloss Personen mit Krankheit oder Verletzung aus und liess vorher aufwärmen; die Dauer nennt sie widersprüchlich, im Studienaufbau 5 Minuten, im Ablauf rund 10. Alle trainierten mindestens zweimal je Woche, aber niemand hatte vorher Intervalltraining oder systematisches Krafttraining gemacht. Beschwerden oder Zwischenfälle berichtet sie nicht ausdrücklich.
- **Technisch geprüft:** Phasen, Pause, Fortsetzen, Auslaufen, Eintrag (`uhrFormate`, `methodenDurchfuehrung`).
- **Manuell einstellbar:** ja. Runden, Arbeit und Pause sind frei.
- **Vorgeschlagener Hinweis:** «In einer Studie mit 12 jungen, aktiven Männern auf dem Rad gemessen, nur die Sofortreaktion. Kein Beleg für eine Trainingswirkung. Vorher aufwärmen, bei Beschwerden abbrechen.»
- **Begründung:** Der Aufbau ist schlicht, und die Uhr gibt keine Last vor. Die offene Nachbarvorlage «60/60 maximal» hat dieselben Zeiten und gar keine Quelle; Nr. 17 strenger zu behandeln ist schwer zu begründen.

## Nr. 20: wiederholte Kurzsprints (`sprints_30m`)

- **Was sie tut:** sechs Sprints über 30 m. Nach jedem Sprint wird getippt, dann laufen 20 s Pause. Nur bestätigte Sprints zählen. Die Höchstzeit von 30 s je Sprint ist unser Startwert.
- **Quellen:** Thurlow 2023, [10.1007/s40279-023-01853-w](https://doi.org/10.1007/s40279-023-01853-w): Übersicht zur Sofortbelastung, Teamsport ab 16 Jahren; 6 × 30 m mit 20 s passiver Pause ist dort das Vergleichsprotokoll. Thurlow 2024, [10.1007/s40279-023-01959-1](https://doi.org/10.1007/s40279-023-01959-1): 40 Veröffentlichungen, trainierte Personen von 14 bis 35 Jahren, Trainingswirkung über 2 bis 12 Wochen mit Verbesserungen bei Sprint, VO₂max und Wiederholungsfähigkeit. Vergleichsprogramm dort: **drei** Sätze zu 6 × 30 m, zweimal je Woche, sechs Wochen.
- **Grenze:** Unsere Vorlage ist **ein** Satz. Die Trainingswirkung aus der Übersicht von 2024 gilt nicht für sie.
- **Risiko:** Sprinten mit voller Anstrengung unter Ermüdung. Die Übersicht von 2023 nennt die Anforderungen erheblich und rät zu mindestens 30 s Pause und 15 bis 25 m, wenn die Ermüdung kleiner bleiben soll. Höchstens 20 s Pause (und mehr als 30 m) empfiehlt sie ausdrücklich, um Belastung und Leistungsabfall zu **erhöhen**: Unsere Pause von 20 s liegt genau dort. Zu Verletzungen sagen beide Zusammenfassungen nichts. Beide betreffen trainierte Personen, nicht Einsteiger.
- **Technisch geprüft:** Tippen, Zählung, Strecke und Eintrag (`uhrFormate`). Der frühere Vermerk im Abgleich, «angetippt» sei im Code nicht belegt, ist überholt: `ClockScreen.tsx`, `openWork`.
- **Manuell einstellbar:** ja. Zahl, Strecke, Pause und Höchstzeit sind frei.
- **Vorgeschlagener Hinweis:** «Untersucht bei trainierten Teamsportlern. Gründlich aufwärmen. Weniger ermüdend: 15 bis 25 m und mindestens 30 s Pause. Bei Schmerz abbrechen.»
- **Begründung:** beste Studienlage der drei. «Experimentell» folgt hier dem Entscheid vom 22. Dezember, nicht der Quellenlage.

## Nr. 63: Taekwondo, kurze Trittserien (`kick_bursts`)

- **Was sie tut:** drei Blöcke mit je zehnmal 6 s Tritten und 10 s Pause, drei Minuten zwischen den Blöcken.
- **Quelle:** Ouergui 2020, [10.3390/ijerph17124506](https://doi.org/10.3390/ijerph17124506). 36 jugendliche Taekwondo-Sportler (16 ± 1 Jahre; 12 je Gruppe), vier Wochen, zweimal je Woche zusätzlich zum Training, angeleitet und beaufsichtigt. Beginn mit drei Blöcken, jede Woche einer mehr. Die geschätzte VO₂max stieg gegenüber der Gruppe ohne Zusatztraining.
- **Grenzen:** eine Studie, kleine Gruppen, VO₂max nur geschätzt. Die Vergleichsgruppe hatte schon vor dem Training niedrigere Werte (Pendellauf 37,2 gegen 39,8 ml/kg/min, im Taekwondo-Test 48,3 gegen 51,1); das schwächt den Vergleich. Die 10-s- und 1-min-Tests nutzten einen anderen Tritt als das Training. Laut Autoren möglicherweise nicht auf Erwachsene übertragbar.
- **Risiko:** Monotonie und Beanspruchung stiegen bis Woche 3 und 4, in allen drei Gruppen, auch ohne Zusatztraining. Die Autoren mahnen, bei jungen Sportlern auf Erholung zu achten, besonders vor Wettkämpfen. Teilnehmende waren verletzungsfrei und wärmten 15 Minuten auf. Untersucht wurden Minderjährige unter Aufsicht; die App ersetzt keine Aufsicht.
- **Technisch geprüft:** Blöcke, Blockpause, Tonfolge und Eintrag (`uhrFormate`, `methodenDurchfuehrung`).
- **Manuell einstellbar:** technisch ja. Als benannte Vorlage empfohlen: noch nicht.
- **Vorgeschlagener Hinweis, falls doch freigegeben:** «Eine Studie mit 36 Jugendlichen, angeleitet und zusätzlich zum Training. In dieser Studie nicht an Erwachsenen untersucht. Nur mit sicherer Tritttechnik, unter 18 nur mit Trainer.»
- **Begründung:** schmalste Grundlage, und die Zielgruppe der Studie ist zugleich die schutzbedürftigste. Eine Fachperson mit Taekwondo-Erfahrung sollte Blockzahl und Aufsicht beurteilen.

## Freigabe je Nummer

Für den Entscheid, je Zeile ein Ja oder Nein:

- **Nr. 17** als einstellbare Uhr mit dem Hinweis oben freigeben? Empfehlung: ja.
- **Nr. 20** als einstellbare Uhr mit dem Hinweis oben freigeben? Empfehlung: ja.
- **Nr. 63** als einstellbare Uhr freigeben? Empfehlung: nein, erst nach Prüfung durch eine Fachperson.

Umsetzung je Ja, einzeln möglich: in `src/data/clockFormats.ts` bei `steady_60_60`, `sprints_30m` oder `kick_bursts` die Klasse von `experimental` auf `studied` setzen. Dann erscheint nur diese Vorlage in jedem Bau. Dazu gehören der Hinweistext in acht Sprachen (die Uhr zeigt heute bei keiner der drei einen Hinweis zu Aufwärmen oder Abbruch), [METHODENKLASSEN.md](METHODENKLASSEN.md) und die Prüffälle.

Für Nr. 63 passt «untersucht» nach der Einzelbewertung nicht. Sagt der Betreiber trotzdem ja, braucht sie eine Ausnahme statt einer anderen Klasse.

`status` bleibt in jedem Fall `unreviewed`, bis eine Fachperson freigibt.
