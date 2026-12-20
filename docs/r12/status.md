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
| R12.1b | Nutzerabläufe für 62 Funktionen in Zustand 4 | 1 | Teil: 20 Funktionen 4→5 (Matrix 5: 136, 4: 43); 10 machbare offen | `funktionsmatrix.md` |
| R12.2 | Übungsspezifische Bewegungsmodelle | 1 | gestartet | `bewegungsmodelle.md` |
| R12.3 | Negativprüfung, Verwechslungsmatrix | 1 | gestartet | `verwechslungsmatrix.json`, `validierung.md` |
| R12.4 | Skelett- und Gelenkerkennung | 1 | Stufe 3 erledigt (`src/domain/skeleton`, 83 Fälle); Anbindung an pose.ts bei R12.5 | `kamera-architektur.md` |
| R12.5 + R12.17 | Kameramodus, Echtgeräte-Prüfmodus | 1 | gestartet | `kamera-architektur.md`, `echtgeraete-pruefmodus.md` |
| R12.6 + R12.7 | Biomechanik, Kalibrierung | 2 | wartet auf R12.2/R12.4 | `biomechanik.md`, `kalibrierung.md` |
| R12.8 | Technikfeedback | 2 | wartet auf R12.2/R12.4 | `technikfeedback.md` |
| R12.9 | Bewegungsdaten | 2 | wartet auf R12.2 | `bewegungsdaten.md` |
| R12.10 | Laufanalyse | 1 | gestartet | `laufanalyse.md` |
| R12.11 | Hantelanalyse, VBT | 1 | gestartet | `hantelanalyse.md` |
| R12.12 | Sprungdiagnostik | 1 | gestartet | `sprungdiagnostik.md` |
| R12.13 + R12.14 | Technologien, Referenzdatensätze | 1 | Stufe 0 erledigt (002c842 → c94b054); Freigaben F1–F4, K2, D1–D5 offen | `technologievergleich.md`, `referenzdatensaetze.md` |
| R12.15 | Sportwissenschaft, Abnahmemappe | 1 | erledigt: 139 Prüfbögen (31 P1), Entscheidungen offen | `sportwissenschaft.md` |
| R12.16 | Leistung, Speicherlecks | 3 | wartet | `performance.md` |
| R12.18 | Unabhängige Abschlussprüfung | 3 | wartet | `abschlussbericht.md` |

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
