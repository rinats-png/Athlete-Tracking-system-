> Übernommen aus dem lokalen Wiederanlauf vom 22.12.2026, bereinigt. Gilt für den Neustart in der Cloud-Sitzung; die Uhrzeiten (13:01 usw.) sind historisch.

# Wiederanlauf (Masterauftrag: MASTERORDER.md, Entscheidungen: ENTSCHEIDUNGEN.md)
Stand: [MASTERSTATUS.md](MASTERSTATUS.md) · Plan: [SPRINTPLAN.md](SPRINTPLAN.md) · Regeln für Agenten: dort unten · Aufträge: `docs/masterauftraege/`
Code: Zweig `cloud/uebergabe` (enthält den Integrationsstand `umbau/integration`). Vorschauen: externer Ordner des Nutzers (nicht im Repository). Marke: `src/assets/brand/`. Forschung: siehe [WISSENSCHAFT.md](WISSENSCHAFT.md); lokale Forschungsdaten wurden nicht übertragen ([docs/AUSSCHLUSS.md](docs/AUSSCHLUSS.md)).

## Sprint ab 13:01 – Start mit 16, danach nachfüllen (Modell immer explizit)
Wissenschaft (mind. 8 von 16):
 W1 Unterlagen+Git-Historie+Drive sichten, Testkatalog (TESTKATALOG.json, Aliasliste) – Stufe C
 W2 Referenzschema (pydantic/JSON-Schema), Matrix-/Inventur-Skripte, gemeinsamer Suchcache – Stufe A
 W3 die 15 ungeprüften Fremdvergleiche zweitlesen (Prüfer B) – Stufe A
 W4 Zweitlesung Prio2 (643) fortsetzen – Stufe A
 R1 Griff/Kinder-Jugend (FitBack, Tomkinson) – Stufe B
 R2 Ausdauer/CPET/Feldtests (FRIEND, Cooper, Shuttle) – Stufe B
 R3 Kraft/Kraftausdauer/Kraftdreikampf – Stufe B
 R4 Sprung/Sprint/Agilität – Stufe B
 R5 Kampfsport inkl. SJFT/Judogi (Agostinho-Zuordnung am Original) – Stufe B
 R6 Schwimmen/Rad/Lauf/Triathlon/Rudern – Stufe B
 T1 Tactical DE (Polizei Länder, Bundespolizei, Bundeswehr) – Stufe B · T2 Feuerwehr/Rettungsdienst/international – Stufe B
 später: Senioren, Mannschaft, Beweglichkeit/Gleichgewicht; Prüfer B je Extraktion (getrennt, ohne A zu sehen)
Technik:
 P0 Abgleich Rest (1000 Zeilen, Restore/«lokal behalten», Konfliktanzeige) – Stufe-A-Analyse + Stufe B
 P0 Alter am Messdatum überall + Protokollfehler (SJFT, Schwimm-Richtung, gi_grip_hang) – Stufe B
 F7 prüfen/integrieren – Stufe B · Rolle «beides» – Stufe B · Marke 17B/Design nach Vorschauen – Stufe B
 Danach: D5/D6, A11y, Kamera, Sicherheit, Vereine, Empfehlungen, Diagramme, Sprachen, Abnahme je Paket.
Lokal: höchstens 2–3 Build/Test-Plätze (sprint/slot.sh); PDF-Verarbeitung nacheinander.
Prüferregel: A und B getrennt, Vergleich per Skript; Abweichung → dritte Prüfung. KI-Prüfung als solche kennzeichnen.

## Nachtrag 22.12.: monatlicher Wissenschaftslauf (AUFTRAG-WISSENSCHAFTSLAUF.md, Teil des Masterauftrags)
- Bahn WS ab 13:01 (Stufe A Entwurf, Stufe B Bau): wissenschaft/lauf/ (Programm; Daten lokal, nicht übertragen) – deterministisch (Suche, Cache, DOI-Dedupe, Retraktionsprüfung, Schema, Bericht md/html, Sperren/Wiederanlauf), KI-Schritte als Warteschlange; systemd-Timer «Sun *-*-01..07 02:00 Europe/Berlin», Persistent=true; Probelauf Griffkraft, Cooper, CMJ, VO2max, Judo mit allen Prüfungen aus §11. Erster regulärer Lauf 03.01.2027.


## Wiederaufnahme in der Cloud (Checkliste)

1. [CLOUD-START.md](CLOUD-START.md) lesen, `npm ci`, `npm run lint`, `npm run check:refbase`.
2. Zustand prüfen: `git log --oneline -10`, `git branch -a`; die drei nicht integrierten Zweige `umbau/sp-maengel`, `umbau/sp-a11y`, `umbau/sp-p0sync` (siehe [MASTERSTATUS.md](MASTERSTATUS.md)) liegen als Zweige im Repository, sind aber noch **nicht** gemergt: zuerst prüfen und in den Arbeitszweig integrieren (Konflikte mit `documentMerge.ts`, `schema.ts` möglich); die ungesicherten lokalen Änderungen fehlen.
3. P0-Pakete zuerst: Sync/Datenverlust (mit echtem lokalen Teststack, sonst als blockiert führen), Alter am Messzeitpunkt, Protokollfehler.
4. Wissenschaft: mindestens die Hälfte der Agentenkapazität, sofern genug unabhängige Aufgaben und Netzzugang bestehen ([WISSENSCHAFT.md](WISSENSCHAFT.md)).
5. Berichte dreimal täglich (07:00, 13:00, 19:00 Europe/Berlin) nur auf ausdrücklichen Wunsch als Cloud-Zeitplan neu einrichten (Kosten/Kontingent beachten). Pflichtinhalt: Fortschritt in drei getrennten Werten, seit letztem Bericht Erledigtes, laufende Arbeit, Offenes nach Priorität, Fehler/Entscheidungen, Tests, Ressourcen, vier getrennte Prognosen (optimistisch/realistisch/pessimistisch), Plan bis zum nächsten Bericht. Stufen trennen: implementiert, integriert, getestet, fachlich geprüft, abgenommen.
6. Nach jedem Schritt `MASTERSTATUS.md` aktuell halten; Arbeitsstand nur auf einen eigenen Zweig pushen.
