# Kalender, Uhrzeit und Erinnerung

Stand: 28. Oktober 2026 (Kalenderdatei mit TZID; Kalender aktualisieren ohne Server; Kalender-Abo); 27. Oktober 2026 (Schema 47). Gehört zu [trainingsbibliothek.md](trainingsbibliothek.md)
(Bereich 19) und [push.md](push.md).

## Uhrzeit

Ein Termin ist ganztägig, solange niemand eine Uhrzeit setzt — die App
erfindet keine. Gesetzt wird sie an drei Stellen, die nächste gewinnt:

| Ort | Feld | Wo in der App |
|---|---|---|
| Termin | `moves[].time` (auch ohne Tageswechsel: `to` = `from`) | Plankalender: Termin antippen → «Uhrzeit dieses Termins» |
| Einheit | `sessions[].time` (alle Termine der Einheit) | Blockansicht: «Uhrzeit dieser Einheit» |
| Block | `defaultTime` | Blockansicht: «Uhrzeit und Erinnerung» → Standard-Uhrzeit |

`time: null` an einem Termin heißt «an diesem Tag ganztägig», auch wenn der
Block eine Standard-Uhrzeit hat. Eine Termin-Uhrzeit, die der geerbten
entspricht, wird nicht eigens gespeichert. «Zurück auf …» setzt Tag und
Uhrzeit des Termins auf den Plan zurück (`resetOccurrence`).

Gezeigt wird die Uhrzeit im Plankalender (vor dem Namen), in der Blockansicht
(neben dem Datum) und auf «Heute» (Startkarte und «Als Nächstes»). Am selben
Tag stehen Termine nach Uhrzeit; ganztägige zuerst.

Alle Uhrzeiten sind Ortszeit des Geräts («Wanduhr»). Die Fachlogik
(`domain/trainingBlock.ts`, `domain/trainingReminder.ts`) rechnet nur mit
«YYYY-MM-DD» und «HH:MM»; erst `lib/trainingReminders.ts` macht daraus einen
Zeitpunkt.

## Erinnerung am Trainingstag

Am Block ein- und ausschaltbar (`reminder: { leadMin, dayAt }`):

- Termin mit Uhrzeit: `leadMin` Minuten vorher (0, 15, 30, 60, 120; das kann
  am Vorabend sein).
- Termin ohne Uhrzeit: am Trainingstag um `dayAt` (Vorgabe 08:00).
- Nur offene Termine ab jetzt; Erledigtes und Vergangenes erinnert nicht.

Wie sie ankommt, sagt die App am Schalter offen:

| Lage | Weg | Grenze |
|---|---|---|
| Push auf dem Gerät an | Die App meldet die nächsten Zeitpunkte (höchstens 20, 14 Tage voraus) an `push_training`. Die Edge Function `push` (Aktion `training`, alle 10 Minuten) schickt «Training heute — öffne KYDON», Thema «Termine». | Bis zu 10 Minuten später als eingestellt. Ein Zeitpunkt, der älter als 2 Stunden ist, verfällt ohne Nachricht. Liegen mehr als 14 Tage ohne Öffnen der App dazwischen, fehlen die späteren Zeitpunkte. |
| Push aus, Benachrichtigungen erlaubt | Die App stellt Zeitgeber für die nächsten 24 Stunden und zeigt die Nachricht über den Service Worker. | **Nur solange KYDON (der Tab bzw. die installierte App) offen ist.** |
| Benachrichtigungen gesperrt oder vom Gerät nicht unterstützt | Keine Nachricht aus der App. | Bleibt der Alarm im Gerätekalender (Export unten). |

