# Fremdprüfung: Abschluss des Abgleichs (Schema 58)

## Letzte Nachprüfung vom 25.12.2026: 320347102

**Urteil: integrierbar.** Kein zwingender Fund offen. Integrierbar heisst nicht abgenommen: Einspielen, echtes Supabase, Firefox und Safari bleiben ungeprüft.

- **FB4 behoben:** Vorgemerktes von vor dem Wechsel wirkt sofort, auch solange offen oder bestritten ist, wer die eigene Person im Team ist.
- **Nie fremde Freigaben:** 12 eigene Lagen (offen oder bestritten, Widerruf oder Löschen, vor dem Wechsel oder im Team). Freigaben anderer Konten blieben immer stehen, ebenso eigene für andere Personen und Kategorien. Gemessen im Nachbau; jede Abfrage und Löschung ist zudem auf das angemeldete Konto beschränkt.
- **Hinweis, kein Fund:** Ist die Zuordnung bestritten und wird im Team für diesen Eintrag widerrufen, endet auch die eigene Freigabe, mit Hinweis im Gesundheitsprofil. Das irrt zur sicheren Seite.
- **Zahlen:** Freigaben im Browser 40 von 40. Der Kernlauf ohne Browserbau: 143 grün; 10 rot, weil sie den Bau brauchen, darin alle grün.

## Kurze Nachprüfung vom 25.12.2026: 4e2d79d85

- **FB3 behoben:** Dieselben 2304 Lagen (mit, ohne und mit teils fehlenden Personenkennungen, gleiche und verschiedene Anlagezeitpunkte) ohne Vermischung und ohne Verlust. Grenze: In allen Lagen heissen die Personen verschieden; zwei Gleichnamige ohne Kennung gelten weiter als dieselbe. Reine Fachlogik.
- **`freigabe-eintrag:139` ist ein Produktfehler (FB4), mittel, enge Lage.** Rot seit 10fc5953, nicht erst seit 2842915d; auf e4caaf1c grün. Nachbau.
  - **Lage:** Gesundheitsangaben standen im Konto, das Dokument der Person aber nie. Ein Eintrag wird gelöscht, und bevor die Abschrift beim Trainer gekürzt ist, wechselt das Gerät in den Bestand des Teams.
  - **Folge:** `findSelf` meldet `unsure`, und `retractShares` bricht vor jeder Freigabe ab. Der Trainer liest den gelöschten Eintrag weiter, bis jemand die Frage «Wer bin ich im Team» beantwortet oder das Gerät in den eigenen Bestand zurückkehrt und die Gesundheitsangaben abgleicht. Dann wird es nachgeholt (beides gemessen). Nach dem Code wartet auch ein vorgemerkter Widerruf so.
  - **Regelfall nicht betroffen:** Steht das Dokument im eigenen Konto, endet die Freigabe sofort.
  - **Vorschlag:** Was vor dem Wechsel im eigenen Bestand vorgemerkt wurde, nennt die Person eindeutig. Das kann ohne die Antwort hinaus; warten muss nur, was im Team vorgemerkt wird. Die Erwartung des Prüffalls bleibt.

## Kurze Nachprüfung vom 25.12.2026: 16f795185, nur FB1 und FB2

- **FB1 behoben:** 180 Abfolgen (nach «Beide behalten» Eintrag, Kopie oder beides geändert, Kopie gelöscht; alle Antworten des anderen Geräts, auch dort geändert): nichts doppelt, nichts still verloren. Nachbau.
- **FB2 behoben,** wo Personenkennungen oder verschiedene Anlagezeitpunkte vorliegen: 1152 Lagen ohne Vermischung, zweimal einspielen ändert nichts. Reine Fachlogik.
- **FB3, leicht, offen:** Gleicher Anlagezeitpunkt, und mindestens eine Seite trägt keine Personenkennung: Steht in der Datei unter derselben `id` jemand anderes, vermischt die Vorauswahl die Einheiten weiterhin still. Tragen alle eine Kennung, nicht. Ein natürlicher Weg ist nicht gefunden: Ausser `athlete-1` sind die `id` zufällig. Roter Fall in `tests/fremdpruefung-abschluss-2.spec.ts`.

