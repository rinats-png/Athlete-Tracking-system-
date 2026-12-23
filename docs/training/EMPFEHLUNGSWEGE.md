# Wege zu automatischen Trainingsempfehlungen

Stand 23. Dezember 2026, Zweig `cloud/b-methoden-regeln`. Grundlage: Betreiberentscheidung 08, Nr. 10: «Die 37 ungeprüften Trainingsregeln dürfen keine automatischen individuellen Trainingsempfehlungen erzeugen.»
Umgesetzt und geprüft durch dieselbe Sitzung; **eine unbeteiligte Gegenprüfung steht aus, nichts davon ist abgenommen.**

## Lösung

Die Auslieferung setzt `VITE_TRAINING_PLAN=preview` (`netlify.toml`). Dieser Schalter hält die Regeln dort also nicht zurück. Darum gibt es einen zweiten, engeren Schalter:

| `VITE_TRAINING_PLAN` | `VITE_PLAN_ADVICE` | Trainingsbereich | Automatische Empfehlungen aus ungeprüften Regeln |
|---|---|---|---|
| `preview` | fehlt oder anderer Wert (**Auslieferung**) | an | **aus** |
| `preview` | `preview` (Prüfbau) | an | an, als ungeprüft gekennzeichnet |
| `on` | beliebig | an | nur aus fachlich geprüften Regeln; derzeit gibt es keine |
| `off` oder fehlt | beliebig | gesperrt | aus |

- Aus ist die Vorgabe: Wird der Schalter vergessen, erscheint nichts. Ein Prüffall liest `netlify.toml` und wird rot, sobald der Schalter dort auftaucht.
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
| Vorschlag aus Rückmeldungen, den Plan anzupassen (Trainer und Athlet) | Grenzen der 37, Schwellen in `adaptation.ts` | **offen**, Umstellung in der Sitzung Wissenschaft 1; der Prüffall dazu ist bis dahin rot |
| «Schwerpunkt» in Auswertung und Bericht | `insights.ts` | **offen**, ebenda |

Absichtlich **nicht** abgeschaltet: der Hinweis «Technik vor Last» unter 18 Jahren. Er bremst nur und schlägt keine Last vor.

## Was bleibt, weil ein Mensch wählt

| Weg | Warum |
|---|---|
| Gespeicherte Pläne öffnen, durchführen, verschieben, abschliessen | Entscheid: Bestand bleibt bedienbar |
| Bibliotheksplan ansehen, übernehmen, einer Person zuweisen | Der Mensch wählt; der Plan ist fest und wird nicht auf die Person gerechnet. Die Kennzeichnung «ungeprüft» bleibt |
| Eigener Wunsch «leichter» oder «schwerer» | Der Mensch gibt Richtung und Grösse vor; die Regeln begrenzen nur |
| Uhrformate, Satzformen, freies Training | Werkzeuge ohne Vorschlag an die Person |
| Heute-Seite, Kalender, Erinnerungen, Verpflegung zum Training | Zeigen nur den gespeicherten Plan. Die Demo enthält keinen Trainingsblock |

## Grenzfälle, die der Betreiber kennen sollte

1. **Planvorlagen anpassen** (`fitTemplate`): Der Mensch wählt Vorlage, Tage und Geräte. Die App verteilt dann Einheiten aus Generatorregeln und lässt je nach Alter, Trainingsjahren und Sportart Einheiten weg. Diese Regeln gehören nicht zu den 37, sind aber ebenfalls ungeprüft. Nicht geändert. Bei strenger Lesart des Entscheids gehört auch das hinter den neuen Schalter.
2. **Entlastungswochen in Bibliotheksplänen** stammen aus den 37 Regeln. Sie stehen fest im Plan und hängen nicht von der Person ab.
3. **Prüfstand der 37:** 4 Regeln an der Quelle geprüft (TS11, TS22, TS23, TS27), 30 offen, 3 zurückgestellt; siehe [Prüfbericht](../training-engine-pruefung.md). «An der Quelle geprüft» ist keine fachliche Freigabe.

## Nachweis

`tests/empfehlungenAus.spec.ts` und ein Fall in `tests/doppelteProgression.spec.ts`, je im Bau wie die Auslieferung und im Prüfbau. Drei Bildschirmfälle waren vor der Änderung rot.
