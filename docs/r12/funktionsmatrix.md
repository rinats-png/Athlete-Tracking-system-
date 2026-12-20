# R12.1b – Funktionsmatrix

Ausgangspunkt ist die [R11-Matrix](../r11/funktionsmatrix.md): alle 190 Einträge, gleiche IDs, gleiche Zustandsdefinitionen, keine Umbenennung. Maschinenlesbar: [`funktionsmatrix.json`](funktionsmatrix.json).

Ein Eintrag steht auf **5**, wenn ein Prüffall in `tests/r12-ablauf-*.spec.ts` (oder ein früherer) den Ablauf über die Oberfläche durchläuft. Läuft er nur gegen einen **nachgebildeten** Server, bleibt es bei **4**. Zustand **6** wird nicht vergeben. Die Zustände 0–3 stammen aus R12.1a (`funktionen-0-3.md`) und wurden hier nicht neu bewertet.

## Zählung je Zustand

| Zustand | R11 | R12.1b |
|---|---|---|
| 0 | 6 | 4 |
| 1 | 1 | 1 |
| 2 | 3 | 3 |
| 3 | 2 | 2 |
| 4 | 62 | 39 |
| 5 | 116 | 141 |
| 6 | 0 | 0 |
| **Summe** | 190 | 190 |

Im Nutzerablauf geprüft (≥ 5): **141 von 190** (R11: 116). Echtgeräte-Abnahme: 0.

## Von 4 auf 5 gehoben (25)

