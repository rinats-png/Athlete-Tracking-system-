# Aufbewahrungskonzept für Löschvermerke

**Zur gesonderten Freigabe durch den Betreiber. Keine Rechtsberatung**, eine Rechtsprüfung ist nötig (Fragen unten). Stand 23.12.2026.
Nichts davon ist gebaut oder eingespielt. Heute gilt für alle Vermerke: 90 Tage.

## Was freizugeben ist

| | Regel | Voraussetzung |
|---|---|---|
| **Stufe 1** | Verschlüsselte Gesundheitszeilen einer gelöschten Person, deren Inhalt noch da ist, gehen nach **30** statt 90 Tagen | kleine Migration, Entwurf unten |
| **Stufe 2** | Alle Löschvermerke 30 statt 90 Tage | neue App ausgeliefert (sie fragt nach fehlenden Zeilen), alte Fassungen abgewiesen, Antwort der Rechtsprüfung |
| **Text** | Ein Satz zu den Vermerken in der Datenschutzerklärung | Rechtsprüfung |

**Empfehlung:** Stufe 1 freigeben, Stufe 2 erst mit ihren Voraussetzungen.

## Was es heute gibt

| Vermerk | Lesbar für den Betreiber | Für jemanden mit der Phrase | Heute | Stufe 1 | Stufe 2 |
|---|---|---|---|---|---|
| Gelöschte Person (Dokument) | Kennungen, Zeitpunkte; Inhalt geleert | dasselbe | 90 | 90 | 30 |
| Gelöschter Tagebuchtag, Einheit, Entscheidung, Mahlzeit | **Art und Kalendertag**, Kennung, Zeitpunkte; Inhalt geleert | dasselbe | 90 | 90 | 30 |
| Gelöschter oder widerrufener Gesundheitseintrag | Zeile, Zeitpunkte, stumme Kennung | die Kennung, kein Wert | 90 | 90 | 30 |
| Person gelöscht, schon geräumt | höchstens eine Zeile | welche Einwilligungen widerrufen waren, ohne Angaben | 90 | 90 | 30 |
| **Person gelöscht, noch nicht geräumt** (Gerät ohne Phrase, oder nur vom Server vermerkt) | Anzahl der Zeilen, Zeitpunkte | **alles**, bis ein Gerät mit Phrase sich meldet | 90 | **30** | 30 |
| Einzellöschung durch die alte App (Schema 42) | wie oben | der Inhalt bleibt im Vermerk (aus dem Code gelesen) | 90 | 90 | 30 |

- Verschlüsselt heisst nicht anonym: die Zeilen hängen am Konto und bleiben personenbezogen.
- Beim Löschen des **Kontos** gibt es keine Frist, die Zeilen gehen sofort.
- Sicherungen des Hosters kommen dazu; ihre Dauer ist hier nicht bekannt und muss vor dem Text geklärt sein.

## Wozu der Vermerk nötig ist

Er sagt anderen Geräten, dass etwas gelöscht ist. Kommt ein Gerät erst nach dem Räumen wieder (gemessen am echten Stapel):

| Gelöscht wurde | Neue App | Alte App |
|---|---|---|
| Messung, Tagebuchtag | bleibt gelöscht; der Server führt einen Zähler, bis wohin geräumt ist (R1) | kennt den Zähler nicht; nur der Vermerk schützt |
| Laborbefund | **seit dem 23.12. wird gefragt:** «Behalten» oder «Endgültig löschen» (E3, 4 von 4 auf d624be7e). Vorher kam er still zurück | kommt still zurück |
| Widerrufene Angaben, auch einer gelöschten Person | bleiben weg (P6, P9, K4) | nicht gemessen |

Eine kürzere Frist führt mit der neuen App also zu mehr Rückfragen, nicht mehr zu still Zurückgekehrtem. Mit der alten App gälte das
nicht, deshalb die Voraussetzung in Stufe 2. Wie lange Geräte tatsächlich fehlen, wissen wir nicht; die 90 Tage sind nicht mit Daten begründet.

## Stufe 1 im Einzelnen

Zusatz in `purge_expired()`, die ohnehin täglich läuft:

