# R11.3 Bildabnahme – Übungsbilder (freigestellte Motive)

Stand: 2026-12-20, Zweig `kydon-redesign` ab Commit 5ef4481. Unabhängige KI-Prüfung aller **128**
freigestellten Übungsbilder (`public/uebungen/<schlüssel>-{80,128,184,276}.webp`), Zuordnung über
`EXERCISE_CUTOUT_KEYS` in `src/data/exerciseImages.ts` und `LEGACY_TO_REGISTRY` in
`src/data/library/legacyExerciseMap.ts`.

> **Wichtig:** Diese Prüfung ist eine KI-Vorprüfung. Sie **ersetzt keine fachliche Freigabe** durch eine
> Trainerin oder einen Trainer. Für die Trainerabnahme gibt es die Abnahmeansicht
> [`design/redesign/r11/abnahme/index.html`](../../design/redesign/r11/abnahme/index.html) (siehe unten).

## Ergebnis auf einen Blick

| Stufe | Bedeutung | Anzahl |
|:-:|---|---:|
| **A** | fachlich und visuell plausibel | **92** |
| **B** | kleine visuelle Ungenauigkeiten, Verwechslungsgefahr oder Stilbruch – vertretbar bis zur Trainerabnahme | **30** |
| **C** | fachlich zweifelhaft – Neuaufnahme empfohlen | **5** |
| **D** | falsch / potenziell problematisch – Neuaufnahme zwingend, bis dahin Ersatzbild | **1** |
| | gesamt | **128** |

Kein Bild ist sicherheitskritisch im Sinne einer gefährlichen Technik; das D-Bild ist ein anatomischer
Erzeugungsfehler (drei Arme), der Vertrauen kostet, sobald er bemerkt wird.

## Methode

1. **Material:** je Motiv das 276-px-Bild auf hellem Grund (`#f6f3ee`), dieselbe Abbildung bei 40 px auf
   hellem und dunklem Grund (`#1c2024`; beim Klimmzug der enge Ausschnitt `-k-80`, wie in der App), dazu eine
   100-px-Fassung auf dunklem Grund für Säume. Prüfbögen mit je 6 Motiven, beschriftet mit laufender Nummer,
   Schlüssel und deutschem Namen (Python/Pillow, Bögen im Arbeitsverzeichnis, nicht versioniert).
2. **Abgleich mit der Beschreibung:** Name, Bewegungsmuster, Gerät und Ausführungsschritte aus
   `src/data/library/exerciseRegistry.json` und `src/data/library/exerciseTexts/*.json`.
3. **Originale:** bei jedem Zweifel das Original (2048 px aus `design/redesign/r8|r9|r10`, 1254 px aus
   `design/redesign/r11/originale`) vergrößert und ausschnittweise angesehen (u. a. Bird Dog, Beinpresse,
   Latzug, Klimmzug, Kurzhantel-Bankdrücken, Dead Bug, Australian Pull-up, Turkish Get-up, Landmine, Open Book,
   Sprunggelenk, Chin-up, Seitstütz, Pistol, Diamant-Liegestütz, 90/90, Stir the Pot, SkiErg, Sprint,
   Bergsprint, A-Skip, Bear Crawl, IMTP, Pendlay, Copenhagen, Einbeiniger Hop).
4. **Kriterien je Bild:** anatomische Plausibilität, Proportionen, Gelenkstellungen, Bewegungsphase,
   Kontaktpunkte, Gerät, Griff, Fußstellung, Übereinstimmung mit der beschriebenen Übung, Verwechslungsgefahr
   mit anderen Katalogübungen, Erkennbarkeit bei 40 px, Einheitlichkeit (Athlet, Kleidung, Licht,
   Perspektive), Freistellungsfehler.
5. **Maschinelle Freistellprüfung** aller 128 Dateien (276 px): kein deckendes Pixel am Bildrand (also
   keine angeschnittenen Gliedmaßen oder Geräte durch die Freistellung), Anteil heller Halbtransparenz-Pixel
   am Rand 0–18 % (helle Haut, Chrom); Sichtprüfung der auffälligsten Fälle auf dunklem Grund ohne Lichtsaum.
6. **Unabhängigkeit:** die früheren Sichtprüfungs-Notizen (`design/redesign/r9|r10|r11/kostenprotokoll.md`)
   wurden erst **nach** Abschluss der eigenen Bewertung gelesen. Danach geändert wurde nur eine Stufe, und
   zwar wegen eines objektiv prüfbaren Textabgleichs (Copenhagen: Auflagepunkt laut Ausführungsschritt), die
   übrige Bewertung blieb unverändert. Pendlay wurde nach erneutem, genauerem Blick ins Original im Text
   präzisiert (Stufe B blieb).

Grenzen: Eine KI erkennt Seitenzuordnungen (gleiche/gegenüberliegende Seite) und feine Gelenkwinkel auf
Einzelbildern nicht sicher; solche Punkte sind ausdrücklich als «Trainer prüfen» markiert. Die
Bewegungsqualität einer Übung lässt sich auf einem Standbild nur für eine Phase beurteilen.

## C- und D-Fälle mit Neuaufnahme-Hinweis

| Nr. | Übung (Schlüssel) | Stufe | Befund | Neuaufnahme |
|---:|---|:-:|---|---|
| 35 | Bird Dog (`EX_CORE_111_BIRD_DOG`) | **D** | **Drei Arme:** zwei Hände stützen am Boden, zusätzlich ist ein Arm nach vorn gestreckt (im Original eindeutig, bei 276 px für aufmerksame Nutzer sichtbar). | Vierfüßlerstand, Hände unter den Schultern, **ein** Arm und das **Gegenbein** gestreckt in Rumpfverlängerung, Kopf neutral. Bis dahin das neutrale Ersatzbild zeigen (Schlüssel aus `EXERCISE_CUTOUT_KEYS` nehmen). |
| 11 | Beinpresse (`leg_press`) | C | Gerät mechanisch nicht schlüssig: Sitz fährt auf Schrägschienen, Fußplatte fast waagerecht unter den Knien, Druckrichtung passt nicht zur Laufrichtung; kein 45°-Schlitten erkennbar. | Klassische 45°-Beinpresse: Rücken an der Lehne, Füße schulterbreit auf dem beladenen Schlitten, Knie ca. 90°, Scheiben am Schlitten. |
| 61 | Open Book (`EX_MOB_101_OPEN_BOOK`) | C | Seitlage mit gebeugten Knien stimmt, beide Arme liegen aber über dem Kopf in Rumpfachse statt auf Schulterhöhe vor der Brust; die BWS-Aufdrehung fehlt. | Seitlage, Knie 90° gestapelt, unterer Arm vor der Brust am Boden, oberer Arm zur Gegenseite aufgedreht, Blick folgt der Hand. |
| 63 | Sprunggelenk-Dorsalflexion (`EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_`) | C | Nur halber Kniestand: vorderes Schienbein senkrecht, Knie hinter den Zehen – das Kernmerkmal der Übung fehlt. | Halber Kniestand oder Knie-zur-Wand: vorderes Knie deutlich über die Fußspitze geschoben, Ferse sichtbar am Boden, ggf. Wand/Marke. |
| 91 | SkiErg (`EX_COND_120_SKIERG`) | C | Seil läuft vom Fuß des Geräts zu den Griffen; beim SkiErg kommen zwei Seile von oben. Nur ein Seil sichtbar. | Zwei Seile von den oberen Rollen, Endphase des Zugs (Hände an den Oberschenkeln, Hüfte gebeugt) oder Ausgangsphase über Kopf. |
| 97 | Bergsprints (`EX_SPD_088_BERGSPRINTS`) | C | Laufrichtung bergab (Blick zum niedrigen Keilende), «Berg» ist ein kniehoher Schaumstoffkeil, Füße schweben darüber. | Lauf bergauf mit deutlicher Vorlage, Steigung als breite Fläche (Rampe/Hang) unter beiden Füßen, Fußaufsatz auf der Fläche. |

