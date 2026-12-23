# Entwurf: Ruhetage für den verbundenen Trainer freigeben

**Stand: Entwurf, nichts gebaut.** Keine Datei in `supabase/migrations`, nichts
ausgeführt. Grundlage: Betreiberentscheidung 23.12., Nr. 30 («Trainerübertragung
nur mit ausdrücklicher Freigabe»). Vor dem Bau: Freigabe durch den Betreiber,
Prüfung des Textes durch den Datenschutz (wie `checkin-datenschutz.md`).

## Was übertragen würde

Je Tag nur: Datum und «als Ruhetag bestätigt». Keine Einheiten, keine Last, keine
Notiz. **Fehlende Zeile heisst «nicht geteilt oder nicht dokumentiert», nie
«trainiert» und nie «Ruhe»** — das gilt auch in jeder Traineransicht.

Zeilen gibt es nur, solange der Schalter an ist. Zurücknehmen eines Ruhetags
löscht seine Zeile; Ausschalten löscht alle. Ein Tag mit Einheit oder Aktivität
wird nicht übertragen (`trainingDayState === 'rest'`).

Der Schalter ist **eigenständig**: die Freigabe der Check-ins schliesst Ruhetage
nicht ein. Vorgabe: aus.

## Migration (Entwurf, Vorlage `20261004100000_shared_checkins.sql`)

```sql
create table if not exists public.shared_rest_days (
  owner_id   uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  updated_at timestamptz not null default now(),
  primary key (owner_id, day),
  -- Nur Vergangenes und heute (ein Tag Spielraum für Zeitzonen).
  constraint shared_rest_days_past check (day <= (now() at time zone 'utc')::date + 1)
);

alter table public.shared_rest_days enable row level security;

create policy shared_rest_days_select_own on public.shared_rest_days
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy shared_rest_days_insert_own on public.shared_rest_days
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy shared_rest_days_update_own on public.shared_rest_days
  for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy shared_rest_days_delete_own on public.shared_rest_days
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Trainer: AUSSCHLIESSLICH über diese Funktion, keine Leserichtlinie auf der Tabelle.
-- Rumpf wie coach_shared_checkins(): nur aktive Verknüpfungen (coach_athlete_links),
-- nur nicht archivierte Athleten, höchstens 60 Tage zurück, search_path gesetzt,
-- execute nur für authenticated.
create or replace function public.coach_shared_rest_days(p_since date)
returns table (athlete_id uuid, display_name text, day date) ...
```

Zum Bau gehören ausserdem: Löschfrist (90 Tage) und Kontolöschung wie bei den
Check-ins, Löschen beim Ende der Verknüpfung prüfen, RLS-Prüffall gegen ein
lokales Supabase.

**Grenze:** Ein Eintrag im Client allein genügt nicht: Fällt der Ruhetag auf
einem Gerät ohne Netz, muss das Löschen nachgeholt werden (wie bei den
Check-ins die Warteschlange für Rücknahmen).

## Freigabetext (Entwurf, vor dem Bau in 8 Sprachen)

> **Ruhetage mit deinem Trainer teilen**
> Dein verbundener Trainer sieht, an welchen Tagen der letzten 60 Tage du einen
> Ruhetag bestätigt hast – nur das Datum, keine Einheiten, keine Notizen. Ein
> Tag, der dort fehlt, heisst nicht, dass du trainiert hast. Du kannst die
> Freigabe jederzeit ausschalten; die geteilten Tage werden dann vom Server
> gelöscht.
>
> [ ] Ja, ich teile meine Ruhetage mit meinem Trainer.

## Offen für den Betreiber

1. Sollen auch Einheiten «Belastung null» sichtbar werden? Hier nicht vorgesehen.
2. Unter 16 Jahren: dieselbe Regel wie bei den Check-ins klären.
