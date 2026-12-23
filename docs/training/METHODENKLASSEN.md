# Methodenklassen

Stand 23. Dezember 2026, Zuordnung geprüft an 031e8f59; Nr. 12, 13, 71, 80, 82 und 83 sowie die Änderungen nach der [unabhängigen Abnahme](ABNAHME-METHODENKLASSEN.md) nachgetragen. Grundlage: [Betreiberentscheidung 07](../masterauftraege/07-TRAININGSMETHODEN-UND-FORMELPRUEFUNG.md), Abschnitt 2.
Die Einordnung stammt von einer KI. **Eine fachliche Freigabe durch einen Menschen liegt bei keiner Methode vor.**

| Klasse | Anzahl |
|---|---|
| Wissenschaftlich belegt (`proven`) | 0 |
| Wissenschaftlich untersucht (`studied`) | 20 |
| Praxisorientierte Trainingsmethode (`practice`) | 15 |
| Individuell konfigurierbar (`configurable`) | 12 |
| Experimentell / fachlich ungeprüft (`experimental`) | 3 |
| Summe | 50 |

Alle 50 Einträge tragen die Kennzeichnung in der App: 34 im Code (19 Uhrformate, 4 Zeitgeber, 4 alte Voreinstellungen, 7 Satzformen), dazu Supersatz und Kontrast sowie 14 weitere eingebaute Methoden. Sie decken 39 der 40 Methoden des Prüfberichts ab (Nr. 36 ist ein Messverfahren), dazu Nr. 2, 29, 37, 71, 80, 82 und 83. Nr. 12 ist nicht gebaut; Nr. 13 und 36 sind Messverfahren ohne Klasse (bei Nr. 36 zeigt die App Quelle und Hinweis). Keiner davon zählt mit.

## Kriterien

Es zählt, was die App **anbietet**, nicht der Name. Geprüft wird in dieser Reihenfolge; die erste zutreffende Klasse gilt.

1. **Experimentell:** Vorlage nach einer Studie, fachlich nicht geprüft, darum vom Betreiber bis zur Prüfung zurückgehalten. Genau Nr. 63. Nr. 17 und 20 sind seit der Betreiberentscheidung 09, Nr. 13 «untersucht» und mit Hinweis wählbar.
2. **Konfigurierbar:** neutrales Werkzeug. Die App sagt nur, wie es bedient wird, und nennt keine Methode als Vorgabe. Die Werte sind Startwerte. Das gilt auch, wenn es zu dem Werkzeug Studien gibt.
3. **Belegt:** Alle fünf Punkte sind erfüllt.
   - Eine gelesene systematische Übersicht oder Metaanalyse kontrollierter Studien stützt die Wirkung, oder mindestens drei unabhängige kontrollierte Studien. Eine Einzelstudie genügt nie.
   - Wirkung und Gruppe sind benannt, und beides steht in der App.
   - Die angebotene Form entspricht der untersuchten, **einschliesslich Intensität und Art der Belastung**. Gleiche Minuten allein reichen nicht.
   - Verglichen wurde mit einer Gruppe ohne diese Methode. «Kein Unterschied zu normalen Sätzen» ist kein Beleg.
   - Keine gelesene Arbeit gleicher Güte widerspricht in der Hauptaussage.
4. **Untersucht:** Die Form kommt in mindestens einer gelesenen Studie vor. Bei Intervallen müssen Arbeits- und Pausenzeit übereinstimmen, denn sie sind die Methode. Bei Satz- und Zirkelformen genügt der Aufbau. Abweichende Zahlen sind als eigener Startwert gekennzeichnet. Keine Wirkaussage. «Untersucht» meint also die Form, nicht jede Zahl: Was nicht aus der Quelle stammt, steht in der App bei der Herkunft als «unser Startwert».
5. **Praxis:** alles Übrige mit einer Methode dahinter, aus Sport oder Regelwerk. Auch eigene Zusammenstellungen fallen darunter; dann steht bei der Herkunft «unser Startwert», und eine Verbreitung im Sport ist damit nicht behauptet. Ein Regelwerk belegt eine Kampfdauer, keine Wirkung.

**Geschärft gegenüber dem Entwurf:** die Reihenfolge, die Intensität als Teil der Form, der Vergleich ohne die Methode, der Umgang mit Widerspruch und die Regel zu Intervallzeiten. Ohne diese Punkte liesse sich fast jede Uhr mit passenden Minuten als belegt ausgeben.

