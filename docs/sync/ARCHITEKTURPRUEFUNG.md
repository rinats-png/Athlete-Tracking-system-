# Architekturprüfung des Abgleichs, zweite Runde

Stand: 24.12.2026. Auftrag: `docs/masterauftraege/16-ENTSCHEIDUNGEN-2412.md`, Punkt 7.
Führt die Vorprüfung vom 23.12. fort (gleichnamige Datei auf `cloud/s-architektur`, dort auch
`DATENREGELN.md`, `ALTE-FASSUNGEN.md`, `EINSPIELREIHENFOLGE.md`, `entwurf-migration.sql` = «Migration B»).

## Ergebnis

**Die Architektur reicht aus. Kein Neubau.** Revision des Servers, Schreiben nur mit erwarteter Revision,
Drei-Wege-Vergleich mit dem Inhalt als Beleg und die Bindung an Konto, Bestand und Epoche tragen.

**Vier Teile sind vor der ersten Auslieferung neu zu ordnen:**

1. Kennungen der Körperwerte in zwei trennen: eine reist, eine bleibt auf dem Gerät.
2. Eine feste Personenkennung statt des Anlagezeitpunkts.
3. Schutz des Servers vor alten Apps, wirksam schon in der Übergangszeit. Er fehlt heute.
4. Personenlöschung in einer einzigen Transaktion (Migration B).

Das ist ein Urteil über den Aufbau, **keine Abnahme**. Dafür fehlen der gemeinsame Kandidat, der echte Stapel und die
2000 Zufallsläufe.

## Grundlage

| Gelesen | Stand |
|---|---|
| Kern | `cloud/p0-a5-koerperwerte` @ `6b205898b` |
| Kontowechsel | `cloud/p0-kontowechsel` @ `ccabc3330` |
| Befunde | `cloud/abnahme-abgleich` @ `83579e3d6`, `FREMDPRUEFUNG-P0.md` (gezielt durchsucht) |
| Serverteil | `cloud/srv-1-server` @ `3a553ead0`; weder im Kern noch in `cloud/integration` |
| Ausgelieferte App | `main` @ `fcb5f5c8`, Schema 42 |

**Belegarten.** *Gelesen*: aus Code oder Migration geschlossen. *Fremd*: Ergebnis der Fremdprüfung, nicht wiederholt.
*Gemessen*: hier an einem leeren lokalen Postgres 16 mit vereinfachten Tabellen und dem unveränderten Löschauslöser
aus `20261011100000`. Ohne RLS, ohne die übrigen Auslöser, ohne App. Ohne Angabe gilt: gelesen.

## Bewertung je Thema

| Thema | Urteil | Begründung |
|---|---|---|
| Konkurrierende Schreibvorgänge | trägt | Dokument mit `revision = expected`, Zeilen über `push_series` (ok, same, conflict, gone). Bei Konflikt neuer Durchgang, höchstens vier. Der Tag wird je Feld zusammengeführt. Das gilt nur unter neuen Apps: RLS erlaubt weiter Schreiben ohne Bedingung |
| Versionskontrolle | trägt, mit Ausnahme | Eine Revision je Bestand, unter Zeilensperre vergeben, unabhängig von Uhren. Ausnahme: `health_entries` vergleicht `updated_at` und hat ein eigenes Verfahren. Es verliert nach den bekannten Behebungen nichts Gemeinsames mehr; ohne gemeinsamen Stand entscheidet bei Löschungen weiter die Uhr |
| Verlorene Antworten | trägt | Vermerk `sent` vor dem Absenden; danach entscheidet der Inhalt auf dem Server, nicht die Gerätekennung. Fremd: 600 Läufe Datensätze, 890 Läufe Körperwerte ohne stillen Verlust (Nachbau) |
| Idempotente Wiederholung | trägt | Dieselbe Zeile noch einmal ergibt `same`; ein doppeltes Anlegen ergibt 23505 und einen neuen Durchgang. Das Räumen nach Widerruf darf abbrechen und neu beginnen, `cleared_withdrawal` steht erst am Schluss |
| Löschmarkierungen | trägt unter neuen Apps | Grabstein 90 Tage, danach `purged_through`. **Lücke, gemessen:** Schreibt eine alte App das Dokument einer gelöschten Person, steht der volle Inhalt unter dem Grabstein. Der Auslöser feuert nur, wenn `deleted_at` im Schreibbefehl vorkommt |
| Kontowechsel | Ablage trägt, Erkennung der Person nicht | Platz je Konto, Epoche und Bindung je Fenster halten. Wer die eigene Person im Team ist, wird aus Anlagezeitpunkten erschlossen. TW-c bis TW-j sind Folgen davon (fremd: TW-j führt still zwei Menschen zusammen, TW-i zeigt fremde Befunde) |
| Offline-Warteschlange | trägt | Es gibt bewusst keine: Offen ist der Unterschied zum gemeinsamen Stand. Nichts kann doppelt oder in falscher Reihenfolge ausgeführt werden. Nur `deleted`, `halfway` und zurückgenommene Freigaben werden vermerkt |
| Einwilligung und Widerruf | Regel trägt, zwei Lücken | `with`, `hold`, `strip` ist die richtige Aufteilung. Lücke 1: Eine gemeinsame Kennung für Reisendes und Zurückgehaltenes verrät Eingaben (KE, MT-2) und verdeckt einen Rest (MT-1). Lücke 2: Der Server filtert nach Widerruf nur das Tagebuch, weder Dokument noch Entscheidungen |
| Transaktionsgrenzen | eine Stelle reicht nicht | Personenlöschung: Die App liest Zeilen und Gesundheit, danach löscht sie in einer zweiten Anfrage. Die Bedingung gilt nur dem Dokument; eine Zeile, die dazwischen ankommt, wird mitgeleert. `delete_person` (Migration B) prüft alles zusammen, die App ruft es noch nicht auf |
| Alte und neue Apps | **reicht nicht** | Siehe Abschnitt «Schutz vor alten Apps» |

