# Sicherheitsprüfung der Methoden 17 und 20

Stand 23.12.2026, geprüft am Code von `f7506e10`. Anlass ist Betreiberentscheid Nr. 13: 17 und 20 nach erfolgreicher Prüfung mit Hinweis freigeben, 63 zurückhalten.

**Das ist eine KI-Prüfung von Quellen und Code, keine fachliche Freigabe.** Die gibt nur ein Mensch mit Fachkenntnis.
Der Freigabe-Commit lag noch nicht vor. Die [Einzelbewertung](EINZELBEWERTUNG-17-20-63.md) war kein Ausgangspunkt; aus früheren Prüfrunden kenne ich sie aber.

## Ergebnis

| Methode | Heutiger Stand | Unter allen Bedingungen aus Abschnitt 3 |
|---|---|---|
| 17 · `steady_60_60`, 10 × 60 s hart / 60 s locker | **Nein** | **Ja, vorläufig**, nur auf dem Rad oder Ergometer |
| 20 · `sprints_30m`, 6 × 30 m mit 20 s Pause | **Nein** | **Ja, vorläufig**, nur für Erwachsene, die Sprints schon trainieren. Fehlt eine der Sperren B1 bis B5: **Nein** |

Heute fehlen beiden ein sichtbarer Hinweis, eine Aufwärmvorgabe, Abbruchzeichen und jede Prüfung von Alter und Beschwerden.
Ein Hinweistext allein genügt bei Nr. 20 nicht: Die App liesse sonst Ungeübte mit vollem Einsatz sprinten, und dazu fand ich keine Daten.

## 1. Vorgabe in der App

Quelle: `src/data/clockFormats.ts`, Uhr in `src/features/workout/ClockScreen.tsx`.

| | Nr. 17 | Nr. 20 |
|---|---|---|
| Ablauf | 10 × 60 s Arbeit, 60 s Pause | 6 × 30 m, Sprintende per Tipp, 20 s Pause, höchstens 30 s je Sprint |
| Vor der ersten Runde | 10 s Vorlauf | 10 s Vorlauf |
| Aufwärmen, Auslaufen | nicht vorgegeben | nicht vorgegeben |
| Intensität | «Alle Runden gleich schnell» | keine Angabe ausser «Sprint» |
| Gerät | «Der Versuch dazu lief auf dem Rad», Wahl bleibt offen | Lauf, Untergrund und Auslaufstrecke fehlen |
| Zielgruppe, Abbruchzeichen | fehlen | fehlen |
| Alter, Beschwerden | werden nicht geprüft | werden nicht geprüft |

Unter `src/features/workout` liest nichts das Geburtsdatum oder gemeldete Beschwerden für die Uhr. Diese Schutzregeln wirken heute nur bei Einheiten und Plänen.

## 2. Vergleich mit den Quellen

Herkunft der Artikelangaben: PubMed und PubMed Central; ergänzend Europe PMC durchsucht. «Volltext» heisst frei zugänglich und gelesen, «Abstract» nur die Zusammenfassung.

### Nr. 17