**Was ohne Server nicht geht:** Eine Web-App kann sich nicht selbst zu einer
Uhrzeit wecken. Ein Service Worker läuft nur auf ein Ereignis hin (Push,
Abruf); einen Wecker gibt es im Web nicht (die frühere «Notification
Triggers»-Erprobung in Chrome wurde eingestellt, Periodic Background Sync ist
nicht zeitgenau und nur in Chromium). Deshalb: zuverlässig bei geschlossener
App nur mit Push über den Server — oder mit dem Alarm im Gerätekalender.
Auf dem iPhone geht Push nur aus der installierten App (ab iOS 16.4).

**Was der Server erfährt:** nur die Zeitpunkte der nächsten Erinnerungen —
keine Einheit, kein Plan, kein Name. Die Nachricht ist arm und gleich für alle.
Push aus löscht die Zeilen (`disablePush`), Erinnerung aus ebenso.

## Gerätekalender

«In den Gerätekalender» (Plankalender) schreibt die offenen Termine als `.ics`:

- Ohne Uhrzeit: ganztägig (`DTSTART;VALUE=DATE`), wie bisher.
- Mit Uhrzeit (seit 28.10., Entscheidung des Auftraggebers): als
  Wanduhrzeit in der Zeitzone des Geräts mit `TZID`
  (`DTSTART;TZID=Europe/Berlin:20261009T183000`, ebenso `DTEND`) und dem
  zugehörigen `VTIMEZONE`-Block (RFC 5545, 3.6.5) vor den Terminen. Vorher
  stand hier ein UTC-Zeitpunkt; mit TZID bleibt 18:00 auch 18:00, wenn der
  Kalender in einer anderen Zone geöffnet oder der Termin dort über eine
  Zeitumstellung hinweg verschoben wird.
  - Zone: `Intl.DateTimeFormat().resolvedOptions().timeZone`
    (`deviceTimeZone`).
  - `VTIMEZONE` ohne Bibliothek (`src/lib/export/timeZone.ts`): die Regeln
    liest die App aus der Zeitzonendatenbank des Geräts über `Intl`; sie
    sucht die Umstellungen in den Jahren der Termine (Tagesschritte, dann auf
    die Minute genau) und schreibt je Umstellung einen `STANDARD`- bzw.
    `DAYLIGHT`-Teil mit festem `DTSTART` (Ortszeit vor der Umstellung),
    `TZOFFSETFROM`/`TZOFFSETTO`, ohne `RRULE` — dazu einen Anfangsteil zum
    1. Januar des ersten Jahres. `DAYLIGHT` heißt: größerer Abstand als der
    kleinste im Zeitraum (stimmt auch auf der Südhalbkugel). Zonen ohne
    Umstellung bekommen einen einzigen `STANDARD`-Teil.
  - Dauer aus den geplanten Minuten, sonst 60; das Ende wird über den
    Zeitpunkt gerechnet und stimmt auch in der Nacht der Umstellung (01:30 +
    120 min am 25.10. in Berlin = 02:30 Winterzeit). Eine Uhrzeit, die es
    wegen der Umstellung nicht gibt, rückt um die Lücke nach vorn.
  - Ohne bekannte Zone (kein `Intl`, unbekannter Name): wie bisher als
    Zeitpunkt in UTC (`DTSTART:…Z`) aus der Ortszeit des Geräts.
  - `X-WR-TIMEZONE` nennt die Zone zusätzlich (für Kalender, die nur diese
    Angabe lesen).
- Ganztägige Termine und die Kalenderdatei der Nachmessungen
  (`buildIcs`, nur ganztägig) bleiben `DATE` ohne Zeitzone.
- `;` in Titel und Beschreibung wird jetzt nach RFC 5545 maskiert (`\;`);
  vorher stand es unmaskiert in der Datei.
- Mit Erinnerung am Block: `VALARM` — `leadMin` vor dem Beginn bzw. um
  `dayAt` am Tag des ganztägigen Termins.
- Die UID hängt am geplanten Termin: ein erneuter Import ersetzt einen
  verschobenen Termin, statt ihn zu verdoppeln (wenn der Kalender UIDs achtet).
  Dazu `SEQUENCE`, `LAST-MODIFIED` und `STATUS` (Abschnitt «Kalender
  aktualisieren»).

