-- Nur Prüfstand, KEINE Migration: Abweisung alter App-Fassungen (siehe tests/real/abweisung.real.ts).
create schema if not exists probe;
grant usage on schema probe to anon, authenticated, service_role;
create or replace function probe.fassung() returns void language plpgsql set search_path = '' as $$
declare
  h jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  p text := coalesce(current_setting('request.path', true), '');
  m text := coalesce(current_setting('request.method', true), '');
  modus text := coalesce(h ->> 'x-probe-modus', 'empfohlen');
  -- Die Kennung, die jede Anfrage der neuen App trägt: «kydon-schema/53». Die alte nennt nur ihre Bibliothek.
  fassung int := substring(h ->> 'x-client-info' from '^kydon-schema/([0-9]{1,4})$')::int;
begin
  -- Was hier ankam, sagt die Antwort (tests/real/kopfzeile.real.ts).
  perform set_config('response.headers', jsonb_build_array(jsonb_build_object('x-probe-ankunft', coalesce(h ->> 'x-client-info', 'nichts')))::text, true);
  -- Ab welcher Fassung: 53, ausser der Prüffall spielt eine spätere Grenze durch.
  if fassung >= coalesce((h ->> 'x-probe-ab')::int, 53) then return; end if;
  -- Vorschlag (docs/sprint/KONZEPT-ALTE-FASSUNGEN.md): Löschen bleibt immer möglich, der Server selbst wird nie gefragt.
  if modus = 'empfohlen' then
    if m <> 'DELETE' and coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '') <> 'service_role'
       and p ~ '^/(athlete_documents|athlete_series|health_entries|rpc/push_series)$'
    then raise sqlstate 'PT426' using message = 'App-Fassung zu alt'; end if;
    return;
  end if;
  if (modus = 'alles')
     or (p ~ '^/(athlete_documents|athlete_series|health_entries)$' and modus = 'schreiben' and m not in ('GET','HEAD'))
  then raise sqlstate 'PT426' using message = 'App-Fassung zu alt'; end if;
end $$;
grant execute on function probe.fassung() to anon, authenticated, service_role;