**Empfehlung:** Bird Dog sofort aus `EXERCISE_CUTOUT_KEYS` nehmen (Ersatzbild) – das ist eine
Ein-Zeilen-Änderung ohne Datenfolgen; die fünf C-Fälle bis zur Neuaufnahme der Trainerentscheidung
überlassen (Ersatzbild oder vorläufig behalten). Beim Ersetzen eines Bildes `CUTOUT_VERSION` hochzählen
(Service-Worker-Cache).

### Nachbesserung (Koordinator, nach der Prüfung)

Alle sechs C/D-Motive sind ersetzt worden. Verwendet wurde das R11.1-Verfahren: das Bild eines neutralen
eigenen Athleten diente nur als Referenz für Identität und Licht, dazu kam eine selbst gezeichnete
Posen-Skizze (`design/redesign/r11/skizzen/skizze2.py`). `CUTOUT_VERSION` ist von `r9` auf `r11` gestiegen.
Die Originale liegen in `design/redesign/r11/originale/`, der Kontaktbogen in hell und dunkel
(276/92/64/40 px) in `design/redesign/r11/kontakt/r11-nachbesserung.webp`. Verbraucht wurden 8 Credits
(R11 gesamt 16 von 30).

| Übung | vorher | KI-Stufe neu | Befund neu |
|---|:-:|:-:|---|
| Bird Dog | D | B | Genau eine Stützhand, ein Arm und ein Bein in Rumpfverlängerung gestreckt, Rücken waagerecht. Ob Arm und Bein gegengleich sind, ist in der Seitenansicht nicht sicher erkennbar. |
| Beinpresse | C | B | Klassischer 45°-Schlitten: Fußplatte senkrecht zu den Schienen, Scheibe am Schlitten, Knie ≈ 90°. |
| Open Book | C | B | Seitlage, Knie gestapelt, Arme als T auf Schulterhöhe, Brustkorb aufgedreht. Der Blick geht zur Decke. |
| Sprunggelenk-Dorsalflexion | C | B | Knie zur Wand, Ferse am Boden, Schienbein geneigt. Das Knie steht nur knapp vor den Zehen. |
| SkiErg | C | B | Zwei Seile kommen von der oberen Rolle, Endphase des Zugs. Die Hüftbeugung ist eher gering. |
| Bergsprints | C | B | Lauf bergauf auf einer breiten Rampe, Vorfuß auf der Steigung. |

Neue Zählung (KI): **A 92 · B 36 · C 0 · D 0**. Die fachliche Trainerfreigabe steht für alle 128 Bilder weiter aus.

## B-Fälle nach Fehlerart

- **Kernmerkmal fehlt / Verwechslungsgefahr im Katalog (11):** Burpee (nur Strecksprung), Thruster (nur
  Endstand, wie Überkopfdrücken), 5-10-5-Shuttle und Seitwärts-Shuffle (statische Grundstellung, wie
  Abbrems-Drill), Depth Jump (kein Herabfallen, wie CMJ), Power Clean ≈ Hang Power Clean (nahezu
  bildgleich), Reißen ≈ Überkopfkniebeuge, Umsetzen und Stoßen (nur Umsetzen, wie Frontkniebeuge), Muscle
  Snatch (Zwischenphase, wie breites Drücken), IMTP (Fixierung der Stange nicht erkennbar).
- **Haltung/Technikdetail (8):** Unterarmstütz und Liegestütz (Kopf überstreckt), Australian Pull-up
  (Hüfte hängt leicht, Kopf überstreckt), Diamant-Liegestütz (Ellbogen abgespreizt), Windmill (Blick zur
  Kamera), Maximal-Sprint (Vorderbein gestreckt weit vor dem Körper), Pendlay (Hantelachse unter den
  Händen), Copenhagen (Auflage nur mit dem Fuß statt Unterschenkel).
- **Gerät/Umgebung (5):** Klimmzug (Stange schwebt schräg ohne Aufhängung), Latzug (Seil außermittig),
  Wadenheben (Kurzhantel statt Langhantel/Smith/Maschine), KH-Schulterdrücken (einfacher Stuhl statt
  Hantelbank), 90/90 (Beinwinkel in der Frontansicht nicht lesbar).
- **Einheitlichkeit (4):** Hockstrecksprung und Seitliche Bounds zeigen einen **anderen Athleten**
  (andere Gesichtszüge, kein Bart; beim Hockstrecksprung zudem Knie nur auf Hüfthöhe); Reaktive Agilität und
  Ball-/Partnerspiele zeigen denselben Athleten zweimal (Doppelgänger).
- **Datenpflege, nicht Bild (1):** `EX_STR_ACC_033` heißt «Hip-Thrust-Maschine / Sissy-Squat-Alternative …»,
  Bild und Ausführung zeigen einen stehenden Kabel-Beinbeuger – der Name gehört bereinigt (Betreiber-/
  Fachentscheidung, Registry nicht geändert).
- **Seitenzuordnung unsicher (1):** Turkish Get-up – ob Kettlebell-Arm und gebeugtes Bein auf derselben
  Seite liegen, ist im Bild nicht sicher erkennbar (Trainer prüfen).

## Querbefunde

- **Einheitlichkeit:** Kleidung (dunkelgraues T-Shirt, schwarze Shorts, schwarze Schuhe), Licht (weiches
  Studiolicht von vorn-oben), Bildaufbau und Gerätefarbe (schwarz/Chrom) sind über alle 128 Motive
  einheitlich. Abweichend nur der Athlet bei Nr. 108 und 110 (s. o.). Die drei R11-Motive (Pendlay,
  Copenhagen, Einbeiniger Hop) stammen aus einem anderen Erzeugungsverfahren und liegen nur in 1254 px vor;
  im 276-px-Freisteller ist kein Unterschied in Athlet oder Licht erkennbar.
- **Erkennbarkeit bei 40 px:** Stehende und hockende Motive bleiben gut lesbar. Liegende Bodenübungen
  (Superman, Hollow Hold, Dead Bug, Open Book, Seitstütz, Beckenheben) werden zu flachen Streifen; an
  Maschinen (Beinpresse, Latzug, Kabelzüge, Beinstrecker) dominiert bei 40 px das Gerät. Auf dunklem Grund
  verschwinden schwarze Geräte teilweise (Koordinationsleiter, Rack, Bänke, Hürde). Die
  Langhantel-Hockpositionen (Kniebeuge, Pausenkniebeuge, Frontkniebeuge, Zercher, Power/Hang Power Clean,
  Umsetzen und Stoßen) sind bei 40 px untereinander praktisch nicht unterscheidbar – das ist bei diesen
  Übungen fachlich unvermeidbar; der Name bleibt maßgeblich.
- **Freistellung:** keine Reste, keine angeschnittenen Gliedmaßen oder Geräte, keine sichtbaren Lichtsäume.
  Leichte Kontaktschatten (Bodenschatten) unter Ab Wheel und unter dem Kasten beim Depth Jump – auf dunklem
  Grund als zarter grauer Fleck erkennbar, unkritisch. Battle Ropes enden innerhalb des Bildes ohne
  Ankerpunkt (Motivwahl, kein Freistellfehler).

## Abgleich mit früheren Sichtprüfungen

Gelesen nach der eigenen Bewertung: `design/redesign/r9/kostenprotokoll.md`,
`design/redesign/r10/kostenprotokoll.md`, `design/redesign/r11/kostenprotokoll.md`.

