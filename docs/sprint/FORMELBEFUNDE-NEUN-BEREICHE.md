# Eigene Nachrechnung der neun Bereiche, vor dem externen Abgleich

Stand 23.12.2026, geprüft am unveränderten Code von `cloud/integration` (Commit `7bfa4c20`).
Diese Liste ist entstanden und gesichert worden, **bevor** das externe Paket gelesen wurde. Über dessen Inhalt sagt sie nichts.

Vorgehen: Formel aus der Quelle hergeleitet, von Hand nachgerechnet, dann dieselbe Eingabe durch den Code geschickt und, wo angegeben, im Browser (Telefonformat, deutscher Text) erfasst und gespeichert.
Geprüft hat eine KI-Sitzung. Das ist keine fachliche Freigabe und keine Abnahme. Eine Gegenprüfung durch eine andere Sitzung steht aus.

Schwere: **hoch** = eine falsche Zahl oder ein falscher Vergleich wird als Ergebnis gezeigt · **mittel** = falsch nur bei widersprüchlicher oder ungewöhnlicher Eingabe · **leicht** = Darstellung oder fehlender Hinweis.

## Übersicht

| Nr. | Bereich | Eingabe | Erwartet | Angezeigt | Datei | Schwere | Bekannt? |
|---|---|---|---|---|---|---|---|
| E-1a | Schwimmschwelle | 400 m 5:50, 200 m 3:20 | keine Zahl | 75 s/100 m | `testCatalogExtended.ts:61` | mittel | bekannt (M-B25), auf `cloud/s-korrektur-mathe` behoben |
| E-1b | Schwimmschwelle | 400 m 8:00, 200 m 2:00 | keine Zahl | 180 s/100 m | `testCatalogExtended.ts:61` | mittel | **neu** |
| E-2 | Seitensymmetrie | links 0, rechts 0 | nicht bestimmbar | Seitenunterschied 0,00 | `testCatalogFieldV2.ts:71` | mittel | **neu** (B-44a führte 0/0 als geprüft) |
| E-3a | Kraft-Geschwindigkeit | 80 kg, 35 cm Weg; 35 cm ohne Last, 34,5 cm mit 5 kg | Wert mit Vorbehalt | F0 169,91 N/kg, Pmax 63 W/kg, kein Hinweis | `testCatalogFieldV2.ts:656` | hoch | **neu** |
| E-3b | Kraft-Geschwindigkeit | 28 cm mit 20 kg, 30 cm mit 40 kg | keine Zahl | Pmax 30 W/kg, kein Hinweis | `testCatalogFieldV2.ts:656` | mittel | **neu** |
| E-4 | Grappling-Zirkel | 5 Runden, 30 angefangene Wdh. | Eingabe abgelehnt (höchstens 2) | 45 Wiederholungen gesamt | `testCatalogDocument.ts:151` | mittel | **neu** |
| E-5a | 1RM-Warnung | 25 Klimmzüge | keine 1RM-Meldung | Regel meldet eine, der Bildschirm zeigt sie nicht | `validation.ts:78` | leicht | **neu**; M-A04 betraf nur `dataQuality.ts` |
| E-5b | Warnungen am Feld | jede Warnung, die an einem Feld hängt | Hinweis sichtbar | nichts | `NumberField.tsx:42`, `DurationField.tsx:28` | mittel | **neu** |
| E-6a | Koppeltest | «Zeit» 25:00 (gemeint: Lauf), Rad 20 min, 5 km | 5:00 min/km oder Rückfrage | 1:00 min/km | `testCatalogSportSpecific.ts:708` | hoch | **neu** |
| E-6b | Koppeltest | Zeit 25:00, Rad 40 min | Eingabe abgelehnt | gespeichert, Pace fehlt ohne Grund | `testCatalogSportSpecific.ts:712` | mittel | **neu** |
| E-7a | Ringer-Testprotokoll | SWFT 8+7+6 Würfe, Puls 150 → 180 | Hinweis auf vertauschte Pulswerte | Index 15,71, kein Hinweis | `testCatalogDocument.ts:36` | leicht | **neu** |
| E-7b | Ringer-Testprotokoll | derselbe Index | 15,71 | «16 Index» als Hauptwert, 15,71 darunter | `format.ts:145` | leicht | **neu** |
| E-8 | HYROX-Wechselzeiten | gleiche Läufe und Stationen, einmal ohne, einmal mit 6:00 Roxzone | nicht vergleichbar | «-8,3 % · +6:00» gegenüber der letzten Messung | `protocolMatch.ts:32` | hoch | als Auflage benannt (`B06-messfehler.md:114`, `:225`, `varianten.md:182`), im Code offen |
| E-9 | Herzfrequenzerholung | Ende 140, nach 60 s 180 | Hinweis auf vertauschte Werte | «—», kein auswertbarer Wert, kein Grund | `testCatalogProgram.ts:146` | leicht | **neu** |

