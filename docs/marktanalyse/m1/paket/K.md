# Paket K: Marketing und Markteintritt

Stand: 21.12.2026. Abrufe: 21.12.2026. Quellenregister: `docs/marktanalyse/m1/quellen/K.csv` (K01–K19).
Vertrauensstufen wie in `docs/marktanalyse/m1/README.md`. `U` = unbekannt, `nicht belegt` = Quelle fehlt.
Herstellerangaben und Schätzungen sind getrennt markiert.

## 0. Kurzfassung

1. **Kosten je Kanal sind nur für Apple Search Ads (USA, 2025) belegt.** Median CPT für Health & Fitness 1,68 USD, CPI 3,77 USD (K01, Stufe B). Für Deutschland, Google Play, Social, Creator, Empfehlung und Trainerkanal gibt es keine belegte Zahl (`U`).
2. **Die Konversionsannahme in Paket H ist nicht belegt und an einer Stelle widersprüchlich.** H rechnet mit 5 % Kündigung je Monat. Der Durchschnitt aller Apps liegt bei 5,3 % (K07, D). Für Health & Fitness zeigt RevenueCat monatliche Renewal-Raten von 57 % (K05, C). Die Definitionen sind nicht vergleichbar. Diese Lücke ist die wichtigste offene Prüfung für H.
3. **Der CAC in H (rund 365 €) passt nicht zu den Marktzahlen.** Aus US-Apple-Ads-Werten ergibt sich grob 48 USD je zahlendem Nutzer (E, Herleitung in Abschnitt 3). H liegt damit etwa beim Siebenfachen, ohne Währungsumrechnung. Ob H Marketing-Kosten, Anmeldungen oder andere Größen anders verrechnet, ist nicht nachvollziehbar und muss im Modell geprüft werden.
4. **Wettbewerber-Marketing ist öffentlich nur in Preisen und Store-Seiten sichtbar.** Kanalnutzung, Werbeausgaben und Creator-Verträge sind nicht erhoben (`U`). Eine Sichtung von Social-Accounts oder Anzeigenbibliotheken war nicht Teil dieser Sitzung.
5. **Markteintritt: Hypothese (E) mit Vorrang für Deutschland und iOS.** Begründung: Stammsprache, vorhandene DE-Store-Daten (K13), iOS-Gebühren klar belegt (K09, K10). Android und weitere Sprachen folgen erst nach Messung der Konversion.

## 1. Methode und Grenzen

- Quellen: öffentliche Seiten über WebSearch und WebFetch. Keine Konten, keine kostenpflichtigen Dienste, kein Massenabruf, keine Kontaktaufnahme mit Anbietern.
- Gelesen wurden die Pakete A, D1, D2, E, F und H (nur lesend). Pakete B und C (Markt und internationale Märkte) wurden nicht gelesen. Länderaussagen in Abschnitt 5 stützen sich deshalb nur auf E und H.
- Nicht erneut geöffnet wurden die Gebührenseiten aus H (K09 bis K12). Sie sind als Vorbefund übernommen.
- Mehrere Quellen konnten nur über Suchtreffer-Ausschnitte geprüft werden. Das ist in `quellen/K.csv` vermerkt.

## 2. Kanäle