| Motiv | Frühere Sichtprüfung | Diese Prüfung | Bewertung der Abweichung |
|---|---|---|---|
| Bird Dog | R9: angenommen, ohne Anmerkung | **D** (drei Arme) | Klarer Erzeugungsfehler, früher übersehen. |
| Beinpresse | R9: angenommen, ohne Anmerkung | **C** | Gerätemechanik nicht schlüssig, früher nicht geprüft. |
| Open Book | R9: angenommen, ohne Anmerkung | **C** | Armstellung/Phase passt nicht zur Übung. |
| Sprunggelenk-Mobilisation | R9: angenommen, ohne Anmerkung | **C** | Kernmerkmal (Knie über Zehen) fehlt. |
| SkiErg | R10: aufgenommen, ohne Anmerkung | **C** | Seilführung vom Boden statt von oben. |
| Bergsprints | R10: aufgenommen, ohne Anmerkung | **C** | Laufrichtung bergab. |
| Thruster | R9: «im Kontext der Übung eindeutig» | B | Abweichende Gewichtung: im Katalog mit Überkopfdrücken/Push Press verwechselbar. |
| Seitwärts-Shuffle, Umsetzen und Stoßen | R10: «zeigt den Shuffle», «zeigt das Umsetzen» | B | Gleicher Befund, strengere Stufe wegen Verwechslung (Abbrems-Drill, Frontkniebeuge). |
| Reißen / Power Snatch | R10: «unterscheidbar» | Reißen B, Power Snatch A | Einverstanden für Reißen ↔ Power Snatch; Reißen aber ≈ Überkopfkniebeuge. |
| Pallof Press | R9: «Arme halb gestreckt» | A | Im 276-px-Bild Arme gestreckt vor der Brust; kein Mangel gesehen. |
| Step-up | R9: «Aufsetzen statt Endstand» | A | Phase vertretbar. |
| Couch Stretch | R9: «Rist auf der Bank statt Schienbein an der Bank» | A | Gängige Variante, kein Mangel. |
| Hollow Hold | R9: «Beine etwas höher als vorgegeben» | A | Innerhalb üblicher Spannweite. |
| Diamant-Liegestütz | R10: «Hände etwas vor dem Kopf» | B | Anderer Befund: vor allem Ellbogen seitlich abgespreizt. |
| Countermovement Jump | R10: «Arme vorn statt weit hinten» | A | Im Freisteller Arme beim Ausholen hinten/unten; kein Mangel gesehen. |
| Taube | R10: «hinteres Knie leicht angehoben» | A | Nicht als Mangel erkannt. |
| Windmill, IMTP, `EX_STR_ACC_033`, Clean Pull | R10: gleiche Anmerkungen | B/B/B/A | Übereinstimmung. |
| Hockstrecksprung, Seitliche Bounds | R10: ohne Anmerkung | B | Neu: anderer Athlet (Einheitlichkeit). |
| Reaktive Agilität, Ball-/Partnerspiele | R10: ohne Anmerkung | B | Neu: Doppelgänger. |
| Pendlay-Rudern | R11: B | B | Übereinstimmung; zusätzlich Hantelachse unter den Händen. |
| Copenhagen-Adduktion | R11: B (Fußauflage) | B | Übereinstimmung (nach Textabgleich). |
| Einbeiniger Hop | R11: B (Sprungbein nach vorn-unten) | A | Phase als Landevorbereitung plausibel; kein Mangel gesehen. |
| Klimmzug, Latzug, Wadenheben, Unterarmstütz, Liegestütz, KH-Schulterdrücken, Australian Pull-up, Maximal-Sprint, Muscle Snatch, Depth Jump, 90/90, 5-10-5, Power/Hang Power Clean | ohne Anmerkung | B | Neu gefundene kleine Mängel bzw. Verwechslungsgefahr. |

Die früheren Prüfungen haben die Verwerfungen gut dokumentiert (u. a. Frontkniebeuge 3. Fassung, Bankdrücken
3. Fassung). Übersehen wurden vor allem Fehler, die erst im vergrößerten Original oder im Abgleich mit der
Gerätemechanik sichtbar werden (Bird Dog, Beinpresse, SkiErg) sowie Richtungs-/Phasenfehler (Bergsprint,
Open Book, Sprunggelenk).

## Abnahmeansicht für die Trainerprüfung

`design/redesign/r11/abnahme/index.html` – eigenständige HTML-Seite, offline lesbar (inline CSS und JS,
keine externen Bibliotheken), Bilder über relative Pfade `../../../../public/uebungen/<schlüssel>-276.webp`
bzw. `-80.webp`. Öffnen direkt aus dem Repository-Checkout (Datei im Browser öffnen).

- je Motiv: Bild groß, dieselbe Abbildung bei 40 px hell/dunkel, Nr., Übungs-ID, Bildschlüssel, Los,
  Name, KI-Stufe mit Begründung und Korrekturbedarf, Ausführung laut Katalog (aufklappbar);
- Formular je Motiv: «Trainer-Urteil: freigegeben / Korrektur / abgelehnt» und Bemerkung, Name der
  prüfenden Person;
- Filter nach KI-Stufe (A/B/C/D), nach Trainerurteil (offen/freigegeben/Korrektur/abgelehnt) und Suche;
- Eingaben werden im Browser gesichert (localStorage, mit Fallback-Hinweis, wenn der Speicher gesperrt ist);
  **Export** als JSON-Datei (`kydon-bildabnahme-<datum>.json`), **Import** derselben Datei zum Weiterarbeiten
  auf einem anderen Gerät;
- Druckansicht: kompakte Liste ohne Bedienelemente, mit Ankreuzfeldern bzw. eingetragenem Urteil.

Geprüft im Headless-Browser: 128 Karten, 384 Bilder geladen, keine Konsolenfehler, Filter D → 1 und C → 5
Karten, Eingabe übersteht Neuladen, Export enthält 128 Motive; Telefonbreite 390 px ohne waagerechtes
Scrollen, Hell- und Dunkelmodus.

Die Seite wird aus den Prüfdaten erzeugt; bei Änderungen an Stufen sind Dokument und Seite gemeinsam
nachzuführen.

## Offene Punkte

1. **Trainerabnahme aller 128 Motive** über die Abnahmeansicht (externe fachliche Abnahme, nicht durch KI
   ersetzbar).
2. **Bird Dog** vorläufig aus `EXERCISE_CUTOUT_KEYS` nehmen und neu aufnehmen (Bildbudget).
3. **Fünf C-Motive** neu aufnehmen (Beinpresse, Open Book, Sprunggelenk, SkiErg, Bergsprints).
4. Optional: B-Motive mit Einheitlichkeitsbruch (Hockstrecksprung, Seitliche Bounds) im Serienathleten neu
   aufnehmen; Verwechslungsgruppen (Power/Hang Power Clean, Reißen/OHS) über eine andere Phase trennen.
5. Datenpflege: Name von `EX_STR_ACC_033` klären (Fachentscheidung).

## Vollständiger Katalog

Spalte «Bildschlüssel»: `= ID`, wenn die Datei unter der Datenbank-ID liegt; sonst der alte
Katalogschlüssel. «Los»: Erzeugungsrunde laut Ablage der Originale.

