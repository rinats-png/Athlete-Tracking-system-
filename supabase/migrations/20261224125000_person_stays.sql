-- =============================================================================
-- Eine Person bleibt, wo sie ist: Kein Schreiben hängt sie oder ihre Zeilen um, und nur der Inhaber leert sie
-- (Betreiberentscheidungen 2 und 6 vom 24.12.2026, 13:00)
--
-- NICHT EINGESPIELT. EIGENSTÄNDIG: läuft auf dem Datenstand der ausgelieferten App (bis 20261005110000) und auf jedem späteren.
-- Zweimal ausführbar. Keine neue Tabelle, keine Zeilenregel geändert.
--
-- WARUM: Die Zeilenregeln seit 20260925110000 prüfen nur, ob jemand im alten UND im neuen Bestand arbeiten darf. Ein Trainer im Team
-- darf beides: Mit einem Aufruf zog er Person und Trainingszeilen in sein eigenes Konto, benannte die Kennung um oder leerte das Dokument.
--
--   1  `owner_id` und die Kennungen (`athlete_id`, bei Reihen auch `kind` und `entry_id`) ändert kein angemeldeter Nutzer, auch nicht der
--      Inhaber. Die Apps tun es nie; ihr Einfügen mit Ersetzen setzt dieselben Werte. Umziehen geht nur über `accept_person`.
--   2  Wer nicht Inhaber ist, darf ein Dokument ändern, aber nicht ausleeren: Der Name bleibt gefüllt, und es bleibt mehr als Kennung,
--      Name und Anlagedatum übrig, wenn mehr da war.
--
-- GRENZE: Ein Trainer, der schreiben darf, kann weiterhin einzelne Inhalte und Trainingszeilen entfernen oder verfälschen.
-- =============================================================================

create or replace function public.person_stays()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;  -- Wartung und die geprüften Funktionen
  if new.owner_id is distinct from old.owner_id or new.athlete_id is distinct from old.athlete_id then
    raise sqlstate 'PT403' using message = 'Eine Person lässt sich so nicht umhängen', hint = 'person_stays';
  end if;
  if tg_table_name = 'athlete_series' then
    if new.kind is distinct from old.kind or new.entry_id is distinct from old.entry_id then
      raise sqlstate 'PT403' using message = 'Ein Eintrag lässt sich so nicht umhängen', hint = 'person_stays';
    end if;
  elsif auth.uid() <> old.owner_id and new.document is distinct from old.document
     and (  (btrim(coalesce(old.document ->> 'name', '')) <> '' and btrim(coalesce(new.document ->> 'name', '')) = '')
         or (old.document - '{id,name,createdAt}'::text[] <> '{}'::jsonb and new.document - '{id,name,createdAt}'::text[] = '{}'::jsonb)
         or (old.document <> '{}'::jsonb and new.document = '{}'::jsonb)) then
    raise sqlstate 'PT403' using message = 'Endgültig löschen kann nur der Inhaber des Teams', hint = 'owner_only';
  end if;
  return new;
end;
$$;
revoke execute on function public.person_stays() from public, anon, authenticated;

-- «a_»: vor dem Zähler und vor allem, was ein Schreiben still überspringt.
drop trigger if exists a_person_stays on public.athlete_documents;
create trigger a_person_stays before update on public.athlete_documents for each row execute function public.person_stays();
drop trigger if exists a_person_stays on public.athlete_series;
create trigger a_person_stays before update on public.athlete_series for each row execute function public.person_stays();

-- RÜCKBAU
--   drop trigger a_person_stays on public.athlete_documents;  drop trigger a_person_stays on public.athlete_series;
--   drop function public.person_stays();
