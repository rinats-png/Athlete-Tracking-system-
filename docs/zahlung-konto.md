# Zahlung und Kontoverwaltung: Befund vom 23.12.

Bereich G der [Betreiberentscheidungen](masterauftraege/08-BETREIBERENTSCHEIDUNGEN-2312.md), Nr. 1.
Zum Einspielen: [einspielen-funktionen.md](einspielen-funktionen.md). **Nichts davon ist abgenommen**, eingespielt ist nichts.

## Wie geprüft wurde

Lokaler Stapel aus Datenbank, Anmeldedienst und Edge Runtime; der Zahlungsanbieter ist nachgestellt
(`scripts/cloud/zahlung/`). Kein echtes Stripe, kein gehostetes Projekt, keine echten Konten.

```bash
SUPABASE=<CLI> scripts/cloud/zahlung/aufbau.sh <funktions-ref> <ordner> [datenbank-ref]
node scripts/cloud/zahlung/ablauf.mjs <ordner>
```

Verglichen: Funktionen von `main` (mit nur den Kopfzeilen, `cloud/b-funktionen-kopfzeilen`) und von
`cloud/p0-gesamt` (`df2e758e`), diese auch gegen die Datenbank von `main`: gleiches Ergebnis.

Die lokale Schnittstelle vor der Runtime beantwortet Voranfragen selbst und verdeckt den Kopfzeilenfehler;
die Voranfrage muss direkt an den Container der Edge Runtime gehen.

## Ablauf: was wirklich geschieht

| Schritt | Funktionen von `main` | Funktionen von `df2e758e` |
|---|---|---|
| Kauf beginnen / abbrechen | Kasse 200, ohne Preis 404, Anbieter gestört 502; vor dem Webhook keine Freischaltung | gleich |
| Zweite Kasse, gleiche oder andere Stufe | **wird angelegt (Doppelabo)** | 409 `already_owned` / `use_change_plan` |
| Webhook falsch unterschrieben oder 10 Minuten alt | 400 | gleich |
| Webhook doppelt | eine Zeile | gleich |
| Verspätetes «aktiv» oder «Kasse abgeschlossen» nach Kündigung | **Abo wieder aktiv** | bleibt gekündigt |
| Einmalkauf, verzögert bezahlt | **nie freigeschaltet** | freigeschaltet |
| Abo-Kasse, Lastschrift offen | **sofort freigeschaltet** | nicht freigeschaltet |
| Portal ohne / mit Kauf | 404 / 200 | gleich |
| Kündigung vorgemerkt | bleibt aktiv bis Periodenende | gleich |
| Zahlungsausfall | `past_due` | gleich |
| Tarif Trainer: hoch, abgelehnt, runter, zurücknehmen | wie vorgesehen; bei Ablehnung ändert sich nichts | gleich |
| Tarif Athlet Plus → Pro | 409 `no_subscription` (kein Weg) | Vorschau 200 |
| Löschen mit laufendem Abo | **Konto weg, Abo läuft beim Anbieter weiter** | Abo wird zuerst beendet; geht das nicht, 502 und nichts gelöscht |
| Webhook nach der Löschung | **500, Stripe wiederholt tagelang** | 200, ignoriert |
| Zweites Löschen | 401 | gleich |
| Anmeldeeintrag lässt sich nicht löschen | 500; Daten weg, Konto da, Schreiben wieder möglich; zweiter Anlauf räumt alles | gleich |

Freischaltungen schreibt in beiden Ständen nur der Server.

## Löschen mit Beziehungen (beide Stände gleich)

- **Teammitglied löscht:** Team, Verknüpfungen und Bestand des Inhabers bleiben.
- **Trainer und Teaminhaber löscht:** eigener Bestand, Team, Mitgliedschaften, Verknüpfungen und Klienten ohne
  Konto sind weg; Athleten mit Konto und der eigene Bestand der Mitglieder bleiben.
- **Athlet löscht:** sein Athletensatz und Bestand sind weg.