Dazu eine Betriebsschwäche: `navigator.locks` wartet ohne Frist. Ein eingefrorenes Fenster hält den Abgleich in allen
anderen still an (`RESTE-STUFE1.md`, Zeile 8).

**Ursachen der Vorprüfung:** U2 (Gerätekennung als Beleg), U5 (drei Löschregeln) und U7 (derselbe Tag, zwei Kennungen)
sind behoben. U1 (Gesundheit) und U6 (Gerätezustand ohne Klammer) sind gemildert. U3 (Server erzwingt nichts) und
U4 (Löschung in getrennten Anfragen) sind offen und stecken in Teil 3 und 4.

## Neu zu ordnen

Der Aufwand ist eine Schätzung des Umfangs, keine Dauer. Klein: eine Stelle. Mittel: ein Baustein samt Prüffällen.
Gross: mehrere Bausteine, Schemaschritt oder Serverteil, eigene Fremdprüfung.

| Folge | Teil | Behebt | Aufwand | Risiko |
|---|---|---|---|---|
| 1 | Zwei Kennungen je Körperwert (Kern) | KE, MT-1, MT-2 | mittel | gering, Regeln bleiben |
| 2 | Feste Personenkennung (Kontowechsel) | TW-i, TW-j und die Kette davor | gross | mittel: bestehende Personen |
| 3 | Frist an der Abgleichsperre | Zeile 8 | klein | gering |
| 4 | Serverschutz, Stufe A und B | Betreiberentscheidung 3 | A klein, B gross | mittel: trifft alte Apps |
| 5 | Migration B, App ruft `delete_person` | U4, Betreiberentscheidung 4 | mittel | gering, Entwurf liegt vor |
| 6 | Zusammenführen, danach Nachweis | – | gross | siehe unten |

1 und 2 liegen auf getrennten Zweigen und können gleichzeitig laufen, ebenso 4. Teil 6 beginnt erst, wenn 1 bis 5 stehen;
sonst gelten die 2000 Läufe für einen Stand, der sich noch ändert.

**Zu 1.** Die reisende Kennung wechselt nur, wenn sich der reisende Teil ändert. Die zweite steht nur auf dem Gerät und
wechselt mit dem zurückgehaltenen Teil. Prüfbar als Regel: Zwei Bestände, die sich nur im Zurückgehaltenen
unterscheiden, senden dasselbe.

**Zu 2.** Vorschlag: zufällige `person_uid` als eigene Spalte an `athlete_documents`, vom Server nach dem Anlegen
unveränderlich gehalten.

