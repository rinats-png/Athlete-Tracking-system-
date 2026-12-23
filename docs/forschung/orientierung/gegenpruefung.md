# Gegenprüfung der «bedingten» Orientierungen an den Originalarbeiten

Stand 23.12.2026. Geprüfte Grundlage: `cloud/b-bewertung`, Commit 616fd897, `docs/forschung/AUSWERTUNGSARTEN.md`.

**KI-Lesung.** Je Quelle zwei unabhängige Lesungen, bei Abweichung ein dritter Prüfer. Freigegeben ist damit nichts;
eine fachliche Prüfung durch einen Menschen fehlt.

## Ergebnis

| | kann rein | Betreiber muss entscheiden | kann nicht rein |
|---|---|---|---|
| 18 Tests, denen nur eine Festlegung in der App fehlte | 1 | 11 | 6 |
| Stichprobe: 8 der 24 Tests mit Orientierung «ja» | 5 | 3 | 0 |

- «Kann rein» heisst: als Orientierung für die genannte Gruppe. Es heisst nie Norm und nie Stufe.
- Drei der 18 führt der geprüfte Commit nicht mehr als «Festlegung fehlt»: `special_wrestling_fitness_test` und
  `jjapt` stehen auf «nein», `repeated_sprint_ability` wartet auf den Volltext. Alle 18 wurden trotzdem gelesen.
- Die Stichprobe ist per Zufall gezogen (Startwert 20261223).
- Die übrigen «bedingten» Tests waren nicht Teil dieser Prüfung, ausser `special_judo_fitness_test`.

## Die 18 Tests

| Test | Urteil | Begründung | Quelle, Rechte |
|---|---|---|---|
| `deadlift_3rm_aft` | **kann rein**, nur Frauen 18–29 | Gleiche Stange und Aufgabe, erste Übung ohne Vorermüdung, 83 Kadettinnen (186,60 ± 30,49 lb); bei den Männern sind mindestens 46 % beim Höchstgewicht 340 lb gekappt (eigene Herleitung aus der Abbildung). | 10.1371/journal.pone.0283566, CC0 |
| `hand_release_push_up` | **Betreiber** | Ausführung passt, gemessen wurde aber im Armeetest nach Kreuzheben und Ballwurf; bei Männern endet die Skala bei 60 Wiederholungen, mindestens 13 % liegen dort. | wie oben |
| `sprint_drag_carry` | **Betreiber** | Strecke, Last und Zeitnahme passen, gemessen wurde aber nach drei anderen Übungen. | wie oben |
| `run_2_mile` | **Betreiber** | Grosse Gruppen nach Alter und Geschlecht, aber von 1988 und nach je 2 min Liegestützen und Sit-ups; die Kadettenwerte (0283566) scheiden aus: letzte von sechs Übungen, unmögliche Streuung bei den Frauen. | 10.21236/ada274547, gemeinfrei nur abgeleitet (Werk der US-Bundesregierung) |
| `sprint_10m`, `sprint_20m`, `sprint_30m` | **Betreiber** (3 Tests) | Nur Jungen eines Fussballklubs, gegliedert nach körperlicher Reife statt Alter; Zwischenzeiten aus einem 40-m-Lauf. | 10.3389/fphys.2023.1285952, CC BY |
| `shuttle_4x10m` | **Betreiber** | Die Kinder tauschten Schwämme aus, die App verlangt das nicht; die Personenzahl je Alter fehlt in der Quelle. | 10.3389/fpsyg.2021.627834, CC BY |
| `side_plank_endurance` | **Betreiber** | Rohdaten tragen 51 Frauen (schwächere Seite: Median 55,0 s, Viertel 39,0 und 67,5 s, eigene Rechnung), aber der obere Fuss stand vorn; 17 Männer sind zu wenig. | 10.7717/peerj.14469, CC BY |
| `ckcuest` | **Betreiber** | Gross genug nur mit 18–25 Jahren (rund 74 Frauen, 52 Männer, aus Tabelle 1 zurückgerechnet); Mittel aus drei Versuchen, Frauen mit gebeugten Beinen. Das legt die App nicht fest. | 10.1590/s1980-657420220009921, CC BY |
| `isometric_mid_thigh_pull` | **Betreiber** | 41 Männer und 31 Frauen aus dem CrossFit, mit Zughilfen, festen Gelenkwinkeln und zwei Zügen zu 5 s. | 10.3390/jfmk11010118, CC BY |
| `taaa_test` | **Betreiber** | Die Quelle kennt keinen Punktwert; mit «mittlere gültige Tritte je 20-s-Intervall» trägt sie 39 Männer ab 18 mit Rot- oder Schwarzgurt (11,07 ± 1,01, aus den Rohdaten gerechnet). | 10.1371/journal.pone.0264910, CC BY |
| `illinois_agility` | **kann nicht rein**, vorerst | Beide Lesungen kamen nur an die Kurzfassung (Verlag 403, nicht umgangen); siehe «Abgleich mit den Akten». | 10.3390/su14116548, CC BY |
| `single_leg_hop` | **kann nicht rein** | 22 Frauen und 20 Männer; gewertet ist das Mittel, nicht die Bestweite. | 10.1007/s11332-017-0410-5, CC BY |
| `fv_profile_jump` | **kann nicht rein** | Profil aus fünf bis acht Zusatzlasten, die App nutzt höchstens zwei. | 10.7717/peerj.5937, CC BY |
| `special_wrestling_fitness_test` | **kann nicht rein** | Puppe statt Partner, jede Gruppe unter 30. | 10.2478/hukin-2022-0069, CC BY |
| `jjapt` | **kann nicht rein** | Vorabdruck mit 23 Personen und anderem Ablauf. | 10.64898/2026.06.24.26356347, CC BY |
| `repeated_sprint_ability` | **kann nicht rein** | Keine Vergleichswerte für 6 × 30 m mit 20 s Pause. | 10.1007/s40279-025-02188-4, CC BY |

