# Paket A – KYDON-Bestandsaufnahme und Leistungsinventar

Stand: 21.12.2026 · Paket A aus M1 (Regeln: `docs/marktanalyse/m1/README.md` auf Branch `research/kydon-marktanalyse-m1`, Commit e8c7ac0)
Code-Basis: Branch `kydon-redesign`, Commit `b005f1d` (R13: Personenlisten, Datensatzaufteilung und Zugriffsstatus der H-Läufe).
Dieses Paket hat **keine** Änderung an `src/`, Konfiguration, Datenbank oder Entwicklungszweigen vorgenommen.

Quellen: Repository-Dokumente und Code, jeweils mit Pfad. Externe Quellen wurden in Paket A nicht abgerufen.
Das Quellenregister steht in `docs/marktanalyse/m1/quellen/A.csv`.

**Wichtig zur Aktualität:** Die Funktionsmatrix (`docs/r12/funktionsmatrix.json`, 190 Einträge) stammt vom 20.12.2026 (R12.1b) und ist vor R13.22 entstanden. Der Kamerazähler hat sich danach geändert (Teilwiederholungsschutz `romRel` 0,5, Zyklusruhe `cycleStability.ts`). Die Matrix-Zahlen gelten deshalb für den Stand R12.1b, nicht für den heutigen Code.

---

## 0. Kurzfassung und fünf wichtigste Befunde

1. **Die Kamerazählung ist im Produkt, aber ihre Genauigkeit ist nicht am Telefon belegt.** Der einzige reale Befund an einem Produktzähler ist: Die Kreuzheben-Regel `deadlift` zählt auf 131 Entwicklungsvideos (5 Personen) in 78,6 % der Fälle genau eine Wiederholung. Die Trefferquote schwankt je Person von 12,5 % bis 100 %. Die Testgruppe (60 Videos) ist gesperrt und nicht ausgewertet. Mehrfachsätze und Fehlzählungen wurden nur an Markerdaten gemessen, nicht an Videos. Die Zielwerte aus R13 (Fehlzählung unter 5 %, 2 %, 1 %) sind nach `docs/r13/status.md` nicht erreicht. Auf einem Telefon wurde nie gemessen (`docs/r13/status.md`, R13.22-P; `docs/r12/echtgeraete-pruefmodus.md`).

2. **Der ausgelieferte Build zeigt den Trainingsbereich in der Vorschau.** `netlify.toml` setzt `VITE_TRAINING_PLAN = "preview"`. Alle 37 Methodenregeln stehen auf `DRAFT_UNREVIEWED` (`src/data/library/programIndex.json`). Die Datei `.env.example` schreibt dagegen: «Produktiv nie auf preview, solange Regeln ungeprüft sind.» Das ist ein offener Widerspruch, den der Inhaber entscheiden muss (Abschnitt 7).

3. **Die Monetarisierung ist im Code angelegt, aber nicht aktiv.** `VITE_BILLING` ist im Auslieferungsbau nicht gesetzt. Damit ist heute alles frei (Matrix Z02). Stripe ist nicht eingerichtet (Z03, Stand 3). Die Preismerkmale aus `src/data/pricing.ts`, etwa Perzentil, Berichte und Branding, werden an mehreren Stellen nicht durchgesetzt. Ein echter Umsatz oder eine Zahlungsbereitschaft ist deshalb aus dem Produkt heraus nicht belegbar.

4. **Keine Funktion erfüllt im Repo die Stufe „wissenschaftlich validiert“ auf Produktebene.** Die Formeln sind nachgerechnet (27 Prüfbögen, `docs/r12/sportwissenschaft.md`). Die Methodenregeln haben Quellen, sind aber nicht fachlich abgenommen (139 Prüfbögen, 31 davon P1, Entscheidungen offen). Die Referenzwerte tragen 65 Quellenangaben, davon 17 mit Stufe A (`src/data/references*.ts`, Zählung in Abschnitt 5). Die Sprung-, Lauf- und Hantelanalyse sind nur synthetisch geprüft (Entwicklungsstufe 3 von 6).

5. **Die Betriebsfunktionen sind nur gegen Nachbauten geprüft.** Konto und Abgleich mit Supabase (S01), Teams und Plan-Zuweisung (C12, T18), Push-Zustellung (U01), Kalender-Abo (T11) und Stripe-Webhook (Z03) sind nicht als Durchlauf gegen die echten Dienste belegt. Die Betriebsprüfung steht laut `docs/ausbau.md` aus. Die Offline-Nutzung der PWA hat keinen eigenen Prüffall (S06).

---

## 1. Stufen-Legende

Jede Funktion bekommt genau eine Stufe. Die Stufen stehen hier in aufsteigender Reihenfolge. Die Zuordnung folgt festen Regeln, die unter der Legende stehen.

| Stufe | Bedeutung | Beispiel aus dem Repo |
|---|---|---|
| **NICHT VORHANDEN** | Kein Code und kein Plan, oder nur eine Platzhalterseite. | Community-Kohortenvergleich (E12, Platzhalter) |
| **GEPLANT** | In den Dokumenten als Vorhaben beschrieben, noch ohne Code. | App-Store-Fassung mit Capacitor (X06) |
| **TATSÄCHLICH IMPLEMENTIERT** | Code vorhanden und im Repo gelaufen, aber im Auslieferungsbau nicht nutzbar oder nur gegen einen Nachbau geprüft. | Stripe-Kasse (Z03), Konto-Abgleich (S01) |
| **EXPERIMENTELL** | Im Auslieferungsbau erreichbar, aber als Vorschau oder ungeprüft gekennzeichnet, oder nur synthetisch geprüft. | Kamerazählung (W12), Laufanalyse (A01), Sprungdiagnostik (M25) |
| **NUR IM PRÜFSTAND** | Nur in Prüfwerkzeugen, Dashboards oder Skripten, nicht für Nutzer erreichbar. | Python-Werkzeuge in `tools/motion-validation/`, Prüfmodus `/profil/pruefmodus`, Skelettmodul R12.4 (nicht eingebunden) |
| **IM PRODUKT NUTZBAR** | Im Auslieferungsbau ohne Vorschau-Kennzeichnung, Ablauf über die Oberfläche geprüft. Fachliche Genauigkeit kann trotzdem offen sein. | Test durchführen und speichern (M03), Verlauf (V02) |
| **WISSENSCHAFTLICH VALIDIERT** | Repo-Doku weist eine Validierung mit Datensatz und Kennzahlen am Produktcode aus. | **Keine Funktion erfüllt das.** |

**Zuordnungsregeln für den Anhang (Abschnitt 8):**
- Matrix-Zustand 0 → GEPLANT, wenn die Matrix „geplant“ schreibt, sonst NICHT VORHANDEN. Zustand 1 → NICHT VORHANDEN.
- Zustand 2 und 3 → TATSÄCHLICH IMPLEMENTIERT.
- Zustand 4 → EXPERIMENTELL, wenn Schranke „Vorschau“ oder Text „Vorschau/ungeprüft/synthetisch“; sonst TATSÄCHLICH IMPLEMENTIERT.
- Zustand 5 → EXPERIMENTELL bei Vorschau oder „ungeprüft“; sonst IM PRODUKT NUTZBAR.
- Einzelbewertungen (Abschnitt 8, Spalte „Stufe“ mit „Einzelbewertung“ in der Begründung) überschreiben diese Regel. Die Begründung steht in der Matrix-Lücke oder hier.
- Keine Funktion wurde als WISSENSCHAFTLICH VALIDIERT eingestuft, weil keine Repo-Doku eine Validierung am Produktcode mit Datensatz und Kennzahlen ausweist.

Die Matrix-Zustände 0–5 selbst sind in `docs/r12/funktionsmatrix.md` definiert. Zustand 5 heißt: ein Prüffall läuft über die Oberfläche. Zustand 4 heißt: der Ablauf läuft nur gegen einen nachgebildeten Server.

---

## 2. Das heute nutzbare Produkt (Stufe a)

Maßstab: der Auslieferungsbau laut `netlify.toml`. Dort sind gesetzt: `VITE_TRAINING_PLAN=preview`, `VITE_PLAN_ASSIGN=on`, `VITE_AI_PHRASE=on`. `VITE_BILLING` ist nicht gesetzt, daher ist die Bezahlschranke aus.

