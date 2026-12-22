-- =============================================================================
-- Gelöschte Person: der Grabstein ihres Dokuments nimmt die Gesundheitszeilen mit
--
-- WARUM: `athlete_document_tombstone` (20261011100000) leert beim Löschen eines
-- Athleten das Dokument und die Zeitreihen. Seine verschlüsselten Zeilen in
-- `health_entries` blieben stehen, ohne Frist.
--
-- WAS: sobald ein Dokument zum Grabstein wird, vermerkt der Server die lebenden
-- Zeilen dieses Athleten als gelöscht, alle mit dem Zeitpunkt des Grabsteins.
-- Damit läuft ihre Frist: `purge_expired()` entfernt sie nach 90 Tagen, auch wenn
-- sich kein Gerät mehr meldet.
--
-- VERMERKT, NICHT ENTFERNT: eine dieser Zeilen hält fest, welche Einwilligungen
-- widerrufen waren. Welche, kann der Server nicht wissen; ihr Inhalt ist
-- verschlüsselt. Entfernte er alle, brächte eine alte Sicherung Widerrufenes
-- zurück. Das Chiffrat der übrigen räumt das nächste Gerät mit Phrase
-- (`src/lib/supabase/healthPerson.ts`); kommt die Person vorher zurück, leben die
-- Zeilen wieder auf.
--
-- ZWEITE SICHERUNG: die App vermerkt und räumt diese Zeilen selbst und setzt
-- diese Migration nicht voraus. Sie zählt, wenn das Gerät direkt nach dem Löschen
-- ausfällt.
--
-- ZUGRIFF: unverändert, keine Richtlinie wird angefasst. Die Funktion läuft mit
-- den Rechten dessen, der löscht (security invoker): `health_update_own` lässt
-- nur die eigenen Zeilen zu. Löscht jemand anders im Team, bleiben die Zeilen
-- des Inhabers, bis dessen App sie räumt.
--
-- Zweimal ausführbar.
-- =============================================================================

create or replace function public.health_person_tombstone()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  update public.health_entries
     set deleted_at = new.deleted_at
   where owner_id = new.owner_id
     and athlete_id = new.athlete_id
     and deleted_at is null;
  return null;
end;
$$;

revoke execute on function public.health_person_tombstone() from public, anon, authenticated;

drop trigger if exists athlete_documents_health_tombstone on public.athlete_documents;
create trigger athlete_documents_health_tombstone
  after update of deleted_at on public.athlete_documents
  for each row
  when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.health_person_tombstone();
