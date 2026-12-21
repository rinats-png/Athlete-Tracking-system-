# Paket Q: Quellenprüfung und Abschlusskontrolle

Stand: 21.12.2026. Branch: `research/kydon-marktanalyse-m1`, Basis 710e765.
Ergebnis: `docs/marktanalyse/m1/quellenverzeichnis.csv` (399 eindeutige Quellen aus 537 Registerzeilen).

Methode: Alle 14 Quellenregister (`quellen/*.csv`) wurden mit einem Skript eingelesen, geprüft und konsolidiert. Es wurde nichts extern abgerufen; die Originale wurden nicht erneut geöffnet. Die Zahlenprüfung ist mechanisch (Textsuche nach Zahlen mit Einheit und nach Quellen-IDs in derselben Zeile) und zeigt Verdachtsfälle. Sie ist keine inhaltliche Gegenprüfung jeder Zahl.

Paketdateien (`paket/A.md` bis `M.md`) wurden nicht verändert. Die Markierung unbelegter Zahlen steht in diesem Bericht; die Korrektur im Text liegt bei den Paketautoren.

## 1. Kennzahlen der Register

| Kennzahl | Wert |
|---|---|
| Registerzeilen (14 Dateien) | 537 |
| davon eigene Quellen (A, B, C, D1, D2, E, F, G, H, J, K) | 366 |
| davon Verweise (I, L, M) | 171 |
| eindeutige Quellen nach Konsolidierung | 399 |
| Verweise, die einer eigenen Quelle zugeordnet wurden (über URL oder ID) | 138 |
| Verweise ohne Herkunftsquelle (in `quellenverzeichnis.csv` als eigene Zeile geführt) | 33 |

Verteilung der Vertrauensstufen in der konsolidierten Liste: A 101, B 29, C 124, D 105, E 22, U 18.

## 2. Befunde

### 2.1 Doppelungen