| Punkt | [Mao 2022](https://doi.org/10.3389/fphys.2022.986920), Volltext | App |
|---|---|---|
| Untersucht | 12 Männer, 21,9 ± 2,6 Jahre (Einschluss 18–28), mindestens zweimal je Woche aktiv, ohne Erfahrung mit systematischem Kraft- oder Intervalltraining, gesund und unverletzt | offen für alle |
| Belastung | Rad, 10 × 60 s bei 90 % der zuvor gemessenen Spitzenleistung | keine Leistung, kein Gerät festgelegt |
| Pause | 60 s weiterfahren bei 25 % der Spitzenleistung | «Pause» |
| Aufwärmen | ja; die Arbeit nennt an einer Stelle 5, an einer anderen rund 10 min | keines |
| Rahmen | Labor, beaufsichtigt, 48 h vorher nichts Hartes, mindestens eine Woche zwischen den Einheiten | allein, jederzeit |
| Reaktion | Spitzenpuls 91,8 ± 5,0 % des Maximums, Empfinden (0–10) Spitze 7,25, Mittel 5,67; das Empfinden stieg von Runde zu Runde | keine Einordnung |
| Abbruchgründe, unerwünschte Ereignisse | nicht berichtet, ausser Muskelkater | – |
| Trainingswirkung | nicht untersucht | wird nicht behauptet, richtig so |

Weitere Arbeiten zum selben Zeitmuster:

- [Boyd 2013](https://doi.org/10.1371/journal.pone.0068091), Volltext: 19 übergewichtige, inaktive Männer von 18 bis 35 Jahren, Rad, 9 Einheiten in 3 Wochen bei 70 oder 100 % der Spitzenleistung. **Sie begannen mit 8 Runden und kamen erst in Woche 3 auf 10.** Vorher und nachher je 5 min ohne Last. Bei 100 % sank das Wohlbefinden deutlich stärker. Unerwünschte Ereignisse werden nicht erwähnt.
- [Hood 2011](https://doi.org/10.1249/MSS.0b013e3182199834), Abstract: 7 inaktive, sonst gesunde Personen, 3 davon Frauen, 45 ± 5 Jahre; 6 Einheiten 10 × 1 min auf dem Rad bei nur rund 60 % der Spitzenleistung.

**Einschätzung:** Das Zeitmuster wurde auch mit Inaktiven durchgeführt, aber mit gemessener Leistung, meist niedriger oder langsam gesteigert.
Ohne Messung kann die App die Studienbelastung nicht nachstellen. Laufen, Rudern und Seilspringen sind mit diesen Arbeiten nicht abgedeckt.
Der Knopfname «gleichmäßig» und die Gleichmässigkeit als Ziel passen; «hart» darf nicht als «so viel wie möglich» gelesen werden.

### Nr. 20

| Punkt | [Thurlow 2023](https://doi.org/10.1007/s40279-023-01853-w), Volltext | App |
|---|---|---|
| Untersucht | 215 Arbeiten zu Mannschaftssport, mittleres Alter ab 16 Jahren; 68 % der Arbeiten mit nationalem oder internationalem Niveau, 27 % mit trainierten Sportlern; Frauen in 14 %. Ausgeschlossen: nicht sportliche Gruppen, Verletzte und wer nach Verletzung zurückkehrt | offen für alle |
| Form | 6 × 30 m geradeaus mit 20 s passiver Pause ist die häufigste Form | gleich |
| Pause | «passiv» schliesst Zurückgehen ein, bei Start von beiden Enden | beginnt mit dem Tipp, ohne Hinweis zum Startpunkt |
| Belastung | Spitzenpuls 182 ± 3 Schläge, Laktat 10,7 ± 0,6 mmol/l, Zeitverlust 5,0 % | keine Einordnung |
| Aufwärmen | «übliches Aufwärmen» war Einschlussbedingung | keines |
| Umgebung | ebener Boden, höchstens 30 °C, keine Vorermüdung | keine Angabe |
| Auslaufen je Sprint | mehr als 10 m empfohlen, weil kurzes Abbremsen die Muskeln stärker beansprucht | keine Angabe |
| Unerwünschte Ereignisse | im gelesenen Volltext nicht berichtet | – |

Die Arbeit empfiehlt gegen Ermüdung 15–25 m und mindestens 30 s Pause. Pausen bis 20 s und Strecken über 30 m nennt sie als Mittel, die Belastung zu **erhöhen**. Die Vorlage liegt also am harten Ende.

- [Thurlow 2024 a](https://doi.org/10.1007/s40279-023-01959-1), Abstract: Trainingsübersicht mit gesunden Sportlern von 14 bis 35 Jahren, mindestens trainiert. Vergleichsprogramm sind **drei** Sätze von 6 × 30 m, zweimal je Woche über 6 Wochen. Die App hat einen Satz; die Wirkung ist nicht übertragbar.
- [Thurlow 2024 b](https://doi.org/10.1002/ejsc.12217), Volltext: 14 trainierte Sportler, davon 4 Frauen, 23 ± 3 Jahre, seit mindestens 3 Monaten verletzungsfrei. Vor den Sprints dynamisches Aufwärmen, 4 Steigerungen über 40 m bei 50, 70, 80 und 90 % und ein voller Sprint, dann 5 min Pause. Keine Verletzung, kein Abbruch. Für 14 Personen sagt das wenig über seltene Ereignisse. Zum Einstieg nennt die Arbeit 2 × 5 × 20 m, dort mit 30 s Pause.

**Einschätzung:** Die Form ist gut beschrieben, aber fast nur bei Trainierten. Die Höchstzeit von 30 s ist ein KYDON-Wert; Sprints in der Übersicht dauerten höchstens 10 s.
Zusätzliches App-Risiko, aus dem Ablauf abgeleitet: Wer jeden Sprint am Gerät beendet, hält es beim Sprinten in der Hand oder greift beim Abbremsen danach.

### Was die Quellen nicht hergeben

- Der [Cochrane-Review 2026](https://doi.org/10.1002/14651858.CD013617.pub2), Abstract, fand in 58 Studien mit gesunden Inaktiven **keinen Bericht zu unerwünschten Ereignissen** und lässt offen, ob danach gesucht wurde. Alle Studien waren beaufsichtigt. Fehlende Berichte sind kein Nachweis der Unbedenklichkeit.
- Nicht untersucht oder nicht gefunden: beide Vorlagen ohne Aufsicht per App, Minderjährige bei Nr. 17, Ungeübte bei Nr. 20, Ältere, Schwangere, Menschen mit Krankheit oder Beschwerden, Hitze.
- Die Übersicht [Wewege 2018](https://doi.org/10.1161/JAHA.118.009305), Abstract, betrifft Herzpatienten in betreuter Rehabilitation. Sie taugt nicht als Beleg für diese App.
- Warnzeichen gehen belastungsbedingten Herzereignissen oft voraus: [Riebe 2015](https://doi.org/10.1249/MSS.0000000000000664), Abstract. Das stützt, dass Abbruchzeichen genannt werden, nicht deren genaue Auswahl.

## 3. Mindestbedingungen

Alle Punkte müssen erfüllt sein. Die Schutzwerte sind vorsichtige KYDON-Regeln, keine Studienwerte, und so zu kennzeichnen.

### A. Hinweis

- [ ] **A1** Steht vor dem Startknopf, ohne Aufklappen, bei jeder Wahl von 17 oder 20, auch nach geänderten Werten.
- [ ] **A2** Enthält: experimentell und fachlich ungeprüft, wer untersucht wurde, Aufwärmen, Abbruchzeichen, Gerät oder Boden.
- [ ] **A3** Die Abbruchzeichen sind auch in der Pause der laufenden Uhr lesbar.
- [ ] **A4** Kein Wort zu Wirkung, Heilung, Vorbeugung, Verletzungszahlen, «sicher» oder «gelenkschonend» ([Massstab](../sprint/KEINE-MEDIZIN.md)).
- [ ] **A5** Das Klassenkriterium «Darum hält der Betreiber sie bis zur Prüfung zurück» (`method.criterion.experimental`) stimmt für 17 und 20 dann nicht mehr und ist in 8 Sprachen anzupassen.

**Wortlautvorschlag Nr. 17**

> Experimentell, fachlich nicht geprüft. Untersucht an 12 gesunden, aktiven Männern von 18 bis 28 Jahren, auf dem Rad und unter Aufsicht. Für andere ist das nicht untersucht.
> Nur auf Rad oder Ergometer. Fahr dich vorher etwa 10 Minuten locker ein. Fahr hart, aber so, dass du alle Runden gleich schaffst, und in der Pause ganz leicht weiter. Neu damit? Beginne mit weniger Runden.

**Wortlautvorschlag Nr. 20**

> Experimentell, fachlich nicht geprüft. Untersucht fast nur an trainierten Mannschaftssportlern. Für Ungeübte ist das nicht untersucht.
> Nur, wenn du Sprints schon trainierst. Wärm dich vorher gründlich auf, mit mehreren Läufen, die schneller werden. Ebener, griffiger Boden, nach dem Ziel mehr als 10 Meter zum Auslaufen. Starte abwechselnd von beiden Seiten. Leg das Handy weg oder lass jemanden tippen.

**Für beide**

> KYDON-Regel, nicht wissenschaftlich geprüft: Brich sofort ab bei Brustschmerz, ungewöhnlicher Atemnot, Herzstolpern, Schwindel oder Schmerz. Bei Ohnmacht oder wenn es nicht rasch nachlässt, wähle den Notruf. Nicht bei Fieber, Infekt oder Beschwerden. Bei Herzleiden, Schwangerschaft oder ärztlichem Sportverbot vorher ärztlich abklären.

Der letzte Text folgt dem vorhandenen `prep.groupWarning`. Den Baustein verwenden, soweit er passt, statt eine zweite Fassung zu pflegen.

### B. Sperren vor dem Start

- [ ] **B1 Alter:** Start nur bei belegtem Alter ab 18 (`isKnownAdult`). `isMinor` genügt nicht: Es meldet ohne Geburtsdatum «nicht minderjährig». Fehlt das Datum, erklärt die App, warum der Start zu ist.
- [ ] **B2 Beschwerden:** Eine Meldung der letzten 14 Tage sperrt den Start. Offene Meldungen zählen mit (`useLockBlocks` und `painRecently`). Nach Ablauf sagt die App nicht, man sei wieder belastbar.
- [ ] **B3 Unbekannt:** Ohne Einwilligung in Gesundheitsangaben weiss die App nichts über Beschwerden (`painKnownHere`). Dann nicht «keine Beschwerden» annehmen, sondern vor dem Start fragen; die Antwort nicht speichern.
- [ ] **B4 Bestätigung:** Vor jedem Start bestätigen: aufgewärmt, keine Beschwerden. Bei Nr. 20 zusätzlich: Ich trainiere Sprints regelmässig. Kein vorausgefülltes Häkchen.
- [ ] **B5 Kein Umweg:** Die Sperre sitzt in der Startfunktion selbst. `go=1` und «laufende Einheit ersetzen» rufen `start()` direkt auf und liefen an einer reinen Knopfsperre vorbei.
- [ ] **B6** Eine schon laufende Uhr wird nie unterbrochen oder gesperrt.
- [ ] **B7** Nutzt ein Trainer die Uhr für andere, prüft die App nur sein eigenes Profil. Der Hinweis sagt, dass die Angaben für die trainierende Person gelten.

### C. Belastung

- [ ] **C1** Ohne Puls und Leistung nur in Worten oder nach Empfinden steuern. Kein erfundener Zielpuls, keine Wattzahl.
- [ ] **C2** Werden Studienwerte zum Empfinden gezeigt, dann als Beobachtung («im Versuch bis etwa 7 von 10»), nicht als Ziel.
- [ ] **C3** Die Pause bei Nr. 20 lässt sich verlängern, ein Abbruch ist jederzeit möglich und wird nicht als Fehlschlag gewertet.
- [ ] **C4** Nr. 17 weist auf weniger Runden für den Einstieg hin. Nr. 20 hat keine Einsteigerfassung.

### D. Keine Empfehlung

- [ ] **D1** 17 und 20 nur durch eigene Wahl: nicht in Plänen, Tagesvorschlägen, «Training starten», Zielausblick oder Antworten von Ask KYDON.
- [ ] **D2** Keine automatische Steigerung, keine Erinnerung, kein «passt zu dir».
- [ ] **D3** Klasse `experimental`, `status: 'unreviewed'` und `evidence: 'NONE'` bleiben. Die Freigabe des Betreibers ist keine fachliche Prüfung.

## 4. Was diese Prüfung nicht ersetzt

- Die Durchsicht durch eine Fachperson aus Sportwissenschaft oder Sportmedizin, besonders für Hinweistext, Altersgrenze, Beschwerdesperre und die Eignung von Nr. 20 ohne Aufsicht.
- Eine rechtliche Prüfung zu Haftung und Hinweispflicht.
- Einen Versuch mit Menschen: ob der Hinweis verstanden wird und die Bedienung beim Sprinten taugt.
- Die Durchsicht der Übersetzungen durch Sprachkundige.

**Entscheid des Betreibers nötig:** Nr. 13 verlangt eine «fachliche Sicherheitsprüfung». Ob dafür eine KI-Prüfung genügt, kann diese Prüfung nicht selbst entscheiden. Meine Empfehlung: zuerst eine Fachperson, mindestens für Nr. 20.
Die harte Regel 11 in `CLAUDE.md` lässt ungeprüfte Trainingsregeln nur hinter dem Vorschauschalter zu. Ob sie auch für Uhrvorlagen gilt, ist als Entscheid festzuhalten, bevor der Code öffnet.

## 5. Technische Prüfliste für den Freigabe-Commit

### Schaltung

- [ ] **T1** Freigabe über ein eigenes Merkmal je Methode. `methodSelectable` entscheidet heute nur nach Klasse: Eine Lockerung für `experimental` öffnet 63 mit, ein Umklassieren löscht die Einordnung.
- [ ] **T2** Geschlossen als Vorgabe: Eine neue experimentelle Methode ohne Merkmal bleibt zu. Ein Prüffall nennt die offene Menge wörtlich: genau `steady_60_60` und `sprints_30m`.
- [ ] **T3** `netlify.toml` und CI behalten `VITE_PLAN_ADVICE = off`. Die Freigabe darf nicht über diesen Schalter laufen, er öffnet Empfehlungen und 63.

### Wege, je für 17, 20 und 63

| Weg | 17 und 20 | 63 (`kick_bursts`) |
|---|---|---|
| Uhr, «Weitere Formate» | wählbar, mit Hinweis | nicht da |
| Suche: Name, Nummer, Kennung, Sportart | Treffer führt zur Einstellseite | kein Treffer |
| `/plan/uhr?format=<id>` | Einstellseite mit Hinweis | fällt auf `rounds` zurück |
| `/plan/uhr?format=<id>&go=1` | startet nicht ohne Bestätigung | fällt auf `rounds` zurück |
| Laufende andere Einheit ersetzen | Bestätigung bleibt nötig | nicht möglich |
| Plan, Tagesvorschlag, freies Training, Ask KYDON | nicht genannt | nicht genannt |
| Schon laufende oder gespeicherte Uhr | läuft weiter, bleibt lesbar | läuft weiter, bleibt lesbar |

### Bauten und Prüffälle

- [ ] **T4** Vier Bauten (`VITE_TRAINING_PLAN` / `VITE_PLAN_ADVICE`): preview/off (Auslieferung), preview/preview, on/off, off/off. 17 und 20 verhalten sich überall gleich; 63 ist nur in preview/preview wählbar.
- [ ] **T5** Sperren einzeln prüfen: 17 Jahre, 18. Geburtstag, ohne Geburtsdatum, Meldung vor 14 und vor 15 Tagen, offene Meldung, ohne Einwilligung. Gegenprobe: Sperre entfernen, der Fall muss rot werden.
- [ ] **T6** Diese Dateien führen heute alle drei Methoden als verborgen: `regel11Schalter`, `empfehlungenAus`, `methodenKlassen`, `methodenDurchfuehrung`, `search`, `abnahme-methodenklassen` und `abnahme-methodenklassen-dritte`. Für 63 muss jede Erwartung stehen bleiben, nicht mit den anderen verschwinden.
- [ ] **T7** 8 Sprachen: `checkLocale` für jede, Hinweis bei 320 px und grosser Schrift ganz lesbar, Startknopf verdeckt ihn nicht, Screenreader liest ihn vor dem Start.
- [ ] **T8** Altbestand: Einheiten mit `preset` 17, 20 oder 63 unverändert, keine nachträgliche Umdeutung, kein neues Feld ohne Migration.
- [ ] **T9** Ohne Netz: Hinweis und Sperren wirken gleich.
- [ ] **T10** `METHODENKLASSEN.md`, `METHODENSTAND.md` und `docs/offen.md` nachgeführt, überall «vom Betreiber geöffnet, fachlich ungeprüft».

## 6. Nebenbefund

`max_60_60` (Nr. 18) hat dieselben Zeiten wie Nr. 17, verlangt aber «so viel wie möglich», hat keine Quelle und ist schon heute in jedem Bau wählbar, ohne Warnung. `sit_30_240` nennt nur das Aufwärmen.
Würde nur 17 abgesichert, trüge die mildere Vorlage den strengeren Schutz. Empfehlung: Hinweis und Sperren auch dort prüfen. Das liegt ausserhalb dieses Auftrags.
