# Entwurf: Rolle «Beides», eigenes Profil getrennt vom Teambestand

Stand: 22.12.2026. Grundlage: [Nachsteuerung 16:00, Ziffer 5](../masterauftraege/04-NACHSTEUERUNG-1600.md),
Ausgangslage in [OFFEN-ROLLE.md](OFFEN-ROLLE.md). Zweite Fassung nach unabhängiger
Entwurfsprüfung. Nichts davon ist eingespielt oder abgenommen.

## 1. Problem

Das eigene Profil eines Trainers liegt heute als gewöhnliche Zeile in `athlete_documents` und
`athlete_series` unter seiner `owner_id`. Genau dieser Bestand ist der Teambestand: `can_use_pool(owner)`
öffnet ihn allen Teammitgliedern. Dazu kommt:

- Die Kennung ist oft `athlete-1`, also in jedem Konto gleich.
- «Eigenes Profil» heisst nur «`isSelf` und ohne Namen». Wer sich einen Namen gibt, verliert das Merkmal.
- Ein Teammitglied mit «Beides» legt sein eigenes Profil im Bestand des **Inhabers** ab.
- Es gibt eine einzige Einwilligung je Konto, obwohl eigene und betreute Daten verschiedene Fragen sind.

## 2. Entscheidung

**Eigene Tabellen statt einer Spalte in den vorhandenen.**

| Weg | Dafür | Dagegen |
|---|---|---|
| Spalte `scope` in den vorhandenen Tabellen | weniger Tabellen | Eine ältere App-Fassung kennt die Spalte nicht, liest alle Zeilen der `owner_id` und mischt sie. Jede vorhandene und künftige Funktion mit `can_use_pool` müsste daran denken. |
| Nur RLS auf die Zeile | klein | Das Mitglied stösst weiter auf die versteckte Zeile (gleiche Kennung), sein Abgleich bleibt hängen. Der gemeinsame Zähler verrät Aktivität. |
| **Eigene Tabellen** | Trennung gilt von Bau her, ältere Apps sehen nichts, ein vergessener Filter gibt nichts frei | drei Tabellen und zwei Funktionen mehr |

**Kennung.** Ein eigenes Profil heisst `own-<uuid>`. Daran erkennt es jede Stelle, unabhängig von Name
und `isSelf`. Der Server erzwingt es in beide Richtungen: persönliche Tabellen nehmen nur `own-…`, der
Teambestand nimmt nie `own-…`. Je Konto lebt höchstens **ein** persönliches Profil; so lässt sich darüber
kein betreuter Athlet an der Stufenzählung vorbeiführen.

**Geltungsbereich.** Nicht nur «Beides»: Jedes Konto, das ein Team führt oder einem beitritt, trennt vorher
sein eigenes Profil ab. Reine Athletenkonten ohne Team bleiben unverändert.

## 3. Server

| Tabelle | Inhalt | Zugriff |
|---|---|---|
| `personal_documents` | wie `athlete_documents` | lesen, anlegen, ändern nur `auth.uid() = owner_id`; Löschen nur als Grabstein; höchstens ein lebendes je Konto |
| `personal_series` | wie `athlete_series` | lesen wie oben, schreiben nur über `push_personal_series` |
| `personal_sync_revisions` | eigener Zähler samt `purged_through` | nur lesen, nur eigene Zeile |
| `moved_profiles` | alte Kennung, `createdAt` des Profils, neue Kennung | nur lesen, nur eigene Zeile; geschrieben nur von der Übernahme. Teammitglieder erhalten über `moved_in_pool` alte Kennung und `createdAt`, nie die neue |

- Nichts davon ruft `can_use_pool` auf. `push_personal_series(p_rows)` nimmt **keinen** Inhaber entgegen, er
  ist immer `auth.uid()`. DELETE und TRUNCATE sind ausdrücklich entzogen.
