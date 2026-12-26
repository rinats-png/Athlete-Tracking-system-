# KYDON — Architektur

Stand: 26.09.2026. Beschreibt, **wie** KYDON gebaut ist. Was es können soll,
steht in [prd.md](prd.md).

Für wer hier Code ändert — Mensch oder Claude: Die Abschnitte 16 bis 21 sind
die Regeln. Wer eine davon brechen müsste, hält an und fragt (Abschnitt 21).

---

## 1. Überblick

```
┌───────────────────────── Gerät (PWA) ──────────────────────────┐
│  React 19 · React Router 7 · Tailwind 4 · i18next (8 Sprachen)   │
│                                                                   │
│  features/*  ──►  domain/* (reine Logik)  ◄──  data/* (Kataloge)  │
│       │                                                           │
│       ▼                                                           │
│  lib/store  ── localStorage `kydon.data.v1` (zod, Schema v56)     │
│       │                                                           │
│  lib/supabase/sync ──────────────┐   Service Worker (Workbox)     │
└──────────────────────────────────┼────────────────────────────────┘
                                   │ HTTPS / WSS (nur mit Konto)
┌──────────────────────────────────▼────────────────────────────────┐
│ Supabase: Postgres + RLS · Auth · Edge Functions · Cron · Vault   │
│   athlete_documents / athlete_series · entitlements · teams …     │
└───────────────┬───────────────────────────────┬──────────────────┘
                ▼                               ▼
             Stripe                        Web Push (VAPID)
```

Drei Grundentscheidungen tragen alles Weitere:

1. **Konto Pflicht, Gerät zuerst.** Ohne Konto kommt niemand in die App
   (seit 13.10.2026). Gemessen und gespeichert wird trotzdem zuerst auf dem
   Gerät — ist die Anmeldung einmal da, startet die App auch ohne Netz. Mit
   dem Konto gleicht das Gerät automatisch ab (`useAutoSync`); der Server ist
   Sicherung, Abgleich zwischen Geräten und Zusammenarbeit im Team. Im Profil
   lässt sich der Abgleich ausschalten, mit einem Fenster, das die Folgen
   nennt. Die Demo gleicht nie ab, die Gesundheitsschicht hat ihren eigenen,
   verschlüsselten Weg.
2. **Fachlogik ist rein.** Alles, was rechnet (Einordnung, Messfehler, Score,
   Berechtigungen), liegt in `src/domain` als Funktion ohne React und ohne I/O —
   deshalb in Playwright ohne Browser prüfbar.
3. **Der Server entscheidet über Geld und Zugriff.** Freischaltungen schreibt
   nur der Stripe-Webhook; Zugriff auf Daten regelt RLS. Der Client zeigt an,
   er gewährt nicht.

## 2. Technologie

| Schicht | Wahl |
|---|---|
| Sprache / Build | TypeScript 5.7, Vite 6, `tsc -b && vite build` |
| UI | React 19, React Router 7 (`createBrowserRouter`, Bildschirme lazy) |
| Styling | Tailwind 4, CVA, eigene Primitives in `src/components/ui` |
| Schriften | IBM Plex Sans / Mono, Saira Condensed (lokal gebündelt) |
| Diagramme | Eigenes SVG (`src/components/charts`), keine Chart-Bibliothek |
| i18n | i18next + react-i18next, 8 Sprachen |
| Validierung | zod |
| Backend | Supabase (`@supabase/supabase-js` 2) |
| PWA | vite-plugin-pwa (Workbox, `prompt`, übernommen beim Bildschirmwechsel) |
| Tests | Playwright 1.62 |
| Auslieferung | Netlify, statisch |

Kein globaler State-Manager: der Datenbestand liegt in einem React-Context
(`src/lib/store/AppDataProvider.tsx`), Abrechnung in `BillingProvider`.

## 3. Quelltext

```
src/
  App.tsx            Router; Intro, Willkommen, Onboarding vor dem Router
  routes/AppShell    Hülle mit Kopf und Navigationsleiste
  features/          Bildschirme je Bereich (siehe unten)
  domain/            reine Fachlogik (~50 Module)
  data/              statische Kataloge: Tests, Sportarten, Referenzen, Preise …
  lib/
    store/           lokaler Bestand, Schema, Migrationen, Backup, Übergabe
    supabase/        Client, Auth, Sync, Serien, Gesundheit, AVV, Analytics
    health/          Ende-zu-Ende-Verschlüsselung der Gesundheitsdaten
    metrics/         abgeleitete Kennzahlen (Kraft, Ausdauer)
    export/          CSV, ICS
    scoring.ts       Radar-Profil (Client-Port der SQL-Funktionen)
  components/        ui/, charts/, signature/, body/
  i18n/              Sprachen, Wörterbücher, Inhaltsergänzung
  types/             domain.ts, supabase.ts (generiert)
```

**Feature-Ordner:** admin, analysis, assessments, auth, billing, coach, cockpit,
dashboard, diagnostics, diary, health, history, intro, legal, nutrition,
observations, onboarding, overview, profile, push, report, shared, sport, tests,
training.

**Routen** (deutsche Pfade): `/` Übersicht · `diagnostik/…` · `sport/:id` ·
`batterie/:slug` · `tests/:slug` · `ergebnis/:id` · `verlauf/…` · `analyse` ·
`trainer/…` (Gruppentest, Testtag, Vergleich, Gruppenbericht, Heatmap,
Nachweis) · `bericht`, `einseiter` · `tagebuch`, `training`, `cockpit`,
`ernaehrung`, `gesundheit`, `peakweek`, `sportmodul` · `profil`, `preise`,
`team/beitreten` · Rechtsseiten.

Abhängigkeitsrichtung: `features → domain, data, lib, components`;
`domain → data`; `domain` importiert nie aus `features` oder `lib/supabase`.

## 4. Datenmodell auf dem Gerät

- **Speicher:** localStorage, Schlüssel `kydon.data.v1`
  (`src/lib/store/localStore.ts`).
- **Schema:** `src/lib/store/schema.ts`, zod, `CURRENT_SCHEMA_VERSION = 26`.
- **Wurzel:** `version`, `branding`, `lastExportAt`, `role` (`solo` | `coach`),
  `athletes[]` (mindestens einer), `activeAthleteId`, `testDays[]`.
- **Je Athlet:** Profil, Ergebnisse, Beobachtungen, Tagebuch, Einheiten
  (Workout → Übung → Satz), Mahlzeiten, Entscheidungen, Cockpit-Schwellen,
  Gesundheit (Labor, Symptome, Zyklus, Medikamente, Fotos), Peak Week.
- **Migrationen:** `MIGRATIONS` in `schema.ts`, je Version eine benannte
  Funktion. Zusicherungen: kein Datenverlust; ein neuerer gespeicherter Stand
  wird nicht angefasst, sondern gemeldet; Importe werden validiert und mit
  benanntem Fehler abgelehnt (`newer_version`, `unknown_format`,
  `storage_full`, `invalid_json`).
- **Weitere Schlüssel:** `kydon.sync.v1` (Sync-Zustand), `kydon.sync.base.v1`
  (letzter gemeinsamer Stand je Datensatz und offene Konflikte), `kydon.sync.next.v1`
  (derselbe, vorgemerkt, während ein Abgleich speichert; sonst leer), `kydon.sync.user`
  (welchem Konto der Bestand gehört), `kydon.sync.epoch` (Räumungsstand, §5),
  `kydon.unsent.v1` (Verzeichnis der Sicherungen mit Ungesendetem),
  `kydon.workout.active.v1` (laufende Einheit; mit `:<Konto>` die eines Kontos,
  dessen Bestand gerade nicht hier liegt), `kydon.quarantine.v1` (Rohwerte, die
  beim Laden abgewiesen wurden, zum Bestand gehörig wie die laufende Einheit),
  `kydon.sync.deleted.v1:<Konto>` (gelöschte Personen und Löschmarken der
  Gesundheitsschicht, solange der Bestand des Kontos nicht hier liegt), `kydon.gone.v1:<Konto>` (wer aus dem
  Bestand verschwunden ist, §5), `kydon.push.v1` (wer Push hier eingeschaltet
  hat; mit `kydon.push.leaving.v1` und `kydon.push.left.v1:<Konto>`:
  `docs/push.md`), `kydon.theme`,
  `kydon.locale`, `kydon.coachStatus.v1` (letzter Zählstand), `kydon.billing.mode`.
  Alte `baseline.*`-Schlüssel werden beim Start umbenannt (`migrateStorage.ts`).

## 5. Synchronisierung

Datei: `src/lib/supabase/sync.ts`. Nur mit Konto und eingeschaltetem Sync.

