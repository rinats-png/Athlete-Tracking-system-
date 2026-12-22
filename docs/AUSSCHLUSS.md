# AUSSCHLUSS: bewusst nicht übertragene Unterlagen

Nur **Pfade und Gründe**, keine Inhalte. Pfade beziehen sich auf den lokalen Arbeitsbereich des bisherigen Entwicklungsrechners
(Wurzel `umbau/` bzw. `umbau/privat/`); sie sind in diesem Repository nicht vorhanden. Maßgeblich sind die Entscheidungen des Nutzers
(Ausschlüsse für Zugangsdaten, private Schlüssel, personenbezogene Daten, ungeklärte Nutzungsrechte, geschützte Forschungsunterlagen).
Die lokale Sicherung bleibt vollständig erhalten. Kategorien: **Z** Zugangsdaten/Schlüssel, **P** personenbezogen oder vertraulich,
**L** Lizenz/Nutzungsrechte ungeklärt oder beschränkt, **F** Fremd-Software, **R** Rohdaten/Zwischenergebnisse, **I** intern/sensibel, **U** unveröffentlichter Arbeitsstand außerhalb des Auftrags.

| Nr. | Pfad | Kat. | Grund |
|---|---|---|---|
| 1 | `privat/supabase-test/tls/` (Zertifikate, privater Schlüssel) | Z | privater Schlüssel |
| 2 | `privat/supabase-test/.status.env` | Z | Zugangsdaten-Datei des lokalen Teststacks |
| 3 | `privat/supabase-test/` (übrige Skripte, `node_modules`, `ergebnisse/`, `harness/`, `supabase/`) | Z/R | enthält lokale Testschlüssel; Ergebnisse sind Rohläufe; Vorgehen in `docs/audit/supabase-lokal.md` beschrieben |
| 4 | Dateien im privaten Ordner mit Token- oder Dienstrollenmustern (37 Dateien, Einzelprüfung ausstehend) | Z | mögliche Geheimnisse, ungeprüft |
| 5 | Dateien mit der E-Mail-Adresse des Nutzers (4 Stellen im privaten Ordner) | P | personenbezogen |
| 6 | Dateien mit Begriffen aus dem Personen- und Gesundheitsbereich (195 Dateien, nicht abschließend bewertet) | P | möglicher Personen- oder Gesundheitsbezug; bis zur Prüfung nicht übertragen |
| 7 | `privat/forschung/extrakte/` | L/R | Extrakte aus Quellen unterschiedlicher Lizenz (auch CC BY-NC, ND, ungeklärt) |
| 8 | `privat/forschung/db/` | R | lokale Literatur- und Referenzdatenbank |
| 9 | `privat/forschung/cache/`, `privat/forschung/out/` | L/R | Abrufcache (Volltexte, API-Antworten), Suchprotokoll-Rohdaten |
| 10 | `privat/forschung/venv/` | F | Fremd-Software (Python-Umgebung) |
| 11 | `privat/forschung/lauf/daten/`, `daten-probe*/` | R | Laufdaten, Probelaufdaten, Datenbanken, Berichte der Läufe |
| 12 | `privat/forschung/lauf/{ausdauer,ausdauer_B,griff_jugend,griff_zyk_B,kraft,kraft_B,sprung,sprung_B,tactical,tactical_B,zyklisch}/` | L/R | Arbeitsordner der Extraktionsagenten (A/B-Lesungen mit Zahlen aus Quellen) |
| 13 | `privat/forschung/lauf/luecken1/`, `luecken1_ids.json` | R | Trefferlisten der Lückensuche (Rohdaten) |
| 14 | `privat/forschung/lauf/.git/` | R | eigener lokaler Git-Verlauf des Rechercheprogramms |
| 15 | `privat/referenzen/prio2/opl.zip` (172 MB) | L | fremde Lizenzdaten (Leistungsregister) |
| 16 | `privat/referenzen/prio2/` (übrige Dateien), `privat/referenzen/abrufe/` | L/R | abgerufene Quellseiten und Extrakte |
| 17 | `privat/referenzen/geprueft.json`, `zweitlesung.json`, `zweitlesung.md`, `dodds_pruefung.md`, `offen.md` | L | Zahlen und Tabellenstellen aus Quellen mit beschränkter Lizenz; Zusammenfassung stattdessen in `WISSENSCHAFT.md` |
| 18 | `privat/recherche/` | R | Erfassung aus Nutzerunterlagen (Mastertabelle, PDF-Tabellen), Dublettenlisten |
| 19 | `privat/QUELLEN.csv`, `privat/matrix.csv`, `privat/matrix_zahlen.md`, `privat/TASKS.jsonl` | R | Altinventar (ungeprüft), heuristische Matrix, Aufgabenwarteschlange |
| 20 | `privat/inventur/` (inkl. `KYDON-Fachinventur.html`, `Pruefung/`) | P/L | Auswertung der Nutzerunterlagen und Fremdtabellen |
| 21 | `umbau-auftrag/inhalt/` (ZIP-Archive, Excel-Mastertabelle, PDFs, HTML-Inventur, KI-Auswertung, Probenskript) | P/L | Unterlagen des Nutzers und Fremdtabellen; im Wortlaut übernommen wurde nur der Umsetzungsauftrag |
| 22 | `privat/werkzeuge/` | F | geklonte Fremd-Repositories (ponytail, context7, modern-web-guidance); Versionen in `MASTERSTATUS.md` |
| 23 | `privat/graph/` | R | lokale Graphify-Ausgabe |
| 24 | `privat/anfragen/` | I/P | unversandte Entwürfe externer Kontaktaufnahmen mit Autorennamen; keine Kontaktaufnahme ohne Freigabe |
| 25 | `privat/berichte/` (Statusberichte, Skripte `fakten.sh`, `wissenschaft.sh`, `pakete*.tsv`) | I | interne Berichte und lokale Auswertungsskripte; Kernaussagen in `MASTERSTATUS.md` |
| 26 | `privat/audit/sicherheit.md` | I | internes Sicherheitsaudit mit Schwachstellen eines unveröffentlichten Stands |
| 27 | `privat/audit/{a11y.md,a11y-sweep*,kamera.md,suite.md,abnahme-p0-tests/}` | R/I | Rohläufe und lokale Zwischenberichte |
| 28 | `privat/{A-datenfluss,B-repro,D-wege,KERN,COACH,EINSTIEG,TRAINING,PFLEGE,REFBASE,W3-ENTWURF,W3V,SYNC-ENTWURF,VERTRAG,DURCHSATZ,ABDECKUNG,WERKZEUGE}.md`, `privat/STATUS.md` | I | interne Arbeitsprotokolle; Ergebnisse in den Übergabedokumenten zusammengefasst |
| 29 | `privat/sprint/` (Hilfsskripte für Modellaufruf, Plätze-Sperre, Sprachmerge, Abdeckungsliste) | I | lokale Hilfsskripte mit Modell- und Pfadbezug |
| 30 | `privat/belege/`, `privat/marke17b/` | R | Prüfskript (liegt als Test im Repository), Kopien der Markendateien (Original bereits in `src/assets/brand/`) |
| 31 | `verlagerung/` (Bundles, `privat-sicherung-*.tar.gz`, `ungesichert/`, `oeffentlich-pruefung/`, `SHA256SUMS.txt`, Bericht) | P/I | vollständige Sicherungen und Diff-Snapshots unveröffentlichter Arbeitsbäume; enthalten ausgeschlossene Inhalte |
| 32 | `werk/` | F/Z | lokale Umgebung (Browser, Systembibliotheken, Container-Daemon samt Daten) |
| 33 | `app/` (unveränderte Testkopie des historischen Stands) | U | Referenzkopie, bleibt unverändert lokal |
| 34 | `ergebnis/`, `lauf/` im Wurzelordner (Bedientest-Ergebnisse, Bildschirmaufnahmen, Skripte, Logs) | R/P | frühere Testläufe, Bildschirmaufnahmen mit unbekanntem Inhalt |
| 35 | `umbau/wt/`, `umbau/pflege-bau/` (Arbeitsbäume, Baustände) | U | unveröffentlichte Arbeitsstände einzelner Agenten |
| 36 | Nicht committete Änderungen in lokalen Arbeitsbäumen (a11y, abnahme-p0, d5, f7, p0sync) und deren Diff-Snapshots | U | Zwischenstände ohne Prüfung; nur lokal gesichert. (Die drei nicht integrierten Zweige `sp-maengel`, `sp-a11y`, `sp-p0sync` sind separat im Repository, nicht Teil des Übergabezweigs.) |
| 37 | Persönliche Konfiguration und Anmeldedaten des Entwicklungsrechners (Benutzer-Konfigurationsordner, Token-Speicher der Werkzeuge) | Z/P | nie übertragen |

**Anzahl der Ausschlusseinträge: 37.**

Aus der Übergabe gelöscht oder verändert wurde nichts; es wurde nur nicht kopiert. Bei Bedarf einzelne Positionen mit ausdrücklicher Freigabe
des Nutzers und nach Einzelprüfung (Lizenz, Personenbezug, Geheimnisse) nachreichen.
