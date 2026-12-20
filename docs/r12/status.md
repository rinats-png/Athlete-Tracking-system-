# R12 – Status

Zweig `kydon-redesign`. Auftrag: technische Produktfertigstellung, Bewegungsanalyse und Leistungsdiagnostik.
Betreiberentscheidungen A1–A18 zurückgestellt. Kein Merge, kein Deployment, keine Servermigration,
keine Bildcredits, kein Supabase-Schreibzugriff.

Entwicklungsstufen Kamera/Analyse: 0 Konzept · 1 Algorithmus vorbereitet · 2 Implementiert ·
3 Synthetisch geprüft · 4 Reale Aufnahmen · 5 Referenzmessung · 6 Echtgerät unter Zielbedingungen.

| Paket | Inhalt | Welle | Stand | Bericht |
|---|---|---|---|---|
| R12.0 | Abschluss R11, Prüfkonfiguration, Breitenprüfung | 0 | erledigt (a8fea3e, 19bab26, 6a718b0) | `status.md` |
| R12.1a | Funktionen Zustand 0–3 | 1 | erledigt: K03 2→4, N06 0→2, E12/Z03/Z04 begründet unverändert (s. `funktionen-0-3.md`) | `funktionsmatrix.md` |
| R12.1b | Nutzerabläufe für 62 Funktionen in Zustand 4 | 1 | erledigt: 25 Funktionen 4→5 (Matrix 5: 141); N02, C12, C14, S07, R05 begründet bei 4 | `funktionsmatrix.md` |
| R12.2 | Übungsspezifische Bewegungsmodelle | 1 | Stufe 3 erledigt; R12.2b (d4bca57): Befunde R12.3 behoben, Ansicht je Bild (mit Tiefe nur im Prüfstand, die App zählt ohne), schräge Aufstellung je Modell, Seitenbindung; nach R12.18 wie die App gerechnet: eigene Regel 99,6 % (466/468), schräg 24 % | `bewegungsmodelle.md` |
| R12.3 | Negativprüfung, Verwechslungsmatrix | 1 | erledigt (Stufe 3), über R12.2b zusammengeführt: step_up×lunge grün; Matrix nach R12.18 ohne Tiefe wie die App neu gerechnet (`validierung.md` §8.8) | `verwechslungsmatrix.json`, `validierung.md` |
| R12.4 | Skelett- und Gelenkerkennung | 1 | Stufe 3 erledigt (`src/domain/skeleton`, 83 Fälle); in der App nicht eingebunden (nur der Adapter `skeletonFrame` in pose.ts, ungenutzt; R12.18) | `kamera-architektur.md` |
| R12.5 + R12.17 | Kameramodus, Echtgeräte-Prüfmodus | 1 | Stufe 3 erledigt (d61bb65): Prüfmodus `/profil/pruefmodus`, Kameramodus, adaptive Leistung, Adapter zum Skelettmodul (nicht eingebunden); Messung am Pixel offen (Zugang A/B/C) | `kamera-architektur.md`, `echtgeraete-pruefmodus.md` |
| R12.6 + R12.7 | Biomechanik, Kalibrierung | 2 | Stufe 3 erledigt: 36 Merkmale mit Quelle, Frontzählung, Kalibrierung (Oberfläche Stufe 2, dauerhaft über R12.9); Sammler im Zähler verdrahtet (Frontzählung nicht) | `biomechanik.md`, `kalibrierung.md` |
| R12.8 | Technikfeedback | 2 | erledigt: Engine Stufe 3, Überlagerung und Satzzusammenfassung Stufe 2; Verlauf (R12.9), Zusatzlast und Merkmale (R12.6) in der Zusammenfassung verdrahtet | `technikfeedback.md` |
| R12.9 | Bewegungsdaten | 2 | Stufe 3 erledigt: Schema 49, `MotionSetSummaryV1` am Trainingssatz, Verlauf im Trainingslog, frühere Sätze ans Feedback verdrahtet | `bewegungsdaten.md` |
| R12.10 | Laufanalyse | 1 | Stufe 3 erledigt: Zeitbasis, Perspektive, Winkel, Seiten, Ermüdung, Band aus 24 Läufen; A01 bleibt 4 | `laufanalyse.md` |
| R12.11 | Hantelanalyse, VBT | 1 | Stufe 3 erledigt: keine interpolierten m/s, Scheibenwahl, Verwechslungsschutz, Prüfstand; A02 bleibt 4 | `hantelanalyse.md` |
| R12.12 | Sprungdiagnostik | 1 | Stufe 3 erledigt, nur Vorschau (`/plan/sprung`); M25 0→4; Speichern (R12.12b, Art `jump`) erledigt | `sprungdiagnostik.md` |
| R12.13 + R12.14 | Technologien, Referenzdatensätze | 1 | Stufe 0 erledigt (002c842 → c94b054); Freigaben F1–F4, K2, D1–D5 offen | `technologievergleich.md`, `referenzdatensaetze.md` |
| R12.15 | Sportwissenschaft, Abnahmemappe | 1 | erledigt: 139 Prüfbögen (31 P1), Entscheidungen offen | `sportwissenschaft.md` |
| R12.16 | Leistung, Speicherlecks | 3 | Teil 1 (b4ccc1f) und Teil 2 (38ea5cd) erledigt: Erkennung ohne Reste, Kamera-Lecks, Sichtbarkeit für den Zähler, Akku/Wärme im Prüfmodus; CSP `media-src blob:` nachgezogen (Videoanalyse war im Betrieb gesperrt); Telefonmessung offen | `performance.md` |
| R12.18 | Unabhängige Abschlussprüfung | 3 | erledigt (ce2298d): 4 Befunde behoben (Prüfstand/Prüfmodus ohne Tiefe wie die App, «−-» im Tempo, Verlauf und Kalibrierung je Ansicht); keine Herabstufung | `abschlusspruefung.md`, `abschlussbericht.md` |

