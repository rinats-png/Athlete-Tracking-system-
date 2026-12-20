# R13.22-N — Fehlzählungen auf Negativbeispielen: Ursachen, zweistufige Erkennung, Ziele

Stand: 20.12.2026 · Repository-Stand `ae669ea` (Branch `kydon-redesign`) · Paket R13.22-N · Prüfstand, **kein Produktcode geändert**.

Werkzeug: `tools/motion-validation/zweistufig/` · Zwischenspeicher und Ergebnisse (nicht im Repository):
`/home/user/kydon-daten/_ergebnisse/r13-22n/` · Kopien dieser Seite: `docs/r13/r13-22-ursachenmatrix.{csv,json}`,
`docs/r13/r13-22-auswertung.json` · Dashboard-Berichte `…/berichte/r13-22n-*.json`.

## 1. Kurzfassung

1. **86 Fälle** des V-Prüfsatzes (Entwicklung + Kalibrierung) zählen unter einer falschen Regel mindestens eine Wiederholung:
   33 real, 28 real_verändert, 25 synthetisch. Jeder Fall steht in der Ursachenmatrix (§3, CSV/JSON/Markdown).
2. **Die reale Fehlzählrate setzt sich aus zwei Bewegungen zusammen** — 21 Fälle stehendes Beinheben (131 Zählungen),
   12 Fälle Seitausfallschritt (64 Zählungen). Beide sind kinematisch verschieden zu erklären:
   - **Beinheben**: ein Fuß hebt sich 1,0–2,1 Rumpflängen. In M/F/S und RTMPose-MyDeadlift hebt kein
     Positivsatz einen Fuß über 0,32 Rumpflängen. Mit Markerdaten **vollständig trennbar**.
   - **Seitausfallschritt** (Seitenansicht): Kniewinkel, Hüftweg und Fußkontakt gleichen einer Kniebeuge.
     Das trennende Merkmal (Beinasymmetrie) gilt nur, wenn die abgewandte Seite zuverlässig gemessen ist;
     im V-Satz ist sie das per Annahme nicht (Sichtbarkeit 0,6). **Mit den vorhandenen Merkmalen nicht trennbar.**
3. **Zweistufige Erkennung** (Stufe 1 «ist die Bewegung mit der gewählten Übung vereinbar?», danach der unveränderte Zähler als Stufe 2):
   Stufe 1 ist ein reiner Nachfilter, sie entfernt Zählungen und fügt nie welche hinzu.
   Die Variante **`fuss2`** senkt die reale Fehlzählrate von **33/311 = 10,6 % auf 12/311 = 3,9 %**
   (Wilson 95 %: [7,7; 14,5] → [2,2; 6,6]), bei **null verlorenen richtigen Zählungen** in M, F, S, MyDeadlift
   (MediaPipe, RTMPose-Schwelle, RTMPose-roh). real_verändert und synthetisch ändern sich nicht (andere Ursachen).
4. **Einschränkung, die man nicht übersehen darf**: `fuss2` benutzt ein einziges Merkmal («anhaltendes Abheben eines Fußes»), das nach
   Sichtung der Fehlzählungen gewählt wurde; die Grenzen (0,5 bzw. 0,6 Rumpflängen) wurden auf allen Entwicklungsdaten gewählt.
   Es gibt dafür **keinen unabhängigen Schätzer** (§4.3, §9). Die Leave-one-subject-out-Werte der angepassten Varianten
   (`regel`, `logistisch`) sind unverzerrt für das Anpassungsverfahren, aber schlechter.
5. **Entwicklungsziele** (< 5 / < 2 / < 1 %): real **kurzfristig nur als Punktschätzung** erreicht (3,9 %, obere Grenze 6,6 %), **nicht nachweisbar**;
   mittel- und langfristig nicht erreicht. Für den Nachweis von 1 % braucht es bei 0 Fehlern ≥ 381 Negativfälle je Herkunft (§6).
6. **Empfehlung** (§8): `fuss2` als Stufe 1 in den Produktcode, **nach** der unabhängigen Prüfung (R13-Q) und mit Entscheidung der Fachlogik;
   Seitausfallschritt, aufgehobene/abgelegte Hanteln und Hinsetzen bleiben ungelöst und gehören in «Vorschlag – bitte bestätigen».

## 2. Datengrundlage und Bezugsgrößen

V-Prüfsatz `tools/motion-validation/mehrfach/` (2 297 Fälle; hier **nur Entwicklung und Kalibrierung**, Testgruppen nie geöffnet).
Die Zählung stammt vom unveränderten Zähler der App (`src/domain/repCounter.ts`, Stand `ae669ea`); die Basiswerte stimmen mit
`r13-20-mehrfach.md` überein (33/311, 28/432, 25/155).

