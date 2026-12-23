# Alternativen zu vier unbelegten Punktwerten

Stand 23.12.2026. Zwei unabhängige Lesungen, dann diese dritte Prüfung an den Quellen und am Code.
**KI-Lesung, nichts freigegeben.** Am Code wurde nichts geändert. Literatursuche über PubMed, Europe PMC, Crossref, OpenAlex; nicht systematisch.

## 1. Ergebnis

**Für keinen der vier Punktwerte gibt es einen veröffentlichten Ersatz, der aus den heutigen App-Daten dieselbe Frage beantwortet und eine Güteskala hat.**
Alle vier gehören ausgeblendet. Im geprüften Codestand waren zwei noch sichtbar; der Zweig `cloud/b-punktwerte` blendet alle vier aus (Abschnitt 7). An ihre Stelle treten die Messwerte selbst.

| Wert | Urteil | Ersatz | Auswertungsarten | Was angezeigt werden darf |
|---|---|---|---|---|
| Griffwert `grip_score` | Es gibt keinen | Griffkraft und Hangzeit getrennt | Griffkraft kg: **C** (nur sitzend gemessen), **D, E**. kg/kg und Hangzeit: **D, E** | «Griffkraft 48 kg» mit Orientierung; «Haltezeit 62 s» ohne Vergleich mit anderen |
| Laufökonomie `run_economy_score` | Es gibt keinen | Laufzeiten, 30-min-Strecke, kritische Geschwindigkeit; je für sich | **D, E** je Test; Vergleiche mit anderen nach den Regeln des Tests | Zeit, Tempo, Verlauf. Das Wort «Laufökonomie» nicht |
| Schwellenwert Rad `bike_threshold_score` | Kein neuer Wert nötig | `ftp_watt` und `ftp_watt_per_kg` (vorhanden) | **D, E** | «Geschätzte FTP 250 W, 3,3 W/kg». Keine Stufe |
| Technikwert Schwimmen `swim_technique_score` | Es gibt keinen | Zuglänge und Zugfrequenz als Rohwerte | Schwellenpace: **D, E**. Zuglänge: **D** nur bei gleichem Tempo | «Zuglänge 2,05 m je Armzyklus bei 1:30/100 m». Kein Technikurteil |

Zahlen in Anführungszeichen sind erfundene Anzeigebeispiele.

## 2. Einheitliche Auslegung der Auswertungsarten

Grundlage ist die Betreiberentscheidung vom 23.12.2026, Abschnitt 2.

- **A** wissenschaftlich validierter Normvergleich: Kennzahl, Protokoll und Gruppe passen. Hier bei keinem Wert erfüllt.
- **B** empirischer Vergleich mit einem geeigneten Datensatz: gleiche Messgrösse, geklärte Rechte. Hier bei keinem Wert erfüllt.
- **C** Orientierung an veröffentlichten Werten: Abweichungen sind sichtbar benannt, keine Stufe.
- **D** persönliche Leistungsentwicklung: der eigene Verlauf derselben Messgrösse.
- **E** individuelle Zielerreichung: ein selbst gesetztes Ziel. Kein von der App erfundener Sollwert.

**D heisst nicht «eine selbst entwickelte Kennzahl».** Mehrere Lesungen haben D so verstanden; das ist hier berichtigt.

Regel für D bei allen vier Werten:

1. Der Verlauf darf gezeigt werden, wenn Protokoll, Gerät und Messweise gleich sind.
2. Ohne Messfehler ist D **nur Darstellung**: Wert, Datum, Differenz. Kein «besser» oder «schlechter», keine Farbe, kein Pfeil mit Wertung.
3. Ein Urteil ist erst jenseits des Messfehlers erlaubt. Das ist die bestehende Regel in `src/domain/change.ts`: ein passender veröffentlichter Fehler
   oder die eigene Streuung. Für die eigene Streuung braucht es mindestens vier frühere Messungen, also ein Urteil ab der fünften.
4. Für keinen der vier Bereiche liegt heute ein veröffentlichter Messfehler vor, der zum App-Protokoll passt. Es bleibt die eigene Streuung.

## 3. Griffwert

