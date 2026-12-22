# SPRINTPLAN (Übergabe)

> Übernommen aus dem lokalen Plan vom 22.12.2026 und bereinigt. Zeiten beziehen sich auf den ursprünglichen Sprint (22.12. 13:00 bis 25.12.); in der Cloud-Sitzung neu terminieren. Pakete und Reihenfolge gelten weiter. Zweig-/Worktree-Namen (`umbau/sp-*`) bezeichnen lokale Arbeitszweige; die drei noch nicht integrierten (`sp-maengel`, `sp-a11y`, `sp-p0sync`) liegen als Zweige im Repository und stehen in [MASTERSTATUS.md](MASTERSTATUS.md). Verweise auf `audit/…`, `privat/…`, `berichte/…` meinen lokale Arbeitsdateien; bereinigte Audits liegen unter [docs/audit/](docs/audit/), der Rest steht in [docs/AUSSCHLUSS.md](docs/AUSSCHLUSS.md).

**Zuerst WIEDERANLAUF.md lesen (Masterauftrag ab 13:01, Agentenaufteilung); dieser Plan ist die ältere Grundlage.** Anspruchsvolles mit der stärksten verfügbaren Modellstufe (Stufe A).

Bis 13:00 regulär: höchstens ~8 Agenten, keine neuen Wellen. Regeln: Abschnitt «Gemeinsame Regeln» unten.

## Um 13:00
1. get_session: rate_limit_info prüfen. 2. Fertige Zweige mergen (Kern zuerst). 3. Pausierte fortsetzen (SendMessage). 4. Auffüllen.

## Bahnen (W = Worktree wt/<name>, Zweig umbau/sp-<name>)
| Bahn | W | wartet auf | Stand/Notiz |
|---|---|---|---|
| Kern Bewertungslogik | kern | – | integriert 2eb997d0, lint grün; 3 rote Grenzfälle ohne Primärquelle |
| W3-V Vorbereitung | w3v | Kern (Rebase) | läuft |
| W3-N / E / D | w3n w3e w3d | Kern; E nutzt planRetest aus D | laufen |
| F6 Coach, Stempel | f6 | Kern | läuft; einziger schema.ts-Eigentümer |
| Referenzanbindung | refint | Kern | läuft (Stufe A) → Abnahme durch Stufe A |
| Suite Chromium | suite | – | läuft → audit/suite.md |
| F7 Trainingsreste | f7 | – | pausiert; 837b237c UNGEPRÜFT: tsc, Build, Regressionsfälle, i18n-Diff offen |
| D5/D6 Profil | d5 | refint; Freigabe lib/scoring.ts: ja (Leitung, nach Kern-Merge) | pausiert; Stempelfunktion mit W3-E abstimmen |
| Offline/Sync | offline | – | pausiert; audit/offline.md (Serien-Löschungen, Einträge während Abgleich, athlete-1) – zuerst! |
| A11y/Breiten | a11y | W3-Merges | pausiert |
| Sicherheit | (lesend) | – | pausiert → Stufe A |
| Protokolle/Inventur | (lesend) | – | pausiert; inventur/zwischenstand_tests (SJFT 12 m statt 6 m, Richtung css_speed, gi_grip_hang) |
| Kamera | kamera | – | pausiert |
| Zweitlesung Prio2 | (lesend) | – | pausiert → Stufe A |

## Neu ab 13:00
Matrix neu (nach refint) · Referenzen 5/10 km, Lauf-Cooper, Rudern, Sprint, Langbahn, acht Sportprofile · Vereinsverwaltung/Gruppentests · Empfehlungen und Trainingsprogramme · Designsystem/17B/Vorschauen · Diagramme/Vergleich · Sprachgegenlesung (Stufe C) · Performance/Bundle · Abnahme je Paket (Stufe A) · Suite in 3 Browsern · zwölf KI-Pilotrollen · Abschlussbericht.
Ergänzen nach ABDECKUNG.md.

## Modelle
Stufe A (anspruchsvoll): Architektur, Statistik, unabhängige Gegenprüfung und Abnahme, höchstens 3 gleichzeitig. Stufe B (Standard): Entwicklung, Recherche. Stufe C (leicht): Inventur, Wiederholungsprüfungen, Gegenlesung. In der Cloud das Modell je Auftrag explizit angeben und die tatsächlich bediente Stufe nachprüfen.
Build/Test: lokal waren 3 Plätze (Sperrskript) üblich; in der Cloud nach gemessener Last wählen.

