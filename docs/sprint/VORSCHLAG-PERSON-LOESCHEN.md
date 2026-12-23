# Vorschlag: Bedingung im Löschaufruf für eine Person (Y8)

Reiner Vorschlag vom 23.12.2026, **nicht gebaut**: keine Migration angelegt, keine App-Änderung. Der SQL-Entwurf lief nur lokal in einer zurückgerollten Transaktion.

## Was heute geschieht

B löscht eine Person. Die App setzt am Dokument `deleted_at`, mit der Bedingung «Revision des Dokuments wie gesehen». Ein Training steht aber in einer eigenen Zeile (`athlete_series`) und ändert die Revision des Dokuments nicht. Erfasst A zwischen Bs Lesen und Bs Löschung ein Training, greift die Bedingung nicht, und der Auslöser `athlete_document_tombstone` leert alle Zeilen mit. Belegt in `tests/real/drei-geraete.real.ts` (Y8, «während die Löschung hochgeht»).

## Davon getrennt: ein Fehler nur in der App

Auch nacheinander geht das Training verloren: Der erste Abgleich fragt richtig, der **nächste löscht ohne Antwort**. Der Lesestand ist dann schon weiter, die neue Zeile kommt nicht noch einmal, und «keine unbekannte Zeile» gilt als «alles gesehen» (`sync.ts`, `rowsSeen`). Das lässt sich ohne Server beheben: Eine offene Frage zur Person muss die Löschung aufhalten, bis jemand antwortet. Die Serverbedingung ersetzt das nicht, siehe `p_seen` unten.

## Entwurf

Eine Funktion statt der direkten Änderung am Dokument. Sie sperrt denselben Zähler wie `push_series`. Dadurch kommt As Zeile entweder vorher an und wird bemerkt, oder nachher, und `push_series` antwortet `gone`.

```sql
create or replace function public.delete_person(
  p_owner uuid, p_athlete_id text, p_expected bigint, p_seen bigint, p_device text, p_at timestamptz
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_doc public.athlete_documents%rowtype;
  v_revision bigint;
begin
  perform public.lock_sync_revision(p_owner);  -- prüft can_use_pool, sperrt den Zähler
  select * into v_doc from public.athlete_documents d
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id for update;
  if not found then return jsonb_build_object('status', 'gone', 'revision', null); end if;
  if v_doc.deleted_at is not null then return jsonb_build_object('status', 'same', 'revision', v_doc.revision); end if;
  if v_doc.revision is distinct from p_expected or exists (
    select 1 from public.athlete_series s
     where s.owner_id = p_owner and s.athlete_id = p_athlete_id
       and s.deleted_at is null and s.revision > p_seen and s.device_id is distinct from p_device
  ) then
    return jsonb_build_object('status', 'conflict', 'revision', v_doc.revision);
  end if;
  update public.athlete_documents d set deleted_at = p_at, device_id = p_device
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id
  returning d.revision into v_revision;
  return jsonb_build_object('status', 'ok', 'revision', v_revision);
end;
$$;
revoke execute on function public.delete_person(uuid, text, bigint, bigint, text, timestamptz) from public, anon;
grant execute on function public.delete_person(uuid, text, bigint, bigint, text, timestamptz) to authenticated;
```

- **`p_seen`** ist der Lesestand, auf dem die Löschung beruht, nicht der neueste Lesestand des Geräts. Schickte die App immer den neuesten, bliebe der App-Fehler von oben bestehen.
- **Antwort `conflict`:** Die App behält die Löschung vorgemerkt und zeigt die vorhandene Frage zur Person.
- **Eigene Zeilen** desselben Geräts zählen nicht als fremd, wie heute in der App.

## Migration und RLS

- Nur eine neue Funktion: keine Tabelle, keine Spalte, keine geänderten Daten. Mehrfach ausführbar.
- `security invoker`: Es gelten die bestehenden RLS-Regeln an `athlete_documents` und `athlete_series`. Es kommen keine neuen Rechte dazu, `anon` bekommt keinen Zugriff.
- Reihenfolge: Migration vor der App-Auslieferung.

## Rückweg

Zuerst eine App ausliefern, die die Funktion nicht mehr ruft, dann `drop function public.delete_person(uuid, text, bigint, bigint, text, timestamptz)`. Daten sind nicht betroffen. Fehlt die Funktion, soll die App die Löschung vorgemerkt lassen und nicht auf den alten Weg ausweichen.

## Was der Vorschlag nicht löst

- Ältere App-Fassungen ändern das Dokument weiter direkt und behalten die Lücke. Schliessen liesse sie sich nur mit der Abweisung alter Fassungen ([KONZEPT-ALTE-FASSUNGEN.md](KONZEPT-ALTE-FASSUNGEN.md)).
- Gesundheitseinträge (`health_entries`) haben keine Revision und sind hier nicht erfasst. Ob dort dasselbe Fenster besteht, ist nicht geprüft.

## Zu entscheiden

Ob die Funktion gebaut wird, entscheidet der Betreiber, weil sie eine Migration an der Produktion verlangt. Der App-Fehler oben braucht das nicht und kommt zuerst.
