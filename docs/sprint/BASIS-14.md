# basis-14 — Nachweis der Rekonstruktion

Stand: 24.12.2026. Verglichen gegen `origin/cloud/integration` 3e79d6514, mit vollständiger Historie.

## Ergebnis

**Kein nachweisbar fehlender Bestandteil. Nichts zusammengeführt, kein Code geändert.**
Das ist **kein** Nachweis, dass 4aa73f2f vollständig in der Integration steckt: Der Commit ist in keinem Ref
vorhanden, und nirgends ist festgehalten, woraus er besteht.

## Was belegt ist

- `docs/offen.md`, `docs/entscheidungen.md`, Berichte 24.12. (13:00, 19:00): «ein Zusammenführungsstand zu
  `basis-14` (4aa73f2f)», nur im Container der Sitzung «Trainingspläne 2»; «Teilzweige sind gesichert».
  Eine Liste dieser Teilzweige fehlt.
- Einziger Commit-Text mit `basis-14`: 307616033 (23.12. 21:06), «cloud/integration (basis-14) in
  cloud/b-gestuetzt eingemischt».
- Einen Zweig `cloud/basis-14` gibt es nicht. `basis-13` (18:04) und `basis-15` (19:32) sind vorhanden.

## Bestandteile

| Bestandteil | Stand | Beleg |
|---|---|---|
| Integrationsstand, den 307616033 «basis-14» nennt (6a9261a6f) | enthalten | Vorfahr |
| `cloud/b-gestuetzt` samt Einmischung 307616033 | enthalten | Vorfahr |
| `cloud/basis-13` 9f913bbe4 | enthalten | Vorfahr |
| 3fd4e9470 (19:12, zwischen `basis-13` und `basis-15`) | enthalten | Vorfahr |
| `cloud/basis-15`, `-16` und höher bis `-21` | enthalten | Vorfahr |
| `cloud/basis-5` (4 Commits ausserhalb) | inhaltlich enthalten | Quellen 47e0edcf und 42eb0418 sind Vorfahren; Zeilen aus 7fac393eb wörtlich vorhanden; Judogi-Erwartung aus 3ccdf0867 in fortgeschriebener Form |
| `cloud/basis-11` (1 Merge ausserhalb) | Eltern enthalten | beide Eltern Vorfahren; nur die eigene Konfliktlösung steht nicht in der Historie, Stichprobe (`testOf`, `testTrend`) vorhanden |
| 4aa73f2f selbst | **nicht vorhanden** | kein Objekt, kein Ref |

## Nicht belegbar

- Inhalt, Eltern, Zeitpunkt und Konfliktlösungen von 4aa73f2f.
- Welcher Stand «basis-14» ist: Der Text von 307616033 passt zu 6a9261a6f (21:03), die Nummernfolge eher zu einem
  Stand zwischen 18:04 und 19:32 (3fd4e9470). Beide sind enthalten; die Zuordnung bleibt eine Vermutung.
- Welche Teilzweige hineingehören. 223 von 386 Zweigen unter `cloud/` sind keine Vorfahren der Integration
  (Prüf-, Beleg-, Design- und spätere Arbeitsstände). Keiner lässt sich `basis-14` zuordnen; deshalb wurde
  keiner auf Verdacht gemischt. Ihr Inhalt wurde nicht einzeln verglichen.
- Von den 17 Zweigen `cloud/s-training*` ist nur `s-training-ladezeit2` nicht Vorfahr (ein Commit 1cbf2f016,
  «Offene Punkte: Kaltstart …»); ein Bezug zu `basis-14` ist nicht belegt.

## Prüfungen

Lint und Bau nicht gelaufen: Gegenüber der Integration kommt nur diese Datei hinzu.

## Offen

Sicher klären lässt es sich nur in der alten Sitzung: 4aa73f2f dort als eigenen Zweig pushen (Betreiber) und
gegen die Integration vergleichen.
