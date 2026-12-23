# Unabhängige Gegenprüfung der Methodenklassen

Stand 23. Dezember 2026. Fachteil A geprüft an 8e611887, Verhalten (Teil B) an 214cf952. Am Produktcode wurde nichts geändert.
Das ist eine Gegenprüfung durch eine KI. **Sie ist keine fachliche Freigabe: Die gibt nur ein Mensch.**

## Gesamturteil je Bau

| Bau | Urteil | Grund |
|---|---|---|
| `off` | **Mangel mittel** (M1–M4) | Eigener Plan, Uhr, Satzformen und Offlinebetrieb laufen. Eine begonnene Einheit eines gesperrten Plans hat keinen Weg zum Sichern. |
| `on` | **Mangel mittel** (M2–M5) | Uhr und Satzformen laufen. Die App schlägt nach schweren Rückmeldungen von sich aus Entlastung vor. |
| `preview` | **Mangel mittel** (M3, M4) | Alle Verhaltensfälle bestanden. Es bleiben Kennzeichnung und ein Übungstext. |

Schwere Mängel: keine gefunden. M1 muss behoben sein, bevor eine ausgelieferte Seite von `preview` auf `off` wechselt.

## Mängel

| Nr. | Schwere | Bau | Befund | Beleg |
|---|---|---|---|---|
| M1 | mittel | off | Eine in on oder preview begonnene Einheit eines gesperrten Plans führt mit «Zurück» nur auf den Hinweis. Dort lässt sie sich weder fortsetzen noch sichern noch beenden. | `SessionPlayerScreen.tsx` (`lockedStored`), `PlanLockedNotice.tsx`; Fall «aus der begonnenen Einheit führt ein Weg zum Beenden» (erwarteter Fehlschlag) |
| M2 | mittel | off, on | Reduktionssätze, die in der Vorschau begonnen wurden, rechnen weiter: Neue Last 100 kg im ersten Satz setzt den zweiten auf 80 kg. | `src/domain/setFormats.ts:143`–`144` (gespeichertes `share`); Fall «Reduktionssätze aus der Vorschau» (erwarteter Fehlschlag) |
| M3 | mittel | alle | Elf eingebaute Methoden haben in der App keine Klasse, kein Kriterium und keine Herkunft: Nr. 2, 9, 31, 34, 35, 36, 37, 41, 43, 46, 75. Verlangt ist die Kennzeichnung unabhängig vom Schalter. | `MethodClassInfo` steht nur in `ClockFormats.tsx:51`, `ClockScreen.tsx:380`, `SetFormatPicker.tsx:45`, `PairMethodNotes.tsx:14`; METHODENSTAND.md sagt es selbst |
| M4 | mittel | alle | Nordic Curl nennt «rund 51 %», verschweigt aber den Widerspruch: Impellizzeri 2021 nennt die Belege nicht schlüssig (Risikoverhältnis 0,59; 95-%-Bereich 0,27–1,29). METHODENKLASSEN.md führt ihn auf. | `src/data/library/exerciseTexts/BW.json`, `EX_BW_042` |
| M5 | mittel | on | Nach zwei schweren Rückmeldungen schlägt die App im eigenen Plan von sich aus Entlastung vor. Die Schwellen sind eine ungeprüfte eigene Regel. Der Code beruft sich auf Auftrag 07, Abschnitt 2; dort steht keine Ausnahme fürs Entlasten. **Der Betreiber muss entscheiden.** | `src/domain/planMode.ts:19`–`24`, `src/domain/adaptation.ts` (`reviewFeedback`); Fall «Rückmeldung zu schwer» |
| L1 | leicht | alle | «Experimentell» ist kein Sachkriterium, sondern die Betreiberliste 17, 20, 63. Der Text träfe auch auf alle «untersuchten» Einträge zu. | `method.criterion.experimental` |
| L2 | leicht | alle | EMOM und AMRAP sind «konfigurierbar», «Auf Zeit» ist «untersucht», trotz gleicher Quellen (Smith 2025, Barba-Ruíz 2024). | `src/data/clockFormats.ts:54`, `:82`, `:83` |
| L3 | leicht | Doku | Nr. 9, 31, 34, 37 gelten als «untersucht», obwohl laut Regel zählt, was die App anbietet, und das sind eigene Vorgaben. | `METHODENKLASSEN.md` |
| L4 | leicht | alle | «Praxis» sammelt auch eigene Zusammenstellungen ohne belegte Praxis (`max_60_60`, `run_station`, `ladder`, `box_bursts`, `grappling`). Der Name verspricht mehr. | `src/data/clockFormats.ts` |
| L5 | leicht | alle | Wirk- und Schutzaussagen ohne Quelle in Übungstexten, siehe unten. | `src/data/library/exerciseTexts/` |
| L6 | leicht | off | `/plan/zuweisen` zeigt nur «Trainingsplan (Vorschau) / Plan zuweisen», ohne zu sagen, dass es gesperrt ist. `/plan/programme/<id>` sagt «gibt es in der Bibliothek nicht». | `AssignScreen.tsx:78`, `ProgramDetailScreen.tsx:57` |
| L7 | leicht | alle | Der Knopf zur Klasse heisst nur wie die Klasse. Mit Screenreader fehlt der Bezug zur Methode. | `MethodClassInfo.tsx` |
| L8 | leicht | alle | Französisch: Der Hinweis zur Satzgrenze siezt, die App duzt sonst meist. | `src/i18n/fr.extra.json:4679` |

