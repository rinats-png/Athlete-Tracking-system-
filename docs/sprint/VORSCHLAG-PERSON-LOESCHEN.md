# Vorschlag: Bedingung im Löschaufruf für eine Person (Y8)

Reiner Vorschlag vom 23.12.2026, **nicht gebaut**: keine Migration angelegt, keine App-Änderung. Der SQL-Entwurf lief nur lokal in einer zurückgerollten Transaktion.

## Was heute geschieht

B löscht eine Person. Die App setzt am Dokument `deleted_at`, mit der Bedingung «Revision des Dokuments wie gesehen». Ein Training steht aber in einer eigenen Zeile (`athlete_series`) und ändert die Revision des Dokuments nicht. Erfasst A zwischen Bs Lesen und Bs Löschung ein Training, greift die Bedingung nicht, und der Auslöser `athlete_document_tombstone` leert alle Zeilen mit. Belegt in `tests/real/drei-geraete.real.ts` (Y8, «während die Löschung hochgeht»).

## Davon getrennt: ein Fehler nur in der App

Auch nacheinander geht das Training verloren: Der erste Abgleich fragt richtig, der **nächste löscht ohne Antwort**. Der Lesestand ist dann schon weiter, die neue Zeile kommt nicht noch einmal, und «keine unbekannte Zeile» gilt als «alles gesehen» (`sync.ts`, `rowsSeen`). Das lässt sich ohne Server beheben: Eine offene Frage zur Person muss die Löschung aufhalten, bis jemand antwortet. Die Serverbedingung ersetzt das nicht, siehe `p_seen` unten.

## Entwurf

Eine Funktion statt der direkten Änderung am Dokument. Sie sperrt zuerst das Dokument, dann denselben Zähler wie `push_series`. Dadurch kommt As Zeile entweder vorher an und wird bemerkt, oder nachher, und `push_series` antwortet `gone`.

```sql
create or replace function public.delete_person(
  p_owner uuid, p_athlete_id text, p_expected bigint, p_seen bigint, p_device text, p_at timestamptz
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_doc public.athlete_documents%rowtype;
  v_revision bigint;
  v_found boolean;
begin
  select * into v_doc from public.athlete_documents d
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id for update;
  v_found := found;
  perform public.lock_sync_revision(p_owner);  -- prüft can_use_pool, sperrt den Zähler
  if not v_found then return jsonb_build_object('status', 'gone', 'revision', null); end if;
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

- **Reihenfolge der Sperren:** erst Dokument, dann Zähler, wie beim gewöhnlichen Schreiben. Der erste Entwurf machte es umgekehrt und verklemmte sich unter Last, siehe unten.

## Geprüft mit zwei gleichzeitigen Verbindungen

Echte lokale Datenbank, 23.12.2026. Die erste Verbindung blieb jeweils zwei Sekunden offen, die zweite wartete rund 1,4 s.

| Zuerst | Danach | Ergebnis |
|---|---|---|
| Training schreiben | Löschen | Löschen antwortet `conflict`, Training bleibt |
| Löschen | Training schreiben | Schreiben antwortet `gone`, die Person bleibt gelöscht |
| Dokument ändern | Löschen | Löschen antwortet `conflict`, die Änderung bleibt |
| Löschen | Dokument ändern | die Änderung trifft keine Zeile (Revision passt nicht mehr) |

- Beide zugleich gestartet, 40 Runden: 22-mal «Training bleibt, Löschen abgelehnt», 18-mal «gelöscht, Schreiben abgelehnt». Nie beides angenommen.
- Dauerlauf, sechs Verbindungen, 15 s: erster Entwurf (Zähler zuerst) **29 Verklemmungen**; dieser Entwurf 0 bei 9765 Vorgängen.

## Migration und RLS

- Nur eine neue Funktion: keine Tabelle, keine Spalte, keine geänderten Daten. Mehrfach ausführbar.
- `security invoker`: Es gelten die bestehenden RLS-Regeln an `athlete_documents` und `athlete_series`. Es kommen keine neuen Rechte dazu, `anon` bekommt keinen Zugriff.
- Reihenfolge: Migration vor der App-Auslieferung.

## Rückweg

Zuerst eine App ausliefern, die die Funktion nicht mehr ruft, dann `drop function public.delete_person(uuid, text, bigint, bigint, text, timestamptz)`. Daten sind nicht betroffen. Fehlt die Funktion, soll die App die Löschung vorgemerkt lassen und nicht auf den alten Weg ausweichen.

## Was der Vorschlag nicht löst

- Ältere App-Fassungen ändern das Dokument weiter direkt und behalten die Lücke. Schliessen liesse sie sich nur mit der Abweisung alter Fassungen ([KONZEPT-ALTE-FASSUNGEN.md](KONZEPT-ALTE-FASSUNGEN.md)).
- Gesundheitseinträge: siehe nächster Abschnitt.

## Dasselbe Fenster bei Gesundheitseinträgen: gemessen, offen

Fall P10 in `tests/real/gesundheit-person.real.ts`, 505c37fa, je zwei Läufe, alle rot: Gerät 2 erfasst für Bea einen Laborbefund und gleicht ihn ab, Gerät 1 kennt ihn nicht und löscht Bea. Der Befund ist danach auf dem Server und beiden Geräten weg, ohne Frage und ohne Kopie.

- Das geschieht nicht nur im engen Fenster, sondern **auch wenn der Befund lange vorher auf dem Server stand**. Der Abgleich der Dokumente sieht vor der Löschung nicht nach, ob es ungesehene Gesundheitszeilen gibt.
- War der Befund noch nicht gesendet (P1b), liegt er auf Gerät 2 noch in einer Kopie; gefragt wird auch dort nicht.

Zwei Stufen, beide nicht gebaut und nicht geprüft:

1. **In der App:** vor der Löschung die Zeilen der Person (`entry_id`, `updated_at`) mit dem gemerkten Stand vergleichen. Kennt das Gerät eine nicht, die Frage zur Person stellen. Das geht ohne Phrase, denn verglichen werden nur Kennungen und Zeitpunkte. Ein Gerät, das die Gesundheitsdaten nie abgeglichen hat, kennt keine Zeile und müsste immer fragen. Es bleibt das enge Fenster.
2. **Am Server:** `delete_person` bekommt die bekannten Zeilen mit und lehnt ab, wenn eine lebende fehlt oder neuer ist. Zusätzlich muss das Schreiben von Gesundheitszeilen dieselbe Dokumentzeile sperren und nach einer Löschung abgelehnt werden, sonst schützt die Prüfung nicht. Zu klären: die Reihenfolge der Sperren und Teams, in denen Dokument und Gesundheitszeilen verschiedenen Konten gehören.

Die Verschärfung darf Widerrufenes nicht zurückbringen: Der Abgleich nach einem Widerruf muss weiter räumen können.

## Zu entscheiden

Der Vorschlag geht zuerst in die Architekturprüfung. Ob die Funktion danach gebaut und eingespielt wird, entscheidet der Betreiber. Der App-Fehler oben braucht das nicht und kommt zuerst.
