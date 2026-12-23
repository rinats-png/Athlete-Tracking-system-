# Gegenproben: absichtlich eingebaute Fehler

Nur für Messungen in einem eigenen Arbeitsordner, **nie einmischen**. Grundstand `505c37fa`:
`git apply tests/gegenproben/A.patch`, bauen ist für `tests/sync-zufall.spec.ts` nicht nötig (Kern ohne Browser).
Ein guter Wächter wird bei jedem Fehler rot. Letzte Spalte: gemessen mit `sync-zufall` auf dem Grundstand
(in Klammern die Läufe).

| Patch | Datei | Was geändert | Erwartete Wirkung | Wächter damals |
|---|---|---|---|---|
| `A.patch` | `src/domain/syncSeries.ts` | leere Fassung gilt als gelöscht: Löschen ohne Marke | Fehlt ein Eintrag hier ohne Löschmarke, wird er im Konto gelöscht statt behalten | unbemerkt (120) |
| `B.patch` | `src/domain/syncSeries.ts` | Zeile überschreiben statt fragen (Zeitreihen) | Zwei Fassungen desselben Eintrags: die eigene gilt still, statt zu fragen | bemerkt |
| `C.patch` | `src/lib/supabase/sync.ts` | Dokument: hiesige Fassung gilt immer | Beide Seiten haben das Dokument geändert: die hiesige gilt still, statt zusammenzuführen | bemerkt |
| `D.patch` | `src/domain/syncSeries.ts` | fremde Zeile still übernehmen | Die fremde Zeile ersetzt die eigene still, statt zu fragen | unbemerkt (120), von Einzelfällen und Y1 gefunden |
| `E.patch` | `src/lib/supabase/sync.ts` | ok trotz Fragen | Meldet «abgeglichen», obwohl Fragen offen sind | bemerkt |
| `F.patch` | `src/domain/syncSeries.ts` | halfway wirkungslos | Die Behandlung halb gesendeter Läufe entfällt | bemerkt |
| `G.patch` | `src/domain/syncSeries.ts` | recalled wirkungslos | Eigene, zurückgenommene Zeilen werden nicht mehr erkannt | bemerkt |
| `H.patch` | `src/domain/syncSeries.ts` | offene Frage ohne eigene Zeile | Offene Frage ohne eigene Zeile wird nicht mehr erkannt | bemerkt |
| `I.patch` | `src/lib/supabase/sync.ts` | unlesbar: Zeilen nicht abgleichen | Bei unlesbarem Dokument bleiben auch die Zeilen unabgeglichen | unbemerkt (120) |
| `J.patch` | `src/lib/supabase/sync.ts` | Widerruf bei offener Frage schreibt alte Fassung | Widerruf bei offener Frage schreibt die alte Fassung zurück | unbemerkt (120) |
| `K.patch` | `src/lib/supabase/sync.ts` | Person: Löschung ohne Rückfrage | Eine Person gilt als gelöscht, ohne dass Dokument und Zeilen gelesen sind | unbemerkt (40) |
| `L.patch` | `src/lib/supabase/sync.ts` | Profiländerung wird nie gesendet | Geänderte Profile werden nie gesendet | bemerkt |