| Ebene | Tabelle | Inhalt | Schreiben |
|---|---|---|---|
| Dokument | `athlete_documents` | ein JSON je Athlet: Profil, Ergebnisse, Pläne, Notizen | Update nur mit `revision = erwartet` |
| Serie | `athlete_series` | eine Zeile je Eintrag (Tagebuch, Einheit, Entscheidung, Mahlzeit) | `rpc('push_series')`: je Zeile Vergleich-und-Setze gegen die Revision, Löschen als Grabstein |

- **Die Fassung der App steht auf jeder Anfrage:** `X-Client-Info:
  kydon-schema/<CURRENT_SCHEMA_VERSION>` (`CLIENT_INFO` in `supabase/client.ts`), sonst nichts über
  Gerät oder Person. Nur daran kann der Server alte Fassungen später erkennen; abgewiesen wird
  heute keine. Kein eigener Kopf: der könnte an der Freigabe für fremde Herkunft scheitern.
- **Reihenfolge sagt der Server, nicht die Geräteuhr.** Jeder Schreibvorgang
  bekommt im Trigger die nächste Revision des Bestands (`sync_revisions`,
  Migration `20261222100000`). Geräte lesen «alles über Revision N».
- **Drei Stände je Datensatz** (`domain/syncMerge.ts`, `domain/syncSeries.ts`):
  letzter gemeinsamer (Fingerabdruck), hiesiger, fremder. Eine Seite geändert →
  sie gilt. Beide verschieden, oder gelöscht gegen geändert → Konflikt: jede
  Seite behält ihre Fassung, das Profil stellt sie gegenüber (meine / andere /
  beide), alles Übrige gleicht weiter ab. Körperwert, Profil,
  Stammangaben und Trainingsblock werden Feld für Feld verglichen.
- **Kennung je Eintrag** (`domain/entryStamps.ts`, Schlüssel `eintrag`): Diese vier tragen je Feld
  eine Kennung der letzten Eingabe; sie zählt im Fingerabdruck mit. Sonst sähe ein Wert, der
  geleert und gleich wieder eingetragen wurde, für ein Gerät ohne Netz unverändert aus. Vergeben
  wird sie an einer Stelle (`trackDays`), eine Antwort «meine Fassung» bekommt eine neue.
  Alles, was als Ganzes verglichen wird (Messergebnis, Einheit, Termin, Mahlzeit …), trägt eine
  einzige je Datensatz. Hängt daran etwas, das ohne Einwilligung nicht reisen darf (auch an der
  Erledigung eines Plans), hat sie zwei Hälften: Die zweite gilt nur dafür und bleibt mit zurück (`domain/travelling.ts`).
- **Ein Tag im Tagebuch** folgt der Tagesregel (`domain/syncDay.ts`, `trackDays.ts`,
  `syncDays.ts`; [sync/TAGESREGEL.md](sync/TAGESREGEL.md)): Je Feld stehen in der Zeile
  unter `felder`, was gilt und was abgelöst ist. Zusammenführen heisst vereinigen; gelten
  verschiedene Werte, wird auf allen Geräten gefragt. Ein geleerter Tag bleibt als leere
  Zeile stehen. Die Listen reisen nie im Dokument.
- **Personenkennung** (`domain/birth.ts`, `supabase/personUid.ts`, Spalte `athlete_documents.person_uid`, Migration
  `20261223240000`, ab Schema 58): eine Zufallszahl je Person, vergeben beim ersten Eintrag, am Server unveränderlich und
  je Bestand eindeutig. Sie steht neben dem Dokument, nie darin, und reist beim Mitnehmen mit ins Team. Nur sie
  belegt, dass zwei Einträge dieselbe Person sind; Anlagezeitpunkte trennen, sie verbinden nicht. Zeilen von früher
  tragen keine: Dann ruht der Gesundheitsabgleich im Team, und `SelfQuestion` fragt. Die Antwort steht nur auf dem Gerät,
  schreibt keine Kennung und lässt sich bestreiten (`disputeSelf`); bis zur neuen Antwort ruht er wieder. Im eigenen Konto gilt eine
  lebende Zeile mit derselben Bestandskennung weiter als dieselbe Person. Fehlt die Spalte, gleicht die App ohne sie ab.
- **Widerruf der Zweitschrift** (`supabase/healthWithdrawal.ts`): Der Server führt ihn (`my_health_state`). Gilt einer, liest und schreibt der
  Gesundheitsabgleich nichts, und am Gerät bleibt alles: Fehlende Zeilen heissen dann nicht «gelöscht». Wieder erlaubt wird nur ausdrücklich.
- **Falsche Personenzuordnung** (`profile/WrongPersonPanel.tsx`, `health/SelfQuestion.tsx`): den Umzug beantragen (`profile/PersonMove.tsx`), melden und den Abgleich anhalten. Umgehängt wird in der App nichts, das tut nur der Betreiber nach seiner Prüfung.
- **Von Trainern Gelöschtes** (`domain/trainerDeleted.ts`, `supabase/trainerDeleted.ts`, `coach/TeamDeleted.tsx`): Der Inhaber holt es zurück oder löscht es endgültig; danach gleicht das Gerät ab.
- **Aufgehobenes** (`domain/heldEntries.ts`, `athlete_series_held`): Was eine ältere App an einer neueren Zeile ändern
  wollte oder was der Server keiner Person sicher zuordnen kann, liest jeder Lauf und fragt je Eintrag. Der Vermerk
  geht erst, wenn die Antwort im Konto steht. `athlete_series_settled` ist für Nutzer gesperrt; der Server führt sie selbst.
- **Eine Person hält die anderen nicht auf:** Weist der Server Dokument oder Gesundheitszeilen einer Person ab (`PT409`),
  wartet nur sie. Im Team löscht eine Person nur der Inhaber; bei einem Mitglied steht sie in `ownerOnly`, gesendet wird nichts, und die App sagt es.
- **Zwei laufende Pläne** bleiben beide; der Nutzer wählt, der andere pausiert.
- **Löschungen** stehen als Marken im Bestand (`deletions`, zentral gesetzt von
  `markDeletions`). Was ohne Marke fehlt, gilt nicht als gelöscht.
- **Warteschlange** ist der Unterschied zum gemeinsamen Stand (`countPending`),
  keine eigene Liste; sie übersteht jeden Abbruch.
- **Wiederherstellen** (`domain/restore.ts`) ergänzt nach Vorschau und Auswahl,
  sichert davor in IndexedDB (letzte drei) und lässt sich rückgängig machen.
- **Pool:** Beide Tabellen sind nach `owner_id` geschlüsselt. Ein Trainer im
  Team arbeitet im Bestand des Inhabers; `rpc('my_pool_owner')` liefert,
  welcher Pool gilt. Beim Wechsel wird der lokale Bestand ersetzt; beim
  Beitreten kommt der eigene Bestand nur mit ausdrücklicher Wahl mit.
- **Herkunft** (`syncState.ts`): Der Bestand gehört dem Konto, das ihn anlegt
  (`kydon.sync.user`), und einem Pool (`kydon.sync.v1`). Beides, der gemeinsame
  Stand und die Löschvormerkungen bleiben, solange die Daten bleiben, also auch
  nach dem Abmelden. Ein anderes Konto übernimmt, entscheidet und löscht hier
  nichts still. Die Zweitschrift trägt dieselben Angaben; ohne bekannten
  Besitzer wird sie als Sicherung beiseitegelegt (`setAside` in `unsent.ts`).
- **Jedes Konto hat seinen Platz** (`store/place.ts`, `store/parkedStore.ts`): Im
  Gerätespeicher liegt immer der Bestand dessen, der hier arbeitet. Meldet sich
  ein anderes Konto an, kommt der vorige als Ganzes auf den Platz seines Kontos
  (`parked:<Konto>` in IndexedDB), und der des neuen rückt nach: Bestand,
  Herkunft, gemeinsamer Stand, laufende Einheit, Abgewiesenes, Zweitschrift,
  Einstellungen. Beiseite geht jeder Schlüssel, der nicht in `STAYS` steht; ein
  neuer gehört also von selbst zum Konto. Gewechselt wird, bevor die App den
  Bestand zum ersten Mal liest (`App.tsx`), und nur, wenn wirklich jemand
  anderes kommt. Ein abgebrochener Wechsel läuft beim nächsten Start zu Ende
  (`kydon.moving.v1`). Kommt das erste Konto zurück, ist alles wie vorher, und
  Ungesendetes geht hinaus. Verschlüsselt ist der Platz nicht: die App zeigt und
  sendet ihn unter keinem anderen Konto, mehr verspricht er nicht.