| Herkunft | Negativfälle | Personen | Quelle der Punkte |
|---|---|---|---|
| real | 311 | 7 | F: UI-PRMD (Vicon-Marker → 33 Punkte, Lochkamera, Rauschen σ 0,4 %) |
| real_verändert | 432 (davon 216 fremde Bewegung, 144 Teilwiederholung) | 8 | M: Ermüdungs-Kniebeugen, verändert (Abbruch 50 %/30 %, andere Regel) |
| synthetisch | 155 | 5 | Generator `tests/motion` |

**Posenmodell: keines.** Im V-Satz sind die Gelenkpunkte projizierte Marker (M, F) oder Generatorpunkte (S). Die Merkmale wurden zusätzlich
an echten Posenmodellen geprüft, soweit Positivvideos vorliegen (MyDeadlift-Entwicklung, 131 Videos × MediaPipe / RTMPose-Schwelle / RTMPose-roh);
echte **Negativvideos** mit Posenmodell gibt es nicht (§7).

**Bezugsgrößen** (immer mit angegeben, nie vermischt):

| Größe | Definition |
|---|---|
| Fehlzählrate | Anteil Negativfälle mit ≥ 1 Zählung (Wilson 95 % und Bootstrap über Personen, 1 000 Läufe, fester Keim) |
| Zählungen je Fall | alle Fehlzählungen ÷ alle Negativfälle der Menge |
| Fehlzählungen je Minute | alle Fehlzählungen ÷ Aufnahmezeit der Fälle (Dauer aus dem Prüfsatz) |
| Tatsächlich korrekte Wiederholung | Zählung, die einer markierten Wiederholung zugeordnet ist |
| Zufällig richtige Gesamtzahl | erkannte Zahl = wahre Zahl, aber nicht alle Zählungen sind echte Wiederholungen |

Zufällig richtige Gesamtzahl wird nie als Treffer gezählt: Trefferquote und Präzision laufen über die zugeordneten Ereignisse (`vergleicheZaehlung`).

## 3. Ursachenmatrix

Vollständig: `docs/r13/r13-22-ursachenmatrix.csv` (Semikolon, UTF-8) und `.json`; Markdown-Tabelle in `…/r13-22n/ursachen/ursachenmatrix.md`.
Spalten: Fall, Herkunft, Quelle, Gruppe, Person, Kategorie, tatsächlich ausgeführte Bewegung, gewählte Regel, fälschlich erkannte Übung,
Posenmodell (Marker, gekennzeichnet), Perspektive, beteiligte Gelenke (Winkel, Umfang, Fußabheben, Beinungleichheit),
auslösende Regel/Merkmale, Bewegungsphase (F: Episode der Autoren; S: Generator-Abschnitt; M: Abbruch-Nr.), Sichtbarkeit (Zyklus, schlechtere Seite, Ansicht),
Anzahl der Fehlzählungen, Dauer, Rolle, Stufe-1-Wirkung, mögliche Gegenmaßnahme.

Zusammenfassung (Fälle · Zählungen · Personen):

| Herkunft | Bewegung | Fälle | Zählungen | Personen | Regeln, unter denen gezählt wurde | Ursache | Stufe 1 (`fuss2`) | Gegenmaßnahme |
|---|---|---:|---:|---:|---|---|---|---|
| real | stehendes Beinheben | 21 | 131 | 6 | Kniebeuge hinten/vorn 6, Hip Hinge 6, Ausfallschritt 3, Kettlebell 6 | Ein Fuß hebt sich 1,0–2,1 Rumpflängen; Zählwinkel Knie/Hüfte läuft trotzdem durch den Mindestumfang | **alle 131 entfernt** | Stufe 1 «Fuß bleibt am Boden» |
| real | Seitausfallschritt | 12 | 64 | 7 | Kniebeuge hinten 6, vorn 4, Hip Hinge 1, Kettlebell 1 | Kniewinkel/Hüftweg wie Kniebeuge; Beinasymmetrie nur mit zuverlässiger abgewandter Seite messbar (hier 0,6) | keine | Frontalansicht oder Tiefenschätzung; sonst «Vorschlag – bitte bestätigen» |
| real_verändert | Teilwiederholung (Abbruch 50 %/30 %) | 28 | 29 | 6 | Frontkniebeuge 27, Kettlebell 1 (Goblet unter fremder Regel) | Bewegung passt zur Übung, ist nur nicht vollständig | keine (richtigerweise) | Stufe 2: Teilwiederholungsschutz (R13.22-T) |
| synthetisch | Teilwiederholungen | 7 | 9 | 3 | Frontkniebeuge, Kreuzheben, Hip Hinge | wie oben | keine | Stufe 2 |
| synthetisch | fremde Übung unter anderer Regel | 3 | 17 | 3 | z. B. Ausfallschritt unter Kniebeugeregel | Bewegungen sind kinematisch verwandt | keine | Satzkontext, «Vorschlag – bitte bestätigen» |
| synthetisch | Störung: aufheben 6, ablegen 4, hinsetzen_aufstehen 4, zufall 1 | 15 | 15 | — | Kniebeuge, Ausfallschritt, Hip Hinge | einzelner Zyklus ohne Satzkontext; Aufheben/Ablegen/Hinsetzen gleichen Kniebeuge und Hüftbeuge | keine | Satzkontext (ähnliche Zyklen, Hantel sichtbar) oder Bestätigung |

