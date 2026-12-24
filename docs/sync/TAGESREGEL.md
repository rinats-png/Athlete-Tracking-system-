# Die Tagesregel

Stand: 23. Dezember 2026, Zweig `cloud/p0-a2-einbau`. **Durchgerechnet und in den Abgleich eingebaut, aber nicht abgenommen.** Grundlage sind die Regeln T1 bis T5 der Architekturprüfung (`cloud/s-architektur`).

**Noch nicht einspielen:** Der Fund TR1 der Fremdprüfung (Widerruf) ist behoben, siehe unten, aber noch nicht von ihr nachgeprüft. Die reinen Regeln tragen nach der Fremdprüfung.

## Worum es geht

Einen Tag im Tagebuch gibt es genau einmal, aber mehrere Geräte legen ihn an und ändern ihn, bevor sie voneinander wissen. Je Feld (Gewicht, Schlaf, jede Einheit …) führt die App künftig zwei Listen: die geltenden Einträge mit eigener Kennung (`live`, «leer» ist auch ein Wert) und die Kennungen der abgelösten (`over`). Zusammenführen heisst vereinigen. Gelten verschiedene Werte, wird gefragt.

| Was | Wo |
|---|---|
| Regeln, rein | `src/domain/syncDay.ts` |
| Eingaben und Vergleich in der App | `src/domain/trackDays.ts`, `src/domain/syncDays.ts` |
| Auslöser für Apps ohne Listen | `supabase/migrations/20261223100000_series_day_lists.sql` |
| Sein Gegenstück für Prüfungen | `tests/tagesAusloeser.ts` |
| Rechnung | `tests/tagesregel-modell.spec.ts` |
| Vergleich mit echtem Postgres | `tests/tagesregel-postgres.spec.ts` |

## Was gerechnet wurde

Das Modell ruft die echten Funktionen auf. Der Prüfer kennt keine Listen. Er führt Buch, welche Aussage ein Mensch traf und was er dabei vor sich hatte, und prüft nach jedem Schritt: Auf jedem Gerät gilt, was gelten muss; aus dem Konto verschwindet nichts, wovon es wusste (auch wenn ein Gerät nie wiederkommt); am Ende steht überall dasselbe.

- **Alle Reihenfolgen** bis Tiefe 6 (drei Geräte: 5) in neun Ausgangslagen, darunter Antwort verloren, verspätete Sendung, Abbruch, zeilenweises Lesen, Löschen während der Bearbeitung, alte App daneben, Aktualisierung und Kontowechsel: kein Fund. Grösste Lage: 60 714 Zustände.
- **Gewürfelt** mit 2 bis 5 Geräten, je 60 Schritte, sieben Aufstellungen, zusammen 42 000 Läufe: kein Fund.
- **Gegenproben**: Fünf absichtlich kaputte Fassungen (ohne T1, ohne T2, zweite Zeile zu früh geräumt, ohne Vergleich der Revision, ohne Auslöser) findet der Prüfer alle.
- **Postgres**: 6880 gewürfelte Schreibvorgänge, Auslöser und Gegenstück gleich.

Gerechnet ist ein Feld. Die Felder hängen nicht voneinander ab; dass der Einbau sie auch so behandelt, muss er selbst belegen.

## Was die Rechnung am Entwurf geändert hat

1. **Abgelöst wird immer nach Kennung, nie nach dem Wert.** Denselben Wert, auch «leer», kann jemand anders bewusst eingetragen haben. Das galt im Auslöser und bei der Umstellung noch nicht.
2. **Der `upsert` der alten App durchläuft den Auslöser zweimal.** Beim zweiten Mal bekommt er sein eigenes Ergebnis. Ohne das Kennzeichen `alt` hielte er es für eine Zeile der neuen App und würfe die Listen weg.
3. **Ein Tag ohne Listen bekommt sie erst beim ersten Vergleich mit dem Konto** (`lift`). Bis dahin ändert ihn die App wie bisher. Legte sie die Listen schon beim Aktualisieren an, käme hier Geleertes still zurück.
4. **Bei der Umstellung bekommt auch ein gleicher Wert seinen Eintrag**, wenn er seit dem letzten Abgleich hier angefasst wurde (T4).

## Nachgebessert: der Widerruf (Fund TR1 der Fremdprüfung)

Der Auslöser setzte nach einem Widerruf Schlaf und Stress aus der vorigen Fassung wieder ein, während die App sie gerade räumte. Jetzt gilt:

- **Fremder Bestand (Team):** Was dort steht, bleibt. Dafür hat ein anderer eingewilligt.
- **Eigener Bestand:** Es bleibt nur, was die App unverändert mit zurückgibt. Was sie weglässt, geht im Klartext und in den Listen.
- **Nur noch in den Listen:** Das sieht eine App ohne Listen nicht. Ein zweiter Auslöser an `sensitive_consents` nimmt es heraus, sobald das Räumen als erledigt vermerkt ist.

Belegt: fünf Prüffälle an Postgres (der erste vorher rot), Vergleich mit gewürfelten Widerrufen, und TR1 bis TR3 der Fremdprüfung am echten lokalen Stapel, alle grün. Grenze: Die ausgelieferte App schreibt ohne Bedingung und ohne die Angaben anderer zu kennen. Nach einem Widerruf im eigenen Bestand nimmt sie auch heraus, was ein Trainer dort mit Einwilligung eintrug; dessen Gerät hat es noch, schickt es aber nicht von selbst wieder. Es nimmt das Geräumte auch bei sich heraus (`wasCleared` in `syncDays.ts`); nur was danach neu eingetragen wurde, geht hoch.

## Vorgaben für den Einbau

So umgesetzt in `src/domain/trackDays.ts` (Eingaben), `src/domain/syncDays.ts` (Vergleich, Fragen, Antworten) und `src/lib/supabase/sync.ts` (Senden, Räumen). Prüffälle: `tests/sync-tage.spec.ts`, `tests/sync-bestand.spec.ts`, `tests/sync-zufall.spec.ts`.

- Der Vermerk «zu senden versucht» (`attempted`) wird dauerhaft gespeichert, **bevor** die Anfrage hinausgeht.
- Geschrieben wird in die lebende Zeile mit der kleinsten Kennung, gegen die gelesene Revision. Die übrigen Zeilen des Tages werden erst nach der Bestätigung und nur dann gelöscht, wenn ALLE Felder in der bleibenden stehen.
- Ob eine Zeile lebt, wird getrennt von ihrem Inhalt geführt: Eine lebende Zeile kann leer sein.
- Eingaben und offene Fragen merken sich beim Öffnen, welche Kennungen zu sehen waren (T1).
- Ein geleerter Tag bleibt als Zeile stehen und zählt nicht als erfasst.

## Grenzen

- Schreibt eine alte App neben einer neuen, wird gelegentlich gefragt, obwohl nichts strittig ist. Verloren geht dabei nichts.
- Wer in der alten App einen Wert einträgt und vor dem ersten Vergleich wieder leert, hat keine Aussage hinterlassen; es gilt der Stand davor.
- Körperwerte (`biometrics`) sind nicht erfasst, sie liegen im Dokument. Sie tragen stattdessen eine Kennung je Eintrag, ebenso Profil, Athletenangaben und Trainingsblöcke: [AUFTRAG-KOERPERWERTE.md](AUFTRAG-KOERPERWERTE.md).
