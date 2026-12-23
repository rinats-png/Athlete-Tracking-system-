# SRV-1: Einwilligung am Server und Fassungsgrenze

Stand 23.12.2026. **Nichts eingespielt, nichts ausgeliefert, nicht abgenommen.** Gemessen nur an einem lokalen Stapel ohne Netzausgang
(Datenbank, Anmeldedienst, PostgREST). Fremdprüfung offen.

| Datei | Inhalt | Wirkung beim Einspielen |
|---|---|---|
| `supabase/migrations/20261224100000_app_gate.sql` | alte Fassungen zählen und abweisen | keine, Grenze 0 |
| `supabase/migrations/20261224110000_health_consent.sql` | Gesundheitsdaten nur mit gültiger Einwilligung | keine, beide Regeln aus |
| `supabase/migrations/20261224120000_consent_keep_withdrawal.sql` | ein Widerruf wird nur durch eine bewusste neue Zusage abgelöst | **sofort**; die ausgelieferte App kennt die Tabellen nicht |
| [`entwuerfe/loeschsperre-ergaenzung.sql`](entwuerfe/loeschsperre-ergaenzung.sql) | Lücke der Löschsperre, einmal nach Migration B | sofort |

## 1. Einwilligung: was der Server prüfen kann

**Zwei Einwilligungen, die nicht füreinander gelten.** Der Vorschlag der Übergabe, für `health_entries` irgendeine Zusage in
`sensitive_consents` zu verlangen, ist **verworfen**: Deren Text nimmt Labor, Symptome, Zyklus und Medikation ausdrücklich aus.

| | Kann der Server prüfen | Kann er nicht prüfen |
|---|---|---|
| Schlaf, Stress, Puls, Körperfett, Beschwerden (Dokument, Tagebuch, lesbar) | jedes Feld der Liste aus `sensitiveData.ts`; ob der Schreibende eine gültige Zusage hat; Unverändertes darf mit zurück | Freitexte; ob ein Trainer die Zusage seiner Athleten wirklich hat |
| Gesundheitsschicht (verschlüsselt) | ob für **diese Person** eine Zusage zur Zweitschrift gilt, Textfassung, Alter bestätigt, Widerruf | **welche Kategorie** ein Eintrag hat, also auch nicht, ob er zu einer widerrufenen gehört, solange für eine andere eine Zusage gilt; ob im Chiffrat überhaupt Gesundheitsdaten stehen |
| Abschrift für den Trainer (`health_shares`) | dasselbe; die Kategorie steht dort lesbar, eine Zusage je Kategorie gibt es am Server aber nicht | ob die Kategorie zugesagt ist |

**Neu:** `health_layer_consents`, ein Nachweis je Person **ohne Kategorie**. Die Kategorie an den Server zu melden, würde verraten, dass jemand etwa
Zyklusdaten führt. Zeiten setzt der Server, der Verlauf bleibt stehen. Schreiben nur über `grant_health_consent` und `withdraw_health_consent`.

- **Widerruf** gilt sofort, wartet laufende Schreiber ab und entfernt Zweitschrift und Freigaben dieser Person. Er geht immer, auch während einer Kontolöschung.
- **Offline:** Eine Zusage muss den letzten bekannten Widerruf nennen, sonst antwortet der Server `withdrawn`. Eine alte Zusage hebt so keinen Widerruf auf.
  Verglichen wird auf Millisekunden, genauer hält JavaScript keine Zeit (Fremdprüfung, G11).
- **Immer frei:** Lesen, Löschen, als gelöscht vermerken. In der verschlüsselten Schicht darf der Vermerk höchstens 4 KB tragen, die App hält darin Widerrufe fest.
  In Dokument und Tagebuch darf er nichts Gesundheitsnahes **neu** mitbringen, und Wiederbeleben braucht die Zusage für alles darin (Gegenprüfung Nr. 2).
- **Jeder Widerruf** wird vermerkt, auch ein zweiter ohne offene Zusage. Sonst hebt eine Zusage ohne Netz, die nur den ersten kennt, den zweiten auf (Gegenprüfung Nr. 3).
- **Person gelöscht:** Ihre Zusage endet mit (`ended_by = person_deleted`), auf jedem Weg und auch, wenn jemand anders im Team löscht. Solange der Löschvermerk
  steht (90 Tage), antwortet eine Zusage `deleted`. Kommt die Person zurück, wird neu gefragt: Das Gerät muss das Ende nennen, wie bei einem Widerruf.
  Beim Löschen der Kontodaten verschwinden diese Zeilen, Widerrufe bleiben (Fremdprüfung, G3).
  Grenze: Gab es beim Löschen keine offene Zusage, steht auch kein Ende da. Nach den 90 Tagen nähme der Server eine uralte Zusage ohne Netz an.