## Verlauf
- R12.0: Prüfkonfiguration vereinheitlicht (`KYDON_DIST`, `KYDON_PORT`, `KYDON_NO_SERVER`, `scripts/pruefbau.sh`);
  der Service-Worker-Prüffall liest den geprüften Bau statt eines liegengebliebenen `dist`.
- R11 abgeschlossen (0f588f4): Volllauf 6 869 / 6 912 bestanden. Die 3 Fehlschläge kamen vom Service-Worker-Prüfaufbau,
  die Ursache ist behoben. 40 Fälle sind bedingt übersprungen, alle schon vor R11.
- R12.0 Breitenprüfung: Die 82 Meldungen waren Fehlalarme. Die Abtastung maß bei `<label for>` nur das Label, nicht das
  44 px hohe Feld; das ist korrigiert. Echte Befunde: Quellenlinks in Fuel waren 14 px hoch, jetzt ≥ 24 px, mit Prüffall.
- R12.0 Querformat: Die Vollbild-Bühnen sind quer bewusst ein Blickmodus («nur Phase und Zahl»). Die 5 Abläufe prüfen
  quer jetzt, dass die Bedienelemente ausgeblendet sind, und bedienen dann hochkant (`querBlickDannHochkant`).
  Quer fehlen weiterhin: Pause ±15 s, Gewicht/Wdh verstellen, Satzkarte, Runde überspringen, Pace/Strecke wechseln,
  Beenden (Halten), Puls. Das bleibt Entscheidung A18.

- R12.0 Breitenprüfung erneut, mit korrigierter Abtastung (`design/redesign/r12/ux/breiten.json`): 792 Ansichten,
  **0** Bedienflächen unter 24 px, kein Überlauf, nichts abgeschnitten. Übrig waren 2 Konsolenmeldungen
  (`/ernaehrung` 1280 px, `/plan/heute` 1440 px): ein nachgeladenes Teilpaket kam nicht an (`ERR_ABORTED`), und
  React Router zeigte seine englische Entwicklerseite. Das Abbrechen selbst ist ein Zeitproblem der Abtastung
  (450 ms je Ansicht bei voller Last), nicht nachstellbar; die fehlende Fehleransicht ist echt. Behoben mit
  `src/routes/RouteError.tsx`:
  - Teilpaket fehlt mit Netz: einmal selbst neu laden, mit Sitzungssperre gegen eine Schleife.
  - Teilpaket fehlt ohne Netz: Hinweis, dass der Bereich einmal eine Verbindung braucht.
  - Jeder andere Fehler: Hinweis, dass gespeicherte Daten erhalten bleiben.
  - Kopf und Navigation bleiben stehen. Texte in 8 Sprachen.
  - Prüffall `tests/routeError.spec.ts`.
- R12.0 Doku-Abgleich: Alle Dateiverweise in `docs/*.md`, `README.md` und `CLAUDE.md` gegen den Bestand geprüft. Vier
  veraltete Verweise und die Schemaversion in der Architekturskizze (v26 → v48) korrigiert (19bab26).
- R12.0 Prüffall «Abgleich in zwei Tabs» (`tests/r11-integritaet.spec.ts`) schlug unter Last 1 von 3 fehl:
  3 Lesezugriffe während der Sperre. Ursache lag im Prüfaufbau: Er wartete nur darauf, dass irgendjemand die
  Sperre hielt. Das konnte noch der Eröffnungsabgleich von Tab 2 sein. Jetzt wartet der Fall, bis Tab 1 die Sperre
  hält; die Zusicherung bleibt unverändert. 8 von 8 Läufen grün bei Last 22. Die Meldung nennt jetzt die
  unerwarteten Anfragen.
