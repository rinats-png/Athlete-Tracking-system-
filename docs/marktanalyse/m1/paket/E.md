# Paket E: App-Store-Daten (öffentliche Store-Seiten)

Stand: 21.12.2026. Quellen: `quellen/E.csv`. Rohdaten: `daten/E-appstore.csv`.

## 1. Vorgehen und Methodik

- **Auswahl:** Die Paketdateien D1/D2 existieren auf dem Branch noch nicht (`paket/` enthält nur `.gitkeep`). Deshalb wurde eine eigene Liste gebildet: Krafttraining und Trainingstagebuch, Laufen und Ausdauer, Trainerplattformen, Wearable-Companion-Apps, Sprungtest und Videoanalyse. Erfasst wurden **18 iOS-Apps** (Storefront Deutschland). Das Ziel von 30 Apps wurde nicht erreicht: Bei mehreren Vorschlägen war die vermutete Store-ID falsch (HTTP 404), und die Suche nach der richtigen ID kostet je App einen eigenen Schritt. Zwei Vorschläge (Hudl Technique, Zwift im Play Store mit Paket-ID com.zwift.android) waren nicht verifizierbar und sind nicht enthalten bzw. nur als Hinweis geführt.
- **Abruf:** Ausschließlich öffentliche Store-Seiten über WebFetch, höchstens eine Abfrage je App und Plattform. Die App-IDs wurden über die Websuche mit Domain-Filter `apps.apple.com` ermittelt, wo eine Vermutung nicht stimmte (HTTP 404).
- **Keine Massenabrufe, keine Bibliotheken:** `google-play-scraper` und `app-store-scraper` wurden **nicht** verwendet. Beide sind inoffizielle Bibliotheken, die Store-Interna ansprechen, ohne dass Apple oder Google dafür eine Schnittstelle zusagt. Sie können gegen die Nutzungsbedingungen verstoßen und brechen bei Store-Änderungen. Für eine Erhebung mit Rücksicht auf Nutzungsbedingungen ist der Einzelabruf öffentlicher Seiten vertretbar, ein Massenabruf nicht.
- **Keine Konten, keine Schlüssel, keine Rezensionstexte.** Nutzernamen und Rezensionstexte wurden nicht erfasst.
- **Abrufdatum** 21.12.2026 bei allen Werten. Store-Anzeigen sind Momentaufnahmen.

## 2. Ergebnis: erfasste Kennzahlen (iOS, DE-Storefront)

| App | Bewertung | Anzahl Bewertungen | Preis-Modell (angezeigt) | Letzte Aktualisierung | Sprachen | Alter |
|---|---|---|---|---|---|---|
| Strava | 4,5 | 27.578 | Kostenlos, Abo | vor 4 Tagen | 22 | 13+ |
| MyFitnessPal | 4,5 | 80.843 | Kostenlos, IAP | vor 5 Tagen | 20 | 16+ |
| Peloton | 4,8 | 10.794 | Kostenlos, App One 12,99 €/Mon. | vor 6 Tagen | 3 | 13+ |
| Garmin Connect | 3,7 | 16.969 | Kostenlos | 30. Nov. | 36 | 9+ |
| Strong | 4,8 | 10.138 | Kostenlos, PRO 4,99 € / 5,99 € | vor 2 Tagen | 11 | 4+ |
| Nike Run Club | 4,6 | 36.971 | Kostenlos | 9. Nov. | 16 | 9+ |
| Nike Training Club | 4,7 | 40.681 | Kostenlos | 19. Mai | 17 | 9+ |
| Hevy | 4,9 | 14.766 | Kostenlos, Pro 3,49 € | vor 1 Tag | 16 | 13+ |
| Fitbod | 4,7 | 1.771 | Kostenlos, Abo 13,49–17,99 € | vor 1 Tag | 3 | 9+ |
| Zwift | 4,7 | 9.098 | Kostenlos, IAP 19,99 € / 35,99 € | 9. Dez. | 1 | 4+ |
| Freeletics | 4,6 | 53.194 | Kostenlos, Training Coach 34,99 € einmalig | vor 6 Tagen | 10 | 13+ |
| Coach's Eye | 3,8 | 5 | Kostenlos, Abo nicht eindeutig | vor 13 Std. | 15 | 4+ |
| My Jump Lab | 4,6 | 76 | Kostenlos, Premium 6,49 €/Mon. | 11. Dez. | 13 | 4+ |
| Onform | 4,6 | 293 | Kostenlos, ab 5,49 €/Mon. | 9. Dez. | 21 | 9+ |
| Runna | 4,7 | 3.077 | Kostenlos, Premium 19,99 € | vor 5 Tagen | 8 | 18+ |
| TrainingPeaks | 4,6 | 2.059 | Kostenlos, Monthly 22,49 € | 9. Dez. | 8 | 13+ |
| Polar Flow | 4,5 | 117.680 | Kostenlos, kein Abo-Monatspreis | vor 3 Tagen | 22 | 9+ |
| Sworkit | 4,5 | 1.746 | Kostenlos, mehrere Abos 2,99–10,99 € | vor 3 Tagen | 1 | 9+ |

