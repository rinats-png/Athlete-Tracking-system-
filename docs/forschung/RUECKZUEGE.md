# Zurückgezogene und berichtigte Quellen

Stand 23.12.2026. Alle Kennungen aus `src/`, `content/`, `docs/`, `landing/`, `supabase/` und `wissenschaft/`, abgefragt bei PubMed, Crossref und Europe PMC. Maschinenliste mit allen Fundstellen:
[rueckzuege.json](rueckzuege.json). Maschinell geprüft und von KI gelesen, keine fachliche Freigabe. **An Werten der App wurde nichts geändert.**

**Ergebnis:** Kein Wert und kein Text der App stützt sich auf eine zurückgezogene Arbeit. Sechs zurückgezogene Arbeiten stehen in Forschungsunterlagen, drei davon nur als bereits erkannte Rückzüge (Zeile Metaanalyse Frauenfussball). Eine Übersicht, aus der
die App eine Zahl nennt, zitiert eine zurückgezogene Arbeit; in dieser Zahl steckt sie nicht.

## Umfang

| Geprüft | Zahl |
|---|---|
| Arbeiten in PubMed | 1355 |
| weitere DOI, nur bei Crossref | 185 |
| Übersichtsarbeiten mit Literaturliste, davon 41 in der App | 144 |
| darin zitierte Arbeiten | rund 7400 |
| DOI ohne Eintrag bei Crossref, meist Datensätze (Zenodo, Mendeley, OSF) | 186 |
| Quellen ohne PMID und DOI: App | 33 |
| Quellen ohne PMID und DOI: Forschungsregister | 223 |

## Rückzüge und Bedenken