- **Sperrreihenfolge** überall gleich: Dokument, Zusage, Einträge. Vorher konnte ein Widerruf mit 500 scheitern, wenn gleichzeitig ein vermerkter Eintrag
  wiederbelebt wurde (Verklemmung). Wird eine Person gerade geändert, bekommt ein Wiederbeleben 409 mit `hint: retry`.
- **Abweisung statt Weglassen:** 403, `hint: consent_required`, `details: health` oder `sensitive`.

## 2. Fassungsgrenze

- Erkannt am Kopf `X-Client-Info: kydon-schema/<n>`, gezählt je Sitzung. Im Zweifel zählt ein Gerät als alt.
- `set_app_gate` hebt nur nach **14 Tagen** und **unter 2 %**. Früher nur mit schriftlichem Beleg für die Gefahr; er wird protokolliert.
- **Der Widerspruch zu V3 ist so gelöst:** Auch die frühere Sperre trifft Lesen **und** Schreiben, dafür nur den betroffenen Bereich
  (`health` oder `documents`). Nur Schreiben zu sperren ist nicht vorgesehen.
- Die Einwilligungsregeln greifen nur, solange die Grenze Geräte fernhält, die sie nicht kennen. Sinkt die Grenze, ruhen sie von selbst.
- **Abschriften für Trainer (`health_shares`)** gehören zum Bereich `health`: Schreiben 426, Lesen und Beenden bleiben frei. Ohne die Liste fände die alte App
  nicht, was sie beenden soll (Gegenprüfung Nr. 4).
- **Löschen bleibt frei (A.4):** DELETE, `delete_person` und der Löschvermerk per PATCH. Ob ein PATCH nur löscht, prüft der Auslöser `a0_delete_only` je Zeile:
  Inhalt unverändert oder leer, sonst 426. **Nicht frei** ist `push_series`, auch nicht für Löschvermerke: Bei einem Konflikt käme Inhalt zurück. Einzelne
  Tage löscht eine abgewiesene App per PATCH oder nach dem Aktualisieren (Fremdprüfung, G7).
- Frei bleiben Anmeldung, `my_pool_owner`, Löschen, Freigabe beenden, Zusagen und Widerrufe, Kontolöschung.
- Ein Fehler in der Prüfung lässt die Anfrage durch.

## 3. Löschsperre

Während der Sperre nahm der Server noch sieben Dinge an (201): KI-Zusage, Zusage gesundheitsnah, drei Arten Erinnerungstermine und, **neu gefunden**,
Freigaben an Trainer (`health_shares`) und verbundene Quellen (`health_connections`). Mit der Ergänzung 403; Widerruf und Löschen gehen weiter.

**Trainerfreigabe (TRF-1):** Die Fassung `59860090` von B wies den Widerruf der Planfreigabe ab (403), solange das Konto des **Trainers** gesperrt war (P1 rot).
Behoben in B selbst seit `990d8d98`; mit dieser Fassung ist P1 grün, auch bei gesperrtem Konto des Athleten. **B darf nur ab `990d8d98` eingespielt werden.**

## 3a. Ein Widerruf bleibt stehen

`sensitive_consents` und `ai_consents` haben je Konto eine Zeile. Ein blindes Überschreiben (Upsert) einer Zusage ohne Netz löschte den Widerruf eines anderen Geräts.
Steht ein Widerruf, weist der Server jetzt ab (403, `consent_withdrawn`): **jeden Upsert** einer Zusage, gleich welche Uhrzeit sie trägt, und das
Leeren des Widerrufs ohne neue Zusage. Frei bleibt die neue Zusage gegen den gelesenen Stand, wie sie `consentGrant.ts` (auf `cloud/b-laufmarke-p0`) schreibt.
- **Nachgehende Uhr:** Trägt die neue Zusage eine Zeit vor dem Widerruf, gilt sie, mit der Zeit des Servers. Die erste Fassung wies sie ab; die App schickte
  dann immer dieselbe Zeit, zeigte «eingewilligt» und kam nie durch (Gegenprüfung Nr. 1).
- **Bekannte Grenze, bewusst offen gelassen (Koordination, 23.12.2026):** Ob eine Änderung gegen den gelesenen Stand ging, sieht der Server nicht. Ein
  bedingungsloses PATCH mit neuer Zeit hebt einen Widerruf auf. Keine App-Fassung schreibt so, und **keine künftige darf es**: Zusagen nur über `writeGrant`.
  Ganz schliessen würde es eine Funktion, der die App den gesehenen Widerruf nennt (wie `grant_health_consent`). Sie wird vorerst nicht gebaut.