- **Keine Wiederbelebung:** Steht Kennung **und** `createdAt` in `moved_profiles`, weist ein Trigger am
  Teambestand jede Änderung ab, die den Grabstein aufhebt. Das Gerät sieht einen Konflikt und liest den
  Grabstein erneut. Diese Grabsteine nimmt `purge_expired` aus, sonst liesse sich die Zeile nach 90 Tagen neu
  anlegen. Grabsteine tragen nie Inhalt, und derselbe Schutz gilt für
  `athlete_series`: Früher ausgelieferte Fassungen schreiben beides unmittelbar in die Tabellen. `createdAt` gehört dazu, weil `athlete-1` für eine andere Person gültig bleibt.
- Der verbundene **eigene** Trainer erhält Meldungen wie bisher. Die Übernahme selbst löst keine aus.
- Kontolöschung und Aufbewahrung umfassen alle vier Tabellen.
- `pool_measured_count` bleibt; persönliche Tabellen werden nicht gezählt.

## 4. Gerät und Abgleich

- Ein Bestand auf dem Gerät, aufgeteilt nach Kennung. Zwei Läufe mit eigenem Lesestand, eigenem
  gemeinsamem Stand, eigenen Löschvormerkungen, Konflikten und Einwilligungsmerkern. Jeder Lauf liest und
  schreibt nur seine Teilmenge. Scheitert einer, läuft der andere trotzdem.
- Bei Poolwechsel, Beitritt, Austritt und Entfernen aus dem Team bleibt `own-…` unberührt.
- Mit umzustellen: `countPending`, `readConflicts`, `decideConflict`, `unsentOnly`, `leavePool`,
  `forgetSharedState`, `clearSyncState`, Zweitschrift, Wiederherstellungspunkte, `RestoreSheet`.
- **Alle Stellen, an denen ein eigenes Profil entsteht**, vergeben die neue Kennung: `emptyAthlete`,
  `switchArea`, Räumen, leere Teamhälfte. Ein frisches, leeres Profil weicht dem vorhandenen persönlichen.
- **Übergabe und fremde Sicherung:** `own-…` wird immer durch eine gewöhnliche Kennung ersetzt und
  `isSelf` gelöscht. Sonst gälte das Profil eines Athleten beim aufnehmenden Trainer als dessen eigenes.
- Ausleitungen des Trainerbereichs enthalten das eigene Profil nicht; die vollständige Sicherung schon, mit Hinweis.
- Betroffen ist `sync.ts`, geändert **erst nach der Zusammenführung der P0-Korrekturen**.
- Zu klären mit der Koordination: Die Datenform bleibt gleich, trotzdem empfiehlt sich eine neue Schemafassung.
  Sonst schickt ein noch offener alter Tab `own-…` in den Teambestand, wird abgewiesen, und sein Abgleich steht.

## 5. Übergang bestehender Bestände

**Nie automatisch.** Die App bietet die Trennung an und verlangt sie vor Einladung und Beitritt. Bestehende
Teams werden beim nächsten Start gefragt. Vor dem Ja steht, was geschieht:

- «Welches Profil sind Sie?», auch «keines davon».
- Alle eigenen Geräte sollen vorher aktualisiert und abgeglichen sein. Eine ältere Fassung behandelt die
  Übernahme als Löschung; Angaben, die nur auf jenem Gerät liegen (importierte Aktivitäten,
  Gesundheitsangaben ohne Abgleich, Saisonhöhepunkte), gingen dort verloren.
- Ausleitungen und lokale Sicherungen auf Geräten der Mitglieder holt die Übernahme nicht zurück.

**Inhaber:** `claim_own_profile(from, created_at, to, expected_revision)` in **einer** Transaktion.

1. Dokumentzeile, dann beide Zähler sperren; Inhaberschaft, `createdAt`, Revision und «noch kein eigenes Profil» prüfen.
2. Dokument und Reihen unter der neuen Kennung übertragen, **samt Grabsteinen** der Reihen (ohne Inhalt).
   Sonst lüde ein zweites Gerät gelöschte Einträge neu hoch.
