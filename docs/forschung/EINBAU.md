# Einbau der Vergleiche: Protokollabgleich App gegen Quelle

Stand 22.12.2026. Gehört zu `src/data/referenceBase/forschung.generated.ts`. Je Kandidat: was die Quelle misst, was die
App misst, und ob daraus ein Vergleich wird: **eingebaut**, **mit Auflage eingebaut** oder **nicht eingebaut**.
[EINBAULISTE.md](EINBAULISTE.md) ist unabhängig davon entstanden; bei Uneinigkeit wird nicht eingebaut.

## Regeln

- Nur mit zwei Lesungen, die Zelle für Zelle gleich sind, freier Lizenz (CC BY, CC0, gemeinfrei) und passendem Protokoll.
- Beide Lesungen stammen von einer KI. **Eine menschliche Fachprüfung gibt es nicht**; so steht es am Vergleich.
  Der Prüfstatus im Bestand ist überall `zweitgelesen_mit_auflage`, `leser: ki`.
- Die Zahlen übernimmt `scripts/buildReferenceBaseForschung.mjs` aus Dossiertabelle (Erstlesung) **und** Zweitlesung.
  Weicht eine Zelle ab, bricht es ab. `npm run check:refquellen` und `tests/referenzeinbau.spec.ts` prüfen den Bestand
  noch einmal gegen beide Dateien. Nichts ist von Hand übertragen, ergänzt oder geglättet.
- Gesperrte Zellen fehlen. Liegt eine zwischen zwei gültigen Perzentilen, nennt die App dort nur den Bereich.
- Was die Quelle verlangt (Verfahren, Niveau, Alter, Geschlecht, Vorgaben), ist Pflichtbedingung. Fehlt die Angabe oder
  weicht sie ab, erscheint kein Vergleich, sondern der Grund. Dasselbe gilt für eine vermerkte Abweichung vom Protokoll.

**Bindung** (`src/data/referencesBase.ts`):

| Bindung | Zeigt | Wann |
|---|---|---|
| Stufe | Perzentil und Stufe | Protokoll und Gruppe passen |
| Orientierung | Perzentil mit Hinweis, keine Stufe | eine Abweichung ist bekannt oder nicht ausgeschlossen |
| Mittelwert | Abstand zum Gruppenmittel in Prozent | Quelle nennt nur Mittelwert ± SD; ein gerechnetes Perzentil wäre keine Angabe der Quelle |

## Eingebaut

### Kniebeuge, Bankdrücken, Kreuzheben: Kraftdreikampf (mit Auflage eingebaut, Stufe)

van den Hoek et al. 2024, 10.1016/j.jsams.2024.07.005, CC BY 4.0, Table 3 (Frauen) und Table 4 (Männer).
Erstlesung C03 §4.1, Zweitlesung `hoek2024.json`, blinde Lesung `blindlesung/`: 18 Zeilen, 162 Werte gleich, 159 übernommen.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Verfahren | schwerster gültiger Wettkampfversuch | `direct_1rm` oder geschätztes 1RM | nur `direct_1rm` **und** `reps = 1`; die App speichert ohne Auswahl «direkt», deshalb beide Bedingungen |
| Versuche | drei je Übung, bester gültiger zählt | drei bis fünf Einzelversuche, bester zählt | passt |
| Einheit | Last ÷ Körpergewicht am Wettkampftag | `relative_strength_bw`, gleiche Rechnung | passt; ohne Körpergewicht kein Wert |
| Ausrüstung | ohne unterstützende Ausrüstung | nicht erfasst | im Gruppennamen genannt |
| Kreuzheben | Sumo und konventionell gemischt | konventionell | Hinweis am Vergleich |
| Alter | 12–17, 18–35, 36–59, 60–79, 80+ | Alter am Messtag | 18–79. 80+ gesperrt; 12–17 nennt die Einbauliste nicht, deshalb draussen |
| Gruppe | 15 dopingkontrollierte Verbände, 1968–2022 | Hauptsportart Kraftdreikampf, Niveau Wettkampf oder Spitze | Pflichtbedingung; nicht für Trainierende allgemein |
| n | Einträge, nicht Personen; Kopfzahlen vertauscht | – | kein n am Vergleich |

Drei Zellen fehlen, weil der Wert in der Quelle ausserhalb seines eigenen Vertrauensbereichs liegt: Männer Bankdrücken 36–59 P20,
Männer Kreuzheben 18–35 P30 und P70. `entscheide.md` hält dort den Vertrauensbereich für den Fehler; belegt ist das nicht. Zwischen den
Nachbarwerten nennt die App nur den Bereich.

Nicht übernommen: alle Konfidenzgrenzen, Ergänzung S1–S3 (gesperrt), Gewichtsklassen (Table 5 und 6 nennen kein
Alter), eigene Auswertung von OpenPowerlifting (Regel bei gleichem Total offen, verschiebt 49 Werte).

## Bestehende Vergleiche berichtigt

### Special Judo Fitness Test: Altersgrenze 21

Sterkowicz-Przybycień et al. 2019, 10.3390/sports7080194: Junioren bis 21, Senioren über 21. Die App stufte 21-Jährige bei den
Senioren ein. Seit Stand 2026-12-22T14:00: Senioren ab 22, Junioren unverändert bis 20, **mit 21 kein Vergleich** und der Grund
«Altersklasse nicht geklärt», bis der Nutzer entscheidet ([entscheide.md](zweitlesung/entscheide.md)). Die bisherige Fassung liegt im
Archiv, eine gespeicherte Einordnung bleibt nachrechenbar.

Die untere Grenze 18 der Junioren steht nicht in der Quelle; sie ist eine **Annahme der App** und unverändert.
