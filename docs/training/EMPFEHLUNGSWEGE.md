# Wege zu automatischen Trainingsempfehlungen

Stand 23. Dezember 2026, Zweig `cloud/b-methoden-regeln`. Grundlage: Betreiberentscheidung 08, Nr. 10: «Die 37 ungeprüften Trainingsregeln dürfen keine automatischen individuellen Trainingsempfehlungen erzeugen.»
Umgesetzt und geprüft durch dieselbe Sitzung. Eine getrennte Gegenprüfung am Code (nur lesend, 23. Dezember) fand keinen weiteren Weg, der die 37 Regeln auf eine Person rechnet; ihre übrigen Befunde sind eingearbeitet. **Nichts davon ist abgenommen.**

## Lösung

Die Auslieferung setzt `VITE_TRAINING_PLAN=preview` (`netlify.toml`). Dieser Schalter hält die Regeln dort also nicht zurück. Darum gibt es einen zweiten, engeren Schalter:

| `VITE_TRAINING_PLAN` | `VITE_PLAN_ADVICE` | Trainingsbereich | Automatische Empfehlungen aus ungeprüften Regeln |
|---|---|---|---|
| `preview` | `off`, fehlt oder anderer Wert (**Auslieferung**) | an | **aus** |
| `preview` | `preview` (Prüfbau) | an | an, als ungeprüft gekennzeichnet |
| `on` | beliebig | an | nur aus fachlich geprüften Regeln; derzeit gibt es keine |
| `off` oder fehlt | beliebig | gesperrt | aus |

- Aus ist die Vorgabe: Wird der Schalter vergessen, erscheint nichts. Ein Prüffall liest `netlify.toml` und wird rot, sobald der Schalter dort anders als genau einmal auf `off` steht (`.env.example` ebenso). Eine Einstellung in der Oberfläche von Netlify sieht er nicht; dort ist vor einer Auslieferung von Hand nachzusehen.
- `scripts/cloud/bau.sh` baut für Prüfungen mit `preview`; wie die Auslieferung baut `VITE_PLAN_ADVICE=off scripts/cloud/bau.sh <ausgabe>`.
- Regel im Code: `adviceModeOf` (`src/domain/planMode.ts`), gelesen in `src/lib/adviceMode.ts`. Kein neues Schema, keine Änderung an gespeicherten Daten.

## Was abgeschaltet ist

| Weg | Regeln dahinter | Stand |
|---|---|---|
| Planempfehlung mit Begründung («Welcher Plan passt») | die 37 Methodenregeln | aus |
| Berechneter Plan (`/plan/neu`, Planwahl, Weg «Berechnen») | Generatorregeln (`trainingRules.ts`) | aus |
| Vorschlag für den nächsten Block nach Blockende | Planbibliothek, die 37 | aus |
| Steigerungshinweise zur Last (2-für-2, doppelte Progression) | `progressionRules.ts` | aus |
| Zieltempo aus einem Laufzeittest | `paceRules.ts` | aus |
| Vorgerechnete Last bei Reduktionssätzen | Startwerte in `setFormats.ts` | aus; die leichtere Last trägt der Mensch ein |
| Planvorlage anpassen: Dosis aus der Regel, Auswahl der Plätze nach Alter, Trainingsjahren und Sportart | Generatorregeln (`trainingRules.ts`) | aus; der Platz wird eine eigene Einheit ohne Zahlen, die der Mensch füllt |
| Methoden 17 und 20 als benannte Vorlage | Studienvorlagen, Klasse «experimentell» | vom Betreiber geöffnet (09, Nr. 13), fachlich ungeprüft: nur von Hand wählbar, mit Hinweis und Startsperre; nie in Plan, Tagesvorschlag oder Antwort |
| Methode 63 als benannte Vorlage | Studienvorlage, Klasse «experimentell» | nicht neu wählbar bis zur Fachprüfung; eine laufende Uhr bleibt bedienbar, und dieselben Zeiten lassen sich von Hand einstellen (Prüffälle) |
| Entscheidungsregel zum Wiederholungstest auf der Planseite («> 2,5 kg → Split-Plan», «Wettkampf freigegeben») | `programIndex.json`, Schwellen ohne Messfehler | in **jedem** Bau nicht mehr angezeigt; das Urteil steht im Verlauf des Tests. Ausgelöst hat sie nie etwas; der Text bleibt in den Daten |
| Vorschlag aus Rückmeldungen, den Plan anzupassen (Trainer und Athlet) | Grenzen der 37, Schwellen in `adaptation.ts` | aus (umgestellt durch Wissenschaft 1). Zu **mehr** Belastung rät die App in keinem Bau (Schutzregeln) |
| «Schwerpunkt» in Auswertung und Bericht | `insights.ts` | aus (ebenda) |

Absichtlich **nicht** abgeschaltet: der Hinweis «Technik vor Last» unter 18 Jahren. Er bremst nur und schlägt keine Last vor.

## Was bleibt, weil ein Mensch wählt

