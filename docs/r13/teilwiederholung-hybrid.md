# Teilwiederholung: hybride individuelle Referenz (R13-Q, Phase 1)

Stand: 2026-12-21. Auftrag: Entwicklung und Vergleich einer hybriden individuellen Referenz gegen die Medianlösung 1.3.0.
Geltungsbereich: **Analyse und Prototyp, keine Produktübernahme.** `src/domain` bleibt unverändert, die Schwelle 0,5 unverändert,
die Fassung `MOTION_ALGO_VERSION` bleibt 1.3.0. Die Kalibrierungsoberfläche (UI) ist nicht Teil dieser Phase.

Bezug: `docs/r13/r13-22-teilwiederholung.md` (Abschnitt «Prüfung 1.3.0»), Betreiberentscheidung §3 in
`docs/r13/entscheidungen-2026-12-21.md`.

Dateien:
- Prototyp (rein, nicht importiert vom Produkt): `tools/motion-validation/teilwdh-hybrid/referenz.ts`
- Synthetische Fälle und Auswertung: `tools/motion-validation/teilwdh-hybrid/faelle.ts`
- Prüffälle: `tests/motion/teilwiederholung-referenz.spec.ts` (21 Fälle, alle bestanden)

---

## 1. Ausgangslage

Die Medianlösung 1.3.0 (`partialRepCheck` in `src/domain/repCounter.ts`) verwirft eine Wiederholung, deren Umfang unter
0,5 × Median der bereits GEZÄHLTEN Wiederholungen des laufenden Satzes liegt. Ihre Schwächen sind in der Prüfung 1.3.0 belegt:

- Die erste Wiederholung hat keinen Bezug und zählt immer (auch eine unvollständige).
- Bei zwei gezählten Wiederholungen ist der Median das Mittel; ein tiefer erster Zyklus senkt die Schwelle.
- Der Bezug wandert mit dem Satz: eine schleichende Ermüdung wird nicht erkannt.

Das ist die Basis (Variante A). Der Prototyp prüft, ob eine Referenz aus Quellen AUSSERHALB des laufenden Satzes
(gespeicherte Kalibrierung, frühere Sätze) diese Befunde behebt, ohne neue Fehler zu erzeugen.

## 2. Konzept

**Datenbasis (nur Zahlen, keine Videos, keine Bilder, keine Punkte):**
- Kalibrierung: Umfänge der Referenzwiederholungen des Nutzers, je Übung, Perspektive und Variante getrennt. Ausdrücklich
  nicht die statische Körperkalibrierung (`CalibrationRecordV1`).
- Frühere Sätze: die Umfänge der gezählten Wiederholungen, je Satz eine Liste. Nur Sätze gleicher Übung, Perspektive und
  Variante (Schlüssel vom Aufrufer; der Prototyp mischt keine Schlüssel).

**Schutzregeln (alle Varianten mit eigener Referenz):**

| Regel | Umsetzung im Prototyp | Auftragspunkt |
|---|---|---|
| Mindestzahl plausibler Werte | Kalibrierung ab `MIN_KAL` = 3 Werten; frühere Sätze ab `MIN_VORSATZ_SAETZE` = 2 Sätzen mit je `MIN_VORSATZ_WDH` = 3 gezählten Wiederholungen | fehlerhafte erste Wiederholungen |
| Ausreißerfilter | Kalibrierwerte mit mehr als 20 % Abstand vom Median fallen heraus; danach Streuung ≤ 25 % sonst keine Kalibrierung | fehlerhafte erste Wiederholungen |
| Feste Referenz im Satz | Externe Referenz ist während eines Satzes unveränderlich; der Satzbezug (A) entsteht nur aus gezählten Wiederholungen | schrittweise Verfälschung |
| Begrenzte Fortschreibung | `fortschreiben`: höchstens ±10 % je Satzende, nur nach Satzende | schrittweise Verfälschung |
| Keine Ermüdungsbewertung | Keine Variante wertet einen kleineren Umfang gesondert; verworfen wird nur über die Schwelle 0,5 gegen den jeweiligen Bezug | keine automatische Ermüdung |
| Zurücksetzen | Leerer Kontext = Rückfall auf A (getestet) | Zurücksetzen |
| Rückfall auf 1.3.0 | Ohne geeignete Referenz gilt A | Rückfall |
| Freiwillig | Ohne Kalibrierung und Vorsätze keine Änderung gegenüber 1.3.0 | freiwillig |

