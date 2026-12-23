# Alte Fassungen: wie lange noch, und die kleinste Sperre

Einschätzung zu Teil C, für den Betreiber. Stand 23.12.2026, aus dem Code von `origin/main` (`fcb5f5c8`) und `cloud/p0-nachtrag` (`8c392e6a`) gelesen. Zahlen zu echten Nutzern gibt es nicht.
Die Messungen zur Sperre stammen aus `docs/sprint/KONZEPT-ALTE-FASSUNGEN.md` auf `cloud/s-supabase`.

## Kurz

- **Wer die App mit Netz öffnet, hat meist nach Augenblicken die neue Fassung.** Alt bleibt vor allem, wer sie gar nicht öffnet, ohne Netz ist oder zu wenig Platz hat.
- **Die ausgelieferte App gleicht nur auf Knopfdruck ab.** Sie schreibt nie von selbst. Das macht das Überschreiben selten, aber nicht unmöglich.
- **Empfehlung:** erst ausliefern, zählen, dann nur den Abgleich alter Fassungen abweisen. Messen und Speichern bleiben immer frei.

## Wie lange lebt die alte Fassung?

Sie fragt beim Start, bei jeder Rückkehr in den Vordergrund, wenn das Netz zurückkommt, und stündlich nach einer neuen Fassung. Liegt eine bereit, übernimmt sie sofort und lädt neu.

| Fall | Alt bleibt sie |
|---|---|
| Geöffnet, mit Netz | bis die neue Fassung geladen ist, je nach Netz Sekunden bis Minuten |
| Installierte App, tagelang offen im Hintergrund | bis zur nächsten Rückkehr mit Netz. Im Hintergrund schreibt sie nichts |
| Bildschirm bleibt an, App vorn | höchstens rund eine Stunde |
| Kein Netz | bis zum nächsten Netz. Bis dahin kann sie auch nichts überschreiben |
| Schlechtes Netz | bis die ganze neue Fassung geladen ist. Ein Abgleich ist kleiner und kann vorher gelingen |
| Laden der neuen Fassung scheitert, etwa weil Platz fehlt | **unbegrenzt** |
| Gerät liegt Monate in der Schublade | bis zum nächsten Öffnen |
| Installiert vor dem 30.8.2026, ohne diese Abfrage | unklar; der Browser fragt dann nur von sich aus, unzuverlässig |

**Gefährlich ist nur ein kleiner Ausschnitt:** Jemand öffnet die alte App mit Netz und tippt auf «Abgleichen», bevor die neue Fassung geladen ist. Oder das Laden scheitert auf Dauer.

**Achtung, das ändert sich mit der neuen App.** Sie wartet mit der Übernahme bis zum nächsten Bildschirmwechsel, damit niemand eine Eingabe verliert, und sie gleicht **von selbst** ab. Eine
spätere Fassung löst sie also langsamer ab, und die alte schreibt währenddessen weiter. Dafür schickt sie ihre Fassung bei jeder Anfrage mit und versteht eine Abweisung.

## Die kleinste Sperre

Variante B des Konzepts: Vor jeder Anfrage prüft die Datenbank die mitgeschickte Fassung. Fehlt sie oder ist sie zu klein, lehnt sie **nur den Abgleich** ab.

| Bleibt frei | Wird abgelehnt |
|---|---|
| Messen, Speichern, Auswerten, alles auf dem Gerät | Dokumente, Tageseinträge und Gesundheitseinträge lesen und schreiben |
| Anmelden, Rolle, Freischaltung, Kontolöschung | |
| Widerruf der Einwilligung, Freigabe an den Trainer beenden, Löschen der Zweitschrift | |

**Kleiner geht es nicht:** Nur das Schreiben abzulehnen, verlor in den Messungen einen Widerruf. Über Zugriffsregeln käme eine leere Antwort, und die App hielte das Konto für leer.

### Regel 8: niemand wird am Testtag ausgesperrt

- Die Messung braucht den Server nicht. Gemessen: Neue Messung und neuer Befund bleiben auf dem Gerät und kommen nach dem Aktualisieren an (V1), auch beim Teamtrainer (V4).
- **Was am Testtag fehlt, wenn abgewiesen wird:** neue Daten von anderen Geräten. Ein zweiter Trainer mit alter App sieht nicht, was der erste eben gemessen hat.
- Darum die Grenze nicht an einem Wochenende oder vor einem angekündigten Testtag heben. KYDON kennt fremde Testtage nicht, ausschliessen lässt sich ein Treffer also nicht.
- Die alte App erklärt den Fehler nicht. Dafür braucht es eine kurze Hilfeseite: mit Netz ganz schliessen und neu öffnen, den Browserspeicher nicht leeren.

### Wann

1. Neue App ausliefern. Prüfung einbauen, Grenze auf 0: Sie weist niemanden ab.
2. Zwei Wochen zählen. Zusätzlich zu den Protokollen geht das nur lesend in der Datenbank: Welche Konten haben in den letzten 7 Tagen noch ein Dokument mit einer Fassung unter 53 geschrieben?
   Das zählt nur, wer etwas geändert hat; wer nur liest, fehlt.
3. Unter 2 % der aktiven Konten: Grenze heben. Beide Zahlen sind eine Setzung.
4. Zurück ohne Datenverlust: Grenze wieder auf 0.

```sql
select count(distinct owner_id) from public.athlete_documents
where updated_at > now() - interval '7 days' and schema_version < 53;
```

## Bis dahin

Die Lücke «alte App überschreibt einen Eintrag, den sie nicht gelesen hat» bleibt offen, solange nicht abgewiesen wird. Ich halte das für vertretbar: Es braucht zwei Geräte, eines davon alt,
und einen Knopfdruck. Wie oft es vorkommt, ist nicht gemessen.

## Zu entscheiden (Betreiber)

- Abweisen nach 14 Tagen und unter 2 %?
- Hilfeseite veröffentlichen, bevor die Grenze steigt?