## Was der Nutzer bei Fehlern sieht (Oberfläche auf `cloud/p0-gesamt`, aus dem Quelltext gelesen)

| Fall | Anzeige |
|---|---|
| Kasse: kein Netz / nicht angemeldet / kein Preis / Störung | eigene Meldung je Fall |
| Kasse abgebrochen | «Abgebrochen. Nichts wurde belastet.» |
| Stufe läuft schon / Abo derselben Art | eigene Erklärung, beim zweiten mit Weg zum Wechsel |
| Portal: Störung oder kein Kunde | «Die Kasse konnte nicht geöffnet werden» (passt nicht zum Portal) |
| Löschen: Anbieter verweigert, Datenbankfehler | «Fehlgeschlagen. Es wurde nichts entfernt.» |
| Löschen: Ausgang unklar (auch Anmeldeeintrag gescheitert) | eigener Zustand «unklar» mit Rückfrage |

**Ausgeliefert** ist noch die alte Oberfläche: Dort heisst es auch beim halb gescheiterten Löschen «Es wurde
nichts entfernt», und das ist dann falsch. Behoben erst mit der nächsten App-Auslieferung.

## Offen

| Nr | Punkt | Wer |
|---|---|---|
| 1 | Abos in `unpaid`, `paused`, `incomplete` blieben beim Löschen bestehen: am lokalen Stapel nachgestellt, behoben auf `cloud/b-konto-abo` (`e30f779d`) | Gegenprüfung |
| 2 | Nach dem Löschen bezahlte Kasse lief als Abo ohne Konto weiter: nachgestellt, behoben ebenda | Gegenprüfung |
| 3 | Zahlungsausfall nimmt die Stufe sofort weg, ohne Hinweis in der App. So gewollt? | Betreiber |
| 4 | Löschen beendet das Abo sofort, ohne Erstattung; die Rückfrage sagt das nicht | Betreiber (Rechtstext) |
| 5 | Teaminhaber: Die Rückfrage sagt nicht, dass das Team endet und die Mitglieder den Teambestand verlieren | Betreiber / Entwicklung |
| 6 | `kydon.app` führt nicht zur App: HTTPS bricht am Server ab, HTTP liefert eine Standardseite des Domainanbieters | Betreiber |
| 7 | Ausgeliefert ist der Bau ohne `VITE_BILLING`: Kaufen, Verwalten und Wechseln sind in der Oberfläche aus. Praktisch gestört ist «Konto löschen» | Betreiber (zur Kenntnis) |

## Was der Nutzer während einer offenen Lastschrift (SEPA) sieht

Gemessen am Bau von `main` mit eingeschaltetem Bezahlweg, Rücksprung `/preise?checkout=success` ohne
Freischaltung (als Gast; die Zeile «Zum Kaufen musst du angemeldet sein» entfällt mit Konto):
«Danke. Die Freischaltung kommt in den nächsten Sekunden vom Server — falls nicht, einmal ‹Stand prüfen›.»
und darunter «Deine Stufe: kostenlos».

- Einmalkauf (beide Fassungen) und Abo (Fassung des Abgleichs): Das kann Tage so bleiben, «in den nächsten
  Sekunden» stimmt dann nicht. Die App des Abgleichs hat denselben Text.
- Abo mit `main`: sofort freigeschaltet, obwohl noch nichts bezahlt ist.

Vorschlag vor `VITE_BILLING=on`: ein Text für «Zahlung läuft noch» in allen 8 Sprachen. Nicht geändert.
Betrifft nur, wer Lastschrift bei Stripe zulässt.

## Die zwei Löschfälle (`cloud/b-konto-abo`, `e5bd93bd`)

Am Stapel mit echter Edge Runtime und nachgestelltem Anbieter, vorher und nachher:

| Fall | vorher (`e41335f4`) | nachher |
|---|---|---|
| Löschen mit Abo `unpaid`, `paused`, `incomplete` | Abo bleibt | beendet |
| Löschen, altes unbezahltes Abo ohne eigene Zeile | bleibt | beendet (über den Stripe-Kunden gefunden) |
| Kasse (Abo) nach dem Löschen bezahlt oder offen | Abo läuft weiter | beendet, festgehalten |
| Einmalkauf nach dem Löschen bezahlt | 500, Stripe wiederholt tagelang | 200, festgehalten |