## Teil A: Fachliches

### 1. Kriterien und Blindeinordnung

Urteil: **Mangel leicht** (L1–L4). Die Kriterien sind lesbar und meist nachvollziehbar, aber nicht gleich streng. Das App-Kriterium für «belegt» lässt ausserdem den Vergleich mit einer Gruppe ohne die Methode und die Widerspruchsfreiheit weg. «Untersucht» neben «unser Startwert» («Auf Zeit») ist für Laien schwer zu deuten.

Einschränkung: Beim ersten Lesen waren die Zuordnungen von 17, 18, 19, 20, 21, 22, 27 und 29 schon sichtbar. Blind blieben die folgenden 16.

| Eintrag | Blind | Zuordnung |
|---|---|---|
| Boxen, MMA, Grappling | Praxis | Praxis |
| Tabata, German Volume Training, Cluster, Dropsets, Rest-Pause, Nr. 43 | untersucht | untersucht |
| Intervalle | konfigurierbar | konfigurierbar |
| **EMOM, AMRAP** | untersucht | **konfigurierbar** |
| **Nr. 9, 31, 34** | Praxis | **untersucht** |
| Nr. 75 | zwischen Praxis und untersucht | Praxis |

Fünf von 16 weichen ab.

### 2. Quellen

Urteil: **bestanden bis auf M4.** Selbst gelesen über PubMed; Abstract, wo nicht «Volltext» steht. Zahlen, Gruppe und Aussage im App-Text stimmen, sofern nichts anderes steht.