## Nachprüfung vom 24.12.2026: f9b588192 mit Serverstand 161bc6a9

**Urteil: Kein schwerer Fund offen.** FA1 bis FA7 und L3 sind behoben. Stiller Verlust fand sich auf keinem Weg, den die Oberfläche anbietet (eine Lage ohne solchen Weg steht unter «Grenzen»). Das ist keine Abnahme: Der Serverstand ist nicht eingespielt, und echtes Supabase, Firefox und Safari sind nicht geprüft.

### Funde

| Nr. | Schwere | Fund | Echt |
|---|---|---|---|
| FB1 | leicht | Ein Gerät wählt «Beide behalten» und ändert den Eintrag danach, das andere wählt «Übernehmen»: Dort steht die alte Fassung doppelt. Die Änderung ist erfragt, nichts fehlt. | nein |
| FB2 | leicht | Sicherung, in der zwei Personen gegenüber heute ihre Plätze (`id`) getauscht haben: `byPerson` überspringt sie, die Einheiten beider mischen sich still. Ausser `athlete-1` sind die Kennungen zufällig; ein natürlicher Weg dorthin ist nicht gefunden. | nein (reine Fachlogik) |

Beide sind rote Fälle in `tests/fremdpruefung-abschluss-2.spec.ts`.

### Die zwei roten Fälle

- **`abnahme-methodenklassen-dritte:198`: der Prüffall, nicht das Produkt.** Er meldet Konto B an und schreibt ihm dann den Bestand von A zu. Seit jedes Konto seinen eigenen Platz hat, liegt dieser Bestand da schon bei A. B sieht zu Recht den leeren Start, und ohne Bestand sichert die App keine Einheit. Die Vorlage ist angepasst (B legt einen eigenen Bestand an), die Erwartungen sind unverändert. Danach grün, mit der Rückkehr zu Konto A.
- **«abschluss Fall A»: das Prüfskript, nicht das Produkt.** Am Stapel mit 161bc6a9 ist er in 4 Läufen mit je 2 Lagen immer grün. Das Skript sprach fest den Datenbankcontainer `apa_db` dieser Prüfung an. Läuft die App gegen einen anderen Stapel, räumt es dort nichts, und Ada lebt im Konto weiter. Ohne das Räumen liess sich das rote Ergebnis nachstellen; dass der gemeldete rote Lauf daran lag, ist wahrscheinlich, aber nicht belegt. Jetzt gilt `DB`, und ein falscher Stapel bricht mit einer Meldung ab. Neu geprüft: Adas Ungesendetes liegt als Sicherung im Profil, mit Inhalt.

### Betreiberentscheidungen und Serverteile

| Punkt | Ergebnis | Nachweis |
|---|---|---|
| 1 Erstabgleich, Bestand ohne Besitzer | nur gelesen, kein eigener Fall | `OwnerQuestion` |
| 2 Zuordnung bestreiten | hält; je Gerät, bis der Server sie führt | Nachbau |
| 3 Widerruf mit Nachweis | hält; Zweitschrift und Kategorie sind danach am Server leer | echter Stapel |
| 4 | in `offen.md` nicht genannt, nicht geprüft | |
| 5 Unentschiedenes, «Später» | hält | Browser, Nachbau |
| 6 Personen löscht nur der Inhaber | hält; ein Mitglied entfernt niemanden | echter Stapel |
| Umzug | nur Antrag; vor dem Entscheid zieht nichts um. Ungesendetes auf einem zweiten Gerät des alten Kontos bleibt und wird erfragt | echter Stapel |
| Teamverwaltung | Zurückholen stimmt auf beiden Geräten, auch wenn der Trainer gleichzeitig Neues einträgt. Hat der Inhaber einen gelöschten Eintrag geändert, wird gefragt | echter Stapel |

### Zahlen

- Eigene Fälle der ersten Runde: 18 von 18 grün (vorher 6). Mit neun weiteren Dateien: 174 von 174, Nachbau.
- Neue Fälle: 2 grün (drei Geräte in 81 Abfolgen, Tagebuch mit verschiedenen Antworten), 2 rot (FB1, FB2).
- Browser, neun Dateien mit L3, `autoSync` und Teamverwaltung: 68 von 68.
- Echter Stapel: `schnittstellen.mjs` 23 von 23, `abgleich-abschluss.mjs` 16 von 16 (Fall A seither um zwei Punkte erweitert, 4 von 4), `abgleich-gegenfaelle.mjs` (neu) 10 von 10.