- R12.1a zusammengeführt:
  - K03: Passwort-Mail meldet ehrlich «keine Adresse / offline / zu viele Anfragen».
  - Z03: Netzfehler an der Kasse heißt «keine Verbindung».
  - Z04: Gründerpreis nur mit eingeschaltetem Bezahlweg.
  - N06: USDA-Vorschläge erzeugt, eine menschliche Bestätigung steht aus; BLS-Lizenzangabe berichtigt (CC BY 4.0, nicht eingebunden).
  - E12: Kohortenregeln als reine Fachlogik, nicht eingebunden.
  - Prüfung: 141 Fälle grün, die Konto-Fälle 23 grün. Vom Koordinator nachgezogen: `deleteAccount` meldet ohne Netz «Keine
    Verbindung» statt «fehlgeschlagen» (gleiches Muster wie die Kasse), mit Prüffall.
  - Hinweise zu A1 (nicht geändert): Leere optionale Impressumzeilen stehen in Warnfarbe da, `OPERATOR.dataContact`
    wird nirgends angezeigt.
- R12.1b zusammengeführt: 21 neue Ablauf-Prüffälle (Navigation, Eingabe, Neuladen, Ändern, ungültige Eingabe, Abbruch,
  Löschen). Behoben: Das Tagebuch speicherte Schlaf über 24 h und Gewicht über 400 kg, obwohl die Felder die Grenzen
  nannten; das Schema hätte die Werte beim Abgleich abgelehnt. Matrix `funktionsmatrix.json`: 0: 5, 1: 1, 2: 3, 3: 2,
  4: 43, 5: 136. Offen, aber machbar: E14, N02, N03, N05, C12, C14, C18, S07, R05, X01.
- Vom Koordinator nachgezogen:
  - Tageskontext zeigte «−14,0 σ», wenn die eigene Streuung null war; gerechnet wurde mit der Untergrenze. Die Einordnung
    bleibt, die σ-Zahl erscheint nur noch bei echter Streuung (`scaleFloored`, mit Prüffall).
  - Der Ablauf-Helfer wartete nach «Heute» nicht auf den Reiterwechsel. Die Leiste verwarf dann den Tipp auf «Profil»
    (Tablet-Aussetzer).
- R12.4 zusammengeführt: Skelettmodul in `src/domain/skeleton`:
  - 33 Punkte, 2D/3D-Winkel mit Herkunft, Güte aus visibility und presence;
  - One-Euro live, nullphasiger Butterworth für Dateien;
  - Plausibilität, Seitentausch, Personenwechsel, Tracker mit getrennten Mess- und Anzeigewerten;
  - kameranahe Seite; Knöchelwinkel nicht zur Bewertung.
  - 83 Fälle, nur synthetisch geprüft (Stufe 3). Die Anbindung an `pose.ts` ist an R12.5/R12.17 übergeben.
- R12.15 zusammengeführt:
  - Quellen geprüft: 56 DOIs im Bestand, 58 neue Kandidaten.
  - 13 fehlerhafte Quellenangaben an 21 Stellen berichtigt.
  - 15 von 18 Regeln ohne Quelle tragen jetzt geprüfte Quellen (nur Abstracts gelesen, `fulltext_checked: false`).
  - Beobachteter Energieumsatz: Die Gewichtsänderung wurde über 28 statt 21 Tage verteilt, Defizit und Überschuss waren
    damit um ein Viertel zu klein (algorithmVersion 1.1.0).
  - Laktatschwelle: wird jetzt in Stufenfolge gelesen statt nach Laktat sortiert.
  - Abnahmemappe `docs/r12/abnahmemappe/` mit 139 Bögen; keine Entscheidung eingetragen.
  - Alle 37 Regeln bleiben `DRAFT_UNREVIEWED`.
- Vom Koordinator nachgezogen (Regel 6, Bogen M1): Das Plandetail zeigte bei 10 Seed-Tests einen «typischen Messfehler
  (Literatur)» mit Hopkins 2000 als Quelle, die diese Werte nicht enthält. Bis zur Entscheidung ausgeblendet
  (Seed-Korrekturen 28–37, jetzt auch für Tests); mit Prüffall.
- R12.12 zusammengeführt (550c0a6): Sprungdiagnostik per Kamera für CMJ, SJ, DJ, RJ und Einzelsprünge, nur in der
  Vorschau und als «nicht validiert» gekennzeichnet. Absprung und Landung tragen ein Unsicherheitsband; ist die Zeitbasis
  zu grob, hält die Seite die Werte zurück und bietet die Handmarkierung Bild für Bild an. Kein Modell wird beim Öffnen
  geladen. 30 Rechenfälle und 2 Oberflächenfälle grün. Das Monte-Carlo-Skript liegt jetzt unter
  `scripts/r12/jumpMonteCarlo.ts`. Offen: Ab 3 px Rauschen ist die Flugzeit systematisch verschoben (`kinkFit` in
  `src/domain/jump.ts`). Die Glättung im Videomodus von `src/lib/pose.ts` ist ungeprüft. Die Speicherung gehört zu
  R12.9. Funktionsmatrix: M25 0 → 4, bewusst nicht 5, solange nur synthetisch geprüft.