## Herleitung und Randwerte je Bereich

### 1 Kritische Schwimmgeschwindigkeit

Modell: Strecke = CS · Zeit + D′. Aus zwei Strecken folgt CS = (400 − 200) / (t400 − t200), je 100 m also (t400 − t200) / 2.
Quelle: Dekerle 2002, [10.1055/s-2002-20125](https://doi.org/10.1055/s-2002-20125) (Kurzfassung); Scott 2024, [10.5114/jhk/170882](https://doi.org/10.5114/jhk/170882) (Volltext).
Kontrolle an der Quelle: Kraul, Durchgang 1, 265,44 s und 124,24 s ergeben 1,416 m/s; dort steht 1,42 ± 0,06.

- Die Formel im Code stimmt.
- Untere Grenze: t400 < 2 · t200 bedeutet D′ < 0. Das verletzt das Modell (E-1a).
- Obere Grenze: 480 s und 120 s ergeben D′ = 133 m. In Scott 2024 liegen die Mittel für D′ zwischen 15 und 32 m. Eine der beiden Strecken war nicht maximal (E-1b). Der Lauftest hat dafür bereits eine Schranke (`CS_MIN_SHARE_OF_LONGEST = 0,7`, Festlegung von KYDON), der Schwimmtest nicht. Übertragen erlaubt sie D′ bis 120 m, ist also grosszügig.
- Kein Fehler, aber zu wissen: Zwei Strecken bis 400 m überschätzen die Schwelle eher (di Prampero 2008, [10.1007/s00421-007-0569-6](https://doi.org/10.1007/s00421-007-0569-6)). Die Quelle schwamm an getrennten Tagen, die App in einer Einheit.

### 2 Seitensymmetrie bei Nullwerten

Seitenunterschied = |links − rechts| / stärkere Seite. Bei 0/0 ist der Quotient nicht definiert; «0 %» behauptet eine gemessene Gleichheit.
Das folgt aus der Rechnung, eine Quelle ist dafür nicht nötig.

- 0 gegen 1 ergibt 100 %, 8 gegen 10 ergibt 20 %: richtig. Bei sehr kleinen Zahlen ist der Prozentwert wenig aussagekräftig.
- Erreichbar im Formular bei `pistol_squat_test` und `single_leg_hamstring_bridge`. Beim `copenhagen_adductor_hold` nimmt das Zeitfeld 0:00 nicht an («Pflichtfeld»); der Rechenweg ist derselbe.
- Alle übrigen Seitentests verlangen Werte über 0.

### 3 Kraft-Geschwindigkeits-Profil

Herleitung: Arbeit über den Abdruckweg (F − m·g)·hpo = m·g·h, also F = m·g·(h/hpo + 1). Mittlere Geschwindigkeit = halbe Abfluggeschwindigkeit = √(g·h/2). Gerade durch die Punkte, Pmax = F0 · v0 / 4.
Quelle: Samozino 2008, [10.1016/j.jbiomech.2008.07.028](https://doi.org/10.1016/j.jbiomech.2008.07.028) (Kurzfassung); Samozino 2014, [10.1055/s-0033-1354382](https://doi.org/10.1055/s-0033-1354382) (Kurzfassung).

- Die Formel im Code stimmt. Beispiel 80 kg, Weg 35 cm, 35 cm ohne und 22 cm mit 40 kg: F0 40,6 N/kg, v0 2,54 m/s, Pmax 25,7 W/kg.
- E-3a: Liegen die Lasten eng beieinander, bestimmt der Ablesefehler die Steigung. Zum Beispielprofil (F0 40,6, Pmax 25,7) gehören bei 5 kg rund 33 cm; mit 33,5 cm rechnet die App F0 55,6 und Pmax 28,1, mit 34 cm F0 84,1 und Pmax 35,9, mit 34,5 cm F0 169,9 und Pmax 62,9. García-Ramos 2021, [10.1080/14763141.2018.1545044](https://doi.org/10.1080/14763141.2018.1545044) (Kurzfassung): Verlässlichkeit und Gültigkeit nehmen ab, je näher die Lasten beieinander liegen; die kleinste dort geprüfte Last war 17 kg. Einen Mindestabstand nennt die Kurzfassung nicht. Die Anleitung der App nennt als Beispiel 25 % und 50 % der Körpermasse, prüft das aber nicht.
- E-3b: Mit mehr Last höher zu springen heisst, dass ein Sprung nicht maximal war. Bei zwei Punkten lehnt der Code das ab (Steigung nicht negativ), bei dreien nicht.

### 4 Grappling-Zirkel

Festlegung der App, keine Quelle: eine Runde = Wurf, Positionswechsel, Aufstehen, also drei Elemente. Gesamt = Runden · 3 + angefangene.

- Die Formel stimmt. Nach zwei angefangenen Elementen beginnt mit dem dritten die nächste Runde; das Feld erlaubt aber 30 (E-4).
- Kein Fehler: Der Hauptwert zählt nur volle Runden (so steht es in der Anleitung), 6 Runden + 2 und 6 Runden + 0 sind dort gleich. Die Gesamtzahl daneben zeigt den Unterschied.
- `cindy_20min_amrap` hat 30 Wiederholungen je Runde und die Grenze 29: richtig.

### 5 Falsche 1RM-Warnungen

Die Regel gehört nur zu Tests, die aus Last und Wiederholungen ein 1RM rechnen. Bei Klimmzügen ist die Zahl selbst das Ergebnis.

- `validation.ts` meldet bei jedem Feld `reps` über 10. Bei echten 1RM-Tests ist 10 bereits die Obergrenze, dort steht ein Fehler. Die Regel trifft also praktisch nur Tests, für die sie nicht gilt (E-5a).
- **Berichtigung meiner ersten Annahme:** Auf dem Bildschirm erscheint die Meldung nicht. Der Grund ist ein eigener Mangel: Zahlen- und Zeitfelder zeigen nur Fehler, nie Warnungen (E-5b). Damit bleiben auch die berechtigten Warnungen `carryMismatch` (Tragetest der Feuerwehr) und `rsiMismatch` (Mehrfachsprünge) bei der Eingabe unsichtbar.
- Beide Punkte gehören zusammen behoben: Würde nur E-5b behoben, erschiene die falsche 1RM-Warnung bei Klimmzügen.
- Der deutsche Text sagt «Ab 10», die Regel gilt über 10; die anderen Sprachen schreiben «über».

### 6 Koppeltest Rad und Lauf

Festlegung der App: Pace = (Gesamtzeit − Radzeit) / Laufstrecke. Die Formel ist in sich richtig.

- E-6a: Das Feld heisst «Zeit», die Kurzbeschreibung sagt «Laufzeit unmittelbar nach definierter Radbelastung». Wer danach die Laufzeit einträgt, bekommt eine viel zu schnelle Pace. Sie geht in die Ermüdungsresistenz ein (`durability.ts`, frische 5-km-Pace gegen Koppel-Pace).
- E-6b: Ist die Radzeit so lang wie die Gesamtzeit oder länger, fehlt die Pace ohne Meldung.
- Zu wissen: Die Wechselzeit steckt in der Pace, weil sie nicht getrennt erfasst wird. Verglichen wird nur bei gleicher Radzeit und Strecke (`CONDITION_FIELDS`), das ist richtig.

### 7 Ringer-Testprotokolle

SWFT: 3 × 30 s mit je 20 s Pause, Index = (Puls am Ende + Puls nach 1 min) / Würfe.
Quelle: Marković 2022, [10.2478/hukin-2022-0069](https://doi.org/10.2478/hukin-2022-0069) (Volltext). Zeitraster und Formel im Code stimmen.

- Null Würfe: kein Index, richtig.
- E-7a: Ein höherer Puls nach einer Minute Pause deutet auf vertauschte Felder. Der Index ändert sich dadurch nicht (Summe), der gespeicherte Verlauf schon.
- E-7b: Der Hauptwert wird ab 10 auf ganze Zahlen gerundet. Die Quelle führt den Index auf eine Stelle; ihre Gruppenmittel sind 10,88, 12,43 und 15,40. Gilt ebenso für den SJFT.
- Schon bekannt: Die Quelle lässt eine Wurfpuppe werfen, die App einen Partner; der Fremdvergleich ist deshalb gesperrt. JJAPT: 5 × 1 min mit 45 s Pause in der Quelle, 3 min in der App (`abgleich-zweitrecherche-b.md:115`).
- Der SWPT aus derselben Quelle (2 × 3 min) ist in der App nicht als eigener Test angelegt.

### 8 HYROX-Wechselzeiten

Gesamtzeit = Läufe + Stationen + Roxzone, wenn sie erfasst ist. Die Summe stimmt.

- E-8: Die Roxzone ist freiwillig. Mit und ohne sie sind es zwei verschieden definierte Gesamtzeiten, verglichen werden sie trotzdem. Im Browser belegt: 1:12:00 gegen 1:18:00 bei identischen Läufen und Stationen, «-8,3 %».
- Läufe, Stationen und Laufabfall sind davon nicht betroffen; sie dürfen weiter verglichen werden.
- Der Anteil einer Station an der Gesamtzeit hängt ebenfalls davon ab, ob die Roxzone im Nenner steht.

### 9 Herzfrequenzerholung

Rückgang = Puls am Belastungsende − Puls nach 60 s.
Quelle: Cole 1999, [10.1056/NEJM199910283411804](https://doi.org/10.1056/NEJM199910283411804) (Kurzfassung). Dort Spitzenpuls minus Puls nach einer Minute.

- 180 → 140 ergibt 40, 180 → 180 ergibt 0: richtig.
- E-9: Steigt der Puls, gibt es keinen Wert und keine Erklärung.
- Richtig so: Die App nennt keinen Grenzwert. Die 12 Schläge aus Cole 1999 beziehen sich auf Sterblichkeit in einer klinischen Gruppe und gehören nicht in die Leistungsdiagnostik.

## Was nicht geprüft wurde

- Volltexte von Samozino 2008 und 2014, García-Ramos 2021, Dekerle 2002, di Prampero 2008 und Cole 1999: nur Kurzfassungen gelesen.
- Gruppen- und Kiosk-Erfassung im Browser; dort gilt dieselbe Prüffunktion.
- Wie oft solche Eingaben in echten Beständen vorkommen.

Literaturangaben: Suche und Kurzfassungen über PubMed.

---

# Nachtrag: Behebung (nach der Sicherung der Liste, ohne Kenntnis des externen Pakets)

Die Liste oben ist der gesicherte Stand und bleibt unverändert. Grundlage der Behebung: `cloud/s-korrektur-mathe` (`e2e98d18`) und `cloud/s-korrektur-register`, beide in `cloud/b-formelabgleich` eingemischt.
Prüffälle: `tests/formelabgleich.spec.ts` und `tests/gruppen-pflichtangaben.spec.ts`. Vor der Behebung waren sie rot, danach grün; Ausnahmen sind Kontrollfälle, die Richtiges festhalten.
**Nichts davon ist abgenommen.** Die Gegenprüfung durch eine andere Sitzung steht aus.

| Nr. | Behebung |
|---|---|
| E-1b | Keine Zahl, wenn CS unter 0,7 des 400-m-Tempos liegt; Grund am Feld und am Ergebnis. 0,7 ist die vorhandene vorläufige KYDON-Schranke des Lauftests, keine Quelle |
| E-2 | Kein Seitenunterschied bei 0/0 |
| E-3a | Hinweis und «mit Vorbehalt», wenn die grösste Zusatzlast kleiner ist als in der Anleitung vorgeschlagen (25 % der Körpermasse). Der Wert bleibt stehen, weil die Quellen keine Grenze nennen |
| E-3b | Kein Profil, wenn mit mehr Last gleich hoch oder höher gesprungen wurde. Bei doppelter Last zählt der beste Sprung, wie in der Anleitung |
| E-4 | Höchstens 2 angefangene Wiederholungen |
| E-5a | 1RM-Warnung nur bei Tests, die ein 1RM rechnen; deutscher Text «Über 10» |
| E-5b | Hinweise stehen jetzt am Feld, ohne Fehlerfarbe und ohne Sperre: beim Erfassen, Korrigieren und im Gruppentest |
| E-6 | Feld heisst «Gesamtzeit (Rad und Lauf)», Kurztext nennt sie. Bleibt keine mögliche Laufzeit (unter 2:00 min je km), gibt es kein Tempo, einen Hinweis und «mit Vorbehalt». Speichern bleibt möglich |
| E-7a, E-9 | Hinweis «Sind die beiden Werte vertauscht?» |
| E-7b | Index mit einer Nachkommastelle |
| E-8 | Mit und ohne Roxzone sind zwei Reihen, auch in der Gruppe. Läufe, Stationen und Ermüdungsresistenz bleiben eine Reihe. Fehlt die Angabe oder steht 0:00, gilt sie als unbekannt; umgerechnet wird nichts |

Vor dem Einschalten der Feldhinweise (E-5b) durchgesehen: Es gab drei. `carryMismatch` und `rsiMismatch` beschreiben einen Widerspruch zwischen den eingetragenen Zahlen und der gewählten Durchführung und bleiben. `repsUnreliable` war falsch zugeordnet (E-5a).

## Beim Nachholen im Browser gefunden

**E-10 Gruppentest ohne Pflichtangaben · hoch · neu.** Steht der Hauptwert selbst im Formular, fragte der Gruppentest nur ihn ab. Bei 23 Tests fehlten dadurch Pflichtangaben, bei 18 davon solche, die eine Messung erst vergleichbar machen: Last (Schlitten, Tragetest, Marsch, Wall Balls …), Strecke, Bahnlänge, Höhe, Radzeit.
Folge: Schlitten mit 50 kg und mit 100 kg galten als dieselbe Messung.
Behoben in `GroupTestScreen.tsx` (`rawFieldsOf`): Alle Pflichtfelder werden abgefragt, unvollständige Zeilen sperren das Speichern wie schon bei errechneten Hauptwerten. Tests mit nur einem Pflichtwert bleiben eine Zeile je Person.

Kiosk: Er bietet keinen der betroffenen Tests an, weil er nur Tests mit einem einzigen Pflichtwert zulässt (`kioskSupported`). Das hält ein Prüffall fest.

## Nach der Gegenprüfung berichtigt

Die Sitzung Wissenschaft 1 hat den Stand `ef773cea` gegengeprüft. Drei Befunde galten auf `020410ed` noch. Je Befund gibt es Prüffälle, die dort rot sind.

| Befund | Berichtigung |
|---|---|
| Sprungprofil: Die Warnung hing nur an der Last. 80 kg, 35 cm ohne Last und 34 cm mit 40 kg ergaben 226,8 W/kg als «Belastbar» | Das Profil gilt immer als «mit Vorbehalt», mit Begründung: Für zwei oder drei Lasten ist kein passender Messfehler veröffentlicht. Eine Grenze für den Höhenunterschied steht deshalb nicht da. Unterscheiden sich erster und letzter Sprung nur um den Eingabeschritt des Felds (0,5 cm), gibt es kein Profil, weil das schon durch Runden entsteht. Das ist eine Folge der Eingabe, keine Messgenauigkeit |
| Koppeltest: Eine unmögliche Gesamtzeit wurde Bestleistung (25:00, danach 35:00 als «−40,0 %») | Solche Ergebnisse bleiben sichtbar, werden aber mit nichts verglichen: keine Bestleistung, kein Bezug, kein Rang (`incomparableReason` in `protocolMatch.ts`) |
| Ergebnis ohne Pflichtangabe: Es hiess «Ausgangswert», mit dem alles Spätere verglichen werde. War es das jüngste, fielen die vergleichbaren aus der Kurve | Statt «Ausgangswert» steht der Grund da. Bezug für Kurve, Bestwert, Fragen, Jahresrückblick, Schwerpunkte und Sportprofil ist die jüngste vergleichbare Messung |

Zweite Runde, Gegenprüfung von `7f1447cd`:

| Befund | Berichtigung |
|---|---|
| Sprungprofil: Der Vorbehalt stand nur auf der Ergebnisseite. 25 cm, danach 34 cm mit 40 kg galten als «+704,4 %», «Neue Bestleistung» und erreichtes Ziel | Das Profil zählt jetzt zu den Ergebnissen, die mit nichts verglichen werden (`incomparableReason`). Der Wert bleibt mit Vorbehalt sichtbar, aber ohne Veränderung, Bestleistung, Ziel, Rang und Urteil. «Mit Vorbehalt, kein Vergleich» steht überall neben dem Wert, auch bei unmöglicher Gesamtzeit; fehlt eine Pflichtangabe, steht dort «Unvollständig, kein Vergleich» (`resultMark`). Verlauf, Ergebnis, Testdetail, Ziel und «Fragen an KYDON» nennen denselben Grund und versprechen keinen Vergleich mit dir selbst |
| Ziel: Nur unvergleichbare Messungen meldeten «erreicht» | Ziel und Zielprüfung rechnen nur mit vergleichbaren Messungen |
| Tragetest nach fester Vorschrift: ohne Last und mit 36 kg galten als zwei Protokolle | Beides ist dieselbe Messung, ebenso 18 kg je Hand und die Strecke. Widersprechende Zahlen bleiben eine andere |
| Zuordnungsmatrix: Der Stand «abweichend» war bei vielen Wegen veraltet | Das Skript bestimmt ihn jetzt aus den Prüffällen: 32 behoben, 4 weiter abweichend (B-05, B-58, C-14b, C-25) |

## Was offen bleibt

- **Alte Ergebnisse mit falscher Kennzahl** (Lauftempo im Koppeltest, «0 %» bei 0/0): Sie werden beim Lesen neu abgeleitet, der Bestand bleibt unverändert. Das baut die Sitzung Korrekturen auf `cloud/s-korrektur-3`; auf diesem Zweig ist es nicht enthalten.
- **Alte Gruppenergebnisse ohne Pflichtvorgabe** (Last, Bahnlänge, Radzeit …) gelten als unbekannt (`incomparableReason` in `protocolMatch.ts`): sichtbar, aber ohne Vergleich, Bestleistung, Einordnung, Profilachse, Rang und Gruppenmedian. Die Angabe lässt sich unter «Wert korrigieren» nachtragen. Prüffälle: `tests/fehlende-vorgabe.spec.ts`. Vorläufige Fassung bis zur Entscheidung des Betreibers.
- **Freiwillige Strecke** bei Tragetest, Schlitten, Treppe und Marsch: Das Feld ist kein Pflichtfeld. Ergebnisse ohne Strecke werden nur untereinander verglichen, nie mit solchen mit Strecke, und tragen den Hinweis «Strecke nicht angegeben» (Ergebnis, Gruppenvergleich, Gruppentest, Testtagbericht). Beim Tragetest nach fester Vorschrift (2 × 18 kg, 4 × 22,86 m) nennt die Variante Last und Strecke schon; dort fehlt nichts.
- Die Schranke 0,7 (E-1b) und die Schwelle für den Lasthinweis (E-3a) sind nicht wissenschaftlich belegt.
- **Sprungprofil:** Der Wert ist sichtbar, wird aber nicht verglichen. Bei 34 statt 35 cm steht weiterhin 226,8 W/kg da, mit Vorbehalt. Ein Vergleich oder eine Plausibilitätsgrenze braucht eine Quelle und eine Entscheidung des Betreibers.