Beobachtung: **27 der 28** real_veränderten Fehlzählungen und 7 der 25 synthetischen sind Teilwiederholungen — ein Stufe-2-Problem, nicht Stufe 1.
Die Stufe-1-Frage (übungsfremde Bewegung) betrifft real 33, real_verändert 1, synthetisch 18 Fälle.

Perspektive: real und real_verändert nur `seite_rechts`, synthetisch `seite_links`; eine Frontalansicht gibt es im Negativsatz nicht.
Sichtbarkeit: Zyklus 0,95 (nahe Seite) / 0,6 (schlechtere Seite) — beides **Annahme des Prüfsatzes**, keine Messung.

## 4. Zweistufige Erkennung im Prüfstand

### 4.1 Aufbau

- **Stufe 1** («Bewegung mit der gewählten Übung vereinbar?») rechnet Merkmale je Zählzyklus aus den 33 Punkten (`merkmale.ts`, Version `stufe1-merkmale-v2`):
  Abheben beider Knöchel (Rumpflängen), Wechsel der Knöchelhöhen-Differenz, Beinasymmetrie (Knie), Umfang von Knie/Hüfte/Rumpf, Hüftsenkung, Sichtbarkeit der schlechteren Seite.
  Maßstab ist die Rumpflänge. Beidseitige Merkmale gelten nur, wenn die schlechtere Seite ≥ 0,7 sichtbar ist («nicht zuverlässig» entscheidet nie).
- **Stufe 2** ist der Zähler der App, unverändert.
- Stufe 1 **entfernt** nur Zählungen. Eingabe sind ausschließlich die Merkmale und die Regelkennung; keine Dateinamen, keine Referenzlabels
  (Prüffall `zweistufig.test.mjs`, «Stufe 1 entscheidet nur aus Merkmalen»).
- Positive **und** negative Merkmale: positive Merkmale (Mindestumfang, Pflichtmerkmale der Bewegungsmodelle) prüft weiter der Zähler;
  Stufe 1 ergänzt negative («Fuß hebt ab», «Beine ungleich», «Hüfte senkt sich nicht»).

### 4.2 Varianten (alle festgelegt in `verfahren-n.json`)

| Variante | Beschreibung | Anpassung |
|---|---|---|
| `direkt` | Zähler der App allein | — |
| `fuss` | anhaltendes Abheben eines Fußes: `abhebenP80 > 0,5` Rumpflängen | fest, vorab (0,5 aus dem Abstand der Verteilungen) |
| **`fuss2`** | `abhebenP80 > 0,5` **und** `knoechelWechsel > 0,6` (Wechsel der Fußhöhen-Differenz); fehlt das zweite Merkmal, wird nichts entfernt | fest, **nachträglich** nach Sichtung der 4 MediaPipe-Ausreißer-Videos (siehe unten) |
| `regel` | Quantilschranken je Familie (Kniebeuge, Hüfte, Ausfallschritt) aus den Trainings-Positiven, strengste Stufe mit innerer Retention ≥ 99 % | Leave-one-subject-out |
| `regel-sauber` | wie `regel`, beidseitige Merkmale ab Sichtbarkeit 0,5 | Leave-one-subject-out |
| `logistisch` | L2-Logistik auf Abweichungsmerkmalen (Top-4 nach AUC auf der Trainingsfalte), Schwelle behält 99 % der Positiven | Leave-one-subject-out |

Leave-one-subject-out: Falte = eine Person (`M`, `F`, `S` getrennt; MyDeadlift-Personen mit allen drei Punktquellen derselben Person in einer Falte).
Merkmalsauswahl und Schranken nur auf den Trainingsfalten.