| Weg | Warum |
|---|---|
| Gespeicherte Pläne öffnen, durchführen, verschieben, abschliessen | Entscheid: Bestand bleibt bedienbar |
| Bibliotheksplan ansehen, übernehmen, einer Person zuweisen | Der Mensch wählt; der Plan ist fest und wird nicht auf die Person gerechnet. Die Kennzeichnung «ungeprüft» bleibt. Die Liste zeigt Pläne der eigenen Sportart zuerst und nennt «Passt zu …»; das ist eine Zuordnung des Katalogs, keine Rechnung aus Messwerten |
| Eigener Wunsch «leichter» oder «schwerer» | Der Mensch gibt Richtung und Grösse vor; die Regeln begrenzen nur |
| Uhrformate, Satzformen, freies Training | Werkzeuge ohne Vorschlag an die Person |
| Heute-Seite, Kalender, Erinnerungen, Verpflegung zum Training | Zeigen nur den gespeicherten Plan. Die Demo enthält keinen Trainingsblock |

## Grenzfälle, die der Betreiber kennen sollte

1. **Planvorlagen** (`fitTemplate`): Der Mensch wählt Vorlage, Tage, Geräte und Termin. Die App verteilt die Plätze auf diese Tage und streicht, was nicht hineinpasst, mit Grund. Das sind Planungsregeln der App (eine Einheit je Tag, Wochengrenze für harte Einheiten) ohne Bezug zu Alter oder Messwerten. Weil keine Last vorgegeben wird, steht im übernommenen Block auch kein Aufsichtshinweis; in der Vorlage und beim Anpassen steht er weiter.
2. **Entlastungswochen in Bibliotheksplänen** stammen aus den 37 Regeln. Sie stehen fest im Plan und hängen nicht von der Person ab.
3. **Prüfstand der 37:** 4 Regeln an der Quelle geprüft (TS11, TS22, TS23, TS27), 30 offen, 3 zurückgestellt; siehe [Prüfbericht](../training-engine-pruefung.md). «An der Quelle geprüft» ist keine fachliche Freigabe.

## Weitere persönliche Aussagen, nicht aus den 37 Regeln

Die Gegenprüfung fand drei Stellen, die unabhängig vom Trainingsbereich etwas Persönliches zum Training sagen. Die Koordination hat die Empfehlungen am 23. Dezember aus Regel 11 und Entscheidung 08 Nr. 10 abgeleitet und beauftragt; der Betreiber erhält sie zur Kenntnis.

| Stelle | Regel dahinter | Quelle | Aus Eingaben der Person? | Stand |
|---|---|---|---|---|
| «Locker heißt hier nicht schneller als … pro km» (Rennprognose, `runMetrics.ts`) | VDOT des stärksten Laufs ab 3 km in 150 Tagen, davon 70 % als Obergrenze | Formel: Daniels & Gilbert 1979, Daniels 2014. Die 70 % sind an Daniels angelehnt, am Original **nicht** geprüft | ja, aus den eigenen Läufen | in der Auslieferung **aus** (`VITE_PLAN_ADVICE`), bis die Anteile belegt und geprüft sind; Quelle offen. Die Rennprognose bleibt |
| «Anforderungslücke», «Wo acht Wochen am meisten bringen» (`requirementGap.ts`, `LeverPanel.tsx`) | Anforderung der Disziplin × (100 − Perzentil), danach Rangfolge | Anforderung: **keine**, Voreinstellung der App, so an der Fläche benannt. Perzentil: Referenzen der Tests. Für «acht Wochen» keine Quelle | ja, aus Tests und gewählter Disziplin | Vergleich bleibt; die Sätze zu acht Wochen und «wo die Zeit hingehört» sind **gestrichen** (8 Sprachen). **Offen:** Rang und «Hebel»-Zahl entfernt die Sitzung Profil auf `cloud/b-profil`; Anforderung und Stand stehen dann nebeneinander. Der Preistext nennt die Funktion weiter «Welche Achse für deine Disziplin am meisten bringt» (nur nach Rückfrage zu ändern) |
| Wochenziel in Kilometern (`derivedWeeklyGoal`) | Mittel der letzten vier abgeschlossenen Wochen | keine nötig, reine Rechnung; als **Ziel** nicht belegt | ja, aus den eigenen Läufen | umbenannt in «Schnitt der letzten vier Wochen», mit dem Zusatz «kein Ziel» (8 Sprachen) |

## Nachweis

`tests/empfehlungenAus.spec.ts` und ein Fall in `tests/doppelteProgression.spec.ts`, je im Bau wie die Auslieferung und im Prüfbau. Die Bildschirmfälle waren vor der jeweiligen Änderung rot. Im Security Gate baut ein eigener Auftrag («Bau wie die Auslieferung») mit `VITE_PLAN_ADVICE=off` und fährt diese Fälle; auf den Teilzweigen `cloud/*` läuft er wie die übrigen Browserfälle nicht. Er ist im Ablauf eingetragen, aber noch nie auf GitHub gelaufen.

Stand 23. Dezember, zusammengeführt mit `cloud/integration` (15c16122) und den Korrekturen aus Wissenschaft 1 (79fd6d90): die betroffenen Prüffalldateien sind in den vier Bauarten `off`, `on`, `preview` ohne und mit `VITE_PLAN_ADVICE` grün. Das ist eine Eigenprüfung, keine Abnahme.
