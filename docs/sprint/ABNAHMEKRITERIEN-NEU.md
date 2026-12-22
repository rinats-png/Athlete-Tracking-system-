# Abnahmekriterien vor dem Bau: Vergleichsgruppen und Einladung

Festgelegt am 22.12.2026 von der Sitzung «Unabhängige Abnahme», bevor ein Stand zur Prüfung vorliegt. Grundlage ist der Wortlaut in
[06-BETREIBERENTSCHEIDUNGEN-1900.md](../masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md), Ziffern 1, 4 und 5. Massstab und Kürzel (N, O)
wie in [ABNAHME-PAKETE.md](ABNAHME-PAKETE.md) Abschnitt 1. Änderungen an dieser Liste nach Beginn der Prüfung werden hier mit Datum vermerkt.
Kein Kriterium gilt als erfüllt, solange der zugehörige Prüffall nicht bei absichtlich eingebautem Fehler rot wird.

## A15 Abgestufte Darstellung der Vergleichsgruppen (N, O)

| Nr. | Kriterium | Nachweis |
|---|---|---|
| V1 | Die Grenzen gelten exakt: 29/30, 49/50, 119/120, 199/200, 399/400 | je Grenze beide Seiten, reine Funktion und Oberfläche |
| V2 | Unter 30: nur persönlicher Vergleich, kein Gruppenwert, auch nicht in Tooltip, Bericht, Export oder für Bildschirmleser | n = 1, 29 |
| V3 | 30 bis 49: Orientierungswert mit sichtbarem Hinweis auf die kleine Stichprobe; keine Note, keine Ampelfarbe, kein Rang, kein Perzentil, keine Prozentangabe zum Rang | n = 30, 49; Text und Farbe je hell und dunkel |
| V4 | 50 bis 119: Median und relative Abweichung, keine Stufe, kein Perzentil | n = 50, 119 |
| V5 | 120 bis 199: Quartile und grobe Einstufung; P10, P90, P5, P95 erscheinen nicht, auch nicht zwischen den Stützstellen gerechnet | n = 120, 199 |
| V6 | 200 bis 399 zusätzlich P10 und P90; ab 400 zusätzlich P5 und P95. Ausserhalb der äussersten erlaubten Stützstelle steht nur «unter» oder «über» | n = 200, 399, 400 |
| V7 | Es zählt die Zahl **unabhängiger Personen** der angezeigten Untergruppe, nicht Einträge, Versuche, Beobachtungen oder die Gesamtzahl der Studie | Quelle mit 1000 Einträgen von 45 Personen verhält sich wie n = 45; Untergruppe 25 in einer Studie mit 400 wie n = 25 |
| V8 | Kniebeuge, Bankdrücken und Kreuzheben aus Wettkampfeinträgen tragen keine Einstufung mehr, auch nicht bei schon gespeicherten Ergebnissen | alter Bestand mit gespeicherter Einstufung |
| V9 | Unbekannte Gruppengrösse: kein Fremdvergleich, ausser die Quelle belegt eine Untergrenze; dann gilt die Untergrenze | n fehlt, n = null, «mindestens 60» |
| V10 | Keine Zusammenlegung über Sportart, Geschlecht, Niveau oder Protokoll, um eine Grenze zu erreichen | zwei Gruppen mit 24 und 25, die sich in einem Merkmal unterscheiden, bleiben beide unter 30 |
| V11 | Die Grösse ersetzt keine andere Sperre: Alter, Messverfahren, Protokollabweichung, Lizenz- und Prüfstatus sperren auch bei n ≥ 400 | je Sperre ein Gegenbeispiel mit n = 1000 |
| V12 | Mittelwert mit Standardabweichung wird nirgends in ein Perzentil umgerechnet | Quelle nur mit Mittelwert und SD, n = 500 |
| V13 | Eine einzige Regel im Code; Ergebnis, Verlauf, Profil, Bericht, Gruppe, Netzdiagramm, Export, Fragen an KYDON und Zielwert zeigen dieselbe Stufe | derselbe Datensatz an jeder Stelle |
| V14 | Auch der Vergleich innerhalb der eigenen Gruppe des Trainers und mit der KYDON-Vergleichsgruppe hält die Grenzen ein oder ist ausdrücklich davon ausgenommen | **Klärung nötig**, siehe unten |
| V15 | Texte in 8 Sprachen, 320 px, hell und dunkel, ohne Netz, axe ohne Befund; Firefox und WebKit | O1 bis O6 |
| V16 | Ohne passende Gruppe bleibt die persönliche Auswertung vollständig | Test ohne Referenz |