```sql
with reste as (
  select h.owner_id, h.athlete_id from public.health_entries h
   where h.deleted_at is not null group by h.owner_id, h.athlete_id
  having count(*) > 1 and max(h.deleted_at) < now() - interval '30 days'
)
delete from public.health_entries h using reste r, public.athlete_documents d
 where h.owner_id = r.owner_id and h.athlete_id = r.athlete_id and h.deleted_at is not null
   and d.owner_id = h.owner_id and d.athlete_id = h.athlete_id and d.deleted_at < now() - interval '30 days';
```

- **`count(*) > 1`:** Hat ein Gerät mit Phrase schon geräumt, bleibt genau eine Zeile, die den Widerruf festhält. Sie behält ihre 90 Tage.
  Mehrere Zeilen heissen: noch nicht geräumt, der Inhalt ist noch da.
- **Lokal geprüft** in einer zurückgerollten Transaktion: Nicht geräumte Person nach 40 Tagen geht, nach 20 bleibt sie; die einzelne
  Zeile einer geräumten Person bleibt; einzelne Vermerke einer lebenden Person bleiben.
- **Preis:** Bei einer nicht geräumten Person geht mit dem Inhalt auch die Zeile, welche Einwilligungen widerrufen waren; heute geschieht
  das nach 90 Tagen. Der Vermerk am Dokument bleibt 90 Tage und hält die Person gelöscht.
- **Tag 30 bis 90 gemessen** (P11, 23.12.2026, echter Stapel, Stand 1295f6b8): Einwilligung auf Gerät 1 widerrufen, Person auf einem Gerät ohne
  Phrase gelöscht, nach 40 Tagen aus einer Sicherung von vor dem Widerruf zurückgeholt, einmal auf dem löschenden, einmal auf einem neuen Gerät.
  **Widerrufenes kam in keinem der vier Fälle zurück**, weder in der Anzeige noch auf dem Server noch auf einem dritten Gerät. Der Unterschied: Mit der heutigen Regel
  kennt die App den Widerruf noch und fragt nicht. Mit Stufe 1 hält sie die Einträge zurück und fragt einmal, ob die Einwilligung gilt; wer dort «Ja» antwortet,
  willigt neu ein. Meldet sich das widerrufende Gerät, verschwindet auch die Frage. Je Fall einmal gelaufen.
- **Rückweg:** `purge_expired()` ohne den Zusatz. Bereits Entferntes kommt nicht zurück.
- **RLS:** unverändert; die Funktion darf nur der Server ausführen.

Verworfen: *so lassen* (Inhalt ohne Grund bis 90 Tage); *sofort leeren* (der Server erkennt nicht, welche Zeile den Widerruf trägt); *alles
sofort auf 30* (die alte App brächte mehr Gelöschtes zurück).

## Vorschlag für die Datenschutzerklärung

Unter «Aufbewahrung» steht zu den Vermerken bisher nichts. Entwurf für die Rechtsprüfung, nach Stufe 1:

> Löschst du einen Eintrag oder eine Person, entfernen wir den Inhalt aus deinem Konto. Ein Löschvermerk (bei Tagebuch und Einheiten Art und
> Kalendertag, sonst Kennung und Zeitpunkt) bleibt 90 Tage, damit auch deine anderen Geräte davon erfahren. Verschlüsselte Gesundheitsangaben
> einer gelöschten Person können bis zu 30 Tage bestehen bleiben, bis eines deiner Geräte sie entfernt.

Der Satz stimmt für Löschungen aus der neuen App. Solange die alte App läuft, bleibt bei Einzellöschungen von Gesundheitsangaben der
verschlüsselte Inhalt bis zu 90 Tage; das müsste der Text sonst nennen. Danach in allen acht Sprachen.

## Fragen an die Rechtsprüfung

Zu prüfen sind vor allem Art. 5 Abs. 1 Bst. c und e, Art. 9, Art. 17 und Art. 25 DSGVO.

1. Genügt der Zweck «Löschung auf allen Geräten durchsetzen» für 90 (Stufe 1) oder 30 Tage (Stufe 2), wenn der Inhalt geleert ist?
2. Sind 30 Tage für das verschlüsselte Vollbild einer gelöschten Person vertretbar, oder muss es unverzüglich weg?
3. Darf der Vermerk eines Widerrufs länger bleiben als der übrige, weil er den Widerruf erst durchsetzt?
4. Muss der Kalendertag im Vermerk geleert werden?
5. Genügt der Satz oben, und was ist zu den Sicherungen des Hosters zu sagen?