Die Play-Store-Daten (Installationsspanne) konnten **nicht erhoben** werden: Von sechs Play-Seiten waren fünf abgeschnitten, eine Paket-ID ergab HTTP 404. Die Spalte „Installationsspanne“ ist daher für alle Apps `nicht erhebbar`.

## 3. Vergleich und Auffälligkeiten

1. **Bewertungsanzahl ist ungleich verteilt.** Große Marken wie Polar Flow (117.680), Freeletics (53.194), Nike Training Club (40.681) und MyFitnessPal (80.843) liegen weit vor Spezial-Apps. Die Diagnose- und Kamera-Apps haben sehr kleine Stichproben: My Jump Lab 76, Onform 293, Coach's Eye 5. Die Bewertungszahl allein sagt also wenig über Marktgröße, aber viel über die Reichweite der Marke im Store.
2. **Die Sportwissenschafts-Nische ist klein im Store sichtbar.** Die beiden Apps mit Messfunktion (My Jump Lab, Onform) haben zusammen 369 Bewertungen. Die Sprungmessung ist im Store also ein Nischensegment mit geringer öffentlicher Resonanz, nicht zwingend ein kleiner Markt, denn die Store-Zahl misst nur Bewertungen und keine Nutzung.
3. **Preise sind Freemium mit Abo-Stufen.** Monatspreise bei Abo-Apps liegen zwischen etwa 3 € (Hevy) und 23 € (TrainingPeaks). Coaching-Tarife liegen oberhalb von 20 € (Runna 19,99 €, Peloton App+ 28,99 €). Einmalkäufe wie Freeletics Training Coach (34,99 €) sind ebenfalls üblich.
4. **Sprachumfang ist ein Unterscheidungsmerkmal.** Apps mit 15 bis 36 Sprachen (Garmin, Strava, Polar, Onform) sind bereits mehrsprachig. Zwift und Sworkit zeigen nur Englisch. Für KYDON, das 8 Sprachen hat (laut CLAUDE.md), ist das kein Alleinstellungsmerkmal, aber auch kein Nachteil.
5. **Aktualität.** Die meisten Apps haben in den letzten Tagen ein Update. Nike Training Club (19. Mai) und Garmin Connect (30. Nov.) zeigen ältere Versionsdaten. Diese Apps werden wahrscheinlich noch gepflegt, aber die Anzeige ohne Jahr lässt keine sichere Aussage zu.
6. **Altersfreigabe.** Sechs Apps sind mit 4+ eingestuft, Runna mit 18+. Die Altersfreigabe von Nike Run Club und Nike Training Club nennt zusätzlich „Gesundheits- oder Wellness-Themen“. Aussagen über typische Altersfreigaben von Kamera-Apps lassen sich aus dieser Stichprobe nicht ableiten.
7. **Datenschutz-Etiketten.** Fast alle Apps geben Gesundheit und Fitness als mit Nutzer verknüpfte Daten an. Mehrere Apps listen zusätzlich Standort und Kontaktinformationen. Die Etiketten sind Entwicklerangaben, die laut Store nicht von Apple verifiziert wurden. Eine Bewertung der Datenschutzqualität ist damit nicht möglich.
8. **Auffälligkeit Store-Anzeigen.** Zwift zeigt nur Englisch, Coach's Eye nur 5 Bewertungen (US-Store zeigte 33). Fitbod zeigt im DE-Store 1.771, im US-Store laut Suche etwa 291.000 Bewertungen. Solche Abweichungen sind Storefront- oder Zeitpunkteffekte und dürfen nicht als Markttatsache gelesen werden.