### Grenzen

- Nach «Alle Daten löschen» und «Konto weiter nutzen» lädt ein anderes Gerät seinen Bestand wieder hoch. Das ist so gebaut und als Prüffall festgehalten (`loeschen-zeitpunkt`), für Betroffene aber überraschend: Entscheidung des Betreibers.
- `delete_health_entries` vergleicht die Fassung nicht (vom Erbauer genannt, nicht nachgestellt).
- Personen ohne Personenkennung lassen sich in einer Sicherung nicht unterscheiden (bekannt).
- Löscht ein Mitglied eine Person am Gerät, fehlt danach Ungesendetes zu ihr auch nach dem Zurückholen. Die Oberfläche bietet Mitgliedern das Löschen nicht mehr an; im Nachbau gemessen.

---

## Erste Prüfung

Geprüft: `cloud/abgleich-abschluss`, zuerst 10fc5953, dann 2842915d. Vergleich: e4caaf1c. Die Prüfung hat nichts davon gebaut und keinen Produktcode geändert.

**Urteil: keine Abnahme.** F1 (80→77 kg), die Abgleichsperre, das Mitnehmen und die Wiederholung nach Störungen halten. Offen sind stille Zusammenlegungen auf zwei Wegen, ein stiller Verlust bei widersprechenden Antworten und zwei Lagen, in denen der Abgleich ohne brauchbaren Hinweis hängt.

## Funde

Alle sind als rote Fälle in `tests/fremdpruefung-abschluss.spec.ts` festgehalten (nachgestellter Server). «Echt» heisst: zusätzlich mit gebauter alter und neuer App am lokalen Stapel gemessen (`tests/real/abgleich-abschluss.mjs`).

| Nr. | Schwere | Fund | Echt | Seit |
|---|---|---|---|---|
| FA1 | schwer, noch nicht auslösbar | Nach «Alle Daten löschen» legt ein frisches Gerät Bea unter `athlete-1` an. Das alte Gerät kennt Adas Kennung, der Server nennt eine andere. Trotzdem landen Adas gelöschte Einheiten im Konto bei Bea. `heedServerDeletion` verwirft den gemeinsamen Stand, und der Kennungsvergleich verlangt `known`. Nötig ist `my_data_deleted_at`, das es bisher nur als Entwurf gibt. | nein | vorher schon |
| FA1b | mittel | Sicherung aus demselben Konto: Unter derselben `id` steht jemand mit anderer `uid`. Die Vorauswahl übernimmt Adas Einheiten zu Bea. `planRestore` vergleicht die Kennung nicht. | nein (reine Fachlogik) | vorher schon |
| FA2 | mittel | Zwei Geräte beantworten dieselbe Frage zu einer aufgehobenen Eingabe verschieden: «Andere Version» gewinnt immer, in jeder Reihenfolge. Die ausdrücklich behaltene Fassung verschwindet überall, ohne Frage. Bei «Beide behalten» gegen «Andere Version» steht die alte Fassung danach doppelt da. | ja, 3 von 3 | neue Funktion |
| FA3 | mittel | Wer nie eingewilligt hat, bekommt zu einer aufgehobenen Entscheidung mit gesundheitsnahem Anlass keine Frage. Jeder Lauf meldet «liess sich nicht lesen»; daneben steht «Alles abgeglichen». Kein Weg heraus wird genannt. Mit allen Serverstufen gemessen. | ja | neue Funktion |
| FA4 | mittel | Mitglied, das nichts mitnahm: Legt eine ältere App im Team jemanden an (Zeile ohne Kennung), wechselt der Gesundheitsabgleich auf `self_unknown`. Bis zur Antwort bleibt ein widerrufener Befund im Konto. `offen.md` nennt nur Mitglieder mit mitgenommenem Bestand. | nein | **neu**, auf e4caaf1c grün |
| FA5 | mittel, nur bei falscher Reihenfolge | Läuft die App vor der Spalte `person_uid`, vergibt sie trotzdem Kennungen (`offen.md` sagt das Gegenteil). Kommt die Spalte, gelten diese Personen als fremd: Ungesendetes fehlt im Bestand und liegt nur in der Sicherung. | nein | **neu**; im Team seit 10fc5953, im eigenen Konto erst seit 2842915d |
| FA6 | leicht | Zwei aufgehobene Eingaben zu einem Eintrag: Der Export enthält nur eine. | nein | neue Funktion |
| FA7 | leicht | Zwei Geräte nehmen gleichzeitig ins Team mit: Die Person steht dort doppelt, die zweite ohne Kennung. Nichts geht verloren. 14 von 40 Verschränkungen, auf e4caaf1c 16 von 40. | nein | vorher schon |

