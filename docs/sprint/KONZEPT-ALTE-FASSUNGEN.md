# Konzept: alte App-Fassungen kontrolliert abweisen

**Umsetzung am Server (Entwurf, nicht eingespielt):** [SRV-1.md](SRV-1.md).

Entwurf für die Koordination. Grundsatzentscheidung des Betreibers vom 23.12.2026: abweisen, **nach** erfolgreicher
Auslieferung. Keine Migration gebaut. Gemessen am lokalen Stack mit einer zweiten Schnittstelle
(`tests/real/abweisung.real.ts`, `abweisung.sql`); Vorgeschichte in [ABGLEICH-REGRESSION.md](ABGLEICH-REGRESSION.md).

## Empfehlung

1. **Vor der ersten Auslieferung:** Die neue App versteht die Abweisung und fordert zum Aktualisieren auf.
   Gebaut auf `cloud/umbau-fassungswechsel` (`b264f7dd`), dort V7 und V8 je dreimal grün am Stack. Noch nicht im gemeinsamen
   Stand. Nachrüsten lässt sich das auf einem Gerät, das alt bleibt, nicht mehr.
2. **Ausliefern und zählen**, wie viele Anfragen noch ohne Kennung kommen.
3. **Abweisen nach Variante B**, wenn es nur noch wenige sind. Vorschlag für die Schwelle: 14 Tage nach der Auslieferung und
   unter 2 % der Konten der letzten 7 Tage. Beide Zahlen sind eine Setzung, keine Messung.

## Woran der Server eine alte Fassung erkennt

Am **Fehlen**. Die neue App schickt mit jeder Anfrage `X-Client-Info: kydon-schema/53`; die alte nennt dort nur ihre
Bibliothek. Keine oder eine kleinere Nummer heisst alt.

- Der Kopf ist fälschbar. Er schützt Daten vor einer alten App, nicht vor Angreifern; das bleibt Sache der RLS-Regeln.
- Der Server selbst (Edge Functions mit Dienstschlüssel) trägt die Kennung nicht und muss ausgenommen sein.
- Die Schemanummer im Dokument taugt nicht: sie fehlt in `health_entries`, und beim Lesen gibt es sie nicht.

## Varianten

| | Wo | Bewertung |
|---|---|---|
| A | gar nicht, auf die Selbstaktualisierung vertrauen | deckt die meisten Geräte. Übrig bleiben jene, deren Aktualisierung scheitert; sie können Widerrufe weiter verlieren (E6) |
| **B** | **Prüfung vor jeder Anfrage** (`pgrst.db_pre_request`), 426 für Lesen und Schreiben der Abgleichtabellen, **Löschen bleibt frei** | **empfohlen**, siehe Messung |
| C | Regel in RLS | **nicht zulässig**: Lesen ergäbe eine leere Antwort statt eines Fehlers; das Gerät hielte das Konto für leer |
| D | nur Schreiben abweisen | **nicht zulässig**: der Widerruf geht verloren (V3) |
| E | alles abweisen | **nicht zulässig**: ohne Antwort auf `my_pool_owner` leert die alte App das Gerät eines Teamtrainers (V4) |

Zu B: betroffen sind `athlete_documents`, `athlete_series`, `health_entries` und `push_series`. **Nie** Anmeldung,
`my_pool_owner`, `sensitive_consents`, `health_shares`, `accounts`, Kontolöschung. Die Anmeldung ist ein eigener Dienst, den die
Prüfung gar nicht erreicht; auch die Edge Functions laufen an ihr vorbei, ihr Dienstschlüssel ist ausgenommen (gemessen: 200). Supabase dokumentiert die Einrichtung für
gehostete Projekte; sie gilt nur für die Datenschnittstelle, nicht für Dateiablage oder Echtzeit. Ob der Kopf dort bis zur
Datenbank durchkommt, ist ungeprüft (lokal ja).

## Die Bedingungen