3. Kennung in den eigenen `health_entries` **und `health_shares`** nachziehen. Ohne die zweite Tabelle liesse
   sich eine Freigabe an den Trainer nicht mehr widerrufen.
4. `moved_profiles` schreiben, alte Zeile mit Grabstein versehen.

Ein zweiter Aufruf mit gleicher Kennung und gleichem `createdAt` gibt die vergebene Kennung zurück, solange
das Ziel lebt, und zieht nur liegen gebliebene Gesundheitszeilen nach.

**Regeln für den Abgleich am Gerät (Schritt 5), aus der Prüfung der Migration:**

- Eine leere Antwort auf das Schreiben eines übernommenen Profils heisst nicht «jemand war schneller»: über
  `moved_in_pool` erkennen und nicht wiederholen, sonst endet jeder Lauf mit «unknown».
- «Früher vom Konto bekannt, dort nicht mehr vorhanden» gilt als gelöscht, nicht als neu.
- Liegen gebliebene Gesundheitszeilen unter der alten Kennung (dort stand unter der neuen schon etwas) gehören
  nie einer anderen Person: Der Gesundheitsabgleich überspringt Kennungen aus `moved_profiles`, deren Zeilen
  älter sind als das Profil, das heute so heisst.
- `push_series` meldet `ok` ohne Revision, wenn ein übernommenes Profil dort ganz fehlt: wie `gone` behandeln.
- Verklemmung (`40P01`) und veralteter Stand (`40001`) werden wiederholt.
- Auch das Zurückspielen einer eigenen Sicherung benennt um (`movedLocally`), sonst kommt `athlete-1` als neue
  Person zurück.

**Teammitglied:** kein Übernehmen und kein Kopieren aus dem Bestand des Inhabers. Es beginnt mit einem leeren
eigenen Profil. Liegt sein Profil im Teambestand, gibt der Inhaber es über die vorhandene Übergabe heraus.

**Zweites Gerät:** benennt lokal um, **bevor** Gesundheits- und Teamabgleich laufen, aber nur, wenn der lokale
Bestand der eigene ist und `createdAt` mit `moved_profiles` übereinstimmt; sonst fragt es. Dabei:

- Vom gemeinsamen Stand bleiben die Fingerabdrücke; Revisionen werden ungültig, der Lesestand leer.
- Der Lesestand der Gesundheitsangaben wird gelöscht. Künftig hält ein unbekannter Athlet ihn an.
- Testtage, aktiver Athlet, zuletzt gewählter Athlet und Zweitschrift ziehen mit.

**Geräte der Mitglieder:** Der Grabstein entfernt das Profil auch aus Wiederherstellungspunkten.
«Meine behalten» wird dafür nicht angeboten.

## 6. Einwilligungen

`sensitive_consents` hat eine Zeile je Konto, und ausgelieferte Fassungen schreiben mit diesem Schlüssel;
sie bleibt. Neu: `sensitive_consent_scopes` mit Schlüssel `(user_id, scope)`, `scope` = `own` oder
`managed`, je mit Fassung, Zeitpunkt, Widerruf und Altersbestätigung; RLS nur eigene Zeilen.

- Übernommen wird nur nach Art: `self` → `own`, `coach` → `managed`. Aus einer Trainererklärung entsteht
  **nie** eine Einwilligung für eigene Daten.
- Vor der Übernahme wird nach `own` gefragt. Bei Nein gibt es vorerst **keine Übernahme**: Der alte Ort wird
  dabei geleert, und ein Gerät ohne Einwilligung hält gesundheitsnahe Angaben absichtlich zurück, hat sie
  also nicht sicher lokal. Der Weg ohne Inhalt kommt erst, wenn das Gerät das Profil vorher ungefiltert
  sichert. Bis dahin bleibt: mit einem leeren eigenen Profil beginnen.