- **Bestand ohne Konto** (`store/unowned.ts`, `features/auth/OwnerQuestion.tsx`):
  Die bis Dezember 2026 ausgelieferte Fassung vermerkte keinen Besitzer. Steht
  beim Start niemand angemeldet und nennt der Bestand kein Konto, bekommt er
  statt eines Kontos eine eigene Kennung (`isUnowned`) und gilt damit überall als
  fremd. Nach der Anmeldung fragt die App, vor dem ersten Lesen: «Ja» übernimmt
  ihn (hat das Konto hier schon einen eigenen, kommt er als Sicherung dazu),
  «Nein» legt ihn unter seiner Kennung beiseite, gelöscht wird nichts. Gefragt
  wird nach jeder neuen Anmeldung wieder, auch nach einem falschen «Nein». Leere
  Bestände und reine Beispieldaten sind keine Frage wert. Wer angemeldet bleibt,
  behält seinen Bestand ohne Frage.
- **Fremder Bestand** (`store/foreignStore.ts`): Ging der Wechsel nicht (kein
  IndexedDB, kein Platz), liegt der fremde Bestand noch da. `loadData` gibt ihn
  nicht heraus, `commitStore` schreibt nicht hinein. Der Hinweis steht über
  jedem Bildschirm, also vor der Messung, und bietet den Wechsel noch einmal an.
  Eine trotzdem gemachte Eingabe geht nicht verloren: sie liegt als Sicherung
  für das Konto da, unter dem der Reiter geöffnet wurde (`foreignKeep.ts`). Bis
  sie dort liegt, steht sie in `kydon.unsent.entering.v1`, auch über ein
  Neuladen hinweg. Löscht jemand sein eigenes Konto, geht von diesem Gerät nur,
  was ihm gehört (`wipeAccount` in `store/wipeDevice.ts`); `wipeDevice` räumt
  weiter alles und sagt vorher, dass Fremdes mitgeht.
  Geräumt wird in einem Zug, der einen Abbruch übersteht: der Vermerk
  `kydon.clearing.v1` steht, bevor etwas gelöscht wird, und fällt erst, wenn
  IndexedDB leer ist. Bis dahin liest dort niemand; der nächste Start räumt zu
  Ende (`finishClearing` in `backup.ts`).
- **Fenster des früheren Kontos** (`features/shared/WindowCover.tsx`): Hat sich in
  einem anderen Fenster jemand anderes angemeldet oder das Konto abgemeldet
  (`signedOut` in `session.ts`), wird der ganze Inhalt verdeckt,
  auch offene Dialoge. Verdeckt, nicht verworfen: die Bildschirme bleiben stehen
  und sind wieder da, wenn sich das Konto wieder anmeldet. Bis dahin übernimmt das
  Fenster auch keinen fremden Bestand.
- **Eine Eingabe gehört ihrer Person** (`domain/goneAthletes.ts`). Die App wechselt
  die gewählte Person nie von selbst. Verschwindet sie (anderswo gelöscht), zeigt
  der Reiter sie weiter, bis jemand weitergeht; was noch für sie eingetragen wird,
  liegt danach als Sicherung mit ihrem Namen da. Geprüft wird an einer Stelle vor
  dem Schreiben (`aimed` und `commitStore`), nicht an jedem Weg, auf dem die Person
  wechseln kann: eine Handlung rechnet für die Person, die gezeigt wurde, als sie
  begann. Dass jemand fehlt, übersteht ein Neuladen (`kydon.gone.v1:<Konto>`,
  höchstens 48 Stunden, nie abgeglichen). Eine laufende Einheit trägt ihre Person.
  Beendet wird sie nur, wenn deren Löschung bekannt ist (Löschmarke) und kein
  Fenster sie mehr zeigt (`lib/personShown.ts`). Dass die Person im Bestand fehlt,
  genügt nicht: Auf einem frischen Gerät kommt sie vielleicht erst an, und ein
  Bestand aus einer neueren Fassung lässt sich nicht lesen. Im Zweifel bleibt die
  Einheit liegen, und nie endet sie ohne Sicherung oder Hinweis.
  **Frisches Gerät:** Weicht nur der leere Platzhalter den Personen vom Konto, hat
  niemand die Person gewechselt. Ein Bildschirm, auf dem schon etwas eingetippt
  oder angetippt ist, bleibt stehen (`routes/screenKey.ts`); bei jedem echten
  Wechsel beginnt er neu. Kam eine Person an, gehört ihr, was für den Platzhalter
  begonnen wurde, auch wenn inzwischen jemand anderes gewählt ist. Kamen mehrere
  an, wird erst nach «Weiter» gespeichert, für die dann gewählte; eine laufende
  Einheit trägt bis dahin `undecided` und lässt sich von jeder weiterführen.
- **Konto löschen ohne klare Antwort** (`supabase/deletionNote.ts`): Ging die
  Antwort verloren, weiss niemand, ob es das Konto noch gibt. Der Vermerk steht
  vor der Anfrage; das Profil bietet dann an, die Daten dieses Kontos vom Gerät
  zu entfernen. Von selbst räumt die App nicht, und eine abgelaufene Sitzung
  allein ist kein Grund.
- **Tor für alle anderen Schreibaufrufe** (`supabase/outgoing.ts`): Kalender-Abo,
  Push, Planzuweisung, Freigaben, KI-Texte, Kasse. `outgoing('store')` für
  Inhalte aus dem Bestand: er muss dem angemeldeten Konto gehören.
  `outgoing('account')` für Handlungen am Konto selbst (widerrufen, abbestellen):
  die darf auch, wer vor einem fremden Bestand sitzt, aber nicht aus einem
  Reiter, der noch unter einem anderen Konto offen steht. Geschrieben wird über
  `send`, das unmittelbar vor der Anfrage noch einmal prüft. Was auf Netz wartet
  (Widerruf der KI-Einwilligung), trägt sein Konto und wartet auf genau dieses.
  `tests/ausgehend.spec.ts` durchsucht den Quelltext: ein neuer Schreibaufruf
  ohne Tor fällt dort auf.
- **Bindung:** Ein Lauf gilt für Konto, Pool und Räumungsstand
  (`kydon.sync.epoch`), mit denen er begann, und prüft sie vor jedem
  Vergleichen, Speichern und Schreiben. Der Räumungsstand wechselt, sobald der
  Bestand dieses Geräts durch einen anderen ersetzt wird (`forgetSharedState`).
- **Gesundheit** wird aus dem Dokument entfernt und getrennt, verschlüsselt
  übertragen (`lib/health/*`, `healthSync.ts`). Der Schlüssel stammt aus einer
  eigenen Passphrase, nicht aus dem Passwort.
  Gemerkt wird je Zeile das `updated_at` des Servers und die Fassung, die darin
  steht, kein Zeitpunkt des letzten Laufs. Überschrieben wird eine Zeile nur,
  wenn sie noch so dasteht wie gelesen, sonst beginnt der Lauf von vorn.
  Einwilligungen werden vor den Einträgen geklärt und danach nachgesehen
  (`settleMeta`). Löschen heisst: Inhalt überschreiben und als gelöscht
  vermerken.
- **Nach dem Aktualisieren von einer Fassung bis Schema 42** (`healthRun.ts`,
  `healthMissing.ts`): Jene Fassung meldete dem Server weder das Löschen eines
  einzelnen Eintrags noch jeden Widerruf. Ihr Merkstand, ein Zeitpunkt des
  Servers, gilt darum noch für den ersten vollständigen Lauf. Was der Server
  davor schon hatte und hier fehlt, wird nicht geholt, nicht gelöscht und nicht
  freigegeben, sondern einmal erfragt (`health-missing`), mit Art und Tag. Was
  der Server als alt belegt, ist zum Löschen angekreuzt (`sure`): Die Zeile ist
  nicht jünger als der Merkstand oder kam von diesem Gerät. Hat ein anderes Gerät
  sie später hochgeladen, kann der Eintrag neu sein; er ist nicht angekreuzt und
  wird nur gelöscht, wenn der Mensch ihn einzeln wählt. «Endgültig löschen» gilt
  der Fassung der Zeile, die er dabei sah (`drop` im Merkstand): Ändert ein anderes
  Gerät sie vor oder nach der Antwort, bleibt sie und wird ohne Kreuz noch einmal
  erfragt. Den Inhalt einer Zeile holt «Inhalt zeigen» nur zum
  Anzeigen (`readHealthRows`), er wird nicht abgelegt. Was gleich aussieht,
  ist nicht angekreuzt und nur zusammen wählbar. Die Zeit im Eintrag setzt
  die Uhr eines Geräts: sie entscheidet höchstens, ob gefragt wird, nie, was
  gelöscht wird. Fehlt eine Kategorie ganz, gilt auch ihre Einwilligung
  auf diesem Gerät nicht, bis jemand antwortet; diese Frage kommt zuerst. Ohne
  Merkstand (frisches Gerät) wird normal geholt.