| Kanal | Kosten (belegt) | Quelle | Stufe | Einschätzung für KYDON |
|---|---|---|---|---|
| App-Store-Optimierung (Store-Seite, Keywords, Sprachen) | Kein Preis. Store-Gebühren für Abos: 30 % im ersten Jahr, danach 15 % (Apple, Vorbefund); 15 % bei Google Play (Vorbefund) | K09, K10, K11 | A | Kostenlos im Kanal selbst. Ergebnis hängt an der Konversion der Store-Seite. Apple bietet Produkt-Seiten-Tests (K18). |
| Konversion der Store-Seite | Health & Fitness: Median 50,3 % (K01, Ansicht-zu-Installation, US, 2025; Definition unklar). Andere Quelle: 22 bis 30 % (K19, widersprüchlich) | K01, K19 | B / C | Die beiden Werte widersprechen sich. Vor einer Entscheidung eigene Messung in App Store Connect. |
| Suche bezahlt (Apple Search Ads) | CPT 1,68 USD, CPI 3,77 USD (Health & Fitness, USA, 2025, Median) | K01 | B | Nur USA belegt. DE-Werte `U`. Keine Aussage zu Apple Ads in DE. |
| Suche bezahlt, Google Ads | `U` | — | — | Nicht recherchiert. |
| Social (Organisch, Paid) | `U` | — | — | Keine belegte Kostenzahl. |
| Creator und Influencer | `U` | — | — | Keine belegte Kostenzahl. Bei Freeletics-Beschwerden über Abrechnung (K14) wäre ein Creator-Vertrag heikel, weil Kündigungsthemen öffentlich sichtbar sind. |
| Empfehlung (Referral) | `U` | — | — | Keine Quelle. Im Modell nicht enthalten. |
| Trainerkanal (B2B über Coaches) | Trainerabo-Staffel intern: 149 / 349 / 649 / 999 € je Jahr (H, interne Preise, Stufe intern) | K16, D1 | E / intern | Trainerplattformen sind etabliert (D1, Stufe D). Kanalkosten `U`. Die Staffel nach Athletenzahl ist ein eigener Vertriebsweg, kein Werbekanal. |

Hinweis zur Preis-Kennzahl: Apple-Ads-Angaben aus K02 nennen CPA. Dort ist „cost per install“ gemeint (K02), nicht Kosten je zahlendem Nutzer.

## 3. Konversions- und Kündigungsraten: Prüfung der Annahmen aus Paket H

| Annahme in H | Wert in H | Vergleichswert aus Quelle | Stufe Quelle | Befund |
|---|---|---|---|---|
| Kündigung je Monat | 5 % | Durchschnitt aller Apps 5,3 % (K07) | D | Passt zum Kategoriemittel, ist aber nicht fitnessspezifisch belegt. |
| Kündigung je Monat, Health & Fitness | 5 % | Monatliche Renewal-Rate 57 % (K05); Renewal und Kündigung sind nicht dasselbe | C | **Widerspruch, nicht aufgelöst.** Wenn die Renewal-Rate als Verbleibsrate je Periode zu lesen ist, läge die Kündigung deutlich über 5 %. Die Definition muss in K04 und K05 geprüft werden. |
| Jahresabo-Anteil | 50 % der Abos | Anteil Jahresabos am Umsatz H&F 59 % bzw. 68 % (K04); am Planvolumen 68 % (K04) | C | Die Zahlen sind nicht vergleichbar. Der Anteil in H liegt unter dem Markt. Wenn KYDON Jahresabos stark bewirbt, kann der Anteil steigen. |
| Konversion (Anmeldung zu Zahler), Spanne 1 % bis 7 % | in der Sensitivität | Install-zu-Zahler, Apple Ads, Health & Fitness, USA: 7,80 % (K03, Suchtreffer) | C | Die 7 % in H liegen bei dem Wert für bezahlte Installationen. KYDON hat keine Anmeldung und keine Probeperiode im Modell. Die Vergleichbarkeit ist nicht gegeben. |
| Trial-zu-Zahler | nicht im Modell | Health & Fitness Median 37,7 % (K04, Oberquartil 51,4 %) | C | Nur relevant, falls KYDON eine Probezeit einführt. Im Modell fehlt sie. |
| Erstverlängerung | nicht im Modell | 30,3 % (K06, Suchtreffer, Original nicht geöffnet) | D | Nicht geprüft. |
| CAC (Kosten je zahlendem Nutzer) | rund 365 € | Herleitung aus K01 und K03: 3,77 USD / 7,8 % = rund 48 USD (E) | E | **Abweichung um Faktor 7 bis 8.** Die Herleitung ist nur US-bezogen und ignoriert Umrechnung. Trotzdem liegt H deutlich über dem belegten Bereich. Ein Währungsvergleich ist ohne belegten Kurs (`U`) nur grob möglich. Modellinterne Herleitung prüfen. |
| Store-Gebühr Apple | 30 % im ersten Jahr, danach 15 % | Vorbefund K09 (15 % bis 1 Mio. USD), K10 (Abo-Staffel) | A | Konsistent mit Vorbefund. K10 nicht erneut geprüft. |