### Klasse wechseln

- **Höher:** Quelle mit Link, Lesart (Volltext oder Abstract), Gruppe und Wirkung hier eintragen. Danach prüft eine zweite, unabhängige Lesung am Original. Erst dann ändert sich der Code.
- **Nach «belegt»:** zusätzlich fachliche Freigabe durch einen Menschen (Vorschlag, Entscheid beim Betreiber).
- **Aus «experimentell»:** nur durch den Betreiber.
- **Tiefer:** sofort, sobald ein Kriterium wegfällt, zum Beispiel wenn Zahlen im Code geändert werden oder eine Quelle zurückgezogen wird.
- Ändert der Nutzer Werte, gilt die Klasse nur noch für die Vorlage, nicht für seine Einstellung.

Klasse, Herkunft der Zahlen und Freigabe sind drei getrennte Angaben. Die Klasse löst nie eine Belastungsempfehlung aus.

## Zuordnung

Herkunft: **Studie** (Zahlen stehen in der Quelle), **teils** (ein Teil), **Regelwerk**, **Startwert** (eigene Wahl), **keine** (keine Zahl).
Gelesen als: **V** = einschlägige Stellen im Volltext, **A** = nur Abstract, **R** = Stelle im Regelwerk. Eine Zeile mit «früher» stützt sich auf die [erste](QUELLENPRUEFUNG-METHODEN.md) oder [zweite](QUELLENPRUEFUNG-METHODEN-2.md) Quellenprüfung.

### Uhrformate (`CLOCK_FORMATS`)

