# Audit der Verlagerung in die Cloud

Stand: 22.12.2026, nur gelesen. Verglichen wurden alle Zweige des Remote-Repositorys (vollständiger Klon, da der
Arbeitsklon nur einen Teil der Historie enthält) mit `cloud/integration` (`51bebd5`) und der dort gerade offenen, noch
**nicht committeten** Zusammenführung von `cloud/wip-p0sync` (`b0d4570`). Keine Browserläufe, kein Bau, kein Lint.
Der inhaltliche Anforderungsabgleich steht in [ANFORDERUNGEN.md](ANFORDERUNGEN.md); hier geht es nur um Verluste und falsche Angaben.

Belegart: **Git** = über Commits und Dateibäume geprüft, **Code** = Quelltext gelesen, **Lauf** = Programm ausgeführt,
**Schluss** = abgeleitet, nicht direkt belegbar.

## 1. Ergebnis

- Von den committeten lokalen Arbeiten ist kein Verlust erkennbar: Alle in den Übergabedokumenten genannten Commits sind im Remote vorhanden (Git).
- **Noch nicht integriert:** `umbau/sp-a11y` (6 inhaltliche Commits) und die unabhängigen Gegenfälle aus `cloud/wip-abnahme-p0`.
- **In der Cloud nicht vorhanden:** die nicht committeten Änderungen aus den lokalen Arbeitsbäumen **d5** und **f7**. Es gibt dafür keinen WIP-Zweig. Umfang und Inhalt sind von hier aus nicht feststellbar.
- **Nicht reproduzierbar:** der technische Fortschrittswert (24,5 % bzw. 25,0 %), weil die Liste der 42 gewichteten Pakete nicht übertragen wurde.
- Mehrere Statusdateien beschreiben einen überholten Stand (Abschnitt 5).

## 2. Zweige

Vollständig in `cloud/integration` enthalten (Git): `cloud/uebergabe`, `umbau/integration`, `umbau/sp-p0sync`, `sp-abnahme`, `sp-d5`,
`sp-design`, `sp-f6`, `sp-f7`, `sp-kamera`, `sp-leck`, `sp-offline`, `sp-p0alter`, `sp-protalt`, `sp-refint`, `sp-sperren`, `sp-suite`,
`sp-w3d`, `sp-w3e`, `sp-w3n`, alle `w1-*`, `w2-refbase`, `w3-vorbereitung`, dazu `kydon-redesign`, `main`, `claude/sports-diagnostics-pwa-jnqy42`.

| Zweig | Fehlende Commits | Inhalt anderweitig enthalten? |
|---|---|---|
| `umbau/sp-a11y` (`6d301e8`) | 7 (6 inhaltliche, 1 Merge) | **Nein**, bis auf eine Ausnahme. Siehe 3.1 |
| `umbau/sp-maengel` (`9eba34f`) | 1 (Merge) | **Ja.** Alle inhaltlichen Commits (bis `5ab1e57`) sind über `24b68d3` integriert. Quelltext und Sprachwerte sind gleich, abweichend ist nur die Reihenfolge (Sprachschlüssel, eine Importzeile) |
| `cloud/wip-p0sync` (`b0d4570`) | 1 | **Ja, vorgemerkt.** Alle Nicht-Sprachdateien liegen unverändert im Index, alle 64 geänderten Sprachschlüssel (8 je Sprache) sind mit gleichem Wert vorhanden. Gesichert erst mit dem Commit der Zusammenführung |
| `cloud/wip-abnahme-p0` (`5ab0d7f`) | 1 | **Teilweise.** Siehe 3.2 |
| `cloud/wip-abnahme-p0-2` (`6d19281`) | 1 | Inhaltsgleich mit `cloud/wip-abnahme-p0` (Dublette) |
| `kydon-website-light` | 14 | Absichtlich nicht gemergt (Entscheidung N1). Die drei Markendateien 17B sind übernommen |
| `research/kydon-marktanalyse-m1` | 27 | Absichtlich getrennt, in `docs/offen.md` verwiesen |
| `design/kydon-atmosphere` | 16 | **Nein, und in keinem Übergabedokument erwähnt.** Siehe 3.4 |
| `prepare/kydon-restart-2026-11-29` | 4 | Nur Entwürfe und Doku; ebenfalls nirgends erwähnt |

