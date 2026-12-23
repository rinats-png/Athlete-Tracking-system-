# Auftrag des Betreibers, 23.12.2026, 17:45: Lang laufende Hintergrundaufgaben

Auftrag im Wortlaut (gekürzt um die Anrede):

> Prüfe sofort: Zeitpunkt seiner letzten tatsächlichen produktiven Aktivität; letzte Codeänderungen, Commits und
> Werkzeugaufrufe; aktuelle Aufgabe und konkret erzielten Fortschritt; CPU-, Speicher- und Tokenverbrauch, soweit
> messbar; Warteschleifen, blockierte Prozesse und wiederholte Prüfläufe; Überschneidungen mit anderen Agenten und
> Cloud-Sitzungen; ob sein ursprünglicher Auftrag bereits anderweitig erledigt wurde.
>
> Prüfe gleichzeitig sämtliche anderen Hintergrundaufgaben und Cloud-Sitzungen auf dieselben Probleme.
>
> Falls ein Agent festhängt oder redundant arbeitet, sichere zuerst seinen vollständigen Arbeitsstand, beende ihn
> kontrolliert und übergib offene Aufgaben an einen frischen Agenten mit kompaktem Kontext.
>
> Produktive Langläufer mit nachweisbarem Fortschritt weiterlaufen lassen.
>
> Führe dauerhaft eine Fortschrittsüberwachung ein. Bei 20 Minuten ohne nachweisbaren Fortschritt den Zustand
> untersuchen. Keine automatischen Abbrüche allein aufgrund der Laufzeit.
>
> Alle übrigen produktiven Arbeiten parallel fortsetzen.

## So ist es umgesetzt

- **Fortschritt** heisst: Commit, geänderte Datei oder wachsende Ausgabe eines Prüflaufs. Ein Werkzeugaufruf allein
  genügt nicht.
- **Örtliche Wache** im Arbeitsverzeichnis der koordinierenden Sitzung: prüft alle zwei Minuten, meldet nach 20 Minuten
  Stillstand und erinnert alle 20 Minuten an die Durchsicht der Cloud-Sitzungen. Sie bricht nichts ab.
- **Stündlicher Zeitplan** «KYDON Fortschrittswache» als Rückfall, weil die örtliche Wache einen Neustart der Maschine
  nicht überlebt.
- **Langläufer** sichern ihren Stand alle 20 bis 30 Minuten auf einem Zweig. Ein abgeschlossener Abschnitt ist die
  Stelle für den Wechsel auf einen frischen Agenten; Übergabe höchstens zwei Seiten.
- **Prüfläufe** auf überholtem Stand werden nach Sicherung der Ergebnisse beendet, nicht wiederholt.
