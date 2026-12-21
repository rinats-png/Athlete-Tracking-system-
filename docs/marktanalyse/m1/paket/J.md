# Paket J: B2B und Großkunden (Trainer, Studios, Vereine, Hochschulen, Reha/Physio, Verbände)

Stand: 21.12.2026. Auftrag M1, Paket J. Basis: Branch `research/kydon-marktanalyse-m1`, Worktree auf diesem Stand.
Quellenregister: `docs/marktanalyse/m1/quellen/J.csv` (J01 bis J20). Abrufe am 21.12.2026 über WebSearch und WebFetch.
Keine Konten, keine Registrierung, keine kostenpflichtigen Dienste, kein Scraping, keine Kontaktaufnahme mit Dritten.
Keine Änderung an `src/`, anderen Paketdateien, `STATUS.md` oder `README.md`.

Vertrauensstufen wie im README: A Primärquelle, B unabhängige Marktdaten, C Sekundärquelle, D Herstellerangabe oder Einzelmeinung, E eigene Annahme.
**U** = unbekannt oder nicht belegt. Eine fehlende Zahl ist keine Schätzung.

**Methodische Grenze:** Die meisten Quellen wurden über Suchausschnitte gelesen, nicht vollständig. Das gilt besonders für PDF-Berichte (DOSB, adh). Die Stufen beziehen sich auf die Quelle, der Inhalt ist nur so belastbar wie der gelesene Ausschnitt.

---

## 0. Kurzfassung

- **Segmente sind nur teilweise zählbar.** Studios (9.647 Anlagen, 12,4 Mio. Mitglieder) und Sportvereine (rund 85.000 bis 86.000, 30,08 Mio. Mitgliedschaften) sind belegt. Die Zahl der Trainer, Reha- und Physiopraxen mit Trainingsbedarf, der Hochschulen mit Sportbetrieb in Kursen und der Verbände ist nicht belegt (U).
- **Der Kaufprozess ist überwiegend „Angebot auf Anfrage“.** Virtuagym, Magicline, Kemtai und VALD veröffentlichen keine verbindlichen Euro-Preise. Nur Trainerplattformen wie Everfit und TrainHeroic zeigen öffentliche Stufen, meist in USD und je Kundenzahl.
- **Der Preisrahmen für Trainerlizenzen ist belegt, aber uneinheitlich:** Everfit Pro 19 bis 290 USD je Monat (5 bis 300 Kunden), Studio 105 bis 325 USD (50 bis 300 Kunden). TrainHeroic 9,99 bis 399,99 USD je Monat laut Drittquellen. Die Herstellerseite von TrainHeroic bestätigt nur Test, Assistenztrainer und Enterprise.
- **Für KYDON hängt B2B an drei offenen Punkten:** (1) Die Team- und Plan-Zuweisungsfunktionen sind nur gegen einen Nachbau geprüft (Matrix C12, T18, T19). (2) Gesundheitsdaten nach Art. 9 DSGVO und eine Auftragsverarbeitung (AVV) sind im Repo nicht rechtlich geprüft (C19, G01). (3) Die Zahlungsbereitschaft von Studios, Vereinen und Hochschulen ist nicht gemessen (U).
- **Empfehlung (keine Betreiberentscheidung):** B2B zunächst nur als Hypothese führen. Vor einem Vertrieb an Studios oder Vereine die Teamfunktion mit zwei echten Konten prüfen und die AVV-Frage anwaltlich klären lassen.

---

## 1. Segmente mit Größe und Quelle

