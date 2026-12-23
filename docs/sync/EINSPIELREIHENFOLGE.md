# Migrationen zum Abgleich: eine Reihenfolge

Stand 23.12.2026. **Nichts eingespielt.** B ist ein Entwurf ohne Freigabe: [entwurf-migration.sql](entwurf-migration.sql). Die sechs sind auf `cloud/s-supabase` geprüft
(`docs/sprint/MIGRATIONEN-EINSPIELEN.md`).

## 1. Reihenfolge

| | Migration | Hängt ab von | Allein nützlich? |
|---|---|---|---|
| 1 | `20261222100000_sync_revisions` | – | nein, erst mit der neuen App. Für sie zwingend |
| 2 | `…110000_new_user_identity` | – | **ja**, sofort für neue Konten |
| 3 | `…120000_account_both` | – | erst mit der neuen App |
| 4 | `…130000_consent_cleared` | – | erst mit der neuen App |
| 5 | `…140000_health_entries_touch_insert` | – | ja, kleine Absicherung |
| 6 | `…150000_health_person_tombstone` | – | **ja** |
| 7 | **B**, eine neue Datei mit späterer Nummer | **1 und 6** | B2 und B3 ja; B1 erst mit der neuen App |

**Danach die App, zuletzt `delete-account`** mit dem neuen Aufruf. Zurück in umgekehrter Folge; B muss vor Nummer 1 weg.

**Berichtigt:** Früher stand hier `delete-account` vor der App. Das wäre falsch. Erst dieser Aufruf setzt den Vermerk, und scheitert danach das Löschen, ist das Konto gesperrt. «Konto weiter nutzen» bietet bisher
keine App an, weder die ausgelieferte noch `cloud/p0-nachtrag` oder `cloud/b-konto-abo` (Hinweis der Sitzung Zahlung/Konto, nachgesehen). B allein sperrt niemanden. Der Bildschirm ist also Voraussetzung für den Aufruf, nicht für B.

**Überholt:** `delete_person` aus `VORSCHLAG-PERSON-LOESCHEN.md` und der Löschschutz aus `vorschlag-loeschschutz.md`, beide in B enthalten. Zwei Fassungen von `delete_person` nebeneinander
darf es nicht geben: Sie haben verschiedene Parameter, Postgres behielte beide.
**Nicht in B:** `einwilligung-schutz.sql` (Schutz des Widerrufs). Nach dem Code nicht nötig, solange keine ausgelieferte App bedingungslos in `sensitive_consents` schreibt.

### Gemessen (lokales Postgres 16, 46 ausgelieferte Migrationen)

| Prüfung | Ergebnis |
|---|---|
| Jede der sechs einzeln auf dem ausgelieferten Stand | läuft durch |
| Die sechs, dann B | läuft durch, das ist der Sollstand |
| **B vor den sechs** | läuft **ohne Fehlermeldung** durch, Ergebnis ist aber falsch |
| **Die sechs nach B noch einmal** | ebenso falsch, ohne Fehlermeldung |

**Der Fehler in beiden Fällen:** `…100000` legt `lock_sync_revision` neu an und entfernt dabei die Zeile, mit der B die Kontolöschung vor Verklemmungen schützt. Unter Last, acht Verbindungen auf einem Konto, 15 s:

| | Kontolöschungen gelungen | gescheitert | Verklemmungen im Protokoll |
|---|---|---|---|
| mit der Zeile | 121 | 0 | 0 |
| ohne die Zeile | 25 | **26** | 106 |

Daten blieben in keinem gelungenen Lauf zurück. Die Last ist weit über dem Alltag.

### Behebung: Die Schutzzeile gehört in `…100000`

[entwurf-schutzzeile.patch](entwurf-schutzzeile.patch) ergänzt dort vier Zeilen: `lock_sync_revision` ruft den Löschschutz auf, **sobald es ihn gibt**. B legt die Funktion nicht mehr selbst an. Damit entsteht sie nur noch an einer Stelle.
Die Datei ändert der Bearbeiter, nicht diese Prüfung. Noch ist keine der sechs eingespielt; danach ginge das nur mit einer weiteren Migration.

| Gemessen mit Patch, 46 Migrationen als Grundlage | Ergebnis |
|---|---|
| B an jeder Stelle vor und zwischen den sechs, die sechs in ihrer Nummernfolge | immer dasselbe Schema wie der Sollstand |
| Sechs, B, sechs, und B, sechs, B, sechs | ebenso |
| 40 zufällige Reihenfolgen, alles zweimal | keine Fehlermeldung, die Schutzzeile ist immer da |
| Last wie oben, 15 s, Sollreihenfolge | 114 Kontolöschungen, **0 gescheitert**, 0 Verklemmungen |
| Last, B zuerst und die sechs zuletzt noch einmal | 112, **0 gescheitert**, 0 Verklemmungen |
| Zum Vergleich ohne Patch, B vor den sechs | 32 gelungen, **32 gescheitert** |
| `…100000` mit Patch, aber ohne B | läuft, wie bisher |
| Fälle zu Personenlöschung, späten Zeilen und Wettläufen | gleiches Ergebnis wie mit der alten Fassung von B |

**Zweiter Fund, unabhängig von B:** `…110000` und `…120000` legen beide `handle_new_user` an. Läuft `…110000` zuletzt, geht `self_testing` bei neuen Konten still verloren (18 der 40 Zufallsreihenfolgen). In der Nummernfolge passiert das nicht,
auch nicht beim Wiederholen. Regel deshalb: **die sechs immer in ihrer Nummernfolge**, nie `…110000` einzeln nachholen.

