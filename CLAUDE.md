# CLAUDE.md

KYDON — Leistungsdiagnostik als PWA für Athleten und Trainer.
Gerät zuerst (React 19, Vite, Tailwind 4, localStorage), Konto Pflicht,
automatischer Abgleich mit Supabase (im Profil abschaltbar).

Antworte dem Nutzer auf **Deutsch**. Code-Kommentare und Doku sind ebenfalls
Deutsch, im Stil der umgebenden Dateien.

## Zuerst lesen

- **[docs/offen.md](docs/offen.md)** — was noch offen ist und was auf wen wartet. Am Anfang jeder Sitzung lesen; am Ende jeder Antwort dem Nutzer die offenen Punkte kurz nennen und die Datei nachführen.
- **[docs/architecture.md](docs/architecture.md)** — verbindlich, besonders:
  - §16 Zuständigkeiten: jede Aufgabe hat genau einen Ort
  - §17 Grenzen: was darf was importieren / aufrufen
  - §18 Datenflüsse
  - §19 Was nie brechen darf
  - §20 Wohin neuer Code gehört
  - §21 Wann anhalten und fragen
- **[docs/produktdoktrin.md](docs/produktdoktrin.md)** — verbindliche Produktleitlinie (was KYDON sagen darf und was nicht, §50 Entscheidungsregel für neue Funktionen)
- [docs/umbauplan.md](docs/umbauplan.md) — Umbau nach der Doktrin, Etappen und Entscheidungen
- [docs/prd.md](docs/prd.md) — was das Produkt können soll, Pakete, offene Punkte
- [docs/training-engine.md](docs/training-engine.md) — Pläne aus belegten, geprüften Regeln (Nachtrag 1 der Doktrin)
- [docs/ask-kydon.md](docs/ask-kydon.md) — Fragen an KYDON, Zahlenwächter, Coach Copilot
- Themenseiten in `docs/` (Preise, Sicherheit, Sprachen, Push, Auslieferung …)

## Die harten Regeln (Kurzfassung von §19)

1. Geheimnisse nie im Client oder im Repo.
2. Schemaänderung = Migration in `src/lib/store/schema.ts` + Version +1.
3. Messen funktioniert ohne Netz.
4. Neue Tabelle = RLS in derselben Migration.
5. Freischaltungen schreibt nur der Server (`stripe-webhook`, `change-plan`).
6. Keine Referenzwerte ohne Quelle; keine Platzhalter-Normen.
7. „Besser/schlechter“ nur gegen den Messfehler (`src/domain/change.ts`).
8. Nie mitten am Testtag sperren.
9. Fachlogik nur in `src/domain` (rein, ohne React/Netz/Storage).
10. Jeder Oberflächentext in allen 8 Sprachen.
11. Keine Trainingsregel ohne Quelle, Evidenzangabe und Prüfstatus; ungeprüfte Regeln nur hinter dem Vorschauschalter.

Müsste eine Aufgabe eine dieser Regeln brechen: **anhalten**, Konflikt
benennen, Folgen zeigen, kleinste regelkonforme Lösung vorschlagen (§21).

## Befehle

```bash
npm run dev                         # Entwicklung
npm run build                       # tsc -b && vite build
npm run lint                        # Typprüfung
npm run security                    # Typen, RLS-Prüfung, Geheimnissuche, npm audit
node scripts/checkLocale.mjs <lang> # Sprachdatei gegen Deutsch prüfen
npx playwright test --project=phone # Prüffälle (gegen den Produktionsbau)
npx playwright test tests/<datei>.spec.ts --project=phone
npm run mockups                     # Bildschirmaufnahmen, keine Prüfung
```

Vor jedem Commit: `npm run lint`, betroffene Prüffälle, bei Sprachtexten
`checkLocale`, bei Migrationen oder Edge Functions `npm run security`.

## Orientierung

| Wo | Was |
|---|---|
| `src/features/<bereich>` | Bildschirme |
| `src/domain` | reine Fachlogik |
| `src/data` | Kataloge: Tests, Sportarten, Referenzen, Preise |
| `src/lib/store` | lokaler Bestand, Schema, Migrationen |
| `src/lib/supabase` | Auth, Sync, Serverzugriffe |
| `src/i18n` | 8 Sprachen |
| `src/styles/theme.css` | Design-Tokens hell/dunkel |
| `supabase/migrations`, `supabase/functions` | Datenbank, Edge Functions |
| `tests/` | Playwright-Prüffälle |
| `landing/` | eigenständige Landingpage (Vite + three.js), eigener Bau |

## Arbeitsweise

- Erst suchen, ob es die Funktion, Store-Methode oder das UI-Element schon
  gibt; erweitern statt neu bauen.
- Kleine, geprüfte Schritte; keine neuen Bibliotheken ohne Rückfrage.
- Nutzerdaten, Preise, RLS und Rechtstexte nur nach Rückfrage ändern.
- Keine Modellnamen in Commits, Code oder Doku.

## Cloud-Übergabe (Zweig `cloud/uebergabe`)

Dieser Zweig enthält zusätzlich die Übergabe für eine Cloud-Sitzung ohne Zugriff auf den lokalen Entwicklungsrechner.
Die obigen Regeln bleiben unverändert gültig; die Übergabedokumente ergänzen sie nur.

**Reihenfolge am Sitzungsanfang:**

1. [CLOUD-START.md](CLOUD-START.md): Befehle, Umgebungsvariablen (nur Namen), blockierte Schritte.
2. [MASTERSTATUS.md](MASTERSTATUS.md): Stand, Fortschrittswerte, offene Punkte.
3. [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) und [docs/entscheidungen/](docs/entscheidungen/ENTSCHEIDUNGEN-Nutzer.md): verbindliche Entscheidungen des Nutzers.
4. [SPRINTPLAN.md](SPRINTPLAN.md), [WIEDERANLAUF.md](WIEDERANLAUF.md): Arbeitsteilung und Wiederaufnahme.
5. [WISSENSCHAFT.md](WISSENSCHAFT.md), [ABNAHMEMATRIX.md](ABNAHMEMATRIX.md): Forschungsstand und Abnahmestatus.
6. Vollständiger Wortlaut der Aufträge: [docs/masterauftraege/](docs/masterauftraege/).

**Zusätzliche harte Regeln für die Übergabephase:**

- Kein Merge in `main`, kein Deployment, kein Force-Push, keine Produktionszugriffe, keine echten Konten.
- Nichts als «abgenommen» melden ohne den Nachweis aus Abschnitt G des Masterauftrags und der Abnahmematrix. Mock-Tests genügen für die Abnahme der Synchronisation nicht.
- Keine Modellnamen, keine E-Mail-Adressen, keine personenbezogenen Angaben, keine Zugangsdaten in Dateien, Commits oder Berichten. Das Repository ist öffentlich lesbar.
- Lizenzpflichtige Forschungsdaten (CC BY-NC, CC BY-NC-ND, ungeklärt) nie als Inhalt übernehmen, nur als Verweis mit Quelle. Die Liste der absichtlich nicht übertragenen Unterlagen steht in [docs/AUSSCHLUSS.md](docs/AUSSCHLUSS.md).
- Keine externe Kontaktaufnahme (Rechteanfragen, Behörden) ohne ausdrückliche Freigabe des Nutzers.
- Commits deutsch, Autor «Claude» mit der Anthropic-noreply-Adresse (Wert wie bei den bisherigen Umbau-Commits: `git log -1 --format=%ae umbau/integration`), Trailer «Co-Authored-By: Claude Code» mit derselben Adresse.