- R12.1b Nachtrag zusammengeführt (a6231c1): E14 Sportmodul, N03 Energiebedarf, N05 Fuel, C18 Höchstalter und
  X01 Sprachen laufen jetzt als Nutzerablauf (`tests/r12-ablauf-rest.spec.ts`), 10/10 auf Telefon und Tablet.
  N02, C12, C14, S07 und R05 bleiben bei 4: Sie brauchen Netz, zwei echte Konten, ein Push-Gerät, zwei Baufassungen
  oder den Server «track».
- R12.2 zusammengeführt: Ursache der Fehlzählungen war der generische Rückfall auf ein Ein-Winkel-Muster
  (`patternForExercise` → `patternRule`). Jetzt hat jede der 24 Regeln ein eigenes Bewegungsmodell
  (`src/domain/motionModels`) aus Ausgangsstellung, Umkehrpunkt, Merkmalen, Ansicht und Sichtbarkeit. Urteile:
  zählt, passt nicht (mit Merkmal) oder nicht bewertbar. Fünf Bizepscurls ergeben unter allen fünf betroffenen
  Übungen 0 statt 5. Der Strecksprung zählt das Abfangen nicht mehr mit. 9 Übungen sind mit Grund ungeeignet.
  Die 420 Bestandsläufe aus R11 bleiben grün. Neu: 69 Fälle in `tests/motionModels.spec.ts`. Bekannte Verwechslungen
  (Klimmzug/Latzug, Kniebeuge/Ausfallschritt, Schulterdrücken/Push Press/Split Jerk, Seitheben/Hampelmann) sind in
  `bewegungsmodelle.md` benannt. Drei Pflichtmerkmale würden Bestandsprüffälle ändern und brauchen eine Entscheidung.
  Eine Erwartung wurde angepasst: Der Step-up zählt nicht mehr generisch als Kniebeuge (`toBeNull`), weil die generische
  Regel abgeschafft ist.
- Welle 2 gestartet. Gemeinsamer Vertrag zuerst festgelegt (`src/domain/biomech/types.ts`, ba17d74): Messwert je
  Wiederholung mit Unsicherheit und Qualität (`FeatureValue`, `RepFeatures`), beobachtete Abweichung gegen eine eigene
  Referenz (`Observation`), Kalibrierungsformat (`CalibrationRecordV1`). Nur R12.9 ändert `schema.ts`; Kalibrierung
  und Feedback halten bis zur Zusammenführung nur im Speicher, die Verdrahtung macht der Koordinator.
- Beobachtung aus R12.1b behoben: Ein Tipp auf den aktiven Reiter der unteren Leiste tat nichts. Jetzt führt er wie die
  Kopfzeile zur Startseite des Bereichs (etwa von `/tagebuch` zu `/profil`); auf der Startseite scrollt er nach oben
  (ohne Gleiten bei «Bewegung reduzieren»). Prüffall in `tests/navigation.spec.ts`. Offen bleibt die zweite
  Beobachtung: Nach «Alle Daten löschen» ist der Import erst nach dem Onboarding erreichbar.
- R12.11 zusammengeführt (4d61e61). Behoben sind die R11-Befunde O1 und O3:
  - O1: Bei zu geringer Erkennung zeigt die Hantelanalyse keine interpolierte Geschwindigkeit mehr, sondern «nicht bestimmbar» mit Grund.
  - O3: Eine abgebrochene Auswertung ist jetzt als «unterbrochen» gekennzeichnet.

  Neu:
  - Scheibenerkennung mit Kandidaten zur Handauswahl.
  - Schutz vor verwechselten Scheiben.
  - Perspektivkorrektur aus der Ovalität.
  - Phasen und Geschwindigkeitsminimum, nur als Beobachtung.
  - Prüfstand gegen einen Linearwegaufnehmer, bereit für Stufe 5.

  Absolute m/s gibt es nur ab Stufe 5 mit fachlicher Prüfung, eine Lastempfehlung nie. Die Validierungsangabe hat jetzt
  die Pflichtangabe der Entwicklungsstufe; der Sprungeintrag ist nachgetragen (Stufe 3, 896bd5b).
