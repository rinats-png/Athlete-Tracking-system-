# Übungsvorschläge

`vorschlaege.json`: 57 Übungen, die im Bestand fehlen, mit eigener Beschreibung. Entwurf (`DRAFT_UNREVIEWED`), von keinem Menschen geprüft, noch nicht in der App.

- **Quellen:** Fremde Sammlungen zeigen nur, dass es die Übung gibt (`anlass`). Texte und Bilder daraus sind nicht übernommen.
- **Übernahmeprüfung:** zweimal durch KI. Die erste fand 7 deutliche und 11 mögliche Fälle, die zweite noch 2 mögliche; alle wurden neu geschrieben. Das Feld
  `uebernahmepruefung` nennt den Stand je Übung. Vier Übungen konnten mit keiner fremden Anleitung verglichen werden, 13 nur mit knappen Auszügen.
  Nach der zweiten Prüfung neu geschriebene Texte wurden nicht noch einmal verglichen.
- **Vor dem Einbau nötig:** Fachprüfung (vor allem Nacken, Würfe, Fallschule), Übersetzungen, Regressionen und Progressionen, Bilder.
- **Achtung Ersatzvorschläge:** `substitutes()` in `src/domain/library.ts` wählt nach Bewegungsmuster. Drills mit dem Muster `ACCESSORY_ISOLATION` könnten sonst für
  gewöhnliche Zusatzübungen vorgeschlagen werden.
