# Prüfung: Ruhetag (Betreiberentscheidung Nr. 30)

Stand 23. Dezember 2026, geprüft auf `cloud/b-ruhetag-2` @ `0d355134` (Paket gegen basis-8, `0027ec56`).
Unabhängige Prüfung, kein Produktcode geändert. **Keine Abnahme**: Der Abgleich lief nur gegen einen nachgebauten Server.

## Urteil

- **Übernahme in den Sammelzweig: ja.** Kein offener Befund verfälscht eine Last oder überträgt etwas an Trainer.
- **Auslieferung: nein, wegen der Schemastufen.** Der Bestand springt von 52 auf 55. Zuerst gehören 52→53 (Einwilligungen) und 53→54 («Beides») davor, die Ruhetag-Stufe wird 54→55. Ein Gerät, das vorher auf 55 kommt, durchläuft 53 und 54 nie. Vor Auslieferung ausserdem Befund 1 beheben.

## Offene Befunde

| Nr. | Schwere | Befund | Kleinste Lösung |
|---|---|---|---|
| S | hoch, sperrt die Auslieferung | Schema 52→55, Stufen 53 und 54 fehlen. Der Prüffall zur Kette ist zu Recht rot. | Stufen davorsetzen, Ruhetag auf 54→55 |
| 1 | mittel, vor Auslieferung | Neu durch dieses Paket: Eine unbekannte Wochenlast geht als `week: -1` (und `load: -1`) an den Formulierungsdienst. Der Zahlenwächter lässt «Deine Wochenlast lag bei −1 AU» durch (nachgerechnet), und der Schalter dafür steht in `netlify.toml` auf an. Die feste Vorlage sagt richtig «unbekannt». Ob das Sprachmodell den Satz wirklich schreibt, ist nicht geprüft. | Werte unter 0 vor dem Senden weglassen, oder ein eigener Fakt «Last unbekannt» ohne Zahl |
| 2 | niedrig, behoben in `6f1551cc` | Ruhetage, die älter als 92 Tage sind, fehlen in «Eingetragene Ruhetage» ohne Hinweis. Über die Wahl des alten Zeitraums lassen sie sich zurücknehmen (200 Tage alt: geht, auch nach Neuladen), der Text sagt das nicht. | Zusatz «der letzten 92 Tage; ältere über Von/Bis» |
| 3 | niedrig | Nach Bestätigen, Rückgängig und Zurücknehmen fällt der Tastaturfokus auf die Seite zurück. Die Bedienung geht weiter, Vorleseprogramme verlieren die Stelle. | Fokus auf die Liste setzen |
| 4 | niedrig | Eine laufende, noch nicht gesicherte Einheit von gestern sperrt den Tag nicht. Nach dem Sichern zählt das Training (aus dem Code). | Tag der laufenden Einheit in `busy` aufnehmen |
| 5 | niedrig | Kein frühestes Datum: 1990 und das Jahr 0001 sind wählbar, also auch Tage vor Kontobeginn. Die Summen reichen nur 90 Tage zurück. | Untergrenze oder bewusst so lassen |
| 6 | niedrig | Die Legende «Strich: Woche ohne belegten Tag» stimmt nicht für Wochen mit Ruhetag und einer Einheit ohne RPE. | «Strich: Last unbekannt» |
| 7 | zur Kenntnis | Trägt ein zweites Gerät am selben Tag ein Gewicht ein, bevor das erste «Rückgängig» tippt, entsteht eine Rückfrage. Bis zur Antwort bleibt der Ruhetag dort und auf dem Server stehen. Es geht nichts still verloren. | keine |
| 8 | zur Kenntnis | Schreibt eine Fassung ohne das Feld einen Tag zurück, geht `loadZero` ohne Rückfrage verloren. Aus der bekannten 0 wird «unbekannt», nie eine falsche 0. Bei der ausgelieferten Fassung 42 kann laut Prüffall auch der Ruhetag am Server verloren gehen (hier nicht gelaufen). Steht in `docs/offen.md`. | Entscheid Nr. 3 |

## Antworten auf die Fragen