## Stichprobe aus den Tests mit «ja»

| Test | Urteil | Begründung | Quelle |
|---|---|---|---|
| `bronco_shuttle_1200m` | **kann rein** | Ablauf passt zur vorhandenen Variante; bei Frauen nur drei Positionen mit mindestens 30 Spielerinnen. Perzentile sind Modellwerte. Rechte: CC BY laut Hochschularchiv, nur für das Autorenmanuskript. | 10.1519/jsc.0000000000005381 |
| `fv_profile_ergometer` | **kann rein** | Gerät und Lasten passen (158 Fussballer; 33 Läuferinnen). Bei den Läuferinnen begann der Test fliegend, das gehört in die Angaben. | 10.3389/fpsyg.2021.729247, 10.3389/fphys.2018.01563 |
| `modified_push_up_test` | **kann rein** | Variante vorhanden; Altersgruppen unter 30 auslassen. | 10.1186/s13102-016-0059-4 |
| `t_test_agility` | **kann rein** | Median 11,32 s der 33 regionalen Kämpfer ab 18 aus den Rohdaten bestätigt. Die App sollte erfassen, ob die Kegel berührt wurden, und nur dann vergleichen. | 10.1371/journal.pone.0264910 |
| `standing_broad_jump` | **kann rein** (zwei von drei Quellen) | 10.3390/jfmk11030250 passt; bei 10.3390/jcm15135176 ist das Zusammenfassen der beiden Gruppen vor dem Training zulässig (n = 44). 10.3389/fphys.2024.1502694 nennt den Messpunkt nicht: Frage 5. | siehe links |
| `shuttle_5x5m` | **Betreiber** | Grosse Gruppen von 6 bis 12 Jahren, aber die Zeitnahme ist nicht beschrieben: Frage 5. | 10.3390/ijerph22030417 |
| `seated_med_ball_throw` | **Betreiber** | Die Beinhaltung ist nicht beschrieben; nur Basketball-Jungen von 13 bis 15: Frage 5. | 10.3389/fspor.2021.629453 |
| `multiple_jump_test` | **Betreiber** | Bester von drei Sätzen mit steifen Sprüngen gegen einen Satz in der App; ein Hinweis genügt hier nicht: Frage 3. | 10.3390/sports14110482 |