## Kalender aktualisieren (Variante a, ohne Server; 28.10.2026)

Entscheidung des Auftraggebers zwischen webcal-Abo (Server) und «ohne
Server»: Variante a. Die App bietet nach einer Planänderung eine neue Datei
an; der Gerätekalender ersetzt damit die bestehenden Termine.

- **Feste UID** je Termin, nie zufällig (`planEventUid`,
  `src/lib/export/icsSync.ts`): Wochentagsplan `Block-Einheit-Plantermin`
  (wie bisher, ein verschobener Termin behält sie), Rotation
  `Block-Einheit-w<Woche>` (dort wandert der Plantermin mit dem heutigen Tag).
- **SEQUENCE** steigt nur, wenn sich der sichtbare Inhalt ändert (Tag,
  Uhrzeit, Dauer, Titel, Beschreibung, Alarm); **LAST-MODIFIED** ist der
  Zeitpunkt dieser Änderung, `DTSTAMP` der Export. `STATUS:CONFIRMED` für
  offene Termine.
- **Gestrichene Einheiten** (Override «entfernen», gelöschte eigene Einheit,
  neuer Block statt des alten): ein früher exportierter, noch kommender
  Termin, den es im Plan nicht mehr gibt, geht als `STATUS:CANCELLED` mit
  erhöhter `SEQUENCE` und ohne Alarm mit — bei jedem weiteren Export
  unverändert, bis sein Tag vorbei ist. Erledigtes und Vergangenes wird nie
  abgesagt.
- **Merkzettel** auf dem Gerät (`kydon.calendar.export.v1`,
  `src/lib/calendarExport.ts`): je exportierter UID Fingerabdruck des
  Inhalts, Zähler, Änderungszeitpunkt und der Termin selbst (für die Absage).
  Kein Schemafeld, kein Abgleich: er beschreibt, was in DIESEM
  Gerätekalender steht. Fehlt er (anderes Gerät, privater Modus), beginnt der
  Zähler bei 0; die UIDs bleiben gleich, nur Absagen kennt die App dann nicht.
- **In der App** (Plankalender): weicht der Plan vom Merkzettel ab, steht
  oben «Plan geändert seit dem letzten Export» mit Erklärung und dem Knopf
  «Kalender aktualisieren» (lädt die Datei neu). Die Erklärung sagt, dass man
  die Datei danach öffnen muss — sonst ändert sich im Kalender nichts. Ohne
  früheren Export erscheint kein Hinweis.
- **Grenze:** Ob ein Kalender beim erneuten Öffnen ersetzt statt
  verdoppelt, entscheidet der Kalender. RFC 5545 sieht es über UID und
  SEQUENCE vor; einzelne Dienste (Web-Import mancher Anbieter) übernehmen
  bekannte UIDs beim Import nicht neu. Das ist ohne Abo nicht zu lösen und
  steht nicht als Versprechen in der App.
- Prüffall: `tests/kalenderAktualisieren.spec.ts`.

**Abgleich in zwei Richtungen ist nicht möglich.** Eine PWA hat keinen Zugriff
auf den Kalender des Geräts (es gibt keine Kalender-API im Web). Der Export ist
eine Momentaufnahme: nach Änderungen in KYDON erneut exportieren («Kalender
aktualisieren», oben); was im Gerätekalender verschoben wird, kommt nicht
zurück. Ein Zugriff auf Google-
oder Microsoft-Kalender ginge nur über deren Konten-API (OAuth, Server,
Einwilligung) — nicht gebaut, eigene Entscheidung.

## Kalender-Abo (webcal), gebaut

Entscheidung des Auftraggebers (28.10.): echtes Abo, eine Richtung. Ein
abonnierter Kalender (`webcal://…`) lädt selbst nach — Änderungen in KYDON
kommen ohne erneuten Export an; was im Kalender verschoben wird, kommt nicht
zurück.