Prüffälle: `tests/konto-abo-server.spec.ts` (neun davon ohne die Behebung rot).

**Erstattet wird nichts von selbst.** Der Betreiber findet die Fälle mit
`select occurred_at, detail from public.security_events where event = 'billing_without_account';`
(365 Tage aufbewahrt; nur Stripe-Kennungen), dazu der Vermerk bei Stripe.

### Nachtrag (`e30f779d`)

- Beendet wird nur, was nachweislich von KYDON ist (Kennzeichnung `app` an Kasse und Abo oder Preis aus der
  Preisliste), im Webhook zusätzlich nur für ein hier gelöschtes Konto (Fingerabdruck der Kennung im
  Sicherheitsprotokoll, 365 Tage). Prüffall «fremdes Abo im selben Stripe-Konto bleibt unberührt», auf `e5bd93bd` rot.
- Stripe gestört oder nicht erreichbar: vorher brach die Funktion bei einem Netzfehler ab, jetzt 502
  `billing_cancel_failed`; nichts gelöscht, zweiter Versuch genügt.
- Gegen das echte Stripe ist nichts geprüft.
- Lücke aus der Gegenprüfung, in `e30f779d` geschlossen: Ohne schreibbaren Löschvermerk wird bei gesetztem
  Stripe-Schlüssel nichts gelöscht.

## Empfehlungen zu den drei Betreiberfragen

Alle drei werden erst wichtig, wenn bezahlt werden kann; entscheiden vor `VITE_BILLING=on`.

| Frage | Empfehlung | Folge |
|---|---|---|
| Zahlungsausfall (3) | Nachfrist: `past_due` behält die Stufe, mit Hinweis und Weg ins Kundenportal. In Stripe einstellen, dass nach den Wiederholungen gekündigt wird | Einige Wochen Nutzung ohne Zahlung möglich. Braucht eine Änderung an der Stufenregel und Texte in 8 Sprachen |
| Löschen beendet das Abo sofort, ohne Erstattung (4) | So lassen und vor dem Löschen klar sagen; anteilig erstattet der Betreiber nur auf Anfrage, von Hand. Die AGB dazu rechtlich prüfen lassen | Ein Satz in 8 Sprachen. Ohne ihn sind Beschwerden und Rückbuchungen wahrscheinlicher |
| Teaminhaber löscht (5) | Nicht sperren, aber in der Rückfrage sagen, dass das Team endet und wie viele Mitglieder den Teambestand verlieren | Kleine Änderung in der Oberfläche und Texte in 8 Sprachen, keine Migration |

## Kontolöschung: jeder Ausgang (`cloud/b-konto-abo` `16fd8d45`)

Regel: nie «erledigt», solange etwas übrig ist; nie «fehlgeschlagen», wenn alles gelöscht ist; Wiederholen ist gefahrlos.

| Lage | Antwort | Anzeige der neuen App | Geprüft |
|---|---|---|---|
| alles gelöscht | 200 | Gerät geräumt | Browser, Stapel |
| Fenster geht vor dem Räumen zu | 200 | der nächste Start räumt | Browser |
| offline, nichts gesendet | – | Keine Verbindung | Browser |
| Antwort verloren oder nach 60 s nicht da | – | unklar; das Gerät lässt sich auf Wunsch räumen | Browser |
| danach neuer Versuch, Konto ist weg | 401 | erkannt, Gerät geräumt | Browser (nachgestellt), Anmeldedienst am Stapel |
| zweites Fenster | 200/200 oder 200/401 | kein Fehler; das zweite schreibt nichts zurück | Stapel, Browser |
| Anmeldekonto bleibt (dreimal versucht) | `auth_delete_failed` | «Nur zum Teil gelöscht», Abgleich aus | Stapel (Sperre in der Datenbank), Browser |
| danach ein Nein des Dienstes | `delete_failed` u. a. | bleibt «Nur zum Teil gelöscht» | Browser |
| Abo nicht sicher beendet | `billing_cancel_failed` | Konto besteht, Abo genannt | Browser, Ersatzdienste |
| Fachdaten scheitern (eine Transaktion) | `delete_failed` | «Dein Konto besteht noch» | Browser |

