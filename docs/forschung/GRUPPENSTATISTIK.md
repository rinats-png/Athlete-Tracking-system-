# Gruppengrössen: Wie unsicher ist ein Rang?

Stand 23.12.2026. Prüfung der Grenzen aus Entscheidung 06 (unter 30, 30, 50, 120, 200, 400). **An den Grenzen ist nichts geändert.**
Zahlen: `node scripts/gruppenunsicherheit.mjs` (fester Startwert, wiederholbar). Regeln der App: [GRUPPENGROESSEN.md](GRUPPENGROESSEN.md).

## Ergebnis

1. Die Grenzen sind als Mindestgrössen vertretbar. Sie machen einen Rang aber nicht genau: Mit 120 Personen reicht der Rang 50 von etwa 41 bis 59, mit 400 Personen von 45 bis 55.
2. Mit 120 Personen landet rund jede zehnte Person allein wegen der Gruppengrösse im falschen Viertel, mit 400 jede achtzehnte bis neunzehnte.
3. Schwankt der Test selbst, zählt das mehr als die Gruppengrösse. Bei einer Verlässlichkeit (ICC) von 0,90 sind es auch mit 1000 Personen noch 26 %.
4. Grösse heilt keine schlechte Auswahl. Ein Wettkampffeld mit 10 000 Personen hat einen genauen Rang im Wettkampffeld und sagt nichts über die Allgemeinheit.
5. Empfehlung: zum Rang immer seinen Bereich zeigen und nahe einer Grenze beide Viertel nennen.

## 1. Unsicherheit je Stufe

95-%-Bereich des Rangs, gerechnet als Wilson-Intervall. Ein Rang ist ein Anteil («so viele der Gruppe liegen darunter»); für Anteile in kleinen
Stichproben empfehlen Brown, Cai und DasGupta (2001) das Wilson- oder das Jeffreys-Intervall statt der üblichen Näherung [1].

| Personen | P5 | P10 | P25 | P50 | zeigt die App |
|---|---|---|---|---|---|
| 30 | 1–19 | 4–26 | 13–43 | 33–67 | nur den Mittelpunkt |
| 50 | 2–15 | 4–21 | 15–39 | 37–63 | Abstand zum Mittelpunkt |
| 120 | 2–11 | 6–17 | 18–33 | 41–59 | Viertel |
| 200 | 3–9 | 7–15 | 20–31 | 43–57 | dazu P10 und P90 |
| 400 | 3–8 | 7–13 | 21–30 | 45–55 | dazu P5 und P95 |
| 1000 | 4–7 | 8–12 | 22–28 | 47–53 | wie 400 |

- **Unter 120:** Der Bereich für P25 reicht bei 50 Personen von 15 bis 39. Ein Viertel wäre geraten. Dass die App hier keines zeigt, ist richtig.
- **120:** Der Wert entspricht der verbreiteten Mindestzahl für verteilungsfreie Referenzbereiche in der Labormedizin [2]. Dort geht es um die Grenzen 2,5 und 97,5 %,
  nicht um Viertel. Die Zahl stützt also die Grössenordnung, sie beweist die Regel nicht. Die Leitlinie selbst (CLSI EP28-A3c) ist kostenpflichtig und wurde nicht gelesen.
- **200 und 400:** Unter P10 liegen bei 200 Personen im Mittel 20, unter P5 bei 400 ebenfalls 20. Die beiden Stufen verlangen damit gleich viele Personen am Rand; das ist in sich stimmig.
  Eine Quelle für genau diese Zahlen habe ich nicht gefunden. Sie bleiben interne Produktregeln, wie die Entscheidung es sagt.
- **Normforschung:** Oosterhuis und andere (2016) prüfen die nötige Personenzahl am 95-%-Bereich der geschätzten Perzentile. Regressionsnormen über alle Altersgruppen brauchen
  in ihrer Simulation 2,5- bis 5,5-mal weniger Personen als getrennte Gruppen, sofern die Modellannahmen stimmen [3]. Gelesen ist nur die Zusammenfassung.

## 2. Falsches Viertel

Simulation: 4000 Gruppen je Grösse, je 50 Personen, normalverteilt. Anteil der Personen, die in einem anderen Viertel landen als nach ihrem wahren Wert.

| Personen | nur Gruppengrösse | dazu Messfehler, ICC 0,95 | ICC 0,90 | ICC 0,80 |
|---|---|---|---|---|
| 30 | 19 % | 26 % | 32 % | 39 % |
| 50 | 15 % | 24 % | 30 % | 38 % |
| 120 | 10 % | 21 % | 28 % | 37 % |
| 200 | 8 % | 20 % | 27 % | 37 % |
| 400 | 5 % | 19 % | 27 % | 36 % |
| 1000 | 3 % | 19 % | 26 % | 36 % |