**Heute nutzbar, ohne Einschränkung der Kennzeichnung:**
- Konto mit E-Mail und Passwort, Abmelden, Start ohne Netz mit gespeicherter Sitzung (K01, K02, K04; Matrix Stufe 4–5).
- Geführter Einstieg, Profil, Körpergewicht als Zeitreihe, Körperzusammensetzung (P01, P03, P06).
- Testkatalog mit Protokoll, Ausrüstung und Wertung; Durchführung mit Stoppuhr, Stufenzähler, Mehrfachversuchen; Speichern, Korrektur mit Änderungsnachweis (M01–M10, Matrix Stufe 5).
- Einordnung nur dort, wo eine Referenz mit Quelle existiert. Ohne Referenz: «keine zuverlässige Bewertung» statt einer Norm (E02).
- Veränderung gegen den eigenen Messfehler, ab vier Messungen. Die Schwelle 1,96 · √2 × typische Abweichung steht in `src/domain/change.ts` (E03).
- Verlauf, Analyse, Bericht und Einseiter über den Browser-Druck, CSV- und JSON-Export und Import, Sicherungserinnerung (V01–V08, V11, V12).
- Workout-Player: Startblatt, Satz-Log, Rundenuhr, Lauf mit GPS, Vollbild, Zusammenfassung mit Vergleich zum letzten Mal (W01–W09; GPS nur mit nachgebildeten Positionen geprüft, W05).
- Tagebuch, Tageskontext gegen die eigene 28-Tage-Bandbreite, Belastung 7/28/90 Tage (D01, D08; D06 ist eine Plus-Funktion ohne Schranke).
- Ernährung mit kuratiertem Kern (245 Einträge) und Energiebedarf (N01, N03). Die Lebensmittelsuche über Open Food Facts ist nur gegen Nachbau geprüft (N02).
- Gesundheitsbereich (G01, G02, G06, G07) ist im Code und ohne Schranke erreichbar. Die Rechtsentscheidung nach Art. 9 DSGVO und zur MDR-Abgrenzung ist offen (`docs/prd.md` Z-5, `docs/rechtspruefung-art9-mdr.md`). Ich stufe das als IM PRODUKT NUTZBAR ein, weil der Ablauf geprüft ist, nicht weil die Rechtslage geklärt wäre.
- Trainer: Trainer-Heute, Athletenliste, Athletenvergleich, Gruppenbericht, Heatmap, Notizen, Schwerpunkte (C01–C07, C10, C13; Matrix Stufe 5).
- Rechtstexte, Sprache (8 Sprachen), Hell/Dunkel, Barrierefreiheit (nur strukturell geprüft) (R01, X01–X05).

**Heute nutzbar, aber als Vorschau oder ungeprüft gekennzeichnet:**
- Trainingsbereich: Plan-Hub, Programmbibliothek (16 Pläne), Planvorlagen mit Regelplätzen, berechneter Plan, Anpassung aus Rückmeldung. Alle Methodenregeln sind ungeprüft (EXPERIMENTELL).
- Kamerazähler: Zählung mit 24 Übungsregeln, Tiefe der Kniebeuge nur in der Vorschau, Zählung als Vorschlag mit ±1-Korrektur. Die Zahl ist als «Schätzung» gekennzeichnet (EXPERIMENTELL, Abschnitt 4).
- Kniebeugentiefe als Technikurteil: Quelle IPF, Prüfstatus `unreviewed`, nur in der Vorschau sichtbar (`docs/kamera-zaehler.md`).
- Sprungdiagnostik (M25), Hantelweg (A02) und Laufanalyse (A01): erreichbar, aber nur synthetisch geprüft (Stufe 3 von 6).
- Schlagzähler für Kampfsport (W13): Vorschau. Der Code nutzt den Mikrofonpegel, nicht einen Bewegungssensor (`src/domain/punchCounter.ts`).

**Heute nicht oder nur eingeschränkt nutzbar:**
- Konto-Abgleich mit Supabase, Konfliktbehandlung, Zwei-Geräte-Betrieb (S01–S03): nur gegen Nachbau geprüft.
- Teams, Einladung per Link, Plan-Zuweisung, Freigaben an den Trainer (C12, T18, T19, C14, C16): nur gegen Nachbau.
- Push-Erinnerungen, Kalender-Abo (webcal), HRV-Brustgurt, Live-Puls (U01, T11, M18, W10): nicht an echten Geräten oder Diensten belegt.
- Stripe-Kasse, Kundenportal, Stufenwechsel, Gründerpreis (Z03, Z04): Code vorhanden, Schalter aus.
- Athletengrenze je Trainerstufe mit 14-Tage-Frist (C17): wirkt nur mit `VITE_BILLING=on`.
- Community-Kohortenvergleich (E12): nicht vorhanden. Eine Platzhalterseite zeigt den Bildschirm.

---

## 3. Das langfristig erreichbare Produkt (Stufe b)

Dieser Abschnitt beschreibt Bedingungen, nicht Versprechen. Er listet, was nach dem Repo-Stand nötig wäre, damit die heutigen EXPERIMENTELL- und TATSÄCHLICH-IMPLEMENTIERT-Funktionen eine höhere Stufe erreichen. Geplante Funktionen werden hier nicht als Vorteil gegenüber Wettbewerbern gewertet. Eine Wettbewerbsanalyse gehört nicht zu Paket A.

| Ziel | Voraussetzung laut Repo | Wo es steht |
|---|---|---|
| Kamerazählung wird validiert | Reale Telefonvideos mit unabhängiger Zählung, auch Mehrfachsätze und Negativbeispiele; Ziele unter 5 %, 2 % und 1 % Fehlzählung | `docs/r13/status.md` (R13.22-N), `docs/r13/r13-20-dashboard.md` |
| Kameraerkennung auf dem Zielgerät | Messung auf einem Pixel und einem iPhone nach Prüfplan | `docs/r13/pixel-pruefung.md`, `docs/r12/echtgeraete-pruefmodus.md` |
| Laufanalyse validiert | Abgleich an echten Laufvideos, dann gegen Referenzsystem | `docs/r12/laufanalyse.md` (Stufe 3) |
| Hantelgeschwindigkeit validiert | Abgleich der m/s-Werte mit einem Linearwegaufnehmer | `docs/r12/hantelanalyse.md` |
| Sprungdiagnostik validiert | Abgleich mit Kontaktmatte oder Kraftplatte, reale Aufnahmen | `docs/r12/sprungdiagnostik.md` |
| Trainingsregeln fachlich freigegeben | Gegenlesen durch Sportwissenschaft oder Trainer, Name und Datum im Register | `docs/produktdoktrin.md` Nachtrag 1, Regel 4; `docs/r12/sportwissenschaft.md` (139 Prüfbögen) |
| Betrieb nachgewiesen | Betriebsprüfung Supabase, Stripe, Push, Teams mit zwei echten Konten | `docs/ausbau.md`, Matrix S01, T18, U01, Z03 |
| Monetarisierung wirksam | Stripe eingerichtet, `VITE_BILLING=on`, Schranken je Merkmal durchgesetzt | `docs/preise.md`, Matrix Z02, Z03 |
| Rechtlich startbar | Betreiberangaben, anwaltliche Prüfung, Art.-9-/MDR-Entscheidung, 14 offene Referenzlizenzen | `docs/prd.md` Abschnitt 13, `docs/referenzlizenzen.md` |
| Native App | Capacitor-Fassung mit Brustgurt auf dem iPhone | `docs/native-app.md`, `docs/store-weg.md` (GEPLANT) |
| Wearables | Garmin, Strava, Apple Health, Health Connect nur bei Nachfrage | `docs/produktdoktrin.md` §43 (nicht gebaut, Matrix X07 vorbereitet) |

---

## 4. Erkennungsgenauigkeit der Kamerazählung

Jede Zahl steht mit Datensatz, Stichprobe, Referenz und Vorbehalt. Eine Zahl ohne Repo-Quelle wird nicht genannt.

### 4.1 Synthetisch (Stufe 3)
- Die eigene Regel zählt auf synthetischen Körperpunkten in **466 von 468** Fällen korrekt (99,6 %). Die schräge Aufstellung kommt auf **24 %** (`docs/r12/status.md`, R12.2; `docs/r12/validierung.md` §8.8).
- Vorbehalt: Die Punkte sind erzeugt. Die Erkennung des Telefons ist nicht enthalten.

### 4.2 Reale Videos, Kreuzheben (MyDeadlift, Stufe 4)
- Datensatz: 131 **Entwicklungsvideos** von 5 Personen, je Video genau eine Wiederholung. Die 60 Testvideos von 2 Personen sind gesperrt und nicht verarbeitet (`docs/r13/bewegungserkennung.md`).
- Ergebnis der produktiven Regel `deadlift`: genau eine Wiederholung in **103 von 131 Videos (78,6 %)**; 0 Wiederholungen in 27 Videos; mehr als eine in 1 Video.
- Je Person: 93,2 % (P1), 90,9 % (P2), **12,5 % (P3, 2 von 16)**, 100 % (P4), 66,7 % (P5). Bei fünf Personen ist das kein belastbarer Personeneffekt.
- Fehlerarten bei den 27 übersehenen Wiederholungen: verworfen durch Hüftregel 16, nicht beurteilbar durch Verdeckung 10, Hände unter dem Knie 1. Dazu 1 Doppelzählung durch einen Scheinzyklus am Videoanfang.
- Vorbehalt: Eine Regel, die immer «1» ausgibt, erreicht hier 100 %. Der Datensatz prüft also Übersehen und grobes Doppelzählen, nicht Sätze mit mehreren Wiederholungen. Die Winkel stammen aus MediaPipe. Der Vergleich ist kein Genauigkeitsmaß.
- Vergleichsverfahren an denselben Videos (`docs/r13/status.md`, R13-X1): MediaPipe 81 % (91 Videos), RTMPose 81 % bzw. 92 % je nach Schwelle, optischer Fluss 100 % mit 44 von 44 Negativkontrollen. Keine Aussage ist eine Genauigkeit im Sinne einer unabhängigen Referenz.

### 4.3 Reale Videos, mehrere Personen (Multi-View A, Stufe 4 ohne Zählreferenz)
- 153 Videos, 8 Personen, 24 Regeln. Die Zählung ist **ohne unabhängige Referenz**, deshalb gibt es keine Genauigkeitszahl (`docs/r13/status.md`, R13-M).
- Negativkontrollen (fremde Bewegungen) zählen in **9 von 17 Videos**. Eine Verwechslung Schulterdrücken/Trizeps führt zu `lat_pulldown` (5 von 7 bzw. 5 von 8).

