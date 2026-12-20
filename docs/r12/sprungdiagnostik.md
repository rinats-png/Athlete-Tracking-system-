# R12.12 Sprungdiagnostik per Kamera (M25) — experimentell

Stand: R12.12, Speichern R12.12b, Rauschverschiebung behoben R12.R; Auswertungsfassung `JUMP_ANALYSIS_VERSION = 0.2.0`
(0.1.0 bis R12.R).
**Entwicklungsstufe 3 (synthetisch geprüft).** Das Verfahren wurde nicht mit realen Aufnahmen
geprüft (Stufe 4) und nicht gegen Kontaktmatte oder Kraftmessplatte validiert (Stufe 5). Der Bereich ist
nur im Vorschaubau sichtbar (`VITE_TRAINING_PLAN=preview`, Freigabe `JUMP_VALIDATION.review = unreviewed`).
Jeder Wert erscheint mit Band und dem Hinweis «nicht validiert». Als Testergebnis wird nichts gespeichert;
auf Tipp speichert der Bildschirm eine Zusammenfassung in den Bewegungsdaten (Art `jump`, R12.12b, §8).

| Ort | Inhalt |
|---|---|
| `src/domain/jump.ts` | Fachlogik (rein): Zeitbasis, Bodenlinie, Ereignisse, Unsicherheit, Werte, Hinweise, Prüfprotokoll, gespeicherte Zusammenfassung (`jumpEntry`) |
| `src/data/jumpValidation.ts` | Quellen (DOI) und Prüf-Gate `JUMP_VALIDATION` |
| `src/features/motion/jumpRun.ts` | Video Bild für Bild lesen, Körperpunkte je Bild (MediaPipe Pose «full», auf dem Gerät) |
| `src/features/motion/JumpAnalysisScreen.tsx`, `JumpResult.tsx`, `JumpFrameEditor.tsx` | Bildschirm `/plan/sprung`, Ergebnis, Bild-für-Bild-Korrektur |
| `tests/jumpSynthetic.ts` | künstlicher Springer mit bekannter Wahrheit |
| `src/features/motion/MotionEntryList.tsx` | Liste der gespeicherten Sprünge (mit Lauf und Hantel gemeinsam) |
| `tests/jump.spec.ts` | 41 Fachlogik-Prüffälle (9 davon zur gespeicherten Zusammenfassung, 2 zur Rauschverschiebung R12.R) |
| `tests/jumpScreen.spec.ts` | 2 Oberflächen-Prüffälle (Vorschaubau) |

Erreichbar über den Plan-Hub («Sprung per Kamera», nur Vorschau) neben dem Hantelweg.

---

## 1. Messprinzip (gilt für alle Tests)

Gemessen wird die **Flugzeit**. Daraus werden die übrigen Werte berechnet.

- **Absprung** = der letzte Fuß verlässt den Boden. **Landung** = der erste Fuß berührt ihn wieder.
  So definiert es auch eine Kontaktmatte.
- **Fußpunkte**: Ferse und Fußspitze (MediaPipe-Punkte 29–32) beider Seiten. Je Punkt wird die Höhe über der
  **Bodenlinie** bestimmt, und zwar gegen das eigene Standniveau des Punkts. Ferse und Fußspitze liegen im Modell
  nicht gleich hoch.
- **Bodenlinie** y = a + b·x:
  - Das Niveau kommt aus dem ruhigen Stand (≥ 0,3 s, Hüfte und Fuß ruhig).
  - Die Neigung kommt aus der Fußlinie Ferse → Fußspitze im Stand (höchstens 10°). Beim Standweitsprung kommt sie
    aus mehreren Standorten.
  - Beim Niedersprung kann der Clip ohne Stand auf dem Boden enden. Dann wird das Niveau aus dem Bodenkontakt
    selbst genommen (98. Perzentil) und der Hinweis `floor_from_contact` gezeigt.
  - Nur die tiefsten Punkte gelten als «am Boden». Ein gehaltener Fuß (einbeinig) wird gegen den Boden gemessen.
- **Schwelle**: thr = max(3σ, 1 % Beinlänge, 1 px). σ ist die Streuung der Fußpunkte im ruhigen Stand.
  Kontakt- und Flugabschnitte ergeben sich aus der Höhe des tiefsten Fußpunkts gegen diese Schwelle. Flüge unter
  60 ms oder ohne deutliche Höhe (< max(2·thr, 3 % Beinlänge)) werden mit den Nachbarkontakten zusammengelegt.
- **Ereigniszeitpunkt (Knickmodell)**: Die Schwelle allein meldet den Absprung zu spät und die Landung zu früh,
  denn ein Fuß knapp über dem Boden liegt noch unter der Schwelle. Deshalb wird um die Schwellenklammer ein
  Knick angepasst:
  - Modell: vor dem Ereignis Höhe 0, danach gerade Bahn v·(t − t₀).
  - Kleinste Quadrate über bis zu 5 Bodenbilder und 3 Luftbilder, nur Bilder mit Messwert.
  - Der Suchbereich für t₀ reicht drei Bilder über die Klammer hinaus, mit 121 Stützstellen.
  - t₀ liegt zwischen zwei Bildern. Es ist keine Bildnummer, sondern eine Zeit.
  - Seit R12.R in zwei Durchgängen mit erwarteter Bodenlage des Minimums (§6, Nachtrag R12.R).

### Formeln und Quellen