`sp-kamera` und `sp-suite` zeigen auf denselben Integrationscommit (`1dd3781`) und enthalten **keine eigene Arbeit**. `sp-leck` enthält
keinen Commit zum Speicherwachstum der Videoanalyse, nur die Zeichnung der Marke ohne eingesetztes HTML. Aus diesen Zweignamen
darf nicht auf erledigte Pakete geschlossen werden.

## 3. Offene Übernahmen

### 3.1 `umbau/sp-a11y`

In `cloud/integration` fehlen (Code):

- Fokus bleibt im Blatt (`Sheet.tsx`: Tab im Kreis, kein Rücksprung beim Neurendern) und `tests/sheet-fokus.spec.ts`
- kein Seitenüberlauf bei 320 px (Training, Sportprofil, Trainerkopf, Wochenbericht, Leistung, Suche, Testkarten) und `tests/a11y-reflow.spec.ts`
- Fokus nicht hinter der unteren Leiste, benannter Fortschrittsbalken, Referenztabelle per Tastatur verschiebbar
- CSV-Formelschutz auch bei führenden Leerzeichen und Vollbreitenzeichen
- Sperrdatei: vite 6.4.6, react-router 7.18.8, cross-spawn 7.1.2 (heute 6.4.5, 7.18.3, 7.0.6). Laut Nachtrag des Zweigs in `docs/sicherheit.md` danach keine kritische oder hohe Meldung mehr; hier nicht nachgeprüft

**Nicht mehr nötig:** `seriesSchema` («Zeitreihen nach Schemawechsel einmal vollständig holen»). Der neue Abgleich setzt dafür die
Lesemarke bei anderer Schemaversion zurück (`src/lib/supabase/sync.ts`, Konstruktor). Beim Mergen in `sync.ts` und `syncState.ts` die
Integrationsfassung behalten. Gegen `51bebd5` entstehen nur in diesen beiden Dateien Konflikte (Git, Probelauf im separaten Klon).

### 3.2 Gegenfälle der unabhängigen Abnahme

`tests/abnahme-p0-sync.spec.ts` (G1–G15) und `tests/abnahme-p0-logik.spec.ts` fehlen in der Integration. `tests/sync-konflikte.spec.ts` hat
gleichnamige Fälle für G1–G7 und G9–G15; **G8** (Konfliktknöpfe, Einwilligungsnachweis, zwei Gewichte am selben Tag) hat dort keinen
gleichnamigen Fall. Die Fälle in der Integration stammen aus dem Umbauzweig selbst. Die unabhängige Fassung sollte
gegen den neuen Stand laufen; Erwartungen an die alte Konfliktanzeige sind vorher anzupassen.

### 3.3 Die fünf ungesicherten Arbeitsbäume

| Arbeitsbaum | Verbleib |
|---|---|
| p0sync | `cloud/wip-p0sync`, in der offenen Zusammenführung vorgemerkt |
| abnahme-p0 | `cloud/wip-abnahme-p0` (und Dublette `-2`), nicht integriert |
| a11y | vermutlich der Merge-Commit `6d301e8` (12:49 Uhr, unmittelbar vor den WIP-Sicherungen; Schluss) |
| **d5** | **kein Zweig.** `umbau/sp-d5` endet mit `133e883` (11:43 Uhr); danach Ungesichertes liegt laut `docs/AUSSCHLUSS.md` Nr. 31 und 36 nur lokal |
| **f7** | **kein Zweig.** `umbau/sp-f7` endet mit `0158ca5` (11:47 Uhr); sonst wie d5 |

Zu klären durch den Betreiber: die Diff-Sicherungen von d5 und f7 ansehen und nachreichen oder ausdrücklich verwerfen.

### 3.4 `design/kydon-atmosphere`

Der Masterauftrag (§6) verlangt die Sichtung früherer Zweige. Dieser Zweig enthält neben einem anderen Design auch mögliche
Fehlerbehebungen, unter anderem `93c9ac4` (Tagebuchtage bei mehreren Trainingsabschlüssen) und `e39d95e` (Plankalender beim Ziehen).
Ob die Fehler im heutigen Stand noch bestehen, ist **nicht geprüft**. Kein Merge empfohlen, nur eine gezielte Einzelprüfung.

### 3.5 Noch nicht committete Unterlagen

