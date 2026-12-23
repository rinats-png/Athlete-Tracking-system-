# Volltexte zu den 22 zurückgestuften Angaben

Stand 23.12.2026. **KI-Lesung, keine Fachfreigabe; an Code, Dosen und Kennzeichen ist nichts geändert.** Die 22 Angaben (Regel × Quelle) in `src/data/library/programIndex.json` standen auf «Volltext geprüft», ohne dass eine Lesung belegt war, und sind seit `c678f41e` zurückgestuft. Hier steht, welche Volltexte zugänglich sind und was sie zu unserer Aussage sagen.

## Ergebnis

| | Arbeiten | Angaben |
|---|---|---|
| Frei zugänglich und gelesen | 5 | 7 |
| Beim Verlag kostenlos lesbar gemeldet, ohne offene Lizenz: nicht automatisiert geladen | 3 | 7 |
| Kein freier Volltext gefunden | 4 | 8 |

Von den sieben gelesenen Angaben trägt die Quelle **keine** vollständig: fünf teilweise, zwei in der verwendeten Zuordnung nicht (`MR_K6` im Kraftdreikampf, `MR_TS19` mit Grgic 2018).

## Gelesen

### MR_L7 (Lauf-Taper) · Wang 2023 · trägt teilweise

[10.1371/journal.pone.0282838](https://doi.org/10.1371/journal.pone.0282838), CC BY, PMC10171681. 14 Studien, 174 Ausdauersportler, vor allem Laufen und Radfahren, fast nur Männer.

| Unsere Angabe | Stelle | Urteil |
|---|---|---|
| Umfang −41 bis −60 % | Results, Time trial performance, Punkt 2; Table 2: SMD −0,77 (−1,23 bis −0,30) | trägt. Der Unterschied zwischen den Umfangsgruppen ist nicht gesichert (Table 2, p = 0,32) |
| Intensität halten | Punkt 1; Table 2: gehalten −0,55, gesenkt 0,25 (nicht gesichert) | trägt |
| Häufigkeit halten | Punkt 3; Table 2: gehalten −0,53, gesenkt −0,32 (nicht gesichert) | trägt; Gruppenunterschied nicht gesichert (p = 0,42) |
| 7–21 Tage | Punkt 4; Table 2: bis 7, 8–14 und 15–21 Tage je verbessert, ab 22 Tagen nicht | trägt; grösster Effekt bei 8–14 Tagen, dort nur 18 Personen |
| RPE 3–6 | Discussion, Intensity: Langstrecke im Taper bei 85–95 % VO2max oder 82–95 % HFmax | **widerspricht**, wenn die Grenze auch für die harten Einheiten gilt. RPE kommt als Vorgabe nicht vor |
| Letzter harter Reiz 72–96 h vorher | keine | nicht belegt |

### MR_K6 (Taper im Kraftdreikampf) · Wang 2023 · trägt in dieser Zuordnung nicht

Die Regel steht nur im Plan `PLN_PL_PEAK_8W` (Powerlifting Peaking) und ist dort als «direkt» gekennzeichnet.

- **Einschluss:** Methods, Eligibility criteria: nur Ausdauersportler, Zielgrösse Zeitfahren, Zeit bis zur Erschöpfung, VO2max und Bewegungsökonomie. Maximalkraft kommt nicht vor.
- **Eigene Dosis im Plan:** Die Taperwoche geht von bis zu 90 % auf 72,5–75 % 1RM zurück. Das ist nicht «Intensität halten», wie es die Regel vorgibt.
- **Letzte schwere Einheit 7–10 Tage vorher:** nicht belegt.
- Bosquet 2007, die zweite Quelle, untersuchte laut Wang (Introduction) Schwimmer, Radfahrer und Läufer, also ebenfalls keinen Kraftsport.

### MR_TS22 (Polarized 80/20) · Stöggl & Sperlich 2014 · trägt teilweise

[10.3389/fphys.2014.00033](https://doi.org/10.3389/fphys.2014.00033), CC BY, PMC3912323. 48 gut trainierte Ausdauersportler zugeteilt, 41 ausgewertet, 9 Wochen.

| Unsere Angabe | Stelle | Urteil |
|---|---|---|
| Polarisiert mit den grössten Verbesserungen | Results: VO2peak +11,7 %, mehr als bei Schwellen- und Umfangstraining | trägt für VO2peak. Bei der Zeit bis zur Erschöpfung kein gesicherter Gruppenunterschied (Table 3) |
| 80–90 % locker, 10–20 % hart | Table 1: 68 % locker, 6 % Schwelle, 26 % hart | **trägt nicht:** Geprüft wurde ein härterer Mix als unserer |
| «Verteilung gilt für Gesamtumfang» | Table 1: 37 von 54 Einheiten = 68 % | **andere Zählweise:** Die Studie zählt Einheiten |
| 6–16 Wochen | Design: 9 Wochen | innerhalb; Limitations: längere Studien fehlen |

### MR_TS22 (Polarized 80/20) · Silva Oliveira 2024 · trägt teilweise, schwächt die Aussage

[10.1007/s40279-024-02034-z](https://doi.org/10.1007/s40279-024-02034-z), CC BY, PMC11329428. 17 Studien, 437 Personen.

| Unsere Angabe | Stelle | Urteil |
|---|---|---|
| «für Ausdauer gut belegt» (`notes`); «mit den grössten Verbesserungen» (Prüfdokument) | Meta-analysis: VO2peak SMD 0,24 (0,01 bis 0,48), kleiner Effekt. Zeitfahren, Zeit bis zur Erschöpfung und Leistung an der Schwelle ohne Unterschied | **zu stark:** nur für VO2peak und klein |
| Dauer 6–16 Wochen | Table 3: unter 12 Wochen 0,40; ab 12 Wochen 0,04 (nicht gesichert) | Vorteil nur bei kürzerer Dauer gezeigt |
| Einsatz in Einsteigerplänen | Table 3: hoch trainiert 0,46; trainiert 0,08 (nicht gesichert) | **kein Vorteil gezeigt.** Laut Discussion sind Niveau und Dauer nicht zu trennen |
| 80–90 % locker, 10–20 % hart | Introduction: 75–80 % locker, 15–20 % hart, unter 10 % dazwischen | überlappt, deckt sich nicht |
| Orientierung, keine Pflicht | Conclusions | trägt |

Dazu ein Widerspruch bei uns: Die Regel ist «verwandt» und begründet das ausdrücklich, fünf Pläne führen `TS22` in ihrem Feld `evidence` aber weiter als `DIRECT`, darunter die Einsteigerpläne `PLN_RUN5K_BASE_8W` und `PLN_RUN10K_BASE_10W`.

### MR_TS8 (Maximalkraft) und MR_K2 (Maximalkraft Kampfsport) · Ralston 2017 · trägt teilweise

[10.1007/s40279-017-0762-7](https://doi.org/10.1007/s40279-017-0762-7), CC BY, PMC5684266. Neun Studien, 223 Männer, im Mittel 23 Jahre.

| Unsere Angabe | Stelle | Urteil |
|---|---|---|
| Mehr Wochensätze, mehr Kraft (Prüfdokument) | Results: ab 5 Sätzen je Übung und Woche gegen weniger, Effektunterschied 0,18 (0,06 bis 0,30) | trägt. Die Arbeit nennt den Unterschied selbst «trivial» |
| 85–95 % 1RM (TS8), 85–92 % (K2) | Study Characteristics: im Mittel 78 %, je Studie 73,5–85 %; nur eine Studie reicht mit einer Spanne bis 93 % | **trägt nicht:** Unser Bereich liegt über dem untersuchten |
| 1–5 Wiederholungen | Table 2: 6–12, eine Studie 3–18 | trägt nicht |
| 2–3 Einheiten je Woche | Study Characteristics: 2–4, Mittel 2,8 | innerhalb; verglichen wurde die Häufigkeit nicht |
| 6–12 Wochen | Study Characteristics: angegeben 8–26 Wochen, zwei Studien in Table 3 mit 6 Wochen | innerhalb |
| Pausen, RPE 7–9, Abstand zum Sparring | keine | nicht belegt |

Kampfsport kommt nicht vor; `MR_K2` nennt die Übertragung schon. Die Arbeit gibt ausserdem Kritik an Rhea 2003 wieder, unserer zweiten Quelle für beide Regeln: Studienauswahl, Datenentnahme und Bewertung seien nicht klar beschrieben (Introduction).

### MR_TS19 (Hypertrophie) · Grgic 2018 · trägt nicht

[10.1007/s40279-018-0872-x](https://doi.org/10.1007/s40279-018-0872-x). Gelesen wurde die angenommene Autorenfassung im [Repositorium der Victoria University](https://vuir.vu.edu.au/37695/) (keine offene Lizenz angegeben, darum nur sinngemäss). 22 Studien, 912 Personen, davon 56 mit Trainingserfahrung.

- **Zielgrösse ist Maximalkraft, nicht Muskelmasse** (2.2 Inclusion criteria). Für Hypertrophie belegt die Arbeit nichts; Muskelwachstum kommt nur in der Diskussion am Rand vor.
- **2–6 Einheiten je Woche:** Verglichen wurden meist zwei gegen drei Einheiten (3.2). Zu fünf oder sechs Einheiten fehlen laut 4.1 Studien weitgehend.
- **Häufigkeit an sich:** Bei gleichem Gesamtumfang zeigte sich kein Unterschied (3.4.1, p = 0,421). Das spräche dafür, die Häufigkeit als Mittel zur Verteilung der Sätze zu beschreiben.

`MR_TS19` hat die grösste Reichweite (930 Positionen in 14 Plänen laut Prüfdokument). Die Mengenangabe hängt damit allein an Schoenfeld 2017, wo nur die Kurzfassung gelesen ist.

## Nicht gelesen

Abgefragt: PubMed (PMC-Nummer), OpenAlex, Europe PMC, Semantic Scholar. «Kostenlos beim Verlag» ist eine Angabe dieser Verzeichnisse; die Verlagsseiten wurden nicht geöffnet.

| Arbeit | Angaben | Zugang |
|---|---|---|
| Bosquet 2007, [10.1249/mss.0b013e31806010e0](https://doi.org/10.1249/mss.0b013e31806010e0) | `MR_K6`, `MR_L7` | Verlag kostenlos laut Europe PMC; OpenAlex und Semantic Scholar: gesperrt |
| Helgerud 2007, [10.1249/mss.0b013e3180304570](https://doi.org/10.1249/mss.0b013e3180304570) | `MR_L3`, `MR_TS23`, `MR_K1` | Verlag kostenlos laut Europe PMC und Semantic Scholar; OpenAlex: gesperrt |
| Rhea 2003, [10.1249/01.MSS.0000053727.63505.D4](https://doi.org/10.1249/01.MSS.0000053727.63505.D4) | `MR_TS8`, `MR_K2` | Verlag kostenlos laut Semantic Scholar; Europe PMC und OpenAlex: gesperrt |
| Seiler 2010, [10.1123/ijspp.5.3.276](https://doi.org/10.1123/ijspp.5.3.276) | `MR_L1`, `MR_L2`, `MR_K5` | kein freier Volltext gefunden |
| Rhea & Alderman 2004, [10.1080/02701367.2004.10609174](https://doi.org/10.1080/02701367.2004.10609174) | `MR_TS1`, `MR_TS2`, `MR_TS3` | kein freier Volltext gefunden |
| Rønnestad & Mujika 2014, [10.1111/sms.12104](https://doi.org/10.1111/sms.12104) | `MR_L6` | kein freier Volltext gefunden |
| Schoenfeld 2017, [10.1080/02640414.2016.1210197](https://doi.org/10.1080/02640414.2016.1210197) | `MR_TS19` | kein freier Volltext gefunden |

Die ersten drei kann ein Mensch im Browser lesen, sofern die Verzeichnisse recht haben. Damit liessen sich weitere sieben Angaben klären.

## Vorschläge (keine Dosisänderung)

1. **`MR_K6`: «direkt» → «verwandt»** und Hinweis: «Der Taper ist an Ausdauersportlern untersucht (Wang 2023). Auf den Kraftdreikampf ist er übertragen; Umfang, Dauer und Lasten hat KYDON festgelegt.» Heute sagt der Bildschirm im Powerlifting-Plan mehr, als die Quelle trägt.
2. **`MR_TS19`: Grgic 2018 als Beleg für Hypertrophie streichen** oder mit dem Zusatz «nur Kraft» führen; Häufigkeit als KYDON-Festlegung nennen.
3. **`MR_TS22`: Hinweis ergänzen:** «Polarisiertes Training verbesserte die VO2peak in einer Metaanalyse etwas stärker, vor allem in weniger als 12 Wochen und bei hoch Trainierten; bei Zeitfahren und Schwelle zeigte sich kein Unterschied (Silva Oliveira 2024). Die Anteile hat KYDON festgelegt.» Kennzeichen in den fünf Plänen an die Regel angleichen.
4. **`MR_TS8`: «direkt» prüfen:** Der Lastbereich ist durch Ralston nicht gedeckt und liegt über den Bestwerten in der Kurzfassung von Rhea 2003 (80 % bei Trainierten).
5. **`MR_L7`: RPE 3–6** auf die lockeren Einheiten beziehen oder streichen. Das berührt eine Vorgabe und braucht darum eine Fachentscheidung.
6. **Kennzeichen:** Erst nach unabhängiger Gegenprüfung die sieben gelesenen Angaben auf «gelesen» setzen, und zwar zusammen mit 1–3. Sonst fiele der Hinweis «Volltext nicht geprüft» weg, während die Aussage noch zu weit geht.
