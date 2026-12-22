# Installation

Voraussetzungen: Linux mit systemd-Benutzersitzung und Linger (`loginctl enable-linger`), Python ab 3.11 mit venv,
ausgehendes HTTPS zu Europe PMC, NCBI, Crossref, OpenAlex, PyPI. Für Katalogexport und Schemaprüfung der
Referenzbasis zusätzlich Node ab 22.18 und das Produkt-Repo mit `node_modules`.

    ./installieren.sh              # venv (falls nötig), Units, Timer
    ./installieren.sh --entfernen  # Timer und Units entfernen; Daten bleiben

Befehle (in diesem Ordner, mit `../venv/bin/python -m kydon_lauf …`):

| Befehl | Zweck |
|---|---|
| `inkrementell [--bereiche a,b]` | seit letztem Erfolg, 90 Tage Überlappung |
| `vollstaendig [--bereiche a,b]` | ohne Zeitfenster, plus Zitationen, Literaturlisten, Werkzeugstände |
| `status` | letzter/nächster Lauf, Timer, Warteschlange, Fassung |
| `probelauf` | Griffkraft, Cooper, CMJ, VO2max, Judo |
| `nachholen` | offenen Lauf fortsetzen |
| `warteschlange [--erledigt ID …]` | Aufgaben für KI/Fachprüfung |
| `meldungen` | nicht zugestellte Benachrichtigungen |
| `pruefe-referenzen A.json --zweit B.json` | Validierung, Zweitextraktion, Kategorie A–D (nur Einordnung, keine Übernahme) |
| `pruefe-doi DOI …` | Retraktions-/Korrekturstatus |
| `katalog [ref]` | Tests und Sportarten neu einlesen |
| `zuruecksetzen VERSION` | aktuelle Fassung zurücksetzen |

Konfiguration: `config/quellen.toml` (Quellen, Grenzen, Sperrliste), `config/bereiche.toml` (Suchstrategien).
Optionaler kostenloser OpenAlex-Schlüssel: `OPENALEX_API_KEY=…` in `~/.config/kydon-forschung.env` (Modus 600).
Ein Suchbegriff «a + b» verlangt beide Wörter. Daten: `daten/` (Datenbank, Berichte, Fassungen, Warteschlange, `fehler.log`); Cache `../cache/lauf`,
Suchprotokoll `../out/SUCHPROTOKOLL.csv`. Prüfungen: `../venv/bin/python -m unittest discover -s tests`.

## Grenzen
- WSL: Timer laufen nur, solange die WSL-Instanz läuft; sie weckt Windows nicht. Ein verpasster Termin wird
  beim nächsten Start nachgeholt (`Persistent=true`).
- Kein Smartphone-Push: aus Skripten gibt es keinen vorhandenen Weg. Meldungen liegen in `daten/benachrichtigungen/`
  und im Journal. Eine Agenten-Sitzung kann sie per PushNotification weitergeben (nicht erprobt), oder
  `[benachrichtigung] befehl` in `quellen.toml` setzen.
- KI-Schritte (Screening, Extraktion, Zweitextraktion, Entscheidungsvorlagen) laufen nicht automatisch; sie brauchen
  Anmeldung beim KI-Dienst und Kontingent und warten in der Warteschlange.
- Kategorie A wird automatisch nur für bibliografische Ergänzungen (PMID/PMCID) übernommen. Neue Referenzgruppen
  werden eingeordnet, aber nicht selbsttätig in eine Fassung geschrieben.
- Die Auswirkungsanalyse bildet die Zuordnung mit synthetischen Fällen nach. App-Regressionstests (Diagramme,
  Ergebnistexte, Coach-/Athletenansicht) und historische Ergebnisse prüft das Programm nicht.
- Vom Auftrag §3 genannte Zusatzwerkzeuge (BioMCP, ASReview, Docling, GROBID, Zotero u. a.) sind nicht angebunden.