### 4.4 Marker auf Handykamera projiziert (keine Videos, Referenz des Datensatzes)
Diese Werte stammen aus Markerdaten, die auf eine gedachte Kamera projiziert werden. Sie prüfen die Zählung, nicht die Posenerkennung (`docs/r13/r13-20-mehrfach.md`).
- Mehrfachsätze mit Referenz des Datensatzes (98 Sätze, Herkunft «real»): exakte Zählung **0,66** (Wilson-95 % 0,57–0,75), F1 0,94; 34 % der Sätze unterzählt, 0 % überzählt.
- Veränderte Sätze (759 Sätze, davon 138 abgelehnt): exakt 0,70 (0,67–0,74); 28 % unterzählt, 1 % überzählt.
- Negativbeispiele, übungsfremde Bewegung (311 Fälle): **33 Fälle (10,6 %, Wilson-95 % 7,7–14,5) mit mindestens einer Zählung**. Vor dem letzten Stand waren es 35 (11,3 %).
- Abbruch nach der Hälfte (72 Fälle): 27 Fehlzählungen (37,5 %).
- Die Ziele des Auftrags (unter 5 %, 2 %, 1 %) sind nicht erreicht (`docs/r13/status.md`, R13.20-D: «kein Ziel erreicht»).

### 4.5 Kniebeugen bis zur Ermüdung (Marker, Stufe 5 nur für die nachgelagerte Logik)
- Datensatz Zenodo 23979972 (CC BY 4.0): 11 Personen, 99 Sätze, 1 492 Wiederholungen; **keine Videos** (`docs/r13/ermuedung-kniebeuge.md`).
- Testgruppe: Zählung innerhalb der Wiederholung F1 1,00; Tiefpunkt MAE 51 ms; Bewegungsumfang Bias +6°. Schwäche bei aufrechten Goblet-Kniebeugen (Entwicklungsdaten R 0,84).
- Vorbehalt: Es wurde die KYDON-Logik mit Markern geprüft. Die Posenerkennung ist nicht gemessen.

### 4.6 Drop Jump gegen Kraftplatte (Marker, nicht Kamera)
- Kontaktzeit MAE 9 ms gegen Kraftmessplatte. Flugzeit bei Rauschen stets zurückgehalten. Grenzfall genau 100 Bilder je Sekunde (`docs/r13/referenzqualitaet.md` §4).
- Diese Zahl gilt nicht für die Kamera-Sprungdiagnostik der App (M25). Dort ist keine Validierung vorhanden (`docs/r12/sprungdiagnostik.md`).

### 4.7 Telefon und Zielgerät
- Nie gemessen: «nie an einem echten Pixel gelaufen» (R13.22-P, `docs/r13/pixel-pruefung.md`); «Telefonmessung offen» (R12.16, `docs/r12/performance.md`).
- Gemessen wurde auf dem Entwicklungsrechner: Analyse 72–135 ms je Bild, Modell `lite`, CPU-Delegat (`docs/r13/status.md`, R13-P).

### 4.8 Gesamtfazit zur Genauigkeit
- Belegt ist der Ablauf an Entwicklungsdaten. Eine Gesamtgenauigkeit für Nutzer lässt sich aus dem Repo **nicht** ableiten.
- Die Zählung hat keine unabhängige Referenz an realen Telefonvideos mit Mehrfachsätzen und Negativbeispielen.
- Die Nutzer-Oberfläche begegnet dem mit «Vorschlag», ±1-Korrektur und «Satz fertig». Das ist ein Schutz, aber keine Genauigkeitsaussage.

---

## 5. Themen-Inventar

Die Stufe gilt für das Thema als Ganzes. Für Einzelfunktionen steht der Anhang (Abschnitt 8).

| Thema | Stufe | Stand im Repo | Beleg |
|---|---|---|---|
| Trainingsplanung: eigene Pläne, Kalender, Export | IM PRODUKT NUTZBAR | Eigene Pläne, Plankalender, ICS-Export, Datei-Export und -Import (T05, T08, T10, T13). | Matrix, `src/features/plan` |
| Trainingsplanung: Regelpläne und Vorlagen | EXPERIMENTELL | 16 Pläne, 37 Methodenregeln, alle DRAFT_UNREVIEWED. Im Build auf `preview`. | `netlify.toml`, `src/data/library/programIndex.json`, `docs/training-engine.md` |
| Trainingsprotokollierung | IM PRODUKT NUTZBAR | Satz-Log, Session-Player, Rundenuhr, Zusammenfassung mit Vergleich (W02, W04, W07). Trainingslog mit e1RM und Volumen (D03, Plus). | Matrix Stufe 5 |
| Übungsdatenbank | IM PRODUKT NUTZBAR (Bestand) | **128 Übungen** in `src/data/library/exerciseRegistry.json`. **129 Bildsätze** unter `public/uebungen` (514 WebP-Dateien in Größen). **Keine Videos** in der App; zwei Videodateien liegen nur in `landing/public/film`. Fachliche Abnahme der Freisteller offen (T16). | `src/data/library/`, `public/uebungen/` |
| Leistungsdiagnostik: Tests | IM PRODUKT NUTZBAR (Ablauf) | **160 Tests** laut PRD M-1 und Matrix M01 (nicht nachgezählt). Testbatterien: 11 (PRD M-3). Sportprofile: 53 in 11 Kategorien (PRD M-2). | `docs/prd.md` §7.1 |
| Leistungsdiagnostik: Normwerte und Quellen | EXPERIMENTELL (Quellenlage) | 65 Referenzeinträge mit Qualitätsstufe, davon A 17, B 33, C 14, D 1 (`src/data/references*.ts`, Zählung per Grep). Fehlende Referenzen werden als «keine zuverlässige Bewertung» benannt (E02). | `docs/prd.md` E-1, E-2 |
| Sportwissenschaftliche Berechnungen | IM PRODUKT NUTZBAR (Formeln) | Banister, Taper, A:C, Monotonie, Perzentil, Mifflin, Zonen, Laktat, Umsatz: 27 Prüfbögen und Nachrechnung in `tests/sportwissenschaft-r12.spec.ts`. Nachrechnung prüft Rechenweg, nicht die Wirkung. Ein beobachteter Umsatz war um ein Viertel falsch und ist behoben. | `docs/r12/sportwissenschaft.md` |
| Sportwissenschaftliche Regeln und Quellen | EXPERIMENTELL | 13 fehlerhafte Quellenangaben an 21 Stellen wurden korrigiert. Offen: 10 Tests mit «typischem Messfehler (Literatur)», dessen Quelle die Arbeit nicht enthält; Priming-Dosis in MR_TS25 widerspricht der Literatur. | `docs/r12/sportwissenschaft.md` §2–3 |
| Kameraanalyse (Pose lokal) | EXPERIMENTELL | MediaPipe Pose Landmarker, Modelle `lite` und `full` im Bau (`public/models/`). Die Pose läuft im Browser. Im geprüften Kamera-Code fand sich kein Video-Upload. Ausführung auf Telefonen nicht gemessen. | `src/lib/pose.ts`, `docs/r12/kamera-architektur.md` |
| Automatische Wiederholungszählung | EXPERIMENTELL | 24 Übungsregeln in `src/data/cameraExercises.ts` (Doku `docs/kamera-zaehler.md` nennt 20, veraltet). Zählung ±1 korrigierbar, Zahl als «Schätzung». Genauigkeit: Abschnitt 4. | `src/domain/repCounter.ts`, `src/features/workout/CameraCounter.tsx` |
| Bewegungsanalyse allgemein | NUR IM PRÜFSTAND | Skelettmodul R12.4 (`src/domain/skeleton`) ist nicht in die Kamerakette eingebunden. Werkzeuge für Modelle und Datensätze liegen in `tools/motion-validation/` (Python, lokal). | `docs/r12/status.md` R12.4, `docs/r13/status.md` |
| Sprungdiagnostik | EXPERIMENTELL | Sprunghöhe aus einer Zeitlupenaufnahme (M25). Nur in der Vorschau, synthetisch geprüft, nicht gegen Matte oder Platte. Speichern als Bewegungsdaten (Art `jump`). | `docs/r12/sprungdiagnostik.md`, `src/domain/jump.ts` |
| Laufanalyse | EXPERIMENTELL | Route `training/laufanalyse` ohne Schranke. Schrittfrequenz, Kontaktzeit ab 100 B/s, Fußaufsatz, Winkel über den Zyklus, Ermüdung im Video, Band. Synthetisch geprüft, keine Kennzahl an echten Aufnahmen. | `docs/r12/laufanalyse.md`, `src/features/motion/RunAnalysisScreen.tsx` |
| Hantelgeschwindigkeit (VBT) | EXPERIMENTELL | Hantelweg aus Video; Relativtempo im Produkt. m/s nur in der Vorschau, nicht gegen Linearwegaufnehmer geprüft. | `docs/r12/hantelanalyse.md`, `src/domain/barPath.ts` |
| Kampfsport: Rundenanalyse | IM PRODUKT NUTZBAR | HYROX-Simulation und Kampfsport-Runden aus Zeit- und Ergebnisdaten (E15). Das ist keine Bewegungsanalyse. | `src/features/sport/SportAnalysisScreen.tsx` |
| Kampfsport: Schläge zählen | EXPERIMENTELL | Schlagzähler über den Mikrofonpegel, nur Vorschau. Genauigkeit ausdrücklich ungeprüft. | `src/domain/punchCounter.ts` |
| Kampfsport: Bewegungsanalyse per Kamera | NICHT VORHANDEN | Keine Schlag- oder Techniklogik per Kamera. | – |
| Fortschrittsauswertung | IM PRODUKT NUTZBAR | Verlauf, Zeiträume, Analyse, Messfehlerurteil ab vier Messungen (V02, V06, E03). Die Messfehler einzelner Tests sind teils ungeprüft (siehe oben). | `src/domain/change.ts`, `src/domain/flags.ts` |
| Personalisierung | IM PRODUKT NUTZBAR | Profil, Sportarten, Ziele, Zielwerte, Altersklasse, Testbatterien, Tageskontext. Anpassung von Plänen aus Rückmeldung ist EXPERIMENTELL (T14). | Matrix P01–P05, T14 |
| Offlinefähigkeit (Messen und Verlauf) | IM PRODUKT NUTZBAR | Messen, Verlauf und Auswertung laufen lokal (Schema v48, `src/lib/store`). Start ohne Netz mit gespeicherter Sitzung (K02). | `docs/prd.md` §9, Matrix K02, S04 |
| Offlinefähigkeit (PWA-Vorabcache) | TATSÄCHLICH IMPLEMENTIERT | PWA mit Workbox (`vite.config.ts`). Ein Offline-Durchlauf am Gerät ist nicht als Prüffall im Repo belegt (S06, «nur Mockup-Lauf»). Einmaliger Anmelde-Zugang ist Voraussetzung (K02). | Matrix S06 |
| Lokale Datenverarbeitung | IM PRODUKT NUTZBAR (Messen), EXPERIMENTELL (Kamera) | Messwerte liegen auf dem Gerät; der Abgleich mit dem Konto ist abschaltbar. Die Pose-Erkennung läuft im Browser. Gesundheitsdaten sind Ende-zu-Ende verschlüsselt (G04, nur gegen Nachbau). | `docs/prd.md` §9 |
| Mehrsprachigkeit | IM PRODUKT NUTZBAR | 8 Sprachen. Lauf von `scripts/checkLocale.mjs` am 21.12.2026: fr, es, sv, da, nb, nl je 2 240 von 2 240 Inhalten übersetzt. Ausnahmen: Rechtstexte nur DE/EN, Stufenpreise bei der Registrierung und die Admin-Oberfläche nur Deutsch. | Matrix X01, C04; `src/i18n/` |
| Sprachansagen | TATSÄCHLICH IMPLEMENTIERT | Stimmen in 8 Sprachen zugeordnet; Wiedergabe und Lautstärke am Gerät nicht abgenommen (W11). | `docs/stimmen.md` |
| Monetarisierung: Preise und Pakete | TATSÄCHLICH IMPLEMENTIERT | Preise in `src/data/pricing.ts`. Bezahlschranke aus (`VITE_BILLING` ungesetzt). Mehrere Merkmale werden nicht durchgesetzt (Perzentil, Bericht, Branding). | `docs/preise.md`, Matrix Z01–Z02 |
| Monetarisierung: Stripe | TATSÄCHLICH IMPLEMENTIERT | Kasse, Portal, Webhook und Stufenwechsel im Code; Stripe nicht eingerichtet. Keine Live-Zahlung möglich. | Matrix Z03, `docs/prd.md` §13 |
| Supabase-Sync | TATSÄCHLICH IMPLEMENTIERT | Automatischer Abgleich mit Konfliktbehandlung. Nur gegen Nachbau geprüft. Betriebsprüfung steht aus. | Matrix S01–S03, `docs/ausbau.md` |
| Trainerfunktionen | IM PRODUKT NUTZBAR (Kern), TATSÄCHLICH IMPLEMENTIERT (Zusammenarbeit) | Gruppentest, Heatmap, Athletenvergleich, Gruppenbericht, Wirksamkeitsnachweis (C01–C08) im Ablauf geprüft. Teams, Einladung, Plan-Zuweisung und Freigaben nur gegen Nachbau. | Matrix C01–C19 |
| Gesundheitsbereich | IM PRODUKT NUTZBAR, rechtlich offen | Ablauf geprüft. Art. 9 DSGVO und MDR-Abgrenzung nicht entschieden. | `docs/rechtspruefung-art9-mdr.md`, `docs/prd.md` Z-5 |

