# Gegenprüfung: «Konto löschen» und Zahlungsfunktionen

23.12.2026, geprüft von einer anderen Sitzung als der, die sie gebaut hat. Gegenstand: `514f25d9` und die Anleitung in
`docs/einspielen-funktionen.md` (`522e20d5`). Keine Abnahme: kein echtes Stripe, kein gehosteter Dienst.

## Ergebnis

| | Antwort |
|---|---|
| **Stufe 1, nur `delete-account`** | **Ja.** Lokal kein Fehler gefunden. Vorher die Abfrage nach Abos aus der Anleitung |
| **Alle fünf** | **Noch nicht einspielen.** Lokal arbeiten sie auch gegen die Datenbank von `main` richtig; es fehlt ein Durchlauf mit Stripe im Testmodus. Solange Bezahlen aus ist, hat davon niemand einen Nachteil |

## Wie geprüft

Eigener zweiter Stapel (`tests/real/gegenpruefung/`), nicht die mitgelieferten Skripte: eigene Datenbank, Anmeldedienst, PostgREST,
Edge Runtime mit den unveränderten Funktionen aus `514f25d9`, Netz ohne Ausgang. `api.stripe.com` ist nachgestellt. Voranfragen gehen
unverändert an die Runtime. Nach jedem Löschen wird die Kennung des Kontos in **allen** Tabellen gesucht.

Je 56 Prüfungen, je zwei Läufe, alle wie erwartet, an drei Datenbankständen: `main` (38 Migrationen), bis `20261028100000`
(wohl der ausgelieferte Stand) und alle bis `20261222150000`.

| Geprüft | Ergebnis |
|---|---|
| Ohne Abo, mit und ohne `STRIPE_SECRET_KEY` | 200, nichts übrig, Adresse wieder frei; ein zweites Gerät mit altem Zugang kann nichts mehr anlegen |
| Zweites Löschen | 401 |
| Dreimal gleichzeitig | mindestens einmal 200, nichts übrig; ein Aufruf kann 500 melden, obwohl gelöscht ist |
| Abo `active`, `trialing`, `past_due` | beendet, dann gelöscht |
| Abo, aber kein Schlüssel / Stripe antwortet 401, 429, 500 | Abbruch, nichts gelöscht; zweiter Anlauf räumt alles |
| Abbruch beim Lesen, beim Räumen, beim Anmeldeeintrag | zweiter Anlauf räumt alles. Beim zweiten und dritten ist das Abo schon beendet |
| Trainer mit Team | Team und Klienten ohne Konto weg; Athlet mit Konto und Bestand des Mitglieds bleiben, das Mitglied arbeitet weiter |
| Webhook nach dem Löschen | 200, legt nichts neu an |
| Kasse, Portal, Wechsel hoch und zurück, Störungen | wie in `docs/zahlung-konto.md` beschrieben; Freischaltung schreibt nur der Server |
| Voranfrage im Browser, fünf Functions | siehe [ABGLEICH-REGRESSION.md](ABGLEICH-REGRESSION.md) |

Im Sicherheitsprotokoll bleibt 365 Tage die Kennung des gelöschten Kontos, wenn ein Athletensatz daran hing. Das ist gewollt und steht in der
Datenschutzerklärung.

## Die ausgelieferte App (`main`) dazu

Im Browser gemessen, je ein Lauf. Die Tabelle in der Anleitung stimmt, **eine Lage fehlt**:

| Lage | Anzeige | Stimmt sie? |
|---|---|---|
| Erfolg | Gerät geleert, zurück zur Anmeldung | ja |
| heutige Function ohne die Köpfe | «Das Löschen ist fehlgeschlagen. Es wurde nichts entfernt.» | ja |
| 502 / 500 vor dem Räumen | dieselbe | ja |
| `auth_delete_failed` | dieselbe | **nein**, die Daten sind weg. Zweiter Anlauf gelingt |
| **gelöscht, aber die Antwort geht verloren** | dieselbe | **nein**, alles ist weg. Der zweite Anlauf sagt «Die Sitzung ist abgelaufen. Bitte neu anmelden», was nicht mehr geht. Der Bestand auf dem Gerät bleibt; Weg hinaus: «Abmelden und Gerät leeren» |