### Was er heute misst
`gripScore` in `src/domain/sportScores.ts`: Mittel aus zwei gestreckten Werten.
Griffkraft je Körpermasse zählt von 0,4 bis 1,0, die Hangzeit an der Stange von 20 bis 120 s.
Belegt sind nur die beiden Messwerte. Spannen, Gewichtung und die gemeinsame Skala für Frauen und Männer sind gesetzt.
Kein Bildschirm zeigt den Wert; aufgerufen wird die Rechnung nur in Prüffällen. Name und Formel stehen in der Liste vorläufiger Formeln im Profil.

### Kandidaten
| Kennzahl | Quelle | Lesestand | Formel, Fundstelle | Population | Verfahren | Messfehler | Lizenz | Urteil |
|---|---|---|---|---|---|---|---|---|
| **Kraft-Ausdauer-Punktwert SEPS** | Jones 2009, [10.1007/s10926-009-9163-6](https://doi.org/10.1007/s10926-009-9163-6) | Abstract | Punkte für Anfangskraft und Kraftabfall, addiert (Abstract); Punktetabelle nicht gelesen | 148 Arbeitende (74 m, 74 w), 18–72 J. | Dynamometer, 60 s, 18 Zyklen | kein Test-Retest im Abstract | nicht frei | Nächster Treffer zur Idee. Anderer Test, keine Sportler, Hang fehlt. **Nein** |
| Grip Work | De Dobbeleer 2019, [10.1007/s12603-019-1155-4](https://doi.org/10.1007/s12603-019-1155-4) | voll | «GWestimated=GSmax*0.75*FR» (Abstract, Gl. 1). FR: Zeit bis 50 % der Maximalkraft | 962 Personen, mittleres Alter, Dänemark | Dauerdruck am Dynamometer | 6 %: Schätzung gegen Messung, **kein** Test-Retest | CC BY-NC-ND | Anderer Test, Zielgruppe Geriatrie. **Nein** |
| Hand-Arm-Kraft und -Ausdauer | Baláš 2011, [10.1080/17461391.2010.546431](https://doi.org/10.1080/17461391.2010.546431) | Abstract | latente Grösse aus Griffkraft, Beugehang, Fingerhang; Ladungen nicht im Abstract | 205 Kletternde (136 m, 69 w) | drei Tests | nicht im Abstract | nicht frei | Zwei der drei Tests sind nicht der Stangenhang. **Nein** |
| Critical Force und W′ | Giles 2021, [10.1123/ijspp.2020-0637](https://doi.org/10.1123/ijspp.2020-0637) | Abstract | mittlere Endkraft; Impuls darüber (Abstract) | 129 Kletternde | Kraftsensor, rhythmisch maximal | McClean 2023, [10.70252/dbic1991](https://doi.org/10.70252/dbic1991), n = 13: grössere Schwankung bei Endkraft und Impuls | nicht frei | Zwei Zahlen, eigenes Gerät. **Nein** |
| Kraftabfall-Index | Labott 2020, [10.3390/ijerph17249530](https://doi.org/10.3390/ijerph17249530) | Abstract; von einer Lesung teils voll | Abfall über 12 Wiederholungen | 28 Kletternde | Dynamometer, 4 s / 1 s | nicht entnommen | CC BY | Trennt die Gruppen laut Abstract nicht bedeutsam. **Nein** |

### Belege dagegen
- Ozimek 2016 ([10.1515/hukin-2016-0027](https://doi.org/10.1515/hukin-2016-0027), voll, CC BY-NC-ND, 14 Kletternde): Stangenhang und Griffkraft am Dynamometer
  hängen kaum zusammen (r −0,20 bis 0,03). Der Hang geht mit dem Kletterniveau einher (r = 0,56), die relative Griffkraft nicht (r = 0,02).
  Bei n = 14 sind diese Zahlen sehr unsicher.
- Dort hielten alle mindestens 148 s an der Stange. Die App-Skala endet bei 120 s; alle hätten beim Hang 100 Punkte.
- Berta 2025 ([10.1080/02640414.2024.2449316](https://doi.org/10.1080/02640414.2024.2449316), Abstract): Der Fingerhang wird vor allem von der Fingerkraft bestimmt.
  Ein Mittel aus Kraft und Hang kann dieselbe Eigenschaft doppelt zählen.
- Das Review von Langer 2023 ([10.3389/fspor.2023.1130812](https://doi.org/10.3389/fspor.2023.1130812), voll in Auszügen) nennt für Ozimek einen Variationskoeffizienten
  «inter-session» von 23,4–29,9 %. In Ozimek, Tab. 1, ist das die Streuung **zwischen Personen**. Nicht als Messfehler übernehmen.

### Entscheid zu Abweichungen der Leser
- **Griffkraft in kg ist C, nicht A.** Die App bindet beide Bevölkerungsquellen nur als Orientierung (`src/data/referencesBase.ts`).
  Tomkinson 2025 ist auf sitzend, hydraulisches Gerät und beste Hand harmonisiert. Die App zeigt den Vergleich nur bei Haltung «sitzend», nimmt aber nur die rechte Hand. Stehend gemessen: nur D und E.
  Dodds 2014 gilt nur für genau 5, 10 und 15 Jahre. A kommt erst nach neuer Prüfung infrage, wenn auch Gerät und beste Hand zur Quelle passen.
- **kg/kg bekommt keinen Fremdvergleich.** Dafür liegt keine Quelle vor.
- Beide Leser haben den Punktwert von Jones 2009 übersehen. Einer nannte Grip Work die einzige gefundene Verbindung von Kraft und Ausdauer. Das stimmt nicht. Am Urteil ändert es nichts.
- Eine Lesung gab für den Zusammenhang Hang und Dynamometer auch r = −0,24 an. Dieser Wert gehört zur Körpermasse.
- Eine in den Unterlagen genannte minimale Differenz für Griffkraft (nur Abstract) ist keine Schwelle für die App. Das Messfehlerdossier führt keinen tragenden Wert für das Grundprotokoll.

### Folgen für die App
- `grip_score` nicht anschliessen. Der Registertext «Zu ersetzen durch eine belegte Kombination …» verspricht mehr, als die Literatur hergibt.
  Vorschlag: «Ohne Quelle, ausgeblendet. Kein veröffentlichter Ersatz für diese zwei Tests gefunden.»
- Die Profilachse «Griffkraft» (`grip_relative`) bleibt möglich, aber nur als D oder E.
- Sagen: «Maximale Griffkraft», «So lange hältst du dich an der Stange.» Nicht sagen: Griffnote, Klettertauglichkeit, Griffkampfstärke.
- Beim Hang festhalten: Griffart, Stangendurchmesser, Hilfsmittel, Körpermasse. Das ist eine eigene Festlegung.

## 4. Laufökonomie

### Was er heute misst
`runEconomyScore` in `src/domain/sportScores.ts`: Renntempo über 10 km, sonst 5 km, geteilt durch das Tempo im 30-min-Lauf.
Das Verhältnis 1,15 ergibt 0 Punkte, 0,92 ergibt 100. Laufökonomie ist der Sauerstoff- oder Energiebedarf bei festem Tempo. Den misst die App nicht.

**Der Wert hängt bei gleicher relativer Ausdauer am Tempo.** Nachgerechnet mit t ∝ d^1,06 für alle:

| Strecke | Zeit | Verhältnis | Punkte |
|---|---|---|---|
| 5 km | 15 / 20 / 30 min | 0,962 / 0,977 / 1,000 | 82 / 75 / 65 |
| 10 km | 30 / 40 / 60 min | 1,000 / 1,016 / 1,040 | 65 / 58 / 48 |

Wer langsamer ist, bekommt also weniger Punkte, ohne schlechter ausdauernd zu sein.

### Kandidaten
| Kennzahl | Quelle | Lesestand | Formel, Fundstelle | Population | Verfahren | Messfehler | Lizenz | Urteil |
|---|---|---|---|---|---|---|---|---|
| Sauerstoff- und Energiekosten | Zanini 2025, [10.1111/sms.70080](https://doi.org/10.1111/sms.70080); Shaw 2013, [10.1139/apnm-2013-0055](https://doi.org/10.1139/apnm-2013-0055) | Abstract; Zanini von einer Lesung teils voll | Bedarf je kg und km bei festem Tempo | trainierte Läufer | Laufband, Atemgas | Zanini: TE 0,7–1,4 %. Shaw: TE rund 2,75 %, grösser als die kleinste relevante Änderung | Zanini CC BY; Shaw nicht frei | Einzige echte Laufökonomie. Mit App-Daten **nicht möglich** |
| Persönlicher Exponent k | Blythe & Király 2016, [10.1371/journal.pone.0157257](https://doi.org/10.1371/journal.pone.0157257) | voll in Auszügen | log t = λ1·f1(s) + λ2·f2(s) + λ3·f3(s); f1 = log s (Gl. 1). «median = 1.12; 5th, 95th percentiles = 1.10, 1.15» (IV.iii) | Datenbank 164 746 Personen; Haupttext nur 101 775 Männer | Wettkampfzeiten 100 m bis Marathon | kein Test-Retest gefunden | CC BY | **Nein**, Gründe unten |
| Ausdauerindex E | Péronnet & Thibault 1989, [10.1152/jappl.1989.67.1.453](https://doi.org/10.1152/jappl.1989.67.1.453); nach Vandewalle 2018, [10.1155/2018/8203062](https://doi.org/10.1155/2018/8203062) | Primärquelle nicht gelesen; Vandewalle teils | siehe Vandewalle, Gl. 17 | Vandewalle: 6 Weltklasseläufer | Bestzeiten | keiner gefunden | Vandewalle CC BY | Setzt 7 min an der maximalen aeroben Geschwindigkeit voraus. **Nein** |
| Ausdauerindex E_l | Emig & Peltonen 2020, [10.1038/s41467-020-18737-6](https://doi.org/10.1038/s41467-020-18737-6) | teils | E_l = exp(0,1/γ_l) (Ergebnisse) | rund 14 000 Laufende | mehrere Rennen | für den Index keiner gefunden | CC BY | Braucht mehrere Rennstrecken. **Nein** |
| Puls-Tempo-Index | Vesterinen 2014, [10.1519/JSC.0000000000000349](https://doi.org/10.1519/JSC.0000000000000349) | Abstract | nicht im Abstract | Freizeitläufer, 28 Wochen | Dauerläufe, Laufbandtest | keiner im Abstract | nicht frei | Braucht einen Laufbandtest. Keine Ökonomie. **Nein** |
| Kontaktzeit, Schrittfrequenz | Van Hooren 2024, [10.1007/s40279-024-01997-3](https://doi.org/10.1007/s40279-024-01997-3), mit Erratum | Abstract | – | Metaanalyse | Labor | – | CC BY | Einzelne Merkmale erklären nur 4–12 % der Unterschiede. **Nein** |

### Entscheid zu Abweichungen der Leser
**Gibt es `run_10k` im Katalog?** Ja, in `src/data/testCatalogSportSpecific.ts` über eine Hilfsfunktion. Die gegenteilige Aussage einer Lesung ist falsch.

**Wird der Wert angezeigt?** Nein. Kein Bildschirm ruft ihn auf. Die Profilachse `run_economy` ist als «noch nicht messbar» markiert (`pending`).

**Exponent k aus 5-min-Lauf und 10 km als Orientierung?** Nein. Die zweite Lesung hat recht, die Gründe sind aber breiter als das Rauschen:

1. **Rauschen.** Eigene Rechnung mit angenommener Streuung von 2 % je Lauf: SD(k) rund 0,015, Änderungsschwelle zwischen zwei Testpaaren rund 0,04.
   Die mittleren 90 % bei Blythe & Király umfassen nur 0,05. Die 2 % sind eine Annahme, kein belegter Fehler.
2. **Falscher Massstab.** Die Riegel-Werte der App (1,054 bis 1,083) stammen aus Weltrekorden verschiedener Personen. Die Männer bei Blythe & Király liegen im Median bei 1,12.
   Eine Orientierung an Riegel liesse fast alle schwach aussehen.
3. **Andere Rechnung.** Der Exponent bei Blythe & Király kommt aus einem Modell mit drei Kennwerten. Er ist nicht dasselbe wie k aus zwei Läufen.
   Auch diese Perzentile sind darum kein Massstab für k.
4. **Nicht unabhängig vom Tempo.** Ein kleiner Exponent geht dort mit besserer Leistung einher. Alter wirkt ebenfalls.
5. **Verzerrung.** Ein zu schwacher 5-min-Lauf täuscht gute Ausdauer vor.

k wird darum weder als C noch als Ersatzwert empfohlen. Als reine Zahl im Verlauf wäre D formal zulässig, brächte aber keinen verständlichen Nutzen.

Rechenhinweis: Eine Lesung nannte für 1000/5000 m die Schwelle 0,034 und für 5/10 km 0,080. Das gilt für einen einzelnen Exponenten.
Für den Unterschied zweier Testpaare sind es bei derselben Annahme 0,049 und 0,113.

### Folgen für die App
- `run_economy_score` und die Achse `run_economy` entfernen oder dauerhaft nicht messbar lassen. Die Disziplinprofile in `src/data/sportProfiles.ts` führen die Achse noch.
- `run_economy_score` aus der Technikliste in `src/domain/areas.ts` nehmen.
- Das Etikett «Laufökonomie (Näherung)» nicht mehr verwenden, in allen acht Sprachen. Es ist keine Näherung an Laufökonomie.
- Sagen: «Dein 10-km-Tempo», «Deine kritische Geschwindigkeit». Nicht sagen: ökonomisch, effizient, Laufstil.
- Echte Laufökonomie wäre ein eigener Test mit Atemgasmessung.

## 5. Schwellenwert Rad

### Was er heute misst
`bikeThresholdScore` in `src/lib/metrics/index.ts`: FTP je kg, gestreckt von 1,5 bis 6,0 W/kg. FTP ist 0,95 × mittlere 20-min-Leistung.
Der Punktwert enthält nichts, was W/kg nicht schon sagt. An den Rändern geht Information verloren.

### Kandidaten
| Kennzahl | Quelle | Lesestand | Formel, Fundstelle | Population | Verfahren | Messfehler | Lizenz | Urteil |
|---|---|---|---|---|---|---|---|---|
| **FTP und FTP/kg** | Allen & Coggan (Buch); geprüft in Borszcz 2018, [10.1055/s-0044-101546](https://doi.org/10.1055/s-0044-101546) | Buch nicht gelesen; Abstract | 95 % der mittleren 20-min-Leistung (Abstract) | 23 trainierte Männer | 20-min-Zeitfahren | siehe nächste Zeile | nicht frei | **Zeigen**, ohne Güteurteil |
| Wiederholbarkeit dazu | Borszcz 2020, [10.1055/a-1018-1965](https://doi.org/10.1055/a-1018-1965) | Abstract | – | 25 Trainierte, Geschlecht im Abstract nicht genannt | 45 min Aufwärmen mit 5-min-Zeitfahren, Eingewöhnung, 7 Tage Abstand | CV 2,9 %, ICC 0,97 | nicht frei | Anderes Aufwärmen. Nur Verweis, keine Schwelle |
| Critical Power | Karsten 2021, [10.3389/fphys.2020.613151](https://doi.org/10.3389/fphys.2020.613151) | Abstract; von einer Lesung voll | aus drei Maximalfahrten | 17 Fahrende | 12, 7, 3 min | keiner; Grenzen gegen FTP siehe unten | CC BY | Eigener Test, ebenfalls ohne Güteskala |
| Leistung je kg^0,32 | Padilla 1999, [10.1097/00005768-199906000-00017](https://doi.org/10.1097/00005768-199906000-00017) | Abstract | Exponent 0,32 flach, 1 bergauf | 24 Weltklassefahrer | Stufentest | – | nicht frei | Nicht für FTP geprüft. **Nein** |
| Rekordleistungsprofile | Valenzuela 2022, [10.1123/ijspp.2021-0263](https://doi.org/10.1123/ijspp.2021-0263); Mateo-March 2026, [10.1111/sms.70278](https://doi.org/10.1111/sms.70278) | Abstract | höchste mittlere Leistung je Dauer | Profis bzw. U23-Elite, Männer | Trainings- und Renndaten | – | nicht frei | Kein Test, nur Elite. **Nein** |
| Leistungsklassen | De Pauw 2013, [10.1123/ijspp.8.2.111](https://doi.org/10.1123/ijspp.8.2.111) | Abstract | vor allem nach VO2max | Literaturübersicht | Stufentest | – | nicht frei | Beschreibt Studiengruppen, keine Norm. **Nein** |
| Datensatz GoldenCheetah OpenData | [10.17605/OSF.IO/6HFPZ](https://doi.org/10.17605/OSF.IO/6HFPZ) | Projektbeschreibung; **Daten nicht gelesen** | – | freiwillige Nutzende | Trainings- und Renndateien | – | CC0 laut DataCite | Nicht für B geeignet, siehe unten |

### Belege dagegen
- FTP ist keine gemessene Schwelle. Borszcz 2018 nennt Übereinstimmungsgrenzen von −40 bis 32 W und bis −62 bis 60 W.
- Critical Power und FTP sind nicht austauschbar: Grenzen −19 bis 33 W (Karsten 2021).
- W/kg ist kein allgemeiner Massstab. In der Ebene zählt die absolute Leistung mehr als bergauf (Padilla 1999).
- Die verbreiteten W/kg-Stufen gehen auf das Buch von Allen & Coggan zurück. Eine Stichprobe dazu wurde nicht gefunden. Nicht übernehmen, auch nicht über offene Artikel, die sie zitieren.

### Entscheid zu Abweichungen der Leser
- **D ist zulässig.** Beide Leser meinten in der Sache den Eigenverlauf, eine Lesung schloss D aber dem Buchstaben nach aus. Es gilt Abschnitt 2.
- **Lizenz des Datensatzes:** CC0 auf Projektebene, bei DataCite nachgesehen. Die Angabe «unbekannt» ist überholt. Ob jede Datei darunter fällt, wurde nicht geprüft.
- **Liesse sich daraus eine Verteilung für den App-Test ableiten? Nein.** Der Datensatz enthält Trainings- und Renndateien, keinen festen 20-min-Test.
  Ableitbar wäre höchstens die Verteilung der besten 20 Minuten aus der Fahrhistorie. Das ist eine andere Messgrösse.
  Drake 2024 ([10.1007/s00421-023-05274-5](https://doi.org/10.1007/s00421-023-05274-5), voll in Auszügen) nutzt 5805 Fahrende daraus und warnt, es sei unklar, ob die Leistungen maximal waren.
  Dazu kommt Selbstauswahl. Körpermasse, Geschlecht und Alter wären Selbstangaben und müssten erst geprüft werden.

### Folgen für die App
- `bike_threshold_score` ausblenden. Die Profilachse nutzt schon `ftp_watt_per_kg`; sie bleibt als D oder E.
- Registertext: «braucht ein belegtes Referenzkollektiv» ersetzen durch «ohne Quelle, ausgeblendet; gezeigt werden FTP in W und W/kg».
- Watt und W/kg zusammen zeigen. Sonst wirkt eine Gewichtsabnahme wie ein Leistungsgewinn.
- Verlauf nur bei gleichem Leistungsmesser, gleichem Aufwärmen und gleichem Ort (drinnen oder draussen). Diese Angaben fehlen heute als eigene Testfelder.
- Sagen: «Geschätzte FTP: 95 % deiner 20-Minuten-Leistung.» Nicht sagen: «deine Schwelle», «hältst du eine Stunde», «gut für dein Alter».

## 6. Technikwert Schwimmen

### Was er heute misst
`swimTechniqueScore` in `src/lib/metrics/index.ts`: Zuglänge × Geschwindigkeit an der Schwelle, gestreckt von 0,8 bis 3,2.
**Das Produkt ist der veröffentlichte Stroke Index.** Unbelegt sind die Spanne, die Deutung als Technik und die Anwendung an der Schwellenpace.

### Kandidaten
| Kennzahl | Quelle | Lesestand | Formel, Fundstelle | Population | Verfahren | Messfehler | Lizenz | Urteil |
|---|---|---|---|---|---|---|---|---|
| **Stroke Index** | Costill 1985, [10.1055/s-2008-1025849](https://doi.org/10.1055/s-2008-1025849) | Abstract, dort **keine** Definition | nach Post 2023, [10.3389/fphys.2023.1221567](https://doi.org/10.3389/fphys.2023.1221567), Methoden: «calculated by multiplying swimming velocity by stroke length»; ebenso Sánchez & Arellano 2002 (Tagungsband ISBS) mit Verweis auf Costill | 39 Wettkampfschwimmende (25 m, 14 w) | Kraul | keiner gefunden | Costill nicht frei; Post CC BY | Nur Rohgrösse. **Kein Technikurteil** |
| **Zuglänge bei festem Tempo** | Monteiro 2022, [10.1088/1361-6579/ac7c51](https://doi.org/10.1088/1361-6579/ac7c51) | voll | Geschwindigkeit geteilt durch Zugfrequenz (Abschnitt 2.4) | 40 Trainierte (28 m, 12 w) | 7 × 200 m Kraul, 25-m-Becken, +0,05 m/s, 30 s Pause, Lichttaktgeber, 48–72 h Abstand | CV 1,91–2,88 % je Stufe (Tab. 2) | CC BY 4.0 | Beste Grundlage für den Eigenverlauf, nur mit diesem Protokoll |
| SWOLF | Madou 2021, [10.1080/24711616.2021.1946452](https://doi.org/10.1080/24711616.2021.1946452) | nur Lesungsangabe | Züge plus Zeit | 188 Studierende | 50 m, Unterricht | keiner gefunden | nicht frei | Anderer Zweck. **Nein** |
| Koordinationsindex | Chollet 2000, [10.1055/s-2000-8855](https://doi.org/10.1055/s-2000-8855) | Abstract (eine Lesung) | – | 43 Schwimmende | Videoanalyse | nicht gesucht | nicht frei | Braucht Video. **Nein** |
| Vortriebswirkungsgrad | Primärquellen nicht gelesen | nur Sekundärquellen | – | – | Armlänge, Ellbogenwinkel, Video | keiner gefunden | – | Mit App-Daten nicht möglich. **Nein** |
| Kritische Zugfrequenz | Dekerle 2002, [10.1055/s-2002-20125](https://doi.org/10.1055/s-2002-20125) | Abstract (beide Lesungen) | Zyklen gegen Zeit | gut Trainierte | 200 und 400 m | keine Zahl im Abstract | nicht frei | Trainingssteuerung, keine Technikgüte. **Nein** |

### Belege dagegen
- **Der Stroke Index enthält das Tempo.** Zuglänge ist v/f, also ist der Index v²/f. Bei gleicher Zuglänge von 2,0 m nachgerechnet:
  70 s/100 m ergeben 2,86 und 86 Punkte; 130 s/100 m ergeben 1,54 und 31 Punkte.
- **Dieselben Personen bekommen bei höherem Tempo mehr Punkte.** Aus den Gruppenmitteln bei Monteiro 2022, Tab. 1 (eigene Rechnung):
  Von der ersten zur siebten Stufe sinkt die Zuglänge von 2,32 auf 2,11 m. Der Index steigt trotzdem von 2,20 auf 2,57, also von 59 auf 74 Punkte.
- Für den Index als Gruppenmerkmal spricht Seifert 2010 ([10.1016/j.humov.2009.11.003](https://doi.org/10.1016/j.humov.2009.11.003), Abstract):
  7 nationale lagen höher als 7 regionale Schwimmer, und der Wert blieb dort über die Tempi gleich. Geschwommen wurde nur mit den Armen. Eine Skala folgt daraus nicht.
- Costill 1985 nennt die Strecke je Zug als besten Einzelvorhersager der 400-Yard-Leistung (r = 0,88). Das ist Leistung, keine Technikskala.

### Entscheid zu Abweichungen der Leser
- Beide Leser kommen zum gleichen Schluss. Er ist bestätigt.
- Zahlen, Protokoll und Lizenz von Monteiro 2022 stimmen am Volltext. Der Verlag erlaubt die Nutzung von CC-BY-Artikeln nach deren Lizenz.
  Die Vormerkung «nicht gelesen» im Messfehlerdossier ist überholt.
- Die Quelle nennt den CV als typischen Fehler. 2,77 × CV ergibt eine Änderungsschwelle von rund 5–8 %, bei 2 m also etwa 0,11–0,16 m.
  Das gilt nur mit Taktgeber und Frequenzuhr. **Nicht als App-Schwelle eintragen.**

### Folgen für die App
- **Registertext berichtigen.** «Aus Zuglänge und Geschwindigkeit gebildeter Wirkungsgrad» ist falsch. Vorschlag:
  «Zuglänge × Geschwindigkeit (Stroke Index), auf 0–100 gestreckt. Die Streckung hat keine Quelle; ausgeblendet. Kein Wirkungsgrad.»
  Den Kommentar bei `swimTechniqueScore` ebenso ändern.
- Achse `swim_technique` abschalten. Ihr Text «Zuglänge im Verhältnis zur Geschwindigkeit» beschreibt ausserdem ein Verhältnis, gerechnet wird ein Produkt.
- Der Testtext in `src/data/testCatalogSportSpecific.ts` («machen aber erst den Technikwert möglich») ist auf `cloud/b-punktwerte` schon entfernt.
- `src/data/metricDirection.ts` führt die Zuglänge als «mehr ist besser». Das ist ohne festes Tempo nicht haltbar. Vorschlag: neutral.
- Für einen Verlauf der Zuglänge fehlen Pflichtangaben: Tempo der Zählstrecke, Lage, Beckenlänge, Zählweise (ein Zyklus sind zwei Armzüge).
  Ohne sie die Zuglänge nur beim einzelnen Ergebnis zeigen.
- Sagen: «Bei gleichem Tempo 2,05 m je Armzyklus, letztes Mal 1,98 m.» Nicht sagen: «bessere Technik», «effizienter».

## 7. Gemeinsame Hinweise zum Ausblenden

- Geprüft wurde der Stand cc43f39c. Dort waren Schwellenwert Rad und Technikwert Schwimmen sichtbar.
- Der Zweig `cloud/b-punktwerte` (0b6c1926) blendet alle vier aus: Ergebnis, Eingabevorschau, Verlauf, Profil, Bericht und die Liste vorläufiger Formeln.
  Diese Angabe stammt aus dem Vergleich der Änderungen, nicht aus einer Abnahme.
- Dort bleiben als Textstellen offen: das Wort «Wirkungsgrad» und die «Zu ersetzen durch …»-Hinweise in `src/domain/formulaRegistry.ts` sowie das Etikett «Laufökonomie (Näherung)» in `src/data/profileAxes.ts`.
- Neue Registertexte in allen acht Sprachen nachführen. Weiter prüfen: `profileAxes.ts`, `sportModules.ts`, `metricDirection.ts`, `areas.ts`, die Suche und die Liste vorläufiger Formeln im Profil.
- Gespeicherte Werte bleiben im Bestand. Ob sie im Datenexport stehen, regelt `cloud/b-punktwerte`.

## 8. Offene Quellen und Unsicherheit

- **Nicht im Volltext gelesen:** Costill 1985 (Definition im Original offen), Jones 2009, Baláš 2011, Giles 2021, Borszcz 2018 und 2020, Riegel 1981,
  Péronnet & Thibault 1989, Allen & Coggan (Buch), Dekerle 2002, Chollet 2000.
- **Am ehesten könnte etwas ändern:** Jones 2009 und Baláš 2011 für einen neuen Grifftest. Für die heutigen zwei Grifftests ändern sie nichts.
- **Datensatz:** Die Dateien von GoldenCheetah waren nicht abrufbar (Serverfehler). Felder und Güte sind ungeprüft.
- **Gezielte Suchen ohne passenden Treffer:** Wiederholbarkeit des persönlichen Exponenten; Wiederholbarkeit oder Normen des Stroke Index;
  FTP-Perzentile aus offenem Testprotokoll; Wiederholbarkeit des Stangenhangs; Griffindex für Judo, Jiu-Jitsu oder Ringen.
- «Nichts gefunden» heisst nicht, dass es nichts gibt. Rückzüge wurden nicht für jede Quelle in allen Diensten geprüft; gefunden wurde keiner.
- Lizenz- und Protokollangaben vor jeder Übernahme durch einen Menschen prüfen lassen.