- R12.10 zusammengeführt (27fbb08). Die Laufanalyse aus Video hat jetzt:
  - eine eigene Zeitbasis: wirksame Bildrate, Lücken, Zeitlupe aus der Datei oder der Nutzerangabe;
  - eine Perspektivenerkennung;
  - Winkel über den Schrittzyklus mit Diagramm;
  - eine Kette von vorn: Becken;
  - Seitenunterschied und Variabilität mit Messgrenze sowie einen Ermüdungsvergleich der Hälften.

  Jede Kennzahl ohne Grundlage zeigt «nicht bestimmbar» mit Grund. Gefunden und behoben: Das Fehlerband aus dem
  95. Perzentil von 8 Läufen deckte nur etwa 85 % ab. Jetzt gilt eine Rangschranke über 24 Läufe, die 96 % abdeckt.
  Bleibt offen: 2 % Fehlalarme beim Seitenunterschied (Verschiebung des Aufsatzes bis 19 ms) und die Rechenzeit des Bandes auf
  dem Telefon.
- Prüfkonfiguration (45f4836): Mit `KYDON_NO_SERVER=1` zeigt die Adresse auf einen gesperrten Port. Ein Seiten-Prüffall
  scheitert damit sichtbar und prüft nicht mehr still gegen einen fremden Server auf 4173.
- R12.3 fertig (nicht direkt zusammengeführt, weil ein neuer Negativfall rot ist). Der Generator erzeugt künstliche
  Bewegungen mit 4 Körperbauten, 28 Übungen, 13 Störungen sowie 5 Ansichten und Bildraten von 10 bis 60 B/s.
  Dazu kommen der Validierungsrahmen `src/domain/motionValidation.ts` und das Importformat `kydon.bewegung.v1`
  für den Prüfmodus. Vorher/nachher bei gleichen Bewegungen (R11 → R12.2):
  - fremde Zellen mit Quote ≥ 50 %: 239 → 14;
  - Zufallsbewegungen: 74,2 → 1,5 Zählungen;
  - Genauigkeit in der eigenen Regel: 82 → 97 %.

  Die Trefferquote fällt von 85 auf 45 %, fast nur, weil Zyklen in ungeeigneter Ansicht jetzt «nicht bewertbar»
  sind. Neu befundet:
  - Schräg 45° gilt als frontal.
  - Kettlebell Swing: 0/48 gezählt.
  - Strecksprung zählt Landungen.
  - Latzug zählt Drückübungen.
  - KB Clean & Press übersieht still.
  - step_up zählt unter lunge (Negativfall rot).

  Diese Befunde gehen als R12.2b an die Bewegungsmodelle zurück. R12.2b führt R12.3 mit zusammen und rechnet die
  Matrix neu.
- R12.8 zusammengeführt (f6583e1). Die Feedback-Engine (`src/domain/feedback`, rein) arbeitet mit einem Hinweiskatalog
  in drei Arten:
  - Aufnahme: Licht, Ansicht, Sichtbarkeit.
  - Beobachtung gegen Satzbeginn oder frühere Einheit: Umfang, Tempo, Seiten.
  - Technikurteil: nur aus einem Kriterium mit Quelle, sonst nur in der Vorschau.

  Die Planung ist deterministisch und berücksichtigt Mindestqualität, die Bedingung «über dem Messfehler», die
  Bestätigung über mehrere Wiederholungen, Ruhezeit, Konfliktgruppen und Stille bei schweren Übungen. In der Kamera
  gibt es eine Überlagerung (Gelenke nach Erkennungsqualität, Bewegungsspur, Winkel nur auf Wunsch) und eine
  Satzzusammenfassung. Ton und Sprache sind von Haus aus aus. Gefunden und behoben: «langsamer» kam schon, wenn nur
  der Umfang kleiner wurde. Offen:
  - Merkmale aus R12.6 und frühere Sätze aus R12.9 anschließen (Koordinator).
  - Das Gewicht kommt nicht im Zähler an.
  - Die Pausenuhr startet erst mit «Übernehmen».
  - Die Kriterienansage der Tiefe läuft noch an der Engine vorbei (an den Kamera-Agenten weitergegeben).