Die Speicherung (lokal, Schema-Migration, 8 Sprachen) ist NICHT implementiert; sie wäre Phase 2 (Abschnitt 8).

## 3. Varianten

| Var. | Bezug für die nächste Wiederholung | Rückfall |
|---|---|---|
| A | Median der gezählten Wiederholungen des Satzes (= 1.3.0) | – |
| B | Robuste Kalibrierung (Median nach Ausreißerfilter) | A |
| C | 0,5 × Kalibrierung + 0,5 × Satzmedian, begrenzt auf ±25 % vom Satzmedian | B bzw. A |
| D | Übungs-Startwert (Median aller gezählten Wiederholungen früherer Sätze), angepasst durch die Kalibrierung auf höchstens ±25 % | A |
| E | Median der Satzmediane früherer Sätze (mindestens zwei) | A |

## 4. Vergleichsmethode

- **Fälle** (`faelle.ts`): 13 synthetische Fälle in den sechs Fallgruppen aus `r13-22-teilwiederholung.md`. Die Wahrheit je
  Wiederholung ist festgelegt: vollständig (soll zählen), verkürzt (soll verworfen werden) oder Messfehler (getrennt
  ausgewiesen). Die Umfänge werden deterministisch erzeugt (Keim je Fall, ±3 % je Wiederholung).
- **Läufe**: 40 je Fall, insgesamt 520 Sätze je Kontext.
- **Kontexte**: kalt (keine Referenz), Kalibrierung, frühere Sätze, beides.
- **Keine echten Daten**: keine Aufnahme, keine Testgruppe, keine Entwicklungsdaten (siehe Abschnitt 7).
- **Erwartung unabhängig vom Code**: die Wahrheit kommt aus der Fallbeschreibung, nicht aus der Ausgabe der Varianten.

Fälle: erste Wiederholung 40 % (1 und 2 Teile am Anfang); Wechsel voll/verkürzt (2 Fälle); Ermüdung 100 → 45 % in Schritten
(alle vollständig: die Abnahme ist keine Teilwiederholung); Ausreißer (Kalibrierung mit 170 %, flacher erster Zyklus,
Messfehler mit 190 % als nicht bewertet); bewusst verkürzter Satz (60 % und 45 % bei einer alten Kalibrierung auf 100 %);
individuell eingeschränkt (70 % mit Kalibrierung 70 %; 45 % mit alter Kalibrierung 100 %).

### Ergebnis je Variante und Kontext (Summe über alle Fallgruppen)

| Variante | Kontext | richtig gezählt (vollst.) | verworfen, obwohl vollst. | richtig verworfen (verkürzt) | verbleibend (verkürzt gezählt) |
|---|---|---:|---:|---:|---:|
| A | kalt / kalib / vorsaetze / beides | 3639 | 1 | 360 | 160 |
| B | kalt | 3639 | 1 | 360 | 160 |
| B | kalib | 2881 | 759 | 520 | 0 |
| B | vorsaetze | 3639 | 1 | 360 | 160 |
| B | beides | 2881 | 759 | 520 | 0 |
| C | kalt | 3639 | 1 | 360 | 160 |
| C | kalib | 2995 | 645 | 520 | 0 |
| C | vorsaetze | 3639 | 1 | 360 | 160 |
| C | beides | 2995 | 645 | 520 | 0 |
| D | kalt | 3639 | 1 | 360 | 160 |
| D | kalib | 3639 | 1 | 360 | 160 |
| D | vorsaetze | 3520 | 120 | 520 | 0 |
| D | beides | 3521 | 119 | 520 | 0 |
| E | kalt | 3639 | 1 | 360 | 160 |
| E | kalib | 3639 | 1 | 360 | 160 |
| E | vorsaetze | 3520 | 120 | 520 | 0 |
| E | beides | 3520 | 120 | 520 | 0 |

Im Kaltstart sind alle Varianten gleich A (Rückfall). Der Unterschied entsteht nur mit Kontext.

### Je Fallgruppe, Kontext «beides» (verworfen vollständig / verbleibend verkürzt; «richtig»: gezählt vollständig / verworfen verkürzt)

