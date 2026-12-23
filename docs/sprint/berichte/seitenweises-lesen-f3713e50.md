# Seitenweises Lesen am echten örtlichen Stapel (Abgleich f3713e50)

Gemessen am 23.12.2026 mit `tests/real/seiten.real.ts`, nur 127.0.0.1. Höchstzahl je Antwort (`PGRST_DB_MAX_ROWS`): 1000. Den Wert des gehosteten Dienstes haben wir nicht abgefragt; seine Vorgabe ist dieselbe.

## Mit Seiten: hält

| Fall | 4af5f4c2 | f3713e50 |
|---|---|---|
| L1: 701 Tage, zwischen zwei Seiten ändert ein anderes Gerät einen schon gelesenen Tag | rot: das lesende Gerät zeigt dauerhaft den alten Wert, ohne Frage | grün |
| L2: 621 Personen, Kennungen mit Gross- und Kleinschreibung, Umlaut, Ziffer, Bindestrich, Unterstrich, Punkt, Leerzeichen; dazu Seiten zu sieben | nicht gelaufen | grün, keine fehlt, keine doppelt |
| L3: 619 Personen, zwischen zwei Seiten räumt der Dienst einen alten Löschvermerk | rot: eine Person verschwindet und kommt erst mit dem nächsten Abgleich wieder | grün |
| L6: 1102 Gesundheitseinträge, dieselbe Räumung | nicht gelaufen | grün |

**Sortierfolge:** Die Datenbank ordnet örtlich nach ICU `en-US`. `order=athlete_id` und `athlete_id=gt.…` benutzen beide die Sortierfolge der Spalte (Vorgabe der Datenbank). Sie können sich deshalb nicht widersprechen, auch wenn der gehostete Dienst eine andere Sortierfolge hat. Das Gerät ordnet selbst nichts.

## Ohne Seiten: was bei 1000 Zeilen still abbricht

| Lesung | Ab wann | Folge | Beleg |
|---|---|---|---|
| `receivedShares` (Trainer liest Freigaben) | 167 Athleten mit je 6 Kategorien | Der Rest fehlt ohne Hinweis; welcher, ist Zufall (keine Ordnung) | L4: 1000 von 1201 gelesen, die lesbare fehlt |
| `retractShares` (Entzug nach Widerruf oder Löschung) | 1000 eigene Freigaben | **Die Abschrift bleibt beim Trainer, und der Entzug gilt als erledigt** | L5: nach Widerruf noch da, auch nach zwei weiteren Starts |
| `ownShares` (Anzeige der laufenden Freigaben) | wie oben | Die Freigabe wird nicht angezeigt und lässt sich nicht zurückziehen | L5 |
| `coach_shared_checkins` | 29 Athleten über 35 Tage | Die übrigen Athleten fehlen ganz | L7: 29 von 40. Teilen ist hinter `VITE_CHECKIN_SHARE` noch aus |
| Function `push`, `due` und `agenda` | 500 Konten mit vergangenem Termin | Gelesen werden 500 ohne Ordnung, auch schon gemeldete. **Neue Erinnerungen kommen dann nicht mehr dran** | Abfrage nachgestellt: 1 fällige von 601, in den 500 keine |
| Function `push`, `training` | 1000 fällige Zeitpunkte je Lauf | Gelesen werden 1000, gelöscht werden alle | nur am Code gesehen |
| Function `push`, `weekly`, `release`, `broadcast` | 1000 Geräte | Der Rest bekommt nichts (`limit(10000)` hebt die Grenze nicht) | nur am Code gesehen |
| `fetchLinkedAthletes` | 1000 Verknüpfungen | Rest fehlt | nur am Code gesehen, praktisch nicht erreichbar |

Nicht betroffen: `heads`, `rowsAfter`, `healthSeen`, `allHeads`, die Umschlüsselung (alle in Seiten) sowie `gonePeople`, `clearPeople` und `withHidden` (kleine Gruppen oder Wiederholung, bis nichts mehr offen ist).

**Zu beheben vor dem Start:** `retractShares`, weil ein Widerruf sonst nicht wirkt, und `push due`/`agenda`, weil 500 Konten bald erreicht sind. Für die Freigaben reicht das Muster der Köpfe: feste Ordnung nach dem Primärschlüssel, jede Seite ab der letzten Zeile. Für `push`: schon Gemeldetes in der Abfrage ausschliessen und nach `due_at` ordnen.
