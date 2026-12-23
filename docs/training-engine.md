# Training Engine: Pläne aus belegten Regeln

**Stand:** 4. Oktober 2026. Grundlage: Nachtrag 1 in [produktdoktrin.md](produktdoktrin.md) und die Recherche «KYDON Training Engine Deep Research Master v3» (Kapitel 40 bis 72).

## Entscheidungen des Inhabers

| Frage | Entscheidung |
|---|---|
| Darf KYDON Pläne aus belegten Regeln erzeugen? | Ja. Doktrin geändert (Nachtrag 1). |
| Pilot-Sportwelten | Alle drei, nacheinander: Combat Grappling (Judo, Ringen, BJJ), Hybrid (HYROX, Hybrid Training), Combat Striking (Boxen, Kickboxen, Muay Thai). |
| Fachliche Prüfung | Eine fachkundige Person prüft jede Regel vor dem Livegang. Bis dahin `unreviewed` und nur im Vorschauschalter. |
| Neubau? | Nein, schrittweise Ergänzung. Die Recherche selbst sagt: «Nichts davon muss gelöscht werden, die größte Änderung ist die Verknüpfung.» |

## Die Schleife

`ASSESS → IDENTIFY → PLAN → TRAIN → FUEL → MONITOR → RETEST → ADAPT`

| Schritt | Heute vorhanden | Neu |
|---|---|---|
| ASSESS | Testkatalog, Testtag, Kiosk | – |
| IDENTIFY | Anforderungslücke, Data Confidence, Messfehler | Lücke → Trainingsintention |
| PLAN | Wettkampf-Rahmen, Wochenziel | Block- und Wochenbauer, Regelobjekte |
| TRAIN | Trainingslog | Einheit mit Intention und Regel |
| FUEL | Fuel-Regeln | Bindung an die Einheit |
| MONITOR | Belastung, Check-in, Tagebuch | Rückkopplung in die Planprüfung |
| RETEST | Erinnerungen | Messung am Blockende, fest im Plan |
| ADAPT | Entscheidungslog | Coach Override mit Grund |

## Regeln der Regeln

- Ein Regelobjekt (`EvidenceRule`) hat Quelle, Stärke, Spezifität je Sportart, Grenzen, Sicherheitsangaben und Prüfstatus. Das Register ist die einzige Stelle, an der Dosierungen stehen.
- Der Planbauer wählt aus dem Register und rechnet; er schreibt keine Zahl selbst. Jede Zahl im Plan lässt sich auf eine Regel und deren Quelle zurückführen (Source-to-Rule Traceability, Kapitel 69).
- Regeln mit `forbiddenForAutoPrescription` oder ohne Prüfung werden nie automatisch verordnet.
- Harte Einheiten (Sparring, Rennsimulation) zählen in das Budget für hohe Intensität; eine VO₂max-Regel wird nicht blind mehrmals pro Woche kopiert.
- Quellen stehen im Quellenregister mit dem Hinweis aus der Recherche: Zahlen aus Abstracts, vor der Übernahme im Volltext prüfen.

## Etappen

| Etappe | Inhalt | Stand |
|---|---|---|
| 9a | Doktrin-Nachtrag, diese Seite, Plan | ✅ |
| 9b | Fundament: Typen, Regelregister mit Prüfstatus, Gate, erste Regel (Norwegian 4×4), Tests | ✅ |
| 9c | Pilot Combat Grappling: Regeln, Planbauer, Vorschau-Bildschirm `/plan`, Messung am Blockende | ✅ (Regeln ungeprüft) |
| 9d | Pilot Hybrid (HYROX, Hybrid Training) | ✅ (Regeln ungeprüft) |
| 9e | Pilot Combat Striking (Boxen, Kickboxen) | ✅ (Regeln ungeprüft) |
| 10 | Block, Coach Override, Session Player, Wochenprüfung, Block-Bericht (vormals 9f) | ✅ |

Jede Etappe: Prüfung der Doktrin (§50), Texte in 8 Sprachen, Prüffälle, Regeln mit Prüfstatus. Preise ändern wir nicht ohne Rückfrage; die in der Recherche vorgeschlagene Stufe «Training Pro» ist ein Vorschlag, keine Entscheidung.

## Was die fachkundige Person prüft

Pro Regel: stimmt die Quelle mit der Aussage überein, passt die Population, sind Grenzen und Sicherheitsangaben vollständig, ist die Spezifität je Sportart ehrlich. Das Ergebnis steht im Register (`review`: Name, Datum, Anmerkung). Ohne diese Zeile ist die Regel `unreviewed`.

## Pilot Grappling (Etappe 9c)