- **Die App braucht die Korrektur trotzdem:** Ohne sie bleibt der Widerruf zwar stehen und nichts geht hoch, das Gerät zeigt aber weiter «eingewilligt», und eine
  bewusste neue Zusage nach einem Widerruf käme nicht durch.
- Der ältere Vorschlag `entwuerfe/einwilligung-schutz.sql` ist damit ersetzt.

## 4. Messung

Lokaler Stapel, 23.12.2026, frisch gebaut. App-Bauten: alte App (Schema 42, `origin/main`), neue App (Schema 53, `cloud/umbau-fassungswechsel`).

| Prüfung | Ergebnis |
|---|---|
| Beide Migrationen je zweimal, mit und ohne B | ohne Fehler |
| Rückbau wörtlich aus den Dateien | ohne Fehler; danach bleibt nur `health_layer_consents` stehen (Absicht: Nachweis) |
| `tests/real/srv1/srv1.test.mjs` mit B `990d8d98` | **44 von 44**, zweimal auf frischem Stapel, keine Verklemmung im Protokoll. Vor der Behebung rot: H7 (Millisekunden), G8 (Löschen über der Grenze) |
| Gegenfälle der Fremdprüfung (`srv1-gegen.real.ts`) auf diesem Stand | 12 von 15. G11 erwartet noch das alte Verhalten (die zweite Zusage ist jetzt `same`); G6 und G9 siehe Abschnitt 5, Nr. 8 und 9 |
| Person löschen (H5, N4) und Wiederbeleben gegen Widerruf (N5) vor der Behebung | je rot: Zusage gilt nach allen drei Löschwegen weiter; Widerruf scheitert an `40P01` |
| Korrigierte App nach der Behebung, `abgleich` nur die Löschfälle | 6 von 7; rot 20b, wie unten auch ohne SRV-1 |
| Dasselbe vorab ohne `20261224120000` und mit B `59860090` | 24 grün, **9 rot** wie erwartet: Z1, Z2, Z4 je Tabelle und P1 |
| Die vier Punkte der Gegenprüfung vor der Behebung | je rot: Z5 (zwei Tabellen), C2, C3, C4; dazu W3 mit zwei Stunden **nachgehender** Uhr an der echten App |
| Schutz des Widerrufs zusammen mit dem Entwurf «Eingangszeit» (Nr. 6); Rückbau | Z-Fälle 10 von 10; Rückbau ohne Rest |
| **Korrigierte App** (`cloud/b-laufmarke-p0` `a1a482ff`), alle Regeln wie oben (`einwilligung`, `zusage`, W3 auch mit nachgehender Uhr) | 15 von 15, 1 übersprungen (W5); nach der Fremdprüfung wiederholt |
| Korrigierte App, `abgleich` vollständig | 37 von 39. Rot: 20b und 21 «inzwischen aus dem Team entfernt»: Der Prüffall findet einen Knopf im Profil nicht («Athlet löschen», «Jetzt abgleichen»). **Mit ausgeschalteter Regel und Grenze ebenso rot**, also nicht durch SRV-1; Ursache (App oder älterer Prüffall) nicht untersucht |
| **Unkorrigierte App** (Schema 53, `cloud/umbau-fassungswechsel`), W1 und W2 | Widerruf bleibt, nichts geht hoch; rot nur noch die Anzeige auf dem Gerät |
| Gegenprobe ohne `b_consent_lock` | N2 rot, Verklemmung `40P01`: die Sperre ist nötig |
| Alte App gegen die echte Prüfung (`abweisung`: V1, V3 Lesen und Schreiben, V5, V6), beide Bereiche und nur `health` gesperrt | je 4 von 4; mit beiden Bereichen nach der Gegenprüfung wiederholt |
| Unkorrigierte App, Regel `sensitive` an, Grenze 53, Prüfung vor jeder Anfrage an (`einwilligung`, `abgleich`, `zusage`), gemessen vor `20261224120000` | 45 grün, 8 rot, 1 übersprungen (W5, braucht beide Fassungen) |
| `npm run lint`, RLS-Prüfung, Geheimnissuche | grün; 5 Hinweise «RLS ohne Policy», beabsichtigt |

**Die 8 roten, einzeln geklärt:**
- **20b, 20c, 20d:** Der Prüffall legt Daten ohne App-Kopf an und bekommt 426. Ohne Prüfung vor der Anfrage, Regel weiter an: 20b und 20c grün. 20d legt zudem
  Pulswerte **vor** der Zusage an, die Regel weist das richtig mit 403 ab; mit vertauschter Reihenfolge (nur für diesen Lauf) grün.