## 4. Auswertung für KYDON (vorsichtig)

- **Relevanz:** Die Store-Daten zeigen, dass etablierte Trainings- und Laufapps (Strava, Nike, Hevy, Strong, Freeletics) auf dem Markt sind und hohe Bewertungszahlen haben. Eine Leistungsdiagnostik-App mit Kamera müsste sich gegen diese Reichweite durchsetzen.
- **Kamera-Analyse-Wettbewerb:** Die direkten Wettbewerber (Onform, Coach's Eye, My Jump Lab) sind klein und zeigen wenig öffentliche Resonanz. Das kann auf geringe Nachfrage hindeuten, aber auch auf eine kleine Nische mit wenig Store-Präsenz. Die Store-Zahl kann das nicht unterscheiden.
- **Keine Schlussfolgerung über Nutzung oder Umsatz.** Bewertungszahlen sind keine Downloads und kein Umsatz. Das Verhältnis Bewertungen zu Installationen ist nur über Play möglich, und dort fehlen die Daten.

## 5. Grenzen der Erhebung

- **Gerundete Anzeigen:** Store-Zahlen sind gerundet (z. B. „80.843“ exakt angezeigt, „3.077“ ebenfalls, aber Bewertungsdurchschnitt auf eine Nachkommastelle). Die Werte stammen von Momentaufnahmen.
- **Storefront:** Alle Werte stammen aus dem deutschen Store. Andere Länder können abweichen, wie die US-Suchergebnisse zeigen.
- **Zeitpunkt:** Abrufdatum 21.12.2026. Versionsdaten sind relativ („vor X Tagen“) und ändern sich.
- **Play-Store:** Nicht erhebbar, weil die Seiten im WebFetch abgeschnitten wurden. Eine Alternative über offizielle Wege besteht nicht ohne Konto oder API-Schlüssel, die das Paket ausschließt.
- **Datenschutz-Etiketten:** Entwicklerangaben, nicht verifiziert.
- **Stichprobe:** 18 von geplanten 30 iOS-Apps. Die Auswahl ist nicht repräsentativ und enthält keine Kampfsport-Apps mit Kamera-Analyse, weil dazu keine verlässliche App-ID gefunden wurde.
- **Keine Rezensionstexte:** Es wurden keine Texte erfasst. Eine Aussage über „kritische Bewertungen im Textauszug“ ist daher nicht möglich; die Auswertung beruht allein auf den Kennzahlen.

## 6. Nicht erhebbare Store-Daten

- Play-Store: Installationsspanne, Bewertungen, Aktualisierungsdatum, Altersfreigabe und Datenschutz-Hinweis (alle sechs Seiten; eine Paket-ID nicht verifiziert).
- Abo-Monatspreis: bei Nike Training Club, Garmin Connect, Polar Flow nicht angezeigt; bei Fitbod, Freeletics, Sworkit, Zwift, Coach's Eye nicht eindeutig zuordenbar.
- Keine Erfassung von Downloads, Umsatz oder aktiven Nutzern: nicht öffentlich.