| Segment | Größe (belegt) | Quelle | Stufe | Lücke / Einschränkung |
|---|---|---|---|---|
| Fitnessstudios (DE) | 9.647 Anlagen, 2025; 12,36 bis 12,4 Mio. Mitglieder Ende 2025 | B09, B10 (Paket B) | B | Zwei Quellen aus derselben Erhebung. Zahl der Studios mit Trainingsbedarf für Software: U |
| Fitnessstudios (AT, CH) | AT 1,35 Mio. Mitglieder; CH 1.441 Anlagen, 1,45 Mio. Mitglieder | B14, B15, B16 (Paket B) | B / C | AT-Anlagenzahl nur abgeleitet (Hochrechnung in Paket B) |
| Sportvereine (DE) | rund 85.000 (ZDF, DOSB 2026); rund 86.000 (DOSB 2025); 30.082.466 Mitgliedschaften zum 01.01.2026 | J09, J10, J11 | A / C / B | Vereinszahl widerspricht sich leicht. Übungsleiterzahl: U |
| Vereine mit digitalem Trainingsbedarf | U | – | U | Kein Anteil digital arbeitender Vereine gefunden |
| Hochschulen mit Sportbetrieb (Mitglieder im adh) | 203 Mitgliedshochschulen, rund 2,5 Mio. Studierende (adh Jahresbericht 2024); 202 Mitglieder 2023 (Lobbyregister) | J12, J13 | A / B | Gesamtzahl deutscher Hochschulen nicht ermittelt. Zahl der Studierenden in Hochschulsport-Kursen: U |
| Hochschulsport-Teilnehmende (Kurse) | U (nur ca. 12.000 Wettkampfteilnehmende aus Paket B, B33) | J14 | U | Jahresbericht 2025 nicht ausgelesen |
| Personal Trainer (DE) | U. Statista-Umfrage 2015 mit 225 Befragten; Verbandsangabe 2014: 679 Mitglieder, rund 400 Vollzeittrainer | J15 | D / veraltet | Keine amtliche Zählung. Berufsbezeichnung nicht geschützt |
| Fitnesstrainer (AT) | 3.575 Beschäftigte, Zeitpunkt unklar | J16 (B34) | C | Kein DE-Wert, kein CH-Wert |
| Reha-/Physio-Praxen mit Bewegungsbedarf | U | – | U | Kein Zahlenbestand gefunden. Kemtai nennt Reha und Physio als Zielgruppe (Paket D2), ohne Größe |
| Verbände (Landes- und Bundesverbände) | U | – | U | Nicht gezählt |

**Einordnung:** Die Größe des Studio-Marktes ist belegt, aber ein Studio ist nicht automatisch Kunde für Athletenanalyse. Für Vereine und Hochschulen fehlt die Zahl der Trainer, die Athleten betreuen. Ohne diese Zahl ist kein B2B-Marktpotenzial in Euro berechenbar. Das bleibt U.

---

## 2. Kaufprozesse und Entscheider

| Segment | Typischer Kaufweg laut Befund | Stufe | Entscheider (Annahme) |
|---|---|---|---|
| Studios | Demo und Angebot auf Anfrage (Virtuagym, Magicline, EGYM, Herstellerseiten) | D (Herstellerangabe) | Inhaber, Betriebsleitung, Trainingsleitung (E) |
| Trainer (Einzel und Kleingruppe) | Abo im Browser oder App-Store, Preis nach Kundenzahl (Everfit, TrueCoach, TrainHeroic) | D / C | Selbst (E) |
| Vereine | Angebote über Verbands- und Vereinsmitgliedschaft; Vereinsvorstand; Geldmittel aus Projekten (Befund nicht belegt) | U | Vorstand, Geschäftsführung, Abteilungsleitung (E) |
| Hochschulen | Hochschulsport-Einrichtung, Verwaltung, Datenschutzbeauftragte bei Gesundheitsdaten (Annahme) | U | Hochschulsportleitung, Datenschutz (E) |
| Reha/Physio | Angebot auf Anfrage, Demo (Kemtai laut D2); Entscheidung durch Praxisinhaber oder Konzernleitung | D | Praxisinhaber, Klinikleitung (E) |
| Verbände | Ausschreibungen oder Kooperation (nicht belegt) | U | Geschäftsstelle, Bildungsreferat (E) |

Die Entscheider-Spalte ist eigene Annahme (E). Kein Befund stützt sie. Eine Kontaktaufnahme zur Prüfung ist nach den Regeln nicht vorgesehen.

---

## 3. Öffentliche Preisbeispiele für Team- und Trainerlizenzen

Preise sind Stand 21.12.2026 und nicht vergleichbar: Währung, Abrechnung (monatlich oder jährlich) und Kundenlimit variieren.

### 3.1 Trainerplattformen (Athleten- oder Kundenlimit)

| Anbieter | Stufe | Preis (USD je Monat, falls nicht anders angegeben) | Quelle | Stufe |
|---|---|---|---|---|
| Everfit, Pro | 5 / 10 / 20 / 50 / 100 / 300 Kunden | 19 / 29 / 49 / 95 / 140 / 290 (monatlich); jährlich 16 bis 242 | J01 | D |
| Everfit, Studio | 50 / 100 / 200 / 300 / 500 Kunden | 105 / 165 / 249 / 325 / 430 (monatlich); jährlich 88 bis 358 | J01 | D |
| Everfit, Add-ons | Automatisierung, Zahlungen, Pakete | ab 29 / ab 9 / ab 39 (zusätzlich) | J01 | D |
| TrainHeroic | 1 / 5 / 15 / 35 / 1.000 Athleten | 9,99 / 17,99 / 34,99 / 59,99 / 399,99 (Drittquellen) | J02 | C |
| TrainHeroic, Herstellerangabe | Athletenzahl über 1.000; Assistenztrainer | ab 0,50 je Athlet; 9,99 je Assistent | J03 | D |
| Trainerize (ABC Trainerize) | Pro | ab 22 je Monat (Drittquellen, Gratis-Stufe widersprüchlich) | J07 (D1) | C |
| TrueCoach | nach aktiven Kunden | 19,99 bis 25,99 je Monat; Standard 52,99 bis 20 Kunden | J07 (D1) | C |
| Hevy Coach | U | Preis nicht ausgelesen | J07 (D1) | C |