Zusammenfassung: Die Annahmen in H sind im Umfeld plausibel, aber für Fitness-Apps nicht belegt. Am stärksten wirken Kündigung und CAC. Die Sensitivität in H zeigt, dass die Konversion der stärkste Hebel ist. Gerade dort ist die Belegung am schwächsten.

## 4. Öffentlich sichtbares Wettbewerber-Marketing

Was belegt ist:

- **Preise und Probeangebote** sind auf den Preisseiten sichtbar (K15, D2 Abschnitt 6): Runna 19,99 USD im Monat, Strava 11,99 USD im Monat, TrainingPeaks 19,95 USD im Monat, Stryd 14,99 USD im Monat (Stufe C/D, Herstellerangaben).
- **Store-Seiten** zeigen Bewertungszahl, Sprachen und Abo-Modelle (K13, Stufe A für die Anzeige). Starke Marken haben viele Bewertungen; Kamera-Apps haben kleine Stichproben (My Jump Lab 76, Onform 293, Coach's Eye 5).
- **Konsolidierung**: Garmin hat TrainingPeaks und TrainHeroic übernommen, VALD GymAware, Sword Kaia Health (D2 Abschnitt 1, Stufe D/C). Große Plattformen besetzen Kanäle.
- **Freeletics-Beschwerden** über Kündigung und Abrechnung sind öffentlich sichtbar (K14, Stufe D). Ein Wettbewerber, der Kündigung schwer macht, bekommt öffentlichen Gegenwind.

Was nicht belegt ist: Kanal-Mix, Werbeausgaben, Creator-Verträge, Social-Frequenz, Anzeigenbibliotheken. Das ist `U`. Für eine belastbare Aussage wären öffentliche Anzeigenbibliotheken und Social-Profile nötig. Diese Sichtung wurde nicht durchgeführt.

## 5. Markteintrittsreihenfolge (Hypothese, Stufe E)

| Schritt | Markt und Store | Begründung | Belegstand |
|---|---|---|---|
| 1 | Deutschland, iOS (Deutsch) | Stammsprache, DE-Store-Daten vorhanden (K13), Apple-Gebühren klar (K09, K10), Stripe EWR-Satz klar (K12) | Gut für Store und Gebühren; Nachfrage `U` |
| 2 | Deutschland, Android (Play) | Play-Gebühren belegt (K11), aber Installationsdaten für Play nicht erhoben | Eingeschränkt; Play-Daten fehlen |
| 3 | Englischsprachige Märkte (USA, UK), iOS | Größte Apple-Ads-Datenbasis (K01, K03); Englisch laut K08 wichtigste Sprache (D, älter) | Kosten vorhanden, Lokalisierung `U`, Kanaltest nötig |
| 4 | Weitere DACH-Märkte (AT, CH) | Gleiche Sprache, gleiches Steuerregime über OSS (H, Vorbefund) | Nicht eigenständig untersucht |
| 5 | Weitere Sprachen der App (8 laut CLAUDE.md) | Erst nach Messung der Konversion in Schritt 1 bis 3 | Kein Marktdatum |

Begründung für die Reihenfolge: Erst eine Messung der Store-Konversion in einem Markt, dann Ausweitung. Die Lokalisierungswirkung ist nur grob belegt (K08: +128 % Downloads je Land, älter und nicht isoliert, D). Metadaten-Lokalisierung ohne Lokalisierung der App kann schlechter wirken (K08, Hinweis zu Reibung).

Reihenfolge der Store-Einführung (Hypothese): iOS vor Android, weil die Konversion auf iOS belegbarer ist und Apple-Gebühren klarer sind. Android-Gebühren sind über 1 Mio. USD ungeklärt (K11).

## 6. Risiken

1. **Kanal-Kosten unbekannt außerhalb der USA.** Das gesamte Marketingbudget in H (2.500 € im Monat) ist nicht mit einem belegten Kanalpreis hinterlegt (`U`).
2. **Kündigung schwer abschätzbar.** Der Widerspruch zu K05 kann den LTV in H halbieren oder mehr. Das ist das größte Modellrisiko.
3. **Werbeaussagen über Genauigkeit.** Die Kamerazählung ist intern nicht am Telefon belegt; die Kreuzheben-Regel zählt in 78,6 % der Entwicklungsvideos genau eine Wiederholung (K17, Stufe A intern). Werbetexte mit Genauigkeitsversprechen wären nicht gedeckt. Das folgt auch aus der Regel „Besser/schlechter nur gegen den Messfehler“ in CLAUDE.md.
4. **Gesundheits- und Altersfragen.** Mehrere Nike-Apps nennen „Gesundheits- oder Wellness-Themen“ bei der Altersfreigabe (E). Für KYDON ist die Einstufung nicht untersucht. Ohne Prüfung keine Aussage.
5. **Konsolidierung und Preiskampf.** Große Plattformen übernehmen Kleinanbieter (D2 Abschnitt 1). Gratis-Apps mit Zählung sind verbreitet (D2). Eine reine Zählfunktion trägt keine Werbung.
6. **Datenschutz-Etiketten** sind Entwicklerangaben (E, nicht verifiziert). Sie können bei Werbung mit Gesundheitsdaten zu Nachfragen führen.
7. **Öffentliche Kündigungsbeschwerden** (K14, Stufe D, Stichprobe nicht repräsentativ) zeigen ein Reputationsrisiko bei schwer kündbaren Abos.
8. **Google-Play-Daten fehlen** (E). Für Android gibt es weder Installationsspanne noch Bewertungen.

## 7. Konsequenzen für KYDON

1. **Vor jeder Ausgabe Konversion messen.** Eigener Start im DE-Store mit kleinem Budget, aber nur mit Kanälen, deren Kosten vorher belegt sind. Das Marketingbudget in H ist vorerst nicht begründbar.
2. **Modell H korrigieren, bevor Entscheidungen fallen:** Kündigung mit Fitness-Quelle und Definition prüfen (K04, K05); CAC-Herleitung offenlegen; Trial-Konversion nur einsetzen, wenn eine Probezeit geplant ist.
3. **Store-Seite jetzt belastbar testen** (App Store Connect, Produkt-Seiten-Tests, K18). Das kostet nichts und liefert eigene Konversionszahlen.
4. **Werbetexte an der Messung ausrichten.** Keine Zahlen- oder Genauigkeitsversprechen, solange die Befunde aus Paket A nur intern belegt sind.
5. **Trainerkanal als eigenen Vertrieb planen**, nicht als Werbekanal. Kosten und Konversion sind `U`; die Preisstaffel in H ist nicht gegen Wettbewerber geprüft.
6. **Lokalisierung in Stufen**: Deutsch zuerst, dann Englisch, nicht alle 8 Sprachen gleichzeitig im Store. Die Oberflächentexte bleiben nach CLAUDE.md in allen 8 Sprachen (Regel 10); nur die Store-Einführung ist gestuft.
7. **Keine Ausgabe für Creator oder Social**, solange weder Kosten noch Konversion belegt sind.

Hinweis: Die Produktdoktrin (`docs/produktdoktrin.md`) wurde für dieses Paket nicht geprüft. Vor Werbetexten muss sie gelesen werden.

## 8. Offene Lücken (`U`)

- Kanalkosten außerhalb US-Apple-Ads: Google Ads, Social, Creator, Empfehlung, Trainerkanal.
- Konversion und Kündigung für Fitness-Apps in DE: keine belegte Zahl.
- Wettbewerber-Marketing (Kanal-Mix, Werbeausgaben, Anzeigenbibliotheken): nicht erhoben.
- Google-Play-Installationen und Bewertungen (E).
- Apple-Ads-Werte für Deutschland.
- Markt- und Nachfragedaten für die Länderfolge (Pakete B und C nicht gelesen).
- Umrechnung USD zu EUR: keine Quelle hinterlegt.

## 9. Quellen

Alle Aussagen mit Quellenangabe verweisen auf `quellen/K.csv`. Interne Pakete (K13 bis K17) sind eigene Erhebungen oder Modellrechnungen mit ihrer Stufe.