**Warum `fuss2` statt `fuss`:** `fuss` verliert 4 von 131 MediaPipe-Videos (3,1 Prozentpunkte exakt): drei von S05 (abhebenP80 1,05–1,52) und eines von S01 (0,53). Die Knöchelspur
des Modells springt dort (falsche Gelenkpunkte, vgl. Seitenwechsel-Fehler R13.20-K). Alleine über `abhebenP80` sind sie von Beinheben (≥ 1,03) nicht trennbar.
Beim Beinheben wechselt dagegen die Fußhöhen-Differenz klar (`knoechelWechsel` ≥ 1,17), bei den vier Ausreißern nicht (0,19 / 0,34 / 0,53 / nicht messbar). Diese Entscheidung ist **eine Anpassung nach Sichtung** der Entwicklungsdaten und ist so gekennzeichnet.

### 4.3 Ergebnis Negativfälle (Anteil Fälle mit ≥ 1 Zählung)

| Herkunft | Variante | Fälle mit Zählung | Rate | Wilson 95 % | Bootstrap (Personen) | Zählungen | je Fall | je Minute |
|---|---|---:|---:|---|---|---:|---:|---:|
| real | direkt | 33/311 | 10,6 % | [7,7; 14,5] | [7,1; 14,1] | 195 | 0,63 | 1,48 |
| real | fuss / **fuss2** | 12/311 | 3,9 % | [2,2; 6,6] | [3,0; 4,7] | 64 | 0,21 | 0,49 |
| real | regel (LOSO) | 12/311 | 3,9 % | [2,2; 6,6] | [3,0; 4,7] | 64 | 0,21 | 0,49 |
| real | regel-sauber (LOSO) | 5/311 | 1,6 % | [0,7; 3,7] | [0,3; 3,2] | 16 | 0,05 | 0,12 |
| real | logistisch (LOSO) | 14/311 | 4,5 % | [2,7; 7,4] | [1,9; 6,6] | 56 | 0,18 | 0,42 |
| real_verändert | direkt / fuss / fuss2 | 28/432 | 6,5 % | [4,5; 9,2] | [2,8; 10,4] | 29 | 0,07 | 0,20 |
| real_verändert | regel / regel-sauber | 14/432 | 3,2 % | [1,9; 5,4] | [0,2; 7,6] | 14 | 0,03 | 0,09 |
| real_verändert | logistisch | 12/432 | 2,8 % | [1,6; 4,8] | [0,7; 5,6] | 12 | 0,03 | 0,08 |
| synthetisch | direkt / fuss / fuss2 | 25/155 | 16,1 % | [11,2; 22,7] | [14,0; 17,8] | 41 | 0,27 | 1,23 |
| synthetisch | regel / regel-sauber | 21/155 | 13,5 % | [9,0; 19,8] | [11,4; 15,9] | 33 | 0,21 | 0,99 |
| synthetisch | logistisch | 13/155 | 8,4 % | [5,0; 13,8] | [6,4; 11,5] | 15 | 0,10 | 0,45 |

Hinweis `regel-sauber`: 5/311 real, aber 9 von 131 MediaPipe-Videos als «genau eine Zählung» verloren (siehe 4.4) — das Ergebnis hängt davon ab, dass die Punkte sauber sind.
Der Rückgang von `regel`/`logistisch` bei real_verändert (27 → 11–13 Teilwiederholungen) kommt von Merkmalen wie Hüftsenkung und Beinpaar-Umfang, **nicht** von einer Übungsfremdheit — das ist faktisch ein Teilwiederholungsschutz durch die Hintertür und gehört fachlich nach Stufe 2.

### 4.4 Positiv-Verlust (richtig gezählte Wiederholungen und exakte Sätze)

Positive Sätze mit eigener Regel; «richtige Zählungen» = zugeordnete Ereignisse; MyDeadlift = Videos mit genau einer Zählung.

| Variante | real (98 Sätze): richtige Zählungen | real_verändert (759): richtige Zählungen | synthetisch (192): richtige Zählungen | MyDeadlift MediaPipe | RTMPose-Schwelle | RTMPose-roh |
|---|---|---|---|---|---|---|
| direkt | 1 065/1 202 (88,6 %) | 5 246/6 182 (84,9 %) | 1 190/1 228 (96,9 %) | 103/131 | 120/131 | 106/131 |
| fuss | 1 065 | 5 246 | 1 190 | **99** (−4) | 120 | 106 |
| **fuss2** | 1 065 | 5 246 | 1 190 | **103** (±0) | 120 | 106 |
| regel | 1 064 | 5 246 | 1 156 (−34) | 97 (−6) | 120 | 106 |
| regel-sauber | 1 063 | 5 246 | 1 156 (−34) | 94 (−9) | 120 | 106 |
| logistisch | 1 049 | 5 220 | 1 132 (−58) | 99 (−4) | 120 | 106 |