- **Gleiche Quelle, mehrere Einträge (Verweise).** Die Register I, L und M übernehmen Quellen aus A bis K mit derselben ID oder unter anderer ID. Das ist beabsichtigt, wird aber in der Konsolidierung nicht doppelt gezählt. Es betrifft 104 Quellen mit mehr als einem Registereintrag.
- **Gleiche URL unter verschiedenen IDs (8 Paare).** Ein Eintrag gilt als Dublette, wenn dieselbe Seite unter zwei IDs geführt wird. Die Paare sind: B10/B14 (WKO), B19/J09 (DOSB), D1-S29/J03 (TrainHeroic), D1-S34/F-S01 (Trustpilot Freeletics), H-S01/K09, H-S02/K10, H-S03/K11, H-S04/K12 (Apple, Google, Stripe). Die Paare H/K sind die auffälligsten: K übernimmt die H-Quellen vollständig.
- **Mehrere Seiten auf derselben Domain.** B10 und B14 zitieren dieselbe WKO-Seite für unterschiedliche Aussagen. Das ist keine Dublette der Aussage, aber die Quelle ist eine Sekundärquelle für beide Zahlen (siehe 2.5).
- **Gleicher Titel, verschiedene Quelle.** G-23 und G-24 haben denselben Titelbeginn („Reliability and Validity of My Jump 2 ..."). Sie wurden nicht verschmolzen, weil die URLs abweichen. Eine Sichtprüfung ist offen.

### 2.2 ID-Kollisionen

- **Paketpräfix fehlt in den Berichten.** D1 (S01–S49) und D2 (S01–S95) verwenden dieselben Nummern für unterschiedliche Quellen. H (S01–S11) und D1/D2 überschneiden sich ebenfalls. In den Berichten steht oft nur „S07“. Die Zuordnung ist nur über das Paket im Kontext eindeutig.
- **Konsolidierung.** Kollidierende Owner-IDs wurden mit Paketpräfix versehen (D1-S01, D2-S01, H-S01 usw.). Das betrifft 108 Quellen.
- **Empfehlung.** In den Berichten sollte künftig immer das Paketpräfix stehen („D2-S07“). Diese Umbenennung nehme ich nicht eigenmächtig in den Paketdateien vor.

### 2.3 Fehlende Abrufdaten

- A07 (Zenodo-Datensatz, „nicht abgerufen“) und H-S11 (Herstellerangaben ohne Abruf) haben kein Abrufdatum. Beide bleiben als „nicht abgerufen“ markiert.
- Das Abrufdatum war in 54 Zeilen als `21.12.2026` statt `2026-12-21` geschrieben. In der Konsolidierung auf ISO-Format vereinheitlicht. Drei Einträge enthielten einen Zusatz (z. B. „Vorbefund aus Paket H“); dieser steht im Befund-Feld.

### 2.4 Fehlende Veröffentlichungsdaten

- **127 von 399 Quellen (32 %)** haben kein Veröffentlichungsdatum („U“). Das betrifft vor allem Suchtreffer, Shop-Seiten und Trustpilot- und App-Store-Auszüge. Für Marktzahlen bedeutet das: Das Alter der Zahl ist nicht prüfbar. Diese Quellen sollten nicht als aktuelle Marktdaten gelten.

### 2.5 Formatfehler in den Registern

- **42 Zeilen** hatten unmaskierte Semikolons (vor allem E, F, H, J, K, M). Die Zusatzsemikolons stehen in Methodik und Einschränkung. Die Feldgrenze ist geschätzt; die Zeilen sind im Befund-Feld markiert. Die Register selbst wurden nicht korrigiert.
- **M.csv** verwendet Anführungszeichen, die Stufe enthält dort oft Text („intern (B-Stufen)“, „A (Herstellerangabe)“). Das wurde auf A–E bzw. U gekürzt.
- **Unbekannte Stufen:** 18 Quellen sind U (z. B. F-R01 bis F-R06, E-20, E-21, B04, B11, B35–B37, G-46, H-S06, H-S10, J14, I-S02).
- **Stufenkonflikte zwischen Registern:** 19 Quellen werden in mehreren Registern unterschiedlich eingestuft (z. B. A01 und A02 als A und D; B08, B10, B17, B22, B26, B36, B37; D1-S34; D2-S31; F-S02; G-17, G-39, G-41 bis G-43; H-S03; H-S10). Die konsolidierte Stufe folgt dem Herkunftsregister. Alle Abweichungen stehen in `stufe_roh`.
- **74 Quellen ohne http-URL.** Das sind Repo-Dateien (`docs/…`, `src/…`), interne Angaben und Verweise mit „U“. Sie sind keine externen Belege und sollten als Repo-Befund gelten.

### 2.6 Verweise ohne Herkunftsquelle (33)

- **14 Modellrechnungen (L-R01 bis L-R14).** Das sind Rechnungen aus Bevölkerungs- und Umsatzwerten, keine Quellen. Sie gehören als Stufe E geführt, mit Verweis auf die Eingangszahlen.
- **15 Paketverweise aus M** (R-DOKTRIN, R-ENTSCHEIDUNGEN usw. sowie „A“ bis „I“). Das sind Querverweise auf Dokumente im Repo, keine Marktquellen.
- **4 Einträge aus I** (I-S02, I-S04, I-S05, D2-Metric). Das sind interne oder unvollständige Verweise.

### 2.7 Widersprüche in den Berichten (nicht aufgelöst, nur benannt)

- **Kündigungsrate.** H rechnet mit 5 % je Monat. Quelle K07 (Airbridge) nennt 5,3 % durchschnittliche monatliche Abwanderung über alle Kategorien (Stufe D, nur Suchtreffer). K05 (RevenueCat) nennt für Health & Fitness monatlich 57 % Renewal (Stufe C, nur Suchtreffer, Definition ungeprüft). Renewal und Kündigung sind nicht dasselbe. Ob 57 % Verbleib bedeutet und welche Kündigung daraus folgt, ist mit den vorliegenden Daten nicht entscheidbar. **Keine Auswahl getroffen.**
- **CAC.** H rechnet mit rund 365 € (Realistisch). K leitet aus US-Apple-Ads-Werten grob 48 USD je zahlendem Nutzer ab (Stufe E, nur US, ohne Umrechnung). Der Faktor 7 bis 8 ist nicht erklärt. **Keine Auswahl getroffen.**

## 3. Zahlenprüfung (Berichte)

Mechanische Prüfung: Zeilen mit Zahl und Einheit (%, €, EUR, USD, Mio., Mrd., Tsd., Personen, Nutzer, Abo u. ä.), ohne Quellen-ID in derselben Zeile und ohne Annahmemarker (Annahme, Platzhalter, Hypothese, Modell, Szenario, Rechnung, Herleitung, E, U, nicht belegt).

| Paket | Zahlen gesamt | mit Quellen-ID | als Annahme markiert | ohne Beleg oder Markierung |
|---|---|---|---|---|
| A | 42 | 34 | 1 | 7 |
| B | 126 | 82 | 11 | 33 |
| C | 96 | 65 | 17 | 14 |
| D1 | 33 | 17 | 11 | 5 |
| D2 | 139 | 60 | 48 | 31 |
| E | 19 | 0 | 0 | 19 |
| F | 67 | 1 | 17 | 49 |
| G | 12 | 12 | 0 | 0 |
| H | 181 | 36 | 32 | 113 |
| I | 44 | 29 | 9 | 6 |
| J | 29 | 21 | 3 | 5 |
| K | 47 | 44 | 3 | 0 |
| L | 165 | 105 | 17 | 43 |
| M | 62 | 59 | 0 | 3 |
| **Summe** | **1.062** | **565** | **169** | **328** |

Einschränkungen der Prüfung:
- Es gibt Fehlalarme: Tabellenköpfe, Paketverweise („Paket H“) und Zeilen mit Stufenangaben werden teils gezählt.
- Stichproben zeigen die Ursachen: **E** nennt App-Store-Werte (Bewertungen, Preise) ohne Quellen-ID je Zeile; die Quelle ist nur die Datei E.csv bzw. `daten/E-appstore.csv`. **F** nennt Prozentwerte aus einer Stichprobe ohne Zeilen-ID. **H** enthält in den Tabellen Modellwerte (Szenarien, Zielwerte, Umsatz-Stufen), die als Modellausgabe und nicht als Quelle gelten müssen; die Kennzeichnung fehlt in den Tabellen.

Befund: Die größte offene Gruppe sind **Modellwerte in H (113)** und **Stichprobenwerte in F (49)**. In E fehlt die Zeilenzuordnung ganz (19). Die Pakete B, D2 und L haben jeweils 30 bis 45 Zahlen ohne erkennbare Zuordnung.

## 4. ChatGPT-Vergleichsanalyse: Prüfung der Quellen

Die Zahlen der ChatGPT-Analyse wurden mit Register und Repo abgeglichen. Keine Zahl wurde übernommen, ersetzt oder gemittelt. Ungedeckte Zahlen sind als U (keine Quelle) oder Annahme gekennzeichnet.

| ChatGPT-Annahme | Im Register oder Repo? | Befund | Kennzeichnung |
|---|---|---|---|
| Pro 7,99 € monatlich | Nein. Repo-Tarif: Kydon Plus 49 €/Jahr, Pro 99 €/Jahr (H §1.5, M R-PREISE). 7,99 € nur als Konkurrenzpreis (D1, Fitbod 9,99 €). | Widerspricht dem Repo-Tarif | U |
| Pro 59,99 € jährlich | Nein. Repo: Pro 99 €/Jahr. 59,99 € nur bei StrongLifts (D1, E). | Widerspricht dem Repo-Tarif | U |
| Coach 19 € netto monatlich | Nein. Repo: Coach Start 149 €, Team 349 €/Jahr (H §1.1). 19 € nur Konkurrenz (TrueCoach ab 19,99 €, Everfit ab 19 €; C/D). | Nicht übertragbar | U |
| Werblicher CAC 60 € | Nein. H: CAC rund 365 €. K: grob 48 USD (E). | Widerspruch zu H und K | U |
| Kundenwert nach variablen Kosten 46,46 € | Nein. H: LTV rund 90 € (undiskontiert). | Keine Herleitung auffindbar | U |
| 3 € je werblicher Registrierung | Nein. | Keine Quelle | U |
| 5 % Kaufquote aller Registrierungen | Nein. H nennt Konversion nur als Sensitivität (1 % bis 7 %). Trial-zu-Zahler: 37,7 % (K04, C), 35 % (K06, D). Anderer Begriff. | Keine Quelle für Kaufquote | U |
| 300 organische Registrierungen im ersten Monat | Nein. | Keine Quelle | U |
| 500 EUR Marketing monatlich | Nein. H: 2.500 €/Monat (Realistisch) als Annahme. | Annahme, abweichend | Annahme |
| 4 % monatliches Wachstum | Nein. B: Mitgliederwachstum DE +3,6 % (2024), +5,6 % (2025), jährlich, Studios, nicht App-Nutzer. | Anderer Bezug | U |
| 40 % Jahresabos | Nein. H: 50 % Jahresabo-Anteil (E). B: 40 % ist der Anteil der Sport-App-Nutzer (B23), nicht Jahresabos. | Verwechselt | U |
| 15 % monatliche Kündigung bei Monatsabos | Nein. K07: 5,3 % (D, kategorieübergreifend). K05: 57 % monatliche Renewal (C, ungeklärt). H: 5 %. | Nicht gedeckt; Widerspruch offen | U |
| 35 % Verlängerung bei Jahresabos | Nein. K06: Erstverlängerung 30,3 % (D, Suchzusammenfassung). K05: jährlich 25 % (C, Snippet). H: 35 % ist die aktive Quote, nicht Verlängerung. | Nächster Wert 25 bis 30 %, nicht geprüft | U |
| Jahr-5-Ergebnisse (23.352 €, 44.603 €) und Zahlerzahlen | Nein. ChatGPT-Modellausgaben. | Nicht reproduziert | U |

Ergebnis: Von 13 ChatGPT-Annahmen ist keine durch eine Quelle im Register gedeckt. Eine Annahme (500 €) ist als Annahme markiert. Der Basisfall in ChatGPT (Preise, CAC, Kundenwert) widerspricht dem Repo-Stand und den Registern in mehreren Punkten.

## 5. Zahlen aus H (Finanzmodell), ohne Quelle

Die folgenden Modellannahmen aus H sind nicht belegt und bleiben als Annahme (E) gekennzeichnet:

- Kündigung 5 % je Monat (Widerspruch zu K05, siehe 2.7).
- CAC rund 365 € (Widerspruch zu K, siehe 2.7).
- Jahresabo-Anteil 50 %.
- Marketing 2.500 €/Monat (Realistisch) und die Szenarienwerte.
- Fixkosten 790 €/Monat (Platzhalter), Einmalkosten 1.613 € (Platzhalter für Apple und Google).
- Konversion und Anmeldezahlen (nicht gemessen, H §5).

## 6. Statusänderungen in dieser Runde

Siehe `docs/marktanalyse/m1/STATUS.md`. Kurz: Die Statusdatei führte I bis Q als ausstehend und A bis H als laufend. Der Stand ist jetzt: Berichte A bis M vorhanden, Paket Q in Bearbeitung (dieser Bericht), Paket N im Plan (`paket/N-plan.md`).

## 7. Offene Punkte

1. **Definition der 22 Auswertungen (01–22)** ist im Repo nicht festgelegt. N-plan enthält einen Vorschlag; die Liste braucht eine Bestätigung.
2. **Renewal und Kündigung (K05, K07):** Definitionen bei den Originalquellen prüfen, ohne Auswahl.
3. **CAC-Herleitung (H, K):** Umrechnung und Basis klären.
4. **ID-Präfixe:** Berichte auf Paketpräfix (D1-S, D2-S, H-S) umstellen.
5. **Veröffentlichungsdaten:** 127 Quellen ohne Datum; bei Marktzahlen als U behandeln oder nachprüfen.
6. **Zahlenmarkierung in H (113) und F (49):** Modellwerte und Stichprobenwerte kennzeichnen.
7. **ChatGPT-Annahmen:** nicht übernommen; Gegenprüfung nur über belastbare Originale möglich.
8. **Abweichung docs/offen.md:** Auf dem Research-Branch enthält `docs/offen.md` keinen Abschnitt zur Marktanalyse. Der Auftrag nannte einen solchen Abschnitt; er wurde nicht geändert.