| Eintrag | Quelle | Ergebnis |
|---|---|---|
| 17 | [Mao 2022](https://doi.org/10.3389/fphys.2022.986920) | stimmt |
| 19 | [Hazell 2010](https://doi.org/10.1007/s00421-010-1474-y) | stimmt |
| 20 | [Thurlow 2023](https://doi.org/10.1007/s40279-023-01853-w) | stimmt |
| 21 | [Helgerud 2007](https://doi.org/10.1249/mss.0b013e3180304570) | Zeiten stimmen; die Intensität der Studie nennt die App nicht |
| 22 | [Rønnestad 2020](https://doi.org/10.1111/sms.13627) | stimmt |
| 23 | [Tabata 1996](https://doi.org/10.1097/00005768-199610000-00018), [1997](https://doi.org/10.1097/00005768-199703000-00015) | stimmt |
| 63 | [Ouergui 2020](https://doi.org/10.3390/ijerph17124506), Volltext | stimmt; dass es Jugendliche waren, fehlt |
| 1 | [Amirthalingam 2017](https://doi.org/10.1519/JSC.0000000000001747), [Hackett 2018](https://doi.org/10.3390/sports6010007) (Volltext) | stimmt |
| 3 | [Davies 2021](https://doi.org/10.1007/s40279-020-01408-3) | stimmt |
| 4, 5, 6 | [Sødal 2023](https://doi.org/10.1186/s40798-023-00620-5), [Tsartsapakis 2026](https://doi.org/10.3390/jfmk11010080), [Cardozo 2023](https://doi.org/10.1016/j.jbmt.2023.04.070) | stimmt |
| 7, 11 | [Zhang 2025](https://doi.org/10.1007/s40279-025-02176-8), [Thapa 2024](https://doi.org/10.1186/s40798-024-00771-z) | stimmt |
| 25–27 | [Smith 2025](https://doi.org/10.3389/fphys.2024.1511961), [Barba-Ruíz 2024](https://doi.org/10.3389/fphys.2024.1358191) | nur akute Messungen, siehe L2 |
| 57 | [Kamandulis 2018](https://doi.org/10.1519/JSC.0000000000002056) | richtig nur als Hintergrund genannt |
| 43 | [van Dyk 2019](https://doi.org/10.1136/bjsports-2018-100045), [Al Attar 2017](https://doi.org/10.1007/s40279-016-0638-2), [Impellizzeri 2021](https://doi.org/10.1016/j.jclinepi.2021.09.007) | Zahl stimmt, Widerspruch fehlt (M4) |
| 75 | [Konrad 2024](https://doi.org/10.1016/j.jshs.2023.06.002) | stimmt |
| Copenhagen | [Harøy 2019](https://doi.org/10.1136/bjsports-2017-098937) | stimmt |
| Liegestütz | [Kotarsky 2018](https://doi.org/10.1519/JSC.0000000000002345), [Calatayud 2015](https://doi.org/10.1519/JSC.0000000000000589) | stimmt |

### 3. Wirk-, Schutz- und Überlegenheitsaussagen

Urteil: **Mangel leicht** (L5). «Sicherste», «einzige Übung» und Ähnliches kommt nicht mehr vor. Copenhagen, EX_BW_034 (Hauptaussage) und der Hinweis an EX_COND_128 sind in Ordnung. Ohne Quelle stehen noch:

- Schutz: EX_PLYO_052 («Achillessehnen-Schonung»), EX_MOB_103 («rückenschonender»), EX_SPD_087 und EX_SPD_090 («Verletzungsrisiko»).
- Wirkung: EX_BW_034 (Zusatz zur Plank), EX_CORE_109 («trainiert … isoliert»), EX_COND_122, EX_BW_038, EX_BW_045, EX_KB_083, EX_CORE_108, EX_CORE_111, EX_CORE_114, EX_STR_ACC_033.

### 4. Befunde aus PRUEFUNG-METHODEN-2.md

| Befund | Stand | Beleg |
|---|---|---|
| Kennzeichnung 17, 20, 63 | erledigt | nur Vorschau, `clockFormats.ts:46`, `:53`, `:68` |
| Kennzeichnung 23, 25, 26, 27, 28, 57, 58, 67 | erledigt | Klasse und Herkunft in `clockFormats.ts`; 58 nennt U17 |
| Kennzeichnung 31, 34 | teilweise | «Vorgabe der App» steht da, die Klasse fehlt (M3) |
| Kennzeichnung 9, 41 | teilweise | nur Dosishinweis, keine Klasse (M3); «sicherste» und «einzige» gestrichen |
| Methoden 19, 21, 22 ändern | erledigt | `clockFormats.ts:48`–`52` |
| Methode 43 ändern | teilweise | Zahl berichtigt, Widerspruch fehlt (M4) |
| Methode 75 ändern | erledigt | Aussage zu 30 s fehlt; «Knie zur Wand» nennt die Dauer jetzt «nicht belegt» |
| Sieben alte Voreinstellungen | erledigt | `clockFormats.ts:79`–`93` |
| Startwerte gegen Studienvorgaben | erledigt für Uhr und Satzformen | Feld `origin`, Zeile «Herkunft» |
| Stille Kürzung | erledigt | `setFormats.ts:101`–`103`; Fälle zur Satzgrenze |
| Handball-Link, Kommentar `rst_30m` | erledigt | `mobility.ts:38`, `trainingRules.ts:95` |
| Übersetzungen | erledigt | da, nb, sv (Pallof), fr («For time», «rounds»), Medizinballwurf |
| METHODENSTAND.md, ABGLEICH-METHODEN.md | erledigt | mit 214cf952 nachgeführt |

## Teil B: Verhalten in allen drei Bauten

Eigene Fälle: `tests/abnahme-methodenklassen.spec.ts`, ein Arbeiter, Projekt `phone`.

| Punkt | off | on | preview |
|---|---|---|---|
| 1 Wählbarkeit, 17, 20 und 63 von Hand | bestanden | bestanden | bestanden |
| 2 Klasse, Quelle, Tastatur, 320 px, hell und dunkel | bestanden für Uhr und Satzformen, sonst M3 | wie off | wie off |
| 3 Direkte Navigation | bestanden | bestanden | bestanden |
| 4 Gespeichertes, alle 27 Uhrwahlen und 7 Satzformen aus der Vorschau fortgesetzt | bestanden | bestanden | bestanden |
| 5 Offline mit Dienstarbeiter | bestanden | bestanden | bestanden |
| 6 Altbestände, Schemastand 48–51, alte laufende Uhr | bestanden | bestanden | bestanden |
| 7 Reduktionssätze | M2 | M2 | entfällt |
| 7 Rückmeldungen | bestanden | M5 | entfällt |
| 7 Progressionsregeln, berechneter Plan, Schlagzählung | bestanden | bestanden | entfällt |
| 8 Satzgrenze | bestanden | bestanden | bestanden |
| 9 Acht Sprachen | bestanden, L8 | bestanden, L8 | bestanden, L8 |
| 10 Eigener Plan, Kalender, Tagesansicht; Übriges gesperrt | bestanden, L6 | entfällt | entfällt |
| 11 Gespeicherte Pläne | bestanden | bestanden | bestanden |
| 12 Begonnene Einheit eines gesperrten Plans | M1 | entfällt | entfällt |
| 13 Suche, Heute, Erinnerung, Plandatei | bestanden | entfällt | entfällt |

Eine Adresse, die ein Uhrformat nennt, gibt es nicht: `/plan/uhr` kennt nur Runden, Arbeit und Pause (`ClockScreen.tsx`). Verborgene Formate sind darüber nicht erreichbar.

### Zu Punkt 12

- **«Bereits gespeicherte Trainings bleiben vollständig erhalten»:** dem Wortlaut nach nicht verletzt. Plan und abgeschlossene Einheiten bleiben unverändert.
- **Regel 8 (nie mitten am Testtag sperren):** Sie steht bei den Grenzen des Abos und meint Messungen, ist also nicht direkt verletzt. Ihrem Sinn nach schon: Wer mitten im Training den neuen Bau bekommt, wird ausgesperrt.
- **Verlust von Sätzen:** Zurück, Neuladen und Warten verlieren nichts. Nach drei Stunden ohne Aktivität stehen die Sätze im Trainingslog, ohne Anstrengung, und die geplante Einheit bleibt offen. Wer vorher etwas anderes starten will, hat nur «Verwerfen und hier starten». Das löscht die Sätze endgültig. Der Dialog sagt es, bietet aber kein Sichern an.
- **Kleinste Lösung:** Auf dem Hinweis einen Knopf «Sätze sichern und beenden», der denselben Weg nutzt wie die vergessene Einheit (`saveForgotten.ts`).

## Nicht geprüft

- Echtes Konto, Abgleich mit dem Server, echte Geräte, iOS, Push über den Server.
- Trainerzuweisung über den Server. Ein zugewiesener Plan wurde nur als örtlicher Bestand geprüft.
- Der Weg preview → off → preview in einer Kette. Geprüft ist: In off und on bleibt der Bestand Feld für Feld gleich, und die Vorschau öffnet denselben Bestand.
- «Schlaggrenze»: Unter diesem Namen steht nichts im Code. Geprüft wurde die Schlagzählung über das Mikrofon.
- Vorlesen mit einem echten Screenreader; geprüft sind Namen, Zustände und axe.
- Muttersprachliche Prüfung. Englisch und Französisch wurden ganz gelesen, die übrigen in Stichproben.
- Volltexte ausser Ouergui und Hackett. Die Regelwerke der Kampfsportverbände wurden nicht neu abgerufen.
