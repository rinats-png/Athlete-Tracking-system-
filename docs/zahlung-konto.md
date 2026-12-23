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
| 1 | Beim Löschen werden nur Abos im Stand `active`, `trialing`, `past_due` beendet. Stripes `unpaid`, `paused`, `incomplete` stehen bei uns als `expired` und bleiben beim Anbieter bestehen (aus dem Quelltext, nicht geprüft) | Entwicklung |
| 2 | Wer eine offene Kasse erst nach dem Löschen bezahlt, hat ein Abo ohne Konto; der Webhook ignoriert es still (aus dem Quelltext) | Entwicklung |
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