**Regeln im Register** (alle `unreviewed`, Quellen ohne Volltextprüfung): `vo2_4x4`, `rst_30m` (3 Sätze × 6 × 30 m, 2×/Woche, 6 Wochen), `max_strength_80` (ab 80 % 1RM, 2 bis 3 Sätze, mindestens 2×/Woche), `power_30_70` (30 bis 70 % 1RM; Sätze und Wiederholungen legt KYDON nicht fest), `plyo_combat` (2 bis 3×/Woche, 4 bis 12 Wochen). Die Dosierungen stammen aus der Recherche (Kap. 2.2 bis 2.7 und die Ergänzungen v3); bei zwei Stufen (allgemein hoch, Kampfsport mittel) gilt die vorsichtigere.

**Planbauer** (`src/domain/trainingPlan.ts`): nimmt die Anforderungslücke der Disziplin (`requirementGap`), nur offene Lücken mit mindestens zwei Messungen, wählt je Lücke die erste passende Regel, verteilt auf freie Tage und schließt mit einer Messung am Blockende. Er benennt, was er nicht plant und warum: zu wenige Messungen, keine Regel, keine Pulsziele ohne bekannte HFmax, kein freier Tag, zu lang, Budget ausgeschöpft, keine offene Lücke.

**Ohne Regel (Lücken des Piloten):** Kraftausdauer, Griffausdauer, Agilität. Die Recherche nennt dafür keine Dosierung; der Bauer plant sie nicht, sondern sagt es.

**Planungsregeln der App, Produktentscheidungen, nicht Literatur, Teil der fachlichen Prüfung:**
1. Höchstens eine Schlüsseleinheit je Tag, nie am Tag harter Runden.
2. Hohe Intensität nicht am Tag vor oder nach harten Runden.
3. Budget hoher Intensität: 3 Einheiten je Woche, harte Runden zählen mit.
4. Wo die Regel keine Frequenz nennt: eine Einheit je Woche.
5. Blocklänge: Eingabe, Vorgabe sechs Wochen.

**Offen für die Fachperson:** Übung, Sprungformen und Wiederholungszahl bei Kraft legt keine Quelle fest; sie bleiben beim Trainer. Das Alter der Stichproben (häufig unter 18 bei Plyometrie) und der Frauenanteil begrenzen die Übertragung.

**Schalter:** `VITE_TRAINING_PLAN=preview` zeigt `/plan` mit ungeprüften Regeln, jede Einheit als «Ungeprüft» gekennzeichnet. Ohne den Schalter ist der Bildschirm aus und nicht in «Mehr» verlinkt. Produktiv bleibt er aus, bis eine fachkundige Person Regeln geprüft hat.

**Zweiter Schalter seit 23. Dezember 2026:** `VITE_PLAN_ADVICE=preview` zeigt zusätzlich, was die App aus ungeprüften Regeln für eine Person vorschlägt. Fehlt er, bleiben diese Vorschläge aus, auch bei `VITE_TRAINING_PLAN=preview`. In der Auslieferung wird er nie gesetzt. Einzelheiten: [EMPFEHLUNGSWEGE.md](training/EMPFEHLUNGSWEGE.md).

**Stand 21. Dezember 2026:** Die Auslieferung (`netlify.toml`) setzt weiter `VITE_TRAINING_PLAN=preview` (Testphase laut Entscheidung des Inhabers vom 5. Oktober 2026). `.env.example` und diese Seite verlangen für die Produktion kein `preview`, solange Regeln ungeprüft sind. Der Vorschlag, auf `off` zu stellen (samt `VITE_PLAN_ASSIGN=off`), ist offen und wartet auf den Inhaber. Grundlage: die Prüfung aller 37 Methodenregeln in [training-engine-pruefung.md](training-engine-pruefung.md), keine ist `REVIEWED`. Zurücknahme der Entscheidung nur durch den Inhaber nach fachlicher Freigabe.

## Pilot Hybrid (Etappe 9d)

**Zuordnung:** die Disziplinen `hyrox` und `hybrid` gehören zur Sportfamilie `hybrid`. Die fünf Regeln aus 9c gelten auch hier, mit der Spezifität, die die Recherche nennt: 4 × 4 und wiederholte Sprints nur übertragen (`EXTRAPOLATED`), Kraft und Power allgemein (`GENERAL`). Plyometrie gilt nur für Kampfsport.

**Neu im Planbauer:**
- Schlüsseleinheiten werden in Hybridplänen auf getrennte Tage gelegt (Festlegung von KYDON); sind nur benachbarte Tage frei, werden sie genutzt.
- Hinweise zur Studienlage mit Quellen: bei Kraft plus harter Ausdauer der Hinweis zum gleichzeitigen Training (keine feste Reihenfolge belegt, kleiner Nachteil bei der Beinkraft von Männern, keine Geschlechtsregel); bei offener Kraftausdauer der Hinweis, dass für stationsspezifisches Training keine Dosis belegt ist.
- Neue Quellen im Register (Verfasser aus dem Quellenregister der Recherche, Kap. 68): Huiberts 2024, Held 2026, Llanos-Lagos 2025, Brandt 2025, Villarroel López 2025. Die Quellen aus 9c tragen jetzt ihre Verfasser.