| Größe | Formel | Quelle |
|---|---|---|
| Sprunghöhe | h = g · T² / 8 (T Flugzeit, g = 9,81 m/s²) | Bosco, Luhtanen & Komi 1983, [doi:10.1007/BF00422166](https://doi.org/10.1007/BF00422166); Code `fieldPhysiology.jumpHeightFromFlightTime` |
| Reactive Strength Index | RSI = Sprunghöhe / Bodenkontaktzeit (m / s) | Flanagan & Comyns 2008, [doi:10.1519/SSC.0b013e318187e25b](https://doi.org/10.1519/SSC.0b013e318187e25b); Zuverlässigkeit am Niedersprung Markwick et al. 2015, [doi:10.1123/ijspp.2014-0265](https://doi.org/10.1123/ijspp.2014-0265); Code `fieldPhysiology.reactiveStrengthIndex` |
| Grenze der Flugzeitmethode | Landen mit stärker gebeugten Gelenken verlängert T und überschätzt h | Linthorne 2001, [doi:10.1119/1.1397460](https://doi.org/10.1119/1.1397460) |
| Video als Messverfahren (mit Handmarkierung, 120–240 B/s) | — | Balsalobre-Fernández et al. 2015, [doi:10.1080/02640414.2014.996184](https://doi.org/10.1080/02640414.2014.996184); Gallardo-Fuentes et al. 2016, [doi:10.1519/JSC.0000000000001304](https://doi.org/10.1519/JSC.0000000000001304); Haynes et al. 2019, [doi:10.23736/S0022-4707.18.08195-1](https://doi.org/10.23736/S0022-4707.18.08195-1) |
| Beinlänge als Maßstab (Zeitbasis-Prüfung) | Rahmen 0,60–1,02 m für Ober- + Unterschenkel | Winter 2009, [doi:10.1002/9780470549148](https://doi.org/10.1002/9780470549148) (Segmentproportionen; **Volltext nicht geprüft**) |
| Vergleich mit Referenzgerät (Prüfplan §5) | Bland-Altman: mittlere Abweichung, Übereinstimmungsgrenzen | Bland & Altman 1986, [doi:10.1016/S0140-6736(86)90837-8](https://doi.org/10.1016/S0140-6736(86)90837-8) |

Autoren und DOI aller Quellen wurden über Crossref geprüft. Die Volltexte wurden nicht geprüft
(`fullTextChecked: false`). Die Video-Quellen belegen, dass Hochgeschwindigkeitsvideo **mit Handmarkierung**
gegen Messgeräte bestehen *kann*. Dass **dieses** automatische Verfahren es tut, belegen sie nicht.

Es werden **keine Normwerte** gezeigt, keine Einstufung («gut/schlecht») und keine Aussagen zu Verletzungsrisiken.

---

## 2. Zeitbasis und Zeitlupe

- **Echte Bildzeitstempel**: `eachFrame` liest über `requestVideoFrameCallback` die `mediaTime` jedes Bildes.
  Fällt der Browser auf den Suchmodus zurück (gesuchte Zeitpunkte statt Bildzeitstempel), werden **keine Werte**
  gezeigt (`timing: 'seek'`).
- **Zeitlupenfaktor**: Manche Telefone speichern Zeitlupen mit gedehnten Zeitstempeln, etwa 240 B/s als
  30-B/s-Datei (Faktor 8). Der Nutzer wählt den Faktor (1, 2, 4, 8). Gezeigt werden die Dateibildrate und die
  echte Bildrate (Datei × Faktor). Die Bildrate kommt aus dem **Median der Zeitstempelabstände**, nicht aus der
  Containerangabe.
- **Mindestbildrate** `JUMP_MIN_FPS = 100` echte B/s, sonst keine Werte (`fps`). Das ist eine gesetzte
  Entwurfsgrenze, nicht vermessen. Sie richtet sich nach der Laufanalyse (`GAIT_MIN_FPS.contact`) und nach den
  geprüften Video-Verfahren (120–240 B/s).
- **Plausibilitätsprüfung des Faktors** (`timeBaseCheck`):
  - Im Flug beschreibt die Hüfte eine Parabel mit g. Angepasst wird über die mittleren 70 % der Flugzeit.
  - Der Maßstab ist die Beinlänge in Pixeln mit dem Rahmen 0,60–1,02 m und der Toleranz ×/÷ 1,6.
  - Passt die Bahn nicht, gilt die Zeitbasis als `inconsistent`: Werte werden verweigert, und der passende
    übliche Faktor wird vorgeschlagen (Knopf «Mit Faktor n neu rechnen»).
  - Das ist eine **Plausibilitätsprüfung, keine Messung**. Sie erkennt Faktorfehler ab ×2 (g ×4 oder ÷4), aber
    keine kleinen Fehler.
- **Unregelmäßige Bildabstände**: Weichen mehr als 10 % der Abstände über 25 % vom Median ab, erscheint der
  Hinweis `irregular_frames`. Bilder werden **nie aufgefüllt**. Eine Lücke am Ereignis vergrößert das Band.
- **Leselimit**: Gelesen werden höchstens 2400 Bilder (`JUMP_MAX_FRAMES`, Rechenzeit am Telefon). Das sind
  bei 240 B/s 10 s echte Zeit.

---

## 3. Messunsicherheit

Jedes Ereignis hat eine halbe Bandbreite u:

```
u = max(Δt, Lücke) + min(2σ / v, 3·Δt)
```

- **Δt** = Median-Bildabstand in echter Zeit. Jedes Ereignis liegt zwischen zwei Bildern, daher mindestens
  ± ein Bildintervall.
- **Lücke** = Abstand der beiden Bilder mit Messwert, die t₀ einschließen. Fehlen dort Bilder, wird u
  entsprechend größer, und es erscheint der Hinweis `event_gap`, wenn die Lücke > 1,5·Δt ist.
- **2σ / v** = Zeitfehler aus dem Rauschen der Fußpunkte. σ ist die Streuung im Stand, v die Fußgeschwindigkeit
  aus dem Knickmodell. Gedeckelt auf 3·Δt.
- **Handmarkierung**: t = Mitte zwischen den beiden Bildern, u = ein Bildabstand (mindestens Δt).

Fortpflanzung (ungünstigster Fall, keine quadratische Addition):

| Wert | Band |
|---|---|
| Flugzeit T | T ± (u_Absprung + u_Landung) |
| Höhe | h(T − u_T) … h(T + u_T); relative halbe Breite ≈ 2·u_T / T |
| Kontaktzeit t_c | t_c ± (u_Landung + u_Absprung) |
| RSI | h_lo / t_c,hi … h_hi / t_c,lo |
| Standweite d | 1,96·√2·σ / (px/m) + d · 2·Tipp / Kalibrierstrecke (Tipp = 0,5 % der längeren Bildseite je Punkt) |

**Verweigerung statt Scheingenauigkeit** (`JumpValue.shown = false`, mit Grund):

| Grund | Wann |
|---|---|
| `timing` | Suchmodus, < 10 Bilder, < 100 echte B/s |
| `timebase` | Zeitlupenfaktor passt nicht zur Schwerkraft |
| `implausible` | Flugzeit außerhalb 0,1–1,0 s, Kontaktzeit außerhalb 0,05–1,5 s, Weite außerhalb 0,2–4 m (gesetzte Plausibilitätsgrenzen, **keine Normen**) |
| `band` | relative halbe Bandbreite > 10 % (`JUMP_MAX_REL_BAND`, gesetzt) |

Was daraus folgt (rechnerisch, ohne Rauschanteil, also im günstigsten Fall):

- **240 B/s**: u_T ≥ 8,3 ms. Höhe nur ab T ≥ 0,17 s (h ≈ 3,4 cm). Kontaktzeit nur ab ≥ 83 ms.
  Beispiel T = 0,50 s → h = 30,7 cm (29,6–31,7).
- **120 B/s**: u_T ≥ 16,7 ms. Höhe nur ab T ≥ 0,33 s (h ≈ 13,6 cm). Kontaktzeit nur ab ≥ 167 ms.
  Beispiel T = 0,50 s → 30,7 cm (28,7–32,7).

**Empfehlung**: 240 B/s, wenn das Telefon es kann. Der Bildschirm nennt «120 oder 240» und die Grenze von
100 B/s. Wie viel bei 120 B/s verweigert wird, zeigt §6.

Das Band ist eine **Abschätzung unter dem Modell** (rigider Fuß, gaußsches Punktrauschen). Es ist kein
garantiertes Intervall. Wie oft es reale Referenzwerte enthält, misst erst der Prüfplan in §5.

---

## 4. Die Tests

Allgemeiner Aufbau:

- Telefon auf Stativ, **seitlich**, Linse etwa auf Hüfthöhe.
- Ganzer Körper mit beiden Füßen im Bild, Füße nicht verdeckt, Kamera fest (nicht aus der Hand).
- Vor und nach dem Sprung etwa eine Sekunde ruhig stehen (die Erkennung braucht ≥ 0,3 s).
- Nur eine Person im Bild.

### 4.1 Countermovement Jump (CMJ) — Stufe 3

- **Ablauf**: Stand, Ausholbewegung, Sprung, Landung, Stand.
- **Erkennung**: längster Flug. Weitere Flüge ergeben den Hinweis `several_jumps`.
- **Werte**: Flugzeit, Höhe, Fußtiming links/rechts, Bewegungstiefe, Bildwinkel.

### 4.2 Squat Jump (SJ) — Stufe 3

- **Ablauf**: Halten in der Hocke, Sprung ohne Ausholbewegung. Der Katalog nennt 3 s Halten.
- **Werte**: wie CMJ.
- **Zusätzliche Hinweise**:
  - `sj_no_hold`: Vor dem Absprung gibt es keinen ruhigen Abschnitt ≥ 0,5 s mit gebeugten Beinen (Hüfte
    > 10 % Beinlänge unter dem Stand). Die 0,5 s sind ein **Erkennungsparameter, keine Norm**; die
    3-s-Vorgabe wird nicht geprüft.
  - `sj_countermovement`: Die Hüfte sinkt nach dem Halten um mehr als max(3 % Beinlänge, 3σ).

### 4.3 Niedersprung (Drop Jump, DJ) — Stufe 3

- **Ablauf**: vom Kasten fallen lassen, Landung, sofort abspringen, landen.
- **Erkennung**: Landung → Absprung → Landung.
  - Vor dem ersten Bodenkontakt muss der Fuß ≥ 8 % Beinlänge über dem Boden gewesen sein, sonst `dj_no_drop`.
  - Endet der Clip ohne Stand, siehe Bodenlinie aus dem Kontakt (§1).
- **Werte**: Kontaktzeit, Flugzeit, Höhe, RSI (alle mit Band). Die Boxhöhe gibt der Nutzer ein; sie steht nur
  im Protokoll.

### 4.4 Sprungserie (Repeated Jump, RJ) — Stufe 3

- **Ablauf**: mehrere Sprünge hintereinander. Mindestens zwei vollständige Sprünge, sonst `too_few_jumps`.
- **Werte** je Sprung: Flugzeit, Höhe, Kontaktzeit zum vorherigen Sprung, RSI.
- **Zusammenfassung**: Mittel der gezeigten Werte (Band = Mittel der Grenzen) und bester Sprung.
- Bei 120 B/s fallen viele Werte mit Grund `band` weg, weil kurze Flüge und Kontakte ein zu breites Band haben
  (siehe §6).

### 4.5 Einbeiniger Sprung — Stufe 3

- **Ablauf**: auf einem Bein stehen, springen, landen.
- **Erkennung**: Das springende Bein ist der Fuß, der beim Absprung zuletzt am Boden ist. Stehen beide Füße
  am Boden, erscheint `single_both_feet`.
- **Seitenvergleich**: Zwei Aufnahmen (links und rechts) werden im Bildschirm verglichen (`sideDifference`).
  Ein Unterschied gilt nur dann als Unterschied, wenn sich die Bänder **nicht** überlappen (Regel 7). Es gibt
  keinen Prozent-Grenzwert und keine Asymmetrie-Norm.
- Bei 120 B/s und üblichen einbeinigen Flugzeiten (~0,35 s) wird die Höhe fast immer verweigert (§6).

### 4.6 Standweitsprung (SLJ) — Stufe 3, nur mit Kalibrierung

- **Ablauf**: beidbeinig aus dem Stand nach vorn springen, Kamera seitlich zur Sprungrichtung.
- **Kalibrierung**: Der Nutzer tippt zwei Bodenpunkte in der Sprungebene an und gibt ihren Abstand in Metern
  ein. Je länger die Strecke, desto kleiner der Maßstabsfehler.
- **Weite**: Gemessen wird von der vorderen Fußspitze beim Absprung (Median der letzten 3 Bilder) bis zur
  hintersten Ferse am Boden in den 0,3 s nach der Landung, entlang der Bodenlinie.
  - Die feste Lage der MediaPipe-Fußpunkte gegenüber der realen Zehen- und Fersenkante ist **nicht
    vermessen**. Der Fehler ist systematisch und nicht im Band enthalten.
- **Keine Höhe**: Die Haltung bei Absprung und Landung ist verschieden, daher gilt h = gT²/8 nicht.
- Ohne Kalibrierung wird keine Weite gezeigt.

### 4.7 Bewegung (alle Tests mit Körperpunkten) — Stufe 2 (Tiefe: Stufe 3)

- **Bewegungstiefe**: tiefste Hüfte vor dem Absprung gegen den Stand, relativ zur Beinlänge. Synthetisch geprüft.
- **Kleinster Knie- und Hüftwinkel** vor dem Absprung und Kniewinkel nach der Landung:
  - **Bildwinkel (2D)** auf der kameranahen Seite, gleitender Median ±25 ms.
  - Keine anatomischen Winkel, kein Technikurteil, keine Idealwerte.
  - Synthetisch nur auf Plausibilität geprüft (40°–150°), nicht gegen eine Wahrheit.
- **Landehaltung**: Liegt die Hüfte bei der Landung > 3 % Beinlänge tiefer als beim Absprung, erscheint
  `landing_flexed`: Die Flugzeitmethode überschätzt dann die Höhe (Linthorne 2001). Das ist ein Messhinweis,
  keine Bewertung.
- **Fußtiming links/rechts** (beidbeinige Tests):
  - Absprung und Landung je Fuß, mit dem Knickmodell je Fuß.
  - Der Unterschied gilt nur als Unterschied, wenn er größer als die Summe beider Bänder ist.
  - Synthetisch erkannt: 30 ms Versatz (Unterschied −27 … −37 ms gegen ein Band von ≈ 14 ms bei 240 B/s).
    Ohne Versatz liegt der Unterschied immer im Messfehler.

### 4.8 Bild-für-Bild-Korrektur — Stufe 3

- Jedes Ereignis ist ein Chip.
- Das Bild an der Stelle zeigt Fußpunkte und Bodenlinie. Darunter liegt die Zeitleiste der Fußhöhe mit
  Schwelle und Ereignismarken; ein Tipp springt an die Stelle.
- Knöpfe: ±1 und ±10 Bilder, «hier setzen», «Vorschlag wiederherstellen», bei der Serie «Sprung hinzufügen».
- Eine Markierung, die die Reihenfolge bricht, wird abgelehnt (Hinweis).
- Ohne Körperpunkte (Modell nicht geladen oder keine Person erkannt) ist **nur Handmarkierung** möglich. Dann ist
  die Zeitbasis ungeprüft (`timebase_unchecked`).
- Korrigierte Werte sind als «von Hand» markiert. Der Vorschlag bleibt im Protokoll sichtbar (`autoFrame`).

---

## 5. Prüfplan gegen Kontaktmatte oder Kraftmessplatte (für Stufe 4–5)

Das Prüfprotokoll steht bereits zur Verfügung:

- Der Bildschirm nimmt die Flug- und Kontaktzeit des Referenzgeräts an und zeigt sofort, ob der Referenzwert
  im Kamera-Band liegt (`referenceCheck`).
- Download als JSON (`kydon-sprung-<test>-<zeit>.json`): Zeitbasis, Ereignisse (automatisch und korrigiert),
  Werte mit Band, Hinweise, Referenz.
- **Kein Video, keine Körperpunkte.** Nur auf Wunsch, keine Übertragung.

**Aufbau**

- Referenz: Kontaktmatte oder Kraftmessplatte. Bei der Platte Flugzeit aus der Kraftschwelle, gleiche
  Definition wie hier (letzter Kontakt / erster Kontakt).
- Telefon auf Stativ, seitlich, Linse auf Hüfthöhe. Jede Aufnahme zweimal auswerten:
  - mit 240 B/s (oder höchster Zeitlupe),
  - mit 120 B/s, wenn das Gerät beides kann.
- Je Sprung ein Clip. Die Zuordnung zu den Referenzwerten erfolgt über die Reihenfolge. Eine Zeitsynchronisation
  ist nicht nötig, weil Dauern verglichen werden und keine Zeitpunkte.
- Verschiedene Personen, Schuhe, Böden, Lichtverhältnisse und mindestens zwei Telefonmodelle.
- Alle sechs Tests. Beim Standweitsprung ist die Referenz ein Maßband an der Ferse.

**Auswertung** (vor der Studie festlegen, nicht danach):

1. **Bandabdeckung**: Anteil der Referenzwerte im Kamera-Band, getrennt nach Test, Bildrate und automatisch
   oder von Hand. Das ist die Kernaussage des Verfahrens («das Band enthält den wahren Wert»).
2. **Bland-Altman** (Bland & Altman 1986) für Flugzeit, Kontaktzeit, Höhe und RSI: mittlere Abweichung und
   Übereinstimmungsgrenzen, getrennt für die automatischen und die korrigierten Ereignisse.
3. **Verweigerungsrate** je Grund (`band`, `timebase`, …) und je Bildrate.
4. **Korrekturbedarf**: Abstand automatischer → korrigierter Ereignisse in Bildern (`autoFrame` gegen `frame`).
5. Häufigkeit von `landing_flexed`, und ob dort die Abweichung zur Matte systematisch ist.

**Annahme**:

- Welche Übereinstimmungsgrenzen fachlich ausreichen, ist **nicht** hier festgelegt. Die fachliche Prüfung legt
  sie vorher fest. Es wird keine Zahl erfunden.
- Die Freigabe erfolgt mit Namen und Datum in `JUMP_VALIDATION.review`, nicht durch Codeänderung.
- Erst danach gilt Stufe 5. Stufe 6 folgt nach einem Durchgang auf den Zielgeräten unter Zielbedingungen,
  zum Beispiel über den Prüfmodus aus R12.17.
- Bis dahin bleibt der Bereich in der Vorschau.

---

## 6. Synthetische Prüfung (Stufe 3) — Ergebnisse

**Generator** `tests/jumpSynthetic.ts`:

- Seitlich gefilmter Springer, 33 Punkte im MediaPipe-Format.
- Fuß als starrer Körper mit Plantarflexion um die Fußspitze. Im Flug folgt der Knöchel einer Wurfparabel mit g.
- Die Wahrheit (letzter Fuß ab, erster Fuß auf) wird aus dem stetigen Modell auf 0,1 ms bestimmt.
- Variiert werden: Bildrate und Phase, Zeitlupenfaktor, Rauschen, Bildschwankung, Aussetzer, Fenster ohne
  Erkennung, Kameraneigung, Landehaltung, Fußversatz, SJ-Gegenbewegung bzw. ohne Halten, Kasten, Weite.
- Standard: 600 px/m, Beinlänge 0,86 m (≈ 516 px), Rauschen 2 px (≈ 0,4 % der Beinlänge).

**Prüffälle** `tests/jump.spec.ts` — 30 bestanden, 0 übersprungen. Sie decken ab:

- Zeitbasis und Faktor:
  - ×8 richtig und falsch;
  - 480 B/s bei Faktor 4, ausgewertet als 1, ergibt «inconsistent» mit Vorschlag 4;
  - Suchmodus liefert keine Werte.
- Je Test bei 120 und 240 B/s über 6 Zufallsphasen:
  - Ereignisse im Band ≥ 95 %;
  - Flugzeiten im Band ≥ 95 %;
  - weggelassen nur mit Grund `band`.
- Messwerte:
  - Höhe nach Bosco mit Band;
  - DJ-Kontaktzeit und RSI enthalten die Wahrheit;
  - `dj_no_drop`;
  - Serie mit Mittel und bestem Sprung, `too_few_jumps`.
- Testspezifisch:
  - Einbeinig: springende Seite und `single_both_feet`;
  - Standweite im Band, ohne Kalibrierung keine Weite;
  - Bewegungstiefe;
  - SJ-Hinweise;
  - `landing_flexed`;
  - Fußversatz 30 ms.
- Störungen:
  - Lücke am Absprung, bei der das Band die Wahrheit enthält;
  - Aussetzer und Bildschwankung;
  - ohne Person.
- Handmarkierung, Ersetzen und Reihenfolge, nur Handmarkierung.
- Seitenvergleich.
- Protokoll ohne Körperpunkte.
- Freigabe-Gate mit DOI.
- Prüfung des Generators.

**Monte-Carlo** (20 Clips je Rauschstufe, `slowFactor` 1, Skript `scripts/r12/jumpMonteCarlo.ts`, Aufruf im Kopf der Datei; Fehler in Bildintervallen,
+ = später als die Wahrheit; Spalten «Fehler»: Spanne der Mittelwerte über die Rauschstufen, in Klammern der
kleinste und größte Einzelfehler, wo angegeben):

| Test | B/s | Rauschen px | Ereignisse außerhalb Band | Flugzeiten außerhalb Band | weggelassen (`band`) | Absprung Fehler Mittel [min, max] | Landung Fehler Mittel [min, max] |
|---|---|---|---|---|---|---|---|
| CMJ | 120 | 1 / 2 / 3 / 5 | 0/40 in allen | 0/20, 0/20, 0/4, — | 0, 0, 16, 20 | −0,02 … +0,06 [−1,16, +0,73] | −0,01 … −0,16 [−1,21, +0,53] |
| CMJ | 240 | 1 / 2 / 3 / 5 | 0/40 in allen | 0 in allen | 0, 0, 0, 1 | −0,02 … +0,45 [−0,76, +1,89] | −0,05 … −0,30 [−1,27, +1,33] |
| SJ | 120 | 1 / 2 / 3 / 5 | 0/40 in allen | 0/20, 0/20, —, — | 0, 0, 20, 20 | +0,01 … +0,23 | −0,01 … −0,08 |
| SJ | 240 | 1 / 2 / 3 / 5 | 0, 0, 0, 1/40 | 0 in allen | 0, 0, 0, 2 | 0,00 … +0,47 | −0,13 … −0,81 [−2,82, +0,35] |
| DJ | 120 | 1 / 2 / 3 / 5 | 0/60 in allen | 0/20, 0/20, 0/4, — | 0, 0, 16, 20 | −0,06 … +0,03 | −0,03 … −0,19 |
| DJ | 240 | 1 / 2 / 3 / 5 | 0, 0, 0, 1/60 | 0 in allen | 0, 0, 0, 1 | +0,05 … +0,55 | −0,08 … −0,54 |
| RJ (4 Sprünge) | 120 | 1 / 2 / 3 / 5 | 0/160 in allen | 0/40, —, —, — | 40, 80, 80, 80 | 0,00 … +0,21 [−2,20, +1,02] | 0,00 … −0,12 |
| RJ (4 Sprünge) | 240 | 1 / 2 / 3 / 5 | 0, 0, 1, 3/160 | 0/80, 0/80, 0/53, — | 0, 0, 27, 80 | +0,02 … +0,96 [−0,79, +2,85] | −0,10 … −0,89 |
| Einbeinig (T = 0,35 s) | 120 | 1 / 2 / 3 / 5 | 0/40 in allen | — | 20 in allen | −0,06 … −0,27 [−1,93, +0,93] | +0,03 … +0,19 |
| Einbeinig (T = 0,35 s) | 240 | 1 / 2 / 3 / 5 | 0, 0, 1, 1/40 | 0/20, 0/16, 0/2, — | 0, 4, 18, 20 | −0,22 … +1,11 [−1,55, +2,39] | +0,02 … −0,81 [−3,82, +1,30] |
| Standweit (Flug 0,55 s) | 120 | 1 / 2 / 3 / 5 | 0/40 in allen | 0/20, 0/20, —, — | 0, 0, 20, 20 | 0,00 … +0,22 | −0,03 … −0,10 |
| Standweit (Flug 0,55 s) | 240 | 1 / 2 / 3 / 5 | 0, 0, 0, 1/40 | 0 in allen | 0, 0, 0, 6 | 0,00 … +1,79 [−0,83, +2,83] | −0,09 … −1,40 [−2,20, +1,09] |

Befunde:

- **Keine gezeigte Flugzeit lag außerhalb ihres Bandes**, in keiner Zeile. Ereignisse außerhalb des Bandes gab es
  nur bei Rauschen ≥ 3 px und 240 B/s (höchstens 3/160). Dort deckt die Summe beider Ereignisbänder die Flugzeit
  trotzdem ab.
- Mit wachsendem Rauschen gibt es einen **systematischen Fehler**: Der Absprung wird später und die Landung früher
  erkannt, die Flugzeit also zu kurz. Bei 5 px und 240 B/s beträgt er bis zu +1,8 bzw. −1,4 Bilder im Mittel
  (Standweitsprung). Das Band wächst mit (Rauschanteil), deshalb bleibt die Abdeckung erhalten. Reale Fußpunkte
  können aber anders rauschen (zeitlich korreliert, schuhabhängig).
- **120 B/s reicht** für CMJ, SJ und DJ nur bei geringem Rauschen (≤ 2 px). Serie, einbeiniger Sprung und
  Standweitsprung werden bei 120 B/s überwiegend oder vollständig verweigert. Das ist gewollt: lieber kein Wert als
  ein Wert mit zu breitem Band.
- Wie stark echte MediaPipe-Fußpunkte rauschen, ist **nicht vermessen**. Welche Zeile der Wirklichkeit entspricht,
  zeigt erst Stufe 4.

### Nachtrag R12.R: systematische Verschiebung bei Rauschen behoben

Die Tabelle oben stammt aus Fassung 0.1.0. Dort wurde ab etwa 3 px Rauschen der Absprung zu spät und die Landung
zu früh erkannt (Flugzeit zu kurz). **Ursachen** (am künstlichen Springer zerlegt, Rauschen gegen dasselbe Video
ohne Rauschen):

1. **Minimum verrauschter Punkte.** Die Fußhöhe `h` ist das Minimum von Ferse und Fußspitze beider Seiten. Jeder
   Punkt ist gegen sein eigenes Standniveau unverzerrt, ihr Minimum aber nicht: Sind zwei Punkte gleich tief (beide
   Fußspitzen beim Absprung, beide Fersen bei der Landung des Standweitsprungs), liegt `h` im Mittel um σ/√π ≈
   0,56 σ unter dem Boden — am Boden wie in den ersten Luftbildern (gemessen: −0,53 σ). Das Knickmodell nahm den
   Boden bei 0 an; der Knick rückte um 0,56 σ / v (Fußgeschwindigkeit) nach innen. CMJ bei 5 px und 240 B/s: ≈ 0,46
   Bildintervalle je Ereignis, wie gemessen.
2. **Fenster an der verrauschten Schwelle.** Die Bodenseite des Fensters zählte 5 Bilder rückwärts ab dem ersten
   Bild über der Schwelle (3σ). Die Bilder zwischen Ereignis und Schwellenüberschreitung (≈ 3σ / v) sind gerade
   die, deren Rauschwert unter der Schwelle blieb. Bei langsamem Fuß im Bild (Standweitsprung mit 350 px/m: ≈ 4 px
   je Bild bei 5 px Rauschen) waren im Fenster kaum echte Bodenbilder; der Knick rückte zur Schwelle. Das war der
   größere Anteil beim Standweitsprung, beim einbeinigen Sprung und bei der Serie.

**Behebung** (`kinkFit`, Fassung 0.2.0, ohne neue Schwelle):

- Erste Anpassung wie bisher. Dann die **erwartete Lage des Minimums** am Boden aus der Lage der einzelnen
  Fußpunkte auf der Bodenseite (5 Bildabstände, relativ zum tiefsten Punkt) und σ aus dem Stand:
  E[min] numerisch aus der Definition der Normalverteilung (`expectedMinimum`; dieselbe Annahme wie im Band). Ein
  Punkt allein: 0; zwei gleich tiefe: −0,564 σ; ein Punkt weit darüber zählt nicht.
- **Zweite Anpassung** gegen `h − E[min]` mit einem Fenster in der **Zeit** um den ersten Schätzwert (Bodenseite 5
  Bildabstände; Luftseite mindestens wie im ersten Fenster und bis zur Schwelle bei geschätzter Geschwindigkeit
  plus 3 Bildabstände; Suche ± 3 Bildabstände — die Entwurfszahlen des ersten Durchgangs).
- Das Band (§3) ist unverändert. Weil die Fußgeschwindigkeit nicht mehr durch die Auswahl an der Schwelle
  überschätzt wird, ist der Rauschanteil 2σ/v teils größer: beim Standweitsprung bei 5 px und 240 B/s werden 16
  statt 6 von 20 Flugzeiten mit Grund `band` zurückgehalten. Das ist gewollt (lieber kein Wert).

**Ergebnis** (Monte-Carlo wie oben, 20 Clips, Fehler in Bildintervallen; dazu 100 Clips je Test bei 240 B/s mit
anderen Zufallsfolgen für die mittlere Flugzeitabweichung):

| | Fassung 0.1.0 | Fassung 0.2.0 |
|---|---|---|
| mittlere Flugzeitabweichung, 100 Clips, 240 B/s, 5 px: CMJ / SJ / DJ / RJ / einbeinig / Standweit | −1,07 / −1,12 / −0,92 / −1,76 / −1,95 / −3,01 | −0,28 / −0,19 / −0,22 / −0,25 / +0,02 / −0,63 |
| dasselbe bei 3 px | −0,53 / −0,51 / −0,51 / −0,62 / +0,03 / −0,95 | −0,11 / −0,09 / −0,16 / −0,12 / +0,15 / −0,24 |
| dasselbe bei 1 px (rauscharm) | −0,12 / −0,13 / −0,14 / −0,14 / +0,15 / −0,19 | −0,00 / +0,01 / −0,03 / 0,00 / +0,15 / +0,02 |
| ohne Rauschen (Krümmung der Flugbahn, beide Fassungen gleich) | +0,04 … +0,10 | +0,04 … +0,10 |
| Ereignisse außerhalb des Bandes, 20 Clips, alle Tests, 240 B/s, 5 px | 7/380 | 1/380 |
| Ereignisse außerhalb, 40 Clips, alle Tests, 120 + 240 B/s, je 1 / 2 / 3 / 5 px | 0 / 0 / 2 / 12 von 1520 | 0 / 0 / 0 / 2 von 1520 |
| gezeigte Flugzeiten außerhalb des Bandes | 0 in allen Zeilen | 0 in allen Zeilen |
| größter Einzelfehler, 40 Clips, 1 / 2 / 3 / 5 px | 1,14 / 1,87 / 1,99 / 4,37 | 1,14 / 1,87 / 2,49 / 3,60 |

Rauscharme Fälle (≤ 2 px) sind nicht schlechter: gleicher größter Einzelfehler, keine Ereignisse außerhalb des
Bandes, mittlere Abweichung näher an dem rauschfreien Wert. Bei 3 px ist der größte Einzelfehler größer (2,49
statt 1,99 Bildintervalle, innerhalb seines Bandes von 4,0). Es bleibt ein kleiner Restanteil beim Standweitsprung
bei 5 px (−0,63 Bildintervalle); er liegt weit innerhalb des schmalsten möglichen Flugzeitbandes (± 2 Δt).

**Prüffälle** `tests/jump.spec.ts`: «Rauschen 1, 3 und 5 px (240 Bilder/s): keine systematische Verschiebung der
Flugzeit» (30 Clips je Test; je Test mittlere Abweichung ≤ 1 Δt, über alle Tests ≤ 0,5 Δt — die Hälfte bzw. ein
Viertel des schmalsten Flugzeitbandes; Ereignisse im Band ≥ 95 %). **Gegenprobe:** mit Fassung 0.1.0 rot
(«alle Tests bei 3 px: −0,58 Δt»). Dazu «Erwartetes Minimum verrauschter Punkte»: bekannte Werte (−σ/√π,
−1,029 σ).

Grenze: Die Behebung gilt für das Modell «unabhängiges, gaußsches Punktrauschen». Zeitlich korreliertes oder
schuhabhängiges Rauschen echter Fußpunkte ist nicht vermessen (Stufe 4).

**Oberflächen-Prüffälle** `tests/jumpScreen.spec.ts` (Vorschaubau, Port 4309): 2 bestanden, 0 übersprungen.
Gemeinsam mit `planHub` und `barPath`: 22 bestanden, 0 übersprungen. Geprüft wird:

- Einstieg im Hub, «nicht validiert», Aufbau- und Datenschutzhinweis.
- Beim Öffnen wird **kein** Modell geladen.
- Unlesbares Video ergibt eine Fehlermeldung; gespeichert wird nichts.
- Modell nicht ladbar: Handmarkierung.
- Bild-für-Bild-Schritte, Setzen, Ablehnung bei falscher Reihenfolge.
- Verweigerte Werte mit Grund.
- Kein Überlauf bei Telefonbreite.
- Protokoll-Download (JSON ohne Koordinaten, mit `unvalidated: true`, Referenzwert, Handmarkierung).
- Nach allem ist ohne Tipp nichts gespeichert.
- R12.12b: Speichern auf Tipp (zurückgehaltene Werte als `null` mit Grund, nie 0), Liste, Neuladen, Löschen (§8).

---

## 7. Grenzen (bekannt, nicht behoben)

1. **Zeitliche Glättung der Pose im VIDEO-Modus**:
   - `loadVideoPoseDetector` arbeitet mit `runningMode: 'VIDEO'`, also mit Verfolgung zwischen den Bildern.
   - **Nachtrag R12.5 (Glättungsprobe, `tests/poseLag.spec.ts`):** Der VIDEO-Modus glättet intern. Am starren
     Prüfsignal verschiebt das Absprung und Landung um 0 bis +16,5 ms (Zeitlupe −0,5 bis +10,5 ms); der Flugzeitfehler
     liegt bei −7 bis +11 ms. Der IMAGE-Modus ist nicht besser (+16 bis +27 ms Flugzeit). `pose.ts` bleibt im
     VIDEO-Modus; Einzelheiten in `kamera-architektur.md`, Abschnitt «Glättungsprobe». Ursprünglicher Text:
   - Ob dabei Punkte zeitlich geglättet werden, ist **nicht geprüft**. Glättung würde Absprung und Landung
     verschieben, und zwar abhängig von der Geschwindigkeit.
   - Bei Zeitlupen bekommt der Detektor Dateizeiten. Sein Zeitverhalten entspricht dann 30 B/s.
   - Prüfvorschlag siehe Bericht: IMAGE-Modus zum Vergleich. Dafür wäre eine Änderung in `src/lib/pose.ts`
     nötig, außerhalb dieses Pakets.
2. **Fußpunkte sind Schätzungen**:
   - Schuhe, Kleidung, Licht, Bewegungsunschärfe und Bildwinkel verschieben sie.
   - Die Lage gegenüber der realen Sohle ist unbekannt. Für die Flugzeit ist das unkritisch, solange der Versatz
     gleich bleibt; für die Standweite ist es ein systematischer Fehler.
3. **Flugzeitmethode**: Sie setzt gleiche Haltung bei Absprung und Landung voraus, also gestreckte Knie und
   Sprunggelenke. Dafür gibt es den Hinweis `landing_flexed`, aber keine Korrektur.
4. **2D**: Winkel und Tiefe sind Bildgrößen und abhängig vom Kamerawinkel. Es gibt keine 3D-Rekonstruktion.
5. **Bodenlinie** aus dem Stand:
   - Kamera muss fest stehen; Kameraschwenks werden nicht erkannt.
   - Neigung ≤ 10°.
   - Beim Niedersprung ohne Endstand wird die Linie aus dem Kontakt genommen (Hinweis).
6. **Zeitlupenfaktor** kommt vom Nutzer. Die Prüfung über die Hüftparabel erkennt nur grobe Fehler (≥ ×2).
7. **Gesetzte Grenzen**: 100 B/s Mindestbildrate, 10 % Band, Flug- und Kontaktbereiche, SJ-Halten 0,5 s und
   die Schwellen für Hinweise sind **Entwurfsparameter**, weder vermessen noch Normen.
8. **Eine Person im Bild.** Bei mehreren Personen ist die Zuordnung unbestimmt.
9. **Rechenzeit am Telefon** ist nicht gemessen (nur Desktop/Headless). Die Grenze von 2400 Bildern ist eine
   Vorsichtsmaßnahme.
10. **Winter 2009**: Der Volltext zum Beinlängenrahmen ist nicht geprüft. Das betrifft nur die
    Plausibilitätsprüfung der Zeitbasis, keinen Messwert.

---

## 8. Speicherung — umgesetzt (R12.12b)

*Verlauf:* R12.12 hat das Format vorgeschlagen, R12.9 hat es mit Schema 49 unverändert übernommen (Art `jump` in
`motionEntries`, Anzeige in der Liste). R12.12b schließt den Bildschirm an. **Keine Schemaänderung, keine
Migration**: das Format von Schema 49 reicht.

```ts
const bandedSchema = z.object({ value: finite, lo: finite, hi: finite })
const jumpSummarySchema = z.object({
  test: z.enum(['cmj', 'sj', 'dj', 'rj', 'single', 'slj']),
  realFps: finite.min(0).max(2000),
  slowFactor: z.number().int().min(1).max(16),
  manual: z.boolean(),
  timebase: z.enum(['consistent', 'inconsistent', 'unchecked']),
  dropHeightCm: finite.min(0).max(150).nullable().default(null),
  reps: z.array(z.object({
    flightMs: bandedSchema.nullable(),
    heightCm: bandedSchema.nullable(),
    contactMs: bandedSchema.nullable(),
    rsi: bandedSchema.nullable(),
  })).max(60),
  distanceCm: bandedSchema.nullable().default(null),
  jumpSide: z.enum(['L', 'R']).nullable().default(null),
  warnings: z.array(z.string().max(40)).max(20).default([]),
})
```

### 8.1 Ablauf im Bildschirm

- Unter der Bild-für-Bild-Korrektur steht der Knopf «Zusammenfassung speichern» (`MotionSaveButton`, wie bei Lauf
  und Hantel) mit dem Hinweis, was gespeichert wird. Er erscheint **nur**, wenn eine Auswertung mit vollständigen,
  richtig geordneten Ereignissen vorliegt (`report.complete`); ohne Ereignisse gibt `jumpEntry` `null`.
- Gespeichert wird nur auf Tipp. Ein Eintrag gilt für genau einen Stand: Nach einer Korrektur, einer neuen
  Kalibrierung oder einer anderen Boxhöhe ist der Knopf wieder frei und ergibt einen **neuen** Eintrag; Test oder
  Zeitlupenfaktor wechseln rechnet ohnehin neu.
- «Experimentell · nicht validiert» bleibt oben sichtbar, die Werte tragen «nicht validiert» bzw. «mit
  Handkorrektur · nicht validiert», jeder Listeneintrag das Kennzeichen «nicht validiert» und die Fassung.
- Darunter (im Startzustand, nach der Auswertung und nach einem Fehler) die Liste der gespeicherten Sprünge mit
  Löschen: `MotionEntryList` mit `kind="jump"`, dieselbe Liste wie bei Lauf und Hantel. **Kein Vergleich** zwischen
  Tagen (keine Pfeile, kein «besser»): dafür fehlt der Messfehler aus echten Aufnahmen (Regel 7).
- Der Datenschutzhinweis sagt jetzt: Video und Körperpunkte werden nie gespeichert, Kennzahlen nur auf Tipp.

### 8.2 Was gespeichert wird (`jumpEntry` in `src/domain/jump.ts`)

| Feld | Inhalt |
|---|---|
| `test` | CMJ, SJ, DJ, RJ, einbeinig, Standweitsprung |
| `realFps` | echte Bildrate aus den Zeitstempeln × Zeitlupenfaktor, auf 0,1 gerundet (Formatgrenze 2000) |
| `slowFactor` | Zeitlupenfaktor (die Oberfläche bietet 1, 2, 4, 8) |
| `manual` | mindestens ein Ereignis von Hand gesetzt |
| `timebase` | Schwerkraftprobe der Flugbahn: `consistent`, `inconsistent`, `unchecked` |
| `dropHeightCm` | Boxhöhe, nur beim Niedersprung und nur im Bereich (0, 150] cm, sonst `null` |
| `reps[]` | je Sprung Flugzeit (ms), Höhe (cm), Kontaktzeit (ms), RSI (m/s) als `{ value, lo, hi }` oder `null` |
| `distanceCm` | Weite, nur Standweitsprung mit Kalibrierung |
| `jumpSide` | springendes Bein beim einbeinigen Sprung |
| `warnings` | Hinweise der Auswertung (`JumpWarning`) und die Gründe fehlender Werte (`JumpEntryNote`, unten) |
| Kopf | `unvalidated: true`, `analysisVersion` (`JUMP_ANALYSIS_VERSION`), `measuredAt`/`createdAt` |

- **Rundung:** Flug- und Kontaktzeit auf 0,1 ms, Höhe auf 0,01 cm, RSI auf 0,001, Weite auf 0,1 cm. Der Wert wird
  gerundet, das Band **nach außen** (untere Grenze ab-, obere aufgerundet): gespeichert nie schmaler als gerechnet.
- **Kappungen wie im Schema:** höchstens 60 Sprünge (die ersten; dann Kennung `reps_truncated`), höchstens 20
  Hinweise zu je 40 Zeichen (doppelte entfallen).
- Die Liste zeigt Test, Zahl der Sprünge, die erste gespeicherte Höhe (Standweitsprung: die Weite) mit Band und
  die echte Bildrate. Fehlt dieser Wert, steht dort der Grund (`jumpEntryWithheld`), nie eine Zahl.

### 8.3 Zurückgehaltene Werte — Entscheidung

**Entscheidung:** Gespeichert werden darf jede vollständige Auswertung, auch wenn Werte zurückgehalten sind. Was
nicht gezeigt wurde, wird `null` — **nie 0** — und der Grund steht einmal je Eintrag in `warnings`:

| Kennung | Bedeutung |
|---|---|
| `timing_fps`, `timing_seek`, `timing_too_few_frames` | Zeitbasis reicht nicht (zu wenige echte Bilder je Sekunde, keine Bildzeitstempel, zu wenige Bilder) — alle Zeiten zurückgehalten |
| `timebase` = `inconsistent` (Feld) | Flugbahn passt nicht zur Schwerkraft, vermutlich falscher Zeitlupenfaktor — alle Zeiten zurückgehalten |
| `omitted_band` | mindestens ein Wert mit zu breitem Band (> ± 10 %) |
| `omitted_implausible` | mindestens ein Wert außerhalb des plausiblen Bereichs (oder nicht endlich) |
| `no_calibration` | Standweitsprung ohne Kalibrierung: keine Weite |
| `reps_truncated` | mehr als 60 Sprünge, die ersten 60 gespeichert |

Die Höhe beim Standweitsprung ist nach der Methode nicht anwendbar (Haltung bei Absprung und Landung verschieden):
sie bleibt `null` **ohne** Kennung `omitted_implausible`, damit kein Fehler vorgetäuscht wird.

**Begründung:**

1. Teilweise bestimmbare Auswertungen müssen speicherbar sein (eine Sprungserie, bei der einzelne Sprünge
   wegen eines zu breiten Bandes fehlen). Eine einheitliche Regel — gespeichert wird, was gezeigt wurde — ist
   klarer als eine Schwelle «mindestens ein Wert».
2. Die Doktrin erlaubt, fehlende Daten zu benennen (§2.1). Ein Eintrag «Zeitbasis zu grob» hält fest, dass ein
   Versuch gemacht wurde und warum er keinen Wert ergab — mit dem Zustand der Zeitbasis, statt eine Zahl zu
   erfinden oder den Versuch zu verschweigen.
3. Nichts erscheint als gesicherte Messung: `null` bleibt leer, die Liste zeigt den Grund, jeder Eintrag trägt
   «nicht validiert» und die Fassung.
4. Das Format (Schema 49) kennt je Wert nur «Band oder `null`». Ein Grund je Wert würde eine Schemaänderung
   verlangen; der Grund je Eintrag reicht für die Anzeige und braucht keine Migration (Kennungen sind
   Zeichenketten, `bewegungsdaten.md` §9).

### 8.4 Was **nicht** gespeichert wird

- Video, Bilder, Körperpunkte, Bodenlinie, Zeitreihen (Briefing: keine Bild-für-Bild-Skelettdaten).
- Ereignisse und Bildnummern (Absprung, Landung, Vorschlag der Erkennung) — die gehören ins Prüfprotokoll.
- Bildwinkel (Knie, Hüfte), Bewegungstiefe und Seitenversatz der Füße: Beschreibung auf Stufe 2 bzw. ohne Bezug
  zum Ziel der Messung; vom Format nicht vorgesehen.
- Mittel und bester Sprung der Serie: aus `reps` jederzeit ableitbar.
- Referenzwerte eines Messgeräts und der Gerätename: nur im Prüfprotokoll zum Herunterladen.
- Seitenwerte des einbeinigen Sprungs, die der Bildschirm für den Seitenvergleich merkt: nur im Speicher des
  Bildschirms; gespeichert wird je Auswertung ein eigener Eintrag mit `jumpSide`.

### 8.5 Weiter offen

- **Abgleich:** Gespeicherte Sprünge liegen wie Lauf und Hantel in `motionEntries` im Athletendokument und gehen
  mit dem abschaltbaren Kontoabgleich an den eigenen Server (Datenschutztext A13, `bewegungsdaten.md` §6).
- **Katalogtests vorbelegen** (`countermovement_jump`, `squat_jump`, `drop_jump_rsi`, `single_leg_hop`,
  `standing_broad_jump`, `repeated_jump_15s`): erst ab Stufe 5 und mit Kennzeichnung der Messmethode. Werte aus
  Video, Matte und Kraftmessplatte sind nicht untereinander vergleichbar; sonst würde «besser/schlechter» gegen
  den Messfehler (`change.ts`) Methodenwechsel als Veränderung zeigen. Ob der Katalog dafür ein Methodenfeld
  braucht, entscheidet R12.9 bzw. der Koordinator. Bis dahin bleiben gespeicherte Sprünge **außerhalb** der
  Testergebnisse, des Verlaufs und jeder Einordnung.

---

## 9. Stufenübersicht

| Funktion | Stufe | Beleg |
|---|---|---|
| Zeitbasis, Zeitlupenfaktor, Verweigerung bei grober Zeitbasis | 3 | `jump.spec.ts` |
| CMJ, SJ — Flugzeit, Höhe mit Band | 3 | `jump.spec.ts`, Monte-Carlo §6 |
| DJ — Kontaktzeit, Flugzeit, RSI | 3 | `jump.spec.ts`, Monte-Carlo §6 |
| RJ — Serie, Mittel, bester Sprung | 3 | `jump.spec.ts`, Monte-Carlo §6 |
| Einbeinig — Seite, Seitenvergleich im Messfehler | 3 | `jump.spec.ts` |
| Standweitsprung — Weite mit Kalibrierung | 3 | `jump.spec.ts` |
| Bewegungstiefe | 3 | `jump.spec.ts` |
| Knie- und Hüftwinkel (Bild, 2D) | 2 | nur Plausibilität |
| Fußtiming links/rechts | 3 | `jump.spec.ts` (30 ms Versatz) |
| Bild-für-Bild-Korrektur, Protokoll, Referenzvergleich | 3 | `jump.spec.ts`, `jumpScreen.spec.ts` |
| Reale Aufnahmen | 4 — **offen** | — |
| Gegen Kontaktmatte / Kraftmessplatte | 5 — **offen** | Prüfplan §5 |
| Zielgeräte unter Zielbedingungen | 6 — **offen** | — |
