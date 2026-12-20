# R12 – Offene Punkte

Sammelliste am Ende von R12, geordnet danach, **worauf** ein Punkt wartet. Die laufende
Gesamtliste des Projekts bleibt `docs/offen.md`; hier stehen nur die R12-Punkte, mit
Verweis auf den Paketbericht. Betreiberentscheidungen A1–A18 sind zurückgestellt
(`docs/r11/offene-entscheidungen.md`) und hier nur genannt, wo ein R12-Punkt von ihnen
abhängt.

Entwicklungsstufen Kamera/Analyse: 0 Konzept · 1 Algorithmus vorbereitet · 2 Implementiert ·
3 Synthetisch geprüft · 4 Reale Aufnahmen · 5 Referenzmessung · 6 Echtgerät unter
Zielbedingungen.

## 1. Stand der Kamera- und Analysefunktionen

| Funktion | Stufe | Was für die nächste Stufe fehlt | Bericht |
|---|---|---|---|
| Kamerazählung mit Bewegungsmodellen (24 Regeln mit eigenem Modell) | 3 | Aufnahmen mit dem Prüfmodus (R12.17), je Regel echte Sätze mit bekannter Zahl | `bewegungsmodelle.md`, `validierung.md` |
| Negativprüfung / Verwechslungsmatrix | 3 | dieselbe Matrix aus echten Aufnahmen | `verwechslungsmatrix.json`, `validierung.md` |
| Skelett- und Gelenkerkennung | 3 | Ruhemessung und Messlauf am Telefon | `kamera-architektur.md` |
| Biomechanik-Merkmale (36) | 3 | reale Aufnahmen mit Einwilligung, unabhängige Referenz (markerbasiert oder Goniometer) | `biomechanik.md` |
| Kalibrierung | 3 (Oberfläche 2) | wie Biomechanik; Messung am Telefon | `kalibrierung.md` |
| Technikfeedback | Engine 3, Oberfläche 2 | Erprobung mit Athleten, fachliche Prüfung der Parameter | `technikfeedback.md` |
| Bewegungsdaten (Schema 49) | 3 | Servergröße auf einer Testdatenbank, Budget-Entscheidung | `bewegungsdaten.md` |
| Laufanalyse | 3 | echte Videos (4), BioCV/Fukuchi (5) | `laufanalyse.md` |
| Hantelweg / VBT | 3 | echte Aufnahmen (4), Linearwegaufnehmer (5) | `hantelanalyse.md` |
| Sprungdiagnostik (nur Vorschau), Speichern | 3 | echte Aufnahmen (4), Kraftplatte oder Sprungmatte (5) | `sprungdiagnostik.md` |
| Echtgeräte-Prüfmodus | 3 | Durchgang auf dem Pixel 10 Pro XL und einem iPhone | `echtgeraete-pruefmodus.md` |

Keine Kamera- oder Analysefunktion steht über Stufe 3. Das ist kein Mangel der Umsetzung,
sondern der Stand ohne echte Aufnahmen und ohne Referenzgerät.

## 2. Wartet auf ein Echtgerät (Pixel 10 Pro XL, iPhone)

Weg zum Gerät: `echtgeraete-pruefmodus.md` §3. Weg A (Kabel + `chrome://inspect`) geht
ohne Freigabe; Weg B (Tunnel) und Weg C (Vorschaudeployment) sind Betreiberentscheidungen.

- Zählprüfung je Übung, Messlauf (lite/full × GPU/CPU), Ruhemessung je Licht und Abstand.
- Akku und Wärme: 10 min Kamerazählung, 5 Videoanalysen hintereinander (R12.16 Teil 2).
- Rauschen der geschätzten Tiefe `z` → erst danach Tiefe an den Live-Zähler geben (R12.2b).
- Glättung des Trackers festlegen (R12.5).
- Rechenzeit des Lauf-Fehlerbands am Telefon → danach über den Worker (V1) entscheiden (R12.16).
- Bildschirmleser und Systemschriftgröße am Telefon (seit R7 offen).

