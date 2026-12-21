# R13 · Zugriffsstatus der früheren H-Läufe (MediaPipe Heavy, RTMPose-s)

Stand 2026-12-21 · Auftrag aus `entscheidungen-2026-12-21.md` §10 · Gehört zu [`personenlisten.md`](personenlisten.md) und [`testsperre.md`](testsperre.md)

Untersucht wurden nur Metadaten: Ergebnisdateinamen (Prüfsummen), Laufprotokolle (`_ergebnisse/r13-20h/punkte/*/mydeadlift/_lauf-*.json`,
`_ergebnisse/r13-20h/logs/*.log`), das Freigabeprotokoll `_protokoll/freigaben.jsonl`, Manifeste und Dateizeiten. Keine Videos, Bilder,
Keypoints oder Winkel gesperrter Gruppen wurden geöffnet.

## 1. Ergebnis

| Lauf | Ergebnisdateien | Eingabevideos laut Prüfsumme | Gate-Protokoll | Status |
|---|---|---|---|---|
| **MediaPipe Heavy** (Modell `heavy`, CPU) | 30 Punktdateien (5 Läufe × 6), Dateizeiten 18:32–18:43 am 20.12. | 30 von 30 SHA-256 gehören zur **Entwicklungsgruppe** B (laut Manifest) | Kein Protokolleintrag im Lauffenster (erster Eintrag 18:39:25). Das Lauf-Log meldet fünfmal «60 gesperrt: Testgruppe/unbekannt» | **Zugriffsstatus nicht vollständig nachweisbar** |
| **RTMPose-s** (Halpe26) | 30 Punktdateien (5 Läufe × 6), Dateizeiten 18:30–18:32 am 20.12. | 30 von 30 SHA-256 gehören zur **Entwicklungsgruppe** B | Kein Protokolleintrag, und keine Sperrmeldung im Lauf-Log | **Zugriffsstatus nicht vollständig nachweisbar** |

Die Metadaten belegen: Beide Läufe enthalten **nur Entwicklungsvideos**. Kein Eingabevideo der Testgruppe B (S04, S07) ist
in den Ergebnisnamen, den Laufprotokollen oder den Logs enthalten. Das ist ein Befund über die Ergebnisse, kein Nachweis über
den gesamten Zugriff. Deshalb ist der Status nicht vollständig nachweisbar. Eine Aussage in beide Richtungen wird nicht gemacht.

## 2. Begründung

**Was belegt ist**
- Ergebnisdateien heißen nach dem SHA-256 des Eingabevideos. Dafür wurde der Abgleich gegen `_manifeste/mydeadlift.json` gemacht: 30 + 30 Treffer, jeweils Entwicklung. Keine Treffer aus der Testgruppe.
- Die Laufprotokolle (`_lauf-*.json`) nennen je Video die 16-stelligen IDs. Alle IDs der H-Läufe sind im Manifest Entwicklung.
- Das Lauf-Log `nachlauf-20261220-183051.log` (18:30:51) enthält fünfmal «extract: 6 Videos (60 gesperrt: Testgruppe/unbekannt)». Das Gate war also für diesen Lauf in Betrieb und schloss die 60 Testvideos aus.
- Protokollzeilen mit denselben 30 Prüfsummen existieren für die Gate-Läufe ab 18:44:10. Sie zeigen Entwicklungsfreigaben, belegen aber nichts für die vorherigen Läufe.

**Was nicht belegt ist**
1. **Protokolllücke.** `freigaben.jsonl` beginnt um 18:39:25 mit dem Vorfallseintrag. Die RTMPose-s-Läufe (18:30:52–18:31:37) liegen vollständig davor. Die MediaPipe-Heavy-Läufe liegen zu 4 von 5 vor dem ersten Eintrag (18:31:50, 18:34:32, 18:36:41, 18:39:12). Der fünfte (18:41:27) liegt danach, ohne eigenen Protokolleintrag für Heavy. Für die Läufe zwischen 18:31 und 18:43 gibt es keinen Protokolleintrag.
2. **Keine Sperrmeldung bei RTMPose-s.** Das Log dieses Laufs enthält keine Angabe zu gesperrten Videos.
3. **Dateizeiten beweisen nichts.** Die Testdateien von B haben `atime` 11:27:49–11:27:50 und `ctime` höchstens 11:26:35. Das `ctime` ist seit dem Download unverändert. Das `atime` stammt aus dem Download oder der Prüfsumme. Das Mount-Flag ist `relatime`, deshalb ist ein späterer Lesezugriff nicht ausgeschlossen.
4. **Eingabeliste nicht vollständig.** Die Laufprotokolle nennen je Lauf 6 Videos. Dass die Läufe nicht mehr Videos angefasst haben, ist aus den Metadaten nur belegt, soweit die Protokolle vollständig sind.

## 3. Unabhängigkeit der Testgruppe B

- Testgruppe B (zwei Personen, 60 Videos) ist nach den verfügbaren Metadaten nicht in die H-Läufe eingeflossen.
- Ein belegter Zugriff liegt nicht vor. Ein Ausschluss ist aber wegen der Protokolllücke und des `relatime`-Mounts nicht möglich.
- Als unabhängige Endreferenz ist die Gruppe deshalb **nur bedingt geeignet**. Sie sollte für den Endtest erst dann verwendet werden, wenn der Parameterabschluss vorliegt und die Freigabe protokolliert ist. Die Bewertung der Entscheidung liegt beim Betreiber.
- Die H-Läufe selbst zählen als **Entwicklungsergebnisse** und nicht als Testergebnisse.