| Quelle | Vermerk | Abhängige Stelle | Vorschlag |
|---|---|---|---|
| Quintana-Cepedal 2025, Copenhagen-Übung, [10.1111/sms.70119](https://doi.org/10.1111/sms.70119) | [Rückzug](https://doi.org/10.1111/sms.70287) | App: keine, der Link wurde schon entfernt (K-70). Sonst `docs/r12/abnahmemappe` und das Übungsregister in `content/library`, dessen Korrekturdatei den Link vor dem Bau entfernt | nichts zu tun |
| Beachtennis, Schulterbeweglichkeit 2025, [10.1186/s13018-025-05600-x](https://doi.org/10.1186/s13018-025-05600-x) | [Rückzug](https://doi.org/10.1186/s13018-025-06295-w) | `referenzdb/verzeichnis-bewegung.json` | Eintrag ausschliessen |
| Judo-Fallschule bei Älteren 2023, [10.1589/jpts.35.146](https://doi.org/10.1589/jpts.35.146) | [Rückzug](https://doi.org/10.1589/jpts.35.146r1) | Übungsvorschläge 12 und 13 (`referenzdb/UEBUNGEN-PRUEFUNG.md`, `uebungen/vorschlaege.json`), nicht in der App | Quelle streichen, Vorschläge neu belegen oder verwerfen |
| Fussballspielerinnen, Abstand zwischen Spielen 2023, [10.52082/jssm.2023.614](https://doi.org/10.52082/jssm.2023.614) | [Rückzug](https://doi.org/10.52082/jssm.2025.712) | nur über die nächste Zeile | siehe dort |
| Metaanalyse Frauenfussball 2025, [10.1007/s40279-025-02251-0](https://doi.org/10.1007/s40279-025-02251-0) | schliesst drei zurückgezogene Studien ein (PMID 38045739, 33919800, 38556845) | App: keine. Entscheid in `zweitlesung/entscheide.md`: Yo-Yo IR1, Sprint 20/30 m, Richtungswechsel und Sprung gesperrt, der Rest nur Fundstelle | Sperre beibehalten, auch nicht als Orientierung verwenden |
| Übersicht Ruheumsatz 2023, [10.1007/s40279-023-01896-z](https://doi.org/10.1007/s40279-023-01896-z) | zitiert Freire 2022, [zurückgezogen](https://doi.org/10.1249/MSS.0000000000003088) | `src/domain/nutrition.ts`, Text zur Genauigkeit des Grundumsatzes («rund die Hälfte innerhalb ±10 %») | Text bleibt: Die 52,17 % beruhen laut Tabelle 3 auf sechs anderen Studien. Die Freire-Formeln nie übernehmen |
| Foam Rolling und Dehnen 2024, [10.1016/j.jshs.2024.01.006](https://doi.org/10.1016/j.jshs.2024.01.006) | zitiert eine Arbeit mit [Bedenken der Redaktion](https://doi.org/10.1136/bjsports-2019-100886eoc1) (Rückenschmerz) | App: keine | nichts zu tun; ob sie eingeschlossen war, ist nicht geprüft |

## Griffkraft und Judo: die eingeschlossenen Studien

Von Hand nachgeprüft, weil die Literaturliste hier nicht reicht. **Kein Rückzug und kein Bedenken gefunden**, die Prüfung ist aber nicht vollständig möglich.

| Übersicht | Geprüft | Nicht prüfbar | Berichtigungen |
|---|---|---|---|
| Griffkraft sitzend, Tomkinson 2025, [10.1016/j.jshs.2024.101014](https://doi.org/10.1016/j.jshs.2024.101014) | Zusatzdatei mit 163 Quellen: 95 von 109 DOI bei PubMed oder Crossref geprüft; im Artikel 79 von 92 Angaben | 54 Quellen ohne DOI, überwiegend amtliche Berichte und Erhebungen (Japan, Korea, Macau, SHARE); 13 DOI von Datensätzen; 10.3390/sym13071142 ohne Antwort | vier eingeschlossene Arbeiten berichtigt (PMID 37883524, 37078755, 33945557, 18930962), Inhalt nicht gelesen |
| Griffkraft über das Leben, Dodds 2014, [10.1371/journal.pone.0113637](https://doi.org/10.1371/journal.pone.0113637) | 48 von 57 Angaben | 9 Angaben ohne Kennung | keine |
| Judo-Fitnesstest Männer 2019, [10.3390/sports7080194](https://doi.org/10.3390/sports7080194) | 27 von 65 Angaben | 38 ohne Kennung (polnische, portugiesische und Kongressbeiträge); auch die Titelsuche bei Crossref fand keine davon | keine |

Die Judo-Übersicht vergleicht in der App heute nicht (Mehrfachzählung nicht ausgeschlossen). Bevor diese Sperre fällt, gehören die 38 Angaben von Hand geprüft.

## Berichtigungen, die die App betreffen

| Quelle | Was berichtigt wurde | Folge für die App |
|---|---|---|
| Loe 2013, VO₂max, [10.1371/journal.pone.0064319](https://doi.org/10.1371/journal.pone.0064319) | In der PDF standen die Werte für 50–59 Jahre auch bei 20–29 | keine: alle 12 Gruppen (Mittel, Streuung, Personenzahl) stimmen mit der berichtigten Tabelle überein |
| Alcaraz 2018, Schlittenläufe, [10.1007/s40279-018-0947-8](https://doi.org/10.1007/s40279-018-0947-8) | 2680 m gelten für das ganze Programm, nicht je Woche | keine: die App nennt keine Strecke daraus |
| Hildebrandt 2015, [10.1007/s00167-015-3529-4](https://doi.org/10.1007/s00167-015-3529-4) | Einheit der Höhe in Tabelle 3 (cm) | keine: nur als Lücke genannt, keine Werte |
| Morton 2018, Eiweiss, [10.1136/bjsports-2017-097608](https://doi.org/10.1136/bjsports-2017-097608) | Interessenkonflikt eines Autors nachgetragen (Hersteller von Nahrungsergänzung) | keine Zahl betroffen. Beim Nennen der Quelle angeben |
| Lorenzetti 2018, Kniebeuge, [10.1186/s13102-018-0103-7](https://doi.org/10.1186/s13102-018-0103-7) | Vorzeichen in einem Satz | keine: in `biomech/sources.ts` schon vermerkt |
| Richtungswechsel und Agilität 2025, [10.1007/s42978-025-00333-z](https://doi.org/10.1007/s42978-025-00333-z) | Autorenliste | keine |
| ACSM Ernährung 2016, [10.1249/mss.0000000000000852](https://doi.org/10.1249/mss.0000000000000852) | **nicht lesbar** (Bezahlschranke) | dient 16 Regeln in `fuelRules.ts` als Beleg: Berichtigung beschaffen und lesen |
| IOC REDs 2023, [10.1136/bjsports-2023-106994](https://doi.org/10.1136/bjsports-2023-106994) | **nicht lesbar** (Seite sperrt den Abruf) | **die App zeigt die Quelle**: Link unter dem Hinweis für Gewichtsklassen (`FuelingPanels.tsx`), keine Zahl daraus. Berichtigung beschaffen und lesen |
| Bobbert 1988, Sprungkoordination, [10.1016/0021-9290(88)90175-3](https://doi.org/10.1016/0021-9290(88)90175-3) | **nicht gelesen** | nur fachliche Grundlage in `biomech/sources.ts`, keine Zahl daraus |

## Berichtigungen nur in Forschungsunterlagen

Vor einer Übernahme von Werten lesen. Gelesen sind zwei:

- Luttikholt 2022, Rampentest Rad ([10.1007/s00421-021-04880-5](https://doi.org/10.1007/s00421-021-04880-5)): Faktor A in Gleichung 2 lautet 0,00054196 statt 0,001752. Die App nutzt ihn nicht.
- Metaanalyse Frauenfussball (oben): Einheit, Studienzahl und eine Stufenangabe.

Nicht gelesen: [10.3390/ijerph21121554](https://doi.org/10.3390/ijerph21121554) (Fehler in einer Tabelle), [10.3390/sports7020046](https://doi.org/10.3390/sports7020046),
[10.1080/02640414.2025.2523671](https://doi.org/10.1080/02640414.2025.2523671), [10.1093/ageing/afad054](https://doi.org/10.1093/ageing/afad054),
[10.1093/ageing/afy169](https://doi.org/10.1093/ageing/afy169), [10.1037/0882-7974.21.1.62](https://doi.org/10.1037/0882-7974.21.1.62),
[10.1038/s41393-017-0017-3](https://doi.org/10.1038/s41393-017-0017-3), [10.1080/24733938.2026.2726165](https://doi.org/10.1080/24733938.2026.2726165).

## Was diese Prüfung nicht abdeckt

- **Quellen ohne Kennung.** Die 33 der App stehen fast alle in `src/domain/formulaRegistry.ts`, also hinter Formeln. Die Zahl ist eine Näherung (Zitat mit Jahreszahl, keine
  Kennung in der Nähe). Im Register zählt jeder Eintrag mit leerem Feld «doi», auch Datensätze und Webseiten.
- **Zitate ohne Kennung.** In den 41 Übersichten der App tragen rund 3140 von 3560 Literaturangaben eine Kennung.
- **Zitiert ist nicht eingeschlossen.** Das Skript meldet jede zitierte Arbeit mit Vermerk; ob sie in ein Ergebnis einging, zeigt erst der Volltext.
- **Zitierte DOI ausserhalb von PubMed** fragt das Skript nicht ab. Vier Übersichten haben keine abrufbare Literaturliste, keine davon steht in der App.
- Zusatzmaterial liest das Skript nicht. Berichtigungen von zitierten Arbeiten meldet es nicht.

## Wiederholen

```bash
python3 -I scripts/referenzdb/rueckzuege.py              # nur vergleichen, rund 15 Minuten
python3 -I scripts/referenzdb/rueckzuege.py --schreiben  # rueckzuege.json neu schreiben
```

Rückkehrcode 0: nichts Neues, 1: neuer Vermerk (Zeilen mit «NEU»), 2: unvollständig geprüft oder abgebrochen, dann wiederholen. Unvollständig
heisst auch: Eine Kennung, die beim letzten gespeicherten Lauf gefunden wurde, kam nicht zurück (Zeilen mit «UNVOLLSTÄNDIG», auch bei 1 möglich). Prüffälle ohne Netz:
`scripts/referenzdb/test_rueckzuege.py`. `--schreiben` nur, wenn keine Lücke offen ist: Es speichert auch Lücken, und die meldet der nächste Lauf nicht mehr. Neue Vermerke hier von Hand beurteilen.
Werte der App ändert erst eine zweite Prüfung.