Das ist kein Grund gegen Stufe 1: es betrifft nur einen Verbindungsabriss, und die App des Abgleichs kennt den Zustand «unklar».

## Zur Anleitung

- Reihenfolge stimmt: erst Webhook, dann Kasse, Portal, Wechsel; zurück umgekehrt, Bezahlen zuerst aus.
- Die Befehle und Schalter gibt es in der CLI 3.7.0 (nur die Hilfe gelesen; genannt ist 3.8.0).
- **Rückweg ergänzen:** War eine Funktion vorher gar nicht da, gibt es nichts herunterzuladen. Dann heisst zurück `functions delete <Name>`.
- **Browserprobe ist nicht eindeutig:** Bei eingeschaltetem «Verify JWT» kann die Schnittstelle vor der Funktion mit 401 antworten. Ob sie dabei
  die Freigabe für den Browser mitschickt, ist hier nicht prüfbar. «Failed to fetch» bewiese dann keinen Fehler. Massgeblich ist die
  Voranfrage mit `curl`.
- `phrase` bleibt laut Anleitung unberührt und damit im Browser gesperrt; die App nimmt dann ihre festen Texte. Soll `phrase` arbeiten, muss sie
  ebenfalls eingespielt werden.

## Nachtrag: neuer Stand `2ac710b0` (Zweig `cloud/b-konto-abo`)

Geändert sind `delete-account`, `stripe-webhook`, `create-checkout` und `_shared/stripe.ts`. Das Urteil bleibt: **Stufe 1 ja, alle fünf noch
nicht** (Stripe im Testmodus fehlt). Je 72 Prüfungen, alle wie erwartet: `main` zwei Läufe, bis `20261028100000` einer, alle Migrationen zwei.
Der Weg im Browser mit der ausgelieferten App wurde wiederholt und zeigt dasselbe wie oben. Die Anleitung nennt noch `e5bd93bd`; diesen Stand
habe ich nicht geprüft. Er beendet laut der bauenden Sitzung auch fremde Abos und sollte durch `2ac710b0` ersetzt werden.

| Zusätzlich geprüft | Ergebnis |
|---|---|
| Abo `unpaid`, `paused`, `incomplete` | endet vor dem Löschen |
| Älteres Abo ohne eigene Zeile | wird über den Kunden gefunden und endet |
| Fremdes Abo am selben Kunden, Abo eines anderen Kontos, Abo ohne Kennzeichnung | bleibt |
| Störung zwischen zwei Abos | nichts gelöscht, der zweite Anlauf beendet den Rest |
| Abo-Kasse erst nach dem Löschen bezahlt | Abo endet, für den Betreiber vermerkt; scheitert das Beenden, wiederholt Stripe |
| Einmalkasse erst nach dem Löschen bezahlt | bei uns und bei Stripe vermerkt, keine Erstattung von selbst |
| Konto eines anderen Projekts im selben Stripe-Konto | Abo bleibt, nur vermerkt |
| Abbruch beim Anmeldeeintrag, danach gekauft | der Kauf gilt und wird nicht beendet |

**Kleine Lücke, erst mit dem Bezahlen von Belang:** `delete-account` hinterlässt einen Löschvermerk, an dem der Webhook das gelöschte Konto
erkennt. Lässt der sich gerade nicht schreiben, wird trotzdem gelöscht. Wird danach noch eine offene Kasse bezahlt, läuft dieses Abo weiter
(gemessen); es steht nur ein Vermerk `billing_without_account` im Protokoll. Vorschlag: bei gesetztem Stripe-Schlüssel abbrechen, wenn der Vermerk
scheitert, oder den Betreiber diese Vermerke regelmässig ansehen lassen.

**Für die Rechtsprüfung:** Der Löschvermerk entsteht jetzt bei jedem gelöschten Konto. Er enthält einen Fingerabdruck der Kennung, keinen Namen und
keine Adresse, und bleibt wie das übrige Protokoll 365 Tage.
