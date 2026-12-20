# Quellenprüfung

Stand 2026-12-20, R12.15. Was an den Quellen der Methodenregeln, des
Übungskatalogs und der Seed-Tests geprüft wurde, was dabei falsch war und
was noch offen ist.

## Vorgehen

1. Jede DOI über doi.org und Crossref aufgelöst: Titel, Erstautor, Jahr,
   Zeitschrift, Band, Seiten gegen die Angabe im Repo verglichen.
2. Jede Arbeit in PubMed gesucht (E-utilities): PMID, Publikationstyp,
   Hinweis «Retracted Publication».
3. Wo eine Regel oder Übung eine Aussage auf die Quelle stützt
   (Prozentwerte, Häufigkeiten, Population): Abstract gelesen. **Volltexte
   wurden nicht gelesen**; alle in R12.15 neu eingetragenen Quellen tragen
   deshalb `fulltext_checked: false`.
4. Neue Quellen nur, wenn DOI, PubMed-Eintrag und Abstract zusammenpassen.
   Keine Quelle «aus dem Gedächtnis».

## Umfang

| Bestand | Anzahl | Ergebnis |
|---|---|---|
| DOIs in Übungskatalog und Seed (Stand Basis-Commit) | 56 | 4 existieren nicht (404), 3 führen zu fachfremden Arbeiten, Rest stimmt mit der Angabe überein |
| für neue Regelquellen geprüfte DOIs | 54 + 4 nachgereicht | alle bei Crossref vorhanden; eingetragen nur die passenden |
| eindeutige DOIs in den Methodenregeln nach R12.15 | 38 | alle 38 in PubMed gefunden |
| Rückzug (PubMed «Retracted Publication») | 1 | Quintana-Cepedal et al. 2025, PMID 40827942 (Link entfernt, K-70) |

## Gefundene Fehler und Korrekturen

| # | Ort | Fehler | Korrektur | Bogen |
|---|---|---|---|---|
| 1 | MR_K1, MR_K4, MR_L3, MR_TS7 | Buchheit & Laursen 2013: DOI `…0029-y` existiert nicht | `10.1007/s40279-013-0029-x`, PMID 23539308 | Seed 1–4 |
| 2 | MR_TS22 | Erstautor falsch angegeben | Silva Oliveira P (PMID 38717713) | Seed 5 |
| 3 | MR_TS1, MR_TS2, MR_TS3 | Rhea & Alderman 2004 trägt die konkrete Aussage nicht (nicht volumengleich bzw. kein Vergleich Block/undulierend) | Moesgaard 2022, Issurin 2010/2016 ergänzt | Seed 6, 25, 26 |
| 4 | MR_TS21 | Scott 2016 ist eine Monitoring-Übersicht, keine Studie zur RPE-Steuerung | Helms 2018, Zourdos 2016 ergänzt | Seed 27 |
| 5 | MR_TS13 / MR_TS15 | Evidenzhinweis zu Supersätzen stand bei Drop Sets | verschoben | Seed 22, 23 |
| 6 | MR_TS5 | Evidenzhinweis doppelt | entdoppelt | Seed 24 |
| 7 | EX_STR_BAR_001 | Seitz 2014: DOI existiert nicht | `10.1007/s40279-014-0227-1`, PMID 25059334 | K-65 |
| 8 | EX_STR_BAR_003 | Thiele 2020: DOI existiert nicht | `10.1080/02640414.2020.1745502`, PMID 32216524 | K-66 |
| 9 | EX_STR_BAR_009, EX_CORE_112 | Harøy 2019: DOI existiert nicht | `10.1136/bjsports-2017-098937`, PMID 29891614 | K-68, K-69 |
| 10 | EX_BW_034 | Kotarsky: DOI führte zu Sum et al. 2018 (Fragebogen) | Kotarsky 2018, PMID 29466268 | K-55 |
| 11 | EX_BW_042 | Nunes: DOI führte zu einem Kommentar über Blutflussrestriktion | Nunes 2024, Healthcare, PMID 39120165 | K-56 |
| 12 | EX_MOB_097/098/102 | Konrad: DOI führte zu einer Schlaganfallstudie | 098/102: Konrad 2024, PMID 37301370; 097 (akute Wirkung): Behm 2016 | K-62–K-64 |
| 13 | EX_BW_049, EX_CORE_107 | Rodríguez-Perea: Zeitschrift falsch (Healthcare statt Biol Sport) | Biol Sport, PMID 37867742 | K-57, K-58 |
| 14 | EX_SPD_091 | Autor falsch (Nimphius statt Carvajal-Espinoza) | Carvajal-Espinoza et al. 2025 | K-61 |
| 15 | EX_KB_078/079 | Link auf eine fachfremde Abschlussarbeit (Bibliothekswesen) | Falatic 2015, PMID 26102260 | K-59, K-60 |
| 16 | EX_STR_BAR_005 | PMID 28614062 existiert nicht | Kikuchi & Nakazato 2017, PMID 29541130 | K-67 |
| 17 | EX_CORE_112 | verlinkte Arbeit zurückgezogen | Link entfernt; ob die Einschränkung bleibt, entscheidet die Abnahme | K-70 |

Regressionsprüfungen: `tests/sportwissenschaft-r12.spec.ts` (Sperrliste
der falschen DOIs/PMIDs, Buchheit-DOI, Seed-Korrekturen angekommen,
Prüfstatus unverändert, neue Quellen in DOI-Form und `fulltext_checked:
false`, Übungsquellen).

## Nicht korrigiert, zur Entscheidung

| Ort | Befund | Bogen |
|---|---|---|
| EX_OLY_068, EX_OLY_070, EX_STR_BAR_008, EX_PLYO_052 | Label «García-Valverde et al.» verlinkt Crenshaw et al. 2024 (PMID 37640059); diese Meta-Analyse findet für olympisches Gewichtheben keinen grösseren Sprinteffekt. Aussage und Label passen nicht zur Quelle. | katalog-korrekturen.md, Abschnitt «Nicht korrigiert» |
| EX_STR_BAR_011 | Label «Morin et al.» verweist auf Alcaraz et al. 2018 | dort |
| EX_PLYO_061 | Sekundärzitat über eine Rumpf-Meta-Analyse | dort |
| EX_BW_035, EX_STR_BAR_006 | Link auf einen Anbieter-Blog statt einer Studie | dort |
| Seed-Tests (10) | Hopkins 2000 als Quelle für testspezifische Fehlerwerte, die dort nicht stehen | [M1](messgenauigkeit-belastung.md#m1) |
| 3-Minuten-Burpee-Test | «CV unter 3 %» ohne Quelle | [M2](messgenauigkeit-belastung.md#m2) |
| MR_H3, MR_TS5, MR_TS25 | keine tragende Quelle gefunden; Vorschlag je Bogen | [methodenregeln.md](methodenregeln.md) |

## Nicht nachprüfbare Angaben aus dem Seed

Der Seed markiert 23 Regelquellen und alle 10 Test-Fehlerquellen mit
`fulltext_checked: true`. Ohne Volltexte lässt sich das hier nicht
bestätigen. Bei den 10 Testquellen (Hopkins 2000) ist die Markierung
nachweislich zu weit: die Arbeit ist eine Methodenarbeit und enthält die
angezeigten Werte nicht (M1). Vorschlag: bei der Abnahme je Quelle
bestätigen oder auf `false` setzen; geändert wurde die Markierung in
R12.15 nicht, weil sie eine Aussage des Seed-Autors ist.