Die angepassten Varianten kosten richtige Zählungen, vor allem synthetisch (andere Körperbauten als Training) und auf MediaPipe-Realdaten;
`fuss`/`fuss2` kosten in den Prüfsätzen nichts. `fuss2` hat damit gegenüber `direkt` **keinen messbaren Nachteil** auf den vorhandenen Positiven.

### 4.5 Gegenprobe über die offizielle Schnittstelle

`variante-fuss2.ts` bindet dieselbe Stufe 1 an die Schnittstelle von `npm run motion:mehrfach` an:

```bash
flock /home/user/kydon-daten/_rechenlauf.lock nice -n 19 \
  npm run motion:mehrfach -- --variante tools/motion-validation/zweistufig/variante-fuss2.ts --name zweistufig-fuss2
```

Ergebnis der Gegenprobe: siehe §10.

## 5. Statistik getrennt (Auftragspunkt 5)

Vollständig in `docs/r13/r13-22-auswertung.json` (`varianten.<variante>.getrennt.<herkunft>`): je Video (Satz), je Person, je Übung, je Perspektive, je Quelle, je Ereignis,
schlechteste Person, Median je Person, Anteil zuverlässig auswertbar, zufällig richtige Gesamtzahl. Für `direkt`, `fuss`, `fuss2` sind die Positivwerte identisch.

| Herkunft | zuverlässig auswertbar | Sätze mit richtiger Gesamtzahl | davon zufällig (erkannt = wahr, korrekt < wahr) | Treffer / Präzision je Ereignis | Median je Person (Trefferquote) | schlechteste Person | Bootstrap Trefferquote (Personen) |
|---|---:|---:|---:|---|---|---|---|
| real (98 Sätze, 15 Personen) | 100 % | 65 | 0 | 0,886 / 1,000 | 0,95 | S04: 0,504 (9 Sätze) | [0,785; 0,969] |
| real_verändert (759 Sätze) | 81,8 % | 438 | 2 | 0,849 / 0,998 | 0,982 | S04: 0,491 (90 Sätze) | [0,733; 0,964] |
| synthetisch (192 Sätze, 5 Personen) | 95,8 % | 133 | 7 | 0,969 / 0,950 | 0,973 | klein_breit: 0,954 | [0,959; 0,978] |

- Je Perspektive: real nur Seite rechts; real_verändert Seite rechts 0,885 (517 Sätze), Seite links 0,878 (85); **Front: nur 22 % der 85 Sätze auswertbar und davon 0 von 245 Wiederholungen gezählt; Schräg 45°: 0 % auswertbar** (die App lehnt die Ansicht ab, das ist beabsichtigt).
- Je Übung real: Deep Squat 0,864 (14), Goblet-Kniebeuge 0,884 (72), Inline-Lunge 0,925 (12).
- Synthetisch: **62 falsch positive Zählungen in 192 Sätzen**, davon die Störungen; die Gesamtzahl stimmt in 7 Sätzen nur zufällig. Eine gezählte Scheinbewegung bei verworfener echter Wiederholung zählt hier nicht als Treffer.
- Die Videoebene (n = 98 reale Sätze) trägt keine Aussage über «Überlegenheit über Personen»: Personen sind die Einheit (Bootstrap), die Intervalle sind breit.
- Alle Werte sind **Entwicklungsdaten**; Testgruppen wurden nicht geöffnet.

## 6. Entwicklungsziele und Aussagekraft

Bezug: Anteil Negativfälle mit ≥ 1 Zählung. «Nachgewiesen» heißt: obere Wilson-Grenze liegt unter dem Ziel.

| Herkunft | Variante | Rate | oberes Wilson | < 5 % (kurz) | < 2 % (mittel) | < 1 % (lang) |
|---|---|---:|---:|---|---|---|
| real | direkt | 10,6 % | 14,5 % | nicht erreicht | nicht erreicht | nicht erreicht |
| real | **fuss2** | 3,9 % | 6,6 % | **Punktschätzung erreicht, nicht nachweisbar** | nicht erreicht | nicht erreicht |
| real | regel-sauber (LOSO) | 1,6 % | 3,7 % | **nachgewiesen** (aber Positiv-Verlust MediaPipe) | Punktschätzung erreicht, nicht nachweisbar | nicht erreicht |
| real_verändert | direkt / fuss2 | 6,5 % | 9,2 % | nicht erreicht | nicht erreicht | nicht erreicht |
| synthetisch | direkt / fuss2 | 16,1 % | 22,7 % | nicht erreicht | nicht erreicht | nicht erreicht |
| synthetisch | logistisch (LOSO) | 8,4 % | 13,8 % | nicht erreicht | nicht erreicht | nicht erreicht |