---

## 6. Bestehende technische Einschränkungen

**Geräte und Kamera**
- Telefonmessung ist nicht erfolgt. Der Prüfweg über USB am Pixel 10 Pro XL ist vorbereitet, aber nie gelaufen (`docs/r13/pixel-pruefung.md`).
- Die Zählung braucht seitliche Ansicht, aufrechte Kamera und ganzen Körper im Bild (`docs/kamera-zaehler.md`). Diagonal ist die Erkennung instabil (seitlich und frontal 81–97 %, diagonal instabil, `docs/r13/status.md`).
- Frontzählung ist nicht verdrahtet (R12.6). Die Kniebeugentiefe ist nur in der Vorschau sichtbar.
- Leistung: Erkennung 72–135 ms je Bild am Entwicklungsrechner, Modell `lite`, CPU-Delegat. Auf schwächeren Geräten nicht gemessen (Matrix X04: Glas-Effekte auf Android nicht gemessen).
- Bluetooth-Brustgurt nur in Chrome und Edge (Web Bluetooth). iPhone erst mit nativer Fassung (`docs/prd.md` Z-13). Echte Gurte außer Nachbau nicht geprüft (M18).

**Genauigkeit**
- Die Zählung hat keine unabhängige Referenz an Telefonvideos mit Mehrfachsätzen (Abschnitt 4).
- Die Laufanalyse, die Hantelgeschwindigkeit und die Sprungdiagnostik sind nicht gegen Referenzsysteme validiert.
- Die Messfehler, auf die sich die Einordnung stützt, sind für mehrere Tests nicht belegt (`docs/r12/sportwissenschaft.md` §3).
- Die Formprognose und die Ermüdungsresistenz sind Rechenmodelle ohne eigene Validierung. Ihre Zahlen erscheinen mit Band und Hinweis.

**Datenschutz**
- Die Pose-Erkennung läuft lokal. Im geprüften Kamera-Code fand sich kein Video-Upload. Die Modelldatei wird aus dem eigenen Bau geladen (`src/lib/pose.ts`).
- Gesundheitsdaten nur hinter Elite und Ende-zu-Ende verschlüsselt (G04, nur gegen Nachbau). Art.-9-Entscheidung offen.
- Datenschutztext für die Brustgurt-Messung fehlt noch (`docs/prd.md` §13 Punkt 6).
- Analytics nur mit Einwilligung (R03).
- Übungsbilder und Referenzquellen: 14 offene Lizenzfälle (`docs/referenzlizenzen.md`).

**Offline**
- Messen und Verlauf laufen ohne Netz. Die Erstanmeldung braucht Netz (K02).
- Kein Prüffall für den Offline-Durchlauf (S06). Die Zustellung von Push-Nachrichten ist am Gerät nicht belegt (U01).

**Recht und Betrieb**
- Impressum ohne Betreiberangaben (R02, Stufe 2). Rechtstexte nur DE/EN und nicht anwaltlich geprüft (R01).
- Keine Stripe-Einrichtung, keine Preisdurchsetzung (Abschnitt 2).
- Admin-Oberfläche nur Deutsch (U02).

**Tests**
- Letzter dokumentierter Volllauf: 6 869 von 6 912 bestanden, mit 40 bedingt übersprungenen Fällen (`docs/r12/status.md`, R11). Der Volllauf für R13 steht aus (R13-Q).
- 268 Prüfdateien in `tests/`.

---

## 7. Widersprüche und Lücken in den Quellen

1. **Vorschau im Auslieferungsbau.** `netlify.toml` setzt `VITE_TRAINING_PLAN = "preview"` als Testphase-Entscheidung vom 5.10.2026. `.env.example` sagt dagegen: «Produktiv nie auf preview, solange Regeln ungeprüft sind.» Die Doktrin (Nachtrag 1, Regel 4) erlaubt Vorschau mit Kennzeichnung. Entscheidung beim Inhaber.
2. **Planung als Nicht-Ziel.** `docs/prd.md` §4 nennt «Kein Trainingsplan-Generator». Die Doktrin (§2.2, §45) nennt «komplette Trainingsplanung» als nicht weiterzubauen. Der Nachtrag 1 vom 4.10.2026 erlaubt Pläne unter Bedingungen. Der Code hat einen berechneten Plan (T04). Die PRD ist veraltet.
3. **Sensor oder Mikrofon.** Die Matrix nennt beim Schlagzähler einen Bewegungssensor (W13). Der Code nutzt den Mikrofonpegel (`src/domain/punchCounter.ts`).
4. **Anzahl Kamera-Regeln.** `docs/kamera-zaehler.md` nennt 20, die Matrix und der Code 24.
5. **Übungsanzahl.** Die Matrix nennt 128 Übungen im Bestand und 125 Freisteller (T16). Die Gründe für die Differenz stehen nicht im Repo.
6. **Preismerkmale ohne Schranke.** Die Matrix nennt mehrere Merkmale aus `src/data/pricing.ts`, die nicht durchgesetzt werden (E01, E09, V07, C15, Z07). Ohne Bezahlweg ist das unschädlich, mit ihm nicht.
7. **Netlify-Branch.** `netlify.toml` nennt den Branch `claude/sports-diagnostics-pwa-jnqy42`. Dieses Paket arbeitet auf `kydon-redesign`. Welcher Branch ausgeliefert wird, ist im Repo nicht eindeutig.
8. **Matrix vor R13.** Die Matrix (20.12., R12.1b) kennt die Änderungen von R13.22 nicht (Teilwiederholungsschutz, Zyklusruhe). Eine Neufassung der Matrix steht aus.
9. **Matrix-Zustand gegen Auslieferung.** Die Matrix bewertet den Kamerazähler mit Zustand 4 (W12, nur Nachbau-Ablauf). Die Route `plan/kamera` ist im Auslieferungsbau ohne Schalter erreichbar. Ich habe die Stufe EXPERIMENTELL gewählt, weil die Genauigkeit nicht belegt ist (Abschnitt 1).