- **W1 (2), W2 (2), W4:** **auch mit ausgeschalteter Regel rot**, also nicht durch SRV-1. Dieser App-Stand kennt die Behandlung der überstimmten Zusage nicht. Seither
  auch am Server geschlossen, siehe 3a.

Für diesen Lauf in der Arbeitskopie geändert: Säanfragen mit Fassungskopf, bei 20d die Zusage vor den Werten.

**Kosten:** `check_app_version` rund 0,4 ms je Aufruf. Ein Dokument von 2,5 MB mit 9501 Werten kostet beim Schreiben grob 0,1 bis 0,3 s zusätzlich (Auszug je rund 95 ms, neu und alt).

**Nicht gemessen:** gehosteter Dienst; V4 (Teamtrainer) gegen die echte Prüfung; wie sich die App bei 403 `health` verhält (keine App schreibt den Nachweis);
die Regel `health` mit einer echten App; eine App, die über der Grenze wirklich löscht (siehe 5, Nr. 10); Last mit vielen Geräten zugleich.

## 5. Was die App braucht (nur beschrieben, `sync.ts` und `client.ts` nicht angefasst)

1. **Vor der ersten Auslieferung:** Kopf `kydon-schema/<n>` und Hinweis zum Aktualisieren (liegt auf `cloud/umbau-fassungswechsel`). Ohne ihn zählt jedes Gerät als alt.
2. Einmal am Tag `rpc/note_app_version`, sonst zählt ein Gerät, das nur liest, als alt.
3. `403` mit `consent_required`: nichts verwerfen, nicht wiederholen, Einwilligung neu erfragen. Heute erschiene nur «Das hat nicht geklappt».
4. **Nachweis:** vor dem ersten Schreiben je Person `grant_health_consent`, nur nach ausdrücklicher Handlung. Antwort `withdrawn`: Widerruf übernehmen und neu fragen; `deleted`: die Person ist gelöscht, nichts schreiben.
5. **Widerruf der letzten Kategorie:** zuerst wie heute lokal löschen, dann `withdraw_health_consent`. Einzelne Kategorien wie bisher im Chiffrat.
6. **Andere Geräte:** `health_layer_consents` vor dem Schreiben lesen. Was vor dem letzten Widerruf (`ended_at`) zugesagt war, gilt als widerrufen. Sonst
   schriebe ein zweites Gerät nach einer neuen Zusage Widerrufenes wieder hin; der Server erkennt das nicht.
7. Die Fassung, die 3 bis 6 kann, braucht eine eigene Schemanummer; sie kommt als `needs_schema` in die Regel `health`.
8. **Vor dem Senden filtern:** Ein gesundheitsnaher Tag ohne Zusage weist die ganze Sendung von `push_series` ab, nicht nur den Tag (G9).
9. **Widerruf auf einer abgewiesenen App:** Er gilt sofort, die Werte im Konto verschwinden aber erst, wenn eine aktuelle Fassung sie räumt. Das muss die App
   der Person sagen (G6). Die App auf `main` kennt diese Einwilligung nicht.
10. **Löschen bei 426:** Der Abgleich beginnt mit Lesen und bricht dort ab. Eine vorgemerkte Löschung einer Person muss die App darum trotzdem senden.

## 6. Reihenfolge

Die sechs vom 22.12. · B · Ergänzung Löschsperre (nach `20261224110000` noch einmal, sie schützt dann auch den neuen Nachweis) · die drei Migrationen vom 24.12. · App ·
`insert into app_releases` am Tag der Auslieferung · Prüfung einschalten (Kommando am Ende der ersten Datei) · nach 14 Tagen `set_app_gate` ·
`set_consent_rule('sensitive', true)` · `health` erst mit der App aus Abschnitt 5. Rücknahme und Rückbau stehen am Ende jeder Datei.

## 7. Offen

| Frage | Wer |
|---|---|
| Bestand ohne Nachweis: der Entwurf fragt **neu** (Vorgabe der Koordination). Ob stattdessen übernommen werden darf | Betreiber, Rechtsprüfung |
| Peak Week und Einstellungen liegen in derselben Tabelle, ohne eigene Zusage der App. Mit der Regel brauchen sie eine | Betreiber |
| Text der neuen Zusage in 8 Sprachen; Zählung je Sitzung in der Datenschutzerklärung | Rechtsprüfung |
| `shared_checkins`, `plan_assignment_results`, `biometric_entries` tragen lesbare Körperwerte; der Server prüft dort weiter keine Zusage | TRF-1, Koordination |
| Ob der Kopf beim gehosteten Dienst bis zur Datenbank kommt und die 426 mit Freigabe zurück | Testprojekt, vor dem Einschalten |