- **Nach mehr als 90 Tagen Abwesenheit** (`KnownRow.lost`): Der Server räumt
  Löschvermerke nach 90 Tagen (`purge_expired`). Ein Gerät, das einen Eintrag
  führt und dessen Zeile es beim letzten Lauf auf dem Server kannte, legt sie
  nicht neu an, wenn sie fehlt, sondern fragt (`health-lost`), nichts ist
  angekreuzt. Bis zur Antwort geht der Eintrag in keine Freigabe. «Endgültig
  löschen» schreibt den Löschvermerk ohne Inhalt neu, damit das nächste
  Gerät nicht auch fragt. Fehlen auch die Einwilligungen der Person oder sind sie
  als gelöscht vermerkt, war sie als Ganzes geräumt und kommt zurück: Dann schreibt
  das Gerät alles ohne Frage. Was sich ein Gerät nicht gemerkt hat (Fassung bis
  Schema 42, beiseitegelegter Bestand, neue Phrase), erkennt es nicht.
- **Kennung je Zusage** (`domain/healthConsent.ts`, dort steht die Regel ganz):
  Ob eine Einwilligung gilt, entscheidet keine Uhr. Jede Zusage hat eine Kennung;
  Einträge und Freigaben tragen die der Zusage, unter der sie entstanden. Ein
  Widerruf nennt die Zusagen, die das Gerät kannte, eine Zusage die Widerrufe,
  die es kannte. Beide Listen wachsen nur und werden vereinigt, in jeder
  Reihenfolge. Was so nicht zu klären ist, ist UNKLAR: Einträge bleiben in ihrer
  Liste auf dem Gerät (`athletes[].health.labs` usw.), aber kein Bildschirm, kein
  Abgleich und keine Datei bekommt sie (`withoutHeld`, im Bestand der App schon
  angewandt), laufende Freigaben gehen, und das Gesundheitsprofil fragt einmal je
  Kategorie (`consent-open-<kategorie>`). Einwilligungen aus einer Datei oder
  einer zurückgespielten Person sind immer unklar, ausser das Gerät kennt sie.
  Unklar sind auch die Zusage einer älteren App und ein Widerruf von anderswo,
  gleich in welcher Reihenfolge die Uhren sie nennen: die ältere App sagt nicht,
  ob sie von ihm wusste. Lässt sie an einem Eintrag die Kennung weg, schreibt das
  Gerät, das sie kennt, sie zurück.
  Was ein Gerät über Zusagen und Widerrufe weiss, hält es zusätzlich neben dem
  Bestand fest (`supabase/healthMemory.ts`, je Konto): das übersteht neue Phrase,
  alte Sicherung, gelöschte Person und eine ältere App, die die Zeile ohne die
  Listen zurückschreibt.
  Wird eine ganze Person gelöscht, entfernt die App ihre Zeilen
  (`healthPerson.ts`): nach dem Abgleich der Dokumente von selbst, auch ohne
  Phrase und auch für früher Gelöschte. Massgeblich ist der Grabstein ihres
  Dokuments; solange dort jemand entscheiden muss, bleibt alles stehen. Bleiben
  darf nur, welche Einwilligungen widerrufen waren, verschlüsselt und als
  gelöscht vermerkt, damit eine alte Sicherung Widerrufenes nicht zurückbringt.
  Ohne Phrase ist nicht zu erkennen, welche Zeile das ist: dann werden alle nur
  vermerkt, und das nächste Gerät mit Phrase räumt den Rest.
- **Freigaben an Trainer** (`health_shares`) sind Abschriften. Ein Widerruf und
  das Löschen einer Person nehmen sie mit (`supabase/shareRetraction.ts`): auf
  dem Gerät des Widerrufs vorgemerkt je Konto, auf jedem anderen durch Vergleich
  mit dem Bestand, ohne Phrase und auch bei ausgeschaltetem Abgleich. Unter
  welcher Zusage eine Freigabe entstand, steht mit der Prüfsumme ihres Umschlags
  verschlüsselt auf dem Server, bevor es sie gibt (`lib/health/shareNotes.ts`).
  Einen unbekannten Umschlag, etwa von einer älteren App, zieht die App zurück,
  sobald es in der Kategorie je einen Widerruf gab, und sagt es
  (`share-ended-<kategorie>`). Ein einzeln gelöschter Eintrag geht auch aus der
  Abschrift: der Vermerk nennt als Fingerabdrücke, was darin steht, und die App
  verschliesst sie neu mit dem, was in derselben Fassung noch da ist, unter dem
  alten Datum (`supabase/shareCopy.ts`). Neues und Geändertes geht nur mit
  «Auffrischen» hinaus. Lässt sie sich nicht kürzen, endet sie ebenfalls mit
  Hinweis. Jede laufende Freigabe des Kontos steht zum
  Zurückziehen da, auch die einer Person, die es hier nicht mehr gibt.

## 6. Backend (Supabase)

Projekt `baseline-diagnostics`, Region `eu-central-1` (Frankfurt).

### Tabellen (Auswahl, aus `supabase/migrations`, 32 Migrationen)
| Bereich | Tabellen |
|---|---|
| Identität | `profiles`, `accounts` |
| Sync | `athlete_documents`, `athlete_series` |
| Abrechnung | `entitlements`, `coach_usage` |
| Teams | `teams`, `team_members`, `team_invites` |
| Gesundheit | `health_entries` (verschlüsselt), `health_shares` |
| Push | `push_subscriptions`, `push_due`, `push_log` |
| Audit / Analytics | `security_events`, `analytics_events` |
| Frühes relationales Schema | `athletes`, `coach_athlete_links`, `test_results`, `assessments`, `performance_norms` u. a. — seit dem Dokument-Sync nur noch teilweise in Gebrauch |

### Zugriffsschutz
- RLS auf allen Tabellen. Teamzugriff über `can_use_pool(owner)`, das auch
  prüft, ob die Stufe des Inhabers noch weitere Trainer trägt.
- Löschen von Athleten nur durch den Inhaber des Pools.
- Hilfsfunktionen `SECURITY DEFINER`, Ausführungsrechte eng vergeben.
- `scripts/auditPolicies.mjs` prüft die Richtlinien statisch aus den
  Migrationen; Teil von `npm run security` und CI.

### Edge Functions (`supabase/functions`)
| Funktion | Zweck | JWT |
|---|---|---|
| `create-checkout` | Stripe-Kasse; Käufer aus dem Token, Preis-ID aus der Umgebung, Gründer-Gutschein | ja |
| `stripe-webhook` | einziger Ort, der Freischaltungen schreibt; HMAC-Signatur, 5 min Toleranz | nein (Signatur) |
| `change-plan` | Stufenwechsel: Vorschau, Anwenden, Vormerkung zurücknehmen | ja |
| `billing-portal` | Stripe-Kundenportal | ja |
| `delete-account` | Kontolöschung; einziger Ort mit Service-Role-Schlüssel | ja |
| `push` | Web Push: fällige Erinnerungen (Cron), Test, Rundruf, Trainer | ja / Cron-Geheimnis |
| `track` | Analytics-Eingang ohne IP und User-Agent | ja |

Jede Function, die die App über den Client aufruft, erlaubt in ihrer Antwort auf die
Voranfrage `authorization, x-client-info, apikey, content-type`; fehlt einer, bricht der Browser
den Aufruf ab, bevor sie läuft (`tests/anfragekopf.spec.ts` ruft die Handler unmittelbar auf).

Gemeinsamer Code: `_shared/stripe.ts` (ohne SDK, rein und prüfbar),
`_shared/push.ts`, `_shared/analytics.ts`.

### Cron und Geheimnisse
- `push-due-hourly`, `push-purge-daily`, `team-invites-purge-daily`.
- Vault: VAPID-Schlüssel, Cron-Geheimnis. Stripe-Schlüssel und Preis-IDs als
  Umgebung der Edge Functions. Nichts davon im Repository.

## 7. Abrechnung und Berechtigungen

- **Produkte:** `athlete_plus|pro|elite|termin`, `coach_start|team|pro|club`
  (`src/lib/billing.ts`, `src/data/pricing.ts`).
- **Ablauf:** Kasse (`create-checkout`) → Stripe → `stripe-webhook` schreibt
  `entitlements` → App liest Freischaltungen → `accessFor()` in
  `src/domain/entitlement.ts` ergibt Paket und Trainerstufe.
- **Trainerstufe im Team:** Mitglieder erben die Stufe des Inhabers.
- **Zählung:** `my_coach_status()` zählt Athleten mit Messung im
  Abrechnungsjahr, hält `over_limit_since` fest; Frist 14 Tage
  (`src/domain/upgrade.ts`).
