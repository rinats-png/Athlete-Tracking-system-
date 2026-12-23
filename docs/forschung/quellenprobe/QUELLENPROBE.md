# Unabhängige Quellenprobe der App

Stand 23.12.2026, geprüft am Stand `cloud/basis-formel` 38820c8e. **KI-Lesung, keine Fachfreigabe.** Am Code ist nichts geändert.

**Nachtrag vom selben Tag:** Beide falschen Links sind in `cloud/basis-2` berichtigt. Alle Angaben sind inzwischen gegen das Verzeichnis geprüft: [ABGLEICH.md](ABGLEICH.md). Vorschläge zum Wortlaut: [WORTLAUT.md](WORTLAUT.md). Dort sind die weiteren Quellen von drei Regeln nachgelesen; Nr. 32 und 36 stehen dadurch besser da als unten, Nr. 28 schlechter.

## Ergebnis

Von 40 zufällig gezogenen Quellenangaben tragen 19 ihre Aussage ganz und 11 teilweise. 10 sind mit frei zugänglichem Text nicht prüfbar. Eine erfundene oder zurückgezogene Arbeit war nicht dabei, eine falsche Zahl wurde nicht gefunden.

Zwei der 40 Angaben haben einen schweren Fehler, beide aus demselben Eintrag: Der Link öffnet eine andere Arbeit. Autor und Jahr stimmen sonst überall; einer Angabe (Nr. 39) fehlen Titel und Zeitschrift.

| Gelesen | Anzahl |
|---|---|
| Volltext | 15 |
| nur Kurzfassung | 22 |
| nichts frei zugänglich | 3 |

## Fehler nach Schwere

### Hoch: falscher Link

1. **Costa 2017** (Nr. 16, 21), `src/data/fuelRules.ts`, `costa2017`. Der Link PubMed 28177715 führt zu einer Studie über Darmtraining (10.1139/apnm-2016-0453). Zitiert ist die Übersicht zum Magen-Darm-Syndrom: **PubMed 28589631, 10.1111/apt.14157**. Sichtbar bei `run_long`, `cycling` und `triathlon_long`.
2. **Reale 2017**, nicht gezogen, bei der Linkprüfung unten gefunden, `src/data/fuelRules.ts`, `reale2017`. Der Link PubMed 28316263 führt zu einer anderen Übersicht derselben Erstautorschaft (10.1080/17461391.2017.1297489). Zitiert ist **PubMed 27347784, 10.1123/ijspp.2016-0211**. Sichtbar beim Hinweis zu Gewichtsklassen und bei `combat_weight`.

Beide sind mit je einer Zeile zu beheben.

### Mittel: Aussage geht über die Quelle hinaus

Alle drei gehören zu ungeprüften Trainingsregeln, die nur in der Vorschau sichtbar sind.

3. **Plyometrie im Kampfsport** (Nr. 31), `plyo_combat`. «Direkt» für Judo und Ringen ruht auf einer einzigen Studie der Übersicht, mit Jungen von im Mittel 11 Jahren. Vorschlag: «verwandt».
4. **RPE-Steuerung** (Nr. 36), `MR_TS21`. Die Quelle belegt RPE zum Beobachten. Deckel 7–8 und Vorrang vor der Prozentvorgabe wurden dort nicht gefunden. Vorschlag: nicht «direkt», Deckel als eigene Festlegung.
5. **Lineare Periodisierung** (Nr. 40), `MR_TS1`. Dieselbe Quelle fand die wellenförmige Form für die Maximalkraft überlegen (ES 0,31; bei Trainierten 0,61, KI 0,00–1,22). Die Regel sagt das nicht. Vorschlag: ergänzen.

### Gering

Elf Angaben: Nr. 1, 3, 5, 6, 18, 19, 28, 29, 32, 33 und 39. Einzelheiten in der Tabelle.

## So wurde gezogen