---

## 8. Anhang: vollständige Funktionsmatrix mit Stufe

Quelle: `docs/r12/funktionsmatrix.json` (R12.1b, 190 Einträge, Stand 20.12.2026). Die Spalte «Stufe» folgt den Regeln in Abschnitt 1. Einzelbewertungen (Präfix «Einzelbewertung:») gelten für A01, A02, W12, W13, T01, T03, T06, N05, E12, X06, X07, Z05 und Z07. Die Spalte «Begründung und Lücke» nennt bei Einzelbewertungen die Begründung, danach die Lücke aus der Matrix. Die Lücke ist eine Angabe der Matrix, von mir nicht nachgeprüft.

Zählung der 190 Einträge: **IM PRODUKT NUTZBAR 132** · **TATSÄCHLICH IMPLEMENTIERT 37** · **EXPERIMENTELL 16** · **NICHT VORHANDEN 4** · **GEPLANT 1** · NUR IM PRÜFSTAND 0 · WISSENSCHAFTLICH VALIDIERT 0. Die Prüfstand-Werkzeuge stehen nicht in der Matrix (siehe Abschnitt 5). Die Zählung gilt für den Matrix-Stand R12.1b.

| ID | Bereich | Funktion | Matrix-Zustand | Schranke | Stufe | Lücke laut Matrix |
|---|---|---|---|---|---|---|
| K01 | Konto und Zugang | Registrierung mit E-Mail und Passwort, Rolle und Wunschstufe | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Auth-Dienst geprüft; Durchlauf gegen das echte Supabase-Projekt steht als Betriebsprüfung aus (docs/ausbau.md) |
| K02 | Konto und Zugang | Zugangstor: ohne gespeicherte Anmeldung kein Zugang, Start ohne Netz mit gespeicherter Sitzung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| K03 | Konto und Zugang | Passwort vergessen / neues Passwort setzen | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur die Rücksetz-Mail wird angefordert; es gibt keine Oberfläche zum Setzen eines neuen Passworts (kein auth.updateUser, keine Behandlung von PASSW… |
| K04 | Konto und Zugang | Abmelden, Bestand bleibt auf dem Gerät | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| K05 | Konto und Zugang | Konto endgültig löschen (Edge Function) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Kein Oberflächen-Prüffall für den Löschweg (Bestätigung, Rückmeldung, Abmeldung); nur statische Prüfung der Funktion (tests/security.spec.ts:283) |
| K06 | Konto und Zugang | Beispielbestand (Demo), nur auf dem Gerät, nie abgeglichen | 5 | frei | **IM PRODUKT NUTZBAR** | Bau-Schalter VITE_DEMO_MODE ist deklariert (.env.example, src/vite-env.d.ts), wird aber nirgends gelesen – toter Schalter |
| K07 | Konto und Zugang | Intro-Sequenz nach der Anmeldung, im Profil abschaltbar | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| K08 | Konto und Zugang | «Was ist neu»-Hinweis nach Aktualisierung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P01 | Einstieg und Profil | Geführter Einstieg (9 Schritte) mit Pflichtangaben, Altersklasse und erstem Termin | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P02 | Einstieg und Profil | Einstieg für Trainer: Athleten anlegen statt sich selbst | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| P03 | Einstieg und Profil | Profil: Stammdaten und Körpergewicht als Zeitreihe | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P04 | Einstieg und Profil | Haupt- und weitere Sportarten im Profil | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P05 | Einstieg und Profil | Ziele setzen (Profilziel, Zielwert am Ergebnis) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P06 | Einstieg und Profil | Körperzusammensetzung (Fettmasse, fettfreie Masse, BMI) ohne Schätzung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P07 | Einstieg und Profil | Wettkampftermin mit Countdown | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P08 | Einstieg und Profil | Geräte-Einstellungen: Navigationston, Farbschema hell/dunkel | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| P09 | Einstieg und Profil | CSV-Import bestehender Tabellen (Datei, Zuordnung, Vorschau) | 5 | coach | **EXPERIMENTELL** | Merkmal csvImport gehört laut pricing.ts nur zu den Trainerstufen, die Route ist aber für alle frei (keine Schranke) – Preisbeschreibung und Umsetz… |
| P10 | Einstieg und Profil | Rollenwechsel Einzelmodus/Trainer im Profil | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M01 | Messen | Testkatalog (160 Tests) mit Protokoll, Ausrüstung und Wertung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M02 | Messen | Testauswahl nach Sportart (Sportart zuerst, Suche über Zweitnamen) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M03 | Messen | Test durchführen: Eingabe, abgeleitete Kennzahlen, Speichern, Auswertung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M04 | Messen | Mehrere Versuche mit Auswahl (bester, Mittel, Median, ungültig) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M05 | Messen | Stoppuhr/Countdown im Test, Bildschirm bleibt wach | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M06 | Messen | Stufenzähler für Stufentests (Yo-Yo, Beep) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M07 | Messen | Reaktionszeittest am Bildschirm (Einfach-/Wahlreaktion, Geräteangabe) | 5 | frei | **IM PRODUKT NUTZBAR** | Kein belegter Messfehler (TEM/SWC) für Touch-Reaktionszeit hinterlegt; unter vier Messungen «keine Aussage» |
| M08 | Messen | Durchführungsvorschrift während des Tests erreichbar | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M09 | Messen | Testdetailseite mit Protokoll, Modus und wissenschaftlicher Grundlage | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M10 | Messen | Ergebnis nachträglich korrigieren mit Änderungsnachweis | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M11 | Messen | Diagnostiktermin anlegen, messen, abschliessen, auswerten | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M12 | Messen | Testbatterien je Sportart mit Fortschritt | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M13 | Messen | Diagnostik-Hub, Bereichs- und Sportartseiten | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M14 | Messen | Bereitschaftsfragebogen vor dem Test | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M15 | Messen | Messbedingungen und Protokollangaben (Protokoll v1) | 5 | frei | **IM PRODUKT NUTZBAR** | Ergebnisse von Tests ausserhalb der Protokoll-Dokumentation zeigen «Protokoll unbekannt — gemessen vor Einführung von Protokoll v1.0», auch wenn si… |
| M16 | Messen | Plausibilitätsprüfung der Eingaben (Feldgrenzen) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M17 | Messen | Beobachtungswerte als zweite Messart (ohne Bewertung) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M18 | Messen | HRV- und Ruhepulsmessung mit Brustgurt (Web Bluetooth) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur mit nachgebildetem Gurt geprüft; echte Gurte (Polar, Garmin u. a.) nicht verifiziert |
| M19 | Messen | Foto-Beleg zum Ergebnis | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Kamera-Aufnahme nur mit Datei-Attrappe geprüft |
| M20 | Messen | Testtag für Gruppen (Stationen, Laufplan, gemeinsame Bedingungen) | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| M21 | Messen | Gruppentest (eine Station für alle Athleten) | 5 | coach | **IM PRODUKT NUTZBAR** | Merkmal groupTest nicht an eine Stufe gebunden (keine Schranke) – laut pricing.ts Trainerkern; für Athletenkonten offen |
| M22 | Messen | Kiosk-Modus am Tablet | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| M23 | Messen | Empfehlung «nächster Test» und «zum Start empfohlen» | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M24 | Messen | Ausrüstungsfilter im Katalog | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| M25 | Messen | Sprunghöhe per Kamera (Analyse einer Zeitlupenaufnahme) | 4 | Vorschau | **EXPERIMENTELL** | Entwicklungsstufe 3 (synthetisch geprüft); keine echten Aufnahmen, kein Vergleich gegen Kraftplatte oder Sprungmatte |
| E01 | Einordnen und Auswerten | Referenzwerte mit Quelle, Stichprobe und Qualitätsstufe; Perzentil | 5 | plus | **IM PRODUKT NUTZBAR** | Perzentil ist laut pricing.ts ein Plus-Merkmal, wird aber nirgends gesperrt (kein can('percentile')) |
| E02 | Einordnen und Auswerten | Ohne Referenz «keine zuverlässige Bewertung» statt erfundener Norm | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| E03 | Einordnen und Auswerten | Veränderung gegen den eigenen Messfehler (besser/schlechter/im Rauschen) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| E04 | Einordnen und Auswerten | Leistungsprofil als Form (sechs Achsen, eigene Bestleistung, Fenster 18 Monate) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| E05 | Einordnen und Auswerten | Performance Score nur ab drei Achsen mit Referenz | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur Anzeige geprüft, kein Ablauf |
| E06 | Einordnen und Auswerten | Einordnung nach dem Ergebnis (Bedeutung, Vergleichbarkeitsbedingung, nächster Schritt) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| E07 | Einordnen und Auswerten | Zielwert der nächsten Stufe und Zeile zum Weitergeben | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| E08 | Einordnen und Auswerten | Anforderungslücke zur Sportart (Hebel) | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| E09 | Einordnen und Auswerten | Formprognose auf den Wettkampf und Saisonplan (Kontrollpunkte) | 5 | plus | **IM PRODUKT NUTZBAR** | Merkmal seasonPlan hat keine eigene Schranke (hängt an forecast) – unkritisch, aber in pricing.ts als eigenes Merkmal geführt |
| E10 | Einordnen und Auswerten | Hinweise aus festen Regeln mit Belegen, Erledigt/Ausblenden | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| E11 | Einordnen und Auswerten | Datenlage und Abdeckung (Data Confidence, Kerntest-Abdeckung) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| E12 | Einordnen und Auswerten | Community-Kohortenvergleich | 1 | unbekannt | **NICHT VORHANDEN** | Einzelbewertung: nur Platzhalterseite; kein Server, keine Daten; Matrix: Nur Platzhalterseite; kein Server, keine Daten, keine Einwilligungslogik f… |
| E13 | Einordnen und Auswerten | Ermüdungsresistenz aus Tests (frisch gegen ermüdet) | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| E14 | Einordnen und Auswerten | Sportmodul: Kennzahlen der eigenen Sportart, Feldphysiologie | 5 | elite | **IM PRODUKT NUTZBAR** | – |
| E15 | Einordnen und Auswerten | Sportanalyse: HYROX-Simulation und Kampfsport-Runden | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| E16 | Einordnen und Auswerten | Rang im Kader und Gruppenvergleich am Ergebnis (Trainer) | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| V01 | Verlauf und Berichte | Verlauf mit Filter, Suche, Bestleistungen | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V02 | Verlauf und Berichte | Verlauf je Test mit Zeiträumen und Entwicklung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V03 | Verlauf und Berichte | Messkalender im Verlauf | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V04 | Verlauf und Berichte | Wiederholungserinnerungen und Kalenderdatei (ICS) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V05 | Verlauf und Berichte | Nächsten Termin je Test festlegen | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V06 | Verlauf und Berichte | Analyse: Stärken, Potenzial, Markierungen, Terminvergleich | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V07 | Verlauf und Berichte | Bericht je Athlet und Termin (Druck/PDF über Browser, CSV) | 5 | frei | **IM PRODUKT NUTZBAR** | Merkmale reportPdf/unlimitedReports in pricing.ts (Termin- und Trainerstufen) werden nicht durchgesetzt – der Bericht ist für alle frei |
| V08 | Verlauf und Berichte | Einseiter je Athlet | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V09 | Verlauf und Berichte | Jahresrückblick mit Performance Card zum Teilen (1080×1350) | 5 | plus | **IM PRODUKT NUTZBAR** | Die Performance Card ist nur im Jahresrückblick erreichbar; PRD B-3 und Landingpage («eine Karte zum Teilen») beschreiben sie als eigenständige Fun… |
| V10 | Verlauf und Berichte | Performance-Bereich (Datenbasis, Dimensionen, vier Karten) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V11 | Verlauf und Berichte | Vollständiger Export (JSON) und Import des Bestands | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V12 | Verlauf und Berichte | Sicherungserinnerung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| V13 | Verlauf und Berichte | Übergabedatei eines Athleten (ausgeben, aufnehmen) | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| H01 | Heute und Begleitung | Heute (Athlet): Veränderung, Lücke, nächster Test, Startkarte, Schnellstarts | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| H02 | Heute und Begleitung | Check-in (Schlaf, Befinden, Belastung) ins Tagebuch, optional mit Trainer teilen | 5 | frei | **IM PRODUKT NUTZBAR** | Teilen mit dem Trainer nur gegen nachgebildeten Server geprüft |
| H03 | Heute und Begleitung | Wochenrückblick | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| H04 | Heute und Begleitung | Montagsbrief mit Wochenziel gegen Ist | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| H05 | Heute und Begleitung | Fragen an KYDON (feste Fragen, Zahlenwächter) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| H06 | Heute und Begleitung | Sprachmodell-Umformulierung von Antworten mit KI-Einwilligung | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Server-Funktion, Schlüssel und Region beim Inhaber; Durchlauf gegen den echten Dienst nicht belegt |
| H07 | Heute und Begleitung | Globale Suche (Übungen, Tests, Sportarten, Pläne, Ziele) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| H08 | Heute und Begleitung | Schnell-Timer über alle Bildschirme | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T01 | Training und Plan | Plan-Hub mit Woche, Karten, Begründung und Start | 5 | frei | **EXPERIMENTELL** | Einzelbewertung: Begründungen aus Regeln, die ungeprüft sind; Trainingsbereich im Build auf `preview` (`netlify.toml`) |
| T02 | Training und Plan | Planvorlagen mit Regelplätzen anpassen und übernehmen | 5 | frei | **EXPERIMENTELL** | Alle 37 Methodenregeln «ungeprüft»; fachliche Prüfung durch Experten aus (docs/regelpruefung.md) |
| T03 | Training und Plan | Programmbibliothek (16 Pläne) mit Passung zur Sportart | 5 | frei | **EXPERIMENTELL** | Einzelbewertung: 16 Pläne aus ungeprüften Methodenregeln (`src/data/library/programIndex.json`, 37/37 DRAFT_UNREVIEWED); Matrix: Entlastungswochen … |
| T04 | Training und Plan | Berechneter Plan hinter dem Prüftor (Pflichtbereiche, Zuverlässigkeit, KYDON-Coach) | 5 | frei | **EXPERIMENTELL** | Regeln ungeprüft |
| T05 | Training und Plan | Eigener Plan (Einheiten, Übungen, Woche kopieren) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T06 | Training und Plan | Trainingsblock mit Retest am Ende und Vorschlag der nächsten Phase | 5 | frei | **EXPERIMENTELL** | Einzelbewertung: Vorschlag der nächsten Phase aus ungeprüften Regeln |
| T07 | Training und Plan | Änderung einer Einheit mit Grund (Coach Override) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T08 | Training und Plan | Plankalender (Woche, Phase, Monat) mit Verschieben | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T09 | Training und Plan | Uhrzeit und Erinnerung je Einheit | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T10 | Training und Plan | Kalenderexport mit Aktualisierung und Absagen (ICS, TZID) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T11 | Training und Plan | Kalender-Abo (webcal) über Server | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Server geprüft; Abruf aus Apple/Google/Outlook steht aus |
| T12 | Training und Plan | Eigene Planvorlagen mit Versionen | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T13 | Training und Plan | Plan als Datei exportieren und importieren | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T14 | Training und Plan | Anpassung eigener und berechneter Pläne aus Rückmeldung (Versionen, Grenzen) | 5 | frei | **EXPERIMENTELL** | Anpassungsregeln fachlich ungeprüft |
| T15 | Training und Plan | Entwicklung über Blöcke (Wochenbalken, Retest-Zählung) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T16 | Training und Plan | Übungsdatenbank (128 Übungen mit Bild, Filter, eigene Übung) | 5 | frei | **IM PRODUKT NUTZBAR** | Fachliche Abnahme aller 125 Freisteller durch einen Trainer offen |
| T17 | Training und Plan | Übungsdetail (Varianten, Ersatz im gleichen Bewegungsmuster, Belastungshinweise) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T18 | Training und Plan | Plan vom Trainer an Athleten mit Konto zuweisen, Angebot annehmen/ablehnen | 4 | coach | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Server geprüft; kein Durchlauf zweier echter Konten |
| T19 | Training und Plan | Fortschritt, Sätze und Verschiebungen an den Trainer melden (Freigaben) | 4 | coach | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Server geprüft |
| T20 | Training und Plan | Supersatz und Rotation statt Wochentagen | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T21 | Training und Plan | Progressionshinweis im Satz-Logger (nur Vorschau) | 4 | frei | **EXPERIMENTELL** | Progressionsregel ungeprüft, daher nur im Vorschaubau |
| T22 | Training und Plan | Zielpace aus Testergebnis (Riegel, nur Vorschau) | 4 | frei | **EXPERIMENTELL** | Riegel-Volltext 1981 nicht gelesen; Trainingstempo-Regel (Schwelle, CS-Anteil) fehlt |
| T23 | Training und Plan | «Warum diese Einheit»: Regel, Evidenz, Prüfstatus, Quellen | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| T24 | Training und Plan | Kennzeichnung ungeprüfter Blöcke an allen Stellen | 5 | frei | **EXPERIMENTELL** | – |
| W01 | Workout-Player und Zähler | «Training starten»: Startblatt je Art (Kraft, Lauf, Rad, Mobilität) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W02 | Workout-Player und Zähler | Session-Player mit Satz-Logger, Pausenring, Fortsetzen nach Neuladen | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W03 | Workout-Player und Zähler | Freies Training (Katalogeinheit oder eigene Einheit) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W04 | Workout-Player und Zähler | Rundenuhr (Intervall, EMOM, AMRAP) mit Signalen und RPE | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W05 | Workout-Player und Zähler | Lauf mit GPS (Strecke, Intervalle, Ins Tagebuch) | 5 | frei | **IM PRODUKT NUTZBAR** | GPS nur mit nachgebildeten Positionen geprüft |
| W06 | Workout-Player und Zähler | Vollbild, Querformat und Sperre | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W07 | Workout-Player und Zähler | Workout-Zusammenfassung mit Vergleich zum letzten Mal | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W08 | Workout-Player und Zähler | Vergessene Einheit nach 3 h sichern (Trainingslog und Tagebuch) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W09 | Workout-Player und Zähler | Scheibenrechner, Satzarten, Aufwärmsätze | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| W10 | Workout-Player und Zähler | Live-Puls im Player (Bluetooth-Gurt, Zielbereich) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur mit nachgebildetem Gurt; echte Geräte und iPhone nicht verifiziert |
| W11 | Workout-Player und Zähler | Sprachansagen mit eingebauter Frauen-/Männerstimme in 8 Sprachen | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur Zuordnung geprüft; Wiedergabe, Lautstärke und Muttersprachler-Abnahme am Gerät offen |
| W12 | Workout-Player und Zähler | Kamera-Wiederholungszähler (24 Übungsregeln, Kniebeugentiefe nur Vorschau) | 4 | frei | **EXPERIMENTELL** | Einzelbewertung: Zähler läuft im Auslieferungsbau; Genauigkeit an Telefonvideos nicht belegt, Tiefe nur Vorschau (`docs/r12/echtgeraete-pruefmodus.… |
| W13 | Workout-Player und Zähler | Schlagzähler über Bewegungssensor in der Rundenuhr (nur Vorschau) | 4 | frei | **EXPERIMENTELL** | Einzelbewertung: Vorschau; Matrix nennt Bewegungssensor, Code (`src/domain/punchCounter.ts`) zählt Mikrofonpegel; Genauigkeit ungeprüft; Matrix: Nu… |
| A01 | Bewegungsanalyse | Laufanalyse aus Video (Schrittfrequenz, Kontaktzeit ab 100 B/s, Fußaufsatz) | 4 | frei | **EXPERIMENTELL** | Einzelbewertung: nur synthetisch geprüft (Stufe 3); kein echtes Laufvideo, keine Kennzahl gegen Referenz (`docs/r12/laufanalyse.md`); Matrix: Nur k… |
| A02 | Bewegungsanalyse | Hantelweg aus Video (Bahn, Wiederholungen, relatives Tempo; m/s nur Vorschau) | 4 | frei | **EXPERIMENTELL** | Einzelbewertung: Weg aus Video; m/s nur Vorschau, nicht gegen Linearwegaufnehmer geprüft (`docs/r12/hantelanalyse.md`); Matrix: m/s nicht gegen Lin… |
| D01 | Tagebuch, Trainingslog und Belastung | Tagebuch light (Gewicht, Schlaf, Energie, Einheiten) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| D02 | Tagebuch, Trainingslog und Belastung | Volles Tagebuch (zuschaltbare Felder) | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| D03 | Tagebuch, Trainingslog und Belastung | Trainingslog mit Sätzen, e1RM, Volumen | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| D04 | Tagebuch, Trainingslog und Belastung | Muskelkarte und Sätze je Muskel | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| D05 | Tagebuch, Trainingslog und Belastung | Import aus Strong und Hevy | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| D06 | Tagebuch, Trainingslog und Belastung | Belastung 7/28/90 Tage, zwölf Wochen, Monotonie | 5 | plus | **IM PRODUKT NUTZBAR** | – |
| D07 | Tagebuch, Trainingslog und Belastung | Cockpit-Signale mit Schwellen und Entscheidungslog mit Wirkungsprüfung | 5 | pro | **IM PRODUKT NUTZBAR** | – |
| D08 | Tagebuch, Trainingslog und Belastung | Tageskontext gegen die eigene 28-Tage-Bandbreite | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| D09 | Tagebuch, Trainingslog und Belastung | Läufe: Import aus Strava-/Garmin-Export und FIT, Auswertung (Form, Prognose) | 5 | pro | **IM PRODUKT NUTZBAR** | Keine Konto-Anbindung an Strava/Garmin (nur Dateiexport); Entscheidung F4 offen (docs/entscheidungen.md) |
| D10 | Tagebuch, Trainingslog und Belastung | Rennwetter für Wettkampfort und -tag (Open-Meteo) | 5 | pro | **IM PRODUKT NUTZBAR** | – |
| N01 | Ernährung und Fuel | Ernährung: Mahlzeiten, Makros, kuratierter Kern (245 Einträge) | 5 | pro | **IM PRODUKT NUTZBAR** | – |
| N02 | Ernährung und Fuel | Lebensmittelsuche über Open Food Facts (ODbL) | 4 | pro | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildete Antworten geprüft |
| N03 | Ernährung und Fuel | Energiebedarf (Grundumsatz, PAL, beobachteter Umsatz) | 5 | pro | **IM PRODUKT NUTZBAR** | – |
| N04 | Ernährung und Fuel | Fuel: Tagesspanne KH/Protein, Verpflegung je Einheit, heute geplante Einheit | 5 | pro | **IM PRODUKT NUTZBAR** | Fuel ist vierter Hauptreiter der Athletenleiste, aber Pro-Merkmal: mit Bezahlweg sieht jeder freie Nutzer dort nur die Schranke (Entscheidung zur L… |
| N05 | Ernährung und Fuel | Fuel-Kontext (Hitze, Kälte, Reise) und Kampfsport-Hinweise zur Gewichtsklasse | 5 | pro | **EXPERIMENTELL** | Einzelbewertung: Fuel-Kontext und Kampfsport-Hinweise: Evidenz «low/expert», fachliche Prüfung offen; Matrix: Regeln mit Evidenz «low/expert»; fach… |
| N06 | Ernährung und Fuel | USDA-/BLS-Lebensmitteldaten | 2 | pro | **TATSÄCHLICH IMPLEMENTIERT** | Wartet auf Netzfreigabe fdc.nal.usda.gov und Lizenzfrage BLS (docs/offen.md «Nicht in meiner Hand») |
| G01 | Gesundheitsschicht (Art. 9) | Einwilligung je Kategorie, Altersgrenze 18, Widerruf löscht | 5 | elite | **IM PRODUKT NUTZBAR** | Rechtliche Entscheidung Art. 9 DSGVO / MDR-Abgrenzung offen (docs/prd.md Z-5, docs/rechtspruefung-art9-mdr.md) |
| G02 | Gesundheitsschicht (Art. 9) | Laborwerte, Symptome, Zyklus, Medikation im Verlauf | 5 | elite | **IM PRODUKT NUTZBAR** | – |
| G03 | Gesundheitsschicht (Art. 9) | Fortschrittsfotos mit eigener Einwilligung | 4 | elite | **TATSÄCHLICH IMPLEMENTIERT** | Aufnahme am echten Gerät nicht geprüft |
| G04 | Gesundheitsschicht (Art. 9) | Ende-zu-Ende-Verschlüsselung und Abgleich der Gesundheitsschicht (Phrase) | 4 | elite | **TATSÄCHLICH IMPLEMENTIERT** | Abgleich nur gegen nachgebildeten Server; zweites Gerät mit Phrase nicht E2E durchlaufen |
| G05 | Gesundheitsschicht (Art. 9) | Freigabe einzelner Kategorien an den Trainer, Trainerseite «Freigaben» | 4 | elite | **TATSÄCHLICH IMPLEMENTIERT** | Freigabe Athlet → Trainer nicht mit zwei Konten durchlaufen |
| G06 | Gesundheitsschicht (Art. 9) | Peak Week als Protokoll (ohne Vorgaben) | 5 | elite | **IM PRODUKT NUTZBAR** | – |
| G07 | Gesundheitsschicht (Art. 9) | Energieverfügbarkeit aus Gewicht, Aufnahme und Trainingsumsatz | 5 | elite | **IM PRODUKT NUTZBAR** | – |
| C01 | Trainer und Team | Trainer-Heute: Teamstatus, Priorität, Copilot-Entwürfe | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C02 | Trainer und Team | Athletenliste mit benannten Gründen, Filter, Wechsel | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C03 | Trainer und Team | Athleten anlegen, umschalten, archivieren, löschen | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C04 | Trainer und Team | Einwilligung betreuter Athleten (Minderjährige, Widerruf, Volljährigkeit) | 5 | coach | **IM PRODUKT NUTZBAR** | App gibt ausdrücklich keine Rechtsberatung; Formular-Inhalt rechtlich nicht geprüft |
| C05 | Trainer und Team | Athletenvergleich | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C06 | Trainer und Team | Gruppenbericht (druckbar) | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C07 | Trainer und Team | Gruppen-Heatmap | 5 | coach_start | **IM PRODUKT NUTZBAR** | – |
| C08 | Trainer und Team | Wirksamkeitsnachweis je Athlet | 5 | coach | **IM PRODUKT NUTZBAR** | Reaktionszeit: erste/letzte Messung nicht gerätegetrennt (docs/offen.md) |
| C09 | Trainer und Team | Wochenbericht für Athlet, Eltern, Verband mit Bestätigung | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C10 | Trainer und Team | Trainingsschwerpunkte je Athlet | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C11 | Trainer und Team | Teamsignale, Muster, Verfügbarkeit und Neuzugang | 4 | coach | **TATSÄCHLICH IMPLEMENTIERT** | Nur Anzeige geprüft |
| C12 | Trainer und Team | Teams: Einladung per Link, Beitreten, Rollen, mehrere Trainer | 4 | coach_team | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Server; Einladung → Beitritt mit zwei echten Konten nicht durchlaufen |
| C13 | Trainer und Team | Notizen je Athlet | 5 | coach | **IM PRODUKT NUTZBAR** | – |
| C14 | Trainer und Team | Push-Nachricht des Trainers an verbundene Athleten | 4 | coach | **TATSÄCHLICH IMPLEMENTIERT** | Zustellung am echten Gerät nicht belegt |
| C15 | Trainer und Team | Eigenes Branding (Organisation, Logo im Bericht) | 5 | coach_team | **IM PRODUKT NUTZBAR** | Merkmal whiteLabel (ab Coach Team) wird nicht gesperrt |
| C16 | Trainer und Team | Check-ins der Athleten beim Trainer (Abweichung von der eigenen Baseline) | 4 | coach | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Server |
| C17 | Trainer und Team | Athletengrenze je Trainerstufe mit 14-Tage-Frist, nie mitten am Testtag sperren | 4 | coach | **TATSÄCHLICH IMPLEMENTIERT** | Wirkt nur mit VITE_BILLING=on; im Auslieferungsbau aus |
| C18 | Trainer und Team | Höchstalter je Test für die Coach-Empfehlung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| C19 | Trainer und Team | Annahme des Auftragsverarbeitungsvertrags (AVV) durch Trainer | 5 | coach | **IM PRODUKT NUTZBAR** | AVV-Text ohne anwaltliche Prüfung |
| S01 | Abgleich und Datenhaltung | Automatischer Abgleich mit dem Konto, abschaltbar mit Folgen-Fenster | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Server; Durchlauf gegen Supabase steht als Betriebsprüfung aus (docs/ausbau.md) |
| S02 | Abgleich und Datenhaltung | Konfliktbehandlung und Löschungen über Geräte (Grabsteine, Zeitreihen getrennt) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Kein Zwei-Geräte-Durchlauf |
| S03 | Abgleich und Datenhaltung | Gesundheitsnahe Felder nur mit Einwilligung im Abgleich | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Nur gegen nachgebildeten Server |
| S04 | Abgleich und Datenhaltung | Lokaler Bestand mit Schema 48, Migrationen, Quarantäne kaputter Einträge | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| S05 | Abgleich und Datenhaltung | Zweitschrift in IndexedDB, Wiederherstellung nach Speicherräumung | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| S06 | Abgleich und Datenhaltung | Offline-Betrieb als PWA (Vorab-Cache, Übungsbilder CacheFirst) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Offline-Durchlauf nur als Mockup-Lauf (mockups/r10-offline.spec.ts), kein Prüffall in tests/ |
| S07 | Abgleich und Datenhaltung | Hinweis auf neue App-Fassung (Service-Worker-Update) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Kein Prüffall |
| U01 | Benachrichtigungen | Web-Push: Fälligkeit, Testtermin, Wettkampf, Training, Montagsbrief (Themen wählbar) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Zustellung (VAPID, Cron) am echten Gerät nicht belegt; iOS nur als installierte Web-App |
| U02 | Benachrichtigungen | Admin-Rundnachricht an alle Geräte | 4 | unbekannt | **TATSÄCHLICH IMPLEMENTIERT** | Admin-Oberfläche nur deutsch (bewusst intern; als Ausnahme von Regel 10 nicht dokumentiert) |
| Z01 | Stufen und Bezahlung | Preisseite mit Stufen, Vergleich, Trainer-Anfrage | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| Z02 | Stufen und Bezahlung | Bezahlschranke je Merkmal | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Im Auslieferungsbau aus (VITE_BILLING nicht gesetzt) – heute ist alles frei |
| Z03 | Stufen und Bezahlung | Stripe-Kasse, Kundenportal, Stufenwechsel, Webhook | 3 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Stripe nicht eingerichtet (Preise, Webhook-Ereignisse); nur mit VITE_BILLING=on erreichbar |
| Z04 | Stufen und Bezahlung | Gründerpreis −30 % für die ersten 100 Trainer | 3 | coach | **TATSÄCHLICH IMPLEMENTIERT** | Stripe-Gutschein fehlt; VITE_FOUNDER_OFFER nicht gesetzt |
| Z05 | Stufen und Bezahlung | Termin-Pass: Zielwerte des konkreten Einstellungstests | 0 | termin | **NICHT VORHANDEN** | Einzelbewertung: wird verkauft, aber nicht gebaut (Matrix Z05); Matrix: Merkmal wird verkauft (69 €, Landingpage «Zielwerte deines Einstellungstest… |
| Z06 | Stufen und Bezahlung | Mehrere Athleten in einem Athletenkonto (Plus/Pro/Elite: 3) | 2 | plus | **TATSÄCHLICH IMPLEMENTIERT** | Athletenumschalter nur in der Trainerrolle; im Einzelmodus kein Weg zu weiteren Athleten |
| Z07 | Stufen und Bezahlung | Konversionshinweis «Für diesen Test liegt eine belegte Referenz vor – Plus zeigt dir, wo du stehst» | 0 | frei | **NICHT VORHANDEN** | Einzelbewertung: nur in `docs/preise.md` beschrieben; Matrix: In docs/preise.md beschrieben, nicht gebaut; setzt durchgesetzte Perzentil-Schranke v… |
| R01 | Recht und Datenschutz | Rechtstexte vor dem Tor erreichbar (Impressum, Datenschutz, Nutzungsbedingungen, AVV) | 5 | frei | **IM PRODUKT NUTZBAR** | Rechtstexte nur DE/EN; ohne anwaltliche Prüfung |
| R02 | Recht und Datenschutz | Impressum mit Betreiberangaben (§ 5 DDG) | 2 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Alle Betreiberfelder leer (OPERATOR in src/data/operator.ts); Impressum meldet fehlende Pflichtangaben |
| R03 | Recht und Datenschutz | Nutzungsstatistik nur mit Einwilligung (eigene Erfassung, ohne IP) | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| R04 | Recht und Datenschutz | Analytics-Dashboard für den Betreiber | 4 | unbekannt | **TATSÄCHLICH IMPLEMENTIERT** | Daten nur gegen nachgebildeten Server |
| R05 | Recht und Datenschutz | Fehlererfassung im Client | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Kein Prüffall für die Erfassung selbst |
| X01 | Plattform und Qualität | Acht Sprachen (de, en, fr, es, nl, da, nb, sv) | 5 | frei | **IM PRODUKT NUTZBAR** | Stufenpreise bei der Registrierung nur deutsch (src/features/auth/account.ts:58–79) |
| X02 | Plattform und Qualität | Farbschema hell/dunkel mit Design-Tokens | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| X03 | Plattform und Qualität | Barrierefreiheit (Tastatur, Namen, Kontrast, reduzierte Bewegung) | 5 | frei | **IM PRODUKT NUTZBAR** | Bildschirmleser (TalkBack/VoiceOver) und Systemschriftgrösse nur strukturell, nicht am Gerät geprüft |
| X04 | Plattform und Qualität | Telefon, Tablet, Desktop ohne seitliches Überlaufen | 5 | frei | **IM PRODUKT NUTZBAR** | Glas-Effekte auf schwächeren Android-Geräten nicht gemessen |
| X05 | Plattform und Qualität | Navigation: Dock mit fünf/sechs Bereichen, «Mehr», Kopfzeile ab 1024 px | 5 | frei | **IM PRODUKT NUTZBAR** | – |
| X06 | Plattform und Qualität | App-Store-Version (Capacitor) mit Brustgurt auf dem iPhone | 0 | unbekannt | **GEPLANT** | Einzelbewertung: Capacitor-Fassung, `docs/native-app.md`, `docs/store-weg.md`; Matrix: Geplant (docs/native-app.md, docs/store-weg.md); Landingpage… |
| X07 | Plattform und Qualität | Wearable- und Gesundheitsanbindungen (Tabelle health_connections) | 0 | unbekannt | **NICHT VORHANDEN** | Einzelbewertung: Tabelle `health_connections` mit RLS vorbereitet, kein Client-Code; Matrix: Tabelle mit RLS vorbereitet, kein Client-Code |
| X08 | Plattform und Qualität | Landingpage (8 Sprachen, eigener Bau) | 4 | frei | **TATSÄCHLICH IMPLEMENTIERT** | Kein Prüffall in tests/ |


---

## 9. Methodik und Grenzen

- **Quellen:** Alle Aussagen stammen aus Repository-Dokumenten, Code, Konfiguration und Test- und Prüfständen, die im Repo beschrieben sind. Die Datensätze selbst (Zenodo, UI-PRMD, MyDeadlift) habe ich nicht heruntergeladen. Die Ergebnisse übernehme ich aus den Repo-Dokumenten.
- **Prüfungen, die ich selbst gemacht habe:** `checkLocale.mjs` für fr, es, sv, da, nb, nl (alle vollständig), Zählung der Dateien in `public/uebungen`, `src/data/library/`, `src/data/cameraExercises.ts`, `src/data/references*.ts`, `netlify.toml` und `.env.example`, Auswertung der Matrix-Datei, Prüfung der Schranken in `src/App.tsx` und `src/features/motion/`.
- **Nicht geprüft:** Einzelne Testkatalog-Zahl (160) habe ich nicht nachgezählt. Die Zählung der Kamera-Regeln erfolgte über ein Muster (`count:`), nicht über die Ausführung der Datei.
- **Keine Ausführung:** Ich habe weder den Build noch die Prüffälle gestartet. Die Aussagen zum Verhalten stammen aus Dokumenten und Quelltext.
- **Keine Kontaktaufnahme und keine Konten.** Es wurden keine kostenpflichtigen Dienste genutzt.
- **Keine Bewertung von Wettbewerbern** in diesem Paket.

---

## 10. Hinweise für die Gesamtbewertung (Paket M)

- Die Kamerazählung ist der Kern der Bewegungsanalyse. Ihre Genauigkeit an Telefonvideos ist die zentrale offene Frage für jede Marktaussage über das Verkaufsargument Bewegungsanalyse.
- Die Trainingsplanung ist im Auslieferungsbau eine Vorschau. Eine Marktaussage darüber muss das berücksichtigen.
- Die Monetarisierung ist unbelegt, weil die Schranken aus sind.
- Für Paket M: Die offenen Entscheidungen des Inhabers stehen in Abschnitt 7 und in `docs/offen.md`.
