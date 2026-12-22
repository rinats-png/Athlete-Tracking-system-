> Aus dem lokalen Arbeitsstand übernommen und bereinigt.

# Forschungsumgebung (projektisoliert: privat/forschung/venv, Stand 22.12.)
Installiert (pip, nur Wheels): PyAlex 0.21 (MIT), Biopython 1.89 (Biopython-Lizenz), habanero 2.9.2 (MIT), pdfplumber 0.11.11 (MIT), pydantic 2.14.4 (MIT). AJV liegt ggf. in node_modules (vor Nutzung prüfen).
Direkte APIs statt Zusatzpaket: Europe PMC REST, OpenAlex, Crossref (inkl. Retraction-Watch-Daten), NCBI E-utilities. Erreichbarkeit 22.12. geprüft: PyPI, Europe PMC, OpenAlex.
Zurückgestellt (Bedarf erst zeigen): Docling/GROBID (groß, CPU ist Engpass), PaperQA2 (braucht Modellanbindung, keine bezahlte API), ASReview, BibDedupe, Zotero/Pyzotero, metafor (R nicht geprüft), BioMCP, robvis. Europe-PMC-R-Paket: unnötig.
Regeln: keine privaten Daten in Anfragen; keine E-Mail-Adresse als «polite pool»-Kennung; Cache forschung/cache/ (vor jeder Abfrage prüfen), Suchprotokoll forschung/out/SUCHPROTOKOLL.csv (Anfrage, Datenbank, Datum, Treffer, Ausschlussgrund).