**Behoben durch 2842915d, echt bestätigt:** Ada gelöscht und nach 90 Tagen geräumt, Bea neu unter derselben `id`. Auf 10fc5953 landete Adas neue Einheit am echten Stapel bei Bea. Jetzt bleibt sie getrennt, auch wenn die Zeilen ganz fehlen; Ungesendetes liegt als Sicherung im Profil.

## Was hält

- **F1 mit echten Apps:** Konto bleibt bei 77 kg / 182 cm, mit und ohne «Diesen Bestand hochladen». Beide Fragen erscheinen, nach der Antwort steht überall 77/182 (6 von 6).
- **Alte und neue App gemischt:** 39 von 39 Punkten der vorhandenen Messung (auf 10fc5953).
- **Rückweg 58 → alte App → 58:** Das Konto bleibt unberührt, Ungesendetes kommt danach an. Die alte App zeigte dabei die Startseite, nicht den Bestand.
- **Abgleichsperre im echten Browser:** Nach zwei Minuten sagt die App, dass ein anderes Fenster den Abgleich anhält. Nach dem Schliessen läuft er ohne Neuladen weiter.
- **Störung an jeder Anfrage:** Mitnehmen 170 Läufe, Antwort auf Aufgehobenes 240 Läufe (offline, verlorene Antwort, Abbruch, 500), voller Speicher 187 Läufe: kein Fehler.

## Hat der Erbauer Fälle abgeschwächt?

Nein. Von e4caaf1c bis 10fc5953 wurde keine Erwartung ersatzlos entfernt.

**`autoSync` Fall 130 (2842915d) gibt keinen Schutz auf.** Der alte Fall erwartete eine Meldung, die seit dem Umbau des Kontowechsels nur noch erscheint, wenn das Beiseitelegen misslingt; er war schon auf e4caaf1c rot. Der neue prüft beide Lagen, zusätzlich den Inhalt jeder schreibenden Anfrage und dass der Bestand erhalten ist. Gegenprobe: Mit ausgeschaltetem Beiseitelegen und ausgeschalteter Erkennung des fremden Bestands werden beide Fälle rot. Einschränkung: Sie scheitern dabei an Meldung und Ablage; die Sendesperre in `sync.ts` hat die Gegenprobe nicht einzeln geprüft. Die Änderung in `App.tsx` schreibt dieselbe Bedingung aus.

## Zahlen (2842915d)

- Eigene Fälle: 18, davon 6 grün und 12 rot (FA1 bis FA7).
- Fälle des Erbauers, 15 Dateien: 244 bestanden, 1 rot. Rot ist `fremdpruefung-konto` L3, ebenso auf e4caaf1c.
- Typprüfung ohne Fehler.
- FP5 (`fremdpruefung-p0`) war auf 10fc5953 unter Last einmal rot («Execution context was destroyed»), einzeln grün.

## Nicht geprüft

- Ein breiter Lauf über 98 Dateien (1477 Fälle) auf 10fc5953 wurde nach rund 270 Fällen abgebrochen. Rot war dabei nur L3. `fremdpruefung-loeschen` traf der Abbruch und lief danach auf 2842915d ganz: 11 von 11 grün.
- FA4, FA5 und FA7 am echten Stapel; das Team dort überhaupt nicht.
- Firefox und Safari, echtes Supabase, Migrationen gegen Produktionsdaten.
- Aufgehobenes zu einer Person, die auf dem Gerät fehlt, bleibt ohne Frage und ohne Meldung. Ob der echte Server diesen Zustand erzeugt, ist offen.