**Was für Hybrid bewusst nicht geplant wird, weil keine Dosis belegt ist:** Schwellenintervalle, aerobe Grundlage, stationsspezifische Einheiten (HYROX_STATIONS), Compromised Running. Die Recherche beschreibt Blockstrukturen (Kap. 8 und 9) als Entwurf, nennt aber keine Studie mit Dosierung. Der Bauer sagt das («keine passende Regel»), statt sie zu erfinden. Wer diese Einheiten aufnehmen will, braucht eine Quelle und eine Fachperson; dann kommt je eine Regel ins Register.

**HYROX-Daten** (Rennzeiten, Pace-Drop, Anteil Laufen) sind Beobachtungen und Benchmarks, keine Interventionsevidenz. Sie dienen später der Anforderungsanzeige, nicht der Dosierung.

## Pilot Striking (Etappe 9e)

Boxen und Kickboxen gehören zur Familie `combat_striking`. Es gibt **keine neuen Regeln**: die Recherche (Kap. 11 bis 13) nennt für Striking keine eigene Dosierung und verweist auf die übertragbaren Kampfsport-Reviews. Neu ist die **Spezifität je Disziplin** (`specificityByDiscipline`): Kraft und Power gelten für Boxen und Judo als direkt (beide stehen in der Kampfsport-Übersicht), für Kickboxen, Ringen und BJJ nur als verwandt; Plyometrie ist für Judo und Ringen direkt, für Boxen und Kickboxen verwandt. Dadurch wurde auch die Einstufung für Grappling genauer (Ringen und BJJ vorher pauschal «direkt», jetzt «verwandt»). Muay Thai ist als Pilot genannt, hat in der App aber noch keine Disziplin; sie braucht zuerst einen Katalogeintrag.

Für alle Kampfsport-Pläne gilt ein fester Hinweis: Technik, Taktik, Sparring und Gewichtsklassen bleiben beim Trainer, KYDON plant kein Gewichtmachen, bei Symptomen nach Kopftreffern entscheidet die ärztliche Betreuung.

## Block, Override, Player, Wochenprüfung, Bericht (Etappe 10)

**Schema 33:** `trainingBlocks` je Athlet (Momentaufnahme der Einheiten mit Regel und Version, Abschlüsse, Status). Lokal, mit dem Athletendokument; keine Gesundheitsdaten.

- **Block übernehmen** (`/plan`, Knopf): beginnt am nächsten Montag, Dauer wie im Plan.
- **Coach Override** (`/plan/block`): Tag verschieben oder Einheit streichen. Jede Änderung braucht einen Grund, zwei Schlüsseleinheiten an einem Tag nimmt die App nicht an; die Änderung bleibt mit Grund sichtbar.
- **Session Player** (`/plan/heute`): Einheit des Tages, Intervalle mit Uhr für Arbeit und Pause, läuft ohne Netz. Abschluss mit Dauer und Anstrengung legt die Last ins Tagebuch (Einheit mit Kennung `plan:<Einheit>`) und zählt in der Wochenprüfung.
- **Wochenprüfung:** geplante gegen abgeschlossene Einheiten je Woche. Eine Zählung, keine Bewertung.
- **Block-Bericht:** Einheiten gegen Plan; die Messung am Blockende wird gegen den typischen Messfehler eingeordnet (`changeReport`). Eine fehlende Messung ist erst nach Blockende ein Fehlen; der Bericht sagt nie, ob der Plan die Ursache einer Veränderung war.

**Noch offen:** Plan für den nächsten Block aus dem Bericht ableiten (ADAPT), Block-Bericht als Seite für Eltern oder Verband, Anzeige des Plans für den Athleten, wenn der Trainer ihn führt (heute liegt der Block auf dem Gerät des aktiven Athleten).

## Planbibliothek, Plan-Detail, Plan anpassen (Trainingsbereich Etappe 2)

Zweiter Weg zum Block neben der Berechnung: eine **Vorlage** (`src/data/planTemplates.ts`).

