# Gegenprüfung der Rechenkorrekturen (`cloud/s-korrektur-mathe`)

Geprüfter Stand: Produktcode von e2e98d18 gegen 03c1b743. Unabhängige Gegenprüfung ohne Produktcode. Dies ist keine Abnahme.

## 1. Urteil

**Zweig freigabereif: ja, zusammen mit dem Registerzweig; kein Hindernis.** Alle 15 Korrekturen rechnen richtig oder sind auf der sicheren Seite.
R1 sollte vor der Auslieferung behoben werden, weil der neue Hinweis bei alten Schwimmergebnissen dem gezeigten Wert widerspricht. Allein, ohne
Registerzweig, fehlt die Erhöhung der Rechenfassung (R2). Der Registerzweig selbst ist nach Teil L noch nicht freigabereif.

| Nr. | Schwere | Befund |
|---|---|---|
| R1 | mittel | M-B25: Alte unmögliche CSS-Werte zählen weiter, daneben steht «Belastbar — … es gibt kein Schwellentempo» |
| R2 | mittel | M-B25: `DERIVE_VERSION` nicht erhöht, obwohl derselbe Rohwert jetzt ein anderes Ergebnis gibt |
| R3 | mittel | Supersatz: Ein übrig gebliebener Buchstabe zieht eine fremde Übung in die neue Gruppe; alter Zustand, bei M-E01 nicht miterfasst |
| R4 | klein | M-D07: Grenze jetzt deutlich zu streng; nirgends angezeigt |
| R5 | klein | `compareSections` (Laufanalyse, erste gegen zweite Hälfte) rechnet weiter mit 1,96; gleicher Fehler wie M-D06, sichtbar |
| R6 | klein | M-C05: Bei Ablehnung kann «60 s» oder «5,0 %» danebenstehen |
| R7 | klein | `docs/sprint/MATHEMATIK-PRUEFUNG.md` nennt die 15 Fälle weiter als abweichend |

**Die sechzehnte Abweichung gibt es nicht.** Der Zweig behebt 15 Fälle. B11 ist hier nicht behoben: `derive.ts` ist unverändert, der Prüffall
bleibt als bekannter Mangel markiert. Eine naheliegende Erklärung: Gegen den alten Code sind 16 **Prüffälle** rot, weil M-C15 zwei hat.

## 2. Urteil je Fall

Eigene Rechnung mit eigenem Code (Kalender, Median, t-Verteilung durch Integration, Rundenablauf). «Alt» und «neu» sind die Abweichungen von dieser
Rechnung. Alle zugehörigen Prüffälle sind gegen den alten Code rot und gegen den neuen grün.

| Fall | Alt | Neu | Urteil |
|---|---|---|---|
| M-A01 18-Monats-Fenster | 27 von 1461 Stichtagen falsch | 0 | richtig, auch Schaltjahr und Monatsende |
| M-A02 Median im Gruppenbericht | 377 von 400 | 0 | richtig; Bildschirm: 89,6 und 100 → 94,8 |
| M-A03 Muster ab 50 % | 50 von 101 zählte als Muster | 0 | richtig; genau 50 % zählt, unter vier Personen nie |
| M-B25 CSS | 163 von 525 mit Wert trotz 400 m < 2 × 200 m | 0 | Rechnung richtig; R1, R2 |
| M-B49 Schlagzähler | 1358 von 3000 | 0 | richtig; unter fünf Proben kein Wert |
| M-C03 Messtag | Zürich 21, Auckland 225, Honolulu 154 von je 400 | 0 | richtig in vier Zeitzonen |
| M-C04 Befinden, 1 Punkt | 218 von 18 000 | 0 | richtig; genau 1 Punkt meldet |
| M-C05 HRV 60 s und 5 % | 33 von 4000 | 0 | richtig; genau 60 s und genau 5 % gelten; R6 |
| M-C15 Gangband | 95-%-Band deckt bei drei Kontakten 81 % ab | 94 bis 96 % | richtig; zwei Kontakte: kein Wert |
| M-D03 RPE 9,5 | 1 in Reserve | 0 | richtig |
| M-D05 Band Bewegungsumfang | zwei Wiederholungen: 72 % Abdeckung | 95 bis 96 % | richtig; eine Wiederholung: kein Band |
| M-D06 erste gegen letzte Wiederholungen | Falschalarm 13 % bei drei gegen drei | 4 % | richtig (Welch) |
| M-D07 Seitenunterschied | Falschalarm 14 % bei je zwei | 0,4 % | sicher, aber zu streng: R4 |
| M-E01 Verbinden nach oben | 3258 von 4659 Mustern | 0 | richtig; offen R3 |
| M-E02 Ablauf nach dem Lösen | 1199 von 6000 | 0 | richtig, Reihenfolge und Pause |

