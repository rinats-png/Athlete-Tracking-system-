# Früher verfälschte Vorlagen und Zuweisungen erkennen

Der frühere Export (bis Commit `a4ddfdd`) ließ aus Bibliotheksplänen die
Ausdauerteile weg, machte aus «30 s», «20 m» oder «8–10» eine
Wiederholungszahl und verlor Pause und RPE.

## Erkennung

`src/domain/planSuspect.ts` vergleicht eine Plandatei mit der Bibliothek in
allen acht Sprachen:

- Ausdauerteil fehlt: jede Bibliothekseinheit mit diesem Titel hat Ausdauer.
- Dosis verfälscht: die Zahl entsteht nur durch Abschneiden der
  Bibliotheksangabe; keine Fassung dieser Übung nennt die Zahl selbst.

Geprüft werden nur Dateien der Fassung 1; Fassung 2 verliert nichts.
Nicht erkannt werden umbenannte Einheiten oder Übungen, «AMRAP» (wurde leer)
und bereits laufende Blöcke, die aus einer verfälschten Datei entstanden sind. Gelöscht, gesperrt
oder umgeschrieben wird nichts.

## Wo der Hinweis steht

| Ort | Stand |
|---|---|
| Vorlagenliste, je gewählter Version | gebaut |
| Trainer vor dem Zuweisen (aktiver Block) | gebaut |
| Athlet im Angebot | gebaut |
| Trainer in der Liste offener Zuweisungen | offen |

## Offene Zuweisungen in der Trainerliste (Entwurf)

Die Liste liest die Nutzlast nicht (`COLUMNS` in
`src/lib/supabase/planAssign.ts`). Weg:

1. In `fetchCoachAssignments` für `offered` und `accepted` zusätzlich
   `payload` lesen. Die Zeile gehört dem Trainer; an RLS ändert sich nichts.
2. In `AssignScreen` je Eintrag `<PlanSuspectNote plan={a.payload} …/>`.
3. Der Trainer zieht zurück (Knopf vorhanden) und weist neu zu. Bei
   angenommenen Plänen vorher mit dem Athleten sprechen: erfasste Sätze
   bleiben erhalten.

Ein Datumsschnitt oder ein Vergleich nur über den Plannamen taugt nicht: der
Tag der Auslieferung steht nicht fest, und verlustfrei zugewiesene
Bibliothekspläne tragen denselben Namen.
