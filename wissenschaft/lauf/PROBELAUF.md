# Probelauf 22.12.2026

Läufe in getrennten Datenordnern (`daten-probe`, `daten-probe-voll`, `daten-probe-alle`); der Echtbestand `daten/` ist leer.

## 1. Was ist eingerichtet?
systemd-Benutzer-Timer (Linger an): `kydon-forschung.timer` (`Sun *-*-01..07 02:00:00 Europe/Berlin`, `Persistent=true`)
und `kydon-forschung-nachholen.timer` (täglich 11:23, setzt nur offene Läufe fort). Keine Windows-Änderung.

## 2. Erster regulärer Lauf
03.01.2027 02:00 CET, als Vollprüfung (noch keine erfolgt). Nur wenn die WSL-Instanz läuft, sonst beim nächsten Start.

## 3. Angebundene Datenbanken
Europe PMC, PubMed (E-Utilities), Crossref (samt Retraction-Watch-Hinweisen): alle 219 Suchbereiche.
OpenAlex: nur die 12 handgeschriebenen Bereiche und Zitationen der Schlüsselstudien; ohne Schlüssel gemeinsames
Gratisbudget je IP, heute einmal HTTP 429. PyPI nur für Werkzeugstände.

## 4. Repositories und Pakete
Eigenes lokales Git-Repo `lauf/` (kein Remote). Produkt-Repo nur lesend (Testkatalog, Referenzbasis, `check.ts`).
Genutzt wird pydantic, sonst Standardbibliothek. PyAlex, Biopython, habanero, pdfplumber sind installiert, hier ungenutzt.

## 5. Was läuft ohne KI-Dienst?
Suche, Cache, DOI-/PMID-Dedupe, Vorfilter, Retraktions-/Korrekturprüfung, Sperre bei Retraktion in neuer Fassung,
Ergänzung fehlender PMID/PMCID, Schemaprüfung, Warteschlange, Bericht md/html, Wiederanlauf, Fehlerprotokoll.

## 6. Verbleibende Abhängigkeiten
Laufende WSL-Instanz und Internet; Node und Produkt-Repo (Katalog, Schemaprüfung); Verfügbarkeit der Gratis-APIs.
Anmeldung beim KI-Dienst und Kontingent für Screening, Volltextprüfung, Zweitextraktion und Entscheidungsvorlagen.
Kein Smartphone-Push aus dem Programm: Meldungen nur als Datei und im Journal, **keine Zustellung erprobt**.

## 7. Ergebnis

| Prüfung (§11) | Ergebnis |
|---|---|
| Fünf Bereiche, inkrementell 90 Tage | 405 Treffer, 248 Publikationen, 149 zum Screening (Griffkraft 72, CMJ 45, VO2max 28, Judo 3, Cooper 1 Kandidaten) |
| Fünf Bereiche, vollständig | alle Aufgaben ok inkl. Zitationen/Literaturlisten; 2 906 Publikationen, 2 295 zum Screening |
| Wiederholung ohne Dubletten | zweiter Lauf mit leerem Cache: 405 erneut geholt, 0 neu, 0 DOI-/PMID-Dubletten |
| Ohne Internet (toter Proxy) | «unvollstaendig», 23 Aufgaben offen, Zeitfenster nicht fortgeschrieben, Fehlerprotokoll |
| Unterbrechung | SIGKILL nach 30 s; paralleler Start abgewiesen; Fortsetzung übersprang erledigte Aufgaben |
| Geänderte Publikationen | live: bekannte zurückgezogene Arbeit (Crossref) erkannt; Feldänderungen nur mit Testdaten |
| Fehlerhafte Referenzen | falsche Einheit, nicht monoton, Perzentile aus Mittel/SD, abweichende Zweitlesung abgewiesen; Retraktion = C |
| Bericht | 15 Punkte und Vergleichstabelle, md und html; «Vormonat» erst ab zweitem Monat |
| Benachrichtigung | nur Ablage/Journal (siehe 6) |
| Nächster Termin | `list-timers`: So 03.01.2027 02:00 CET |
| Alle Bereiche unter systemd | 33 min, 700 Abrufe; 666/666 Aufgaben Europe PMC/PubMed/Crossref ok; 12 OpenAlex beim Wiederanlauf ok |
| Unit-Tests ohne Netz | 25 bestanden |

Im Probelauf gefunden und behoben: verwaiste Prüfpakete hielten einen Lauf dauerhaft offen; fehlende Retraktionsabfrage
bei neuen Einträgen; erzeugte Suchanfragen verlangten die exakte Wortfolge (112 von 219 Bereichen ohne jede Literatur,
jetzt 34 bei Europe PMC, 36 bei PubMed). Der Gesamtlauf über alle Bereiche fand **vor** dieser Änderung statt.

Echte Befunde: `10.1371/journal.pone.0064319` (HUNT-Ausdauerreferenz, in `extrakte/ausdauer.json`) hat eine
Verlagskorrektur, Zahlen prüfen. In `referenzen/*/geprueft.json` fehlt bei 398 Einträgen n.

Nicht erprobt: Start der Unit `kydon-forschung.service` selbst (dasselbe Programm lief als transiente Unit),
Nachholen nach echtem Ausschalten, Vollprüfung über alle Bereiche, App-Regressionstests (nicht Teil des Programms).

## 8. Ressourcen und Kosten
API-Kosten 0 €. Inkrementeller Monatslauf: rund 35–45 min (gemessen 33 min vor der Suchänderung), etwa 700–800 Abrufe,
rund 70 MB Cache (verfällt nach 40 Tagen), Datenbank wenige MB je Lauf, kaum CPU.
Vollprüfung (Januar, April, Juli, Oktober): **geschätzt** 1–2 h, nicht gemessen.
KI-Kontingent (grobe Schätzung aus Zeichenzahl/4, nur Eingabe): inkrementell 606 Screening-Einträge ≈ 0,25 Mio. Token;
die erste Vollprüfung liefert allein für die fünf Bereiche 2 295 Einträge ≈ 1 Mio. Token, über alle Bereiche ein
Mehrfaches. Volltextextraktion kommt hinzu. Priorität 1 zuerst abarbeiten.