**Fallzahl für den Nachweis** (obere Wilson-Grenze < Ziel, bei 0 beobachteten Fehlern): < 5 %: 73 Fälle; < 2 %: 189 Fälle; **< 1 %: 381 Fälle** — **je Herkunft und je Bewegungsart**.
Vorhanden: real 311 Fälle aus 7 Personen, aber nur **zwei** Bewegungen erzeugen überhaupt Fehlzählungen (Beinheben, Seitausfallschritt); Fälle derselben Person sind nicht unabhängig
(Bootstrap über Personen: [3,0; 4,7] für `fuss2` bei nur 7 Personen). 1 % ist damit **nicht nachweisbar**, 2 % nur mit mehr Daten.

Die Zielrate ist zudem an die Bewegungsmenge gebunden: 311 reale Negativfälle bestehen aus 9 Bewegungen × 7 Personen × Regeln. Eine Rate «unter 1 %» gilt nur für diese Mischung.

## 7. Fehlende Negativdaten — Vorschläge (nichts heruntergeladen)

Die 13 geladenen Datensätze (`docs/r13/datensaetze.md`) enthalten Bewegungen, die als Negativ gegen Kniebeuge, Kreuzheben, Hip Hinge, Ausfallschritt, Kettlebell-Swing taugen.
Nutzbar sind nur Quellen, deren Lizenz die lokale Auswertung erlaubt (siehe `lizenzen.md`; NC-Quellen nur nach Freigabe). Keine Videos ansehen, keine neuen Quellen laden.

| Quelle | Bewegungen | Eignung | Hinweis |
|---|---|---|---|
| **A** Multi-View Fitness (1 042 Videos, 26 Personen, 7 Übungen, front/diagonal/side, 15 fps) | alle Übungen außer Kniebeuge als Negativ für Kniebeugeregeln und umgekehrt | **einzige Quelle mit echten Videos und Posenmodell** (MediaPipe) für echte Verwechslungen und für die Frontalansicht | Ansichten front/diagonal füllen die Lücke «Seitausfallschritt nur frontal trennbar»; 33 Dateien mit widersprüchlichen Labels ausschließen; Personen nach Testsperre trennen |
| **F** UI-PRMD, Kinect-Spalten | dieselben 10 Bewegungen mit **Kinect** statt Vicon | gleiche Negative mit echten (Kinect-)Gelenkpunkten statt Marker | Nur Marker projiziert genutzt; Kinect liefert echte Sensorfehler |
| **G** (Heben, Aufstehen, Step-ups, Sprünge, Reifenlauf) | Aufheben, Aufstehen, Step-up, Laufen | Negative für Hip Hinge/Kniebeuge ohne Satzkontext | nur Winkel-CSV, keine Gelenkpunkte → nur Zähler auf Winkelsignalen, nicht Stufe 1 |
| **D** Gehen (Walk_8km), **C** abnormale Tempi | Gehen, Laufband | Negative für «Ruhe/Gehen zählt als Wiederholung» (Lauf bei 2,0 zählt teils, B2) | D: 99 TRC (Marker 120 Hz) → projizierbar wie M/F |
| **M** Zenodo 23979972 (Marker, Ermüdungssätze) | Stehen und Pausen zwischen den Wiederholungen | Ruhe-Negative, soweit die Aufnahmen Ruhe enthalten (nicht geprüft; lange Stillstände 30/60 s sind kaum zu erwarten) | Ruhephasen vor/nach dem Satz nur aus bereits freigegebenen Gruppen schneiden |
| **N** ARKit gegen Vicon (8 Übungen, 10 Personen) | die übrigen Übungen als Negativ | **echte Handy-Erkennung** (ARKit) statt Marker | Zeitabgleich selbst; nur Entwicklungspersonen |

Priorität: A (echte Video-Negative), dann F-Kinect, dann D/G als Ruhe- und Fremdbewegung.

**R13-M-Lücke (echte Verwechslungsmatrix auf Multi-View-Datensatz A):** liegt nicht vor. Der Zwischenstand von R13-M
(`/home/user/kydon-daten/_ergebnisse/r13m/bericht-entwicklung.json`: 26 Entwicklungsvideos, MediaPipe lite, 162 Paare fremde Übung, davon 18 mit Zählung ≈ 11 %)
liegt in derselben Größenordnung wie die 10,6 % des V-Satzes, trägt aber **nicht** dieselben Merkmale (Stufe 1 wurde darauf nicht angewendet) und ist zu klein.
Ich habe diese 26 Videos hier nicht verwendet, damit die Lücke sichtbar bleibt. Sobald R13-M abgeschlossen ist, lässt sich Stufe 1 (`fuss2`) auf deren Punktdateien anwenden.

## 8. Empfehlung

