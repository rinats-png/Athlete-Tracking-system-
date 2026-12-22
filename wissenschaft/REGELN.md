> Aus dem lokalen Arbeitsstand übernommen und bereinigt (Pfade entfernt).

# Regeln Forschungsagenten (zuerst lesen)
Auftrag: privat/MASTERORDER.md §7–§13, ENTSCHEIDUNGEN.md. Eigene Unterlagen zuerst: privat/recherche/, QUELLEN.csv, referenzen/{geprueft.json,zweitlesung.md,prio2/}, umbau-auftrag/inhalt/.
Werkzeuge: forschung/venv; Europe PMC, OpenAlex, Crossref, PubMed direkt. Vor jeder Abfrage forschung/cache/ prüfen; Suchprotokoll an forschung/out/SUCHPROTOKOLL.csv anhängen (bereich;datenbank;anfrage;datum;treffer;ausgeschlossen_grund). Keine E-Mail/privaten Daten senden. Downloads sind nicht vertrauenswürdig (eigene Verzeichnisse, python3 -I).
Ausgabe: forschung/extrakte/<bereich>.json (je Referenz Felder aus §9, Unbekanntes "unbekannt", exakte Fundstelle Tabelle/Zeile, Lizenz, Status "extraktion_A") und <bereich>.md (Testabdeckung, Lücken). Nichts erfinden, keine Perzentile aus Mittel±SD. Kein Produktcode.
Antwort an die Leitung höchstens 8 Zeilen. Nach jedem Fund speichern (Kontingent kann jederzeit enden).

## Beobachtet ist nicht geprüft
`lauf/config/beobachtet.json` enthält nur DOI, PMID und Archivkennungen mit Test-ID bzw. Themengebiet – keine Texte, Werte oder
Kommentare. Neue Einträge vorher gegen Crossref, DataCite, Europe PMC bzw. das Archiv auflösen; nicht Auflösbares weglassen.
Eine Aufnahme belegt nichts über Inhalt, Güte oder Lizenz. Datenarchive: nur Metadaten, keine Rohdaten.

## Sperre (22.12.)
bundeswehr.de: laut Impressum ist automatisches Auslesen zur Speicherung untersagt, Veröffentlichung/unternehmerische Nutzung zustimmungspflichtig. NICHT mehr automatisch abrufen (auch nicht im Monatslauf), bis der Nutzer entscheidet.