### 3.2 Studio-Software und Hardware-Plattformen

| Anbieter | Preisangabe | Quelle | Stufe |
|---|---|---|---|
| Virtuagym | Preis auf Anfrage laut Herstellerseite | J04 | D |
| Virtuagym (Drittangabe) | 46 USD je Standort und Monat bei Jahresabrechnung | J06 | C |
| Magicline (Drittportal) | Basic 189 EUR, Advanced 349 EUR, Pro 449 EUR, Ultimate 699 EUR je Standort und Monat (netto), nicht vom Hersteller bestätigt | J05 | C |
| Kemtai (B2B Reha) | Angebot auf Anfrage | J08 (D2) | D |
| VALD / GymAware | Angebot auf Anfrage; festes Modell über 3 Jahre (Herstellerangabe) | J08 (D2) | D |
| Vitruve | Teams-Abo 380 USD (Hersteller-Shop); App 99,99 USD je Jahr | J08 (D2) | D |
| Metric VBT | Teams ab 199 USD je Jahr | J08 (D2) | D |

**Befund:** Trainerlizenzen liegen öffentlich bei etwa 10 bis 60 USD je Monat für kleine Kundenzahlen und steigen mit der Kundenzahl. Studio-Software ist nicht öffentlich bepreist. Eine Zahlungsbereitschaft ist daraus nicht ableitbar. Die Preise zeigen nur, was Anbieter verlangen, nicht was Kunden zahlen.

---

## 4. Technische Anforderungen (Datenschutz, Mandanten)

| Anforderung | Befund | Quelle | Stufe |
|---|---|---|---|
| Auftragsverarbeitung | Art. 28 DSGVO verlangt für Verarbeitung im Auftrag einen schriftlichen Vertrag mit den Pflichtinhalten: Weisungsbindung, Vertraulichkeit, technische Maßnahmen, Unterauftragnehmer, Löschung oder Rückgabe, Nachweise und Kontrolle (Abs. 3 lit. a bis h). | J17 | A (Kommentarseite) | 
| Gesundheitsdaten | Gesundheitsdaten sind nach Art. 9 DSGVO besondere Kategorien; die Verarbeitung ist ohne Ausnahme nach Art. 9 Abs. 2 verboten. | J18 | C |
| Muster-AVV | Muster und EU-Standardvertragsklauseln (Durchführungsbeschluss EU 2021/915) existieren als Vorlage, sind aber nicht verpflichtend. | J19 | C |
| Mandantentrennung | Teams, Einladung per Link und Plan-Zuweisung sind im Repo implementiert, aber nur gegen einen Nachbau geprüft (C12, T18, T19). Ein Durchlauf mit zwei echten Konten fehlt. | Paket A (Matrix) | Repo-Befund |
| AVV im Produkt | Trainer akzeptiert den AVV-Text im Produkt (C19); der Text ist laut Paket A nicht anwaltlich geprüft. | Paket A | Repo-Befund |
| Minderjährige | Vereine und Schulen haben häufig Minderjährige. Einwilligung für betreute Athleten ist im Repo vorhanden (C04), Formulartext nicht rechtlich geprüft. | Paket A | Repo-Befund |
| Medizinprodukt-Abgrenzung | Die MDR-Abgrenzung für den Gesundheitsbereich ist offen (G01, `docs/rechtspruefung-art9-mdr.md`). Ein Reha- oder Physio-Einsatz verschärft diese Frage. | Paket A | Repo-Befund |
| Hosting und Region | Supabase-Hosting-Region und Auftragsverarbeiter-Liste für B2B: U (nicht in diesem Paket geprüft) | – | U |

**Einordnung:** Für B2B mit Gesundheitsdaten braucht KYDON eine Auftragsverarbeitung, die Art.-9-Frage und die MDR-Abgrenzung. Das ist kein technisches Problem allein, sondern eine rechtliche Entscheidung. Die Doktrin und die Projektregeln verlangen dafür eine Rückfrage beim Betreiber.

---

## 5. Vertriebsweg

- **Direktvertrieb an Studios und Vereine:** Die Wettbewerber verkaufen über Demo und Angebot. Die Kanäle, Kosten und Abschlussquoten sind U.
- **Selbstbedienung für Trainer:** Everfit, TrueCoach und TrainHeroic nutzen Gratis- oder Testphasen mit Preisstufen nach Kundenzahl. Diese Form passt zu einem Trainerabo in KYDON (Coach Start, Team, Pro, Club).
- **Partnerschaften:** Studio- und Gerätebetreiber (EGYM, Magicline, Virtuagym) sind laut Paket D1 als Integrationspartner denkbar. Eine Umsetzung ist nicht belegt.
- **Hochschulen und Verbände:** Ausschreibungen und Rahmenverträge sind wahrscheinlich, aber nicht belegt (U).