**Quellen.** CSS: Wakayoshi 1992 (nach PubMed, Abstract, [10.2114/ahs1983.11.301](https://doi.org/10.2114/ahs1983.11.301)) bestimmt sie als Steigung der Geraden aus
Strecke und Zeit; Toubekis 2006 (nach PubMed, Abstract, [10.1055/s-2005-837487](https://doi.org/10.1055/s-2005-837487)) auch aus 200 und 400 m. Daraus folgt
200 / (T400 − T200). Eine Grenze «400 m mindestens doppelt so lang» nennt keine der beiden; sie folgt daraus, dass die CSS sonst schneller als das 200-m-Tempo
wäre. RPE: Zourdos 2016 (nach PubMed, Abstract, [10.1519/JSC.0000000000001049](https://doi.org/10.1519/JSC.0000000000001049)): 10 = 0, 9 = 1. Die halben Stufen
sind im Volltext von Helms 2018 beschrieben ([10.3389/fphys.2018.00247](https://doi.org/10.3389/fphys.2018.00247)): 9,5 = keine weitere
Wiederholung, aber etwas mehr Last möglich; 8,5 = 1 bis 2. Die App nimmt dort 2; das liegt im Bereich. Die übrigen Fälle sind reine Rechenregeln
(Median, Kalender, t-Verteilung, Welch) oder Festlegungen der App.

## 3. Befunde

**R1.** Gespeichert sind 200 m in 200 s und 400 m in 350 s mit dem alten Wert 75 s/100 m. Am Bildschirm in de, fr und sv:

- Ergebnis: «75 s/100 m» und darunter «Datenqualität: Belastbar — … es gibt kein Schwellentempo».
- Verlauf, Werteliste, Testdetails, Performance, Einseiter und Bericht: derselbe Wert ohne Hinweis. Werteliste und Bericht: «+21,1 %». Analyse: «Neue Bestleistung».
- Trainervergleich: Die Ausdauerachse steht mit dem alten Wert auf 100, also «eigener Höchststand».
- CSV (Code gelesen): Wert mit Status `valid`, ohne Grund.

Dass die gespeicherte Zahl bleibt, ist richtig. Falsch ist, dass sie weiter als Bestwert zählt; jeder spätere gültige Test wirkt dagegen schlechter.
**Vorschlag:** Bei diesem Grund Status «fraglich», ein Zusatz wie «nach alter Regel gespeichert», und den Wert aus Bestwert, Veränderung und Verlauf
nehmen, so wie es für neu definierte Kennzahlen schon gibt (`outdatedMetric`). Die Liste `REDEFINED` allein passt nicht: Sie
würde auch die unveränderten gültigen CSS-Werte sperren. Neue Eingaben sind sauber: «—», «Unvollständig», Grund genannt.

**R2.** Die Regel in `metricContract.ts` verlangt die Erhöhung. Der Registerzweig bringt '2026.12.4' mit. Werden beide zusammen ausgeliefert, genügt das; der
Kommentar zur Fassung sollte CSS mit nennen.

**R3.** Übungen 1 und 2 sind verbunden (A). Übung 2 löschen, danach die beiden letzten Übungen verbinden: Alle drei stehen in «Supersatz A», auch Übung 1
(Bildschirm). Ursache: Löschen lässt den Buchstaben an Übung 1 stehen, und beim Verbinden gilt er als frei. 2874 von 16 050 Mustern mit
einem einzelnen Buchstaben sind betroffen, vorher 7512. **Vorschlag:** beim Verbinden auch einzelne Buchstaben als belegt zählen; steht einer an der oberen
Übung, darf er übernommen werden, wenn ihn sonst keine trägt.

**R4.** Die Grenze ist die Summe zweier Einzelbänder statt des Bandes der Differenz. Beispiel, Unterschied 8 Grad, Streuung 2 Grad:

| Wiederholungen je Seite | erkannt, App | erkannt, Welch | Falschalarm App / Welch |
|---|---|---|---|
| 2 | 7 % | 33 % | 0,4 / 2,2 % |
| 3 | 44 % | 89 % | 0,5 / 3,6 % |
| 4 | 84 % | 99 % | 0,7 / 4,7 % |

Vorschlag: derselbe Welch-Rechenweg wie bei M-D06. Kein Bildschirm zeigt den Wert, deshalb klein.

**R5.** Bei drei Werten je Hälfte und kleinem Kettenfehler 12 % statt 5 % Falschalarm, bei sechs 8 %. Ist der Kettenfehler doppelt so gross wie die Streuung, bleiben 5 bis 6 %.
Sichtbar in der Laufanalyse unter «Abschnitte». Kein Teil des Auftrags, aber dieselbe Rechnung.

**Kleinere Randfälle ohne eigenen Befund:** Genau 400 m = 2 × 200 m ergibt weiter einen Wert (CSS gleich 200-m-Tempo). Im Supersatz zählen Aufwärmsätze als erledigte
Runde mit. Andere Auswertungen nehmen den Messtag weiter aus der UTC-Zeit (`performedAt.slice(0, 10)`, etwa in `cockpit.ts` und `weekReview.ts`); das ist
derselbe Fehlertyp wie M-C03 und sollte eigens geprüft werden.

## 4. Gespeicherte alte Werte

Unverändert. Der Zweig berührt weder Schema noch Migrationen. Alte CSS-Ergebnisse standen nach neun aufgerufenen Seiten mit denselben Zahlen und derselben Fassung im Speicher.
Bewegungssätze behalten ihre gespeicherten Bänder; alte und neue Sätze können deshalb verschieden gerechnete Urteile tragen (`romCh`, Seitenunterschied, beide nicht
angezeigt). Das angezeigte «± x» im Bewegungsverlauf wird jedes Mal neu gerechnet.

## 5. B11 und Zusammenführen

**Es gilt die Fassung des Registerzweigs** (Sprungleistung nur bei beidbeinigem Absprung, Fassung 2026.12.4). Eine zweite Fassung gibt es nicht, der Mathe-Zweig enthält an der
Stelle noch den alten Code.

Probe-Zusammenführung mit f1daecdc, ohne Commit: **kein Textkonflikt und kein stiller Konflikt gefunden.** `derive.ts` übernimmt die Registerfassung. In `hrv.ts` kommen beide
Änderungen richtig zusammen (Median der ersten fünf Schläge, ungerundete Grenzen). Typprüfung und sieben Sprachen ohne Befund; ausgewählte Prüffälle auf dem
zusammengeführten Stand ohne Fehler (zwei Läufe mit 313 und 123, einzelne doppelt; `mathematik-d` nur teilweise). Als bekannte Mängel bleiben dort M-B05, M-B58, M-C07 und M-C14 markiert.

## 6. M-C14 (Riegel aus dem längsten Rennen)

Die Formel von Riegel (gelesen über Drake 2022, [10.1101/2022.08.31.506028](https://doi.org/10.1101/2022.08.31.506028)) rechnet von **einem** Ergebnis auf eine andere
Strecke und schreibt weder das längste noch ein bis zu 365 Tage altes Rennen vor. Ich empfehle, beide Enden der Spanne aus demselben jüngsten geeigneten Lauf zu
rechnen oder, falls das längste Rennen bleiben soll, dessen Strecke und Datum daneben zu nennen.

## 7. Prüfläufe und Grenzen

- `mathematik-a` bis `-e`: neuer Code 332 bestanden; alter Code 316 bestanden, 16 rot, genau die Prüffälle der 15 Korrekturen.
- Betroffene Bereiche auf e2e98d18 (Gang, Bewegung, Befinden, HRV, Bereitschaft, Bewertung, Supersatz, Import, Schema, Gruppen, eigener Plan, Referenzen): 202 bestanden, einer übersprungen.
- `npm run lint` und `checkLocale` ohne Befund. Der neue Text `quality.cssOrder` ist in den acht Sprachen sinngleich.
- Am Bildschirm bei 320 px: M-B25 (de, fr, sv), M-A02, M-E01 und R3 (de). Kein seitliches Überlaufen.
- **Nur gerechnet, nicht am Bildschirm:** alle übrigen Fälle, darunter die Bänder im Bewegungsverlauf und die HRV-Ablehnung (R6 aus dem Code gelesen).
- Nicht ausgeführt: volle Prüfsammlung, andere Browser, echte Kamera- und Gurtmessungen. Übersetzungen durch Muttersprachler sind nicht geprüft.