- R12.17 + R12.5 zusammengeführt (d61bb65, ohne Konflikte). Echtgeräte-Prüfmodus unter Profil → «Echtgeräte-Prüfmodus
  (Entwicklung)» bzw. `/profil/pruefmodus`:
  - Übung wählen, Soll-Wiederholungen ausführen, Referenz von Hand eintragen.
  - Abgelegt werden Kamerazahl, Fehlzählung, Bildrate, Rechenzeit, Spurverluste, Gerätedaten.
  - Export als JSON und CSV, ohne Umbau im Validierungsrahmen von R12.3 lesbar.
  - Dazu Messlauf (Rechenzeit je Modell und Auflösung) und Ruhemessung (Rauschen bei stillstehender Person).

  Kameramodus: Qualitätsprüfung (Licht, Neigung, Abstand, Sichtbarkeit), adaptive Leistung (Auflösung und Bildrate
  nach gemessener Rechenzeit), Verzögerungsmessung. `pose.ts` liefert jetzt Zeitstempel, Seitenverhältnis, Tiefe,
  Präsenz und Weltkoordinaten (`detectPose`) und einen Adapter zum Skelettmodul aus R12.4. Nachtrag R12.18: Der
  Zähler bekommt weiter nur x, y und Sichtbarkeit (`detect`), der Adapter wird nirgends aufgerufen.

  Gefunden und behoben:
  - tasks-vision meldete Nutzungsdaten an `odml.pa.googleapis.com`. Jetzt abgeschaltet (`silenceUsageLog`,
    `pose.ts`); die Produktions-CSP hatte es ohnehin blockiert.
  - Die Neigungswarnung kam falsch herum (`quality.ts`).
  - Die Satzzusammenfassung nannte nach einer Handkorrektur (±) die alte Zahl, der Knopf die neue. Jetzt stehen
    beide da («Kamera: 0 gezählt · von Hand auf 1 geändert»), in 8 Sprachen, mit Prüffall.

  Alles Stufe 3; auf einem echten Telefon ist nichts gemessen. Prüfläufe nach dem Merge: 251 Fachlogikfälle und
  69 Oberflächenfälle grün.
- R12.9 zusammengeführt (Schema 49). Je Kamerasatz eine `MotionSetSummaryV1` am Trainingssatz:
  - je Wiederholung Zeiten, Phasen, Umfang, Qualität;
  - je Satz Mittel, Streuung, Tempoverlust mit Band, Hälftenvergleich, nicht gezählte Zyklen;
  - nicht gemessen ist `null`, nie 0.

  Dazu Kalibrierungen, Art `jump`, `gait.pro` und Hantel-Einzelwerte, alles additiv. Die Migration 48→49 setzt nur
  `calibrations: []`. Die Grenzen im Gerätespeicher schützen die Abgleichszeile. Eine Verlaufsansicht im
  Trainingslog vergleicht nur Gleiches und ordnet nur gegen den Messfehler ein.

  Konflikte gelöst:
  - `CameraCounter`-Importe.
  - Sprachdateien per Schlüssel-Dreiwegevergleich, 0 echte Konflikte.

  Befund beim Merge: R12.5 lädt «lite» oder «full», R12.9 schrieb fest «lite» an jeden Satz. Behoben:
  `POSE_MODEL_IDS`/`poseModelId` mit beiden Prüfsummen, am Satz steht das geladene Modell; der Prüffall vergleicht
  beide Dateien.

  Verdrahtet:
  - frühere Sätze (Trainingslog und laufende Einheit) als Verlauf in die Satzzusammenfassung, nur gleiches Modell;
  - Zusatzlast an Zähler und Überlagerung (`setStrain`).

  Prüffälle zum Erkennen des Körpers warten jetzt bis 30 s statt 5 s. Unter Last (Last ~7 auf 4 Kernen) kam die
  erste Erkennung später; alleine waren sie grün (2/2). Prüfläufe:
  - 208 + 1 nach dem Merge; der rote Fall war der Modellbefund.
  - Danach 52 Fachlogik- und 63 + 1 Oberflächenfälle grün; die Ausnahme war der Lastfall, alleine grün.
- R12.6 + R12.7 zusammengeführt. `src/domain/biomech` (rein) liefert:
  - 36 Merkmale, alle Stufe 3, mit Ansicht, Formel, Voraussetzungen, Fehlerquellen, Grenzen und Unsicherheit u
    (Rauschen, Bildrate, Ansichtsfehler). 36 Quellen, in PubMed geprüft.
  - Beobachtungen gegen Satzbeginn, frühere Einheit oder Kalibrierung, nur über der Unsicherheit beider Seiten.
  - Eine Frontzählung für Kniebeuge und Ausfallschritt.
  - Kalibrierung mit 7 Qualitätsproblemen; die Rohwerte bleiben, abgeleitet werden `.rel`/`.cal`.

  Bildschirm `/plan/kamera/kalibrierung`: freiwillig, überspringbar, Verweis im Schnellstart. Konflikte gelöst:
  `CameraStartScreen` (Kalibrierungslink neben der neuen `CameraExerciseList`), Sprachdateien ohne echte
  Konflikte. Prüfläufe nach dem Merge: 189 grün.

  Verdrahtet: Die Kalibrierung liegt jetzt dauerhaft in der R12.9-Ablage (`useCalibrations`, je Ansicht die jüngste,
  höchstens drei), die Übergangsablage im Arbeitsspeicher ist entfernt. Ihr Prüffall prüft dieselbe Regel über die
  Ablage; neu ist ein Oberflächenfall mit Neuladen und Löschen.

  Offen:
  - Sammler und Beobachtungen im Zähler (`CameraCounter` → R12.8-Familien).
  - Lagen aus Punkten verschiedener Tiefe weichen bis 12 % ab, nicht in u.
  - Strecksprung: 5 von 108 Winkeln knapp außerhalb u.
