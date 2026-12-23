# Entwurf: Bestand beim Abmelden kontogebunden verschlüsseln (Frage 09)

Entwurf vom 23.12.2026, **nicht gebaut**. Auftrag des Betreibers: Ungesendete Daten kontogebunden verschlüsselt sichern; kein anderes Konto
darf sie sehen, übernehmen, verändern oder abgleichen (`docs/masterauftraege/08`, `09`).

## Kurz

- **Beim Abmelden** verschlüsselt die App den ganzen Bestand dieses Kontos («Siegel») und entfernt den Klartext.
- **Der Schlüssel** entsteht am Server, einer je Konto. Das Gerät holt ihn, solange es angemeldet und online ist, und wirft ihn beim Abmelden weg.
- **Öffnen** kann nur, wer sich mit diesem Konto wieder anmeldet. Dafür braucht es ohnehin Netz.
- Passwortwechsel und vergessenes Passwort ändern nichts am Schlüssel. Mit dem Konto verschwindet er.

## Warum der ganze Bestand

Gewöhnliches Abmelden lässt heute **alles** im Klartext auf dem Gerät: Bestand (`kydon.data.v1`), Zweitschrift, Sicherungen mit
Ungesendetem und den gemeinsamen Stand des Abgleichs. Das nächste Konto sieht die Werte (Mangel K-043-1). Nur das Ungesendete zu verschlüsseln, liesse
den Rest offen liegen. Und ohne den gemeinsamen Stand wäre nach dem Anmelden nicht mehr zu unterscheiden, was neu, geändert oder gelöscht
ist. Das Siegel enthält darum:

- Bestand und Zweitschrift, falls sie voneinander abweichen
- gemeinsamen Stand, Löschungen, offene Fragen, Besitzermarke (`kydon.sync.*`)
- eigene Sicherungen (`unsent:*`) samt Namensliste und noch nicht abgelegte Eingaben (`unsent.entering`)

Aussen bleiben nur Fassung, Zeitpunkt, Zufallswert und ein Fingerabdruck des Kontos (`printOf`, gibt es schon). **Keine Namen und keine Anzahl:** Die
Namensliste der Sicherungen steht heute im Klartext.

## Schlüsselverwaltung

| Frage | Antwort |
|---|---|
| Woher ohne Netz? | Er liegt schon da: geholt beim Anmelden, sonst beim nächsten Abgleich; abgelegt in IndexedDB neben dem Gesundheitsschlüssel, nicht auslesbar (`extractable: false`) |
| Schlüssel fehlt beim Abmelden ohne Netz | Nicht still unverschlüsselt ablegen. Die App sagt es und bietet an: angemeldet bleiben, als Datei speichern und leeren, oder trotzdem abmelden wie heute |
| Neues Gerät | Es holt denselben Schlüssel. Das Siegel selbst bleibt auf dem alten Gerät; was dort ungesendet war, gibt es nur dort |
| Passwortwechsel, vergessenes Passwort | Kein Einfluss: der Schlüssel hängt am Konto, nicht am Passwort |
| Gelöschtes Konto | Der Schlüssel geht mit (Fremdschlüssel mit Löschweitergabe). Siegel auf Geräten sind danach unlesbar, auch für den Betreiber |
| Zwei Geräte legen ihn zugleich an | Anlegen «wenn noch keiner da ist», dann lesen: beide bekommen denselben |
| Server aus Sicherung wiederhergestellt | Fehlt der Schlüssel danach, bekommt ein angemeldetes Gerät einen neuen. Siegel, deren Schlüssel in der Sicherung fehlte, sind verloren |

Verworfen:

- **Schlüssel aus dem Passwort:** Nach «Passwort vergessen» wären die Messungen weg.
- **Aus der Gesundheitsphrase:** Die meisten haben keine, und sie müsste nach jedem Abmelden eingetippt werden.
- **Nur auf dem Gerät:** Der Schlüssel läge neben dem Siegel. Das verdeckt, schützt aber nicht. Als Übergang ohne Migration denkbar, dann darf es nicht «verschlüsselt» heissen.

