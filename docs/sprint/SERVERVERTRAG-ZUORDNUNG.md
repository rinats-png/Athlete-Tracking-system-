# Serverbedarf aus den Betreiberentscheidungen vom 24.12. (Vertrag, nicht gebaut)

Die App-Seite steht auf `cloud/abgleich-abschluss`. Unter `supabase/` ist dafür nichts geändert.

## 1. Zuordnung «wer bin ich im Team» (Entscheidung 2)

**Heute:** Die Antwort steht nur auf dem Gerät. Sie schreibt keine `person_uid`, lässt sich mit «Das stimmt nicht» bestreiten
und hält den Gesundheitsabgleich bis zur neuen Antwort an. **Es fehlt:** Sie gilt nicht für andere Geräte und hinterlässt keine Spur.

- Tabelle `self_links`: `user_id`, `pool`, `person_uid` (leer: niemand davon), `state` (`set` | `open`), `rejected text[]`,
  `version`, `updated_at`; Schlüssel `(user_id, pool)`. RLS: lesen nur `user_id = auth.uid()`, schreiben nur über die Funktion.
- Protokoll `self_link_log`, nur anfügend: wer, wann, Bestand, vorher, nachher. Keine Namen, keine Gesundheitsangaben.
- `self_link(p_pool uuid) → jsonb | null`.
- `set_self_link(p_pool uuid, p_athlete_id text, p_open boolean, p_reject text, p_version int) → jsonb`
  mit `status`: `ok` | `conflict` (andere Fassung) | `forbidden`. Prüft: Aufrufer gehört zum Bestand; der Eintrag lebt dort; `p_version` stimmt.
- `person_uid` wird nie geändert. Fehlt sie am gewählten Eintrag, vergibt die Funktion eine neue, **nie** die des eigenen Kontos.
- `rejected`: Kennungen, die im eigenen Konto und im Team stehen, obwohl es zwei Personen sind (Antworten älterer Fassungen).
- Bei `open` oder Widerspruch ruht der Gesundheitsabgleich auf allen Geräten.

Danach liest `findSelf` zuerst `self_link`; die Antwort auf dem Gerät entfällt. Ohne die Funktion bleibt es beim heutigen Verhalten.

## 2. Löschen im Team (Entscheidung 6)

Die App sendet als Mitglied keine Personenlöschung mehr und bietet sie nicht an. Ältere Apps tun es weiterhin, darum am Server:

- `delete_person`: Ist `p_owner <> auth.uid()`, Antwort `{"status":"conflict","why":"owner"}`, nichts wird geändert.
- `athlete_documents`: `deleted_at` von leer auf gesetzt und jedes `DELETE` nur durch den Inhaber, auch am Weg von `delete_person` vorbei.
- Kontolöschung und Rechte nach Art. 15 bis 21 DSGVO bleiben davon unberührt.

## 3. Löschung und Widerruf nachweisen (Entscheidung 3)

- `my_data_deleted_at()` wird von der App gelesen und muss vor der App eingespielt sein (Lauf ohne sie: PGRST202, dann keine Erkennung).
- Nachweis je Vorgang, nur für die betroffene Person lesbar: Art (`withdrawal` | `erasure`), Bereich, angenommen am, wirksam am, Zahl
  der entfernten Zeilen. Kein Inhalt. `wirksam` setzt der Server erst, wenn keine Zeile des Bereichs mehr Inhalt trägt.
- Ein Widerruf darf nicht davon abhängen, dass das Gerät später noch einmal abgleicht. Heute entfernt erst der nächste Abgleich.

## 4. Aufgehobene Eingaben (Entscheidung 5)

`athlete_series_held`: keine Räumung nach Zeit, solange niemand entschieden hat. Gelöscht wird nur mit der Antwort der App, mit der
Person oder mit dem Konto.

## 5. Vermerke (Entscheidung 4)

Löschvermerke ohne Inhalt; die Frist bleibt unverändert, bis die Rechtsprüfung sie festlegt.