## Zusätzlich gelesen (Bitte der Sitzung Referenzen)

| Test | Urteil | Begründung | Quelle |
|---|---|---|---|
| `grip_strength`, sitzend | **kann rein** | Ablauf gleich; Höchstwert beider Hände, Gerätebauart erfassen, als Modellwerte kennzeichnen. Personenzahlen je Altersgruppe nennt die Quelle nicht. | 10.1016/j.jshs.2024.101014 |
| `grip_strength`, stehend | **Betreiber** | Beide Lesungen stört nur die Zahl der Versuche (zwei statt drei); mit Frage 6 erledigt. Ab 80 Jahren unter 30 Personen. | 10.1007/s11357-021-00410-5 |
| `plank_hold` | **Betreiber** | Die Quelle zählt jeden Formfehler, die App nur das Absinken der Hüfte; nur 8 bis 12 Jahre. | 10.1186/s12889-018-5891-x |
| `strength_10rm` | **Betreiber** | Nur Bankdrücken, Männer 18 bis 25; die App legt nicht fest, wie man sich an das Gewicht herantastet. | 10.47206/ijsc.v1i1.40 |
| `special_judo_fitness_test` | **kann rein**, mit Auflagen | Nur Männer über 21, nur Abstand zum Mittel. Index 12,96 ± 1,99 (eigene Rechnung aus Tabelle 1). Die gedruckten Marken sind zu eng und bleiben draussen. | 10.3390/sports7080194 |

**Judo, zur Frage der Mehrfachzählung:** weder belegt noch ausgeschlossen. Zählt man nur die grösste Stichprobe je
Erstautor, bleiben 318 Personen mit 13,13 ± 2,20. Die 515 deshalb als «Summe von 34 Stichproben» bezeichnen. Der Bestand
sperrt die Quelle heute wegen der Personenzahl; ob diese Sperre fällt, entscheidet die Sitzung Referenzen. Die
Rückzugsprüfung der eingeschlossenen Studien ist unvollständig (nur Arbeiten mit DOI oder PubMed-Eintrag).

## Zahlenabgleich

130 Einträge der App aus 16 Quellen gegen die Originale gehalten: **kein Übertragungsfehler gefunden.** Den Median beim
T-Test und die zusammengerechneten Jiu-Jitsu-Werte haben wir nachgerechnet.

## Zwei statt drei Versuche

Der beste von zwei Versuchen liegt im Schnitt um 0,28 typische Messfehler unter dem besten von drei, meist etwa ein
Zehntel der Streuung in der Gruppe. Das ist eine **eigene Rechnung** mit angenommenen Messfehlern und normalverteilten,
unabhängigen Versuchen. Veröffentlicht ist nur der Faktor bei der Griffkraft: 1,020 (Zusatztabelle 3C zu
10.1016/j.jshs.2024.101014). Ein Hinweis genügt; still umrechnen darf die App nicht. **Ein** Versuch gegen drei oder
Mittelwert gegen Bestwert bleibt ein Trennungsgrund.

## Fragen an den Betreiber, gebündelt

1. **Varianten «im Armeetest»** für `hand_release_push_up` (zuerst nur Frauen), `sprint_drag_carry` und `run_2_mile`,
   Vergleich nur dort? Empfehlung: ja, beim Lauf mit dem Zusatz «US-Heer, 1988».
2. **Abweichende Ausführung als wählbare Variante** für `side_plank_endurance`, `shuttle_4x10m`,
   `isometric_mid_thigh_pull` und `ckcuest`? Empfehlung: ja, alte Messungen bleiben so vergleichbar.