## 3. Wartet auf Referenzmessung oder Datensätze

- Biomechanik und Kalibrierung: markerbasierte Referenz oder Goniometer (R12.6/R12.7).
- Sprung: Kraftplatte oder Sprungmatte (R12.12); erst danach Katalogtests mit Sprungwerten vorbelegen.
- Hantel: Linearwegaufnehmer, danach fachliche Prüfung mit Name und Datum (R12.11).
- Lauf: BioCV/Fukuchi nach Klärung D1–D5 (R12.10, R12.14).

## 4. Produktentscheidungen

- **Zählverhalten bei schräger Kamera (R12.2b):** Der Bereich zwischen seitlich und von vorn
  sperrt jetzt («schräg»); vorher «unklar», zählte. Alternative: Zwischenbereich wieder
  zulassen, bis reale Aufnahmen vorliegen.
- Bewegungsmodelle: Frontregeln auch seitlich zulassen; Pflichtmerkmale Dips «Schultern
  sinken», Latzug «Sitz», Hampelmann-Beine, Strecksprung-Flugphase; Hinweis «Arbeitshand
  nicht erkannt» (KB Clean & Press); Grund «Kamera steht schräg» in der Kameraoberfläche;
  Frontzählung im Zähler (ändert die angezeigte Zahl) (`bewegungsmodelle.md` §9).
- Feedback: Belastungsklassen und Gestaltungsparameter; Satzzusammenfassung in die Pause
  (`technikfeedback.md`).
- Bewegungsdaten: Budget je Training (100 000 Zeichen) oder «Abgleich dieser Zeile
  auslassen» (`bewegungsdaten.md`).
- Lauf: Mindestzahl Doppelschritte für Winkel (3 statt der empfohlenen 7).
- Leistung: Bewegungs-Teilpakete im Vorabspeicher (V5); Erkennungs-Einzelstücke beim
  Verlassen schließen oder behalten (V3) (`performance.md`).

## 5. Fachliche Abnahme durch Menschen

- 139 Prüfbögen der Abnahmemappe, zuerst die 31 P1 (`abnahmemappe/README.md`).
- Volltextprüfung von 23 Regelquellen und 68 Referenzwerten (R12.15).
- `ipf_squat_depth` und die Technikkriterien des Feedbacks.
- Eine KI-Prüfung ersetzt keine Trainerfreigabe; keine Freigabe ist fingiert.

## 6. Freigaben und Betreiber

- F1–F4 (neue Pakete/Modelle), K2 (Nutzungsrechte RTMPose/YOLOX), D1–D5 (Datensätze)
  (`technologievergleich.md`, `referenzdatensaetze.md`).
- A13 Datenschutztext: Bewegungsdaten, Kalibrierungen und gespeicherte Sprünge gehen mit dem
  abschaltbaren Kontoabgleich an den eigenen Server.
- Merge in `main`, Deployment, Umzug auf den eigenen Server: nur mit gesonderter Freigabe.

## 7. Technisch offen (ohne Entscheidung lösbar)

- Sprung: Flugzeit ab 3 px Rauschen systematisch verschoben (`kinkFit`, R12.12).
- Biomechanik: Lagefehler bei Punkten verschiedener Tiefe bis 12 % nicht in u; Strecksprung
  5 von 108 Winkeln knapp außerhalb u; Kalibrierbildschirm über Bild-Rückruf statt
  `requestAnimationFrame`.
- Merkmale im laufenden Satz (Überlagerung); Frontzählung ist im Zähler nicht verdrahtet.
- Ergebnisse von R12.16 Teil 2 und R12.18: Abschnitt 8.

## 8. Nach R12.16 Teil 2 und R12.18

(wird nach der Zusammenführung ergänzt)