- Ein Widerruf im neuen Bereich wirkt nur dort. Ein Widerruf aus einer **älteren** Fassung kennt keine
  Bereiche und wirkt auf **beide**. Die alte Zeile wird nur
  widerrufen, wenn es die Betreuten betrifft oder keine Einwilligung mehr gilt: Ältere Geräte räumen auf ihren
  Widerruf hin den **ganzen** Teambestand. Folge: Solange das eigene Profil noch im Teambestand liegt, senden
  ältere Fassungen eigene Angaben trotz Widerruf von `own` weiter. Die Oberfläche bietet den getrennten
  Widerruf deshalb erst nach der Trennung an; davor gilt ein Widerruf für alles.

## 7. Tarif

- Ein laufendes **eigenes** Trainerprodukt gibt im Athletenbereich die Pro-Funktionen, nicht Elite.
  Coach Free und die Stufe eines fremden Teams geben nichts.
- Abgeleitet, nicht geschrieben: keine Zeile in `entitlements`. Preise und Produkte bleiben unverändert.
- Dieselbe Regel an der Serverschranke von `phrase` (vorher erst ab Coach Pro).
- Plus und Pro lehnt die Kasse bei tragender Trainerstufe **serverseitig** ab. Elite bleibt kaufbar.

## 8. Hinweise zur Datenschutzerklärung (Vorschlag, rechtliche Prüfung offen)

Nicht in `texts.ts` eingebaut. Zu prüfende Aussagen:

1. Konten mit eigenen Tests **und** betreuten Personen: Rolle und das Merkmal «testet sich selbst» werden gespeichert.
2. Eigene Angaben liegen getrennt vom Teambestand; Teammitglieder haben darauf keinen Zugriff.
3. Für eigene und für betreute gesundheitsnahe Angaben gelten getrennte Einwilligungen mit getrenntem Widerruf.
4. Beim Übergang werden vorhandene eigene Daten verschoben. Gespeichert bleibt ein Vermerk mit alter und neuer
   Kennung. Ausleitungen und lokale Sicherungen anderer Teammitglieder sind nicht erfasst.

## 9. Reihenfolge und Nachweis

| Schritt | Inhalt | Wartet auf |
|---|---|---|
| 1 | Tarifregel in `entitlement.ts`, `phrase` und Kasse | – |
| 2 | Migration: Tabellen, RLS, Funktionen, Übernahme, Einwilligungen; zweimal lokal eingespielt | – |
| 3 | Echte RLS-Prüfung: Inhaber, Mitglied, ehemaliges Mitglied, Fremder, ohne Anmeldung | 2 |
| 4 | Fachlogik: Kennung, Aufteilung, Übergangsentscheid (`src/domain`) | – |
| 5 | Zweiter Lauf in `sync.ts`, Umbenennung auf dem Gerät | P0-Zusammenführung |
| 6 | Oberfläche: Frage beim Übergang, zwei Einwilligungen, 8 Sprachen | 5 |
| 7 | Szenarien gegen den echten Stack | 5, 6 |

Pflichtszenarien in Schritt 7: Mitglied hat ungesendete Änderungen am übernommenen Profil; altes Gerät mit
rein lokalen Angaben; Mitglied mit eigenem `athlete-1` im Bestand des Inhabers; Gesundheitsabgleich vor dem
Umbenennen; neues Mitglied bringt `athlete-1` mit und trifft auf den Grabstein; gelöschter Reiheneintrag
bleibt auf dem zweiten Gerät gelöscht.

Bis Schritt 7 bestanden ist, gilt «Beides» mit Team **nicht** als getrennt und wird nicht so beschrieben.

## 10. Für den Betreiber gesammelt

- Rechtliche Prüfung der Einwilligungstexte und der Punkte aus Abschnitt 8.
- Wer schon Plus oder Pro bezahlt und ein Trainerprodukt hat: Hinweis zur Kündigung (Vorschlag) oder verrechnen?