**Rechnung.** 4000 Zufallstagebücher in je drei Zeitzonen, 208 000 Vergleiche je Lauf gegen eine eigene Rechnung: 7, 28 und 90 Tage, Woche, Vorwoche, Monotonie, Strain, ACWR, Sprunghinweis, Cockpit, Rückblick, Montagsbrief, Wochenziel, Balkenwochen, Trainerbericht, Wirkungsreihe, Bereitschaft. **0 Abweichungen.** Kein leerer Tag und keine Einheit ohne RPE zählt als 0. Vor der Korrektur waren 382 von 16 000 Zieldifferenzen und ein Montagsbrief falsch; am Bildschirm steht jetzt «Last: unbekannt, dein Ziel sind 900 AU».

**Teilsummen.** Belastung, Woche, Montagsbrief, Cockpit und Tagebuch nennen die belegten Tage; fehlende RPE werden gezählt. «x von 7» stimmt in der Rechnung und am Bildschirm (Montagsbrief und Belastung, 8 Sprachen, 320 px, nichts ragt hinaus). Ein Urteil aus einer Teilsumme gibt es nur beim Sprunghinweis, dort als «mindestens» und nur mit vollständigen Vorwochen.

**Sammelbestätigung.** Nichts ist vorausgewählt. Heute, Zukunft und mehr als 92 Tage sind gesperrt, ebenso Tage mit Einheit oder Training.

- *Zurücknehmen:* wirkt je Tag, auch nach Neuladen und bei Tagen mit Training. Ein leerer Tag ist danach wieder wählbar und undokumentiert. Ein Tag mit Einheit oder Aktivität bleibt Trainingstag, die Einheit bleibt erhalten.
- *Athletenwechsel:* Der frühere Verdacht ist am Bildschirm **widerlegt**. Bei offenem Tagebuch gewechselt, bleibt kein «Rückgängig» stehen, und beide Bestände sind unverändert.
- *Mitternacht:* Liste vor 0 Uhr geöffnet, danach getippt: Es werden genau die angezeigten Tage eingetragen. Geprüft auch über beide Zeitumstellungen, die doppelte Stunde und eine Umstellung um Mitternacht (Santiago). Wird die Uhr zurückgestellt, kann der dann laufende Tag als Ruhetag eingetragen sein; «Rückgängig» wirkt.

**Trainer.** Ruhetag und `loadZero` gingen im Netzverkehr nur an `push_series`, also in die eigenen Zeilen. Die Check-in-Freigabe enthält beide Felder nicht. Der Entwurf zur Trainerfreigabe ist nicht gebaut.

**Schema.** Bestände der Fassungen 42, 48 und 50 bis 54 kommen auf 55, ohne Verlust und ohne erfundenen Ruhetag. 56 wird als neuer erkannt und nicht gelesen. Fassung 52 hält Zeilen aus 55 zurück und lässt sie auf dem Server unverändert; ein lokaler Bestand 55 bleibt dort unangetastet. Die Ausgabedatei trägt beide Felder.

**Texte.** 8 Sprachen vollständig, kein medizinischer Inhalt in den neuen Texten.

## Läufe (Bau aus `0d355134`, ein Arbeiter)

| Lauf | Ergebnis |
|---|---|
| Betroffene Prüffälle, preview | 481 grün, 1 rot (Schemakette, beabsichtigt) |
| Ruhetag und Mitternacht, off | 48 grün, 5 übersprungen (Altfassung 42, braucht einen eigenen Bau) |
| Eigene Bildschirmfälle, preview | 22 grün |
| Fassung 52 gegen Bestand und Zeilen aus 55 | 1 grün |
| Typprüfung, Sprachprüfung (7), `npm run security` | ohne Fehler |

**Nachfolger `6f1551cc`:** Unterschied gelesen; Typprüfung, Sprachprüfung und Rechnung dort ohne Fehler, Bildschirmfälle nicht gelaufen. Er ändert nur Texte, Formelregister und Prüffälle; das Urteil gilt auch dort. Die Erwartungen N8 (ein 0-Tag braucht einen erklärten Ruhetag) und D-73 (leerer Bestand ist unbekannt) sind richtig. Befund 2 ist dort behoben.

## Nicht geprüft

- Echter Server, echte Konten, zwei echte Geräte; echte Vorleseprogramme
- Einspielen einer Ausgabedatei am Bildschirm (nur das Lesen des Bestands)
- Ausgelieferte Fassung 42 am Bildschirm
- Antwort des Sprachmodells (Befund 1)
- Zusammenspiel mit dem korrigierten Abgleich und den Stufen 53 und 54
- Auflösen der Rückfrage aus Nr. 7
