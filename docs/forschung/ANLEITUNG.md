# Arbeitsauftrag für Forschungsdossiers (Sprint ab 22.12.2026)

Ziel: je Arbeitsbereich ein Dossier unter `docs/forschung/dossiers/<Kennung>.md`. Kein App-Code, keine Datei
unter `src/`, kein `git commit` (die Koordination übernimmt).

Zuerst lesen: `WISSENSCHAFT.md`, die Regeln in `docs/masterauftraege/02-SPRINTAUFTRAG.md` §8–§11 und – nur für
die eigenen Tests – `src/data/testCatalog*.ts`, `src/data/testProtocols.ts`, `src/data/referenceBase/`,
`src/data/references*.ts`, `src/data/referencesWithdrawn.ts`.

## Harte Regeln
- Keine erfundenen Quellen, Werte, Perzentile oder Extrapolationen. Was nicht selbst gelesen wurde, heißt
  «nicht gelesen» (nur Abstract = «nur Abstract»).
- Das Repository ist **öffentlich**. Zahlen nur aus Quellen mit eindeutig freier Lizenz (CC BY, CC0, gemeinfrei),
  mit Namensnennung. CC BY-NC, CC BY-NC-ND, ungeklärt, Verlagsinhalte, Behördenseiten: **nur Fundstelle**
  (DOI/PMID/URL, Tabelle, Seite), keine Zahlenreihen. Keine Volltexte oder PDFs ins Repository.
- Lizenz nachschlagen (PMC-Lizenzfeld, Crossref), nicht vermuten. Retraktion/Korrektur prüfen.
- An externe Dienste nur fachliche Suchbegriffe; nichts über das Projekt oder Personen. Niemanden kontaktieren.
- Keine Modellbezeichnungen in Dateien. KI-Lesung als «KI-Erstlesung» kennzeichnen; freigegeben ist damit nichts.

## Aufbau je Dossier
1. Tests im Bereich (Kennung aus dem Katalog) mit App-Protokoll und heutigem Vergleichsstand.
2. Fundstellen-Tabelle: ID, Zitat, DOI/PMID, Lizenz, Population (Alter, Geschlecht, Sport, Niveau, Land), n,
   Kennzahl, Einheit, Messverfahren, Tabelle/Seite, gelesen (voll/Abstract/nein).
3. Protokollabgleich je Test: passt / weicht ab (worin) / unklar.
4. Übernahmefähige Werte (nur freie Lizenz **und** passendes Protokoll), mit Fundstelle je Zeile, als
   «wartet auf Zweitlesung».
5. Reliabilität, Messfehler, kleinste relevante Veränderung (mit Fundstelle).
6. Lücken, Widersprüche zum heutigen App-Stand, Vorschlag (übernehmen / sperren / nur Fundstelle / Eigenvergleich).

Abschlussmeldung an die Koordination: höchstens 15 Zeilen (Anzahl gelesener Quellen nach voll/Abstract,
übernahmefähige Tests, Befunde mit Handlungsbedarf, was nicht erreichbar war).
