-- =============================================================================
-- Gelöschte Person: der Grabstein ihres Dokuments nimmt die Gesundheitszeilen mit
--
-- WARUM: `athlete_document_tombstone` (20261011100000) leert beim Löschen eines
-- Athleten das Dokument und die Zeitreihen. Seine verschlüsselten Zeilen in
-- `health_entries` blieben stehen, mit vollem Inhalt.
--
-- WAS: sobald ein Dokument zum Grabstein wird, entfernt der Server die lebenden
-- Zeilen dieses Athleten. Löschvermerke bleiben, wie sie sind: sie tragen keine
-- Angaben, und einer von ihnen hält fest, welche Einwilligungen widerrufen waren.
-- Entfernt, nicht vermerkt: ein Gerät, das die Person aus einer Sicherung
-- zurückholt, schreibt ihre Angaben wieder hin, statt sie für gelöscht zu halten.
--
-- ZWEITE SICHERUNG: die App räumt diese Zeilen selbst (src/lib/supabase/
-- healthPerson.ts), auch die von früher Gelöschten, und setzt diese Migration
-- nicht voraus. Sie zählt, wenn das Gerät direkt nach dem Löschen ausfällt.
--
-- ZUGRIFF: unverändert, keine Richtlinie wird angefasst. Die Funktion läuft mit
-- den Rechten dessen, der löscht (security invoker): `health_delete_own` lässt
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
  delete from public.health_entries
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
