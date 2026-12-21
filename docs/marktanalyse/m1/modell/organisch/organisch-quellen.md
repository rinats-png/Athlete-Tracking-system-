# Organisches Wachstum: Vergleichsdaten und Lesestatus

Stand: 21.12.2026. Branch `research/kydon-marktanalyse-m1`, Worktree-Basis d74caf6.

**Stufen:** A = amtlich/Repo-verifiziert; B = große Datensätze eines Anbieters oder Studie mit offener Methodik; C = Herstellerangabe oder Vendor-Report ohne Methodik; D = Sekundärquelle oder Suchausschnitt; E = Annahme; U = unbekannt.
**Lesestatus:** *gelesen* = Seite per WebFetch abgerufen und Zahl im Text bestätigt. *Ausschnitt* = nur Suchergebnis gesehen, nicht geöffnet. *nicht lesbar* = abgerufen, aber kein Text extrahierbar.

## Belegte Vergleichsdaten

| ID | Quelle | Was belegt ist | Stufe | Lesestatus | Grenzen |
|---|---|---|---|---|---|
| ORG-01 | Steel et al., arXiv 2504.13279 (v5), https://arxiv.org/html/2504.13279v5 | TikTok: Mittelwert 2.533,2 Views (5.157.488 Videos, Stichtag 10.04.2024, 1-Stunden-Datensatz); Modus bei ~100 Views. **Kein Median, kein Anteil unter 1.000 Views berichtet.** | B | gelesen | Eine Momentaufnahme, nur Mittelwert; Median nicht ableitbar |
| ORG-02 | Socialinsider Instagram-Benchmarks, https://www.socialinsider.io/social-media-benchmarks/instagram | Engagement je Post (Likes+Kommentare/Follower): Reels 0,50 % (2024) / 0,52 % (2025); Karussells 0,55 %; Bilder 0,37 % (2025). Nur Mittelwerte. | C | gelesen | Methodik für Zeitraum widersprüchlich (2024-2026); Post-Zahl 67,5 Mio.; Einleitung nennt 35 Mio.; Engagement ist keine Reichweite |
| ORG-03 | Socialinsider Instagram-Benchmarks 2025 (PDF), https://cdn.socialinsider.io/documents/instagram_benchmarks_2025.pdf | Inhalt nicht extrahierbar (komprimierte PDF) | – | nicht lesbar | Keine Zahlen übernommen |
| ORG-04 | RevenueCat, State of Subscription Apps 2025, https://www.revenuecat.com/state-of-subscription-apps-2025/ | Health & Fitness: Trial-zu-Bezahl-Median **39,9 %**, Top 10 % 68,3 %. Jahresabo 1-Jahres-Retention gesamt **44,1 %** (Fließtext); Kernaussage nennt 36,0 %. Fast 30 % der Jahresabos werden im ersten Monat gekündigt. | B | gelesen | 75.000 Apps, Anbieter-Datensatz; Widerspruch 44,1 % vs. 36,0 % ungelöst; kein Fitness-Wert für Retention |
| ORG-05 | RevenueCat, State of Subscription Apps 2024 | Jahresabo-Präferenz in Health & Fitness | B | Ausschnitt | Nicht geöffnet |
| ORG-06 | Socialinsider Social Media Reach 2026, zitiert in MeetEdgar, https://meetedgar.com/blog/social-media-organic-reach-benchmarks | Instagram-Reichweite je Follower 3,20 % (Carousel 4,50 %, Reel 4,10 %, Bild 4,00 %); Facebook 1,25 % (Reel 0,55 %); Mittelwerte | D | gelesen (Sekundär) | Primärstudie nicht geöffnet; keine Stichprobe genannt; Reichweite je Follower ist keine Reichweite je Beitrag |
| ORG-07 | Metricool-Studien 2026, zitiert in MeetEdgar | TikTok Reichweite -28,73 % YoY (2,3 Mio. Posts); Instagram 24 Mio. Posts; YouTube Shorts Views +127 % | D | gelesen (Sekundär) | Nur Veränderungsraten, keine Niveaus; Primärquelle nicht geöffnet |
| ORG-08 | Bio-Link-Klickraten, Hopp (1-3 %) und Linkie (2-4 %, Top 8-10 %) | Typische Spanne Linkklick je Profilbesuch | D | Ausschnitt | Herstellerblogs; Nenner unterschiedlich definiert |
| ORG-09 | Linktree-Daten | Klickraten 80-95 % je Quelle | D | Ausschnitt | Eigene Daten, Definition Klicks/Profilansichten, nicht übertragbar; **nicht verwendet** |
| ORG-10 | Meta Widely Viewed Content Report Q1 2026 | Top 20 Seiten = rund 1,5 % aller US-Content-Views | C | Ausschnitt | Nur Facebook, nur Seiten, nicht geöffnet |
| ORG-11 | IncRev 2025 (über Sekundär-Blog) | Top 1,3 % der Posts = ca. 75 % der Shares; Top 0,1 % = ca. 50 % | D | Ausschnitt | Sekundär, Korpus nicht benannt; Shares, nicht Reichweite |
| ORG-12 | Socialinsider Kleinkonto-Reel (über BloggingWizard) | Reels kleiner Konten ca. 300 Views je Video | D | Ausschnitt | Sekundär; nicht geöffnet |
| ORG-13 | Repo: docs/marktanalyse/m1/paket/H.md und quellenverzeichnis.csv (S01) | Apple Small Business Program 15 %; DE-USt 19 % (Umrechnung 7,99 EUR brutto = 6,71 EUR netto) | A | gelesen (Repo) | Apple Jahr 1 bis 30 % |

## Nicht belegt (U)

- **Median-Reichweite je Beitrag** für Instagram, TikTok, YouTube Shorts, Facebook: keine Quelle gefunden, die einen Median ausweist. Alle gefundenen Werte sind Mittelwerte oder Modi.
- **Anteil erfolgloser Beiträge** (z. B. unter 1.000 Views): nur Schätzung aus dem Modus (ORG-01), keine Verteilung.
- **Profilbesuche je View, Website-Besuche je Profilbesuch, Registrierung je Besuch**: keine belastbare Quelle.
- **Mehrfachkontakte** (Reichweite vs. eindeutige Nutzer): keine Quelle gefunden.
- **Organisches Wachstum neuer Fitnesskanäle ohne bezahlte Werbung**: keine vergleichbare Stichprobe gefunden.
- **Abhängigkeit vom viralen Einzelbeitrag für Fitnesskonten**: nur plattformübergreifende Konzentrationswerte (ORG-10, ORG-11), keine Fitness-Stichprobe.
- **Monatliche Kündigungsrate Monatsabos** für Fitness-Apps: keine Quelle; Repo nennt 5 % (H), Vergleichsrunde 15 %.

## Nicht verwendet

- Linktree-Klickraten (ORG-09): eigene Daten, andere Definition.
- Anonyme Telegram-Angaben zu Bio-Link-Medianen (n=470): Herkunft unklar.
- Chinesische Lehrvideo-Studie (Median 558 Views): Nische, nicht übertragbar.
- vidIQ-Studie (YouTube Langvideos): kein TikTok- oder Shorts-Bezug.

## Suchpfad

Suchen nach Median-Reichweite (Instagram, TikTok), Bio-Link-CTR, Konzentration der Reichweite und Subscription-Retention. Geöffnet: ORG-01, ORG-02, ORG-04, ORG-06, ORG-07, ORG-13. Nicht geöffnet: ORG-03 (nicht lesbar), ORG-05, ORG-08, ORG-10, ORG-11, ORG-12.