| ID | Funktion | Prüffall |
|---|---|---|
| P06 | Körperzusammensetzung (Fettmasse, fettfreie Masse, BMI) ohne Schätzung | `r12-ablauf-profil.spec.ts › Gewicht und Körperfett im Profil eintragen → Fettmasse, fettfreie Masse, BMI; ohne Körperfett keine Schätzung; nach Neuladen unverändert` |
| P10 | Rollenwechsel Einzelmodus/Trainer im Profil | `r12-ablauf-profil.spec.ts › Wechsel im Profil: Athletenverwaltung erscheint, Messwerte bleiben, Rolle überlebt Neuladen, Rückwechsel behält den Bestand` |
| M24 | Ausrüstungsfilter im Katalog | `r12-ablauf-messen-auswerten.spec.ts › Ausrüstung wählen verengt den Katalog, die Auswahl überlebt das Neuladen, Zurücksetzen füllt ihn wieder` |
| E03 | Veränderung gegen den eigenen Messfehler (besser/schlechter/im Rauschen) | `r12-ablauf-messen-auswerten.spec.ts › eine Messreihe aufbauen: zuerst «Messfehler unbekannt», dann Veränderung im Rauschen, dann eine belegte Veränderung — im Ergebnis, im Verlauf und in der Analyse` |
| E11 | Datenlage und Abdeckung (Data Confidence, Kerntest-Abdeckung) | `r12-ablauf-messen-auswerten.spec.ts › Leistung: ohne Messung «unzureichend», mit gemessenen Tests wächst die Abdeckung, aber ohne drei belegte Achsen gibt es keine Zahl` |
| E13 | Ermüdungsresistenz aus Tests (frisch gegen ermüdet) | `r12-ablauf-belastung.spec.ts › Belastung ohne Test erklärt, welche Tests die Zahl liefern; mit einer Messreihe steht der Erhalt in Prozent und das Urteil gegen die eigene Streuung da` |
| E16 | Rang im Kader und Gruppenvergleich am Ergebnis (Trainer) | `r12-ablauf-trainer.spec.ts › drei Athleten anlegen und messen → Rang im Kader am Ergebnis, Trainer-Heute mit Teamstatus und Entwürfen, Athletenvergleich, Neuzugänge` |
| V02 | Verlauf je Test mit Zeiträumen und Entwicklung | `r12-ablauf-messen-auswerten.spec.ts › eine Messreihe aufbauen: zuerst «Messfehler unbekannt», dann Veränderung im Rauschen, dann eine belegte Veränderung — im Ergebnis, im Verlauf und in der Analyse` |
| V06 | Analyse: Stärken, Potenzial, Markierungen, Terminvergleich | `r12-ablauf-messen-auswerten.spec.ts › eine Messreihe aufbauen: zuerst «Messfehler unbekannt», dann Veränderung im Rauschen, dann eine belegte Veränderung — im Ergebnis, im Verlauf und in der Analyse` |
| V11 | Vollständiger Export (JSON) und Import des Bestands | `r12-ablauf-profil.spec.ts › exportieren → später weitergemessen → Export einlesen stellt den früheren Stand her; ungültige Dateien werden abgewiesen und lassen den Bestand unberührt` |
| V12 | Sicherungserinnerung | `r12-ablauf-profil.spec.ts › ab zehn ungesicherten Messungen erinnert das Profil; der Export nimmt die Erinnerung weg; neue Messungen davor lassen sie nicht sofort zurückkehren` |
| V13 | Übergabedatei eines Athleten (ausgeben, aufnehmen) | `r12-ablauf-profil.spec.ts › Athlet ausgeben, auf einem zweiten Gerät aufnehmen: Name und Messwerte kommen an, vorhandene Athleten bleiben; Fremddatei wird abgewiesen` |
| T17 | Übungsdetail (Varianten, Ersatz im gleichen Bewegungsmuster, Belastungshinweise) | `r12-ablauf-training.spec.ts › T17: Übung suchen, Detail öffnen, Ersatzübung wählen, zurück` |
| W07 | Workout-Zusammenfassung mit Vergleich zum letzten Mal | `r12-ablauf-training.spec.ts › W07: zweite freie Einheit vergleicht mit der ersten, Speicherung bleibt nach Neuladen` |
| D06 | Belastung 7/28/90 Tage, zwölf Wochen, Monotonie | `r12-ablauf-belastung.spec.ts › zehn Tage eintragen: Tageskontext bekommt eine Bandbreite und meldet einen abweichenden Tag; die Belastung rechnet Summen, Monotonie und Strain aus den Einheiten; alles überlebt das Neuladen` |
| D08 | Tageskontext gegen die eigene 28-Tage-Bandbreite | `r12-ablauf-belastung.spec.ts › zehn Tage eintragen: Tageskontext bekommt eine Bandbreite und meldet einen abweichenden Tag; die Belastung rechnet Summen, Monotonie und Strain aus den Einheiten; alles überlebt das Neuladen` |
| C01 | Trainer-Heute: Teamstatus, Priorität, Copilot-Entwürfe | `r12-ablauf-trainer.spec.ts › drei Athleten anlegen und messen → Rang im Kader am Ergebnis, Trainer-Heute mit Teamstatus und Entwürfen, Athletenvergleich, Neuzugänge` |
| C05 | Athletenvergleich | `r12-ablauf-trainer.spec.ts › drei Athleten anlegen und messen → Rang im Kader am Ergebnis, Trainer-Heute mit Teamstatus und Entwürfen, Athletenvergleich, Neuzugänge` |
| C10 | Trainingsschwerpunkte je Athlet | `r12-ablauf-trainer.spec.ts › Schwerpunkt setzen, in der Athletenliste wiederfinden, abschliessen, wieder öffnen, löschen` |
| S05 | Zweitschrift in IndexedDB, Wiederherstellung nach Speicherräumung | `r12-ablauf-profil.spec.ts › nach einer Räumung des Gerätespeichers kommt der Bestand aus der Zweitschrift zurück und das Profil sagt es` |
| E14 | Sportmodul: Kennzahlen der eigenen Sportart, Feldphysiologie | `r12-ablauf-rest.spec.ts › ohne Sportart führt der Weg ins Profil; mit Sportart stehen die Kennzahlen da, eine Messung zählt, Neuladen bleibt` |
| N03 | Energiebedarf (Grundumsatz, PAL, beobachteter Umsatz) | `r12-ablauf-rest.spec.ts › Profil und Gewicht ergeben den berechneten Umsatz; PAL bleibt nach Neuladen; Mahlzeit anlegen, abbrechen, ungültig, löschen` |
| N05 | Fuel-Kontext (Hitze, Kälte, Reise) und Kampfsport-Hinweise zur Gewichtsklasse | `r12-ablauf-rest.spec.ts › Marathon: Hitze ergänzt Hinweise, ohne die Spanne zu ändern; Judo: Gewichtsklasse und Turniertag; Sportwechsel bleibt nach Neuladen` |
| C18 | Höchstalter je Test für die Coach-Empfehlung | `r12-ablauf-rest.spec.ts › über Training → Plan wählen → berechnen: Standard und Wert je Test einstellen, Grenze, zurücksetzen, nach Neuladen erhalten` |
| X01 | Acht Sprachen (de, en, fr, es, nl, da, nb, sv) | `r12-ablauf-rest.spec.ts › Sprache im Profil wechseln: Oberfläche und Dokumentsprache folgen, nach Neuladen erhalten, Messdaten bleiben, zurück auf Deutsch` |