`docs/masterauftraege/02-SPRINTAUFTRAG.md`, `docs/masterauftraege/03-STATUSAUDIT.md`, `docs/forschung/` und `docs/sprint/` waren beim Audit
noch unversioniert und damit nur in dieser Arbeitsumgebung vorhanden. Bald committen.

## 4. Nur außerhalb des Repositorys

Bewusst ausgeschlossen (`docs/AUSSCHLUSS.md`), mit Folgen für die Arbeit in der Cloud:

| Was | Folge |
|---|---|
| Paketliste mit Gewichten (`pakete*.tsv`), Abdeckungsliste | Technischer Fortschritt nicht nachrechenbar; neue Grundlage nötig und offenzulegen |
| Diff-Sicherungen d5, f7 | siehe 3.3 |
| Hilfsskripte und Szenarien der Realprüfung (16 Fälle, RLS) | Nur beschrieben (`docs/audit/supabase-lokal.md`), neu zu schreiben |
| Prüfberichte Sicherheit, Barrierefreiheit, Kamera, Gesamtsuite; Protokollinventur (`zwischenstand_tests`) | Befunde nicht im Einzelnen nachlesbar; die Prüfungen sind zu wiederholen |
| Forschungsdaten: Extrakte, Zweitlesungen, Matrix (624 Zeilen), Quelleninventar (313), Literaturdatenbank, Cache | Erst- und Zweitlesungen sind für die Cloud nicht belegbar; nur die 76 Einträge der Referenzbasis stehen im Code |
| Entwürfe der beiden Nutzungsanfragen | Neu zu verfassen, falls der Versand freigegeben wird |
| Unterlagen des Nutzers (Mastertabelle, PDFs, Fachinventur), Produktvorschauen | E3 («Entscheidung je Masterzeile») und der Abgleich mit den Vorschauen sind ohne sie nicht möglich |
| Vertragstext, auf den `docs/audit/abnahme.md` verweist («Beispiel 7») | Verweis läuft ins Leere |

Von den 18 Ergebnisdateien aus §19 des Masterauftrags liegen unter dem verlangten oder einem gleichwertigen Namen vor:
`MASTERSTATUS`, `REFERENZSCHEMA`, `WERKZEUGE`, `ENTSCHEIDUNGEN`, `ABNAHMEMATRIX` (als `.md`), `WIEDERANLAUF` und die Referenzdatenbank
(als `src/data/referenceBase/`). **Es fehlen elf:** Wissenschaftliche Inventur, Testkatalog (nur `wissenschaft/lauf/config/katalog.json`), Quellenregister,
Literaturverzeichnis, Suchprotokoll, Evidenzmatrix, Protokollprüfung, Referenzlücken, Nutzungsrechte, Tactical-Referenzen, Testbericht.
Teilinhalte stehen in `WISSENSCHAFT.md` und `docs/referenzlizenzen.md`.

## 5. Falsche oder überholte Angaben