## Nachlauf aus W3-E/W3-V (ab 13:00)
- W3-V: Einordnung in features/tests auf selectForResult umstellen (preparation.ts nach src/domain); Alter am Messtag bei recordResult nachprüfen; Bestätigungstext nicht in Ich-Form für Trainer.
- W3-E: Textgegenlesung durch kydon-Stufe A; «≈» auch in AnalysisHome/BenchmarkRow; «0 cm mehr als jetzt» und «Ab 1 weiteren Messungen» beheben.

## Startreihenfolge 13:01 (ENTSCHEIDUNGEN.md ist bindend)
P0 (keine Abnahme ohne Nachweis): (a) offline: Datenverlust reproduzieren→beheben (audit/offline.md) (b) Alter zum Messzeitpunkt überall (TestRunScreen, ReportScreen, recordResult, weitere suchen) (c) Protokollfehler (inventur/zwischenstand_tests).
Wissenschaft (≥50 %): 160 Tests in Bereiche teilen – Kraft/Kraftdreikampf · Sprung/Sprint · Lauf/Cooper · Ergometrie/Rad/Rudern · Schwimmen/Triathlon · Kampfsport · Mannschaft · HYROX/funktionell · Griff/Rumpf/Beweglichkeit · Tactical je Organisation (mehrere) · Senioren/Jugend · Zweitlesung Prio2 · unabhängige Gegenprüfung (Stufe A) · Matrix-Zusammenbau per Skript.
Technik: F7, W3-N-Rest, D5/D6, Rolle «beides» (Migration), Marke 17B, A11y, Kamera, Sicherheit, Vereine, Empfehlungen, Diagramme, Sprachen.

## Nachtrag W3-N
- docs/produktdoktrin.md §6 (alte Reiternamen) und docs/offen.md nachführen; Wiederholungskarte: selbst geplanter Retest ohne Vorrang; planHub-/checkin-/raceWeather-Rotfälle gegen Basis prüfen; docs/offen.md Behördenausschluss laut Entscheidung 2 anpassen.


---

# Gemeinsame Regeln aller Sprint-Agenten

> Aus `sprint/SPRINT.md` des lokalen Standes. Ortsbezogene Angaben sind für die Cloud angepasst.

- Projekt KYDON. Pro schreibendem Agent ein eigener Worktree/Zweig ab der festgelegten Wellen-SHA (vorher HEAD prüfen). Regeln: `CLAUDE.md` (§19), `docs/architecture.md`. Antworten und Commits deutsch.
- Vorwissen nicht neu erheben: [MASTERSTATUS.md](MASTERSTATUS.md), [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md), [WISSENSCHAFT.md](WISSENSCHAFT.md), [ABNAHMEMATRIX.md](ABNAHMEMATRIX.md), Auftragswortlaut in `docs/masterauftraege/`.
- `tsc`, Build und Playwright nur begrenzt parallel (Playwright höchstens `--workers=2`, `--trace off`, gezielte Specs); Bau mit Platzhalter-Backend (siehe [CLOUD-START.md](CLOUD-START.md)), eigener `KYDON_DIST`/`KYDON_PORT` je Agent. `scripts/pruefbau.sh` nie ungeprüft verwenden (produktive Adresse).
- Nur eigene Pfade ändern. `src/lib/store/schema.ts` nur, wenn der Auftrag es sagt (eine Versionskette, ein Eigentümer). Kein neues Paket, keine Normwerte ohne geprüfte Quelle, jeder Text in 8 Sprachen (JSON wird je Schlüssel gemergt).
- Kein Push auf `main`, kein Deployment, keine Produktion, keine fremden Projekte. Nur eigene Prozesse beenden.
- Kleine Commits im eigenen Zweig; Autor «Claude» mit der Anthropic-noreply-Adresse, Trailer «Co-Authored-By: Claude Code»; keine Modellnamen; keine Git-Konfiguration ändern. Nach jedem sinnvollen Schritt committen (Wiederanlauf).
- Abschluss: Bericht höchstens 25 Zeilen: implementiert, getestet (Zahlen), rot/offen, Commits. Nichts behaupten, was nicht geprüft ist. Ein Agent bewertet seine eigene kritische Änderung nicht abschließend.