- **Einheit:** eine Quelle an einer Aussage. Dieselbe Arbeit an drei Regeln zählt dreimal.
- **Rahmen:** 314 Angaben, maschinell aus den Daten der App erzeugt (`rahmen.csv`): Formeln 62, Programmregeln 57, Methoden 49, Übungstexte 42, Ernährungsregeln 33, Vergleichswerte 32, Fliesstexte 26, Planregeln 8, Lückenhinweise 3, Messfehler 2.
- **Zufallszahl:** 20261223, Python `random.sample(range(314), 40)`; die Nummern stehen in `quellenprobe-40.csv`.
- **Prüfung:** vier getrennte Leseläufe zu je zehn Angaben, ohne vorgegebene Ergebnisse. Die schweren Befunde sowie Nr. 31 und 40 wurden danach an der Quelle nachgesehen, Nr. 36 mit einer Stichwortsuche im Volltext.
- **Geändert nach der Gegenprobe:** Nr. 1, 2, 4 und 38 sind milder eingestuft als im Leselauf. Bei Nr. 1 und 4 nennt der Bildschirm die Spanne ausdrücklich eine KYDON-Regel, bei Nr. 2 gehört die Quelle zum Trinkhinweis, bei Nr. 38 lag dem Leser ein anderer Codestand vor.

## Zusätzlich: Links über alle Angaben

Alle Angaben mit PubMed-Nummer oder DOI wurden automatisch gegen Autor und Jahr verglichen, bei langen Zitaten auch gegen den Titel, zusammen mit den Quellen der Sprungmessung und der Hantelbahn. Ergebnis: nur die zwei falschen Links oben. Drei Einträge lösten beim automatischen Lauf nicht auf und wurden einzeln bestätigt.

Bei kurzen Angaben ohne Titel («Behm 2016») fällt eine andere Arbeit derselben Autoren aus demselben Jahr so nicht auf. Sechs Links ohne DOI sind in diesem Lauf nicht geprüft: World Boxing, WAKO, mtntactical.com, JSSM, Biol Sport und IJERPH. Der letzte ist als Nr. 3 der Stichprobe gelesen.

## Grenzen

- 22 der 40 Urteile beruhen nur auf der Kurzfassung. «Trägt teilweise» heisst dort oft: Der Rest steht nicht in der Kurzfassung. Er kann im Volltext stehen.
- Die Stichprobe trifft auch Angaben, die nur in der Vorschau zu sehen sind (Programm- und Planregeln: 7 von 40).
- Der Rahmen kommt aus den Daten, nicht vom Bildschirm. Vier Stellen fehlen: Reaktionstest, Sprungmessung, Hantelbahn und Impressum. Bei den Fliesstexten sind nur Angaben mit Name und Jahr erfasst, eine ohne Personennamen wurde entfernt.
- Aus 40 Angaben lässt sich keine genaue Fehlerquote für alle 314 ableiten, zumal sich Quellen wiederholen.

## Alle 40 Angaben