- Eine Spalte, kein Feld im Dokument: Die alte App ersetzt das ganze Dokument und würde das Feld entfernen.
- Zwei Geräte, die dieselbe Person vor der ersten Anmeldung anlegten, einigen sich auf die Kennung der Serverzeile.
  Eine Kennung, die nur jedes Gerät für sich würfelt, löst diesen Fall nicht.
- Beim Mitnehmen ins Team reist sie mit; gesucht wird nur noch nach ihr. Eindeutig je Bestand.
- Wer schon mitgenommen wurde, wird einmal an den Anlagezeitpunkten zugeordnet, nur bei genau einem Treffer. Sonst
  ruht der Gesundheitsabgleich und die App fragt.
- Kleinere Zwischenlösung, falls das zu gross ist: `learnBirths` ergänzt nichts mehr von selbst, jede Mehrdeutigkeit
  fragt. Das verhindert das stille Zusammenführen, lässt aber die Fragen bestehen.

**Zu 6.** Vorab bekannt:

- Schemaschritt `53 → 57` des Kontowechsels muss bei 56 beginnen, sonst werden 54 bis 56 übersprungen.
- Die Migrationsnummer `20261223100000` ist doppelt vergeben (`series_day_lists` hier, `personal_profile` auf
  `cloud/s-supabase-rolle`).
- Startpaket 1523 KB statt höchstens 1500 (fremd). Saat 23 muss danach grün sein.
- «Speicher voll» und «Schreiben abgewiesen» sind im neuen Kern getrennt zu behandeln (SV-a).

## Schutz vor alten Apps (Betreiberentscheidung 3)

**Verlangt:** Bis zur Ablösung hindert der Server alte Apps, geschützte Körperwerte, Gesundheitsangaben oder widerrufene
Einwilligungen zurückzuschreiben.

**Warum SRV-1 allein nicht genügt:** Die Fassungsgrenze soll frühestens nach 14 Tagen und unter 2 % alter Geräte
greifen, und die Einwilligungsregeln ruhen, bis sie steht. In der Übergangszeit wirkt nur, dass ein Widerruf nicht mehr
durch einfaches Einfügen aufgehoben wird. Entscheidungszeilen prüft SRV-1 auch danach nicht.

**Was die alte App heute kann:** Nach «mein Stand gilt» überschreibt sie das ganze Dokument, mit Widerrufenem und ohne
neue Felder. Zeitreihen und Gesundheitszeilen schreibt sie ohne Bedingung und belebt dabei Gelöschtes wieder. Sie
gleicht nur auf Knopfdruck ab und schickt keinen Kopf `kydon-schema/<n>`.

**Grundsatz: überspringen oder bereinigen, nicht abweisen.** Ein Fehler lässt das ganze Paket scheitern; dabei ging nach
der Messung zu SRV-1 schon ein Widerruf verloren.

### Stufe A: ohne Erkennung der App, sofort

| Regel | Wirkung |
|---|---|
| Dokument mit kleinerer `schema_version` als das gespeicherte: Zeile unverändert lassen (`return null` im Auslöser davor) | Die alte App schickt ihre 42 mit. Sie liest «keine Zeile» als Konflikt, meldet ihn und behält ihren Stand. Schützt jedes Dokument, das eine neue App einmal geschrieben hat, auch nach dem Räumen |
| Dokument mit stehendem `deleted_at`, das nicht ausdrücklich zurückgeholt wird: Zeile unverändert lassen | Kein Inhalt unter dem Grabstein |
| Späte Zeilen und Gesundheitszeilen zu einer gelöschten Person werden Grabstein | Steht in Migration B (`series_after_person`, `health_after_person`) |

**Gemessen** ist die erste Regel: Schreiben mit 42 auf ein Dokument mit 56 ändert nichts und gibt keine Zeile zurück,
auch als Einfügen mit Ersetzen. Auf ein Dokument mit 42 geht es weiter durch. Der Auslöser muss alphabetisch vor
`athlete_documents_revision` stehen, sonst steigt der Zähler ohne Änderung.

### Stufe B: Schreiber ohne Kopf `kydon-schema/<n>` gelten als alt

