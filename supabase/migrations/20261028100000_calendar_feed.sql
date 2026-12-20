-- =============================================================================
-- Kalender-Abo (webcal) des Plankalenders (docs/kalender-erinnerung.md,
-- Abschnitt «Kalender-Abo (webcal), gebaut»)
--
-- WAS DAS IST: Der Athlet schaltet im Plankalender «Kalender abonnieren» ein.
-- Die App erzeugt einen geheimen Zufallsschlüssel (32 Byte, base64url) und
-- schreibt dessen SHA-256 zusammen mit dem fertigen Kalendertext (.ics, von
-- der App gerechnet — der Server rechnet keine Termine, §19.9) in diese
-- Tabelle. Der Kalenderdienst des Nutzers (Apple, Google, Microsoft …) holt
-- den Text über die Edge Function `calendar-feed` mit dem Schlüssel in der
-- Adresse. Ändert sich der Plan, schreibt die App den Text neu.
--
-- WAS DER SERVER ERFÄHRT: den Kalendertext, so wie er im Kalender steht —
-- Tage, Uhrzeiten, Dauer und je nach Einstellung «Training» oder den Namen
-- der Einheit. Keine Notizen, keine Messwerte, keine Gesundheitsdaten. Den
-- Schlüssel selbst nie: gespeichert ist nur sein SHA-256. Dazu der Zeitpunkt
-- des letzten Abrufs (höchstens alle 15 Minuten nachgeführt).
--
-- WER WAS DARF: jede Person liest, schreibt und löscht nur ihre eigene Zeile
-- (RLS); anon nichts, TRUNCATE niemand. Gelesen wird über den Schlüssel nur
-- von der Edge Function mit dem Dienstschlüssel. Konto weg → Zeile weg
-- (Fremdschlüssel, on delete cascade). «Abo beenden» löscht die Zeile.
--
-- Einspielen: im SQL-Editor ausführen; danach die Funktion `calendar-feed`
-- ohne JWT-Prüfung ausliefern
-- (`supabase functions deploy calendar-feed --no-verify-jwt`).
-- Nicht live angewendet.
-- =============================================================================

create table if not exists public.calendar_feeds (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  token_hash    text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  ics           text not null check (octet_length(ics) <= 524288 and ics like 'BEGIN:VCALENDAR%'),
  updated_at    timestamptz not null default now(),
  last_fetch_at timestamptz
);

comment on table public.calendar_feeds is
  'Kalender-Abo je Konto: SHA-256 des geheimen Schlüssels und der von der App gerechnete Kalendertext. Eigene Zeile; gelesen über den Schlüssel nur von der Edge Function calendar-feed.';

alter table public.calendar_feeds enable row level security;

drop policy if exists calendar_feeds_own_select on public.calendar_feeds;
create policy calendar_feeds_own_select on public.calendar_feeds
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists calendar_feeds_own_insert on public.calendar_feeds;
create policy calendar_feeds_own_insert on public.calendar_feeds
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists calendar_feeds_own_update on public.calendar_feeds;
create policy calendar_feeds_own_update on public.calendar_feeds
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists calendar_feeds_own_delete on public.calendar_feeds;
create policy calendar_feeds_own_delete on public.calendar_feeds
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.calendar_feeds from anon;
revoke truncate on table public.calendar_feeds from authenticated;

-- Stand des Textes setzt der Server, nicht die Uhr des Geräts.
drop trigger if exists calendar_feeds_updated_at on public.calendar_feeds;
create trigger calendar_feeds_updated_at before insert or update of token_hash, ics on public.calendar_feeds
  for each row execute function public.set_updated_at();