- **Sperren:** `<Gate feature=…>` um Routen und Bereiche. `FREE_CORE`
  ist nie gesperrt.
- **Schalter:** Abrechnung nur mit `VITE_BILLING=on`, Gründerpreis mit
  `VITE_FOUNDER_OFFER=on`.

## 8. Fachlogik

| Thema | Ort | Kern |
|---|---|---|
| Testkatalog | `data/testCatalog*.ts` | 82 Tests mit Protokoll, Ausrüstung, Wertung |
| Sportarten | `data/sportProfiles*.ts` | 49 Disziplinen, 11 Kategorien, Achsensatz je Disziplin |
| Batterien | `data/testBatteries.ts` | 11 Batterien |
| Referenzen | `data/referenceModel.ts`, `references*.ts` | Methode (mean_sd, Perzentile, Bänder …), Qualität A–D, Quelle {Studie, n}, Lückenliste |
| Radar | `lib/scoring.ts` | Bestleistung oder Perzentil, Fenster 18 Monate |
| Achsenabdeckung | `domain/performanceScore.ts` | kein Gesamtwert, Achsen stehen einzeln |
| Messfehler | `domain/change.ts` | Urteil ab 4 früheren Messungen gegen die eigene Streuung: Unterschied > max(t·s·√(1+1/k), Ableseschritt); der beurteilte Wert steckt weder im Vergleichswert noch in der Streuung. Urteile besser / schlechter / Rauschen / unbekannt / erste. `judgeAgainst` / `judgeDifference` ist das einzige Urteil, auch für erste gegen letzte Messung (Verlauf, Trainernachweis, Jahresrückblick, Berichte); der Trend (`analytics.ts`) prüft die Steigung gegen ihren eigenen Fehler; unbekannte Streuung = «noch offen», keine Ersatzschwelle. Zahlen: `docs/sprint/OFFEN-AENDERUNGSREGEL.md` |
| Entwicklung | `domain/performanceAssessment.ts` | Stufe (1 / 2 / 3–4 / ab 5 vergleichbare Messungen), vier getrennte Aussagen und die umschaltbaren Vergleiche; Anzeige `features/shared/DevelopmentBlock.tsx` |

## 9. Internationalisierung

- `src/i18n/locales.ts`: `de en fr es sv da nb nl`; Deutsch ist Ausweichsprache
  der Oberfläche, Englisch die der Inhalte.
- Oberfläche: `<lang>.json` + `<lang>.extra.json`, nachgeladen.
- Inhalte (Testnamen, Anleitungen …): `{ de, en }` in den Datenmodulen, für
  die übrigen Sprachen aus `i18n/content/<lang>.json` ergänzt, gelesen über
  `pick()`.
- `scripts/checkLocale.mjs` prüft Schlüssel und Platzhalter gegen Deutsch.
- Details: [sprachen.md](sprachen.md).

## 10. Sicherheit

- CSP `default-src 'self'`, `connect-src` nur Supabase und Open Food Facts,
  `frame-ancestors 'none'`, HSTS, COOP/CORP (`public/_headers`).
- Der öffentliche Supabase-Schlüssel steht bewusst im Build; Schutz über RLS.
- Abmelden lässt den Bestand und seine Herkunft auf dem Gerät (§5) und sagt
  vorher, was noch nicht gesendet ist (`SignOutStep.tsx`); «Abmelden
  und Gerät leeren» räumt beides; Kontolöschung serverseitig; sicherheitsrelevante
  Ereignisse in `security_events` mit Aufbewahrungsfrist.
- `npm run security`: Typen, Richtlinienprüfung, Geheimnissuche, `npm audit`.
- Details und Restrisiken: [sicherheit.md](sicherheit.md).

## 11. Offline und Aktualisierung

- Workbox precacht JS, CSS, HTML, Bilder, Schriften; Navigation fällt auf
  `index.html` zurück.
- Neue Version: `prompt` — die neue Fassung wartet und wird beim nächsten Wechsel des Bildschirmpfads übernommen (`applyPendingUpdate` in `src/lib/pwaUpdate.ts`, ausgelöst in `src/App.tsx`), nie mitten in einer Eingabe (R11.6).
- Web Push über `public/push-sw.js` im selben Service Worker.

## 12. Qualitätssicherung

- **Playwright** gegen den Produktionsbau (`vite preview`), Profile `phone`,
  `phone-split-viewport`, `phone-landscape`, `tablet`, `desktop`; rund 100 Spezifikationen.
- Fachlogik wird direkt importiert und ohne Browser geprüft.
- **Datenbank-Szenarien** in `supabase/scenarios` gegen lokales Postgres.
- **CI** (`.github/workflows/security-gate.yml`) bei jedem Push, jedem PR und
  wöchentlich: `npm ci` → `tsc` → Sprachprüfung → Richtlinien → `npm audit` →
  Bau → Geheimnissuche → Playwright (desktop, phone). CI liefert nicht aus.
  Die Browserfälle laufen gegen den Prüfbau aus `scripts/cloud/bau.sh`
  (Platzhalter-Server, Vorschauschalter); nur die Fälle für den Bau ohne
  Trainingsbereich laufen zusätzlich gegen den Bau mit Vorgabeschaltern.

## 13. Auslieferung

- Netlify: `npm run build`, Verzeichnis `dist`, SPA-Weiterleitung
  (`netlify.toml`). Manuell oder per Git, siehe [auslieferung.md](auslieferung.md).
- Edge Functions und Migrationen werden getrennt nach Supabase ausgerollt.
- Landingpage: eigenes Projekt unter `landing/` (Vite + three.js), eigener Bau.

## 14. Architekturentscheidungen

| Entscheidung | Warum | Preis |
|---|---|---|
| localStorage statt IndexedDB | einfach, synchron, reicht für den Umfang je Nutzer | Grenze ~5 MB; Fotos und große Serien müssen knapp bleiben |
| Dokument + Serie statt relationaler Sync | ein Athlet ist eine Einheit; Einträge wachsen getrennt | frühes relationales Schema liegt teilweise brach |
| Kein Stripe-SDK | drei HTTP-Aufrufe und ein HMAC; weniger Code mit geheimem Schlüssel | eigene Pflege der Felder |
| Eigene SVG-Diagramme | volle Kontrolle über Darstellung und Barrierefreiheit | mehr eigener Code |
| Fachlogik ohne React | prüfbar ohne Browser, wiederverwendbar im Server | Disziplin beim Import |
| Freischaltung nur per Webhook | kein Client kann sich selbst freischalten | kurze Verzögerung nach dem Kauf |
| Abgleich automatisch, abschaltbar (seit 13.10.2026; vorher nur auf Knopfdruck) | Trainer, zweites Gerät und Pläne brauchen einen aktuellen Stand; ein vergessener Abgleich war ein verlorener Verlauf | Daten verlassen das Gerät ohne eigenen Handgriff — die Datenschutzerklärung sagt es, das Profil zeigt beim Ausschalten die Folgen |
| Löschen im Team nur durch den Inhaber | ein Trainer kann nicht versehentlich den Bestand des Vereins leeren | lokales Löschen eines Mitglieds wirkt nicht auf dem Server |
| Nie mitten am Testtag sperren (14 Tage Frist) | eine Sperre in der Halle kostet Vertrauen mehr als ein nachgezahltes Abo | Grenze wird zeitweise überschritten |
| Zählen im Server, nicht im Client | eine Zahl, die Geld auslöst, darf nicht manipulierbar sein | Zählstand braucht Netz; offline gilt der letzte bekannte |
| Referenz nur mit Quelle | eine erfundene Norm wirkt genau, ist aber falsch | Achsen bleiben in Nischendisziplinen leer |
| Rechtstexte nur DE/EN | ungeprüfte Übersetzungen wären ein rechtliches Risiko | sechs Sprachen verweisen auf DE/EN |

## 15. Bekannte Grenzen

- Ein Gerät, das offline ist, behält Teamdaten nach dem Austritt bis zum
  nächsten Abgleich.
- Löscht ein Trainer im Team einen Athleten lokal, bleibt er auf dem Server
  (nur der Inhaber löscht).
- Community-Vergleich ohne Datenbasis.
- Speichergrenze von localStorage.

## 16. Zuständigkeiten

Jede Aufgabe hat genau einen Ort. Gibt es ihn schon, wird er erweitert, nicht
ein zweiter gebaut.

