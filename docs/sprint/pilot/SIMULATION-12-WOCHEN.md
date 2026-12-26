# 12-Wochen-Simulation mit 120 erfundenen Personas

Stand: 26.12.2026.

**Das ist eine Simulation, keine Prüfung durch Menschen.** Personas, Werte und Verhalten sind erfunden und gewürfelt. Belegt wird nur, dass die Fachlogik (`src/domain`) an diesen Daten ihre Zusagen hält. Nicht belegt: Verständlichkeit, Bedienung, Sprachen, Barrierefreiheit, Geräte, Trainingswirkung, Messfehler am Menschen. Die Kampagne mit KI-Rollen an der Oberfläche ([KAMPAGNE-120.md](KAMPAGNE-120.md)) bleibt **nicht gestartet**; auch sie wäre keine Nutzerforschung.

## Aufruf

```bash
KYDON_NO_SERVER=1 npx playwright test tests/personas-12wochen.spec.ts --project=phone
# optional Zählungen als Datei: PERSONA_PROTOKOLL=/pfad/protokoll.json
```

Ohne Netz, ohne Browser, ohne Bau; rund 15 Sekunden.

## Aufbau

- `tests/personas/personas.ts`: 120 Personas. Rolle, Sportart, Alter, Sprache, Erfahrung, Barriere aus der Kampagnen-Matrix; der Rest aus festem Startwert (`SEED`). 80 Athleten, 40 Coaches mit zusammen 240 weiteren erfundenen Athleten.
- Je Athlet 12 Wochen ab 04.01.2027: Tagebuch mit Lücken, ein Test wöchentlich und bis zu zwei 14-täglich (ab Woche 8 stabil, besser oder schlechter), bei einem Teil ein Bibliotheksplan mit Sätzen, Rückmeldung, Schmerz, Pause, Widerruf.
- `tests/personas-12wochen.spec.ts` prüft vier Zusagen: keine Laststeigerung aus Einzelwert; Schutzsperren (Schmerz, unter 18, Entlastung, Pause, ungeprüfte Regel im Auslieferungsmodus, Widerruf); keine Aussage über Veränderung ohne Messfehler; keine Abstürze, keine NaN, Speicherformat verlustfrei.
- Nennt die Matrix eine Sportkategorie («running», «team» …), gilt deren erste Disziplin.

## Erster Lauf

360 Athleten-Verläufe, 8 305 Messungen, 10 042 Einheiten. **0 Verstösse** in allen vier Zusagen. Lagen, in denen eine Sperre greifen musste, kamen vor (u. a. 2 720 Hinweisanfragen nach Schmerz, 4 731 unter 18, 630 nach Pause, 72 Widerrufe).

Gegenprobe (Sperre absichtlich ausgebaut, danach zurückgesetzt): unter 18 → 522 Verstösse; Schmerz- und Rücknahmesperre → 367; Grenze des Messfehlers verkleinert → 1 215. Die Schmerzsperre allein auszubauen fällt nicht auf, weil die Rücknahmesperre Schmerz ebenfalls abfängt.

## Befunde

Alle betreffen nur die Vorschau (`VITE_TRAINING_PLAN=preview`); im Auslieferungsmodus schweigen die ungeprüften Regeln.

1. **Doppelte Progression steigert nach einer einzigen Einheit** (so festgelegt; 2 255 Hinweise in der Simulation). Hat die Position keine oder nur eine Satzzahl, genügt ein einziger Satz. In den Bibliotheksplänen kommt das nicht vor. Als erwarteter Fehlschlag im Prüffall festgehalten. → fachliche Prüfung: reicht eine Einheit, braucht es mindestens zwei Sätze?
2. **Ohne Geburtsdatum gilt die Person als erwachsen** (`isMinor` liefert `false`): 78 Steigerungshinweise an Personas ohne Angabe. `domain/minor.ts` wertet Unbekanntes an anderer Stelle nicht als volljährig. → Entscheidung des Betreibers.

## Nicht abgedeckt

Trainer-Freigaben und Gruppenansichten, Bewertungstor und Planempfehlung, Abgleich/Konflikte, Kamera, Ernährung, Referenzvergleiche, Oberfläche und Texte.