- Eine Vorlage ist eine **Struktur**: Plätze (Absicht, Wochenspanne, Häufigkeit), keine Dosis. Ein Platz zeigt auf eine Regel des Registers; die Dosis, Evidenz und der Prüfstatus kommen von dort. Ein Platz **ohne** Regel ist eine **offene Einheit** (`kind: 'open'`): Absicht ja, Zahlen nein, keine Dauer. So entsteht keine erfundene Dosis (Regel 6 und 11).
- **Alle sieben Vorlagen sind ungeprüft** und nur hinter dem Vorschauschalter sichtbar: Hybrid-Basis, Hybrid-Kraft, Hyrox-Vorbereitung, Grappling Basis und Aufbau, Striking Basis und Aufbau. Ein Prüffall stellt sicher, dass jeder Regelplatz zu Familie und Phase seiner Vorlage passt.
- **Individualisieren** (`src/domain/planFit.ts`, deterministisch): verfügbare Tage, harte Runden, Ausstattung (Gewichte, Ausdauergerät, Sprintstrecke), Startdatum, Wettkampftermin. Es gelten die Planungsregeln des Bauers (eine Einheit je Tag, kein hoher Reiz neben harten Runden, Wochenbudget 3, Hybrid mit Abstand). Was nicht passt, entfällt **sichtbar mit Grund** (`equipment`, `rule_unavailable`, `hr_max_unknown`, `no_slot`, `budget`); nichts wird still verschoben.
- Mit Wettkampftermin endet der Block davor; reicht die Zeit nicht, startet er früh und die App sagt es (`tooShort`).
- **Schema 34:** Einheiten haben `weekFrom`, `weekTo` (Phasen innerhalb des Blocks), `kind` und nullbare Regel- und Evidenzfelder; der Block merkt `templateId` und `eventDay`. Heute, Wochenprüfung, Override und Bericht rechnen mit der Wochenspanne.
- Offen bleiben bis zu den nächsten Etappen: weitere Vorlagen aus der Spezifikation, Kalender, eigener Plan, Plan-Import.

## Plankalender (Trainingsbereich Etappe 3)

`/plan/kalender`: Woche (sieben Tage als Karten), Phase (eine Zeile je Blockwoche mit Zählung) und Monat (vier Wochen als Punkte, erledigt gefüllt).

- Karten zeigen Absicht, Dauer (nur wo eine Regel sie festlegt), Schlüsseleinheit und Evidenz oder «Offen».
- **Verschieben** per Ziehen (Desktop) oder Antippen plus «Hierhin verschieben» (Touch, Tastatur). Es läuft über `overrideSession`: Grund Pflicht, nie zwei Einheiten an einem Tag, Änderung steht mit Grund im Block. Die Änderung gilt für die Einheit in allen ihren Wochen; das steht im Bildschirm.
- Rein lesend aus dem Block: `calendarWeek` in `trainingBlock.ts`.
- Noch offen: Einheit hinzufügen, kopieren, duplizieren, Woche oder Phase kopieren, als Vorlage speichern (kommen mit dem manuellen Builder).

## Eigener Plan (Trainingsbereich Etappe 4)

`/plan/eigen`: leeren Plan anlegen (Name, Wochen, Phase, Start), Einheiten von Hand hinzufügen.

- Eine **eigene Einheit** (`kind: 'own'`) ist die Entscheidung des Menschen: Absicht aus der Liste, Name, Dauer und Notiz frei. Sie trägt keine Regel, keine Dosis aus dem Register und keine Evidenzangabe und steht überall als «Eigene Einheit» da. KYDON belegt sie nicht und prüft sie nicht gegen Studien; das steht im Bildschirm.
- Kopieren auf einen anderen Tag, Woche kopieren (Quellwoche gilt auch in der Zielwoche, belegte Tage werden gezählt übersprungen) und Löschen eigener Einheiten. Einheiten aus Regeln oder Vorlagen werden nie gelöscht, sondern mit Grund gestrichen (Override).
- Zwei Einheiten am selben Tag in denselben Wochen nimmt die App nicht an.
- **Schema 35:** Block `name`, `family` nullbar (Sportart ohne Pilotfamilie); Einheit `title`, `note`, `kind: 'own'`.
- Noch offen: «als Vorlage speichern», Phase kopieren, Übungsbibliothek und eigene Übungen im Builder, Plan-Import.

## Übungen im eigenen Plan (Trainingsbereich Etappe 5)

Eigene Einheiten nehmen **Übungen** auf: Suche im Katalog (`src/data/exercises.ts`, mit Bild) oder freier Name, Sätze, Wiederholungen, Last als Freitext. Teilart `exercise` im Block; der Name ist eine Momentaufnahme der gewählten Sprache. Einheiten aus Regeln oder Vorlagen bekommen über diesen Weg keine Übung: ihre Dosis bleibt die der Regel. Höchstens zehn Teile je Einheit. Schema 36 (neue Teilart, Bestand unverändert). Offen: Übungsbibliothek als eigener Bildschirm, eigene Übungen speichern und wiederverwenden, Vorlage speichern.

## Bewertungstor und Leistungsprofil (Trainingsbereich Etappe 6)

`/plan/pruefung` (`src/domain/planGate.ts`, `PlanGateScreen`): der Weg «Plan berechnen» führt zuerst hierher.