**Klärung vor der Abnahme:** Der Wortlaut spricht von «unabhängigen Personen». Ob die Rangliste innerhalb eines Trainerteams (oft unter 30 Personen)
eine Vergleichsgruppe in diesem Sinn ist, steht dort nicht. Bis zur Antwort prüfe ich nur, dass sie nicht als wissenschaftlicher Vergleich
erscheint.

## A16 Athleteneinladung (N, O und lokaler Stack mit zwei Konten)

Gebaut wird erst nach der Abnahme von Abgleich und Kontotrennung. Ein nachgebildeter Server genügt für E1 bis E13 **nicht**.

| Nr. | Kriterium | Nachweis |
|---|---|---|
| E1 | Der Link wirkt genau einmal, auch wenn zwei Konten ihn gleichzeitig annehmen | zwei gleichzeitige Annahmen: genau eine Verknüpfung |
| E2 | 14 Tage: kurz vor Ablauf gültig, danach nicht; es zählt die Uhr des Servers | Ablauf eine Sekunde davor und danach; falsch gestellte Geräteuhr |
| E3 | In der Datenbank steht nur der Prüfwert, nie das Geheimnis; es erscheint auch nicht in Protokollen, Fehlermeldungen oder Auswertungen | Tabelle, Protokolle und Netzverkehr durchsuchen |
| E4 | Ungültiger, abgelaufener und verbrauchter Link führen zu Meldungen, die nichts über Trainer oder Athlet verraten | drei Fälle, ohne und mit Anmeldung |
| E5 | Vor der Zusage steht da, wer einlädt und was geteilt wird. Ohne Zusage entsteht nichts | Abbruch auf jeder Seite, Neuladen, Zurück |
| E6 | Nach der Zusage ist nur die Verknüpfung da. Ergebnisse, Tagebuch, Gesundheitsangaben und Puls sind nicht geteilt | Zugriff mit dem Konto des Trainers direkt gegen die Datenbank, nicht nur in der Oberfläche |
| E7 | Jede Freigabe einzeln, widerrufbar; der Widerruf wirkt beim nächsten Zugriff und entfernt Kopien beim Trainer nach der geltenden Regel | je Bereich erteilen, lesen, widerrufen, lesen |
| E8 | Beide Seiten können jederzeit trennen; danach liest keine Seite mehr Daten der anderen. Angenommene Pläne bleiben beim Athleten, eigene Messungen beim Trainer | Trennen durch jede Seite, auch wenn die andere ohne Netz ist |
| E9 | Unter 16 Jahren keine Einladung: beim Erstellen und beim Annehmen auf dem Server geprüft; unbekanntes Alter gilt nicht als erfüllt | 15 Jahre 364 Tage, 16. Geburtstag, 29. Februar, fehlendes Geburtsdatum, direkter Aufruf der Serverfunktion |
| E10 | Fremde können weder Einladungen lesen, erraten, für andere Athleten erstellen noch annehmen; viele Versuche werden gebremst | drittes Konto, direkte Aufrufe |
| E11 | Kein Trainer nimmt seine eigene Einladung an; bereits Verknüpfte erhalten keine zweite Verknüpfung | je ein Fall |
| E12 | Kontowechsel auf demselben Gerät: Der Link landet beim gerade angemeldeten Konto und erst nach dessen Zusage; Bestand anderer Konten bleibt getrennt | Konto A angemeldet, Link für B, wechseln |
| E13 | Zusammengeführt wird nichts von selbst; vorhandene Messungen beider Seiten bleiben unverändert | Bestand vorher und nachher Byte für Byte |
| E14 | Neue oder geänderte Tabellen mit RLS in derselben Migration; `npm run security` grün; Kontolöschung entfernt Einladungen und Verknüpfungen | Migration, Löschung beider Konten |
| E15 | KYDON verschickt keine Nachricht | Netzverkehr |
| E16 | Texte in 8 Sprachen, 320 px, hell und dunkel, Tastatur, axe; ohne Netz eine klare Meldung statt eines Fehlers; Firefox und WebKit | O1 bis O6 |

**Vorab gesehen (kein Mangel, zu beachten):** Die vorhandene Tabelle `athlete_invitations` verlangt eine E-Mail-Adresse (`email not null`). Der
genehmigte Weg kommt ohne aus; eine Adresse nur für die Tabelle zu erfassen, wäre unnötige Datenerhebung.
Die Zugriffsregel `invitations_manage_own` erlaubt Trainern ausserdem, Einladungen direkt in die Tabelle zu schreiben. Altersgrenze, Gültigkeit und
Einmaligkeit müssten dort ebenfalls greifen, sonst lässt sich die Serverfunktion umgehen (E9, E10).