**Der Server rechnet keine Termine (§19.9).** Die App rechnet den
Kalendertext wie beim Export (`occurrences` → `buildPlanIcs`) und legt ihn
fertig ab; die Edge Function liefert ihn nur aus.

| Teil | Ort |
|---|---|
| Tabelle `calendar_feeds` (eine Zeile je Konto: `token_hash`, `ics` ≤ 512 KB, `updated_at`, `last_fetch_at`) | `supabase/migrations/20261028100000_calendar_feed.sql` |
| Auslieferung, ohne JWT | Edge Function `supabase/functions/calendar-feed` |
| Reine Hilfen der Funktion (Schlüsselform, Hash, Drosselung, Kopfzeilen) | `supabase/functions/_shared/calendarFeed.ts` |
| Schlüssel, Hash, Adressen, Titelwahl, Fingerabdruck, Hoch-/Nachladen | `src/lib/supabase/calendarFeed.ts` |
| Gerätezustand `kydon.calendarFeed.v1` (Schlüssel im Klartext, Titelwahl, letzter Fingerabdruck) | `src/lib/supabase/calendarFeedState.ts` |
| Termine des aktiven Blocks → Kalendereinträge | `src/features/plan/calendarFeedEvents.ts` |
| Abschnitt «Kalender abonnieren» | `src/features/plan/CalendarFeedPanel.tsx` (im Plankalender) |
| Nachführen bei Planänderung (auch nach Abgleich) | `src/features/plan/useCalendarFeedRefresh.ts` (App-Hülle) |

**Schlüssel.** 32 Byte aus `crypto.getRandomValues`, base64url (43 Zeichen).
Der Server bekommt nur den SHA-256 (`token_hash`, Hex). Den Klartext hält nur
das Gerät, damit die Adresse wieder angezeigt werden kann. Geht er verloren
(Speicher geleert, anderes Gerät), sieht die App das Abo auf dem Server
(«besteht, Adresse unbekannt») und bietet «Adresse erneuern» an.
«Adresse erneuern» schreibt einen neuen Hash in dieselbe Zeile — die alte
Adresse ist sofort ungültig. «Abo beenden» löscht die Zeile; die
Kontolöschung nimmt sie über den Fremdschlüssel mit.

**Adresse.** `webcal://<projekt>.supabase.co/functions/v1/calendar-feed?t=<token>`
(«In Kalender öffnen») und dieselbe mit `https://` zum Kopieren (Google:
«Weitere Kalender» → «Per URL»). Die Funktion nimmt auch die Pfadform
`/calendar-feed/<token>.ics`.

**Was im Abo steht.** Alle Termine des aktiven Blocks (auch Erledigtes und
Vergangenes: ein Abo ersetzt bei jedem Laden den Inhalt), Tag, Uhrzeit mit
TZID, Dauer, Alarm der Block-Erinnerung (nur offene Termine). Titel nach
Einstellung «Titel im Kalender»: neutral «Training» ohne Beschreibung
(Vorgabe) oder Name der Einheit mit Intention und Dauer. Nie Notizen, Werte,
Gesundheitsdaten. Die Neutralisierung ersetzt Titel und Beschreibung in den
Daten vor `buildPlanIcs` (`feedEvents`); `ics.ts` bleibt unverändert. Die
Kennung je Termin ist dieselbe wie beim Export.

**Nachführen.** Beim Öffnen des Plankalenders und 15 s nach jeder Änderung
am Plan (auch durch den Abgleich) rechnet die App den Text neu. Übertragen
wird nur, wenn sich der Fingerabdruck (SHA-256 ohne `DTSTAMP`) geändert hat,
und höchstens einmal je Minute. Nur das Gerät, auf dem das Abo eingeschaltet
wurde (oder das es als bestehend erkannt hat), führt nach; ohne Konto, ohne
Netz und in der Demo passiert nichts. Messen und Plan bleiben netzfrei.

