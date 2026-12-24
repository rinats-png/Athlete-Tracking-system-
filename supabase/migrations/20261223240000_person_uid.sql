-- =============================================================================
-- Feste Personenkennung: `athlete_documents.person_uid`
--
-- NICHT EINGESPIELT. Vor der ersten Auslieferung der Fassung mit Schema 58. Die Nummer liegt nach den Entwürfen zum
-- Schutz vor alten Apps (…200000 bis …230000); gebraucht wird von ihnen nichts, die Reihenfolge ist frei.
--
-- WARUM: Jeder frische Bestand nennt seine erste Person `athlete-1`. Im Team, nach einer Löschung und beim Mitnehmen kann
-- diese Kennung zwei Menschen gehören. Bisher entschieden Anlagezeitpunkte, wer wer ist. Zwei Menschen können sich aber
-- einen teilen (Import, Zusammenführung), und dann standen Befunde der einen bei der anderen.
--
-- REGEL: Eine Zufallszahl je Person, vergeben beim ersten Eintrag. Sie ist im Bestand eindeutig, ändert sich nie und geht mit,
-- wenn jemand seinen Bestand ins Team mitnimmt.
--
-- `null` HEISST: unbekannt. Bestehende Zeilen bekommen darum KEINE nachgetragen: Eine erfundene sähe aus wie ein Beleg, und
-- welche Zeile im Team welche im eigenen Konto ist, steht nirgends. Die App hält dann an und fragt; die Antwort setzt sie.
--
-- BELEGT EINE ÄLTERE APP (unter Schema 58) einen Grabstein neu, kann es jemand anderes sein: Die Kennung wird `null`.
--
-- Keine neue Tabelle, keine Änderung an Rechten: Es gelten die Zeilenregeln von `athlete_documents`. Zweimal ausführbar.
-- =============================================================================

alter table public.athlete_documents add column if not exists person_uid text;

alter table public.athlete_documents drop constraint if exists athlete_documents_person_uid_length;
alter table public.athlete_documents add constraint athlete_documents_person_uid_length
  check (person_uid is null or char_length(person_uid) between 8 and 80);

comment on column public.athlete_documents.person_uid is
  'Feste Kennung der Person, zufällig, unveränderlich, in jedem Bestand dieselbe. null: von früher, unbekannt; nie aus anderen Angaben ableiten.';

create unique index if not exists athlete_documents_person_uid_key
  on public.athlete_documents (owner_id, person_uid) where person_uid is not null and deleted_at is null;

create or replace function public.keep_person_uid()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.person_uid is null then return new; end if;
  if old.deleted_at is not null and new.deleted_at is null and coalesce(new.schema_version, 0) < 58 then
    new.person_uid := null;
  elsif new.person_uid is distinct from old.person_uid then
    raise exception 'Die Personenkennung ist unveränderlich' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.keep_person_uid() from public, anon, authenticated;

drop trigger if exists athlete_documents_person_uid on public.athlete_documents;
create trigger athlete_documents_person_uid before update on public.athlete_documents
  for each row execute function public.keep_person_uid();

-- RÜCKBAU. Trainingsdaten bleiben; verloren gehen die Kennungen, und die App fragt danach im Team wieder:
--   drop trigger athlete_documents_person_uid on public.athlete_documents;
--   drop function public.keep_person_uid();
--   drop index public.athlete_documents_person_uid_key;
--   alter table public.athlete_documents drop column person_uid;