| Gruppe | A | B | C | D | E |
|---|---:|---:|---:|---:|---:|
| Erste Wdh. unvollständig | 520 / 0 / 0 / 120 | 520 / 0 / 120 / 0 | 520 / 0 / 120 / 0 | 520 / 0 / 120 / 0 | 520 / 0 / 120 / 0 |
| Wechsel voll/verkürzt | 440 / 0 / 200 / 0 | 440 / 0 / 200 / 0 | 440 / 0 / 200 / 0 | 440 / 0 / 200 / 0 | 440 / 0 / 200 / 0 |
| Ermüdung (alle vollständig) | 760 / 0 / 0 / 0 | 641 / **119** / 0 / 0 | 755 / **5** / 0 / 0 | 641 / **119** / 0 / 0 | 640 / **120** / 0 / 0 |
| Ausreißer | 639 / 1 / 160 / 40 | 640 / 0 / 200 / 0 | 640 / 0 / 200 / 0 | 640 / 0 / 200 / 0 | 640 / 0 / 200 / 0 |
| Bewusst verkürzt (Satz kurz) | 640 / 0 / 0 / 0 | 320 / **320** / 0 / 0 | 320 / **320** / 0 / 0 | 640 / 0 / 0 / 0 | 640 / 0 / 0 / 0 |
| Individuell eingeschränkt | 640 / 0 / 0 / 0 | 320 / **320** / 0 / 0 | 320 / **320** / 0 / 0 | 640 / 0 / 0 / 0 | 640 / 0 / 0 / 0 |

Fett: neue Verschlechterung gegenüber A.

Mit nur Kalibrierung (Kontext «kalib») zeigen B und C dieselben Verschlechterungen wie in «beides» (Ermüdung 641 / 119 bzw.
755 / 5; bewusst verkürzt und eingeschränkt je 320). Mit nur früheren Sätzen (Kontext «vorsaetze») zeigen D und E die
Ermüdungsverschlechterung (640 / 120), B und C dagegen keine.

## 5. Befunde

1. **Die erste Wiederholung wird mit Referenz beurteilt.** Mit Kalibrierung (B, C) oder früheren Sätzen (D, E) werden die 120
   verkürzten Eingangs-Wiederholungen verworfen, die A zählt. Das ist der belegte Vorteil.
2. **Ausreißerfilter wirkt.** Eine 170-%-Kalibrierwiederholung fällt heraus; B und C zählen die Ausreißerfälle fehlerfrei,
   A verbleibt bei 40 Fehlern.
3. **Eine feste Referenz verwirft vollständige Wiederholungen bei Ermüdung.** Ein Bezug von 100 % verwirft jede Wiederholung unter
   50 %, also auch vollständige, die der Nutzer bei Ermüdung ausführt (119–120 von 480). C mildert das (5) durch die Obergrenze,
   löst es aber nicht. Die Auftragsregel «keine Bewertung kleinerer Umfänge als Ermüdung» ist damit für jede Referenz verletzt,
   die über dem aktuellen Satz liegt.
4. **Sackgasse bei veralteter Kalibrierung (B und C).** Eine alte Kalibrierung (100 %) verwirft einen bewusst verkürzten oder
   eingeschränkten Satz (45 %) VOLLSTÄNDIG (320 von 320). Ohne gezählte Wiederholung wird der Satzbezug nie gebildet, die
   Kalibrierung bleibt der einzige Bezug und jede Wiederholung unter 50 % wird verworfen. A kann das nicht, da die erste
   Wiederholung immer zählt. Dies ist der Hauptgrund, warum B und C ohne Schutz nicht vertretbar sind.
5. **D und E** haben diese Sackgasse im Test nicht, weil die früheren Sätze dort auf 100 % stehen und der Schlüssel den
   Satzkontext bestimmt. Eine Person, deren frühere Sätze alle verkürzt waren, bekäme dort dieselbe Verriegelung; das ist nicht
   getestet.
6. **Keine Variante erfüllt die Übernahme-Regel.** Jede Variante hat mindestens eine Gruppe mit neuer Verschlechterung. Nach
   Auftrag bleibt 1.3.0. Das Ergebnis ist durch `tests/motion/teilwiederholung-referenz.spec.ts` (Abschnitt 3) festgehalten.

## 6. Empfehlung (mit Vorbehalt)

