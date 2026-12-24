# Gegenprüfung des Formelabgleichs (23.12.2026)

Gegenstand: `cloud/b-formeltexte` `7ff878b9`, `docs/sprint/EXTERNER-ABGLEICH.csv/.md` und
`ZUORDNUNGSMATRIX.md`. Geprüft am Code; keine Literatur nachgeschlagen, keine
Bildschirme angesehen. Code wurde nicht geändert.

## Ergebnis in Kürze

- Die Zählung stimmt: 54 Registereinträge, 342 Rechenwege, 100 Schlüssel, nichts doppelt.
- In den 37 Schlüsseln habe ich **keinen Rechenfehler** gefunden (Rechenwege am Code gelesen, Auffälligkeiten mit Zahlenbeispiel belegt).
- Ein Befund ist am Stand `7ff878b9` überholt (`total10RmKg`).
- Die Liste der Rechenwege ist gegenüber dem heutigen Code unvollständig.

## 1. Zählung und Zuordnung

| Zahl | nachgezählt |
|---|---|
| Registereinträge | 54, alle eindeutig |
| Rechenwege | 342 eindeutige Kennungen (A 77, B 100, C 80, D 61, E 24) |
| externe Schlüssel | 100, alle eindeutig; 57 bestätigt (36 davon ohne Mangel), 31 behoben, 6 strittig, 4 einseitig, 2 offen |

`zuordnungsmatrix.mjs --pruefen` läuft grün. Registerschlüssel ohne externen Eintrag:
`race_station_change`.

**Fehlt:** Die Liste stammt vom Prüfstand `2df30430`; bis `7ff878b9` kamen 503 Commits
dazu. Diese seither neuen Dateien in `src/domain` kommen in `MATHEMATIK-PRUEFUNG.md`
nicht vor: `entryHints` (u. a. Brick-Tempo), `flyingSplits` (Zeit zwischen Schranken),
`groupSize` (Viertel der Gruppe), `rankDisplay` (Rangspanne), `sideDifference`
(Seitenunterschied), `outlook` (Wiederholungstermin), `evaluation`, `derivedLimits`.
Ob geänderte Rechnungen in alten Dateien fehlen, ist nicht geprüft.

**Zuordnung unvollständig:**

- `typical_error_percent` nennt A-04, A-05, A-11. Eine Zahl dieses Namens liefern auch
  `domain/cockpit.ts` (D-19, als «±%» sichtbar) und `domain/analytics.ts` (A-21,
  Reststreuung der Trendgeraden).
- B-44b nennt `testCatalogLibrary.ts:98` (Seitstütz); die Adduktorenkraft
  (`peakForceN`) wird in derselben Datei um Zeile 771–820 gerechnet.

Die Lücken in der Nummerierung (z. B. A-13, B-09) erklärt die Liste nicht.

## 2. Stichprobe

Zufallszahl **2411214151** (`random.Random(seed).sample` über die 88 Schlüssel, die
weder strittig, einseitig noch offen sind). Indizes: 04 22 24 31 37 38 40 47 48 51 52
55 60 61 63 65 66 70 71 77 78 87 88 91 98, dazu die 12 besonderen: 15 17 20 28 32 35
49 50 56 57 94 96.

Einschränkung: Vor dem Ziehen hatte ich beim Ansehen des Dateiformats die ersten drei
Zeilen samt Urteil gesehen (00, 01, 02) und die Liste der 36 sowie die Kategorien der
12 besonderen Schlüssel gelesen. Die Befundtexte der 37 habe ich erst nach meinem
eigenen Urteil gelesen.

### Abweichungen