| Bedingung | Stand mit B |
|---|---|
| Offline-Daten bleiben | gemessen: neue Messung und neuer Befund bleiben auf dem Gerät (V1), auch beim Teamtrainer (V4), auch bei der neuen App (V7) |
| Sichere Übernahme | gemessen: nach dem Aktualisieren kommt beides an (V1) |
| Zweitschrift der Gesundheitsangaben löschen | gemessen: geht aus der alten App, das Gerät behält alles (V5) |
| Freigabe an den Trainer zurückziehen | gemessen: geht (V6) |
| Einwilligung je Kategorie widerrufen | gilt sofort auf dem Gerät, auf dem Server **erst nach dem Aktualisieren** (V3). Ohne Abweisung kann er ganz verloren gehen. Eine bestehende Freigabe endet dadurch nicht; dafür ist V6 der Weg |
| Gesundheitsnahe Angaben widerrufen (neue App, selbst abgewiesen) | gemessen: der Server kennt den Widerruf sofort; die Angabe im Dokument (Ruhepuls) räumt er **erst nach dem Aktualisieren** (V11) |
| Konto löschen | nicht betroffen: läuft über eine Edge Function. Der ganze Weg mit Abweisung ist nicht eigens gemessen; der Fehler mit den Kopfzeilen dort muss vorher behoben sein |
| Einzelnen Eintrag löschen | bleibt offen: kommt erst nach dem Aktualisieren und einer Rückfrage an (V2). Ohne Abweisung kommt er gar nicht an (S7) |
| Hinweis zum Aktualisieren | **in der alten App nicht möglich**, siehe unten |

## Was der Nutzer der alten App sieht

Beim Abgleich der Messwerte nichts, im Gesundheitsprofil «Das hat nicht geklappt. Versuch es noch einmal.» Daran lässt sich
nichts mehr ändern. Was bleibt:

1. **Sie löst sich selbst ab.** Beim Start, beim Zurückholen, mit dem Netz und stündlich fragt sie nach der neuen Fassung und
   lädt sie von selbst. Das trifft jedes Gerät, das online ist und laden kann.
2. **Hinweis ausserhalb der App**, sobald die Abweisung gilt: eine kurze Hilfeseite («App ganz schliessen, mit Netz neu
   öffnen; die Daten auf dem Gerät bleiben. Nicht den Browserspeicher leeren und die App nicht entfernen, solange etwas nicht
   abgeglichen ist.»). Mitteilung per Push oder E-Mail wäre möglich, braucht aber Text und Freigabe des Betreibers.

## Was der Browser von der Abweisung sieht

- PostgREST schickt die Freigabe für den Browser auch bei 426 mit; Lesen, Schreiben und `push_series` sind als 426 lesbar (V10).
- Fehlt sie, meldet der Browser nur einen Netzfehler (V10). Die neue App zeigt dann keinen Hinweis zum Aktualisieren, die Daten
  bleiben (V9). Abweisen darf darum nur die Datenbank, nicht eine vorgeschaltete Stelle ohne diese Freigabe.
- **Regel: Unter `/auth/v1/` wird nie abgewiesen.** Eine 426 beim Erneuern der Anmeldung meldet die alte App ab (V12b; die
  Messungen auf dem Gerät bleiben). Die neue App liest sie dort als 503 und bleibt angemeldet (V12); das schützt nur Geräte,
  die sie schon haben, und die Abweisung zielt auf die anderen.
- **Regel: Jede 426 trägt dieselben CORS-Köpfe wie eine gewöhnliche Antwort**, auch die Antwort auf die Voranfrage.
- Ob die Schnittstelle des Hosters sie bei 426 durchreicht, ist vor dem Scharfschalten an einem Testprojekt nachzusehen.

## Ablauf und Rücknahme

1. Zählen: ob die Protokolle des Hosters den Kopf `X-Client-Info` zeigen, vor der Auslieferung nachsehen. In der Datenbank
   selbst geht es bei Leseanfragen nicht, sie laufen dort ohne Schreibrecht.
2. Die Prüfung zuerst mit der Grenze 0 einrichten: sie läuft mit, weist niemanden ab.
3. Grenze auf 53 heben. Nie während eines angekündigten Testtags; das Messen selbst läuft ohne Netz weiter.
4. Rücknahme ohne Datenverlust: Grenze wieder auf 0, oder
   `alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';`.

Ein Fehler in dieser Funktion träfe **jede** Anfrage aller Nutzer. Sie braucht deshalb eigene Prüffälle und eine Abnahme durch
eine andere Sitzung.

## Zu entscheiden

| Frage | Wer | Vorschlag |
|---|---|---|
| Hinweis «Jetzt aktualisieren» in den gemeinsamen Stand übernehmen | Koordination | ja, vor der ersten Auslieferung |
| Schwelle für den Beginn | Betreiber | 14 Tage und unter 2 % |
| Nutzer alter Fassungen anschreiben? | Betreiber | Hilfeseite ja, Nachricht nur bei vielen Betroffenen |
| Künftig auch spätere Fassungen abweisen? | Koordination | nur, wenn eine Fassung Daten beschädigen kann |