| Aufgabe | Einziger Ort |
|---|---|
| Identität, Anmeldung, Sitzung | `src/lib/supabase/auth.ts` (Supabase Auth) |
| Kontolöschung | Edge Function `delete-account` |
| Lokaler Datenbestand, jede Schreiboperation | `src/lib/store/AppDataProvider.tsx` → `localStore.saveData()` |
| Form und Version der gespeicherten Daten | `src/lib/store/schema.ts` (zod, `MIGRATIONS`) |
| Abgleich mit dem Server | `src/lib/supabase/sync.ts` (`syncOnce`, `resolveConflict`) |
| Zwei Stände vergleichen und zusammenführen | `src/domain/syncMerge.ts` (Dokument), `src/domain/syncSeries.ts` (Einträge) |
| Was gesundheitsnah ist und nur mit Einwilligung abgeglichen wird | `src/domain/sensitiveData.ts`; ob ein Widerruf umgesetzt ist: `removalOpen()` in `src/lib/sensitiveConsent.ts` |
| Sicherung zurückspielen (Vorschau, Auswahl, rückgängig) | `src/domain/restore.ts` |
| Welcher Pool (eigener Bestand oder Team) | SQL `my_pool_owner()` / `can_use_pool()` |
| Zugriff auf Serverdaten | RLS-Richtlinien in `supabase/migrations` |
| Freischaltungen schreiben | Edge Function `stripe-webhook` (Stufenwechsel zusätzlich `change-plan`) |
| Freischaltungen auslegen (was darf wer) | `src/domain/entitlement.ts` → `accessFor()`, `canUse()` |
| Preise, Pakete, Stufen, Grenzen | `src/data/pricing.ts`; Grenzen und Plätze gespiegelt in SQL `coach_limit()`, `coach_seats()` |
| Athleten zählen, Frist | SQL `my_coach_status()`; Anzeige `src/domain/upgrade.ts` |
| Sperren in der Oberfläche | `<Gate feature=…>` (`src/features/billing/Gate.tsx`) |
| Tests, Protokolle, Wertung | `src/data/testCatalog*.ts`, `testProcedure.ts` |
| Suche über Sportarten, Tests, Einheiten, Pläne, Übungen | `src/domain/search.ts` (`searchAll`); Trainingsziele und ihre Zuordnung `src/data/searchFocus.ts`; Bildschirm `/suche` |
| Referenzwerte und Quellen | `src/data/referenceModel.ts`, `references*.ts` |
| Einordnung, Profil, Abdeckung | `src/lib/scoring.ts`, `src/domain/performanceScore.ts` |
| Veränderung gegen Messfehler | `src/domain/change.ts`; Literaturwerte je Verfahren und Gruppe `src/data/measurementError.ts` |
| Welche der fünf Auswertungen ein Ergebnis trägt (Norm, empirisch, Orientierung, Entwicklung, Ziel) | `src/domain/evaluation.ts` → `evaluateResult()`; Regeln in [BEWERTUNGSARCHITEKTUR.md](BEWERTUNGSARCHITEKTUR.md) |
| Wie genau ein Platz in einer Gruppe dasteht (nur Marken oder gerechneter Rang mit Bereich) | `src/domain/rankDisplay.ts` → `shownRank()`; `BenchmarkRow.tsx` folgt nach der Entscheidung des Betreibers |
| Hinweiszeile, wenn der Ablauf einer Quelle von der App abweicht | `src/domain/protocolDeviation.ts` → `protocolDeviationKey()`; Anzeige `DeviationNote` in `BenchmarkRow.tsx` |
| Persönliche Entwicklung: Stufen, Aussagen, Vergleiche | `src/domain/performanceAssessment.ts` |
| Persönliche Leistungsentwicklung im Zeitraum (30/90/180/365 Tage, alles, eigener): Ausgangswert, Bestwert, Tempo, nächste Messung | `src/domain/personalProgress.ts` (urteilt nicht selbst: Urteil `change.ts`, Gerade `analytics.ts`, Termin `reminders.ts`); Anzeige `src/features/history/ProgressPanel.tsx` |
| Abgeleitete Kennzahlen | `src/lib/metrics/*` |
| Texte der Oberfläche | `src/i18n/<lang>.json` / `.extra.json` |
| Texte der Inhalte (Testnamen …) | `{ de, en }` im Datenmodul + `src/i18n/content/<lang>.json` |
| Gesundheitsdaten verschlüsseln | `src/lib/health/crypto.ts` |
| Erinnerungen versenden | Edge Function `push` + Cron |
| Termine eines Blocks (Datum, Uhrzeit, Verschiebung) und Erinnerungszeitpunkte | `src/domain/blockDays.ts` (`occurrences`; Bearbeiten und Bericht in `trainingBlock.ts`), `src/domain/trainingReminder.ts`; Ortszeit → Zeitpunkt nur in `src/lib/trainingReminders.ts` |
| Kalenderdatei des Plans (UID, SEQUENCE, Absagen, «Plan seit Export geändert») | `src/lib/export/ics.ts` (`buildPlanIcs`), `src/lib/export/icsSync.ts` (`planExport`); Merkzettel `src/lib/calendarExport.ts` (`kydon.calendar.export.v1`) |
| Kalender-Abo (webcal): Schlüssel, Kalendertext hochladen, Auslieferung | `src/lib/supabase/calendarFeed.ts` (Text aus `buildPlanIcs`, gerechnet nur in der App); Edge Function `calendar-feed` liefert nur aus (docs/kalender-erinnerung.md) |
| Farben, Flächen, Tiefe | `src/styles/theme.css` (Tokens) |
| Vertrag einer abgeleiteten Kennzahl (Stichprobe, Konfidenz, Warnungen, Fassung) | `src/domain/metricContract.ts` → `buildMetric()` |
| Hinweise (Regeln, Belege, Sperrfristen, Zustand) | `src/domain/insightEngine.ts` (`INSIGHT_RULES`); Zustand in `athlete.insightState` |
| Tageskontext (Readiness als Komponenten) | `src/domain/readinessContext.ts`; Selbsteinschätzung am Testtag `src/domain/readiness.ts` |
| Trainingslast 7/28/90, Monotonie, Strain | `src/domain/load.ts` (Session-Last selbst: `domain/diary.ts`) |
| Ermüdungsresistenz aus Tests | `src/domain/durability.ts` |
| HYROX- und Kampfsport-Auswertung | `src/domain/raceSim.ts`; Tests in `src/data/testCatalogRaceSim.ts` |
| Tagesbedarf, Verpflegung je Einheit, Gewichtsband | `src/domain/fueling.ts`; beobachteter Umsatz `src/domain/nutrition.ts` |
| Was gezählt werden darf (Ereignisliste) | `supabase/functions/_shared/eventRegistry.ts`, Kopie `src/lib/analyticsEvents.ts` |
| Fehlererfassung im Client | `src/lib/errorCapture.ts` (über `trackEvent('client_error')`) |
| Rechtelage der Referenzquellen | Feld `license` in `referenceModel.ts`; offene Fälle `docs/referenzlizenzen.md` |
| Verbindung zum Brustgurt (Bluetooth) | `src/lib/bluetooth/heartRate.ts` (Web Bluetooth; nativ später Capacitor-Plugin, docs/native-app.md) |
| HRV-Rechnung (Paket lesen, Artefakte, RMSSD) | `src/domain/hrv.ts`; Gurtliste `src/data/heartRateStraps.ts` |
| Anpassung eigener und berechneter Pläne (Grenzen, Kappung ohne Regel) | `src/domain/ownAdaptation.ts`; Übernahme/Rücknahme `src/domain/adaptation.ts`; eigene Grenzen am Block (`ownBounds`, ab Schema 48; Übernahme vom Gerät `src/lib/store/legacySettings.ts`) |
| Planempfehlung nach dem Bewertungstor (KYDON-Coach), Pflichttests, Höchstalter | `src/domain/coachRecommend.ts`; Einstellungen `src/data/coachSettings.ts`; eingestelltes Höchstalter je Athlet im Bestand (`coachMaxAge`, ab Schema 48) |
| Reaktionszeit am Bildschirm (Reizfolge, Auswertung, Geräteangabe) | `src/domain/reactionTime.ts`; Tests `src/data/testCatalogReaction.ts` |
| Hantelweg aus Video (Scheibe finden, Kalman/RTS, Wiederholungen, m/s, Fehlerband, Freigabe) | `src/domain/barPath.ts`; Prüfstatus `src/data/barPathValidation.ts`; Videobilder lesen `src/lib/videoFrames.ts`; Bildschirm `src/features/motion/BarPathScreen.tsx` (docs/hantelweg-app.md) |
| Training starten: Art, Blatt, Startweg je Einheit; Zielwerte (Pace, Watt, Split), Zielpace aus Test | `src/domain/trainingStart.ts`, `src/domain/targetPace.ts`; Ableitungsregel `src/data/paceRules.ts` |
| Laufanalyse aus Video (Messkette, Fehlerband, was gezeigt wird) | `src/domain/gait.ts`, Signale `src/domain/gaitSignals.ts`, künstlicher Läufer `src/domain/gaitSynthetic.ts`; Video Bild für Bild `src/lib/videoPose.ts`; Referenz der Rechnung `bewegungsanalyse/` (Prüfstand) |
| Vergessene Einheit (3-h-Regel, letzte Aktivität, Sicherung; Tagebuch mit RPE «nicht erfasst» ab Schema 48) | `src/domain/activeWorkout.ts`, `src/domain/forgottenWorkout.ts`; ausgelöst in `src/features/workout/useForgottenWorkout.ts`; Tagebuch-Einheit `saveWorkout(…, { rpeNotRecorded })` |
| Gespeicherte Zusammenfassung einer Bewegungsanalyse (nur Kennzahlen, «nicht validiert», Fassung) | `gaitEntry` in `src/domain/gait.ts`, `barPathEntry` in `src/domain/barPath.ts`, `jumpEntry` in `src/domain/jump.ts` (zurückgehaltene Werte `null` mit Grund); Store `motionEntries`; Liste `src/features/motion/MotionEntryList.tsx`; ab Schema 49 zusätzlich `withGaitProfile` / `withBarPathDetail` in `src/domain/motionRecord.ts` |
| Bewegungsdaten je Kamerasatz (Zusammenfassung aus dem Zähler, Grenzen im Gerätespeicher, Verlauf, Vergleich bei gleicher Last, Zeiträume) | `src/domain/motionRecord.ts` (`fromCounterSummary`, `motionTrend`, `comparePhases`, `motionOverview`, frühere Sätze für das Feedback `toPastSets`), Grenzen in `src/domain/motionLimits.ts` (`compactWorkoutsMotion`); gespeichert am Trainingssatz (`workoutSetSchema.motion`); Ansicht `src/features/training/MotionTrendPanel.tsx` (docs/r12/bewegungsdaten.md) |
| Kalibrierungen der Kamera (R12.7) | Store `calibrations` am Athleten, `saveCalibration`/`deleteCalibration`; Grenzen `keepCalibrations` in `src/domain/motionLimits.ts` |
| Kamera-Zählregeln je Übung (Winkel, Ansicht, Bedingungen, Technikurteile mit Quelle) | `src/data/cameraExercises.ts`; Zählwerk `src/domain/repCounter.ts`; Glättung von Messreihen `src/domain/smoothing.ts` |
| Begonnene Erfassung eines Einzeltests (Entwurf im Sitzungsspeicher, je Konto, Person, Test und genanntem Termin; geht mit dem Speichern, mit «Verwerfen» und beim Abmelden) | `src/features/tests/runDraft.ts` |

