# Gegenprüfung: Dauer und Eignung vor dem Test

Stand `cloud/b-testvorbereitung` f6ac427c, 23.12.2026. Unbeteiligte KI-Sitzung, keine Freigabe durch eine Fachperson.

**Ergebnis: Dauer und Eignung stimmen mit den eigenen Anleitungen überein. Vor der Übernahme zu beheben sind Punkt 1 und die eingecheckten Baudateien (`dist_v91`).**

## Geprüft

- Alle 130 Zeitangaben gegen die deutsche Anleitung und Vorschrift gelesen und die Summen nachgerechnet: keine falsche Zahl. Die 32 Tests ohne Angabe nennen tatsächlich keine verwertbare Gesamtzeit.
- Alle 25 Eignungsangaben gegen die in der Tabelle genannte Fundstelle gelesen: gedeckt. Altersgrenzen werden keine behauptet. Ein Suchlauf über alle Anleitungen fand keinen weiteren Ausschluss wie «nicht am selben Tag» oder «nur für Erfahrene».
- Neun Tests am Bildschirm, deutsch und englisch: Es erscheint, was in den Daten steht. Ohne Angabe fehlt die Zeile.
- 59 Prüffälle in drei Dateien bestanden, Typprüfung und sieben Sprachdateien ohne Befund. Die ganze Suite lief nicht. Die sechs übrigen Sprachen habe ich nicht am Bildschirm gelesen.

## Befunde

1. **Schutzhinweis fehlt bei drei körperlichen Tests.** `hr_drift_test` (60 min Dauerlauf), `submax_efficiency_bike` (25 min) und `vt1_talk_test` zeigen nur «Geht nach seiner Anleitung nicht an die Leistungsgrenze». Der Hinweis zu Fieber, Infekt, Herzleiden und Schwangerschaft fehlt. Unter «Eignung» kann das als Entwarnung gelesen werden. Vorschlag: den Hinweis bei allen Tests ausser den zwei Reaktionstests zeigen (`suitabilityLines` in `PreparationPanel.tsx`).
2. **Klein: maximale Tests ohne Aufwärmen.** Bei 28 Tests nennt die Anleitung kein Aufwärmen, darunter Judo- und Ringer-Fitnesstest und der Schlagtest über 3 Minuten. Dort steht «Etwa 3 min». Das folgt der Anleitung, wirkt aber zu kurz. Vorschlag: «Aufwärmen nicht enthalten: Die Anleitung nennt keines.» Die Lücke liegt in den Anleitungen selbst.
3. **Klein: «etwa» statt «mindestens».** Beim Herzfrequenz-Drift verlangt die Anleitung «mindestens 60 Minuten»; angezeigt wird «Etwa 60 min».
4. **Klein: Critical Power.** «Etwa 22 min + Erholung dazwischen»: Die 3, 7 und 12 Minuten sind in der Anleitung ein Beispiel. Die Erholung kann länger dauern als der Test; ihre Länge nennt die Anleitung nicht.