| Nr. · Code-ID | Klasse | Herkunft | Quelle | Gelesen | Begründung |
|---|---|---|---|---|---|
| 17 · `steady_60_60` | studied | Studie | [Mao 2022](https://doi.org/10.3389/fphys.2022.986920) | V | 10 × 60/60 s auf dem Rad bei 90 % der Spitzenleistung, 12 Männer, nur Sofortreaktion; mit Hinweis frei (Entscheidung 09, Nr. 13). |
| 18 · `max_60_60` | practice | Startwert | keine | — | Keine gelesene Studie zu 10 × 1 min mit vollem Einsatz. |
| 21 · `four_by_four` | studied | Studie | [Helgerud 2007](https://doi.org/10.1249/mss.0b013e3180304570) | A | Zeiten stimmen; die App nennt die nötige Intensität nicht. Siehe «Nahe an belegt». |
| 19 · `sit_30_240` | studied | Studie | [Hazell 2014](https://pubmed.ncbi.nlm.nih.gov/25350032/), [Hazell 2010](https://doi.org/10.1007/s00421-010-1474-y) | A | 2014 prüft genau 4 × 30 s mit 4 min Pause, aber nur sofort bei 8 Männern; 2010 ist die Trainingsstudie und steigert von 4 auf 6 Sprints. |
| 22 · `blocks_30_15` | studied | teils | [Rønnestad 2020](https://doi.org/10.1111/sms.13627) | A | Arbeits-, Pausen- und Blockpausenzeit wie dort, Runden und Blöcke nicht; Lizenz CC BY-NC, nur Verweis. |
| 20 · `sprints_30m` | studied | teils | [Thurlow 2023](https://doi.org/10.1007/s40279-023-01853-w) | V | 6 × 30 m mit 20 s ist dort die häufigste Form; die Höchstzeit von 30 s ist unsere; mit Hinweis frei (Entscheidung 09, Nr. 13). |
| 27 · `for_time` | configurable | Startwert | Hintergrund: [Smith 2025](https://doi.org/10.3389/fphys.2024.1511961), [Barba-Ruíz 2024](https://doi.org/10.3389/fphys.2024.1358191) | V | Zeitgeber ohne Übungsvorgabe, wie EMOM und AMRAP; in den Studien nur einzelne Einheiten, 3 Runden und 20 min sind unsere. |
| 29 · `run_station` | practice | Startwert | [Brandt 2025](https://doi.org/10.3389/fphys.2025.1519240) nur als Hintergrund | A | Eigene Variante; untersucht wurde ein ganzer simulierter Wettkampf mit 11 Personen. |
| 28 · `ladder` | practice | Startwert | keine | — | Keine gelesene Studie zur Leiter. |
| 58 · `boxing_olympic` | practice | Regelwerk | [World Boxing, Februar 2024](https://boksing.no/media/vzifckvx/world-boxing-competition-rules-feb-2024-v3-9-clean.pdf), 1.1.5–1.1.7 | R | 3 × 3 min, 1 min Pause für Elite und U19; U17 boxt 2 min. |
| 61, 62 · `wrestling` | configurable | Startwert | keine | — | Neutral 3 × 3 min; der Nutzer stellt sein Regelwerk ein. |
| 59, 60 · `judo` | configurable | Startwert | keine | — | wie Ringen |
| 65, 66 · `bjj` | configurable | Startwert | keine | — | wie Ringen |
| — · `taekwondo` | configurable | Startwert | keine | — | wie Ringen |
| 70 · `karate` | configurable | Startwert | keine | — | wie Ringen |
| 68 · `muay_thai` | configurable | Startwert | keine | — | wie Ringen |
| 69 · `kickboxing` | practice | Regelwerk | [WAKO 2022](https://www.wako.sport/_files/ugd/6445bf_4945eef1b6a649b7bf055956396dace0.pdf), Art. 4.3–4.5 | R | 3 × 2 min, 1 min Pause; auf der Matte gilt das bei Meisterschaften nur für Junioren und Senioren. |
| 57 · `box_bursts` | practice | Startwert | [Kamandulis 2018](https://doi.org/10.1519/JSC.0000000000002056) nur als Hintergrund | A | Untersucht sind 3 × 14 × 3 s mit 10 s Pause; unsere 5/15 s kommen dort nicht vor. |
| 63 · `kick_bursts` | experimental | Studie | [Ouergui 2020](https://doi.org/10.3390/ijerph17124506) | V | 10 × 6/10 s, erste Woche 3 Sätze mit 3 min Pause, danach je Woche einer mehr bis 6; eine Studie, 36 Jugendliche; Betreiberentscheid. |

### Zeitgeber (`CLOCK_TIMERS`) und alte Voreinstellungen (`NAMED_PRESETS`)

| Nr. · Code-ID | Klasse | Herkunft | Quelle | Gelesen | Begründung |
|---|---|---|---|---|---|
| — · `rounds` | configurable | Startwert | keine | — | Reiner Zeitgeber. |
| 25 · `emom` | configurable | Startwert | Hintergrund: [Smith 2025](https://doi.org/10.3389/fphys.2024.1511961) | V | Zeitgeber ohne Übungsvorgabe; in der Studie 20 min mit vier Übungen. |
| 26 · `amrap` | configurable | Startwert | Hintergrund: [Barba-Ruíz 2024](https://doi.org/10.3389/fphys.2024.1358191) | V | Zeitgeber ohne Übungsvorgabe; die 12 min kommen dort vor, eine Wirkung wurde nicht gemessen. |
| — · `intervals` | configurable | Startwert | keine | — | Reiner Zeitgeber, 40/20 s ist unsere Wahl. |
| 58 · `boxing` | practice | Startwert | keine gelesen | — | 12 × 3 min ist im Profiboxen üblich, ein Regelwerk dazu war nicht abrufbar. |
| 67 · `mma` | practice | Startwert | keine gelesen | — | 3 × 5 min ist üblich; das abgerufene MMA-Dokument des US-Verbands regelt die Wertung, nicht die Dauer. |
| 65, 66 · `grappling` | practice | Startwert | keine | — | Eigene Wahl. |
| 23 · `tabata` | studied | Studie | [Tabata 1996](https://doi.org/10.1097/00005768-199610000-00018), [Tabata 1997](https://doi.org/10.1097/00005768-199703000-00015) | A | 1996 waren es 7–8 Runden (Training, 7 Personen), 1997 6–7 (Messung); Rad, rund 170 % der VO₂max. Unsere 8 liegen also in der Spanne von 1996. |

### Satzformen (`SET_FORMATS`) und freies Training

| Nr. · Code-ID | Klasse | Herkunft | Quelle | Gelesen | Begründung |
|---|---|---|---|---|---|
| 1 · `gvt_10x10` | studied | Studie | [Amirthalingam 2017](https://doi.org/10.1519/JSC.0000000000001747), [Hackett 2018](https://doi.org/10.3390/sports6010007) | A, V | 19 und 12 Männer: 10 Sätze brachten nicht mehr als 5. Die Pause von 60–90 s steht nur bei Hackett. |
| 1 · `volume_5x10` | studied | Studie | wie oben | A, V | Vergleichsgruppe derselben Studien; keine Gruppe ohne Training. |
| 3 · `cluster` | studied | Startwert | [Davies 2021](https://doi.org/10.1007/s40279-020-01408-3) | A | Metaanalyse mit 29 Studien ohne Unterschied zu normalen Sätzen; unser 3 × (3 × 2) steht nicht im Abstract. |
| 5 · `rest_pause` | studied | Startwert | [Tsartsapakis 2026](https://doi.org/10.3390/jfmk11010080) | V | Dort nur ein kleiner möglicher Vorteil beim Muskelaufbau; eine Pausendauer nennt der Text nicht. |
| 4 · `drop_sets` | studied | Startwert | [Sødal 2023](https://doi.org/10.1186/s40798-023-00620-5) | V | Kein Unterschied im Muskelaufbau zu normalen Sätzen; dort sinkt die Last meist um 20–25 %. |
| 6 · `pyramid` | studied | Startwert | [Cardozo 2023](https://doi.org/10.1016/j.jbmt.2023.04.070) | A | Kein Vorteil gegenüber gleichen Sätzen; 12/10/8 steht nicht im Abstract. |
| 6 · `reverse_pyramid` | studied | Startwert | wie oben | A | wie Pyramide; beide Richtungen sind im Abstract nicht getrennt ausgewertet. |
| 7 · Supersatz | studied | keine | [Zhang 2025](https://doi.org/10.1007/s40279-025-02176-8) | A, früher V | 19 Studien: kürzere Einheit, ähnlicher Zuwachs, höhere Anstrengung. |
| 11 · Kontrast | studied | keine | [Thapa 2024](https://doi.org/10.1186/s40798-024-00771-z) | A | 68 Studien, geringes Vertrauen; wie man es am besten macht, ist offen. |

### Übrige eingebaute Methoden

Im Code: `src/data/builtInMethods.ts` (Kurztexte `method.builtIn.<id>`, Orte in [METHODENSTAND.md](METHODENSTAND.md)). Die Spalte «Begründung» ist Arbeitsstand; die App nennt zu keiner Übung Verletzungszahlen oder Vorbeugung.

| Nr. | Klasse | Herkunft | Quelle | Gelesen | Begründung |
|---|---|---|---|---|---|
| 2 · Doppelte Progression | practice | Startwert | [Larsen 2021](https://doi.org/10.7717/peerj.10663), [Plotkin 2022](https://doi.org/10.7717/peerj.14142) nur als Hintergrund | früher | Die Regel selbst hat keine Quelle geprüft. |
| 9 · Isometrisch halten | studied | Startwert | [Oranchuk 2019](https://doi.org/10.1111/sms.13375) | A | 26 Arbeiten; Haltezeit und Sätze der App stehen nicht im Abstract. |
| 31 · Laufen mit Kraft | studied | Startwert | [Llanos-Lagos 2024](https://doi.org/10.1007/s40279-023-01978-y) | A, früher V | Die Wirkung hängt an hoher Last oder Kombinationen; der Wochenplan legt das nicht fest. Die Grenze von 3 ist unsere. |
| 34 · Kraft und Ausdauer | studied | Startwert | [Schumann 2022](https://doi.org/10.1007/s40279-021-01587-7) | A, früher V | 43 Studien zur Verträglichkeit, nicht zu unserem Wochenplan. |
| 35 · Taper | studied | Startwert | [Wang 2023](https://doi.org/10.1371/journal.pone.0282838) | A, früher V | Belegt bei Ausdauersportlern; unsere Vorlagen sind für Kampfsport und nennen keine Umfangszahl. |
| 36 · Dauer × Empfinden | keine, Messverfahren | Studie | [Haddad 2017](https://doi.org/10.3389/fnins.2017.00612) | A, früher V | Ein Messverfahren, keine Trainingsform; keine Vorhersage von Verletzungen. |
| 37 · Bewegtes Aufwärmen | studied | Startwert | [Behm 2016](https://doi.org/10.1139/apnm-2015-0235) | A | +1,3 % Sofortleistung durch bewegtes Dehnen; mit weiteren bewegten Übungen danach kein klarer Effekt. Unsere Folge ist nicht untersucht. |
| 41 · Rumpf gegen Rotation | practice | Startwert | [Saeterbakken 2022](https://doi.org/10.1007/s40279-021-01637-0) nur als Hintergrund | V | Untersucht ist Rumpftraining allgemein; die Pallof Press kommt im Text nicht vor. |
| 43 · Nordic Curl | studied | Startwert | [van Dyk 2019](https://doi.org/10.1136/bjsports-2018-100045), [Al Attar 2017](https://doi.org/10.1007/s40279-016-0638-2), dagegen [Impellizzeri 2021](https://doi.org/10.1016/j.jclinepi.2021.09.007) | A | Zwei Metaanalysen fanden rund 51 % weniger Verletzungen mit Programmen, die die Übung enthalten; die Neuauswertung nennt den Beleg nicht schlüssig. |
| 46 · Einheiten trennen | configurable | keine | keine | — | Reine Einteilung im eigenen Plan. |
| 75 · Tiefe Hocke, Knie zur Wand | practice | Startwert | [Konrad 2024](https://doi.org/10.1016/j.jshs.2023.06.002) nur als Verweis (CC BY-NC-ND) | A | Die Arbeit behandelt Dehnen allgemein, nicht diese beiden Übungen. |

### Übungen und Test aus dem Abgleich (Nr. 12, 13, 71, 80, 82, 83)

Nr. 71, 80, 82 und 83 zeigen Klasse, Herkunft und Quelle in der App wie die übrigen eingebauten Methoden (Übungsseite und Satz-Log, in jedem Bau). Nr. 12 und 13 zeigen keine Kennzeichnung.

| Nr. | Klasse | Herkunft | Quelle | Gelesen | Was eingebaut ist |
|---|---|---|---|---|---|
| 12 · Tempoverlust mit Schlitten | keine, nicht eingebaut | – | – | — | Nur die Übung Schlittensprint. Die Spanne «10–25 %» im Übungstext ist gestrichen. Der Rechner ist zurückgenommen, siehe unten. |
| 13 · Richtungswechsel je Bein | keine, Messverfahren | teils | [Bishop 2019](https://doi.org/10.3390/sports7010029), [Bishop 2022](https://doi.org/10.1519/JSC.0000000000003567) | V, A | Test `agility_505` ohne Norm. Die fünf Klassen ordnen Trainingsformen ein und passen darauf nicht. Seitenunterschied nur gegen die eigene Schwankung. |
| 71 · Stütz an Ringen | practice | keine | [Kozin 2021](https://pubmed.ncbi.nlm.nih.gov/34846050/) prüft nur ein Mischprogramm | A | Eine Übung ohne Dosis und ohne Wirkungsaussage. |
| 80 · Adduktoren, Hebelstufen | studied | teils | [Harøy 2019](https://doi.org/10.1136/bjsports-2017-098937), [Polglass 2019](https://doi.org/10.1136/bmjsem-2019-000570) | A, V | Drei benannte Stufen vom kurzen zum langen Hebel, eigener Wortlaut. Die Stufen der Studien sind nicht übernommen. |
| 82 · Schwungbein, Nachziehbein | practice | keine | keine | — | Zwei Übungen ohne Dosis; die gelesene Arbeit war eine Wettkampfanalyse. |
| 83 · Aktive Arabesque | practice | keine | keine | — | Eine Übung ohne Dosis; als Training nicht untersucht. |

**Berichtigt bei Nr. 80:** Die Stufen standen verkehrt herum («Unterschenkel → Knie → Oberschenkel» als schwerer werdend). Eine Auflage näher am Fuß verlängert den Hebel und macht die Übung schwerer.

**Zurückgenommen, bis der Betreiber entscheidet (Nr. 12):** [QUELLENPRUEFUNG-METHODEN-2.md](QUELLENPRUEFUNG-METHODEN-2.md) verlangt, beladene Zeiten nicht mit freien Sprintzeiten zu vergleichen. Ein Rechner für den Tempoverlust täte genau das. Er war gebaut (ohne Zielzone, Lastvorschlag, Verlauf oder Bewertung) und ist wieder entfernt; der letzte Stand mit Rechner ist Commit `b506d758`. Er kommt nur zurück, wenn Betreiber und Fachperson zustimmen.

**Bewusst nicht gebaut (Nr. 39, Knie zur Wand):** Heute lässt sich ein Winkel in Grad als Beobachtungswert eintragen, ein Wert ohne Seitenvergleich. Neu wäre ein eigener Test mit dem Abstand von der Zehe zur Wand in Zentimetern, links und rechts getrennt; die beiden Werte lassen sich nicht ineinander umrechnen. Die Einheit entscheidet der Betreiber.

**Offen:** Eine Fachperson prüft Übungstexte, Hebelstufen und den 505-Test. Bilder für die vier Übungen und den 505-Test fehlen ([Bildauftrag](../bildauftrag.md)); bis dahin steht das neutrale Bild.

## Nahe an belegt

Die Klasse «belegt» bleibt leer. Zwei Uhren erfüllen den Studienteil, aber nicht den Rest:

| Methode | Was dafür spricht | Was fehlt |
|---|---|---|
| `sit_30_240` | [Gist 2014](https://doi.org/10.1007/s40279-013-0115-0), Abstract: 16 randomisierte Studien mit 30 s vollem Einsatz, 318 gesunde junge Personen; die VO₂max stieg stärker als ohne Training und ähnlich wie bei Ausdauertraining. [Sloth 2013](https://doi.org/10.1111/sms.12092) stützt das. | Pause und Sprintzahl der 16 Studien nennt das Abstract nicht. Die App nennt weder Gerät noch Gruppe noch Wirkung, und verlinkt ist nur eine Sofortmessung. |
| `four_by_four` | Drei unabhängige kontrollierte Studien mit 4 × 4 min bei 90–95 % der höchsten Herzfrequenz und 3 min Pause: [Helgerud 2007](https://doi.org/10.1249/mss.0b013e3180304570) (A), [Breil 2010](https://doi.org/10.1007/s00421-010-1455-1) (A), [Stöggl 2014](https://doi.org/10.3389/fphys.2014.00033) (V). In allen stieg die VO₂max. | Die App nennt die Intensität nicht. Gruppen und Dauer sind verschieden (11 Tage bis 9 Wochen); bei Stöggl half ein gemischtes Training mehr. |

Nordic Curl (43) bleibt trotz zweier Metaanalysen bei «untersucht», weil eine Neuauswertung der Hauptaussage widerspricht.

## Strittig, Entscheid offen

1. **`emom`, `amrap`, `for_time`:** Alle drei kommen in Studien vor. Als neutrale Zeitgeber stehen sie bei «konfigurierbar», die Studien als Hintergrund.
2. **`box_bursts`:** Kurze Schlagserien sind untersucht, unsere Zeiten nicht. Darum «Praxis».
3. **`max_60_60`, `run_station`, `grappling`:** eigene Zusammenstellungen. Ob sie im Sport verbreitet sind, ist nicht belegt; sie stehen mangels passenderer Klasse bei «Praxis».
4. **`sprints_30m`:** Zum Training mit wiederholten Sprints gibt es eine eigene Metaanalyse ([Thurlow 2024](https://doi.org/10.1007/s40279-023-01959-1), Abstract; Vergleichsprogramm 3 × 6 × 30 m). Seit Entscheidung 09, Nr. 13 «untersucht».

## Falsche oder ungenaue Angaben im Code

| Stelle | Befund | Vorschlag | Stand |
|---|---|---|---|
| `tabata`, `basis: 'start'`, `source: null` | Der Zusatz «nicht aus einer Studie» ist falsch. Die Trainingsstudie von 1996 hatte 7–8 Runden. | `basis: 'seen'`, Quelle Tabata 1996, `evidence: 'LOW'` | behoben |
| `sit_30_240`, Hazell 2014 | Der Link ist richtig: Die Studie prüft genau 4 × 30 s mit 4 min. Sie misst aber keine Trainingswirkung. Auch der Bericht hat recht, Hazell 2010 ist die Trainingsstudie. | Hazell 2010 ergänzen oder tauschen | behoben (beide Studien) |
| `evidence: 'LOW'` bei `steady_60_60`, `sit_30_240`, `sprints_30m` | Das Feld meint laut Kommentar die Evidenz für eine Trainingswirkung. Mao, Hazell 2014 und Thurlow 2023 messen nur die Sofortreaktion. | `NONE`, oder eine Trainingsstudie als Quelle | behoben (`NONE`) |
| `blocks_30_15`, `source: null` | Der Text nennt Studien, ohne sie zu verlinken. | Rønnestad 2020 als reinen Verweis verlinken | behoben |
| `gvt_10x10`, `volume_5x10` | Verlinkt ist nur Amirthalingam; die Pause steht nur bei Hackett. | Hackett 2018 ergänzen | behoben |
| Satzformen, Zusatz «Aufteilung ist unser Startwert» | Stimmt nicht für 10 × 10 und 5 × 10. | Text unten | behoben |
| `vo2_4x4` in `trainingRules.ts`, `strength: 'HIGH'` | Einzige Quelle ist Helgerud 2007; dieselbe Quelle steht bei der Uhr mit `LOW`. | angleichen, bei einer Einzelstudie nicht `HIGH` | behoben (`LOW`) |
| Übungstext Nordic Curl, «evidenzstärkste Einzelübung» | Die widersprechende Neuauswertung fehlt. | Satz streichen oder Widerspruch nennen | behoben durch den Übungstexte-Auftrag (der Satz steht nicht mehr im Code) |
| `PRUEFUNG-METHODEN-2.md`, Nr. 23 | «8 Runden sind nicht die Studienform» gilt nur für 1997. | Hinweis auf 1996 ergänzen | erledigt, Nachtrag vom 23.12.2026 |

## Texte für die Oberfläche

**Unverändert lassen**, die Texte stimmen mit den Quellen überein:

- `workout.clock.about`: `steady_60_60`, `max_60_60`, `four_by_four`, `sit_30_240`, `blocks_30_15`, `sprints_30m`, `for_time`, `run_station`, `ladder`, `box_bursts`, `kick_bursts`, `boxing_olympic`, `boxing`, `mma`, `grappling`, `own` (Ringen, Judo, BJJ, Taekwondo, Karate, Muay Thai), `timer` (Runden, EMOM, AMRAP, Intervalle), `start`.
- `setlog.format.about`: `cluster`, `rest_pause`, `drop_sets`, `pyramid`, `reverse_pyramid`, dazu `own`.

**Geändert oder ergänzt** (eingebaut in allen acht Sprachen; massgebend ist `src/i18n`). Ausserhalb der Vorschau schlagen Reduktionssätze keine Last vor, dafür gibt es `format.about.drop_sets_own`:

| Stelle | Neu |
|---|---|
| `clock.about.tabata` | «Acht Runden mit 20 Sekunden Arbeit und 10 Sekunden Pause. In der Trainingsstudie von 1996 waren es sieben bis acht sehr harte Runden auf dem Rad.» Der Zusatz `start` entfällt. |
| Kickboxen (heute `rules`) | «Kampfzeit nach dem Regelwerk ({{name}}) für den Ring. Auf der Matte gelten je nach Alter und Turnier kürzere Zeiten.» |
| `format.about.gvt_10x10` | «Zehn Sätze zu zehn mit gleicher Last, 90 s Pause. In zwei kleinen Studien brachten zehn Sätze nicht mehr als fünf.» |
| `format.about.volume_5x10` | «Fünf Sätze zu zehn mit gleicher Last, 90 s Pause. So trainierte die Vergleichsgruppe in zwei kleinen Studien.» |
| `format.own` bei 10 × 10 und 5 × 10 | «Alles ist änderbar.» |
| Supersatz (neu) | «Zwei Übungen im Wechsel, die Pause kommt nach dem Paar.» |
| Kontrast (neu) | «Erst eine schwere, dann eine schnelle Übung im Wechsel. Last und Pause wählst du selbst.» |

## Grenzen dieser Prüfung

- Viele Quellen waren nur als Abstract frei lesbar. Dosis, Nebenwirkungen und Studienqualität können dort fehlen.
- «Volltext» heisst: die Stellen zu Form, Gruppe und Ergebnis, nicht die ganze Arbeit.
- «Keine gelesene Studie» heisst nicht, dass es keine gibt. Zu `max_60_60` wurde einmal gezielt gesucht, zu `ladder` nicht neu.
- Regelwerke von 2022 und 2024 können überholt sein. Gesperrte Verbandsseiten wurden nicht abgerufen.
- Angaben zu Studien stammen aus PubMed und Europe PMC.