## 17. Grenzen: was darf was berühren

Richtung, von außen nach innen:

```
features (UI)  →  lib/store · lib/supabase · domain · data · components
lib/*          →  domain · data
domain         →  data
data           →  (nichts)
Edge Functions →  _shared · Datenbank
```

**Verboten:**
- `domain/` importiert weder React noch `lib/supabase`, `lib/store` oder
  `features/`. Keine Netzaufrufe, kein `localStorage`, keine Zeit ohne
  Parameter (Datum wird übergeben).
- Bildschirme (`features/`) rufen die Datenbank nicht direkt auf
  (`getSupabase().from(…)`, `.rpc(…)`). Sie gehen über eine Funktion in
  `src/lib/…`. Bekannte Ausnahme: `features/admin/useIsAdmin.ts` — beim
  nächsten Anfassen nach `lib/supabase/analyticsAdmin.ts` ziehen.
- Ausser dem Abgleich schreibt nichts am Tor `lib/supabase/outgoing.ts` vorbei (§5).
- Bildschirme schreiben nie selbst in `localStorage` für Fachdaten; nur über
  den Store. Einstellungen (`kydon.theme`, `kydon.locale` …) sind erlaubt.
- Der Client schreibt nie in `entitlements`, `coach_usage`, `teams`,
  `team_members`, `team_invites`. Diese ändern nur Edge Functions oder
  `SECURITY DEFINER`-Funktionen.
- Kein Geheimnis im Client-Code oder im Build. Der Publishable Key ist das
  einzige, was im Browser steht.
- `data/` enthält keine Logik außer reinen Nachschlagefunktionen.
- Edge Functions vertrauen nie dem Anfragekörper für *wer* (immer aus dem
  JWT) oder *wie viel* (Preis-IDs aus der Umgebung).

## 18. Datenflüsse

### Messwert speichern (offline)
```
TestRunScreen  →  useAppData().recordResult(input)
  →  deriveMetrics() (lib/metrics) + primaryValue()
  →  commitAthlete(upsertResult)  +  Protokolleintrag
  →  saveData()  →  localStorage `kydon.data.v1`
  →  React-Context neu  →  Übersicht, Verlauf, Analyse rechnen neu
       (scoring.ts, change.ts, performanceScore.ts)
```
Kein Netz beteiligt. Fehlt Speicherplatz, meldet `saveData()` `false` und
die Oberfläche sagt es.

### Abgleich (mit dem Konto, automatisch)
```
useAutoSync (AppShell): Start +2 s, Änderung +12 s, Netz zurück, Rückkehr nach 5 min
  — aus bei Demo, ohne Anmeldung oder wenn kydon.sync.enabled = 'off'
SyncPanel „Jetzt abgleichen“ (von Hand, derselbe Weg)
  →  syncOnce()
  →  Besitzermarke kydon.sync.user: Bestand eines anderen Kontos? dann nichts schreiben
  →  jede Anfrage hat eine Frist: 60 s Stille, dann gilt sie als verloren
     (`fetchWithin`, lib/supabase/client.ts), und der nächste Lauf holt es nach
  →  an Konto, Bestand und Räumungsstand binden; ändert sich davon etwas, endet
     der Lauf vor dem nächsten Vergleichen, Speichern oder Schreiben
  →  sensitive_consents: gesundheitsnahe Angaben nur mit Einwilligung; sonst
     bleiben sie auf beiden Seiten, wie sie sind — weder gesendet noch gelöscht
     (sensitiveRule, docs/datenschutz-art9-abgleich.md)
     Widerruf: einmal räumen, nachlesen, auf dem Server festhalten
     (cleared_withdrawal); bis dahin gilt der Lauf als gescheitert
  →  rpc('my_pool_owner')  (Pool wechseln? Ungesendetes sichern, dann lokalen
     Bestand ersetzen; aus dem eigenen Konto heraus vorher alles hochschicken)
  →  sync_revisions, Köpfe, geänderte Dokumente, Zeilen über dem Lesestand holen
     (Kennungen in Gruppen: jede Adresse unter 4000 Zeichen)
  →  Drei-Wege-Vergleich und saveData() in einem Zug (SyncTarget.write)
     Ein Ergebnis, das niemand lesen könnte, wird weder gespeichert noch
     gesendet: das Feld wird zur Rückfrage, sonst meldet der Lauf unreadable.
     Eine offene Rückfrage hält die dortige Fassung fest; ohne Einwilligung
     gilt sie nur ohne ihre gesundheitsnahen Angaben
  →  gemeinsamen Stand speichern (kydon.sync.base.v1); passt er nicht in den
     Speicher: nichts Halbes, der Lauf endet mit storage_full und einem Hinweis.
     Vorgemerkt ist er schon vor saveData(), mit dem Fingerabdruck des Bestands
     (kydon.sync.next.v1): Schliesst die Seite dazwischen, holt loadData() ihn nach
  →  schreiben: Grabsteine (rpc('delete_person')), Dokumente (.eq('revision', erwartet)), push_series
     device_id trägt neben dem Schreibenden, von wem mitgeführte, hier nicht
     sichtbare Angaben stammen (Schreiber<Herkunft); danach räumt ein Widerruf
       ↳ jemand war schneller → von vorn, nichts überschrieben
  →  kydon.sync.v1 aktualisiert
```

### Kauf
```
PricingScreen  →  create-checkout (JWT)
  →  läuft dieselbe Stufe / ein Abo derselben Familie?  409 already_owned / use_change_plan
  →  Stripe Checkout  →  Stripe  →  stripe-webhook (Signatur)
       Abo-Ereignis: Abo frisch bei Stripe lesen, dessen Stand schreiben
  →  entitlements
  →  App: BillingProvider.refresh()  →  accessFor()  →  Gate öffnet
```

### Stufenwechsel (Trainer; Athlet Plus/Pro/Elite)
```
CoachPlanPanel / PlanSwitchOffer (nach use_change_plan)
  →  change-plan {preview}  →  Betrag anzeigen
  →  change-plan {apply}
       hoch:   Stripe anteilig, nur bei erfolgreicher Zahlung → entitlements
       runter: Abo-Plan ab Periodenende → scheduled_product
  →  Webhook bestätigt später denselben Stand
```