**Empfohlen für den Produktcode (nach Entscheidung der Fachlogik und nach R13-Q): Stufe 1 `fuss2`** — als neues Pflichtmerkmal der Bewegungsmodelle für die Regeln
`back_squat`, `front_squat`, `deadlift`, `hip_hinge`, `kettlebell_swing`, `lunge`:

- Wirkung: real −21 Fälle (33 → 12), richtige Zählungen unverändert in allen Prüfsätzen (0 Verlust, 0 Videos).
- Nicht empfohlen: `regel`, `regel-sauber`, `logistisch` — kosten richtige Zählungen und MediaPipe-Videos, die unverzerrten Werte sind schlechter, und ein Teil des Gewinns ist ein versteckter Teilwiederholungsschutz.
- Nicht empfohlen: Grenzwerte der App lockern oder verschieben; pauschale Wartezeiten oder Mindestgeschwindigkeiten.

**Diff-Skizze** (nicht umgesetzt; `src/` unverändert):

```diff
--- a/src/domain/motionModels/signals.ts
+++ b/src/domain/motionModels/signals.ts
   | 'lowFootLevel'
+  | 'highFootLevel'          // Höhe des höheren Knöchels (−min y), in Rumpflängen am Start
+  | 'footLevelDiff'          // Knöchelhöhe links − rechts (signiert), Wechsel = P90 − P10 im Fenster
@@ frameSignals
     if (feet.length) set('lowFootLevel', -Math.max(...feet.map((p) => p.y)))
+    if (feet.length) set('highFootLevel', -Math.min(...feet.map((p) => p.y)))   // beide Knöchel, nicht nur der gebundene
--- a/src/domain/motionModels/types.ts
+  | 'footStaysDown'          // «Ein Fuß bleibt am Boden» (neu; `feetStayDown` bleibt Step-up-Prüfung)
--- a/src/domain/motionModels/models.ts   (Familien Kniebeuge, Hüfte, Ausfallschritt)
+      { id: 'footStaysDown', signal: 'highFootLevel', take: 'rise', op: 'atMost', value: 0.5, sustained: 0.2,
+        and: { signal: 'footLevelDiff', take: 'span', op: 'atMost', value: 0.6 }, basis: 'parameter',
+        why: 'Beinheben hebt einen Fuß 1,0–2,1 Rumpflängen und wechselt die Fußhöhen-Differenz (≥ 1,17); Kniebeuge, Kreuzheben, Hip Hinge, Ausfallschritt bleiben unter 0,32 (Markerdaten) bzw. 0,38 (MediaPipe, 95. Perzentil).' },
--- a/src/i18n/*.ts (8 Sprachen)   // motionModel.req.footStaysDown + Verwerfungsgrund «Ein Fuß hebt ab – passt nicht zu dieser Übung»
--- a/tests/motion/…               // Prüffälle: Beinheben verworfen, Kniebeuge/Kreuzheben/Ausfallschritt unverändert, Ausreißerbild verändert nichts
```

Details, die der Umsetzung gehören: `sustained` = 80. Perzentil über die Bilder des Zyklus (unempfindlich gegen einzelne Ausreißerbilder, Prüffall «Ausreißerbild»);
Merkmal nur **entfernend** und **nur messbar**: fehlt das zweite Merkmal, bleibt die Zählung (kein Verwerfen auf Verdacht).
Die Verwerfung erscheint im Prüfmodus mit Grund und Wert; in der Trainingsansicht bleibt manuelle Korrektur möglich.
Versionskennung der Auswertung anheben (`stufe1-v3` → Produktversion). **Nicht** abgedeckt: Seitausfallschritt, Aufheben/Ablegen/Hinsetzen, Teilwiederholungen.

Für Seitausfallschritt (12 Fälle, 64 Zählungen) und Störungen bleibt nur: Frontalansicht oder Tiefenschätzung verlangen, bzw. Satzkontext, bzw. «Vorschlag – bitte bestätigen».

## 9. Grenzen und Ehrlichkeit

