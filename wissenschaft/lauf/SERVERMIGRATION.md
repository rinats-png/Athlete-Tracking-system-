# Servermigration

1. Auf dem alten Rechner: `./installieren.sh --entfernen` (verhindert Doppelbetrieb).
2. Kopieren: diesen Ordner einschließlich `.git` und `daten/`; dazu `privat/referenzen/`, `privat/QUELLEN.csv`,
   `privat/forschung/extrakte/`, `privat/forschung/out/` und das Produkt-Repo. Cache und `venv` nicht nötig.
3. Gleiche Ordnerstruktur (`privat/forschung/lauf`) oder `KYDON_PRIVAT` und `KYDON_REPO` in den Service-Units setzen.
4. Dienstbenutzer: `loginctl enable-linger <benutzer>`; dann `./installieren.sh`. Zeitzone steht im Timer selbst.
5. Abnahme: `python -m unittest discover -s tests`, `python -m kydon_lauf probelauf`, `status`.

`daten/forschung.db` ist eine SQLite-Datei; vor dem Kopieren darf kein Lauf aktiv sein (`status`).
Ohne Produkt-Repo bleiben `config/katalog.json` und die letzte Fassung gültig, die Schemaprüfung entfällt und
`fassung.sicherstellen()` bricht ab, weil die Referenzbasis fehlt: Repo (nur lesend) mitkopieren.