## Übernommen von R12.1a

- K03 2 → 4 (nur gegen nachgebildeten Server)
- N06 0 → 2 (menschliche Bestätigung offen)
- E12 1, Z03 3, Z04 3, Z05 0, Z06 2, R02 2, X06 0, X07 0 unverändert

## Von R12.12 übernommen

- **M25** Sprunghöhe per Kamera 0 → 4 (R12.12b: Speichern auf Tipp, Liste mit Löschen, Zustand unverändert 4): gebaut (`src/domain/jump.ts`, `/plan/sprung`), Einstieg im Plan über die Oberfläche geprüft (`jumpScreen.spec.ts`), Rechenweg in `jump.spec.ts`. Bewusst nicht 5: nur synthetisch geprüft (Stufe 3), nur in der Vorschau sichtbar, kein Vergleich gegen Kraftplatte oder Sprungmatte. Siehe [`sprungdiagnostik.md`](sprungdiagnostik.md).

## Von R12.5/R12.17 nachgeführt

- **W12** Kamera-Wiederholungszähler bleibt 4. Neu belegt:
  - Kameramodus: Qualitätsprüfung, adaptive Leistung, Skelett an `pose.ts`.
  - Echtgeräte-Prüfmodus (`/profil/pruefmodus`).
  - Satzzusammenfassung.
  - Prüffälle: `cameraModeFake`, `cameraPersonFake`, `deviceCheckCamera`, `poseLag`, `feedbackUi`.

  Bewusst nicht 5: Die künstliche Kamera zeigt keine Person, und auf dem Telefon ist noch nicht gemessen. Siehe
  [`echtgeraete-pruefmodus.md`](echtgeraete-pruefmodus.md).

## Von R12.18 nachgeführt (unabhängige Prüfung)

- **W12** bleibt 4. Beschreibung berichtigt: 24 Übungsregeln (vorher «20»). Neue Lücken: schräge Aufstellung ohne
  Tiefe ([`validierung.md`](validierung.md) §8.8), Skelettmodul R12.4 nicht in der Kamerakette. Der Prüfmodus
  zählte bis R12.18 mit der geschätzten Tiefe, die App ohne; seither zählen beide gleich.
- Spalte «Prüffall» oben: Bei E03, V11, V12 und D06 stand ein Nebenfall (z. B. «Alle Daten löschen» bei V11). Jetzt
  steht der Ablauf, der die Funktion trägt; die vollständige Liste steht unverändert in `funktionsmatrix.json`.
  Zustände unverändert.

## Mit Prüffall, aber bei 4 geblieben

- **K05** Konto löschen: Ablauf nur gegen nachgebildete Funktion `delete-account` (`r12-ablauf-profil.spec.ts`).
- **E05** Performance Score: nur der Zweig «unter drei Achsen keine Zahl» über die Oberfläche; der positive Zweig ist ohne Referenzen der Kohorte «Bevölkerung» nicht erreichbar.
- **C11** Teamsignale: Neuzugänge belegt, «Muster im Team» (ab vier Athleten) nicht.

## Bei 4 geblieben, kein Ablauf-Prüffall in diesem Paket

- Echtgerät nötig: M18, M19, W10–W13, A01, A02, G03–G05, U01, U02, S06.
- Nachgebildeter Server, externe Freigabe oder Dienst: K01, K03, K05, H06, T11, T18, T19, S01–S03, R04, X08.
- Bezahlweg aus (`VITE_BILLING`): C16, C17, Z02.
- Nur Vorschau, Regel fachlich ungeprüft: T21, T22.
- Nachtrag, bewusst bei 4: N02 (nur nachgebildete Open-Food-Facts-Antworten), C12 (zwei echte Konten am Server nötig), C14 (Push-Zustellung am Gerät), S07 (Service-Worker-Update braucht zwei Baufassungen), R05 (Fehlerversand an Server «track», nur nachgebildet).

## Gefundener und behobener Fehler

Tagebuch speicherte Schlaf über 24 h und Gewicht über 400 kg ungeprüft (`src/features/diary/DiaryScreen.tsx`, `rangedPatch`); Regressionstest in `r12-ablauf-belastung.spec.ts`.