- Sammler im Kamerazähler verdrahtet (Koordinator). Ablauf in `CameraCounter`:
  - Je Zählbild läuft der Sammler mit der gespeicherten Kalibrierung.
  - Am Satzende gehen Beobachtungen gegen den Satzbeginn, Merkmale und `FEATURE_FAMILIES` an die Zusammenfassung
    (R12.8); die Merkmale stehen außerdem in den Bewegungsdaten (R12.9).
  - Fehler im Sammler halten den Zähler nie an.

  Neuer Prüffall `biomechWiring.spec.ts`, derselbe Ablauf wie im Zähler:
  - Die echten R12.6-Ausgaben erfüllen den R12.8-Vertrag (0 Vertragsfehler).
  - Ermüdung ergibt «Umfang kleiner» aus einem Merkmal der Familie «rom».
  - Gleiche Wiederholungen ergeben keinen Hinweis.

  Lauf: 213 grün (Biomechanik, Feedback, Bewegungsdaten, Kamera, Prüfmodus, Kalibrierung). Offen:
  - Frontzählung, weil sie die angezeigte Zahl ändern würde (R12.2).
  - Merkmale im laufenden Satz (Überlagerung).
  - Leistungsmessung des Sammlers auf dem Telefon (R12.16 Teil 2).

- R12.16 Teil 1 zusammengeführt (b4ccc1f), Prüffall-Detektor um den R12.5-Vertrag ergänzt. Behoben sind 7 Fehler:
  - kritisch: Die zweite Lauf- oder Sprunganalyse einer Sitzung endete immer mit «Video nicht lesbar», weil der
    Video-Detektor über Videos hinweg steigende Zeitstempel verlangt;
  - Lecks beim Verlassen und Abbrechen.
  Das Startpaket ist gegenüber R11 unverändert. Bericht: `performance.md`.
- R12.12b zusammengeführt (1bd4b38): Die Sprungauswertung wird auf Tipp gespeichert (Art `jump`):
  - zurückgehaltene Werte als `null` mit Grund;
  - Liste mit Löschen;
  - Datenschutzhinweis berichtigt.
  M25 bleibt 4.
- Start ohne Bewegungsmodelle (0c82900): Der Gerätespeicher holte sich eine einzige Zahl aus dem Hinweiskatalog und
  zog damit `motionModels/evaluate` und `signals` statisch in den Start. Gefunden hat das der R12.16-Prüffall «lädt
  nicht mit dem Start». Die Zahl steht jetzt in `src/domain/feedback/quality.ts`.
- R12.2b mit R12.3 zusammengeführt (d4bca57):
  - Die Befunde der Negativprüfung sind behoben, step_up×lunge ist grün.
  - Neue Matrix: eigene Regel 100 %, fremde Zellen mit Zählung 58 → 45, davon ≥ 90 % 4 → 0.
  Koordinator:
  - Ansicht «schräg» in Schema 49 aufgenommen (vorher Quarantäne); Erweiterung innerhalb der unveröffentlichten
    Version, main steht auf 42.
  - Der Feedback-Verlauf vergleicht nur gleiche Ansicht.
  - Biomechanik-Fall «schräg 30°» vom Zähler entkoppelt (wie der Klimmzug-Fall). Dazu ein eigener Fall für das neue
    Zählverhalten: Ohne Tiefe sperrt der Zwischenbereich 0,3–0,5 jetzt («schräg» statt «unklar»), die Kniebeuge
    zählt 30° neben seitlich nicht mehr. Das ist eine Produktentscheidung in `docs/offen.md`.
  Läufe: Fachlogik 325 + 65 grün; Oberfläche (Kamera, Prüfmodus, Training, Feedback, Schema 49, Lecks, Sprung)
  93 grün.
- R12.18 zusammengeführt (ce2298d). Die unabhängige Prüfung hat 4 Fehler bestätigt und mit Gegenprobe behoben:
  - A (hoch): Prüfstand und Prüfmodus zählten mit Tiefe, die App ohne. Die Matrix aus R12.2b/R12.3 galt damit für
    einen Zähler, den die App nicht hat. Jetzt `appLandmarks`; Matrix wie die App neu gerechnet (eigene Regel
    99,6 %, schräg 24 %, Kamera von oben 63 %).
  - B (mittel): Ein schneller werdender Satz zeigte «Tempoverlust … −-25 %»; jetzt Zuwachs mit eigenem Text.
  - C (mittel): Der Trainingsverlauf verglich verschiedene Ansichten (Schlüssel ohne Ansicht).
  - D (mittel, latent): Die Umfangs-Kalibrierung nahm eine andere Ansicht.
  Gemeldet und offen: Skelettmodul in der App nicht eingebunden; Sichtbarkeit `undefined` aus `detect` gilt im
  Zähler als sicher (pose.ts, R12.16 Teil 2); Referenzwiederholungen der Kalibrierung ohne Oberfläche; «Tempoverlust»
  aus Winkelgeschwindigkeit vermengt Umfang und Tempo. Koordinator: dieselbe «−-»-Art bei den Kampfsport-Runden
  (`sportAnalysis.combat.decayUp`, 8 Sprachen, Prüffall in `raceSim.spec.ts`) behoben.
