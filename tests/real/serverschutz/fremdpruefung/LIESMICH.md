# Messskripte der Fremdprüfung

Sie geben Messwerte aus und urteilen nicht: «ok» heisst nur, dass das Skript durchlief. Deutung in
`docs/sprint/FREMDPRUEFUNG-SERVERSCHUTZ.md`. Nur lokaler Stapel, erfundene Konten.

Voraussetzung: Stapel aus `../stapel.sh`, `stapel.env` geladen, warten bis PostgREST antwortet.

- Nur SQL und PostgREST: `node --test erste-pruefung.test.mjs` (Stand `4e57a368`), `node --test nachpruefung.test.mjs`
  (Stand `152d0c98`, braucht `20261223230000`).
- Echte Apps: Variablen wie im Kopf von `../echte-app.mjs`. Zuerst `node api.mjs` im Hintergrund, dann
  `node messung4.mjs ohne,druck`, `node n1-trainingszeile.mjs`, `node n2-wiederaufbau.mjs` oder `node n3-gleiche-kennung.mjs`.