- **Pflicht** ist jede Fähigkeit, die die Disziplin stark verlangt (Anforderungshöhe ≥ 0,7 wie bei der Anforderungslücke). **Ausreichend** heißt mindestens zwei Messungen, die jüngste höchstens `GATE_MAX_AGE_DAYS` (120) Tage alt. Beides sind Festlegungen der App, keine Literaturwerte, und Teil der fachlichen Prüfung.
- **Drei Stufen:** Erklären (immer), Analysieren (Datenzuverlässigkeit ≥ MODERATE und mindestens die Hälfte der Pflichtbereiche), Verordnen (alle Pflichtbereiche ausreichend und Zuverlässigkeit ≥ MODERATE). Erst dann führt der Bildschirm zu «Plan berechnen».
- **Abdeckung als Anzahl**, nie als Prozent («3 von 4 Pflichtbereichen», Doktrin §14, §22). Je Bereich Status (ausreichend, zu wenig, zu alt, nicht gemessen) und Zuverlässigkeit (HIGH ab drei aktuellen Messungen, MODERATE bei zwei, LOW, INSUFFICIENT).
- Gesperrt: die Liste nennt, was noch fehlt, mit Weg zu den Tests. Hinter dem Vorschauschalter (nur Entwicklung) gibt es einen kleinen Link «trotzdem rechnen»; im Betrieb ohne Schalter fehlt er.
- Die Planvorschau (`/plan/neu`) bleibt ohne Freigabe erreichbar, wenn man ihre Adresse kennt; ihr eigener Bauer prüft weiter je Lücke Messzahl und Regel (`data_thin`, `no_rule`).

## «Warum diese Einheit?» (Trainingsbereich Etappe 7)

`SessionWhy` im Block und im Player: ein Aufklapper je Einheit, ohne Chat und ohne Sprachmodell. Er zeigt Absicht, Vorlage, Regel mit Version, Evidenzstärke, Spezifität, Prüfstatus, Grenzen, Quellen (mit DOI-Link), die Messgröße am Blockende und die Änderung des Trainers mit Grund. Der Hinweis zur Tageswahl nennt die Planungsregeln als Festlegungen der App. Offene und eigene Einheiten sagen ausdrücklich, dass es keine belegte Dosis gibt. Alles stammt aus Block und Regelregister; KYDON erfindet keine Begründung.

## Plan als Datei (Trainingsbereich Etappe 8)

Export (`Plan exportieren`, im Block und im eigenen Plan) und Import (`/plan/eigen`, nur ohne aktiven Block, nichts wird überschrieben) als JSON, Format `kydon-plan`, höchstens 200 KB, 120 Einheiten. Dieselbe Datei tragen Vorlagen und die Trainer-Zuweisung.

**Zwei Fassungen** (`src/domain/planFile.ts`):

- **1** schreibt der Export weiter, wenn darin nichts verloren geht (eigene Pläne, unveränderte Regel-Einheiten). Alle ausgelieferten Apps lesen sie.
- **2** trägt den ganzen Inhalt: Konditionsteile, Zeit- und Streckenvorgaben, Pausen, Ziel-RPE, Supersätze, den Bibliotheksplan samt Stand und jede Teilvorgabe (gleiche Teile nur einmal). Ausgelieferte ältere Apps lehnen sie als Ganzes ab («Die Datei ist kein KYDON-Plan.», beim Angebot «Dieser Plan lässt sich nicht lesen. Er wurde nicht angenommen.», bei einer Vorlage «Diese Vorlage lässt sich nicht lesen.»); still falsch lesen können sie sie nicht. Eine Fassung über 2 meldet die App als «neuer».

Was die Datei nicht fassen kann (mehr als 120 Einheiten, zu groß, Feld außerhalb der Grenzen), wird mit Begründung abgelehnt, nie gekürzt.

**Eine Datei ist fremder Inhalt.** Evidenz, Dosisregel-Angaben und Prüfstatus stehen nicht darin und zählen nie; sie entstehen aus Register und Bibliothek der empfangenden App. Eine Regel-Einheit wird nur übernommen, wenn die Regel im aktuellen Modus für Sportfamilie und Trainingsalter zulässig ist und die Werte in ihren Grenzen liegen; sonst wird sie zur eigenen Einheit ohne Evidenzangabe. Eine Bibliothekseinheit zählt nur dann als geprüfter Bibliotheksinhalt, wenn sie zur Bibliothek des Empfängers passt (`src/domain/planLibraryMatch.ts`: gleiche Vorgabe oder eine erlaubte Anpassung bzw. ein erlaubter Ersatz). Alles andere bleibt inhaltlich erhalten, trägt aber den Stand «ungeprüft»; in der scharfen Fassung (`VITE_TRAINING_PLAN=on`) wird ein ungeprüfter Bibliotheksplan abgelehnt. Unbekannte oder nicht zulässige Regeln, belegte Tage und falsche Wochen werden gezählt und gemeldet, nicht still verworfen. Die Datei enthält keine Gesundheits- und keine Erledigungsdaten.

## Live-Puls im Player (Trainingsbereich Etappe 9)

`LiveHr` im Session Player: Pulsgurt über Web Bluetooth (Merkmal Heart Rate, `src/lib/bluetoothHr.ts`; nur Chrome auf Android und Desktop) oder Handeingabe als Rückfall, wo der Browser es nicht kann.