**Edge Function `calendar-feed`.** GET/HEAD; Schlüsselform prüfen, Hash
bilden, Zeile laden, `text/calendar; charset=utf-8` mit
`Cache-Control: private, max-age=900`, schwachem `ETag` aus `updated_at`
(→ 304), `nosniff`, CSP `default-src 'none'; sandbox`. Unbekannt oder falsch
geformt → 404 ohne Hinweis. Drosselung: je Schlüssel-Hash höchstens eine
Datenbankabfrage je Minute und Instanz — wer früher fragt, bekommt dieselbe
Antwort (auch «unbekannt») aus dem Zwischenspeicher. `last_fetch_at` höchstens
alle 15 Minuten. Der Schlüssel wird nie protokolliert. Nach «Abo beenden» kann
eine laufende Instanz höchstens noch eine Minute lang die alte Antwort geben.

**Grenzen, offen benannt.** Kalenderdienste laden in eigenem Takt: Apple
etwa stündlich bis täglich (einstellbar), Google bis zu 24 Stunden. Ob ein
Kalender `VALARM` aus einem Abo übernimmt, entscheidet er selbst (Google
nicht). Wer die Adresse kennt, sieht die Termine — die App sagt das am
Abschnitt.

**Einspielen** (Hauptagent bzw. Auftraggeber; hier nicht eingespielt):

1. Migration `supabase/migrations/20261028100000_calendar_feed.sql` im
   SQL-Editor ausführen (oder `supabase db push`).
2. Funktion ohne JWT-Prüfung ausliefern:
   `supabase functions deploy calendar-feed --no-verify-jwt`
   (eine `supabase/config.toml` gibt es im Repo nicht; im Dashboard
   «Enforce JWT verification» für `calendar-feed` aus).
3. Nach dem Ausliefern prüfen: Abruf mit unbekanntem Schlüssel → 404;
   Abruf mit echtem Schlüssel → `Content-Type: text/calendar` (Supabase
   schreibt bei Edge Functions einzelne Inhaltstypen um — falls dort
   `text/plain` ankommt, die Pfadform `.ics` probieren und hier nachtragen).
4. Datenschutzerklärung, Abschnitt «Kalender-Abo» (de/en in
   `src/features/legal/texts.ts`) — Rechtstext, Freigabe des Auftraggebers.

## Prüffall

`tests/kalenderErinnerung.spec.ts`: Vererbung und Reihenfolge der Uhrzeit,
Verschieben mit Uhrzeit, Erinnerungszeitpunkte (auch über Mitternacht),
Kalenderdatei (TZID und VTIMEZONE für Berlin, New York, Sydney, Tokio,
Kolkata; Ende über die Umstellung; ganztägig DATE; ohne Zone UTC; Dauer,
VALARM, Zeilenlänge), Migration 46 → 47, Push-Text
und Fälligkeit, Bildschirme (Block, Kalender, Heute, Export).

`tests/calendarFeed.spec.ts`: Schlüsselform und Hash (App und `_shared`
gleich), Adressen, Pfad- und Abfrageform, neutrale Titel, Fingerabdruck und
Drosselung, Zwischenspeicher und Kopfzeilen der Funktion, Migration (RLS,
nur Hash, Grenze), Abschnitt im Plankalender ohne Konto (Hinweis) und mit
Konto (nur Hash und neutraler Text gehen hinaus, erneuern, beenden,
«Adresse unbekannt»).

## Einspielen

1. Migration `supabase/migrations/20261027110000_push_training.sql`.
2. Edge Function `push` neu ausliefern (`supabase functions deploy push`).
3. Datenschutzerklärung, Abschnitt Push: «Zeitpunkte der Trainingserinnerung»
   ergänzen — Rechtstext, nur nach Freigabe.
