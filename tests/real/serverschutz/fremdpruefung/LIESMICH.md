# Messskripte der Fremdprüfung

Sie geben Messwerte aus und urteilen nicht: «ok» heisst nur, dass das Skript durchlief. Deutung in
`docs/sprint/FREMDPRUEFUNG-SERVERSCHUTZ.md`. Nur lokaler Stapel, erfundene Konten.

Voraussetzung: Stapel aus `../stapel.sh`, `stapel.env` geladen, warten bis PostgREST antwortet.

- Nur SQL und PostgREST: `node --test erste-pruefung.mjs` (Stand `4e57a368`), `node --test nachpruefung.mjs`
  (Stand `152d0c98`, braucht `20261223230000`).
- Echte Apps: Variablen wie im Kopf von `../echte-app.mjs`. Zuerst `node api.mjs` im Hintergrund, dann
  `node messung4.mjs ohne,druck`, `node n1-trainingszeile.mjs`, `node n2-wiederaufbau.mjs` oder `node n3-gleiche-kennung.mjs`.
- Stand `a86dfa0d`: `node --experimental-strip-types --test zweite-nachpruefung.mjs` (hier **urteilen** die Fälle: rot = Befund;
  mit SRV-1 im Stapel `SSZ_SRV1=1`) und `migrationen.sh <arbeitsordner>` (Rückbau und Reihenfolge, verändert den Stapel).
  `stapel.sh` und die vier Migrationen dafür vom Zweig `cloud/serverschutz-alte-apps` nehmen, die übrigen vier aus
  `cloud/p0-a5-koerperwerte`.
- Stand `4414968d`: `node --experimental-strip-types --test dritte-nachpruefung.mjs`, gleiche Lesart und Voraussetzungen.
- Stand `e5a03944`: `node --test sechste-pruefung.mjs`, rot (S…) heisst Befund. Auf `main` mit `20261224125000` ebenfalls `SSZ_STAND=main`.
- Stand `b6c4185a`: `node --test fuenfte-pruefung.mjs`, rot (F…) heisst Befund. Mit SRV-1 `SSZ_SRV1=1`, auf dem Schema von `main` mit
  `20261224130000` allein `SSZ_STAND=main`. Braucht `stapel.sh` aus diesem Stand (`SSZ_PREFIX`).
- Stand `3653db6f`: `node --experimental-strip-types --test vierte-pruefung.mjs`, gleiche Lesart. Der Lasttest läuft nur mit `SSZ_LAST=1` und
  schaltet dabei `a0_lock_pool` zeitweise ab: nicht abbrechen, sonst den Stapel neu aufbauen.