## 4. Empfehlung

1. Die H-Läufe im Status als «Entwicklung, Zugriffsstatus nicht vollständig nachweisbar» führen.
2. Die Testgruppe B nicht als unangetastet im Sinne des Parameterabschlusses bezeichnen. Für einen Endtest eine neue, protokollierte Testgruppe bilden, sofern verfügbar.
3. Die Protokollierung vor 18:39 nicht nachträglich schreiben. Das würde die Lücke verdecken.

## 5. Nachtrag 21.12.: 30-Video-Läufe MediaPipe heavy und full, Ergebnis je Lauf

Geprüft wurden nur Laufprotokolle (`punkte/<modell>/mydeadlift/_lauf-*.json`, Felder Start, Videos, IDs), Dateinamen,
das Freigabeprotokoll `_protokoll/freigaben.jsonl` und die Logs in `_ergebnisse/r13-20h/logs/`. Ergebnisdateien mit
Eingabe-Hash im Namen wurden nicht geöffnet. Abgleich gegen `_manifeste/mydeadlift.json` (191 Einträge: 131 Entwicklung,
60 Test). Kettenprüfung des Protokolls: intakt (1 722 Einträge, 0 Fehler). Die Prüfung ist mit `node -e` aus
`lib/testsperre.mjs` und mit einer unabhängigen Nachrechnung übereinstimmend.

**Befund für beide 30-Video-Sätze vom 20.12.:** Es sind dieselben 30 Videos (Überschneidung 30/30). Laut Manifest sind alle 30
Entwicklung, keine Testkennung taucht in den Läufen auf. Zur Laufzeit gibt es aber **keinen Gate-Nachweis**: das
Protokoll beginnt um 18:39:25, die Freigaben für diese 30 Videos stehen erst ab 18:44:10 (also nach den Läufen).
Für die Läufe vom 20.12. fehlt damit der Nachweis, dass das Gate zur Laufzeit geprüft hat.

| Lauf | Videos | Manifest | Gate-Freigabe im Lauffenster | Ergebnis |
|---|---|---|---|---|
| **heavy 20.12.**, R1 18:31:50–18:34:32 | 6 | 6 Entwicklung | 0/6 (Freigabe erst ab 18:44:10) | **Zugriffsstatus nicht vollständig nachweisbar** |
| heavy 20.12., R2 18:34:32–18:36:41 | 6 | 6 Entwicklung | 0/6 | **Zugriffsstatus nicht vollständig nachweisbar** |
| heavy 20.12., R3 18:36:41–18:39:12 | 6 | 6 Entwicklung | 0/6 | **Zugriffsstatus nicht vollständig nachweisbar** |
| heavy 20.12., R4 18:39:12–18:41:27 | 6 | 6 Entwicklung | 0/6 (Protokoll ab 18:39:25, Freigaben ab 18:44:10) | **Zugriffsstatus nicht vollständig nachweisbar** |
| heavy 20.12., R5 18:41:27–18:43:49 | 6 | 6 Entwicklung | 0/6 | **Zugriffsstatus nicht vollständig nachweisbar** |
| **full 20.12.**, 8 Läufe 15:31:20–16:47:39 (davon 3 Auswertungen 16:14–16:27) | 6 je Lauf, 30 verschiedene | 30/30 Entwicklung | 0/30 (Läufe vor Beginn des Protokolls) | **Zugriffsstatus nicht vollständig nachweisbar** |
| **heavy 21.12.**, 10 Läufe 05:39–07:02 | 11–44 je Lauf, 131 verschiedene | 131/131 Entwicklung | vollständig, jedes Video im Lauffenster freigegeben | **Entwicklung belegt** (Gate-Protokoll) |
| **full 21.12.**, 10 Läufe 05:15–07:01 | 11–44 je Lauf, 131 verschiedene | 131/131 Entwicklung | vollständig, jedes Video im Lauffenster freigegeben | **Entwicklung belegt** (Gate-Protokoll) |

Hinweise zu den Logs:

- Im Nachlauf `nachlauf-20261220-183051.log` (heavy, 18:30) steht fünfmal «60 gesperrt: Testgruppe/unbekannt». Das
  stimmt mit der Zahl der Testeinträge im Manifest überein. Es ist aber nur eine Logmeldung. Das Protokoll enthält für diese
  Zeit keinen Eintrag.
- Für full 20.12. gibt es im Logverzeichnis keine Sperrmeldung.
- Im Protokoll stehen zwei Versuche des Werkzeugs `matrix-ergebnis`, auf Ergebnisse der Testgruppe zuzugreifen (18:42:12,
  beide verweigert, es wurde nichts freigegeben). Ein Vorfall-Eintrag (18:39:25) verweist auf `vorfall-testgruppe-a.md`.
  Welche Ergebnisdateien diese Versuche betrafen, ist aus dem Protokoll nicht ersichtlich.

**Entscheidung dieses Nachtrags:** Die 30-Video-Läufe vom 20.12. (heavy und full) gelten als **Entwicklungsvideos laut
Manifest, Zugriffsstatus nicht vollständig nachweisbar**. Sie zählen nur als Entwicklungsergebnisse. Die Läufe vom 21.12.
sind durch das Gate-Protokoll belegt. Nachträglich geschriebene Protokolleinträge dürfen die Lücke nicht schließen
(siehe §4, Punkt 3).

**Nicht geschrieben:** Der Status wurde nicht in `_protokoll` oder `_ergebnisse` eingetragen, weil der Datenordner
nur zum Lesen freigegeben ist.