Gemessen vorher, an der Oberfläche des Arbeitsstands: Nach `auth_delete_failed` lud der automatische Abgleich die
gelöschten Daten wieder hoch. Die **ausgelieferte** App lädt nicht von selbst hoch, sondern nur auf Knopfdruck
(Fremdprüfung, B6); dort gelangen die Daten erst damit wieder auf den Server.

**Was bleibt:**

- Ging die Antwort verloren, schaltet das Gerät den Abgleich aus und behauptet auch später nie, es sei nichts
  gelöscht (B1). Wer den Abgleich selbst wieder einschaltet, gleicht gegen den Stand ab, der dann auf dem Server liegt.
- Andere Geräte erfahren die halbe Löschung vom Vermerk am Anmeldekonto und schalten vor dem automatischen Abgleich
  aus (B3). Das ist keine Sperre: Ein Lauf zwischen Löschen und Vermerk, ein Abgleich von Hand und ältere App-Stände
  schreiben weiter. Eine Sperre auf dem Server bräuchte eine Migration.
- Ist die Sitzung abgelaufen und das Konto weg, zeigt die App die Anmeldung; das Angebot zum Räumen steht nur im Profil.
- Ein beendetes Abo bleibt beendet, auch wenn das Löschen danach scheitert.

## Zweite Kasse (ZK-1 bis ZK-3, `cloud/b-kasse`, noch nicht geprüft)

Ein Stripe-Kunde je Konto, je Familie eine offene Kasse, vor der Kasse ein Blick auf die Abos bei Stripe. Läuft
trotzdem ein zweites, vermerkt es der Webhook; der Betreiber klärt und erstattet von Hand:
`select occurred_at, detail from public.security_events where event = 'billing_duplicate_subscription';`
`delete-account` schliesst offene Kassen und entfernt Berichte, Logo und Profilbild. Schlägt das Entfernen fehl,
steht der Ordner im Funktionsprotokoll. Nur nachgestellt, nicht gegen Stripe: Ob Kundensuche und Ablauf der Kasse
sich dort so verhalten, zeigt erst der Lauf im Testmodus. Für Stufe 1 (`b22ddac0`): Dateien bleiben liegen.

## Kulanz nach gescheiterter Zahlung (Vorschlag, ausgeschaltet)

Stand heute: Bei `past_due` zählt die Stufe **nicht** mehr, es gibt keine Frist. Auf `cloud/b-konto-abo`:

- Die Meldung «Deine letzte Zahlung ist gescheitert» mit Weg ins Kundenportal erscheint sofort, auch ohne Kulanz.
- Kulanz: beim Bau `VITE_PAYMENT_GRACE=on` (Vorgabe 7 Tage, `VITE_PAYMENT_GRACE_DAYS`), ab Beginn der Periode, in
  der die Zahlung scheiterte. Ohne die Variable ändert sich nichts.
- **Vor dem Einschalten:** Die serverseitigen Schranken (`coach_product_of`: Teamplätze und Zugriff der
  Teammitglieder, Reports) kennen die Frist nicht. Dafür braucht es eine Migration; sie ist nicht geschrieben.
- Eine E-Mail bei gescheiterter Zahlung stellt man in Stripe ein; die App verschickt nichts.

## Team und Kontolöschung

`delete-account` (Stufe 2) löscht ein Konto, das ein Team mit weiteren Mitgliedern leitet, nicht
(`team_has_members`), und die Rückfrage sagt es vorher; bei eingeschaltetem Bezahlen steht dort auch, dass ein Abo
sofort und ohne anteilige Erstattung endet. Entwurf zur Übertragung: `docs/entwuerfe/team-uebertragung.md`.