## Migration (Entwurf)

```sql
create table if not exists public.seal_keys (
  owner_id   uuid primary key references auth.users (id) on delete cascade,
  secret     bytea not null default extensions.gen_random_bytes(32) check (octet_length(secret) = 32),
  created_at timestamptz not null default now()
);
alter table public.seal_keys enable row level security;
revoke all on table public.seal_keys from public, anon, authenticated;
grant select on table public.seal_keys to authenticated;
grant insert (owner_id) on table public.seal_keys to authenticated;
drop policy if exists seal_keys_select_own on public.seal_keys;
create policy seal_keys_select_own on public.seal_keys for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists seal_keys_insert_own on public.seal_keys;
create policy seal_keys_insert_own on public.seal_keys for insert to authenticated with check ((select auth.uid()) = owner_id);
```

Lokal geprüft, zurückgerollt: Der Inhaber bekommt genau einen Schlüssel, auch beim zweiten Anlegen; ein anderes Konto sieht keinen und kann keinen für
ihn anlegen; ändern, löschen oder selbst vorgeben kann ihn niemand; ohne Anmeldung kein Zugriff; mit dem Konto ist er weg.
**Rückweg:** nur die App zurücknehmen. Die Tabelle zu entfernen, machte vorhandene Siegel unlesbar.

## Ablauf

**Versiegeln**, bei «Abmelden» und wenn sich ein anderes Konto anmeldet, während noch ein fremder Klartext liegt:

1. Mit Netz zuerst noch einmal abgleichen, mit kurzer Geduld. Danach alle Reiter anhalten (Sperre des Abgleichs).
2. Verschlüsseln: AES-GCM 256, frischer Zufallswert je Siegel, Fassung und Kontokennung als mitgeprüfter Zusatz.
3. In IndexedDB ablegen, zurücklesen, öffnen, vergleichen.
4. Erst dann Vermerk «räumen» setzen (`noteClearing`, gibt es schon), Klartext und Schlüssel entfernen, abmelden.

**Öffnen**, nach dem Anmelden: Schlüssel holen, öffnen, Klartext schreiben, zurücklesen und vergleichen, dann Siegel entfernen und abgleichen.

| Abbruch | Folge |
|---|---|
| vor Schritt 3 fertig | Klartext da, noch angemeldet; nichts verloren |
| zwischen 3 und 4 | Siegel und Klartext da; der Klartext gilt, das Siegel wird verworfen |
| während 4 | der Vermerk steht; der nächste Start räumt zu Ende |
| beim Öffnen vor dem Vergleich | das Siegel bleibt und gilt |
| beim Öffnen nach dem Vergleich | beides da und gleich; das Siegel geht |

Der Stand braucht dafür eine Marke im Siegel und im Klartext, sonst ist nach einem Abbruch nicht zu entscheiden, welcher gilt.

**Kein Siegel ohne Zutun:** Läuft die Sitzung ab oder meldet ein anderes Gerät das Konto überall ab, bleibt der Bestand offen und benutzbar wie heute.
Sonst wäre am Testtag ohne Netz alles verschlossen (harte Regel 8). Meldet sich danach ein anderes Konto an, wird zuerst versiegelt.

**Schlüssel nicht zu bekommen** (Dienst gestört): Die App sagt, dass Daten verschlossen bereitliegen, und versucht es wieder. Messen geht, der Abgleich
wartet; das neu Erfasste kommt nach dem Öffnen dazu (`withEntered`, gibt es schon). **Lässt sich ein Siegel nicht öffnen**, bleibt es liegen; gelöscht wird
es nur ausdrücklich.

## Bedrohungen