1. **Marker sind keine Posenmodelle.** Reale Negative gibt es nur als Marker (Labor, 7 Personen, ein Datensatz). Die Merkmale wurden an MediaPipe/RTMPose nur an Positiven geprüft; es gibt kein echtes Negativvideo mit Posenmodell.
2. **Zwei reale Negativbewegungen** erzeugen alle realen Fehlzählungen. `fuss2` ist auf eine davon zugeschnitten (Beinheben). Der Gewinn «33 → 12» ist der Gewinn auf diese Bewegung, nicht allgemeine Robustheit.
3. **`fuss`/`fuss2` sind keine unverzerrten Schätzer**: Merkmal und Grenzen wurden nach Sichtung der Entwicklungsdaten gewählt (`fuss2` zusätzlich nach Sichtung der vier MediaPipe-Ausreißer). Unverzerrt sind nur die LOSO-Werte der angepassten Varianten.
4. **Sichtbarkeit der abgewandten Seite (0,6) ist eine Annahme** des Prüfsatzes. Mit besser gemessener Gegenseite wären Beinasymmetrie und Kniedifferenz verfügbar und könnten Seitausfallschritt trennen — **nicht belegt**.
5. **Kleine Fallzahlen je Teilgruppe**: synthetisch 16 «fremde Bewegung»-Fälle; die Wilson-Intervalle (6,6–43 %) sind entsprechend breit.
6. **Generator-Synthetik** hat andere Körperbauten (5) als das Training mehrheitlich zeigt; die Verluste der angepassten Varianten dort sind nicht erklärt (Verdacht: Hüftsenkung und Beinpaar-Umfang bei Frontkniebeuge).
7. Die übrigen sieben realen Negativbewegungen (Hurdle Step, vier Schulterübungen, Sit-to-Stand, Deep Squat/Inline-Lunge unter fremden Regeln) erzeugen real **keine** Fehlzählung — das trägt zur Rate bei, belegt aber nichts über andere Bewegungen.
8. Die Basiswerte für vier synthetische Schräg-Positivfälle (Hip Hinge, Kettlebell Swing) weichen von `k-fest` ab (jetzt 6 statt 0 Zählungen): Ursache ist die Schrägsperre R12.19a (nach 5b62a4e), nicht Stufe 1. Negativzahlen sind identisch.
9. **Kein wissenschaftlicher Nachweis.** Entwicklungsdaten, gleiche Quellen für Merkmalsentwurf und Prüfung.

## 10. Festschreibung, Reproduktion, Prüffälle

`tools/motion-validation/zweistufig/verfahren-n.json` — Verfahren, Parameter, Metriken und Entscheidungskriterien mit Hash (wie `varianten/verfahren-k.json`).
`fuss2` ist dort als «nachträgliche Entwicklung» gekennzeichnet. Die Testgruppen bleiben gesperrt (MyDeadlift S04/S07, M S01/S06/S08, F05/F06/F10, N/P, S: jedes fünfte Rezept).
Nach der Endauswertung angepasste Verfahren sind nachträgliche Entwicklung und brauchen neue unabhängige Daten.

```bash
node tools/motion-validation/zweistufig/tabelle.mjs pruefsatz      # Zwischenspeicher (≈ 2,5 min)
node tools/motion-validation/zweistufig/tabelle.mjs mydeadlift     # Zwischenspeicher (393 Läufe)
nice -n 19 node tools/motion-validation/zweistufig/auswerten.mjs   # Matrix, Vergleich, Dashboard-Berichte, Festschreibung
node --test tools/motion-validation/zweistufig/zweistufig.test.mjs # 10 Prüffälle
```

Dashboard-Berichte (`/home/user/kydon-daten/_ergebnisse/berichte/`): `r13-22n-verfahren.json` (Verfahrensvergleich), `r13-22n-alt-neu.json` (Fehlzählrate vorher/nachher),
`r13-22n-kennzahlen.json` (Negativkennzahlen und Ziele), `r13-22n-uebersicht.json`.

### Ergebnis der Gegenprobe über `motion:mehrfach`

Lauf über die Schnittstelle des Prüfsatzes (alle 2 297 Fälle Entwicklung + Kalibrierung, Hash-Abweichungen 0, Bericht `…/r13-20v/zweistufig-fuss2/bericht.json`):
Fehlzählrate real **0,039**, real_verändert 0,065, synthetisch 0,161; exakte Sätze real 0,663, real_verändert 0,702, synthetisch 0,685; F1 0,940 / 0,917 / 0,960.
Das stimmt in allen Größen mit der Auswertung aus dem Zwischenspeicher (§4.3, §4.4) überein: die Tabellenauswertung und der echte Lauf rechnen dasselbe.

## 11. Offene Punkte

- Entscheidung Fachlogik: `fuss2` als Pflichtmerkmal in die Bewegungsmodelle (Diff-Skizze §8), erst nach R13-Q; Texte in 8 Sprachen, Prüffälle in `tests/motion`.
- Echte Negativvideos mit Posenmodell (A Multi-View, R13-M) — schließt die Lücke aus §7 und ermöglicht die erste unabhängige Schätzung von Stufe 1.
- Seitausfallschritt/Störungen: Frontalansicht, Tiefenschätzung oder Satzkontext (Betreiberentscheidung zur Produktdarstellung «Vorschlag – bitte bestätigen»).
- Teilwiederholungen (27 + 7 Fälle): R13.22-T.