Nachsehen, nur lesend, muss zweimal `true` ergeben:

```sql
select position('refuse_if_deleted' in prosrc) > 0 from pg_proc where oid = 'public.lock_sync_revision(uuid)'::regprocedure;
select position('self_testing' in prosrc) > 0 from pg_proc where oid = 'public.handle_new_user()'::regprocedure;
```

## 2. Der zusätzliche Aufruf in `delete-account`

```ts
// nach dem Beenden der Abos, vor delete_account_data, als EIGENE Anfrage
const { error: markError } = await admin.rpc('begin_account_deletion', { p_user_id: userId })
if (markError && markError.code !== 'PGRST202') {
  console.error('delete-account: Vermerk', markError.message)
  return json(req, { error: 'delete_failed' }, 500)
}
```

| Punkt | Festlegung |
|---|---|
| Rechte | nur `service_role`; die Kennung kommt wie bisher nur aus dem geprüften Token |
| Rückgabe | keine. Mehrfach aufrufbar |
| Wartezeit | wartet, bis laufende Schreiber dieses Kontos fertig sind |
| `PGRST202` | Funktion fehlt, B ist nicht eingespielt: weiter wie heute. Jeder andere Fehler: nichts löschen |
| Warum nach Stripe | Scheitert das Beenden der Abos, darf das Konto nicht gesperrt zurückbleiben |
| Warum eigene Anfrage | In einer Transaktion mit dem Löschen verklemmt es sich (gemessen) |
| Scheitert danach `delete_account_data` | Daten noch da, Konto nimmt nichts an. Erneut löschen genügt; behalten kann man es erst mit dem neuen Bildschirm |
| `auth_delete_failed` | Daten weg, Konto nimmt nichts an. Erneut löschen genügt |
| Gelingt alles | Der Vermerk verschwindet mit dem Konto |

**App:** `my_account_deletion()` beim Start mit Netz und nach unklarer Antwort. Bei `true` ruht der Abgleich und es gibt zwei Wege: «Erneut löschen» und «Konto weiter nutzen» (`resume_account()`, nur auf
ausdrücklichen Tipp). Fehlt die Funktion, gilt «kein Vermerk». Die Behandlung von `PGRST202` ist aus der Beschreibung von PostgREST übernommen, nicht gemessen.

## 3. Ausgelieferte App gegen den neuen Server

| Server | Stand |
|---|---|
| mit den sechs | **gemessen** von `cloud/s-supabase` am echten Stapel: gleiches Endergebnis wie ohne (ALT1, ALT2) |
| mit den sechs **und B** | **noch nicht mit der App gemessen.** Nur ihre Anfragen als SQL nachgestellt. Angefragt bei der Sitzung Supabase |

Was dort herauskommen muss:

1. ALT1 und ALT2 mit B: gleiches Endergebnis wie ohne B.
2. Neue App löscht eine Person, die alte hat für sie ungesendetes Training und einen Befund: Beides wird zum Löschvermerk, andere Personen im selben Paket kommen an.
3. `begin_account_deletion`, dann gleicht die alte App ab: Der Abgleich scheitert, auf dem Gerät bleibt alles, im Konto entsteht nichts.
4. `resume_account`: Die alte App gleicht wieder ab, alles kommt an.
5. `delete-account` mit und ohne B, und mit Abbruch zwischen den beiden Aufrufen.

## 4. Was niemand geprüft hat

«Die Liste der Ursachen ist nicht nachweislich vollständig» heisst konkret:

**Beobachtet, Ursache unbekannt**
- Rote Saaten 8000087, 8000454, 8000520 auf `8c392e6a`.
- Sechs weitere dort rote Saaten (9000028, 217, 256, 477, 488, 834) sind nicht einzeln untersucht.

**Vom Zufallslauf nicht abgedeckt** (er kennt Dokument und Zeitreihen, zwei oder drei Geräte, einen nachgebauten Server)
- Die Gesundheitsschicht: dort gibt es nur Einzelfälle, keinen Zufallslauf über Eintragen, Löschen, Widerruf, Freigabe und Abbruch.
- Alte und neue App durcheinander im selben Konto; nur Einzelfälle.
- Zwei Menschen im selben Bestand (Inhaber und Teamtrainer) mit gleichzeitigen Änderungen; nur Einzelfälle.
- Zwei Reiter eines Geräts, die gleichzeitig tippen und abgleichen; nur Einzelfälle.
- Mehr als drei Geräte.

**Keinen Prüffall gefunden** (Suche nach Stichworten in den Prüffällen, kein Beweis des Fehlens)
- Abgleich in WebKit und Firefox. Alles zum Abgleich lief in Chromium, das iPhone also ungeprüft.
- Der Browser räumt nur einen Teil des Speichers, etwa die Daten, nicht aber den gemeinsamen Stand.
- Reise über Zeitzonen: Welcher Tag gilt, wenn zwei Geräte verschiedene Kalendertage haben.
- Ein Gerät, das Monate aus war, trifft auf endgültig Entferntes und hat eigene ungesendete Änderungen am selben Eintrag.
- Lesen in mehreren Seiten zu 500, während ein anderes Gerät schreibt, mit sehr grossem Bestand.

**Nur am nachgebauten oder lokalen Server**
- Der gehostete Dienst: Zeitgrenzen, Verbindungsabbrüche, Wiederholungen durch Zwischenstellen, Schreiben während einer Sicherung.
