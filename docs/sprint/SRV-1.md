# SRV-1: Einwilligung am Server und Fassungsgrenze

Stand 23.12.2026. **Nichts eingespielt, nichts ausgeliefert, nicht abgenommen.** Gemessen nur an einem lokalen Stapel ohne Netzausgang
(Datenbank, Anmeldedienst, PostgREST). Fremdprüfung offen.

| Datei | Inhalt | Wirkung beim Einspielen |
|---|---|---|
| `supabase/migrations/20261224100000_app_gate.sql` | alte Fassungen zählen und abweisen | keine, Grenze 0 |
| `supabase/migrations/20261224110000_health_consent.sql` | Gesundheitsdaten nur mit gültiger Einwilligung | keine, beide Regeln aus |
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
- **Immer frei:** Lesen, Löschen, als gelöscht vermerken (mit höchstens 4 KB, die App hält darin Widerrufe fest).
- **Abweisung statt Weglassen:** 403, `hint: consent_required`, `details: health` oder `sensitive`.

## 2. Fassungsgrenze

- Erkannt am Kopf `X-Client-Info: kydon-schema/<n>`, gezählt je Sitzung. Im Zweifel zählt ein Gerät als alt.
- `set_app_gate` hebt nur nach **14 Tagen** und **unter 2 %**. Früher nur mit schriftlichem Beleg für die Gefahr; er wird protokolliert.
- **Der Widerspruch zu V3 ist so gelöst:** Auch die frühere Sperre trifft Lesen **und** Schreiben, dafür nur den betroffenen Bereich
  (`health` oder `documents`). Nur Schreiben zu sperren ist nicht vorgesehen.
- Die Einwilligungsregeln greifen nur, solange die Grenze Geräte fernhält, die sie nicht kennen. Sinkt die Grenze, ruhen sie von selbst.
- Frei bleiben Anmeldung, `my_pool_owner`, Löschen, Freigabe beenden, Zusagen und Widerrufe, Kontolöschung.
- Ein Fehler in der Prüfung lässt die Anfrage durch.

## 3. Löschsperre

Während der Sperre nahm der Server noch sieben Dinge an (201): KI-Zusage, Zusage gesundheitsnah, drei Arten Erinnerungstermine und, **neu gefunden**,
Freigaben an Trainer (`health_shares`) und verbundene Quellen (`health_connections`). Mit der Ergänzung 403; Widerruf und Löschen gehen weiter.

## 4. Messung

Lokaler Stapel, 23.12.2026, frisch gebaut. App-Bauten: alte App (Schema 42, `origin/main`), neue App (Schema 53, `cloud/umbau-fassungswechsel`).

| Prüfung | Ergebnis |
|---|---|
| Beide Migrationen je zweimal, mit und ohne B | ohne Fehler |
| Rückbau wörtlich aus den Dateien | ohne Fehler; danach bleibt nur `health_layer_consents` stehen (Absicht: Nachweis) |
| `tests/real/srv1/srv1.test.mjs` | **22 von 22**, keine Verklemmung im Protokoll |
| Gegenprobe ohne `b_consent_lock` | N2 rot, Verklemmung `40P01`: die Sperre ist nötig |
| Alte App gegen die echte Prüfung (`abweisung`: V1, V3 Lesen und Schreiben, V5, V6), beide Bereiche und nur `health` gesperrt | je 4 von 4 |
| Neue App, Regel `sensitive` an, Grenze 53, Prüfung vor jeder Anfrage an (`einwilligung`, `abgleich`, `zusage`) | 45 grün, 8 rot, 1 übersprungen (W5, braucht beide Fassungen) |
| `npm run lint`, RLS-Prüfung, Geheimnissuche | grün; 5 Hinweise «RLS ohne Policy», beabsichtigt |

**Die 8 roten, einzeln geklärt:**
- **20b, 20c, 20d:** Der Prüffall legt Daten ohne App-Kopf an und bekommt 426. Ohne Prüfung vor der Anfrage, Regel weiter an: 20b und 20c grün. 20d legt zudem
  Pulswerte **vor** der Zusage an, die Regel weist das richtig mit 403 ab; mit vertauschter Reihenfolge (nur für diesen Lauf) grün.
