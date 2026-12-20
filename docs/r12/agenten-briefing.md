# Gemeinsames Briefing R12 (für alle Teilagenten)

Projekt: KYDON, PWA für Leistungsdiagnostik und Training (React 19, Vite, Tailwind 4, localStorage, Supabase-Abgleich).
Hauptcheckout: `/home/user/Athlete-Tracking-system-`, Zweig `kydon-redesign`. Du arbeitest in einem eigenen Worktree.
**Notiere zu Beginn deinen Basis-Commit (`git log --oneline -1`) und nenne ihn im Abschlussbericht.**

## Pflichtlektüre (nur was du brauchst)
- `CLAUDE.md` (harte Regeln), `docs/architecture.md` §16–§21, `docs/produktdoktrin.md`
- Dein Paket in `docs/r12/aufgabenregister.json` und die dort genannten R11-Berichte in `docs/r11/`
  (keine neue Bestandsaufnahme bereits dokumentierter Bereiche).

## Harte Regeln (verbindlich)
- Alles auf Deutsch (Doku, Kommentare, Bericht), Stil der umgebenden Dateien.
- Jeder Oberflächentext in allen 8 Sprachen (de en fr es nl da nb sv; `src/i18n/<l>.json` bzw. `<l>.extra.json`),
  Prüfung `node scripts/checkLocale.mjs <lang>`.
- Fachlogik nur in `src/domain` (rein: kein React, kein Netz, kein Storage, kein DOM).
- Schemaänderung des lokalen Bestands = Migration in `src/lib/store/schema.ts` + Version +1, rückwärtskompatibel,
  bestehende Nutzerdaten bleiben. **Nur das Paket, dem `schema.ts` im Register zugeteilt ist, ändert es.**
- Keine Referenzwerte, Grenzwerte, Formeln, Idealwinkel oder Trainingsregeln ohne Quelle; keine erfundene Genauigkeit,
  keine erfundenen Prozentangaben, keine erfundenen Quellen, keine fingierten Freigaben.
  «Besser/schlechter» nur gegen den Messfehler (`src/domain/change.ts`).
- Keine Diagnosen und keine Aussagen über Verletzungsrisiken. Messwert, beobachtete Abweichung und fachliche Bewertung
  strikt trennen. Fachlich ungeprüfte Technikurteile nur im experimentellen Bereich (Vorschau).
- Kamera: keine standardmäßige Speicherung von Videos oder vollständigen Bild-für-Bild-Skelettdaten; keine
  automatische Übertragung nach außen.
- **Keine neuen npm-Abhängigkeiten und keine neuen Modelldateien ohne Freigabe des Koordinators.** Wenn eine Bibliothek
  oder ein Modell nachweisbaren Mehrwert hätte: im Bericht vorschlagen (Name, Version, Lizenz Code UND Gewichte,
  Größe, Mehrwert, Messung).
- Keine Geheimnisse ins Repo. Preise, RLS, Rechtstexte NICHT ändern. Keine Supabase-Schreibzugriffe, keine
  Servermigration, kein Deployment, kein Merge in `main`, kein Push. Keine kostenpflichtigen Dienste, keine Bildcredits.
- Betreiberentscheidungen A1–A18 (`docs/r11/offene-entscheidungen.md`) sind zurückgestellt: nicht vorwegnehmen.
  Hängt etwas wirklich davon ab, die Abhängigkeit genau benennen und alles andere weiterbauen.
- Keine Modellnamen in Code, Commits oder Doku.
- Tests nie entfernen, abschwächen oder überspringen. Kein Redesign; bestehende Designsprache und Komponenten nutzen.
- Synthetische Prüfung, reale Aufnahmen und Referenzmessungen strikt getrennt ausweisen (Stufen 0–6 unten).

## Entwicklungsstufen für Kamera- und Analysefunktionen (zusätzlich zur Funktionsmatrix)
0 Konzept · 1 Algorithmus vorbereitet · 2 Implementiert · 3 Synthetisch geprüft · 4 Mit realen Aufnahmen geprüft ·
5 Gegen unabhängige Referenzmessungen validiert · 6 Auf Echtgeräten unter Zielbedingungen verifiziert.
Eine erfolgreich simulierte Bewegung ist nicht real validiert. Ein berechneter Winkel ist keine Technikbewertung.

## Rechner und Prüfläufe (4 Kerne, bis zu zwölf Agenten gleichzeitig)
- Im Worktree zuerst: `ln -s /home/user/Athlete-Tracking-system-/node_modules node_modules`
- **Reine Fachlogik-Prüffälle zuerst und ohne Bau:** Prüffälle, die keine Seite öffnen, laufen ohne Webserver:
  `KYDON_NO_SERVER=1 npx playwright test tests/<datei>.spec.ts --project=phone --workers=1`
- **Prüffälle mit Oberfläche nur gezielt** und nur mit eigenem Bau und eigenem Port (dein Port steht im Register):
  `scripts/pruefbau.sh /tmp/kydon-<paket>-dist` und dann
  `KYDON_DIST=/tmp/kydon-<paket>-dist KYDON_PORT=<port> npx playwright test tests/<datei>.spec.ts --project=phone --workers=1`
- Nie eine volle Suite, nie mehr als einen Bau gleichzeitig in deinem Worktree, nie `--workers` > 2.
- Vor jedem Bau prüft `scripts/pruefbau.sh` die Umgebungsvariablen (`.env.example` + `VITE_TRAINING_PLAN=preview`).
- Hängt ein alter Vorschau-Server auf deinem Port: nur DEINEN Prozess beenden (über den Port gefunden).

## Commits (nur in deinem Worktree-Zweig)
- `npm run lint` (tsc) vor jedem Commit; neue Prüffälle für jede Fehlerbehebung (Regression).
- Kleine Commits, Nachricht deutsch, Abschluss genau:
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01B8JS5CYAPUiDUfS1QDEwqQ
- NICHT pushen. Vor dem Abschluss `git fetch` ist nicht nötig; der Koordinator integriert.
- Bleib in den Dateien deines Pakets (Register: `besitzt`). Musst du eine fremde Datei ändern, halte den Eingriff klein
  und nenne ihn im Bericht.

## Abschlussbericht an den Koordinator (kurz, deutsch)
1. Basis-Commit, Zweig, Commit-Liste. 2. Was umgesetzt (Funktionen, Dateien) mit Entwicklungsstufe 0–6.
3. Gefundene und behobene Fehler nach Schwere mit Datei:Zeile. 4. Prüfergebnisse mit Zahlen (keine erfundenen).
5. Offen und warum; echte externe Abhängigkeiten. 6. Vorschläge, die eine Freigabe brauchen (Bibliotheken, Modelle).