| Schlüssel | Abgleich | eigene Prüfung |
|---|---|---|
| `total10RmKg` (94) | offen: die Übungen werden nicht gespeichert, ein Wechsel fällt nicht auf | **Überholt.** `testCatalogProgram.ts:77` führt `pressExercise`; `protocolMatch.ts` trennt die Vergleiche danach. Kniebeuge ist fest. Das Feld ist freiwillig; ohne Angabe bleibt die Übung unbekannt. |
| `run_race_riegel` (16, aus 15) | ohne Mangel | Nutzt wie der VDOT die **Bewegungszeit** (`runMetrics.ts`, `seconds`). 10 km in 46:00 bewegt, 50:00 gesamt: Prognose 5 km 21:48 statt 23:42. Der Registertext nennt das beim VDOT, bei Riegel nicht. |
| `watts_per_kg` (52) | Wingate-Plausibilität | Zusätzlich: ein Schlüssel für Mittelleistung (Rudern), Spitzenleistung (Rampe, 5 s) und Zielleistung (submaximal). Verglichen wird je Test, kein Fehler, aber beim Zusammenführen zu beachten. |
| `typical_error_percent` (28) | Anstieg zählt als Streuung | Bestätigt (100/102/104/106: Streuung 1,41 Einheiten, 1,37 %). Zusätzlich drei Nenner: Mittel (`change.ts`, `cockpit.ts`), Vorwert (`judgeSeries`), Trendreste (`analytics.ts`). |
| `reps_per_minute` (55) | behoben (1RM-Hinweis) | Zusätzlich klein: Cindy ohne `rounds` (freiwillig), 25 Teilwiederholungen ergeben 1,25/min. |
| `total_load_kg/_bw` (60, 61) | ohne Mangel | Zur Kenntnis: 80 kg, 0 kg Zusatz, 5 Wdh. heisst «Gesamtlast 93,3 kg», obwohl das ein geschätztes 1RM ist. Die Methode `estimated_e1rm` wird gespeichert; die Beschriftung am Wert sagt es nicht. Anzeige nicht angesehen. |

### Wo mein erstes Urteil schwächer war

Am Code hatte ich 20, 49, 50, 56, 66, 91, 94 und 98 ohne Mangel bewertet und bei 32
nichts gesehen. Die Befunde dazu treffen nach Nachlesen zu (Ausnahme 94, oben): fehlende
Höhenmeter gelten als 0, `null === null` bei unbekannter Messmethode, Last je Hand oder
gesamt beim Carry unklar, «Spitzenkraft» zeigt die schwächere Seite, unvollständige
Laststufen fallen still weg, der Renntag bekommt noch Last. Die Aussage zur Literatur bei
50 habe ich nicht geprüft.

Übrige Schlüssel der Stichprobe: keine Abweichung.

## 3. Die fünf riskantesten der 36

Gewählt nach Einfluss auf Anzeige oder Urteil: `vo2max_ml_kg_min`, `run_race_riegel`,
`run_load`, `fuel_sport_carbs_g_per_kg`, `hr_drift_percent`.

| Schlüssel | Versuch | Ergebnis |
|---|---|---|
| `run_race_riegel` | Zeitbasis, Reichweite | Mangel wie oben (Bewegungszeit). Zudem keine Grenze für die Hochrechnung: 10 km in 60 min ergibt Marathon 283 min; nur der Registertext warnt vor zu schnellen Marathonzeiten. |
| `run_load` | fehlender Ruhepuls | Ohne Profilwert gilt 50. HF 140, Schwelle 170: 56 Lastpunkte je Stunde, bei echtem Ruhepuls 70 wären es 49. Die Datenkarte sagt «angenommen»; als «geschätzt» gezählt werden nur Einheiten ohne Puls. Pulsanteil nach oben offen (HF 230: 225 je Stunde). Hinweis, kein Rechenfehler. |
| `vo2max_ml_kg_min` | Gültigkeitsbereich | Cooper ohne Alters- oder Leistungsgrenze (600 m ergeben 2,1). Léger wie belegt. Hinweis. |
| `fuel_sport_carbs_g_per_kg` | Umrechnung, fehlendes Gewicht | nichts gefunden |
| `hr_drift_percent` | Grenzen, Vorzeichen | nichts gefunden; gleiches Tempo kann die App nicht prüfen |

## Nicht geprüft

Quellen und DOI, die Oberflächen, die übrigen 63 Schlüssel, die fachliche Richtigkeit
der Regeln.