- **W1 (2), W2 (2), W4:** **auch mit ausgeschalteter Regel rot**, also nicht durch SRV-1. Dieser App-Stand kennt die Behandlung der überstimmten Zusage nicht. Folge:
  Eine Zusage ohne Netz hebt dort den Widerruf eines anderen Geräts auf. Der Server hält das für `sensitive_consents` **nicht** auf, weil die App die Zeile selbst überschreibt.

**Kosten:** `check_app_version` rund 0,4 ms je Aufruf. Ein Dokument von 2,5 MB mit 9501 Werten kostet beim Schreiben grob 0,1 bis 0,3 s zusätzlich (Auszug je rund 95 ms, neu und alt).

**Nicht gemessen:** gehosteter Dienst; V4 (Teamtrainer) gegen die echte Prüfung; wie sich die App bei 403 `health` verhält (keine App schreibt den Nachweis);
die Regel `health` mit einer echten App; Last mit vielen Geräten zugleich.

## 5. Was die App braucht (nur beschrieben, `sync.ts` und `client.ts` nicht angefasst)

1. **Vor der ersten Auslieferung:** Kopf `kydon-schema/<n>` und Hinweis zum Aktualisieren (liegt auf `cloud/umbau-fassungswechsel`). Ohne ihn zählt jedes Gerät als alt.
2. Einmal am Tag `rpc/note_app_version`, sonst zählt ein Gerät, das nur liest, als alt.
3. `403` mit `consent_required`: nichts verwerfen, nicht wiederholen, Einwilligung neu erfragen. Heute erschiene nur «Das hat nicht geklappt».
4. **Nachweis:** vor dem ersten Schreiben je Person `grant_health_consent`, nur nach ausdrücklicher Handlung. Antwort `withdrawn`: Widerruf übernehmen und neu fragen.
5. **Widerruf der letzten Kategorie:** zuerst wie heute lokal löschen, dann `withdraw_health_consent`. Einzelne Kategorien wie bisher im Chiffrat.
6. **Andere Geräte:** `health_layer_consents` vor dem Schreiben lesen. Was vor dem letzten Widerruf (`ended_at`) zugesagt war, gilt als widerrufen. Sonst
   schriebe ein zweites Gerät nach einer neuen Zusage Widerrufenes wieder hin; der Server erkennt das nicht.
7. Die Fassung, die 3 bis 6 kann, braucht eine eigene Schemanummer; sie kommt als `needs_schema` in die Regel `health`.

## 6. Reihenfolge

Die sechs vom 22.12. · B · Ergänzung Löschsperre (nach `20261224110000` noch einmal, sie schützt dann auch den neuen Nachweis) · beide Migrationen · App ·
`insert into app_releases` am Tag der Auslieferung · Prüfung einschalten (Kommando am Ende der ersten Datei) · nach 14 Tagen `set_app_gate` ·
`set_consent_rule('sensitive', true)` · `health` erst mit der App aus Abschnitt 5. Rücknahme und Rückbau stehen am Ende jeder Datei.

## 7. Offen

| Frage | Wer |
|---|---|
| Zusage ohne Netz überschreibt in `sensitive_consents` einen fremden Widerruf (W1, W2): genügt die Korrektur in der App, oder soll der Server sie wie bei `grant_health_consent` abweisen? Vor dem Einschalten klären | Koordination, Sitzung Abgleich |
| Bestand ohne Nachweis: neu fragen (Vorschlag) oder aus den vorhandenen Zusagen übernehmen? | Betreiber, Rechtsprüfung |
| Peak Week und Einstellungen liegen in derselben Tabelle, ohne eigene Zusage der App. Mit der Regel brauchen sie eine | Betreiber |
| Text der neuen Zusage in 8 Sprachen; Zählung je Sitzung in der Datenschutzerklärung | Rechtsprüfung |
| `shared_checkins`, `plan_assignment_results`, `biometric_entries` tragen lesbare Körperwerte; der Server prüft dort weiter keine Zusage | TRF-1, Koordination |
| Ob der Kopf beim gehosteten Dienst bis zur Datenbank kommt und die 426 mit Freigabe zurück | Testprojekt, vor dem Einschalten |