| Ziel | Regel |
|---|---|
| Dokument, das noch keine neue App geschrieben hat | Steht ein Widerruf, fallen neue gesundheitsnahe Angaben heraus. Im Teambestand bleibt stehen, was dort schon stand. Die Feldliste liefert `sensitive_in_document` aus SRV-1 |
| Entscheidungen | Anlass und Metrik nach derselben Regel; fehlt heute überall |
| Tagebuch | vorhanden (`series_day_lists`), bleibt |
| Gesundheitszeilen | Inhalt verschlüsselt, also nicht prüfbar. Endete die Einwilligung für diese Person laut `health_layer_consents`, wird die Zeile übersprungen |
| Einwilligungen | Widerruf nur über die vorgesehene Funktion aufhebbar; schliesst das bedingungslose Ändern mit neuer Zeit |

Danach folgt SRV-1 mit der Fassungsgrenze als Endzustand. Stufe B kann dann entfallen, Stufe A bleibt.

### Grenzen

- **Der Kopf ist fälschbar.** Er schützt vor alten Apps, nicht vor Absicht.
- **Der Preis von Stufe A:** Hat eine neue App das Dokument einmal geschrieben, kommen Dokumentänderungen alter Geräte
  bis zur Aktualisierung nicht mehr an. Messen geht weiter, die Daten bleiben auf dem Gerät. Beim Aktualisieren muss
  das Gerät zusammenführen oder fragen; das ist eigens zu prüfen.
- **Ein Widerruf in der alten App** steht nur verschlüsselt in ihrem Bestand. Den kennt der Server nicht (Fund M3).
- **Freitext** (Notizen) lässt sich nicht auf Gesundheitsangaben prüfen.
- Nach 90 Tagen ist der Grabstein weg, und eine alte App kann die Person neu anlegen. Empfehlung: leere Grabsteine von
  Personen erst nach der Fassungsgrenze räumen.
- Lebt ein **einzelner** gelöschter Eintrag durch die alte App wieder auf, empfehle ich, das vorerst zuzulassen. Er ist
  sichtbar und lässt sich erneut löschen. Überspringen könnte eine neuere Änderung still verlieren.

### Vor dem Bau am echten Stapel zu messen

Mit der echten alten App (`fcb5f5c8`) gegen Datenbank, RLS und alle Auslöser zusammen:

1. «Mein Stand gilt» nach Widerruf, nach Löschung der Person und auf ein Dokument mit neuem Schema.
2. Paket mit 200 Zeilen, darunter eine geschützte: Die übrigen 199 kommen an.
3. Einfügen mit Ersetzen: Der Auslöser läuft zuerst als Einfügen, dann als Ändern. Beide Wege müssen dasselbe ergeben.
4. Altes Gerät mit ungesendeten Messungen wird aktualisiert: nichts fehlt, Unklares wird gefragt.
5. Gegenprobe: Neue App mit gültiger Einwilligung, Räumen und Zurückholen einer Person bleiben unverändert.

## Nicht jetzt

- **Gesundheitszeilen auf die Serverrevision umstellen.** Fachlich richtig, aber gross und ohne offenen schweren Fund.
- **Eine gemeinsame Klammer für den Gerätezustand** und das Aufteilen von `sync.ts` (rund 1900 Zeilen). Beides
  erschwert vor der Auslieferung nur die Prüfung.
- **Eine Warteschlange, ein Ereignisprotokoll oder ein fremdes Abgleichverfahren.** Keiner der offenen Funde
  verschwände dadurch: Kennungen, Personen, alte Apps und Einwilligung müssten dort genauso geregelt werden.

**Wann neu zu urteilen ist:** wenn nach Teil 1 am gemeinsamen Kandidaten noch ein stiller Verlust zwischen neuen Apps
auftritt, dessen Ursache im Vergleich selbst liegt.

## Offen für den Betreiber

1. Stufe A hält Dokumentänderungen alter Geräte zurück, bis sie aktualisiert sind. Empfehlung: ja, mit Hinweis in der
   Auslieferungsnachricht.
2. Feste Personenkennung vor der ersten Auslieferung oder Zwischenlösung mit Nachfrage? Empfehlung: feste Kennung,
   weil Funde dieser Art seit TW-c immer wieder neu auftreten.

## Nicht geprüft

Kein Lauf der App, kein Prüffall, kein echter Stapel, keine Produktion. WebKit und Firefox sind auch in den fremden
Berichten ungeprüft. Die Fremdprüfung wurde gezielt durchsucht, nicht vollständig gelesen. Die Skizzen zu Teil 2 und
Stufe B sind Entwürfe.
