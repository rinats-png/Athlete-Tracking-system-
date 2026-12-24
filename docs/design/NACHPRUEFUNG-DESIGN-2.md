# Unabhängige Nachprüfung: Trainer-Start, Uhr, Satzerfassung (Designprüfung 2)

Stand: Zweig `cloud/s-design-nachpruefung-2`, Produktionsbau bfe739fc, nur Chromium, nur erfundene Daten. Kein Produktcode geändert.
Umfang auf Anweisung gekürzt: nur 098, 102, 104. Die Trainingsansichten (Teil B) wurden nicht zu Ende geprüft.
Prüffälle zu den neuen Mängeln: `tests/abnahme-design-4.spec.ts` (rot, solange der Mangel besteht).

## Mängel aus der ersten Prüfung

| Nr. | Stand | selbst beobachtet |
|---|---|---|
| M1 | behoben | Reine Ausdauereinheit: Überschrift, Schliessen (Ziel `/plan/start`), Laufzeit sichtbar. |
| M2 | behoben | Gemischte Einheit: Überschrift (Einheitsname) zuerst, Ausdauertext darunter. |
| M3 | behoben | 1000 kg: «19 × 25 + 15»; 1000,5 und 1500: keine Scheiben, Meldung; 200 kg: «3 × 25 + 15» in acht Sprachen. Eine lb-Eingabe gibt es nicht. |
| M4 | behoben | «Kein Urteil über eine Person.» sichtbar. |
| M5 | behoben | 1000,5 / 1500 / -5 / «90kg»: Taste ohne Dosis; «90kg» meldet «keine Zahl». |
| M6 | behoben | Etikett «Nächster Testtag» mit Datum; «1 Athlet · 1 Station» in acht Sprachen ohne Überlauf bei 320 px; Zusammenfassung «mit 1 Athlet». |

Vorbestehende Punkte: Haupttaste liegt nicht mehr über Sicherheitshinweis oder Leiste; Felder in «Alle Sätze» bei 200 % lesbar (298 px); Vollbild 844×390: Taste endet bei 370 px; Escape schliesst das Abschlussblatt der Uhr; axe ohne Verstoss.

## Neue oder verbliebene Mängel

| Nr. | Schwere | Ansicht | Schritte | Beobachtung | Datei:Zeile |
|---|---|---|---|---|---|
| N1 | S2, durch die Behebung | 102, ebenso Lauf | Uhr starten, Abschluss öffnen, Notiz/RPE/Runden eingeben, Escape, wieder öffnen | Blatt ging ohne Rückfrage zu; Notiz leer, RPE nicht gewählt, erhöhte Runde weg. Escape tat vorher nichts; der Knopf «Weiter» verwirft ebenso. Beim Lauf nur das Schliessen beobachtet (gleiches Blatt). | `src/features/workout/FinishSheet.tsx:40-44` |
| N2 | S2, Behebung unvollständig | 104 Plan-Player | Plan «5 km Basisaufbau» starten, Einheit «GA1-Dauerlauf + Lauf-ABC» öffnen | «EX_SPD_093 … EX_MOB_106» steht roh da. Die Übungen werden nur geladen, wenn die Einheit Bibliotheksübungen hat. | `src/features/plan/SessionPlayerScreen.tsx:190-191`, `:562` |
| N3 | S2, Rest eines vorbestehenden | 104 | Freies Training, Kniebeuge, 390×844, Schrift 200 % | Die klebende Taste deckt beim ersten Blick 78 von 96 px des Gewichtsfelds. Bei 320×568, Grundschrift: 5 px. Scrollen gibt frei. | `src/features/plan/SetLogger.tsx:395-406` |
| N4 | S3, Folge der Behebung | 104 | Gemischte Einheit mit Sicherheitshinweis, 320×568 oder 844×390 | Der Hinweis ist frei, dafür liegt «Satz bestätigen» beim ersten Blick unter dem Rand (845 bei 568 px Höhe, 508 bei 390 px). | ebenda |
| V1 | S2, vorbestehend | 104 Kamera | «Kamera zählt», dann Escape und Tab | Escape tut nichts; der Fokus bleibt hinter dem Dialog und wandert in die Seite dahinter. Die Behebung hat die Datei nicht geändert. | `src/features/workout/CameraCounter.tsx:647` |
| V2 | S2, Barriere | 102 | Abschlussblatt mit der Eingabetaste öffnen | Der Fokus geht nicht in das Blatt. Nicht gegen den alten Bau verglichen. | `src/features/workout/FinishSheet.tsx` |
| V3 | S3 | 104 Plan-Player | reine Ausdauereinheit | «Lauf starten» steht zweimal. Nicht gegen den alten Bau verglichen. | `src/features/plan/SessionPlayerScreen.tsx` |

## Trainingsansichten: nur Nebenbefunde (kein Urteil, keine Prüffälle)

- `/plan/start` ohne Plan: «… wähle unten einen Weg» steht unterhalb der Wege (`TrainingStartScreen.tsx`, Schlüssel `start.none`). S3.
- `/plan/frei` leer: «Zuletzt trainiert» zeigt nur Einheiten mit Sätzen. Eine eben gespeicherte Ausdauereinheit fehlt (`FreeTraining.tsx`, `FreeEmpty`). S2.
- Plandetail zeigt rohe Übungskennungen (`ProgramDetailScreen.tsx:123`). S2.
- `/plan/programme`: Vorlagenkarten ohne «Fachlich noch nicht geprüft», Bibliothekspläne und `/plan/vorlagen` mit; der Sammelhinweis oben steht (`ProgramLibraryScreen.tsx`). S3.
- Gesehen und in Ordnung: je eine Limettentaste auf `/plan` (mit und ohne Plan), `/plan/start`, `/plan/frei` leer; Prüfstand-Marke bei laufendem Plan auf `/plan` und `/plan/start`.

## Läufe

- `abnahme-design-2`, `uhrBeenden`, `playerTools`, `workout`: 34 grün.
- `setlog-buehne-fokus`, `vollbild`, `satzformen`, `satzOhneZahl`, `umbau-training`, `r12-ablauf-training`, `horizontal-overflow`, `touch-targets`: 83 grün.
- axe, hell und dunkel (gemischte und reine Ausdauereinheit, Uhr, Abschlussblatt, Trainer-Start; Satzerfassung Kniebeuge und Plan-Player nur dunkel): kein Verstoss.
- `abnahme-design-4`: 2 rot (N1, N2).
- `abnahme-methodenklassen`: auf Anweisung nicht gelaufen (abgebrochen).

## Urteil

| Ansicht | Urteil |
|---|---|
| 098 Trainer-Start | bestanden |
| 102 Uhr | bestanden mit Mängeln (N1, V2) |
| 104 Satzerfassung | bestanden mit Mängeln (N2, N3, N4, V1, V3) |

## Nicht geprüft

Teil B vollständig (Sprachen, axe, 200 %, Tastatur, verpasste/kommende Einheiten im Detail, Übungsdetails); für 098/102/104 in dieser Runde: Trainer-Start mit 0, 8, 60 Athleten, Tastaturreihenfolge, ohne Netz, hängendes Nachladen, Uhr und Trainer-Start bei 820 und 1440 px, Übungsname im Vollbild bei 200 %, `a11y-axe` als Datei, Firefox, WebKit, echte Geräte, Vorleser, Ton, Kamerazählung.