3. **Anleitung ändern** bei `taaa_test` (Tritte statt Punkte), `plank_hold` (jeder Formfehler zählt), `strength_10rm`
   (Suchweg festlegen) und `multiple_jump_test` (drei Sätze)? Empfehlung: ja; bis dahin bei den drei letzten, die heute
   einen Vergleich zeigen, die Abweichung sichtbar nennen oder den Vergleich ausblenden.
4. **Körperliche Reife** erheben, um die Sprintwerte zu nutzen? Empfehlung: vorerst nein, es ist ein einziger Klub.
5. **Quelle lässt eine Einzelheit offen** (`shuttle_5x5m`, `seated_med_ball_throw`, eine Quelle beim
   `standing_broad_jump`): genügt ein sichtbarer Hinweis? Empfehlung: ja.
6. **Zwei statt drei Versuche:** genügt ein Hinweis? Empfehlung: ja.

## Wo der dritte Prüfer entschied

- Gegen eine der beiden Lesungen: `hand_release_push_up`, `sprint_drag_carry`, `side_plank_endurance`, `ckcuest`,
  `taaa_test`, `t_test_agility`, `plank_hold`, `strength_10rm`, `special_judo_fitness_test`, `standing_broad_jump`
  (10.3389/fphys.2024.1502694).
- Gegen beide Lesungen: `deadlift_3rm_aft` (kann rein statt nicht oder Betreiber) und `standing_broad_jump`
  (10.3390/jcm15135176).

## Abgleich mit den Akten der Sitzung Referenzen

Verglichen erst nach den eigenen Lesungen, mit `welle2/varianten.md` und `welle2/gruppe-b.md`.

- **Übereinstimmung** bei den Armeetests samt Kreuzheben nur für Frauen, beim TAAA-Test und bei der Fussstellung im
  Seitstütz.
- **Illinois:** Die Akte vermerkt «gelesen: voll». Wir konnten das nicht bestätigen. Auch nach der Akte bliebe es eng:
  eine Feuerwehr, Männer und Frauen gemeinsam, Personenzahl ungeklärt. Das Urteil gilt, bis eine zweite Volltextlesung
  vorliegt.

## Grenzen

- Der Armeebericht ADA274547 wurde über eine Kopie im Internet Archive gelesen, weil die amtliche Seite 403 lieferte.
- Beim `ckcuest` kam eine Lesung nur an die Kurzfassung; der dritte Prüfer las das offene PDF des Verlags.
- Nicht gelesen: Zusatzdatei zu 10.3389/fphys.2024.1502694, Tabellen des Vorabdrucks zu `jjapt` (nur Bilder), Rohdaten
  zu 10.7717/peerj.5937, erste CAPL-Fassung zum Unterarmstütz, heutige Pausenvorgabe des Armeetests.
- Bei der Übersicht zur Griffkraft (10.1016/j.jshs.2024.101014) liessen sich 75 von 162 eingeschlossenen Studien nicht
  auf Rückzug prüfen; bei vier weiteren gibt es Korrekturen, die wir nicht gelesen haben.

## Namensnennung zu den genannten Zahlen

Smith u. a. 2023 (10.1371/journal.pone.0283566, CC0); Petrič u. a. 2022 (10.7717/peerj.14469, CC BY 4.0, Quartile daraus
gerechnet); Teixeira u. a. 2022 (10.1590/s1980-657420220009921, CC BY 4.0); Taati u. a. 2022
(10.1371/journal.pone.0264910, CC BY 4.0, Kennwerte aus den Rohdaten gerechnet); Sterkowicz-Przybycień u. a. 2019
(10.3390/sports7080194, CC BY 4.0, Streuung neu gerechnet); Tomkinson u. a. 2025 (10.1016/j.jshs.2024.101014,
CC BY 4.0).