- **Einordnung nur gegen das Pulsziel der Regel** («darunter», «im Zielbereich», «darüber» in Prozent der HFmax) und nur mit glaubwürdiger HFmax im Profil. Keine eigenen Zonen, keine medizinische Deutung; ein Pulsgurt ist kein Medizinprodukt.
- **Datenschutz:** Werte bleiben im Arbeitsspeicher der Seite. Gespeichert werden beim Abschluss nur Mittel und Höchstwert der Einheit (mindestens drei plausible Werte, 30 bis 230), lokal in der Erledigung (`avgHr`, `maxHr`, Schema 37). Es geht nichts an einen Server.
- Werte zählen für die Zusammenfassung nur, solange die Uhr läuft. Die reine Logik (Paket lesen, Plausibilität, Zielbereich, Zusammenfassung) steht in `src/domain/liveHr.ts`.
- Nicht geprüft: echte Pulsgurte. Die Tests bilden Web Bluetooth nach; ein Gurt auf einem Android-Gerät muss von Hand ausprobiert werden.

## Pläne vom Trainer zuweisen (Trainingsbereich Etappe 10)

**Testphase, Auslieferung eingeschaltet (5. Oktober 2026, Entscheidung des Inhabers).** `netlify.toml` setzt `VITE_TRAINING_PLAN=preview` und `VITE_PLAN_ASSIGN=on`; die Datenschutzerklärung (de, en) hat den Abschnitt «Pläne vom Trainer (freiwillig, Testphase)». **Voraussetzung auf dem Server:** die Migration `supabase/migrations/20261005100000_plan_assignments.sql` muss in Supabase ausgeführt sein (SQL-Editor oder `supabase db push`). Ohne sie meldet das Senden «hat nicht geklappt» und der Athlet sieht keine Angebote; sonst bricht nichts. Die Migration prüft `npm run security` statisch, gegen eine echte Datenbank lief sie noch nicht. Zurücknehmen: die zwei Zeilen in `netlify.toml` entfernen. Der Rechtstext gehört vor dem Ende der Testphase anwaltlich geprüft.

Entscheidungen des Inhabers: der Athlet nimmt an oder lehnt ab; der Trainer sieht Erledigt, Dauer und RPE und Puls nur nach ausdrücklicher, getrennter Freigabe des Athleten.

- **Fluss.** Trainer: `/plan/zuweisen` sendet den aktiven Plan (Format `kydon-plan`, siehe «Plan als Datei») an einen aktiv verbundenen Athleten mit Konto. Athlet: Angebot auf `/plan`; erst nach «Annehmen» (und nur ohne aktiven Block) wird die Nutzlast über denselben Import wie eine Datei zum Block. **Evidenz und Prüfstatus baut die App des Athleten aus Regelregister und Bibliothek**, nie aus der Nutzlast; Vorgaben werden daran geprüft (siehe «Plan als Datei»). Ein unlesbarer Plan wird nicht angenommen (der Server erfährt nichts).
- **Freigaben.** Drei getrennte, anfangs ausgeschaltete Schalter: «erledigt», «Dauer und RPE», «Puls»; die beiden letzten gibt es nur mit «erledigt». Jederzeit änderbar (im Block); Ausschalten wirkt sofort: Spalten werden genullt, «erledigt» aus löscht die Zeilen. Der Trainer liest über `coach_plan_progress()`, die zusätzlich zur Lesezeit nach dem aktuellen Stand der Freigaben maskiert.
- **Server.** Keine Schreibrichtlinie auf `plan_assignments` und `plan_assignment_results`: alles läuft über Funktionen (`offer_`, `withdraw_`, `respond_`, `set_…_share`, `report_plan_completion`), die Verknüpfung, Rolle und Zustand prüfen. Höchstens fünf offene Angebote je Trainer und Athlet, Nutzlast höchstens 200 KB. Aufbewahrung: Ergebnisse 180 Tage, abgelehnte und zurückgezogene Zuweisungen 30 Tage; die Kontolöschung nimmt beides mit.
- **Minderjährige (Entscheidung vom 5. Oktober 2026).** Vor dem Senden bestätigt der Trainer, dass der Athlet volljährig ist oder die Einwilligung der Erziehungsberechtigten vorliegt (App oder Schriftstück); `offer_plan_assignment` verlangt die Bestätigung und speichert den Zeitpunkt. Die App kann die Einwilligung nicht prüfen. Für Athleten unter 18 (Geburtsdatum bekannt) ist die Pulsfreigabe ausgeschlossen: der Server setzt sie aus, die App sperrt das Feld und weist auf die Zustimmung der Eltern hin. Der AVV (Abschnitt 12) und die Datenschutzerklärung beschreiben das.
- **Offline.** Erledigen läuft ohne Netz. Gemeldet wird beim Abschluss und beim Öffnen des Blocks nach (idempotent, eine Zeile je Zuweisung, Einheit und Tag). Zugewiesene Einheiten tragen feste Kennungen `<Kurzform>-<Index>`.
- **Push-Hinweis** bei einem neuen Angebot: vorbereitet (Migration `20261005110000_push_plan_offer.sql`, Funktion `push`, Thema `plan`), nicht ausgerollt; siehe `docs/push.md`.
- **Noch offen:** Rechtstext für den Push-Hinweis beim Einspielen.

