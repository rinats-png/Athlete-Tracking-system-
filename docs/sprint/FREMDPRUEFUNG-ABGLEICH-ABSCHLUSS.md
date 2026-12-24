# Fremdprüfung: Abschluss des Abgleichs (Schema 58)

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