- R12.16 Teil 2 zusammengeführt (38ea5cd): Leck Nr. 8 (Modell doppelt geholt, zwei Instanzen) behoben, Kamera-Bildrückruf
  abgemeldet, Merkmale nach Kamerawechsel richtig zugeordnet, fehlende Sichtbarkeit gilt als 0. Neuer Befund T2-3: die
  Inhaltsrichtlinie (`public/_headers`) hatte kein `media-src`, Videos als `blob:` öffneten im Betrieb nicht. Nachgezogen:
  `media-src 'self' blob:` mit Prüffall in `tests/security.spec.ts`. Offen: T2-4 (kaputte GPU-Erkennung nach Laufzeit-
  Rückfall bleibt im Speicher). 65 Prüffälle grün (security, r12KameraLecks, deviceCheck*, r12Performance, jumpScreen, loading).
- R12.19 gestartet (`auftrag-r12-19.md`): a Skelett/räumlich/Perspektive, b Verwechslungen/Kennzahlen, c Tempo/Referenzen.
- R12.R zusammengeführt: Sprung-Flugzeit ohne Rauschverschiebung (0.2.0), Kalibrierbildschirm über Bild-Rückruf; Biomechanik u nachgeprüft (Strecksprung-Befund veraltet, jetzt Liegestütz/Rudern +0,1–0,3°).

### R12.19 zusammengeführt (20.12.)

- **R12.19d** geführte Pixel-Prüfung (14 Schritte), Startbefehle Weg A (WSL2/Windows).
- **R12.19i** Biomechanik: Handabstand nur Prüfmodus, Hantelweg eingeschränkt, Maßstab kameranahe Seite, 25 → 10 von 1206 Werten außerhalb u.
- **R12.19b** fünf Verwechslungspaare getrennt, Kennzahlenmodul; exakte Sätze 78,4 % (Ziel 95 % noch nicht erreicht).
- **R12.19c** Tempo/Umfang getrennt, Vorzeichen an 18 Stellen, eigene Referenzwiederholungen.
- **R12.19h** Prüfung unter Auslieferungsbedingungen, 17/17 je Bau, zod ohne eval.
- R12.19e zusammengeführt (20.12.): GPU-Rückfall bei Kontextverlust (0/10 → 20/20 erholt), offener Bild-Rückruf in `videoPose.ts` behoben, 8 Belastungsfälle, Band im Worker, Akku-Vorgabewert nicht mehr als Messung; Reste in `docs/r12/performance.md` §12. Am integrierten Bau 78 Prüffälle bestanden.
- R12.19a zusammengeführt (20.12.): ein Weg für Livepfad, Prüfmodus und Prüfstand (`motionPipeline`, `motionSession`, Prüffall `tests/motion/einWeg.spec.ts`); Perspektive in vier Stufen; räumlich/adaptiv nur im Prüfmodus («experimentell»), Standard bleibt 2D (adaptiv: mehr Verwechslungen, `docs/r12/raeumlich.md`). Beim Zusammenführen behoben: `schema.ts` importierte `referenceReps.ts` und zog so den Zähler ins Startpaket; jetzt aus `referenceRecord.ts` (r12Performance grün). Geprüft: 352 Fachlogik- und 41 Oberflächen-Prüffälle bestanden.
- Offen: R12.19f (Integrationsprüfung), danach g; Entscheidung `CALIBRATION_ALGO` erhöhen (Kalibrierung läuft jetzt über die Vorverarbeitung).
- R12.19f Integrationsprüfung (`integration.md`): Funktion × Stufe für alle R12-Pakete. Behoben: Benchmark-Adapter und Biomechanik-Prüfstand gehen jetzt den App-Weg (`gleichheit.spec.ts` war auf da5fa10 rot); Kalibrierung lädt dieselbe Erkennung wie der Satz (vorher immer lite → Referenzen passten bei «full» nie); `CALIBRATION_ALGO` → cal-2 und `REFERENCE_ALGO` → refreps-2 mit Filter, alte Datensätze bleiben gespeichert, gelten als veraltet; Perspektive/Umgebung (Lauf) und Last (Hantel) in der Liste. Offen: MyDeadlift neu erkennen (R13), Videoanalysen ohne Skelettmodul, Frontzählung, Tracker-Ereignisse (`integration.md` §5–6).