---

## 6. Konkrete Konsequenzen für KYDON

Die Konsequenzen sind Vorschläge zur Prüfung. Sie sind keine Betreiberentscheidung.

1. **Trainerstufen sind benchmarkfähig, aber nicht validiert.** Das Repo hat Coach Start 149, Team 349, Pro 649 und Club 999 € je Jahr (Paket H, `src/data/pricing.ts`). Umgerechnet sind das grob 12 € (Start) bis 83 € (Club) je Monat, ohne Kundenzahl-Staffel im Vergleich. Zum Vergleich: Everfit Pro kostet 19 USD je Monat für 5 Kunden und 29 USD für 10 Kunden. Ob KYDONs Staffel nach gemessenen Athleten (10, 30, 75, 150) bei Trainern ankommt, ist U.
2. **Team- und Zuweisungsfunktionen vor B2B-Vertrieb prüfen.** C12 (Teams), T18 (Plan-Zuweisung), T19 (Freigaben) und C14 (Push) sind nur gegen einen Nachbau geprüft. Ein Studio- oder Vereinsangebot ohne Zwei-Konten-Test wäre nicht belegt.
3. **Gesundheitsdaten im B2B-Kontext blockieren den Vertrieb an Reha und Physio.** Art. 9 DSGVO, AVV und MDR-Abgrenzung sind offen. Vor Angeboten an Reha und Physio ist eine rechtliche Entscheidung nötig (`docs/prd.md` Z-5).
4. **Minderjährige bei Vereinen erhöhen die Anforderung an die Einwilligung.** C04 ist im Produkt, der Text ist nicht geprüft. Für Vereine mit Jugendabteilungen ist das ein Vorbedingungspunkt.
5. **Studio-Kanal eher über Partner als direkt.** Studio-Software ist bei großen Anbietern gebunden (Magicline, Virtuagym, EGYM). Ein eigener Studio-Vertrieb ist nach den Befunden teuer, Kosten U.
6. **Hochschulen als Pilot denkbar, Größe U.** 203 Mitgliedshochschulen im adh sind belegt. Ob Hochschulsport Trainerlizenzen oder Athletenkonten braucht, ist U. Ein Pilot braucht eine Testplanung, die nicht in diesem Paket liegt.
7. **Preisen für B2B erst nach Zahlungsbereitschaft festlegen.** Paket I ist die richtige Stelle. Dieses Paket liefert nur Preisbeispiele.

---

## 7. Lücken (U)

| Lücke | Warum wichtig | Nächster Schritt ohne Kontakt |
|---|---|---|
| Zahl der Personal Trainer und Kleinstudios in DE | Größe des Trainerkanals | Bundesagentur für Arbeit Berufsklassifikation (Fitnesstrainer) prüfen |
| Übungsleiter und Trainer in Vereinen | Größe des Vereinskanals | DOSB-Bestandserhebung 2025/2026 PDF vollständig lesen |
| Hochschulsport-Kursteilnehmende | Größe des Hochschulkanals | adh Jahresbericht 2025 vollständig lesen |
| Reha- und Physiopraxen mit Trainingsbedarf | Reha-Segment | Statistik zu Praxen (KBV, Heilmittelerbringer) prüfen, sofern frei zugänglich |
| Verbände: Zahl und Beschaffung | Verbandskanal | Verbandsverzeichnisse öffentlich prüfen |
| Konditionen von Magicline, Virtuagym, EGYM | Studio-Preisbild | Nur öffentliche Seiten, keine Angebotsanfrage (Kontaktverbot) |
| Zahlungsbereitschaft B2B | Preis für Studios und Vereine | Eigene Befragung wäre nötig und ist nicht erlaubt. Nur Paket I, falls öffentliche Daten existieren |
| Rechtliche Einordnung AVV, Art. 9, MDR | Voraussetzung für Reha und Vereine mit Minderjährigen | Anwaltliche Prüfung durch den Betreiber |
| Mandantenfähigkeit im Repo (zwei echte Konten) | Voraussetzung für Trainer-Team-Angebot | Betriebsprüfung laut `docs/ausbau.md` |

---

## 8. Quellen

Vollständiges Register: `docs/marktanalyse/m1/quellen/J.csv`. Übernommene Zahlen aus anderen Paketen verweisen auf die Originalquellen dort (B09, B10, B14 bis B16, B19, B33, B34, D1, D2, H).