- **Empfehlung: 1.3.0 bleibt.** Keine der Varianten B bis E ist ein Produktvorschlag.
- **Verwertbar für eine spätere Variante:** der Ausreißerfilter der Kalibrierung und der Mindestumfang (`robusteKalibrierung`),
  die begrenzte Fortschreibung (`fortschreiben`) und die Obergrenze in C. Der Mechanismus «erste Wiederholung mit Referenz
  beurteilen» ist der belegte Vorteil.
- **Vor einer neuen Variante zu lösen:** die Sackgasse (Befund 4). Vorschlag zum Prüfen (nicht umgesetzt): eine externe
  Referenz gilt nur, solange sie nicht durch den laufenden Satz widerlegt wird; nach `n` Verwerfungen in Folge ohne gezählte
  Wiederholung fällt sie auf A zurück. Der Konflikt mit Befund 1 (drei verkürzte Eingangs-Wiederholungen hintereinander) muss
  dabei mitgeprüft werden.
- **Vor einer Fassung 1.4.0** (nur bei einer künftigen Übernahme): die Ermüdungsverschlechterung ist die Entscheidung des
  Betreibers, ob eine Referenz über dem aktuellen Satz überhaupt zulässig ist. Der Prototyp zeigt, dass das Verfahren ohne diese
  Entscheidung nicht ohne Verlust geht.

## 7. Nicht ausgeführt, offen

- **Entwicklungsfälle (MyDeadlift, Mehrfach-Prüfsatz)** wurden NICHT ausgewertet. Der Auftrag verlangt sie; in dieser Sitzung
  war der Datenordner (`KYDON_DATEN`) nicht verfügbar, die zugehörigen Prüffälle werden dort übersprungen. Die Zahlen in diesem Dokument
  stammen allein aus synthetischen Fällen.
- **Auswertung über den Zähler** (Generator-Aufnahme durch `kern.zaehle`, Kandidatenumfänge mit `partialShare: null`) wurde
  nicht gemacht. Die Auswertung oben arbeitet auf Umfangsfolgen. Die Rückkopplung des Zählers (`lastSkipped`, Satzende) wird
  dabei nicht simuliert.
- **Lokale Speicherung** (nur Umfangswerte, Schema-Migration) und **Kalibrierungsfluss** (UI, 8 Sprachen): nicht Teil dieser
  Phase.
- **Zwei Prüfstand-Standards** (Varianten-Kern ohne Schutz, Test-Zähler mit Schutz) sind weiterhin nicht angeglichen (siehe
  `r13-22-teilwiederholung.md`).

## 8. Was die UI-Umsetzung (Phase 2) braucht

Nur falls eine Variante später übernommen wird:
1. Eine Entscheidung des Betreibers zu Befund 3 und 4 (Referenz über dem aktuellen Satz, Verhalten bei veralteter Kalibrierung).
2. Kalibrierungsfluss: freiwillig, Satz mit mindestens drei Referenzwiederholungen, Anzeige von Streuung und Ergebnis, Zurücksetzen.
3. Speicherung als eigene Struktur (keine Videos, keine Bilder, keine Punkte) mit Schema-Migration (Regel 2), getrennt nach Übung,
   Perspektive und Variante; Verlauf und Fortschreibung nur nach Satzende, höchstens ±10 %.
4. Eine neue Fassung von `MOTION_ALGO_VERSION` (1.4.0). Sätze mit 1.3.0 bleiben nach `comparableKey` getrennt.
5. Alle Oberflächentexte in den 8 Sprachen (`checkLocale`), Prüffälle für Kalibrierung, Zurücksetzen und Rückfall.
6. Datenschutzprüfung: Gespeichert werden körperbezogene Bewegungsumfänge. Vor der Speicherung die Vorgaben in
   `docs/sicherheit.md` und `docs/checkin-datenschutz.md` prüfen.

## 9. Prüfung

- `npx playwright test tests/motion/teilwiederholung-referenz.spec.ts --project=phone`: 21 bestanden.
- `npx playwright test tests/motion/teilwiederholung-faelle.spec.ts --project=phone`: bestanden (unverändert, 33 Fälle, Befunde als
  `test.fail`).
- `npm run lint`: bestanden.
- Strenge Typprüfung der neuen Prototyp-Dateien (`--strict --noUncheckedIndexedAccess`): bestanden.
