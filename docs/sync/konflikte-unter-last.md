# sync-konflikte unter Last

Untersuchung vom 23.12.2026 auf Stand 8c392e6a (`cloud/p0-nachtrag`). Am Abgleich selbst ist nichts geändert.

**Ergebnis: Der Prüffall wartet zu kurz.** Die App hat in keinem ausgewerteten Durchgang etwas verloren oder am Ende
falsch gezeigt. Geprüft ist das gegen den nachgebildeten Server; für die Abnahme der Synchronisation genügt es nicht.

## Was rot wird

Der Abgleich startet 2 s nach dem Laden und stellt dann mehrere Anfragen nacheinander. Zwei Wartezeiten sind dafür knapp:

| Stelle | bisher | was dort noch läuft |
|---|---|---|
| `syncRun` (`tests/syncServer.ts`) | 20 s | Laden, Anmeldung und der ganze Abgleich |
| Erwartung nach einer Entscheidung | 5 s | ein weiterer Abgleich, an dessen Ende erst geschrieben wird |

Gezielt ausgelöst, je Einstellung drei Versuche, ein Arbeiter, Aufzeichnung an:

| Prozessor | Antworten | G15 rot | «Beide behalten» rot |
|---|---|---|---|
| 20-fach gedrosselt | +1,0 s | 3 von 3 (5 s) | 1 von 3 (20 s) |
| 12-fach gedrosselt | +1,8 s | 3 von 3 (5 s) | 1 von 3 (20 s) |

## Schirm und Speicher beim Abbruch

Aus den Aufzeichnungen der ersten Einstellung.

- **G15:** «Meine Version verwenden» ist gedrückt. Gerät A zeigt richtig noch 3.100 m, der Server hat noch 3100. Gerät B
  liest gerade den Serverstand (`sync_revisions` oder `athlete_documents`), 6 bis 7 s nach dem Klick. Geschrieben hat es noch nicht.
- **«Beide behalten»:** Der Abbruch liegt schon in der Vorbereitung, beim ersten Abgleich des zweiten Geräts. Der Schirm
  zeigt 3.000 m, den Ausgangswert. `push_series` ist unterwegs, `lastSyncedAt` noch nicht gesetzt.

Den Speicher von Gerät B hat die Aufzeichnung bei G15 nicht festgehalten. Die Zeitleiste unten liest ihn aus.

## Gegenprobe

- **Längere Wartezeit, sonst gleich** (20-fach, +1,0 s, ohne Aufzeichnung): G9 «local», G9 «server», G13, G15 und
  «Beide behalten» je dreimal, 15 von 15 bestanden.
- **Zeitleiste mit Speicherauszug** (gleiche Last, G15 und «Beide behalten» je zweimal): je Abgleich 11 bis 15 s, 4 von 4
  richtig. Nach dem zweiten Schreiben steht auf B der eigene Wert 3200 und der Konflikt ist gemeldet. Am Ende haben beide
  Geräte und der Server 3200, bei «Beide behalten» 3100 und 3200, ohne offenen Konflikt.
- **Offen gebliebene Fenster** (bis 40 Stück, ungedrosselt): höchstens 5,3 s je Abgleich. Allein erklären sie es nicht.

## Die früheren roten Fälle

Von 18 ausgewerteten roten Abgleichfällen aus vollen Läufen:

- 16 brachen an den 20 s in `syncRun` ab.
- 1 («ohne Netz zählt das Profil …») sah `sync-status` nicht innerhalb von 5 s. Dieselbe Art Wartezeit, aber nicht eigens
  nachgestellt: wahrscheinlich, nicht belegt.
- 1 (G4) suchte den Schlafwert als Text «7.5» und traf die Uhrzeit «…:07.552Z». Das hängt nicht an der Last, sondern
  trifft rund einen von hundert Läufen.

## Korrektur (nur Prüfgerüst)

1. `syncRun` wartet 60 statt 20 s, die Erwartungen in `sync-konflikte.spec.ts` 30 statt 5 s, ein Fall darf dort 400 s dauern.
   Grüne Fälle werden dadurch nicht langsamer. Ein Abgleich, der wirklich stehen bleibt, bleibt rot, nur später.
2. G4 und der gleiche Vergleich in `sync-besitz.spec.ts` suchen 7,5 als Wert statt als Text.

Rest: Andere Dateien nutzen `syncRun` mit eigenen Zeitgrenzen (meist 90 bis 180 s je Fall) und eigenen kurzen Erwartungen.
Unter ähnlich starker Last können auch sie abbrechen; geändert ist dort nichts.
