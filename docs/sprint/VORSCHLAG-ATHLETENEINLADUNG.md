# Vorschlag: Athleten mit eigenem Konto einladen

**Vom Betreiber genehmigt am 22.12.2026, nicht gebaut.** Umsetzung erst nach Abnahme der betroffenen Abgleich- und
Kontotrennungsfunktionen ([Entscheid](../masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md)).

## Lage

- In der Datenbank liegen `athlete_invitations` und `coach_athlete_links` samt Zugriffsregeln schon bereit. Es fehlen die beiden
  Serverfunktionen (Einladung erstellen, annehmen) und jeder Weg in der Oberfläche.
- «Plan zuweisen», Rückmeldungen und Freigaben setzen eine aktive Verknüpfung voraus. Neue Trainer kommen dort heute nicht hin.
- Einladungen ins **Trainerteam** gibt es bereits (Link, 14 Tage gültig, Abgleich über einen Prüfwert). Dieses Muster lässt sich übernehmen.

## Empfehlung

1. Der Trainer öffnet einen Athleten und wählt «Einladen». Es entsteht ein Link, den er selbst verschickt. KYDON verschickt keine E-Mail.
2. Der Link gilt 14 Tage und einmal. Gespeichert wird nur sein Prüfwert.
3. Der Athlet öffnet den Link, meldet sich an oder registriert sich und sieht **vor** der Zusage, wer einlädt und was geteilt wird.
4. Mit der Zusage entsteht nur die **Verknüpfung**: Pläne empfangen, Rückmeldung geben. Mehr nicht.
5. Ergebnisse, Tagebuch und Gesundheitsangaben teilt der Athlet einzeln über die vorhandenen Freigaben. Vorgabe ist «nicht geteilt».
6. Beide Seiten können jederzeit trennen. Das wirkt sofort; bereits angenommene Pläne bleiben beim Athleten.
7. Die Messungen, die der Trainer erfasst hat, bleiben beim Trainer. Der Athlet kann eine Kopie übernehmen; zusammengeführt wird nichts
   automatisch.
8. Minderjährige: vorerst keine Einladung unter 16 Jahren, bis die Zustimmung der Sorgeberechtigten rechtlich geklärt ist.

## Alternative

Planlink ohne Konto: Der Trainer teilt nur einen Plan als Link oder Code. Schneller fertig, aber ohne Rückmeldung und ohne Übersicht, wer den
Plan nutzt. Als Zwischenschritt möglich, ersetzt die Verknüpfung nicht.

## Folgen

| Bereich | Folge |
|---|---|
| Server | Zwei Funktionen nach dem Muster der Teameinladung, eine Migration, Prüfung mit zwei Konten am lokalen Stack |
| Platzzählung | Unverändert: gezählt wird weiter, wen der Trainer misst, nicht wer verknüpft ist |
| Recht | Datenschutzerklärung um die Verknüpfung ergänzen, vor der Veröffentlichung prüfen lassen |
| Reihenfolge | Erst nach Abschluss der Abgleichfehler, weil beide dieselben Kontogrenzen berühren |

## Zu entscheiden

Weg nach der Empfehlung bauen: ja oder nein? Altersgrenze 16 bis zur rechtlichen Klärung: einverstanden?