Fast alle Fehler betreffen Werte nahe einer Grenze. Ab 120 Personen bringt ein verlässlicherer Test mehr als eine grössere Gruppe.

## 3. Annahmen über die Verteilung

- **Perzentile der Quelle:** Sie brauchen keine Normalverteilung. Die App verbindet die gedruckten Marken mit Geraden. Bei normalverteilten Werten beträgt der Fehler höchstens
  1,1 Rangpunkte und ist gegen die Unsicherheit oben unerheblich.
- **Mittelwert und Streuung:** Daraus rechnet die App keinen Rang, und das soll so bleiben. Bei schiefen Werten (logarithmisch normal) mit 31 % Variationskoeffizient würde aus dem wahren
  Rang 50 ein errechneter Rang 44, aus Rang 5 ein Rang 9. Bei 10 % Variationskoeffizient sind es 48 und 6. Zeiten, Wiederholungen und Kraftwerte sind oft schief, und die Quellen nennen die Form selten.
- **Einfache Zufallsauswahl:** Das Wilson-Intervall setzt sie voraus. Fast keine Quelle im Bestand hat sie. Personen aus wenigen Vereinen, Schulen oder Ländern ähneln sich;
  der wahre Bereich ist dann breiter. Der gezeigte Bereich ist deshalb eine **Untergrenze** der Unsicherheit.
- **Geglättete Perzentile** (Tomkinson, Dodds): Sie stammen aus einem Modell über alle Altersgruppen. Das Wilson-Intervall mit der Personenzahl einer Altersgruppe passt dort nur näherungsweise.
  Bei Tomkinson ist die Personenzahl zudem eine Untergrenze aus einer der vereinten Studien.
- **Drei Definitionen:** «Anteil darunter», «Anteil darunter oder gleich» und die Mitte davon ergeben verschiedene Ränge. Crawford, Garthwaite und Slick (2009) verlangen, die Definition
  zu nennen und den Bereich mitzugeben [4]. Bei Wiederholungszahlen mit vielen gleichen Werten (Klimmzüge) kann der Unterschied gross sein. Unsere Quellen nennen ihre Definition meist nicht.

## 4. Was der Nutzer sehen soll

| Lage | Vorschlag für die Aussage |
|---|---|
| 30 bis 49 | «Kleine Gruppe mit 36 Personen.» Mittelpunkt der Gruppe, kein Abstand, kein Rang |
| 50 bis 119 | Abstand zum Mittelpunkt, Zahl der Personen. Kein Viertel |
| 120 bis 199 | Viertel. Reicht der Bereich über eine Grenze: «im zweiten oder dritten Viertel» |
| ab 200 | Rang mit Bereich: «etwa 60, möglich sind 53 bis 67» |
| immer | Gruppe, Personenzahl und Quelle. Der Hinweis, dass der Bereich nur die Gruppengrösse enthält |

Güte der Messung und Güte der Quelle stehen daneben, nie zu einer Zahl verrechnet. Der Bereich liegt in der Schnittstelle bereit (`place.percentileInterval`), auf den Bildschirmen steht er noch nicht.

## 5. Vorschläge, nichts davon umgesetzt

1. Grenzen lassen, wie sie sind.
2. Bereich zum Rang zeigen (Tabelle oben), in allen acht Sprachen.
3. Nahe einer Grenze zwei Viertel nennen statt eines.
4. Bei neuen Quellen miterfassen: Definition des Perzentils, Art der Auswahl, Zahl der Vereine oder Orte.

## Quellen

Angaben zu [3] und [4] aus PubMed.

1. Brown LD, Cai TT, DasGupta A (2001). Interval Estimation for a Binomial Proportion. Statistical Science 16(2), 101–133. [10.1214/ss/1009213286](https://doi.org/10.1214/ss/1009213286). Zusammenfassung gelesen.
2. Lo YC, Armbruster DA (2012). Reference Intervals of Common Clinical Chemistry Analytes for Adults in Hong Kong. EJIFCC 23(1), 5–10. [PMC4975210](https://pmc.ncbi.nlm.nih.gov/articles/PMC4975210). Volltext gelesen; gibt die Leitlinie CLSI/IFCC C28 wieder, Zweitquelle.
3. Oosterhuis HEM, van der Ark LA, Sijtsma K (2016). Sample Size Requirements for Traditional and Regression-Based Norms. Assessment 23(2), 191–202. [10.1177/1073191115580638](https://doi.org/10.1177/1073191115580638). Zusammenfassung gelesen.
4. Crawford JR, Garthwaite PH, Slick DJ (2009). On percentile norms in neuropsychology: proposed reporting standards and methods for quantifying the uncertainty over the percentile ranks of test scores. Clin Neuropsychol 23(7), 1173–1195. [10.1080/13854040902795018](https://doi.org/10.1080/13854040902795018). Zusammenfassung gelesen.