## Plan-Tab für Trainer (Trainingsbereich Etappe 11)

Mit Trainingsbereich hat auch der Trainer sechs Tabs: Heute, Athleten, **Plan** (groß, links der Mitte), Test, Team, Mehr; ohne Bau-Schalter bleiben es die fünf der Doktrin. Der Plan-Tab öffnet den Hub (`/plan`) mit Block, Kalender, Vorlagen, eigenem Plan und, bei eingeschaltetem `VITE_PLAN_ASSIGN`, dem Weg zum Zuweisen. Die beiden Plan-Einträge unter «Mehr» entfallen, weil der Tab sie ersetzt.

## Eigene Planvorlagen mit Versionen (Trainingsbereich Etappe 12)

«Als Vorlage speichern» im Block und im eigenen Plan; «Meine Vorlagen» in der Bibliothek (`/plan/vorlagen`). Eine Vorlage ist ein Plan als Datei (siehe «Plan als Datei»): Struktur und Eigenes, nie Evidenz oder Dosis, und beim Verwenden gilt der Import (Regeln werden aus dem Register neu gebaut). Unter demselben Namen erneut gespeichert (ohne Rücksicht auf Groß- und Kleinschreibung) entsteht eine neue Version; die letzten fünf bleiben, höchstens zwanzig Vorlagen. Verwenden mit gewählter Version legt einen Block an, nur ohne aktiven Block. Schema 39 (`planTemplates` je Athlet), lokal, nichts geht an einen Server. Domäne: `src/domain/planLibrary.ts`.

## Fuel und Plan (Trainingsbereich Etappe 13)

Auf Fuel steht über der Verpflegung eine Karte «Heute geplant» mit den heute offenen Einheiten des aktiven Blocks (Name, Dauer wo eine Regel oder der Mensch sie festlegt, Schlüsseleinheit) und einem Weg zum Player; der Player führt zurück zu Fuel. **Die Karte rechnet keine Mengen und gibt keine Empfehlung**: sie nennt, was im Plan steht (Doktrin: keine Zahl ohne Quelle). Ohne Einheit heute erscheint sie nicht. Verpflegungsempfehlungen je Einheit würden eine geprüfte Regel mit Quelle brauchen und sind nicht gebaut.

## Langzeitentwicklung (Trainingsbereich Etappe 14)

`/plan/entwicklung` (`src/domain/development.ts`, `DevelopmentScreen`), erreichbar vom Hub: die Blöcke nebeneinander (neueste zuerst) mit Zählung erledigter gegen geplante Einheiten und den Blockmessungen gegen den Messfehler (dieselbe Rechnung wie der Block-Bericht, `verdictLine`), dazu die erledigten Einheiten der letzten zwölf Wochen als Balken. **Keine Prognose und kein Erfolgsurteil:** die Balken zeigen Beständigkeit, «offen» heißt nicht gemessen und nie schlecht, «besser» oder «schlechter» steht nur über dem typischen Messfehler (Regel 7). Die Summe zählt alle erledigten Einheiten, auch die vor dem Zwölf-Wochen-Fenster.

## Übungsbibliothek (Trainingsbereich Etappe 15)

`/plan/uebungen`: der Katalog (`src/data/exercises.ts`, mit Bild wo vorhanden) mit Suche und Filter nach Muskelgruppe, dazu **eigene Übungen** (Name, Muskelgruppe; höchstens 50, doppelte gegen Katalog und eigene in beiden Sprachen abgewiesen). Eigene Übungen tragen keine Anleitung und keine Wirkungsbehauptung. In der Übungssuche des eigenen Plans stehen eigene vor dem Katalog. Schema 40 (`customExercises` je Athlet), lokal. Domäne: `src/domain/exerciseLibrary.ts`.

## Speicherschutz der eigenen Vorlagen (Trainingsbereich Etappe 16)

Eigene Planvorlagen liegen im lokalen Speicher des Browsers, der begrenzt ist. Eine Version darf höchstens 60 000 Zeichen haben (ein Plan mit 60 Einheiten braucht etwa 15 000), alle Vorlagen zusammen höchstens 600 000; darüber meldet das Speichern «zu groß» und fordert zum Löschen einer Vorlage oder Version auf, statt den Speicher zu füllen. Zuvor erlaubte das Schema bis zu 200 000 Zeichen je Version bei 20 Vorlagen mit je fünf Versionen. Der Import einer Datei bleibt bei 200 KB (er legt nur einen Block an).