| Nr. | Übungs-ID | Name | Bildschlüssel | Los | Stufe | Begründung | Korrekturbedarf |
|---:|---|---|---|---|:-:|---|---|
| 1 | `EX_STR_BAR_001_KNIEBEUGE` | Kniebeuge (Back Squat) | `back_squat` | R8 | **A** | Hantel auf oberem Rücken, Tiefe etwa parallel, Füße flach, Knie über den Fußspitzen. | – |
| 2 | `EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN` | Rumänisches Kreuzheben (RDL) | `romanian_deadlift` | R8 | **A** | Deutlicher Hüftknick, Knie leicht gebeugt, Rücken neutral, Stange auf Kniehöhe. | – |
| 3 | `EX_BW_035_KLIMMZUG` | Klimmzug (Pull-up, Obergriff) | `pull_up` | R8 | **B** | Endposition plausibel (Kinn an der Stange, Füße frei), aber die Stange schwebt ohne Aufhängung und hängt schräg – wirkt wie ein gehaltener Stab. | Stange waagerecht; Aufhängung/Rahmen andeuten. |
| 4 | `EX_CORE_107_UNTERARMSTUTZ` | Unterarmstütz (Plank) | `plank` | R9 | **B** | Unterarmstütz mit Körperlinie korrekt, Kopf jedoch angehoben (Blick nach vorn, HWS überstreckt) – widerspricht «Kopf bis Ferse eine Linie». | Kopf neutral, Blick zum Boden. |
| 5 | `EX_STR_BAR_005_BANKDRUCKEN` | Bankdrücken (Bench Press) | `bench_press` | R9 | **A** | Langhantel über der Brust in Streckung, Füße am Boden, Griff gut 1,5× schulterbreit. | – |
| 6 | `EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN` | Kurzhantel-Bankdrücken (flach/schräg) | `db_bench_press` | R9 | **A** | Kurzhanteln in Streckung über der Brust, Köpfe berühren sich; flache Bank. | – |
| 7 | `EX_STR_BAR_007_UBERKOPFDRUCKEN` | Überkopfdrücken (Overhead Press / Military Press) | `overhead_press` | R9 | **A** | Stange in Endstellung über dem Kopf, Stand hüftbreit, Rumpf aufrecht. | – |
| 8 | `EX_STR_ACC_025_WADENHEBEN_STEHEND` | Wadenheben stehend (Smith/Maschine/Langhantel) | `calf_raise_standing` | R9 | **B** | Fersenhub auf Stufe plausibel, aber mit einer Kurzhantel; Katalog nennt Langhantel/Smith/Maschine. | Bei Neuaufnahme Maschine oder Smith zeigen, oder Gerätetext anpassen. |
| 9 | `EX_STR_BAR_006_VORGEBEUGTES_RUDERN` | Vorgebeugtes Rudern (Bent-Over Row) | `barbell_row` | R9 | **A** | Vorgebeugt ca. 40–45°, Stange zur unteren Rippe, Obergriff, Knie leicht gebeugt. | – |
| 10 | `EX_STR_ACC_028_FACE_PULL` | Face Pull (Kabelzug zum Gesicht) | `face_pull` | R9 | **A** | Seil auf Gesichtshöhe, Ellbogen hoch und außen, Zug zur Stirn, Seilverlauf zum Zugturm schlüssig. | – |
| 11 | `EX_STR_ACC_022_BEINPRESSE` | Beinpresse (45°/horizontal) | `leg_press` | R9 | **C** | Gerät mechanisch nicht schlüssig: Sitz fährt auf Schräglaufschienen, Fußplatte fast waagerecht unter den Knien – Druckrichtung passt nicht zur Laufrichtung; kein erkennbarer 45°-Schlitten. Eher Fantasiemaschine. | Neuaufnahme: klassische 45°-Beinpresse, Füße auf dem beladenen Schlitten, Knie ca. 90°. |
| 12 | `EX_KB_082_GOBLET_SQUAT` | Goblet Squat (Kettlebell) | = ID | R9 | **A** | Kettlebell an den Hörnern vor der Brust, tiefe Hocke, Fersen am Boden, Rumpf aufrecht. | – |
| 13 | `EX_STR_ACC_027_LATZUG_ZUR_BRUST` | Latzug zur Brust (Lat Pulldown) | `lat_pulldown_wide` | R9 | **B** | Haltung und Griff korrekt (breit, Stange zur oberen Brust, Knierolle), aber Zugseil hängt seitlich versetzt und Stange ist außermittig eingehängt. | Seil mittig über dem Athleten. |
| 14 | `EX_STR_BAR_003_KREUZHEBEN` | Kreuzheben (Deadlift, konventionell) | `deadlift` | R9 | **A** | Startposition: Stange über Mittelfuß, Rücken neutral, Schultern leicht vor der Stange, Griff außerhalb der Knie. | – |
| 15 | `EX_STR_ACC_023_BEINBEUGER_LIEGEND` | Beinbeuger liegend (Lying Leg Curl) | `leg_curl_lying` | R9 | **A** | Bauchlage, Polster an den Fersen, Kniebeugung, Griffe vorn – Maschine plausibel. | – |
| 16 | `EX_STR_ACC_031_TRIZEPSDRUCKEN_AM_KABEL` | Trizepsdrücken am Kabel (Pushdown) | `triceps_pushdown` | R9 | **A** | Ellbogen am Rumpf, Arme gestreckt zum Oberschenkel, Kabel von oben. | – |
| 17 | `EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN` | Seitheben mit Kurzhanteln | `lateral_raise` | R9 | **A** | Arme bis Schulterhöhe, Ellbogen leicht gebeugt, aufrechter Stand. | – |
| 18 | `EX_BW_042_NORDIC_HAMSTRING_CURL` | Nordic Hamstring Curl (nordische Beinbeugung) | = ID | R9 | **A** | Knie auf Polster, Fersen fixiert, Körper gestreckt nach vorn geneigt, Hände bereit zum Abfangen. | – |
| 19 | `EX_STR_BAR_017_STEP_UP` | Step-Up (Kurzhantel-Step-Up, alternativ Langhantel) | = ID | R9 | **A** | Ganzer Fuß auf dem Kasten, Kurzhanteln seitlich, aufrechter Rumpf. | – |
| 20 | `EX_KB_085_FARMERS_WALK` | Farmers Walk (Kettlebells/Kurzhanteln) | `farmers_walk` | R9 | **A** | Kettlebells seitlich, Gehschritt, aufrechte Haltung. | – |
| 21 | `EX_CORE_109_PALLOF_PRESS` | Pallof Press (Anti-Rotations-Drücken) | = ID | R9 | **A** | Seitlich zum Kabel, Arme vor der Brust gestreckt, Kabel auf Brusthöhe – Antirotation klar. | – |
| 22 | `EX_CORE_110_DEAD_BUG` | Dead Bug (toter Käfer) | = ID | R9 | **A** | Rückenlage, Gegenarm/-bein gestreckt, anderes Bein 90/90, Arm senkrecht – kontralateral korrekt. | – |
| 23 | `EX_BW_044_BURPEE` | Burpee | = ID | R9 | **B** | Korrekte Strecksprung-Phase, aber ohne Bodenphase nicht als Burpee erkennbar; bei 40 px verwechselbar mit Hockstrecksprung/CMJ. | Phase mit Liegestütz/Stütz oder Zweiphasenbild erwägen. |
| 24 | `EX_STR_ACC_029_BUTTERFLY_CABLE_FLY` | Butterfly / Cable Fly (Kabel-Fliegende) | `cable_fly` | R9 | **A** | Zwischen zwei Kabeltürmen, Griffe vor dem Körper zusammengeführt, Schrittstellung. | – |
| 25 | `EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN` | Bizepscurl mit Kurzhanteln | `db_curl` | R9 | **A** | Beide Arme ca. 90° gebeugt, Ellbogen am Rumpf, Kurzhanteln im Untergriff. | – |
| 26 | `EX_BW_034_LIEGESTUTZ` | Liegestütz (Push-up) | `push_up` | R9 | **B** | Stütz mit Händen unter den Schultern und Körperlinie korrekt, Kopf jedoch angehoben (Blick nach vorn). | Kopf neutral. |
| 27 | `EX_STR_ACC_019_EINARMIGES_KURZHANTEL_RUDERN` | Einarmiges Kurzhantel-Rudern | `db_row` | R9 | **A** | Knie und Hand auf der Bank, Rücken waagerecht, Hantel an der Hüfte. | – |
| 28 | `EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT` | Schulterdrücken mit Kurzhanteln (stehend/sitzend) | `db_shoulder_press` | R9 | **B** | Druckphase korrekt (Arme gestreckt über den Schultern), aber Sitz auf einem einfachen Stuhl statt Hantelbank mit Lehne – im Studio unüblich. | Stehend oder auf Hantelbank mit Lehne zeigen. |
| 29 | `EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L` | Hip Thrust / Beckenheben mit Langhantel | `hip_thrust` | R9 | **A** | Oberer Rücken auf der Bank, Hantel mit Polster über der Hüfte, Hüfte gestreckt, Schienbeine senkrecht. | – |
| 30 | `EX_BW_046_EINBEINIGE_BECKENHEBUNG` | Einbeinige Beckenhebung (Single-Leg Glute Bridge) | = ID | R9 | **A** | Schultern am Boden, ein Bein gestreckt angehoben, Becken gehoben. | – |
| 31 | `EX_STR_ACC_026_KABEL_RUDERN_SITZEND` | Kabel-Rudern sitzend (enger Griff) | `cable_row` | R9 | **A** | Aufrecht sitzend, Griff zum Bauch, Füße auf Plattform, Kabel waagerecht. | – |
| 32 | `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | Inverted Row / Australian Pull-up (waagerechtes Ziehen) | = ID | R9 | **B** | Brust zur Stange, Fersen am Boden, Stange im Rack; Hüfte hängt leicht durch, Kopf überstreckt. | Körperlinie gerade, Kopf neutral. |
| 33 | `EX_PLYO_052_BOX_JUMP` | Box Jump (Kastensprung) | `box_jump` | R9 | **A** | Landung auf dem Kasten in Viertelhocke, Arme vorn, Füße ganz auf dem Kasten. | – |
| 34 | `EX_SPD_089_SLED_PUSH_PROWLER_PUSH` | Sled Push / Prowler Push | = ID | R9 | **A** | Starke Vorlage, Arme an den Stangen, Beinantrieb, beladener Schlitten. | – |
| 35 | `EX_CORE_111_BIRD_DOG` | Bird Dog | = ID | R9 | **D** | Anatomischer Fehler: drei Arme – zwei Hände stützen am Boden, zusätzlich ist ein Arm nach vorn gestreckt (im Original eindeutig). | Neuaufnahme zwingend: Vierfüßlerstand, ein Arm und Gegenbein gestreckt, nur eine Stützhand. |
| 36 | `EX_STR_BAR_014_PAUSEN_KNIEBEUGE` | Pausen-Kniebeuge (Pause Squat) | = ID | R9 | **A** | Tiefe Hocke mit Langhantel auf dem Rücken; als Variante zwangsläufig ähnlich wie Kniebeuge (Pause nicht abbildbar). | – |
| 37 | `EX_OLY_076_FRONT_SQUAT_THRUSTER` | Front Squat → Thruster (Kurzhantel/Langhantel) | = ID | R9 | **B** | Endstellung über Kopf korrekt, aber ohne Frontkniebeuge-Phase identisch mit Überkopfdrücken/Push Press – hohe Verwechslungsgefahr im Katalog. | Neuaufnahme in tiefer Frontkniebeuge mit Stange im Front Rack (Übergangsphase). |
| 38 | `EX_MOB_097_WORLD_S_GREATEST_STRETCH` | World's Greatest Stretch (Komplex-Hüftmobilisierung) | = ID | R9 | **A** | Ausfallschritt, Hand am Boden innen am Vorderfuß, Gegenarm rotiert nach oben. | – |
| 39 | `EX_MOB_105_BAND_SHOULDER_DISLOCATE` | Band Shoulder Pass-Through (Schulter-Mobilisierung mit Band, vormals Dislocate) | = ID | R9 | **A** | Band mit weitem Griff über dem Kopf, Arme gestreckt – Mittelphase des Pass-Through. | – |
| 40 | `EX_KB_078_KETTLEBELL_SWING` | Kettlebell Swing (beidhändig) | `kettlebell_swing` | R9 | **A** | Endpunkt des Schwungs: Hüfte gestreckt, Arme waagerecht, Kettlebell auf Brusthöhe. | – |
| 41 | `EX_CORE_108_AB_WHEEL_ROLLOUT` | Ab Wheel Rollout (Bauchrad-Rollout) | `ab_wheel` | R9 | **A** | Kniestand, Rad am Boden vor dem Körper, Teil-Rollout mit gestreckten Armen. | – |
| 42 | `EX_BW_049_SEITSTUTZ` | Seitstütz (Side Plank) | = ID | R9 | **A** | Unterarm-Seitstütz, Füße gestapelt, Hüfte in Linie, oberer Arm senkrecht. | – |
| 43 | `EX_STR_BAR_002_FRONTKNIEBEUGE` | Frontkniebeuge (Front Squat) | `front_squat` | R9 | **A** | Stange auf den vorderen Schultern, Ellbogen hoch, tiefe Hocke, Rumpf aufrecht. | – |
| 44 | `EX_STR_BAR_009_SUMO_KREUZHEBEN` | Sumo-Kreuzheben | `sumo_deadlift` | R9 | **A** | Breiter Stand, Fußspitzen auswärts, Griff innerhalb der Knie, Rücken neutral. | – |
| 45 | `EX_BW_048_HOLLOW_BODY_HOLD` | Hollow Body Hold | = ID | R9 | **A** | Arme über Kopf, Beine gestreckt angehoben, Schultern abgehoben – Bananenform. | – |
| 46 | `EX_PLYO_061_PLYO_LIEGESTUTZ` | Plyo-Liegestütz (Plyometric Push-up) | = ID | R9 | **A** | Flugphase: Hände vom Boden gelöst, Körper gestreckt. | – |
| 47 | `EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA` | Medizinball-Überkopf-Wurf nach vorn (Overhead Slam Throw) | = ID | R9 | **A** | Ball hinter dem Kopf, Schrittstellung, Ausholphase. | – |
| 48 | `EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE` | Medizinball-Rotationswurf seitlich (Rotational Scoop Toss) | = ID | R9 | **A** | Ball seitlich an der Hüfte, Rumpf rotiert, Ausholphase. | – |
| 49 | `EX_PLYO_064_SEILSPRINGEN` | Seilspringen (Jump Rope / Double Unders) | = ID | R9 | **A** | Flugphase, Seil unter den Füßen, Griffe an der Hüfte. | – |
| 50 | `EX_KB_081_TURKISH_GET_UP` | Turkish Get-Up (TGU) | = ID | R9 | **B** | Phase «hoher Sitz» plausibel (Kettlebell senkrecht über der Schulter, Blick zur Glocke, Stützhand am Boden); ob gebeugtes Bein und Kettlebell-Arm auf derselben Seite liegen, ist im Bild nicht sicher erkennbar. | Trainer: Seitengleichheit prüfen. |
| 51 | `EX_SPD_090_5_10_5_SHUTTLE_RUN` | 5-10-5 Shuttle Run (Pro-Agility) | = ID | R9 | **B** | Tiefe Richtungswechsel-Position mit Handgriff zur Linie plausibel, ohne Markierung aber kaum von Abbrems- oder Shuffle-Drill zu unterscheiden. | Bodenlinie/Hütchen andeuten. |
| 52 | `EX_MOB_102_COUCH_STRETCH` | Couch Stretch (Hüftbeuger-/Quadrizeps-Dehnung) | = ID | R9 | **A** | Hinteres Knie auf Polster, Fußrücken an der Bank, vorderer Fuß vorn, Rumpf aufrecht. | – |
| 53 | `EX_CORE_113_LANDMINE_ROTATION` | Landmine Rotation (Kreuzhebel-Rotation) | = ID | R9 | **A** | Stange in Landmine-Basis, Scheibe am freien Ende in den Händen, Arme gestreckt, Rotation. | – |
| 54 | `EX_COND_122_BATTLE_ROPES` | Battle Ropes (Schlachtseile) | = ID | R9 | **A** | Halbe Hocke, Wellen in beiden Seilen; Seile am Bildrand beschnitten (Ankerpunkt fehlt, vertretbar). | – |
| 55 | `EX_COND_123_WALL_BALLS` | Wall Balls (Kurzhantel-Ball-Würfe an die Wand) | = ID | R9 | **A** | Abwurfphase in Streckung, Ball nach oben; Wand fehlt (Freisteller), Übung erkennbar. | – |
| 56 | `EX_COND_126_BOX_STEP_OVERS` | Box Step-Overs (Kasten-Übersteige mit Gewicht) | = ID | R9 | **A** | Auf dem Kasten stehend mit Kurzhanteln; Phase plausibel, ähnelt Step-Up. | – |
| 57 | `EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE` | Bulgarische Split-Kniebeuge (Bulgarian Split Squat) | `bulgarian_split_squat` | R9 | **A** | Hinterer Fußrücken auf der Bank, tiefer Ausfallschritt, Kurzhanteln seitlich. | – |
| 58 | `EX_CORE_115_SUITCASE_CARRY` | Suitcase Carry (einseitiges Tragen) | = ID | R9 | **A** | Eine Kettlebell einseitig, aufrechter Gang, Schultern gerade. | – |
| 59 | `EX_STR_BAR_010_GOOD_MORNING` | Good Morning | = ID | R9 | **A** | Stange auf dem Rücken, Hüftknick, Knie leicht gebeugt, Rücken neutral. | – |
| 60 | `EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION` | Tiefe Hocken-Halteposition (Deep Squat Hold) | = ID | R9 | **A** | Volle Hocke, Fersen am Boden, Hände vor der Brust. | – |
| 61 | `EX_MOB_101_OPEN_BOOK` | Open Book (Brustwirbelsäulen-Rotation) | = ID | R9 | **C** | Seitlage mit gebeugten Knien stimmt, aber beide Arme liegen über dem Kopf (in Rumpfachse) statt auf Schulterhöhe vor der Brust; die Aufdrehbewegung der BWS ist nicht dargestellt. | Neuaufnahme: Arme auf Schulterhöhe, oberer Arm zur Gegenseite aufgedreht, Blick folgt der Hand. |
| 62 | `EX_STR_ACC_021_GOBLET_SQUAT` | Goblet Squat (Kurzhantel/Kettlebell) | = ID | R9 | **A** | Kurzhantel senkrecht vor der Brust, Kniebeuge etwa parallel, Rumpf aufrecht. | – |
| 63 | `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | Sprunggelenk-Dorsalflexions-Mobilisierung (Knee-to-Wall) | = ID | R9 | **C** | Nur halber Kniestand: vorderes Schienbein senkrecht, Knie hinter den Zehen – das Kernmerkmal (Knie über die Zehen bei Ferse am Boden) fehlt. | Neuaufnahme: Knie deutlich über die Fußspitze geschoben, Ferse am Boden, ggf. Wand/Marke. |
| 64 | `EX_OLY_070_HANG_POWER_CLEAN` | Hang Power Clean (Hängendes Power-Umsetzen) | = ID | R9 | **B** | Fangposition im Front Rack (Viertelhocke, Ellbogen vor der Stange) korrekt, aber nahezu bildgleich mit Power Clean; die Hang-Startposition (Stange über dem Knie) fehlt. | Startphase aus dem Hang zeigen oder Unterscheidung über Text. |
| 65 | `EX_MOB_106_AKTIVE_BEINSCHWINGEN` | Aktive Beinschwingen (Leg Swings, sagittal & lateral) | = ID | R10 | **A** | Seitliche Abstützung an einer Stange, Bein schwingt gestreckt nach vorn oben. | – |
| 66 | `EX_BW_036_CHIN_UP` | Chin-up (Untergriff-Klimmzug) | = ID | R10 | **A** | Untergriff an Wandstange, Kinn auf Stangenhöhe; Beine leicht vorgeneigt. | – |
| 67 | `EX_BW_039_DIAMANT_LIEGESTUTZ` | Diamant-Liegestütz (Diamond Push-up) | = ID | R10 | **B** | Hände unter der Brust zur Raute geformt, abgesenkte Phase; Ellbogen jedoch deutlich seitlich abgespreizt statt eng am Rumpf. | Ellbogen nah am Körper nach hinten. |
| 68 | `EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE` | Pike Push-up / Handstand-Liegestütz (progressiv) | = ID | R10 | **A** | Hüfte hoch (umgekehrtes V), Kopf zwischen den Händen zum Boden abgesenkt. | – |
| 69 | `EX_BW_041_PISTOL_SQUAT` | Pistol Squat (Einbein-Kniebeuge) | = ID | R10 | **A** | Tiefe Einbeinhocke, Ferse am Boden, freies Bein gestreckt vorn, Arme als Gegengewicht. | – |
| 70 | `EX_BW_045_MOUNTAIN_CLIMBERS` | Mountain Climbers | = ID | R10 | **A** | Stütz mit einem Knie zur Brust gezogen, Hände unter den Schultern. | – |
| 71 | `EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT` | Superman / Rückenstrecken-Halteübung (Prone Back Extension) | = ID | R10 | **A** | Bauchlage, Arme und Beine gestreckt leicht angehoben; bei 40 px nur als flache Linie lesbar. | – |
| 72 | `EX_CORE_114_KABEL_WOODCHOP` | Kabel-Woodchop (Kabelzug-Holzhacken) | = ID | R10 | **A** | Zug vom hohen Kabel diagonal abwärts, Endphase auf Hüfthöhe, Rumpfrotation. | – |
| 73 | `EX_CORE_116_STIR_THE_POT` | Stir the Pot (Plank-Kreise am Gymnastikball) | = ID | R10 | **A** | Unterarme auf dem Gymnastikball, Beine gestreckt, Plankposition. | – |
| 74 | `EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B` | Hanging Knee Raise → Toes-to-Bar (Progression) | = ID | R10 | **A** | Hang an der Stange, Knie auf Hüfthöhe angezogen. | – |
| 75 | `EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL` | Russian Twist mit Medizinball (kontrolliert) | = ID | R10 | **A** | V-Sitz mit Rücklage, Medizinball seitlich, Rotation. | – |
| 76 | `EX_MOB_099_90_90_HIP_SWITCH` | 90/90 Hip Switch (Hüft-Rotationswechsel) | = ID | R10 | **B** | Sitz mit Händen hinter dem Körper plausibel, Beinstellung im Frontalblick aber schwer als 90/90 zu lesen (Winkel nicht eindeutig). | Schrägere Perspektive, beide Knie klar 90°. |
| 77 | `EX_MOB_103_PIGEON_POSE_FIGURE_4` | Pigeon Pose / Figure-4 (Gluteus-/Piriformis-Dehnung) | = ID | R10 | **A** | Vorderes Bein gebeugt quer, hinteres Bein gestreckt nach hinten, Rumpf aufrecht. | – |
| 78 | `EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS` | Katze-Kuh (Cat-Cow) / Segmentale Wirbelsäulen-Mobilisation | = ID | R10 | **A** | Vierfüßlerstand, Rücken gerundet (Katze), Kopf gesenkt. | – |
| 79 | `EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ` | Hip-Thrust-Maschine / Sissy-Squat-Alternative: nordic-artige Beinbeugung stehend am Kabel (Cable Leg Curl) | = ID | R10 | **B** | Bild zeigt korrekt einen stehenden Kabel-Beinbeuger (Fußschlaufe, untere Rolle); der Katalogname beginnt aber mit «Hip-Thrust-Maschine / Sissy-Squat» – Nutzer erwarten ein anderes Bild. Athlet steht frontal statt seitlich zur Rolle. | Katalogname bereinigen (Datenpflege, nicht Bild). |
| 80 | `EX_BW_037_DIPS` | Dips (Barrenstütz) | `dip` | R10 | **A** | Barren, Ellbogen ca. 90°, Rumpf leicht vorgeneigt, Knie gebeugt. | – |
| 81 | `EX_BW_047_HANGENDES_BEINHEBEN` | Hängendes Beinheben (Hanging Leg Raise) | `hanging_leg_raise` | R10 | **A** | Hang an der Stange, gestreckte Beine angehoben. | – |
| 82 | `EX_STR_ACC_024_BEINSTRECKER` | Beinstrecker (Leg Extension) | `leg_extension` | R10 | **A** | Sitz mit Polster an den Schienbeinen, Beine fast gestreckt. | – |
| 83 | `EX_STR_BAR_012_ZERCHER_KNIEBEUGE` | Zercher-Kniebeuge | = ID | R10 | **A** | Stange in den Ellenbeugen, Hände vor der Brust, Kniebeuge. | – |
| 84 | `EX_STR_BAR_015_SNATCH_GRIP_DEADLIFT` | Snatch-Grip Deadlift (Kreuzheben mit Reißgriff) | = ID | R10 | **A** | Endstellung mit sehr breitem Griff, Stange an der Hüfte. | – |
| 85 | `EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE` | Ausfallschritt mit Langhantel (Barbell Lunge) | = ID | R10 | **A** | Stange auf dem Rücken, tiefer Ausfallschritt, hinteres Knie nahe Boden. | – |
| 86 | `EX_KB_079_KETTLEBELL_SNATCH` | Kettlebell Snatch | = ID | R10 | **A** | Einarmige Überkopf-Endstellung, Glocke auf dem Unterarm. | – |
| 87 | `EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS` | Kettlebell Clean & Press (einarmig) | = ID | R10 | **A** | Kettlebell einarmig in der Rack-Position, Ellbogen am Rumpf. | – |
| 88 | `EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT` | Kettlebell Front Rack Squat (doppelt/einarmig) | = ID | R10 | **A** | Zwei Kettlebells im Rack, tiefe Hocke, Rumpf aufrecht. | – |
| 89 | `EX_KB_084_KETTLEBELL_WINDMILL` | Kettlebell Windmill | = ID | R10 | **B** | Kettlebell senkrecht über Kopf, Hand zum Fuß; Blick geht jedoch zur Kamera statt zur Glocke, Rumpf eher vorgebeugt als seitlich geneigt. | Blick zur Kettlebell, Hüfte seitlich ausgeschoben. |
| 90 | `EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE` | Einbeinige rumänische Kettlebell-Deadlift-Variante (Single-Leg RDL) | = ID | R10 | **A** | Standbein leicht gebeugt, Spielbein gestreckt nach hinten, Rumpf waagerecht, Kettlebell hängt. | – |
| 91 | `EX_COND_120_SKIERG` | SkiErg (Skilanglauf-Ergometer) | = ID | R10 | **C** | Gerät falsch dargestellt: Das Zugseil läuft vom Fuß des Geräts zu den Griffen; beim SkiErg kommen die Seile von oben (Schwungrad oben). Nur ein Seil sichtbar. | Neuaufnahme: zwei Seile von den oberen Rollen, Zugphase von über Kopf nach unten. |
| 92 | `EX_COND_121_ASSAULT_BIKE_AIR_BIKE` | Assault Bike / Air Bike (Intervalle) | = ID | R10 | **A** | Luftrad-Ergometer, Sitzposition, Hände an den Schwinggriffen. | – |
| 93 | `EX_COND_124_SANDBAG_CARRY_SANDBAG_TO_SHO` | Sandbag Carry / Sandbag-to-Shoulder | = ID | R10 | **A** | Sandsack vor der Brust umklammert, Gehschritt. | – |
| 94 | `EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE` | Sled Drag / Rückwärts-Schlittenziehen | = ID | R10 | **A** | Dem Schlitten zugewandt, Gurte gespannt, tiefe Rückwärtsschritte. | – |
| 95 | `EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE` | Medizinball-Brustwurf aus dem Knien (Chest Pass) | = ID | R10 | **A** | Kniestand, Arme gestreckt nach vorn, Abwurfphase. | – |
| 96 | `EX_SPD_087_MAXIMAL_SPRINTS` | Maximal-Sprints (frei, 10–60 m) | = ID | R10 | **B** | Laufbild dynamisch, aber Vorderbein fast gestreckt weit vor dem Körper (Überschreiten) – für Maximalsprint fachlich ungünstiges Vorbild. | Fußaufsatz unter dem Körperschwerpunkt, Knie des Schwungbeins hoch. |
| 97 | `EX_SPD_088_BERGSPRINTS` | Bergsprints (Hill Sprints) | = ID | R10 | **C** | Laufrichtung falsch: Athlet blickt zum niedrigen Ende des Keils, läuft also bergab; der «Berg» ist zudem ein kniehoher Schaumstoffkeil, Füße schweben darüber. | Neuaufnahme: Lauf bergauf (Blick zum hohen Ende), deutliche Vorlage, Steigung als Fläche andeuten. |
| 98 | `EX_SPD_094_ABBREMS_DRILL` | Abbrems-Drill (Deceleration: Sprint-to-Stop) | = ID | R10 | **A** | Tiefe, breite Abbremsposition mit Rücklage, Arme zur Balance; im Katalog ähnlich zu Shuffle/5-10-5. | – |
| 99 | `EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_` | Seitwärts-Shuffle + Crossover-Steps (Defensive Slides) | = ID | R10 | **B** | Athletische Grundstellung frontal, Seitwärts- oder Überkreuzschritt aber nicht erkennbar – wirkt statisch, Verwechslung mit Abbrems-Drill. | Seitliche Schrittphase oder Überkreuzschritt zeigen. |
| 100 | `EX_SPD_091_REAKTIVE_AGILITAT` | Reaktive Agilität (Spiegel-/Reaktionsdrill) | = ID | R10 | **B** | Spiegeldrill mit zwei Athleten plausibel; beide Figuren sind derselbe Athlet (Doppelgänger), wirkt künstlich; bei 40 px zwei winzige Figuren. | Ggf. zweiten Athleten unterscheidbar (andere Shirtfarbe ist mit Stilregel abzuwägen). |
| 101 | `EX_SPD_093_A_SKIP_B_SKIP` | A-Skip / B-Skip (Lauf-ABC) | = ID | R10 | **A** | Kniehub mit dorsalflektiertem Fuß, Gegenarm vorn, Standbein auf dem Ballen. | – |
| 102 | `EX_BW_050_BEAR_CRAWL` | Bear Crawl (Bärengang) | = ID | R10 | **A** | Hände am Boden, Knie knapp über dem Boden, Hüfte auf Schulterhöhe, Kriechschritt. | – |
| 103 | `EX_SPD_092_LEITERDRILLS` | Leiterdrills (Agility Ladder: Ickey Shuffle, Two-in) | = ID | R10 | **A** | Koordinationsleiter am Boden, Füße in den Feldern, Laufhaltung; Leiter auf dunklem Grund bei 40 px kaum sichtbar. | – |
| 104 | `EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU` | Reaktive Ball-/Partner-Richtungsspiele (Small-Sided-Style) | = ID | R10 | **B** | Angreifer mit Ball und Verteidiger plausibel; wieder zweimal derselbe Athlet (Doppelgänger). | Wie Reaktive Agilität. |
| 105 | `EX_PLYO_053_DEPTH_JUMP` | Depth Jump (Tiefsprung) | = ID | R10 | **B** | Strecksprung neben dem Kasten mit Armen über Kopf; das Kernmerkmal (Fallen vom Kasten, Bodenkontakt) fehlt – verwechselbar mit CMJ; leichter Schattenrest unter dem Kasten. | Phase «Landung/Absprung direkt nach dem Herabfallen» zeigen. |
| 106 | `EX_PLYO_054_COUNTERMOVEMENT_JUMP` | Countermovement Jump (CMJ, Strecksprung mit Gegenbewegung) | = ID | R10 | **A** | Ausholbewegung: Halbe Hocke, Arme hinten – Gegenbewegung klar. | – |
| 107 | `EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND` | Weitsprung aus dem Stand (Broad Jump) | = ID | R10 | **A** | Flugphase, Knie angezogen, Arme vorn. | – |
| 108 | `EX_PLYO_056_HOCKSTRECKSPRUNG` | Hockstrecksprung (Tuck Jump) | = ID | R10 | **B** | Flugphase plausibel, Knie aber nur auf Hüfthöhe statt zur Brust; anderer Athlet (andere Gesichtszüge, kein Bart) – bricht die Einheitlichkeit. | Neuaufnahme mit Serienathlet, Knie zur Brust. |
| 109 | `EX_PLYO_057_HURDEN_HOPS` | Hürden-Hops (Hurdle Hops, ein-/beidbeinig) | = ID | R10 | **A** | Beidbeiniger Sprung über eine Minihürde, Arme vorn. | – |
| 110 | `EX_PLYO_060_SEITLICHE_BOUNDS` | Seitliche Bounds (Lateral Bounds / Skater Jumps) | = ID | R10 | **B** | Einbeinige Skater-Landung mit Gegenbein hinten fachlich plausibel; anderer Athlet (andere Gesichtszüge) – Einheitlichkeit verletzt. | Neuaufnahme mit Serienathlet. |
| 111 | `EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_` | Sprint-Start-Beschleunigung mit Sled (Sled Sprint, resisted) | = ID | R10 | **A** | Starke Vorlage, Zuggurt zum Schlitten, Beschleunigungsschritt. | – |
| 112 | `EX_STR_BAR_008_POWER_CLEAN` | Power Clean (Power-Umsetzen) | `power_clean` | R10 | **B** | Fangposition im Front Rack korrekt, aber nahezu bildgleich mit Hang Power Clean – keine Unterscheidung im Katalog. | Startphase vom Boden oder Zug zeigen. |
| 113 | `EX_OLY_068_REIEN` | Reißen (Snatch) | = ID | R10 | **B** | Fangposition in tiefer Überkopfhocke mit Reißgriff korrekt, aber praktisch identisch mit Überkopfkniebeuge. | Zugphase/zweiten Zug zeigen. |
| 114 | `EX_OLY_069_UMSETZEN_UND_STOEN` | Umsetzen und Stoßen (Clean & Jerk) | = ID | R10 | **B** | Zeigt nur den Umsetzen-Fang in tiefer Hocke (wie Frontkniebeuge); der Stoß fehlt. | Ausstoßphase im Ausfallschritt zeigen oder Zweiphasenbild. |
| 115 | `EX_OLY_071_POWER_SNATCH` | Power Snatch | = ID | R10 | **A** | Fang über Kopf in Teilhocke mit Reißgriff. | – |
| 116 | `EX_OLY_073_PUSH_PRESS` | Push Press | = ID | R10 | **A** | Stange im Front Rack, aufrechter Stand vor dem Dip. | – |
| 117 | `EX_OLY_074_SPLIT_JERK` | Split Jerk (Stoßen im Ausfallschritt) | = ID | R10 | **A** | Ausfallschritt mit Stange über Kopf, Stoßgriff, vorderes Knie gebeugt. | – |
| 118 | `EX_OLY_075_OVERHEAD_SQUAT` | Overhead Squat (Überkopf-Kniebeuge) | = ID | R10 | **A** | Tiefe Hocke, Stange mit breitem Griff gestreckt über Kopf. | – |
| 119 | `EX_OLY_077_MUSCLE_SNATCH` | Muscle Snatch (Reißen ohne Umschwenken unter die Hocke) | = ID | R10 | **B** | Zwischenphase des Umsetzens: Stange auf Stirnhöhe, Ellbogen gebeugt – ohne Erläuterung wie breites Überkopfdrücken; Endstellung mit gestreckten Armen fehlt. | Endstellung mit gestreckten Armen, aufrecht. |
| 120 | `EX_COND_119_RUDERERGOMETER` | Ruderergometer (Concept2) | `rowing_erg` | R10 | **A** | Endzug: Beine gestreckt, leichte Rücklage, Griff zur unteren Brust, Schwungrad vorn. | – |
| 121 | `EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL` | Isometrischer Mid-Thigh Pull (IMTP, Racks) | = ID | R10 | **B** | Position (Stange Mitte Oberschenkel, Rumpf aufrecht) im Rack plausibel; die Fixierung der Stange gegen Sicherungen ist nicht erkennbar, Kniewinkel eher zu gestreckt. | Sicherungen/Haken über der Stange sichtbar machen. |
| 122 | `EX_PLYO_059_BOUNDING` | Bounding (Sprengläufe/Sprungläufe) | = ID | R10 | **A** | Weite Flugphase mit Schrittsprung, Gegenarm. | – |
| 123 | `EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ` | Drop Landing / Landungstraining | = ID | R10 | **A** | Landung vor dem Kasten in halber Hocke, Arme vorn, Knie über den Füßen. | – |
| 124 | `EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF` | Zweibeiniger Sprung auf tiefe Hocke (Squat Jump) | = ID | R10 | **A** | Viertel- bis halbe Hocke mit Händen an der Hüfte – entspricht der beschriebenen Ausgangsstellung (Name «tiefe Hocke» irreführend). | – |
| 125 | `EX_OLY_072_CLEAN_PULL_SNATCH_PULL` | Clean Pull / Snatch Pull (Zug ohne Umschwenken) | = ID | R10 | **A** | Ende des Zugs: Körper gestreckt, Arme gerade, Fersen angehoben. | – |
| 126 | `EX_STR_BAR_013_PENDLAY_RUDERN` | Pendlay Rudern (explosives vorgebeugtes Rudern) | = ID | R11 | **B** | Endstellung des Zugs: Rumpf ca. 15–20° über der Waagerechten, Hände an der unteren Brust, Ellbogen über Rückenhöhe – klar flacher als Langhantelrudern. Ungenau: Hantelachse liegt sichtbar tiefer als die Hände (Perspektive/Erzeugungsfehler), Knie fast gestreckt; Original nur 1254 px. | Griff und Hantelachse deckungsgleich, Knie leicht gebeugt. |
| 127 | `EX_CORE_112_COPENHAGEN_ADDUKTION` | Copenhagen-Adduktion (Side Plank Adduction) | = ID | R11 | **B** | Unterarm-Seitstütz, Hüfte frei, Körper in Linie, unteres Bein unter der Bank. Abweichung vom Text: oberes Bein liegt nur mit dem Fuß auf (Text: Knie/Unterschenkel); Original nur 1254 px. | Auflage Unterschenkel/Knie, je nach Stufe. |
| 128 | `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Einbeiniger Hop / Hop-Serie (Single-Leg Hop) | = ID | R11 | **A** | Flugphase eines einbeinigen Sprungs, Arme vorn; ähnelt Bounding, aber unterscheidbar. Original nur 1254 px. | – |
