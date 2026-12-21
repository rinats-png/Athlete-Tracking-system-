# F3 · Prüfung der Verwerfung ec553c872134

Stand: 21.12.2026 · Quelle: `tools/motion-validation/zaehlabweichung/belege.json` (Fall F3) · Grundlage Datei: `GB_S01_R08.mp4` (Manifest B-mydeadlift)

## Gate-Entscheidung

Die Datei wurde über `Testsperre.freigeben` mit dem Manifest-Eintrag geprüft: Gruppe **entwicklung** (Person S01, 131 Entwicklungseinträge laut Gate-Zählung). Testdaten (S04/S07) wurden nicht geöffnet. Der Freigabeeintrag steht in einem Probenprotokoll (`/tmp/claude-0/s/383411853308/scratchpad/protokoll-probe.jsonl`), nicht im Produktivprotokoll.

**Ehrliche Einschränkung:** Das Ergebnisdokument der Zählung wurde für diese Notiz in einem Probelauf direkt gelesen, nicht über das Gate. Es enthielt nur Zählwerte der Entwicklungsdatei; die Befunde unten stammen aus `belege.json`. Das Muster wird in der Restarbeit nicht wiederholt.

## Befund aus den belegten Messwerten

| Größe | Wert |
|---|---|
| Versionen | S0 (1.0.0): 1 Wiederholung, 148°, Ereignis 5,1 s · S4 (1.3.0): 0 Wiederholungen |
| Verwerfung (Segmentprüfung des Skelettmoduls) | 153 Ereignisse, Punkte: rechte Schulter 100, rechtes Knie 100, rechte Hüfte 78, rechter Ellbogen 75, linkes Knie 23, linke Hüfte 5 |
| Fehlende Knie-Punkte im Zyklusfenster | vorher 1, nachher 97 Bilder |
| Koordinaten | unverändert (Verwerfung setzt nur die Sichtbarkeit auf 0) |

## Bewertung

- **Dokumentiert:** welche Prüfung verworfen hat (Segmentprüfung), mit welchen Zahlen (Punkte und Anzahl Bilder) und dass der Zyklus dadurch nicht entsteht.
- **Nicht objektiv begründet:** die Belege sagen selbst, ob die Segmentprüfung bei dieser Aufnahme falsch verwirft oder die Erkennung falsch liegt, sei **nicht geprüft**; es fehlen Bilder und eine Sichtprüfung. Die Schwelle der Segmentprüfung wurde im Rahmen dieser Prüfung nicht gegen Entwicklungsdaten geprüft.
- Daraus folgt nach Auftrag: **Verwerfung nicht geändert.** Das Video bleibt verworfen; die Begründung gilt als **unvollständig belegt**.

## Befund

Die Verwerfung ist technisch nachvollziehbar, aber fachlich nicht abgesichert. Eine Sichtprüfung des Videos (nur technisch: Pose, Segmente, Zählung) steht aus. Eine Änderung der Verwerfung erfordert entweder einen belegten Fehler der Segmentprüfung oder eine Sichtprüfung, die die Erkennung widerlegt.