| Nr. | Ort | Quelle in der App | Gelesen | Urteil | Schwere | Befund |
|---|---|---|---|---|---|---|
| 1 | Ernährungsregel `fencing` | Thomas, Erdman & Burke (2016). ACSM/AND/DC Joint Position Statement: … | Volltext | trägt teilweise | gering | Die Quelle nennt 3–5 (leicht) und 5–7 g/kg (mittel), nicht 3–6, und kein Fechten. Die Spanne ist am Bildschirm als KYDON-Regel gekennzeichnet. Falsch bleibt das Schild «Verwandte Sportart». |
| 2 | Ernährungsregel `run_long` | Hew-Butler et al. (2015). Statement of the Third International … | nichts | nicht prüfbar | keine | Freie Fassung im Repositorium gesperrt (403). Die Quelle gehört zum Trinkhinweis im selben Feld, die Zuordnung ist plausibel. |
| 3 | Übungstext `EX_STR_BAR_003_KREUZHEBEN` | Orr et al., IJERPH | Volltext | trägt | gering | Die Übersicht verlangt daneben eigene Lastmärsche alle 10–14 Tage; das fehlt im Übungstext. |
| 4 | Ernährungsregel `team_court` | Thomas, Erdman & Burke (2016). ACSM/AND/DC Joint Position Statement: … | Volltext | trägt teilweise | keine | 4–7 g/kg steht so nicht in der Quelle (3–5 und 5–7); am Bildschirm als KYDON-Regel gekennzeichnet. |
| 5 | Methode `volume_5x10` | Amirthalingam 2017 | Kurzfassung | trägt teilweise | gering | 5 × 10 als Vergleichsgruppe belegt. Pause 90 s steht nicht in der Kurzfassung. |
| 6 | Methode `gvt_10x10` | Hackett 2018 | Volltext | trägt | gering | Die Quelle nennt 60–90 s Pause, die App 90 s; zehn Sätze galten nur für die ersten zwei Übungen je Einheit. |
| 7 | Methode `contrast` | Thapa 2024 | Volltext | trägt | keine | — |
| 8 | Methode `nordic` | van Dyk 2019 | Kurzfassung | trägt | keine | Kritische Neubewertung (Impellizzeri 2021) führt die App selbst auf. |
| 9 | Ernährungsregel `football` | Jeukendrup (2014). A step towards personalized sports nutrition: … | Volltext | trägt | keine | — |
| 10 | Formel `peak_power_w` | Sayers et al. (1999) | Kurzfassung | trägt | keine | — |
| 11 | Ernährungsregel `cycling` | Jeukendrup (2014). A step towards personalized sports nutrition: … | Volltext | trägt | keine | Geprüft ist die Zufuhr im Wettkampf; die Tagesmenge stammt nicht aus dieser Quelle. |
| 12 | Übungstext `EX_MOB_097_WORLD_S_GREATEST_STRETCH` | Behm et al., Appl Physiol Nutr Metab | Kurzfassung | trägt | keine | — |
| 13 | Formel `d_prime_m` | Pettitt, Jamnick & Clark (2012) | Kurzfassung | nicht prüfbar | keine | Rechenvorschrift für D′ steht nicht in der Kurzfassung. |
| 14 | Übungstext `EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_` | Alcaraz et al., Sports Med | Kurzfassung | trägt | keine | Eine Korrektur ist vermerkt (10.1007/s40279-018-0957-6), ohne Einfluss auf die Aussage. |
| 15 | Formel `run_form_banister` | Banister et al. (1975), A systems model of training for athletic … | nichts | nicht prüfbar | keine | Original nicht frei zugänglich; die 42/7 Tage weist die App selbst als Praxiskonvention aus. |
| 16 | Ernährungsregel `run_long` | Costa et al. (2017). Systematic review: exercise-induced … | Kurzfassung | nicht prüfbar | hoch | FALSCHER LINK: Er öffnet eine andere Arbeit derselben Erstautorschaft (Darmtraining, 10.1139/apnm-2016-0453). Zitiert ist 10.1111/apt.14157, PubMed 28589631. |
| 17 | Übungstext `EX_PLYO_057_HURDEN_HOPS` | Markovic & Mikulic, Sports Med | Kurzfassung | trägt | keine | — |
| 18 | Übungstext `EX_STR_BAR_005_BANKDRUCKEN` | Calatayud et al., J Strength Cond Res | Volltext | trägt | gering | In der Studie waren es Liegestütze mit elastischem Band als Zusatzwiderstand. |
| 19 | Programmregel `MR_K5` | Seiler 2010, Int J Sports Physiol Perform 5(3):276–291 (TID Best Practice) | Kurzfassung | trägt teilweise | gering | Belegt den hohen Anteil niedriger Intensität bei Ausdauersportlern. Die Dosis für Kampfsport steht nicht in der Kurzfassung. |
| 20 | Ernährungsregel `swimming` | Burke et al. (2011). Carbohydrates for training and competition. J … | Kurzfassung | nicht prüfbar | keine | Tagesmenge und Schwimmen nicht in der Kurzfassung; Verlagsfassung gesperrt. |
| 21 | Ernährungsregel `cycling` | Costa et al. (2017). Systematic review: exercise-induced … | Kurzfassung | nicht prüfbar | hoch | FALSCHER LINK, derselbe Eintrag wie Nr. 16. |
| 22 | Ernährungsregel `rowing` | Burke et al. (2011). Carbohydrates for training and competition. J … | Kurzfassung | nicht prüfbar | keine | Tagesmenge und Rudern nicht in der Kurzfassung. |
| 23 | Übungstext `EX_MOB_102_COUCH_STRETCH` | Konrad et al., J Sport Health Sci | Volltext | trägt | keine | — |
| 24 | Formel `fuel_carbs_g_per_kg` | Morton et al. (2018) für Protein | Kurzfassung | nicht prüfbar | keine | 1,62 g/kg bestätigt. «2,2 als Obergrenze» steht nicht in der Kurzfassung; Volltext nicht abgerufen. |
| 25 | Formel `d_prime_m` | Galbraith et al. (2014) | Kurzfassung | trägt | keine | — |
| 26 | Methode `adductor_levers` | Polglass 2019 | Kurzfassung | nicht prüfbar | keine | Programm belegt, Hebelstufen in der Kurzfassung nicht beschrieben; Volltext nicht abgerufen. |
| 27 | Vergleichswert `t_test_agility` | Taati et al. (2022), PLoS One 17(3):e0264910, … | Volltext | trägt | keine | Median 11,32 s, Vertrauensbereich 11,09–11,64 und n = 33 aus den Einzelwerten nachgerechnet. |
| 28 | Programmregel `MR_TS2` | Rhea & Alderman 2004, Res Q Exerc Sport 75:413–422 (Meta Periodisierung) | Kurzfassung | trägt teilweise | gering | Belegt Periodisierung allgemein (Kraft und Schnellkraft), nicht Blockmodelle oder Blockdauer. |
| 29 | Formel `sweat_rate_l_per_h` | Sawka et al. (2007), ACSM Position Stand: Exercise and Fluid Replacement | Kurzfassung | trägt teilweise | gering | 2-%-Marke belegt; die Kurzfassung spricht von Leistung, nicht nur von Ausdauerleistung. |
| 30 | Übungstext `EX_KB_078_KETTLEBELL_SWING` | Falatic et al., J Strength Cond Res | Kurzfassung | trägt | keine | — |
| 31 | Planregel `plyo_combat` | Ojeda-Aravena A, et al. (2023). Plyometric-Jump Training on Physical … | Volltext | trägt teilweise | mittel | «Direkt» für Judo und Ringen ruht auf einer einzigen Studie der Übersicht (Chaouachi 2014, Jungen, im Mittel 11 Jahre). |
| 32 | Programmregel `MR_K8` | Robineau et al. 2016, J Strength Cond Res 30(3):672–683 | Kurzfassung | trägt teilweise | gering | Mindestabstand 6 h belegt. «Kraft vor Ausdauer» war in allen Gruppen gleich und wurde nicht verglichen; Dauer in der Studie 7 Wochen, nicht 6–16. |
| 33 | Programmregel `MR_TS23` | Helgerud et al. 2007, Med Sci Sports Exerc 39(4):665–671 | Kurzfassung | trägt teilweise | gering | 4 × 4 min bei 90–95 % belegt. Trainiert wurde dreimal je Woche, die App nennt 1–2. |
| 34 | Übungstext `EX_BW_034_LIEGESTUTZ` | Kotarsky et al., J Strength Cond Res | Kurzfassung | trägt | keine | — |
| 35 | Übungstext `EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION` | Konrad et al., J Sport Health Sci | Volltext | trägt | keine | — |
| 36 | Programmregel `MR_TS21` | Scott et al. 2016, Sports Med 46(5):687–698 (RPE-Monitoring) | Volltext | trägt teilweise | mittel | Belegt RPE als Beobachtungsmass. Deckel 7–8 und Vorrang vor der %-Vorgabe nicht gefunden; «direkt» ist zu hoch. |
| 37 | Vergleichswert `fv_profile_ergometer` | Nikolaidis et al. (2018), Front Physiol 9:1563, … | Volltext | trägt | keine | 507 ± 85 W, n = 33 bestätigt. |
| 38 | Fliesstext `fueling.sessions.source` | Jeukendrup (2014 | Volltext | trägt | keine | 30–60 g/h bis 2,5 h, bis 90 g/h darüber, Gemisch und Gewöhnung bestätigt. |
| 39 | Formel `ruffier_index` | Ruffier (1950) | nichts | nicht prüfbar | gering | «Ruffier (1950)» ohne Titel und Zeitschrift; keine passende Schrift gefunden, Formel nur aus zweiter Hand. |
| 40 | Programmregel `MR_TS1` | Moesgaard et al. 2022, Sports Med 52(7):1647–1666 | Kurzfassung | trägt teilweise | mittel | Belegt Periodisierung allgemein. Dieselbe Arbeit fand die wellenförmige der linearen überlegen (bei Trainierten ES 0,61, KI 0,00–1,22); die Regel zur linearen Form sagt das nicht. |
