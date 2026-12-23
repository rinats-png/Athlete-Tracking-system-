# Zwölf Tests: gezielte Nachsuche

Stand 23.12.2026. KI-Lesung, keine Freigabe. Alle 365 Suchen stehen im [Suchprotokoll](zwoelf-tests-suche.md). Gesucht wurde in Europe PMC, OpenAlex, Crossref,
PubMed, Zenodo und Figshare. **Lücke:** OSF verweigerte den Zugriff, das wurde nicht umgangen; eine Crossref-Suche zu `crawl_30m` brach wegen zu vieler Anfragen ab.

**Ergebnis:** Nur beim 5-10-5-Lauf lohnt eine Zusatzvariante. Bei den übrigen elf Tests trägt keine gefundene freie Quelle einen Vergleich.

| Test | Beste freie Quelle | Gruppe, n | Urteil | Grund |
|---|---|---|---|---|
| `shuttle_5_10_5` | 10.3390/children8090748, CC BY 4.0 | Volleyballerinnen eines Vereins, 84 | lohnt | gleicher Lauf; Lichtschranke und Dreipunktstart als Variante |
| `isometric_adduction_single_leg` | 10.1055/a-2940-7121, CC BY 4.0 | Crossläufer, 35 | zurückstellen | nach Laufbandanalyse, Sprüngen und Hüftstreckertest; braucht Hebelarm; Seiten stark verschieden |
| `eccentric_adductor_strength` | 10.3390/sports7010009, CC BY 4.0 | Fussballprofis, 195 | zurückstellen | Hebelarm und Wertung nicht beschrieben, daher nicht nachstellbar |
| `kick_test_60s` | 10.12680/balneo.2025.840, CC BY 4.0 nur laut PDF | Männer, Tarung Derajat, 60 | zurückstellen | nur Seittritt; Sackhöhe und Pausen fehlen; Lizenz nur an einer Stelle belegt |
| `fencing_endurance_test` | 10.3390/life15101622, CC BY 4.0 | Fechter ausserhalb der Rangplätze 1 bis 25, 33 | zurückstellen | Signalfolge fehlt; Obergrenze 15 min; nach Sprint und Sprüngen; die App legt keine Stufen fest |
| `crawl_30m` | 10.2478/hukin-2013-0045, CC BY 3.0 | Sportstudenten, 42 | lohnt nicht | rückwärts über 18 m, also ein anderer Test |
| `five_bound_test` | 10.3390/children9020242, CC BY 4.0 | Jugendliche, 33 und 41 | nicht verwendbar | Gruppen nach körperlicher Reife gebildet, die nicht erhoben wird |
| `repeated_jump_15s` | 10.1186/s13102-025-01453-3, CC BY 4.0 | Fussballerinnen, 60 | nicht verwendbar | keine Streuung, Armhaltung nicht genannt |
| `repeated_sprint_bike` | 10.5114/jhk/175862, CC BY 4.0 | 16 Männer, 14 Frauen | zu klein | sonst gleiche Zeiten, 6 × 10 s mit 30 s Pause |
| `critical_power_test` | 10.3389/fphys.2020.613151, CC BY 4.0 | Radsport und Triathlon, 17 | zu klein | Ablauf passt (3, 7, 12 min) |
| `sprawl_test_60s` | keine; 10.5114/jhk/187855 misst 15 s | Ringerinnen, 28 | nichts gefunden | nicht auf 60 s hochrechnen |
| `punch_test_180s` | keine; 10.7717/peerj.18311 misst Leistung statt Schlagzahl | Boxerinnen, 37 | nichts gefunden | andere Messgrösse |

## `shuttle_5_10_5`: Vorgabe für die Zusatzvariante

**Quelle:** 10.3390/children8090748, Tabelle 2. Lizenz im Volltext und bei Crossref gleich, dort keine Korrektur vermerkt.

**Ablauf:** Drei Hütchen im Abstand von 5 yd (4,57 m) auf dem Volleyballfeld. Dreipunktstart, auf Kommando zuerst nach rechts, jede Linie mit der Hand
berühren. Lichtschranke. Drei Versuche mit 30 s Pause, die schnellste Zeit zählt. Vorher Jogging und Dehnen, in derselben Testreihe auch Sprünge,
Sprint und T-Test; zwischen den beiden Agilitätstests 5 min Pause.

**Nicht genannt:** Auslösung, Ort und Höhe der Lichtschranke, Start in der Mitte und Länge des mittleren Stücks (beides folgt nur aus dem Verweis auf
das NSCA-Protokoll), Schuhe, Umgang mit Fehlversuchen, Reihenfolge der Testreihe. Der Durchgang ohne Knieschoner kam immer zuerst.

**Beobachtungswert:** 5,96 ± 0,35 s (n = 84, ohne Knieschoner). Mit Knieschonern 6,03 ± 0,40 s.

**Bestätigt werden muss:** Lichtschranke, Dreipunktstart, Berührung mit der Hand, drei Versuche mit 30 s Pause. Handzeiten nicht vergleichen.

**Vorbehalte:** ein Verein, nur weiblich, 14,83 ± 0,72 Jahre bei einer Spanne von 12 bis 20 Jahren; diese kleine Streuung passt schlecht zur Spanne.
Unter 120 Personen, daher nur Mittel und Streuung. Die Vorbelastung durch die Testreihe gehört in den Hinweis.

**Zweite Gruppe, nachrangig:** 10.3390/sports4030041 (CC BY 4.0), American Football, Receiver und Defensive Backs: 4,554 ± 0,197 s (n = 31, 20,23 ± 1,21 Jahre).
Andere Zeitauslösung (beim Verlassen des Lichtstrahls), Rasen und Stollenschuhe, vorher 36,58-m-Sprint. Das bräuchte eine eigene Variante. In dieser
Testreihe fehlten einzelne Spieler; das n für genau diesen Test ist nicht genannt. Damit ist nicht gesichert, dass es mindestens 30 waren: vorerst nicht einbauen.

## Was andere Tests bräuchten

- `eccentric_adductor_strength`: Die Quelle nennt 249 ± 50 Nm (dominant) und 246 ± 48 Nm (nicht dominant), im Methodenteil aber Rohwerte in N. Ohne Hebelarm
  lässt sich weder N umrechnen noch der Wert nachstellen.
- `isometric_adduction_single_leg`: 1,98 ± 0,43 Nm/kg rechts und 1,70 ± 0,41 links. Ein Vergleich bräuchte Hebelarm und Körpergewicht als Pflichtfelder.
  Grössere Jugenddaten (10.1371/journal.pone.0275650) sind mit beiden Beinen gleichzeitig gemessen.
- `fencing_endurance_test`: Erst die Stufen in der App festlegen. Diese Quelle beginnt bei 3 km/h und steigert um 1 km/h je 3 min.

## Wie geprüft wurde

Die Werte beim 5-10-5-Lauf (beide Quellen) und bei beiden Adduktorentests sowie der Ablauf beim Kriechen wurden ein zweites Mal am Volltext nachgesehen; es gab
keine Abweichung. Dieser zweite Blick kannte die erste Lesung. Für den 5-10-5-Lauf gab es zusätzlich einen unabhängigen Auszug ohne Kenntnis der
ersten Lesung: alle Werte gleich, dazu die oben genannten Lücken im Ablauf. Alle anderen Angaben sind einmal gelesen.