| Wer | Heute | Mit Siegel |
|---|---|---|
| Nächstes Konto am selben Gerät, in der App | sieht Leistungswerte | sieht, dass etwas verschlossen liegt, sonst nichts |
| Dieselbe Person mit Entwicklerwerkzeugen, oder jemand mit Kopie des Browserprofils nach dem Abmelden | liest alles | nur Chiffrat |
| Fremdes Konto ruft den Schlüssel ab | – | RLS verweigert es |
| Siegel verändert oder einem anderen Konto untergeschoben | – | Öffnen schlägt fehl |
| Betreiber | hat das Gerät nicht | hat den Schlüssel, aber das Siegel verlässt das Gerät nie |

**Was es nicht schützt:**

- Solange jemand angemeldet ist, liegt der Bestand offen auf dem Gerät, wie heute. Ein vergessenes Abmelden schützt nichts.
- Wer Konto **und** Gerät hat, öffnet das Siegel. Ebenso Betreiber oder Behörde mit Zugriff auf Server **und** Gerät. Für Gesundheitsangaben ist das schwächer als ihre
  Verschlüsselung am Server, deren Schlüssel der Betreiber nie hat.
- Schadprogramme und Browser-Erweiterungen, die während der Anmeldung mitlesen, und Kopien von vorher.
- Reste auf dem Datenträger: Der Browser überschreibt Gelöschtes nicht sicher. Gegen eine forensische Untersuchung hilft nur die Verschlüsselung des Geräts.
- Verlust: Wer die Websitedaten löscht, das Gerät verliert oder das Siegel löscht, verliert das Ungesendete. Das Siegel ist keine Sicherung.

## Geprüft und nicht geprüft

Kern ohne die App (`tests/kern/siegel.kern.ts`), 5 Mio. Zeichen, die Grenze des `localStorage`:

| Browser | verschlüsseln | ablegen | öffnen |
|---|---|---|---|
| Chromium | 15–20 ms | 23–34 ms | 18–27 ms |
| Chromium, vierfach gedrosselt | 85 ms | 50 ms | 90 ms |
| Firefox | 15–19 ms | 56–60 ms | 40–45 ms |
| WebKit | 23–24 ms | 23–130 ms | 18 ms |

In allen drei, im flüchtigen und im dauerhaften Profil: Der abgelegte Schlüssel lässt sich nach dem Neuladen benutzen, aber nicht ausführen. Anderes Konto, anderer
Schlüssel und ein verändertes Byte: Öffnen schlägt jeweils fehl. Firefox und WebKit liefen in den Actions (Zweig `cloud/s-supabase-kernlauf`), je einmal.
**Nicht geprüft:** Safari auf einem echten iPhone (WebKit unter Linux ist nicht dasselbe), Speicherplatz (Siegel und Klartext liegen kurz doppelt), mehrere Reiter.

## Kleinste taugliche Lösung

Eine Migration, ein Modul `src/lib/store/seal.ts` (versiegeln, öffnen), Schlüsselablage neben `putHealthKey`, zwei Anschlüsse (Abmelden, Anmelden) und wenige Texte in
acht Sprachen. Web Crypto, keine neue Bibliothek. Reihenfolge: nach dem Abgleich, Migration vor der App.

Prüffälle, zuerst rot: Abmelden ohne Netz mit Ungesendetem, anderes Konto, zurück: nichts verloren, nichts gesehen · Klartext nirgends mehr auf dem Gerät · Abbruch nach
jedem Schritt · Passwort zurückgesetzt · Konto gelöscht · Schlüssel fehlt · zweiter Reiter offen · offene Frage und Löschung überstehen das Siegel · Widerrufenes kommt nicht zurück.

## Offen für den Betreiber

1. **Migration und Datenschutzhinweis:** Der Server speichert dann je Konto einen Schlüssel. Beides nur nach Freigabe.
2. **«Abmelden und Gerät leeren»:** Siegel anderer Konten stehen lassen (Vorschlag) oder mitlöschen?
3. **Nie wieder geöffnete Siegel** bleiben unbegrenzt liegen (Vorschlag, wie «Daten auf deinem Gerät bleiben, bis du sie löschst»).
4. Der Gesundheitsschlüssel bleibt heute nach dem Abmelden auf dem Gerät. Vorschlag: so lassen, sonst ist nach jedem Abmelden die Phrase nötig.