| Datei | Angabe | Tatsächlich |
|---|---|---|
| MASTERSTATUS §1; ENTSCHEIDUNGEN C6; WIEDERANLAUF Schritt 2 | drei Zweige nicht integriert | `sp-maengel` und `sp-p0sync` sind integriert, offen ist nur `sp-a11y` |
| MASTERSTATUS §1, AUSSCHLUSS Nr. 36 | alle fünf ungesicherten Stände nur lokal | drei liegen inzwischen im Remote; offen sind d5 und f7 |
| MASTERSTATUS §2, WISSENSCHAFT §1 | 17 Tests mit Fremdvergleich, 143 nur persönlich | Im Code haben noch **2 von 160** Tests aktive Referenzen (Griffkraft, SJFT), 158 nur den Eigenvergleich (Lauf). Die 17 sind laut MASTERSTATUS für `3fe1a9c1` erhoben, vor der Sperrung. Von den vier verbliebenen Quellen ist der Fechten-Eintrag zur Griffkraft ungeprüft |
| MASTERSTATUS §2, ABNAHMEMATRIX E2 | Sperrung der 31 Einträge in Arbeit | schon vor der Übergabe in `umbau/integration` integriert (`f388e1f`); `check:refbase` meldet 31 zurückgezogene Werte ohne Befund (Lauf) |
| MASTERSTATUS §4, ABNAHMEMATRIX S2, S3 | Gegenüberstellung und Vorschau offen | implementiert und integriert (`51bebd5`), **nicht** gegen eine echte Datenbank geprüft, nicht abgenommen |
| ABNAHMEMATRIX S5 | offen | Migration `20261222110000_new_user_identity.sql` und Sitzungsbehandlung in der offenen Zusammenführung; ungeprüft |
| ABNAHMEMATRIX D3, D5, D6; MASTERSTATUS §4 Nr. 2–4 | Mängel offen, Behebung nicht integriert | über `24b68d3` und `6c4d003` integriert, mit Prüffällen; erneute unabhängige Abnahme fehlt |
| SPRINTPLAN, Bahn F7 | `837b237c` ungeprüft, pausiert | nachgeprüft (`5443e9b`) und integriert |
| ENTSCHEIDUNGEN N3 | Rolle «beides» «liegt nur lokal» | missverständlich: Im Code gibt es nur eine Kennzeichnung auf dem Gerät (`src/features/auth/account.ts`, Feld `tests`). Eine Migration und der beschlossene Einwilligungstext fehlen in allen Zweigen |
| `docs/audit/offline.md`, «Offen» | Kappung bei 1000 Zeilen, Übernahme ohne Migration, «lokal behalten» überschreibt | überholt: Lesen in Seiten zu 500, Übernahme und Serverdokument laufen über `readAthlete`, neue Konfliktlogik (Code) |
| `docs/offen.md`, «Beschlossen» | keine Dienst- oder Behördenstandards | durch Entscheidung N2 ersetzt; dort noch nicht nachgeführt |
| `docs/produktdoktrin.md` §6 | Reiter Today, Performance, Test, Fuel, More | verlangt sind Übersicht, Messen, Leistungsprofil, Entwickeln; Nachführung steht aus |
| CLAUDE.md, CLOUD-START | Arbeitszweig `cloud/uebergabe` | integriert wird auf `cloud/integration` |

**Stichproben, die stimmen:** 104 Commits seit `d785cd0a`; 22, 6 und 3 Commits der drei Zweige; 160 Tests; 76 Einträge und 17 Fundstellen der Referenzbasis;
46 Migrationen zum Zeitpunkt der Realprüfung (heute 48); Uhr SJFT 95 s und SWFT mit 20 s Pause; Datenqualität rechnet mit dem Alter am Messdatum;
Pläne können pausieren (Bestand 51).

## 6. Befunde ohne Eintrag in `docs/offen.md` oder einer Statusdatei

Aus `docs/audit/abnahme_p0.md`, in den Übergabedokumenten nicht als offene Punkte geführt (die ersten beiden inzwischen in ANFORDERUNGEN, AP-04):

- Community-Vergleich nutzt das gespeicherte statt des Alters am Messdatum (`src/domain/communityCohort.ts`; Code, besteht fort)
- altersabhängige Kennzahlen (VO2max) werden nach geänderter Geburtsangabe nicht neu gerechnet
- Alter in anderer Zeitzone am Tag vor dem Geburtstag falsch
- `grip_hang_time` am Reck wurde mit Gi-Haltezeit verglichen; inzwischen zurückgezogen, die Zuordnung bleibt zu klären

Rechercheprogramm: Ohne gesetztes `KYDON_REPO` scheitern 8 von 25 Prüfungen in `wissenschaft/lauf/tests` mit «Referenzbasis nicht gefunden»,
weil der Vorgabepfad die lokale Ordnerstruktur erwartet. Mit gesetzter Variable sind alle 25 grün (Lauf). Die Startbefehle in `WISSENSCHAFT.md` §5 nennen die Variable nicht;
ein Cloud-Zeitplan würde daran scheitern.

## 7. Empfohlene Reihenfolge

1. Offene Zusammenführung abschließen, danach die unversionierten Unterlagen committen.
2. `umbau/sp-a11y` mergen (Abgleichdateien aus der Integration behalten).
3. Gegenfälle aus `cloud/wip-abnahme-p0` anpassen und gegen den neuen Stand laufen lassen.
4. Betreiber: Diff-Sicherungen von d5 und f7 nachreichen oder verwerfen.
5. MASTERSTATUS, ABNAHMEMATRIX und ENTSCHEIDUNGEN nach Abschnitt 5 berichtigen; Fortschrittsgrundlage neu festlegen und offenlegen.
6. `KYDON_REPO` in `WISSENSCHAFT.md` ergänzen, bevor der Monatslauf eingerichtet wird.