### Team beitreten
```
Link /team/beitreten#token  →  accept_team_invite(token)  (SHA-256-Vergleich)
  →  Wahl: eigenen Bestand mitnehmen oder nicht
  →  syncOnce(SyncTarget.switchPool)  →  Gerät arbeitet im Pool des Inhabers
```

## 19. Was nie brechen darf

1. **Geheimnisse bleiben auf dem Server.** Stripe-Schlüssel, Service-Role,
   VAPID, Cron-Geheimnis nur in Umgebung/Vault. Nie im Client, nie im Repo.
2. **Kein Datenverlust.** Jede Schemaänderung bekommt eine Migration in
   `MIGRATIONS` und erhöht `CURRENT_SCHEMA_VERSION`; ein neuerer Stand wird
   nie überschrieben; Importe werden validiert.
3. **Offline zuerst.** Messen, Verlauf und Auswertung funktionieren ohne Netz.
   Keine neue Funktion darf das Speichern eines Messwerts vom Netz abhängig
   machen.
4. **Zugriff nur über RLS.** Jede neue Tabelle bekommt RLS und Richtlinien in
   derselben Migration; `npm run security` muss grün bleiben.
5. **Freischaltung nur vom Server.** Der Client zeigt Berechtigungen an, er
   gewährt keine.
6. **Keine Referenz ohne Quelle.** Keine Normwerte erfinden, keine
   Platzhalter zurückbringen. Fehlt eine Quelle, bleibt die Achse leer.
7. **Veränderung nur gegen den Messfehler.** Kein „besser“, das im Rauschen
   liegt.
8. **Nie mitten am Testtag sperren.** Grenzen mit Frist, bereits gezählte
   Athleten bleiben messbar.
9. **Jede Fachlogik hat einen Ort** (Abschnitt 16). Keine zweite Berechnung
   derselben Sache an anderer Stelle.
10. **Grenzen aus Abschnitt 17** werden nicht still überschritten.
11. **Kein neues Muster ohne Grund.** Keine neue Bibliothek, kein neuer
    State-Manager, keine zweite Styling-Methode, ohne dass die Entscheidung
    in Abschnitt 14 eingetragen wird.
12. **Acht Sprachen.** Jeder neue Oberflächentext in allen acht
    Wörterbüchern; `scripts/checkLocale.mjs` bleibt grün.
13. **Gesundheitsdaten** verlassen das Gerät nur verschlüsselt.

## 20. Wohin neuer Code gehört

| Vorhaben | Ort | Mit dabei |
|---|---|---|
| Neuer Test | `src/data/testCatalog*.ts` (passende Datei nach Herkunft) | Protokoll in `testProcedure.ts`, Kennzahlen in `lib/metrics`, Texte in `i18n/content/*`, Prüffall |
| Test aus der Testbibliothek | `src/data/testCatalogLibrary.ts`, Beschreibung in `testProcedureLibrary.ts` | siehe [testbibliothek.md](testbibliothek.md) |
| Neue Referenzwerte | `src/data/referenceBase/` (erzeugt), Bindung in `src/data/referencesBase.ts` | alle Pflichtfelder (`null` = unbekannt), Kategorien R1–R6, verlangte Merkmale, Versionshistorie; Lücke aus `REFERENCE_GAPS` (`referenceGaps.ts`) entfernen; neuer Referenzstand (nächste Zeile); liest `referencesBase.ts` ein weiteres Feld der Basis, auch in `scripts/referenzpaket.ts` aufnehmen (der Bau bricht sonst ab) |
| Geänderte oder entfallene Referenzregel | bisherige Fassung nach `src/data/referencesArchive.ts` | `REFERENCE_VERSION` hochsetzen, `npm run check:refbase -- --stand`; ohne Archiv bricht der Bau ab, weil alte Einordnungen nicht mehr nachrechenbar wären |
| Neue Sportart / Disziplin | `src/data/sportProfiles*.ts` | Achsen (`profileAxes.ts`), Bild (`sportArt.ts`), ggf. Batterie |
| Neue Rechenregel | `src/domain/<thema>.ts`, reine Funktion | Prüffall in `tests/`, ohne Browser |
| Neues gespeichertes Feld | `src/lib/store/schema.ts` | Migration, Version +1, Store-Methode in `AppDataProvider`, Prüffall für die Migration |
| Neue Serienart (wächst pro Eintrag) | `athlete_series` mit neuem `kind` | Bereich in `SERIES_AREAS` (`domain/syncRecords.ts`), Art in `KIND_OF` (`domain/syncSeries.ts`) |
| Neuer Bildschirm | `src/features/<bereich>/<Name>Screen.tsx` | Route lazy in `App.tsx`, ggf. `<Gate>`, Texte in 8 Sprachen |
| Neue bezahlte Funktion | Feature-Name in `src/data/pricing.ts` | `<Gate feature>` an der Route, Hinweis in `PricingScreen`, Prüffall |
| Neue Servertabelle | neue Migration `supabase/migrations/<datum>_<name>.sql` | RLS + Richtlinien, `npm run security`, Szenario in `supabase/scenarios` |
| Neue Serverlogik mit Geheimnis | Edge Function `supabase/functions/<name>` | gemeinsamer Code in `_shared`, reine Teile dort prüfbar |
| Neuer Oberflächentext | `src/i18n/de.json` bzw. `de.extra.json` | alle 7 weiteren Sprachen, `checkLocale` |
| Neue Farbe, Fläche, Schatten | Token in `src/styles/theme.css` | Hell und Dunkel, Kontrast prüfen |
| Neues UI-Grundelement | `src/components/ui` | vorhandene Primitives zuerst prüfen |
| Neues Diagramm | `src/components/charts` | eigenes SVG, keine Bibliothek |
| Neue abgeleitete Kennzahl | `src/domain/<thema>.ts` mit `buildMetric()` | Mindeststichprobe, `provisional`/`estimate` setzen, `<MetricMeta>` in der Oberfläche, Eintrag im Formelregister |
| Neue Hinweisregel | `InsightRule` im Fachmodul, eingetragen in `INSIGHT_RULES` | ID, Version, Sperrfrist, `requires`-Merkmal, Belege, `whyNow`; Texte `hints.rule.<id>`; Prüffall mit «kein Einzelwert-Alarm» |
| Neues Nutzungsereignis | `EVENTS` in beiden Ereignislisten | nur Kennungen als Eigenschaften, nie Werte; Prüffall vergleicht beide Listen |
| Neue Referenzquelle | `source: { study, n, license }` | offene Rechtelage in `docs/referenzlizenzen.md` |

Vor dem Anlegen: suchen, ob es das schon gibt (Store-Methode, Domain-Funktion,
UI-Primitive). Erweitern geht vor Neubauen.

**Startpaket (höchstens 1500 KB, `tests/loading.spec.ts`).** Alles, was
`AppDataProvider`, `schema.ts`, `AppShell` oder die Startseite fest einbinden,
lädt jeder Start mit, und zwar die ganze Datei, sobald irgendein Bildschirm den
Rest davon braucht. Braucht der Start nur einen kleinen Teil eines grossen
Moduls, steht dieser Teil in einer eigenen Datei (`motionLimits.ts`,
`blockDays.ts`, `restoreApply.ts`, `ownBounds.ts`, `activityReplace.ts`,
`lib/pushDevice.ts`), und der Start bindet nur sie ein. Nachgeladen
(`import()`) wird, was selten gebraucht wird; es liegt im Vorrat des Service
Workers und muss auch dann folgenlos ausbleiben können, wenn es einmal nicht
ankommt (`useShareRetraction`).

## 21. Wann anhalten und fragen

Wenn eine Aufgabe nur lösbar scheint, indem eine Regel aus Abschnitt 17 oder 19
gebrochen wird:

1. **Anhalten.** Nicht still umgehen, nicht „vorläufig“ einbauen.
2. **Konflikt benennen:** welche Regel, an welcher Stelle.
3. **Folgen zeigen:** was davon betroffen ist (Daten, Sicherheit, Geld,
   Nutzer, Tests).
4. **Kleinste verträgliche Lösung vorschlagen**, die die Regel einhält —
   und die Alternative mit Regelbruch nur zur Entscheidung vorlegen.

Außerdem immer fragen vor:
- Löschen oder Umschreiben von Nutzerdaten, auch per Migration;
- Änderungen an Preisen, Grenzen, Plätzen oder Fristen;
- Änderungen an RLS-Richtlinien oder an Edge Functions, die Geld bewegen;
- neuen Abhängigkeiten (npm-Pakete) oder neuen externen Diensten;
- Texten mit rechtlicher Wirkung (Rechtsseiten, Einwilligung, Preise).