## Taper und Rückkehr nach Pause

Fünf Vorlagen, nur Struktur (Entscheidung des Inhabers): `grappling_taper`, `striking_taper` (2 Wochen, Phase Taper, eine Simulation in Woche 1, Kampfrunden, Erhalt, Erholung) und `grappling_return`, `striking_return`, `hybrid_return` (4 Wochen, Phase Übergang: Erholung, ab Woche 2 Grundlage, ab Woche 3 Kraft, bei Kampfsport ab Woche 4 Kampfrunden). **Alle Plätze offen:** die Regeln des Registers gelten für Aufbau- und Wettkampfphasen, nicht für Taper und Übergang; es gibt keine belegte Dosis. Die Wochenzahlen sind Produktentscheidungen und gehören zur fachlichen Prüfung.

## Trainingsbibliothek (Übungsdatenbank v1.1, Programm-Seed v4)

128 kuratierte Übungen, 16 Pläne in voller Wochentiefe, 37 Methodenregeln,
adaptive Anpassung mit Planversionen, 7 neue Tests, Muay Thai, 800 m und
1500 m. Regelkette, Entscheidungen und offene Bereiche:
[trainingsbibliothek.md](trainingsbibliothek.md).

**Spezifität je Plan (23. Dezember 2026):** Dieselbe Regel steht in Plänen mit verschiedenen Zielen. `planSpecificity` in `src/domain/library.ts` bestimmt die angezeigte Stufe aus Regel und Plan: «direkt» nur, wenn das Planziel unter `target_goals` der Regel steht, sonst höchstens «verwandt». Nennt der Plan die Methode nicht selbst, sondern führt sie nur über eine Vorlage mit, ist es «übertragen». Die Planziele stehen unter `target_goals` in `content/library/kydon_program_seed_korrekturen.json`; ohne sie bricht der Bau bei einer Regel mit «direkt» ab. Schon übernommene Blöcke behalten ihre damalige Stufe. Prüffall: `tests/quellenwortlaut.spec.ts`.

**Zurückgehaltene Regeln (23. Dezember 2026):** Gibt es gegen eine Regel einen fachlichen Einwand, steht sie unter `holds` in `content/library/kydon_program_seed_korrekturen.json` mit Datum und Grund. Kein Bau bietet einen Plan mit dieser Regel neu an, auch die Vorschau nicht: weder in Liste, Suche und freiem Training noch über Datei, Vorlage oder Zuweisung. Ein schon laufender Block bleibt bedienbar. Aufheben kann das nur die Fachprüfung. Zurzeit ist keine Regel zurückgehalten: `MR_TS2` (Blockperiodisierung) stand am 23. Dezember kurz auf der Liste; die Gegenprüfung sah den Einwand für Kampf- und Mannschaftssport. Dass er den Kraftdreikampf nicht trifft, ist unsere Auslegung; die Quelle nennt ihn nicht. Prüffall: `tests/quellenwortlaut.spec.ts`.

## Progressionsregeln (27. Oktober 2026)

Neben dem Regelregister für Einheiten gibt es ein kleines Register für die
Laststeigerung im Krafttraining (`src/data/progressionRules.ts`), mit
demselben Gate: Quelle, Evidenzangabe, Grenzen, Prüfstatus; ungeprüft nur im
Vorschaubau.

| Regel | Bedingung | Quelle | Stärke | Status |
|---|---|---|---|---|
| `two_for_two` | im letzten Arbeitssatz ≥ 2 Wdh über dem Ziel, in 2 Einheiten nacheinander | NSCA, Haff & Triplett 2016 (Lehrbuch) | LOW (Expertenempfehlung) | ungeprüft |

Aufwärm- und Drop-Sätze zählen nicht als letzter Arbeitssatz. Der Hinweis nennt
nur, dass die Bedingung erfüllt ist; er fordert nicht zum Steigern auf.

Zwei freie Studien (10.1371/journal.pone.0354725, 10.7717/peerj.21376) haben
die Regel bei krafterfahrenen jungen Erwachsenen angewandt; ihre Wirkung haben
sie nicht geprüft. Sie zählen nicht als Beleg.

Die Regel **dosiert nicht**: Der Player zeigt im Fokus des ersten Satzes
einen Hinweis, dass die Bedingung erfüllt ist, mit den beiden Werten und der
Quelle — ausdrücklich keine Empfehlung, und nur bei sauberer Technik. Um wie viel
gesteigert wird, entscheidet der Mensch; die Steigerungsbeträge der Quelle
sind nicht übernommen, solange der Volltext nicht gegengelesen ist.
Ziel ist die obere Zahl der geplanten Wiederholungen («6–8» → 8),
Aufwärm- und Drop-Sätze zählen nicht (`src/domain/progression.ts`).
