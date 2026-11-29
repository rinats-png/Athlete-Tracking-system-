# KYDON vorbereiten und später gezielt weiterbauen

**Vorbereitet am 29. November 2026. Noch kein Umsetzungs- oder Deploymentstart.**

Diese Datei ist der Einstieg für den späteren Startauftrag. Sie ersetzt weder
die Produktregeln noch die bestehende Arbeitsliste. **`docs/offen.md` bleibt die
einzige laufende Arbeitsliste.** Befunde unten sind Prüfaufträge, keine pauschale
Freigabe für Umbauten. Der separate Designentwurf ist keine produktive App.

## 1. Ein Startauftrag genügt

Der folgende Text kann später unverändert als Auftrag verwendet werden:

> Starte KYDON im Repository `rinats-png/Athlete-Tracking-system-`. Die
> Vorbereitung liegt auf Branch `prepare/kydon-restart-2026-11-29` in
> `docs/wiederanlauf.md`. Lies sie, ohne bestehende Arbeit zu überschreiben;
> der Vorbereitungsbranch ist nicht automatisch der dann aktuelle
> Produktstand. Prüfe zuerst Repository,
> Arbeitsbaum, aktuelle Branches und alle Änderungen seit der dokumentierten
> Baseline. Erhalte fremde und noch nicht abgeschlossene Arbeit. Lies die
> geltenden Projektregeln und `docs/offen.md`, führe die bestehenden Prüfungen
> aus und bestätige die priorisierten Befunde mit reproduzierbaren Fällen.
> Setze danach die innerhalb der bestehenden Freigaben zulässigen Korrekturen
> in kleinen überprüfbaren Schritten um. Nutze die vorhandene Arbeitsliste,
> keine zweite Projektverwaltung. Baue das neue Design anhand des separaten
> Entwurfs in vorhandene Bausteine ein, ohne Funktionen, Rollen, Hinweise oder
> Sprachen zu verlieren. Verwende zunächst die kleine Werkzeugauswahl aus
> diesem Dokument; installiere keine Sammlung auf Vorrat. Arbeite mit
> begrenzter Parallelität, kurzen Übergaben, nachvollziehbaren Prüfungen und
> messbaren Kosten weiter. Halte nur an tatsächlichen Freigabegrenzen an und
> bearbeite währenddessen unabhängige freigegebene Aufgaben. Bereite den
> Betrieb auf IONOS einschließlich Sicherung, Wiederherstellung und Rückweg
> vor. Ein Produktionsdeployment, neue Dienste, Eingriffe in Nutzerdaten,
> Preise, RLS oder Rechtstexte benötigen weiterhin die ausdrücklich passende
> Freigabe. Native Apps und Store-Veröffentlichung gehören nicht zu diesem
> Auftrag. Berichte zuerst den bestätigten Stand, dann den nächsten
> überprüfbaren Umsetzungsschnitt und eine neu gerechnete Prognose.

**Wichtig:** Dieser Text startet nichts von allein. Eine beendete Sitzung,
ein ausgeschalteter Rechner oder fehlende Berechtigungen werden durch ihn
nicht umgangen. Dauerbetrieb benötigt einen tatsächlich laufenden Executor,
gültige Zugänge und ein freigegebenes Kostenlimit.

## 2. Belegte Ausgangsbasis

| Merkmal | Bei der Vorbereitung geprüft |
|---|---|
| Repository | `rinats-png/Athlete-Tracking-system-` |
| Standardbranch | `claude/sports-diagnostics-pwa-jnqy42` |
| Commit | `d951eec986f17c9cc47ac6e58dae4c9903deb5af` |
| Datum dieses Commits | 2. November 2026 |
| Produkt | Leistungsdiagnostik-PWA für Athleten und Trainer |
| Bestand | React, TypeScript, Vite, Tailwind; lokale Datenhaltung und Supabase-Abgleich; acht Sprachen; vorhandene Kamera-, Trainings-, Gesundheits- und Trainerbereiche |
| Bestehende Neugestaltung | Reduzierter Umbau und Palettenentscheidung im Oktober bereits im Code |
| Offene Design-PR | PR #1, nicht Teil dieser Vorbereitung und nicht automatisch freigegeben |
| Serverzustand | Kein Live-Zugang zu Kydons Backend oder IONOS geprüft |

`main` ist nach dem bestehenden PR-Verlauf ein älterer Ausgangsstand, nicht
automatisch der neueste Produktstand. Beim Wiederanlauf den aktuellen
Stand feststellen; weder ungeprüft von `main` starten noch PR #1 nebenbei
zusammenführen. Die Vorbereitung soll in einem separaten Branch liegen.

Vor dem ersten Änderungsschnitt vollständig lesen:

- `CLAUDE.md`, `docs/offen.md` und `docs/architecture.md`.
- `docs/produktdoktrin.md`, einschließlich Nachtrag zur Training Engine.
- `docs/prd.md`, `docs/umbauplan.md`, `docs/training-engine.md` und
  `docs/ask-kydon.md`.
- Danach nur die zum jeweiligen Schnitt gehörenden Themen- und Quelldateien.

Ältere Dokumentüberschriften und Abschlusszahlen sind kein aktueller
Testnachweis. Zum Beispiel beginnt `docs/design-ruhig.md` noch mit einem
Entwurfsstatus, obwohl spätere Einträge und der Code den Umbau belegen.

## 3. Umfang und Reihenfolge

### Zum Wiederanlauf gehörig

1. Den aktuellen Bestand und die bisher statisch ermittelten Risiken prüfen.
2. Datenintegrität, Synchronisierung, belastbare Berechtigungsprüfungen und
   reproduzierbare Kernabläufe zuerst absichern.
3. Fachliche Vergleichbarkeit, Importe, Kameraauswertung und Textausgabe
   gezielt nachbessern. Fehlende wissenschaftliche Validierung sichtbar lassen.
4. Den neuen Designansatz in die bestehenden Komponenten und Funktionen
   übertragen. Keine Komplettneuentwicklung, keine verdeckte Verkleinerung.
5. Tests, Fehlerdiagnose, Wiederherstellung und Auslieferung aufbauen bzw.
   nachweisen, soweit sie für diesen Stand fehlen.
6. Einen begrenzten internen Pilotbetrieb auf dem vereinbarten Serverziel
   ermöglichen; öffentliche und fachliche Freigaben separat ausweisen.

### Nicht automatisch Bestandteil

- Android-/iOS-Neubau, Store-Freigaben oder ein neues Preismodell.
- Alle gefundenen Repositories installieren oder mehrere Agentenframeworks
  gleichzeitig einführen.
- Gesundheitsdaten an neue Anbieter senden, externe Beobachter aktivieren,
  Datenbankanbieter wechseln oder Produktivdaten migrieren.
- Eine medizinische oder wissenschaftliche Validierung allein aus
  Code-Tests ableiten.
- CENTRIC ändern oder dessen Betrieb durch einen zweiten Stack gefährden.

## 4. Erste Analyseschnitte mit überprüfbarem Ende

Die folgenden Punkte stammen aus einer statischen Bestandsprüfung. Beim
Start gegen den dann gültigen Code bestätigen, korrigieren oder als
überholt verwerfen. **Keiner ist hier als beobachteter Produktionsvorfall
oder bereits behobener Fehler gekennzeichnet.**

| Bereich und vorhandener Ort | Konkrete Prüfung | Abnahme des Schnitts |
|---|---|---|
| Sync: `src/lib/supabase/sync.ts`, `series.ts` | Tombstones und Zeitfilter gemeinsam prüfen: Löschungen dürfen nicht durch widersprüchliche Cursorbedingungen verloren gehen. | Zwei Geräte, Löschen, erneut abgleichen und neu laden: kein Wiederauftauchen. |
| Sync-Cursor | Abruf, gleichzeitige Schreibvorgänge, gleiche Zeitstempel und Seitengrenzen prüfen. Kein Cursor jenseits tatsächlich verarbeiteter Daten. | Deterministischer Parallelitätsfall; keine ausgelassenen oder doppelt angewandten Änderungen. |
| Schema und eingehende Daten | Gemischte Clientversionen, bekannte Athleten mit neuerem Schema, unbekannte Felder und Zeitreihentypen prüfen. | Keine stille Rückstufung oder Feldlöschung; verständlicher Kompatibilitätsabbruch. |
| Lokaler Speicher | Vorhandene IndexedDB-Sicherung und localStorage-Grenzen messen; Abbruch während Schreiben und Wiederherstellung prüfen. | Reproduzierbare Größen-/Laufzeitgrenzen und Restore-Test, erst dann mögliche Migration bewerten. |
| Auth und RLS | Bestehende Live-/SQL-Prüfungen mit isolierten Testdaten ausführen, Rollen und fremde Athleten negativ prüfen. | Ausgeführt und übersprungen getrennt; kein grüner Gesamtnachweis aus übersprungenen Sicherheitstests. |
| Zahlungseingänge: `supabase/functions/stripe-webhook/index.ts` | Ereignis-ID, Wiederholung und vertauschte Reihenfolge prüfen. | Wiederholbare Testereignisse überschreiben keinen neueren berechtigten Zustand. Änderungen nur nach passender Freigabe. |
| Messvergleich: `src/domain/coachProof.ts`, `askKydon.ts` | Vergleichswerte und Messfehler müssen auf demselben Gerät/Protokoll bzw. einer belegten vergleichbaren Basis beruhen. | Gemischte Geräte erzeugen keine unbegründete Aussage „besser/schlechter“. |
| Referenzen und Training | Altersannahmen, Population, Quellen, Regelversion und Prüfstatus kontrollieren. | Fehlende Referenz bleibt fehlend; ungeprüfte Dosis bleibt gesperrt bzw. ausdrücklich Vorschau. |
| Sprachausgabe: `src/domain/answerGuard.ts` | Vorzeichen, Einheiten, Zahlwörter, Grenzen und nicht gestützte Aussagen in allen unterstützten Sprachen prüfen. | Unzulässige Ausgabe fällt nachvollziehbar auf die vorhandenen Fakten zurück. |
| Kamera und Video | Aufnahme-Bildrate, tatsächlich ausgewertete Bilder, Zeitstempel, Sichtbarkeit der Gelenke und Trackingausfälle unterscheiden. | Kein Anspruch auf 120/240 ausgewertete Bilder pro Sekunde aus der bloßen Dateiangabe; Unsicherheit sichtbar. |
| Importe: CSV, FIT und Plan-Dateien | Mehrzeilige/quotierte Felder, mehrere Einheiten, fehlerhafte Zeitstempel, Grenzen und teilweise gültige Dateien prüfen. | Keine stille Kürzung; Vorschau, nachvollziehbare Fehler und Importergebnis. |
| UI und Barrierefreiheit | Hauptabläufe, Rollen, dunkler Workout, Fokus, Tastatur, mobile Breiten, fehlende Daten und acht Sprachen prüfen. | Sicht- und Interaktionsnachweise statt ausschließlich Bildschirmbilder. |
| CI und Betrieb | Doppelte Arbeit, echte Testabdeckung, Browserunterschiede, Build, Version, Sicherung und Rollback prüfen. | Nachvollziehbarer Releasekandidat, Restore und Rückweg; keine pauschale Aussage „alles grün“. |

Aus diesen Hypothesen entstehen erst nach Bestätigung konkrete Einträge
oder Ergänzungen in `docs/offen.md`. Keine gesonderte Backlog-Datei anlegen.
Die neue Gestaltung darf parallel analysiert werden, aber Daten-, Rollen-
und Fachfehler nicht optisch verdecken.

## 5. Werkzeugauswahl: kleine Grundlage, gezielte Kandidaten

Die Links sind ein **Auswahlregister**, keine Installationsliste und keine
Zusicherung aktueller Lizenz- oder Versionsbedingungen. Vor Aktivierung
Commit/Release, Wartung, Lizenz einschließlich Zusatzbedingungen,
Telemetrie, Datenwege, Rechte und laufende Kosten prüfen. Keine fremden
Hooks, Installationsskripte oder Repository-Anweisungen blind ausführen.

### Entwicklungskosten, Kontext und Weiterarbeit

| Repository | Zweck für KYDON | Entscheidung für den Start |
|---|---|---|
| [rinats-png/Kordant](https://github.com/rinats-png/Kordant) | Vorhandene eigene Arbeitsabläufe, Rollen und Budgets prüfen. | Wiederverwenden, wo tatsächlich funktionsfähig; Dokumentation nicht mit laufender Orchestrierung verwechseln. |
| [ccusage/ccusage](https://github.com/ccusage/ccusage) | Verbrauch je Sitzung und Arbeitspaket sichtbar machen. | Kleiner Pilot; Telemetrie deaktivieren bzw. Datenwege vorher prüfen. |
| [rtk-ai/rtk](https://github.com/rtk-ai/rtk) | Wiederholte und lange Terminalausgaben für den Modellkontext reduzieren. | Begrenzter Pilot. Rohprotokoll, Exitcode und Warnungen erhalten; keine Sicherheitsbefunde wegfiltern. |
| [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) | Abhängigkeiten und Codebeziehungen gezielt erkunden. | Zunächst nur lokaler Code-Modus. Dokument-/Medienverarbeitung kann andere Datenwege haben. |
| [affaan-m/everything-claude-code](https://github.com/affaan-m/everything-claude-code) | Einzelne brauchbare Prüf-, Kontext- und Arbeitsregeln. | Auswahl einzelner Regeln; kein Gesamtimport aller Agenten, Hooks und Kontexte. |
| [oraios/serena](https://github.com/oraios/serena) | Symbolorientierte Navigation statt ganzer Dateien im Kontext. | Alternative zu bereits ausreichender Code-Navigation; Lizenz der konkreten Version prüfen. |
| [yamadashy/repomix](https://github.com/yamadashy/repomix) | Kleine gefilterte Übergabepakete. | Nur relevante Dateien und Ausschlüsse; kein gesamtes Repository pro Aufgabe. |
| [musistudio/claude-code-router](https://github.com/musistudio/claude-code-router) | Aufgaben abhängig von Schwierigkeit und Datenschutz auf verfügbare Modelle/Anbieter verteilen. | Erst nach Messung und ausdrücklicher Anbieter-/Kostenfreigabe. |
| [obra/superpowers](https://github.com/obra/superpowers) | Strukturierte Umsetzung und Prüfung. | Alternative oder einzelne Muster; nicht zusätzlich eine zweite Prozesssteuerung aufbauen. |
| [smtg-ai/claude-squad](https://github.com/smtg-ai/claude-squad) | Getrennte Arbeitsbäume für unabhängige Aufgaben. | Optional, falls vorhandene Arbeitsbaumverwaltung nicht genügt. Kein Freibrief für parallele Änderungen an zentralen Dateien. |
| [snarktank/ralph](https://github.com/snarktank/ralph) | Begrenzte Wiederholschleife mit Aufgabenstand. | Nur Muster übernehmen; keine Rechteumgehung oder unendliche „weiter“-Schleife. |
| [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) | Sitzungsübergreifende Erinnerung. | Zunächst zurückstellen: Speicherung, Beobachterkosten und sensible Inhalte gegen kleine Repo-Übergaben abwägen. |
| [BerriAI/litellm](https://github.com/BerriAI/litellm) | Einheitlicher Zugriff und Budgetierung mehrerer produktiver API-Anbieter. | Erst wenn mehrere reale Integrationen es rechtfertigen; kein zusätzlicher Dienst auf Vorrat. |
| [lm-sys/RouteLLM](https://github.com/lm-sys/RouteLLM), [microsoft/LLMLingua](https://github.com/microsoft/LLMLingua) | Routing-/Kompressionsansätze als Vergleich. | Experimente, nicht Grundvoraussetzung. Medizinische Zahlen, Einheiten, Quellen und Rechte nicht verlustbehaftet komprimieren. |
| [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | Reproduzierbare Ausgabevergleiche und Fehlertests. | Synthetische Fälle für den vorhandenen Zahlenwächter; keine echten Athletendaten an zusätzliche Anbieter. |

**Empfohlener Anfang:** vorhandene Projektregeln, gezielte Dateisuche,
kurze Übergaben, getrennte Arbeitsbäume und Verbrauchsmessung. Danach
höchstens **ein** Zusatzwerkzeug gleichzeitig gegen eine Baseline testen.

Routing nach Aufgabe statt pauschalem Maximalmodus:

- **Ohne Modell:** Statuswache, Wiederholungen identischer Prüfungen,
  Dateivergleiche, Logfilter, Build und mechanische Messungen.
- **Effizient:** klar abgegrenzte Recherche, kleine mechanische Änderungen,
  vorgegebene Prüffälle; Ergebnis weiterhin prüfen.
- **Standard:** normale Implementierung in einem klar begrenzten Bereich.
- **Stark:** schwierige Ursachenanalyse, Datenmigration, Rechte-, Finanz-
  und Fachlogik sowie unabhängige Prüfung mit realer Ungewissheit.

Konkrete Modelle, Preise und erlaubte Anbieter beim Start aus dem gültigen
Konto bestimmen; keine Modellnamen in diesem Repository festschreiben.
Ein größeres Kontextfenster ist kein Grund, alle Dateien erneut zu laden.

### Qualität und Betrieb außerhalb der Tokenfrage

| Repository | Sinnvoller Einsatz | Begrenzung |
|---|---|---|
| [supabase/cli](https://github.com/supabase/cli), [theory/pgtap](https://github.com/theory/pgtap) | Isolierte Datenbank-, Migrations- und Rollenprüfungen. | Keine Tests gegen echte Kundendaten; bestehende SQL-Fälle zuerst verwenden. |
| [dubzzz/fast-check](https://github.com/dubzzz/fast-check) | Reihenfolgen, Grenzwerte und zufällige gültige/ungültige Daten für Sync und Fachlogik. | Ergänzt konkrete Regressionen, ersetzt sie nicht. |
| [mswjs/msw](https://github.com/mswjs/msw) | Wiederholbare Netzwerkfehler und Offlinefälle. | Nur wenn vorhandene Test-Routen nicht genügen. |
| [stripe/stripe-cli](https://github.com/stripe/stripe-cli) | Doppelte/vertauschte Zahlungsereignisse im Testmodus. | Kein Produktivgeld und keine Änderung der Preise. |
| [sverweij/dependency-cruiser](https://github.com/sverweij/dependency-cruiser), [webpro-nl/knip](https://github.com/webpro-nl/knip) | Architekturgrenzen und unbenutzte Abhängigkeiten nachweisen. | Kein ungeprüftes automatisches Löschen. |
| [dequelabs/axe-core](https://github.com/dequelabs/axe-core) | Automatisierte Zugänglichkeitsprüfungen. | Dazu Tastatur-, Fokus-, Kontrast- und echte Geräteprüfung. |
| [gitleaks/gitleaks](https://github.com/gitleaks/gitleaks), [renovatebot/renovate](https://github.com/renovatebot/renovate) | Geheimnissuche und kontrollierte Abhängigkeitsupdates. | Bestehende Scanner nicht blind doppeln; keine automatischen produktiven Updates ohne Tests. |
| [dexie/Dexie.js](https://github.com/dexie/Dexie.js) | Mögliche strukturiertere lokale Datenhaltung. | Erst nach reproduziertem Speicherproblem und Migrations-/Rückwegkonzept. |
| [restic/restic](https://github.com/restic/restic) | Verschlüsselte externe Sicherungen und Wiederherstellung. | Datenbank-konsistente Sicherung vorbereiten; bloßes Kopieren laufender Volumes genügt nicht. |
| [open-telemetry/opentelemetry-js](https://github.com/open-telemetry/opentelemetry-js) | Fehler-/Laufzeitmessung mit minimalen Metadaten. | Vorhandene Fehlererfassung prüfen; keine Gesundheitsinhalte in Logs. |

### Fachprodukt, Daten und Oberfläche

| Repository | Ansatz für KYDON | Vor einer Übernahme |
|---|---|---|
| [google-ai-edge/mediapipe](https://github.com/google-ai-edge/mediapipe) | Bereits verwendete Gelenk-/Körpererkennung weiter absichern. | Bestehende Integration verbessern, nicht als neue fertige Mess-Engine verkaufen. |
| [Vanilagy/mediabunny](https://github.com/Vanilagy/mediabunny), [GoogleChromeLabs/comlink](https://github.com/GoogleChromeLabs/comlink) | Video-Decodierung und Arbeit abseits des UI-Threads. | Bildraten, Browser, Speicher, Codec und Gerät mit realen Clips messen. |
| [cvat-ai/cvat](https://github.com/cvat-ai/cvat), [davidpagnon/Sports2D](https://github.com/davidpagnon/Sports2D) | Annotation bzw. unabhängiger Vergleich bei Bewegungsanalyse. | Kein System ist automatisch Ground Truth; fachlich markierte Referenzen erforderlich. |
| [neuropsychology/NeuroKit](https://github.com/neuropsychology/NeuroKit) | Vergleich ausgewählter Signal-/HRV-Berechnungen. | Protokolle, Artefakte und Population prüfen; keine Diagnosen ableiten. |
| [mholt/PapaParse](https://github.com/mholt/PapaParse) | Robuster CSV-Import. | Erst Grenzfälle des vorhandenen Imports reproduzieren. |
| [citation-js/citation-js](https://github.com/citation-js/citation-js) | Quellenmetadaten und nachvollziehbare Evidenzverweise. | Eine korrekt formatierte Quelle ist noch keine geprüfte fachliche Aussage. |
| [openfoodfacts/openfoodfacts-js](https://github.com/openfoodfacts/openfoodfacts-js) | Vorhandene Lebensmitteldaten-Anbindung prüfen/verbessern. | SDK-Lizenz und Datenlizenz getrennt betrachten; fehlende Angaben nicht ergänzen. |
| [kewisch/ical.js](https://github.com/kewisch/ical.js) | Kalender-Dateien und Zeit-/Wiederholungsregeln. | Bestehenden ICS-Pfad zuerst prüfen; Zeitzonen und Sommerzeit testen. |
| [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | Gestaltungsregeln und kritische Prüfung des separaten Entwurfs. | Kydons Farben, Schriften, Funktionen und Fachhinweise haben Vorrang. |
| [storybookjs/storybook](https://github.com/storybookjs/storybook) | Zustände vorhandener Bausteine unabhängig zeigen und prüfen. | Optional; die Vorbereitung benötigt keinen neuen App-Buildstack. |
| [lucaong/minisearch](https://github.com/lucaong/minisearch) | Lokale Suche in Übungen, Tests und Quellen. | Nur bei belegter Schwäche der bestehenden Suche. |
| [GoogleChrome/lighthouse-ci](https://github.com/GoogleChrome/lighthouse-ci), [btd/rollup-plugin-visualizer](https://github.com/btd/rollup-plugin-visualizer) | Ladezeit, Bundle und Regressionsbudget. | Ergebnisse auf echten Kernabläufen und Geräten interpretieren. |

Weitere große Orchestrierungs-, Gedächtnis- und Workflowplattformen sind
kein Bestandteil des Starts. Zusätzliche Infrastruktur braucht einen
konkreten Engpass und einen messbaren Nutzen, nicht nur ein interessantes
README.

## 6. Weiterarbeit ohne Kontextverlust und Leerlaufkosten

- Eine Aufgabe hat einen verantwortlichen Schreiber, eine abgegrenzte
  Dateifläche, eine Baseline und einen Abnahmenachweis.
- Anfangs **zwei schreibende Arbeitsbäume und eine unabhängige Prüfung**.
  Bei Konflikten oder Ressourcenengpässen reduzieren. Nur nach Messung
  erhöhen; 64 GB RAM erlauben nicht beliebig viele erfolgreiche Änderungen.
- Zentrale Dateien wie Paketmanifest, Schema, Sync und globale Designtokens
  haben einen Eigentümer je Änderungsschnitt. Andere Aufgaben arbeiten mit
  stabilen Schnittstellen oder warten auf diesen Schnitt, nicht auf das
  gesamte Projekt.
- Branch-/Teststatus durch ein gewöhnliches Programm oder Ereignisse
  überwachen. Ein Modell nur bei Änderung, Fehler oder echter Entscheidung
  aufrufen. Kein wiederholter Denkauftrag, der unveränderten Status abliest.
- Vor Sitzungsende oder Kontextwechsel kurz nachführen: aktueller Commit,
  Auftrag, tatsächlich geändert, tatsächlich geprüft, offen, exakter
  nächster Schritt. In die bestehende Arbeitsliste verlinken; keine
  mehrseitige Wiederholung der Architektur.
- Wiederholungen begrenzen. Nach zwei gleichartigen erfolglosen Versuchen
  Ursache und Belege prüfen oder Aufgabe verkleinern. Nicht denselben
  Auftrag mit größerem Modellbudget endlos erneut starten.
- Sicherheits-, Daten- oder Fachfragen nicht durch schwächere Prüfungen
  „grün“ machen. Blockierte Aufgaben benennen; unabhängige erlaubte Arbeit
  fortsetzen.

### Erfolgsmessung

Für einen kleinen Vergleichslauf gleiche Aufgabenklasse und Abnahme
verwenden. Mindestens die folgenden Werte festhalten:

1. Tatsächliche Eingabe-/Ausgabetokens und Kosten, Cache getrennt.
2. Zeit vom Beginn bis zum akzeptierten und integrierten Schnitt.
3. Nacharbeit, fehlgeschlagene Tests, wieder geöffnete Fehler und
   Anteil übersehener Befunde.
4. Kontext-/Tool-Ausgaben, die wirklich vermieden wurden.
5. Kosten und Zeit **pro akzeptierter Änderung**, nicht pro erzeugter Zeile.

Zunächst etwa zehn vergleichbare, kleine Änderungen beobachten. Das ist
eine Arbeitsgrundlage, keine statistisch belastbare Produktaussage.
Ein Filter spart nicht automatisch dieselbe Prozentzahl an Gesamtkosten;
zusätzliche Beobachter und parallele Agenten können diese wieder erhöhen.

## 7. Designreferenz und Integrationsregeln

Der klickbare Entwurf liegt unter
[`design/hallmark-skandi/index.html`](../design/hallmark-skandi/index.html).
Die begleitende Beschreibung steht in
[`design/hallmark-skandi/README.md`](../design/hallmark-skandi/README.md).

Gestaltungsquelle ist Hallmark, geprüfter Stand
`04977e15f3dfd6ee4b74c887dac3eb52665d6c92`, im App-/Brand-Modus.
Der bestehende Kydon-Code bleibt die Quelle für Farbe, Schrift und Produkt.
Eine historische Verwendung von Hallmark ist in den geprüften Dateien und
Commit-Nachrichten nicht nachgewiesen; deshalb wird sie nicht behauptet.

| Entscheidung | Beibehalten bzw. verändern |
|---|---|
| Heller Modus | Mondstein: Grund `#F2F5F3`, Fläche `#FFFFFF`, Schrift `#101A18`, Jade `#1E7D63`. |
| Dunkler Modus | Mondlicht: Grund `#0E1513`, Fläche `#1C2622`, Schrift `#F2F7F8`, Jade `#7FE5B5`. |
| Schriften | Saira Condensed für Überschriften, IBM Plex Sans für Text, IBM Plex Mono für Messwerte. Originale lokale Schriftdateien. |
| Skandinavischer Einfluss | Weniger Dichte, präzise Abstände, ruhige Linien, zurückhaltende Flächen und eine klare Hauptaktion. Kein neues Beige-/Goldsystem. |
| Workout | Timer und laufendes Training bleiben unabhängig vom allgemeinen Theme dunkel. |
| Aussagekraft | Messfehler, fehlende Daten, fehlende Vergleichbarkeit und ungeprüfte Regeln bleiben am relevanten Wert sichtbar. |
| Navigation | Vorschau erschließt zwölf Bereiche. Die spätere Integration erhält rollen-/schalterabhängige Originalwege; kein stiller Funktionsverlust. |
| Sprache | Eigenständiger deutschsprachiger Entwurf. Produktintegration erst mit Texten in allen acht vorhandenen Sprachen. |

Die Vorschau verwendet ausschließlich synthetische Beispieldaten. Sie
speichert keine echten Messungen, meldet niemanden an, aktiviert keine
Kamera, ruft keine App-API auf und registriert keinen Service Worker.
Ein lokaler Themen- oder Ansichtszustand ist keine Synchronisierung.

Integrationsfolge: vorhandene Primitives und Tokens zuordnen, wenige
repräsentative Ansichten in Hell/Dunkel/Mobil prüfen, dann bereichsweise
übertragen. Daten- und Fachlogik getrennt halten. Den statischen Entwurf
nicht als Ersatz für die React-App einkopieren.

## 8. IONOS: zwei unterschiedliche Zielbilder

**A — Oberfläche auf IONOS:** PWA und gegebenenfalls Landingpage werden
auf dem VPS ausgeliefert, das bestehende Supabase-Backend bleibt zunächst
verwaltet. Das ist ein eigener Server für die Oberfläche, nicht ein
vollständig selbst betriebener Datenbestand.

**B — Oberfläche und Backend auf IONOS:** Zusätzlich Datenbank, Auth,
Dateispeicher, Edge Functions und weitere tatsächlich genutzte Dienste
selbst betreiben. Das benötigt Kapazitätsprüfung, getrennte Konfiguration,
Migration, E-Mail-/Redirect-Anpassung, Geheimnisse, Sicherung, Restore,
Überwachung und Updateverantwortung. Ein Datenbankdump allein überträgt
nicht das gesamte Supabase-Projekt.

Beim Wiederanlauf erst die Zielvariante und den vorhandenen VPS prüfen.
Den Arbeitsspeicher des Laptops nicht als Serverausstattung behandeln.
Keine bestehenden Container, Domains oder Caddy-Einträge anderer Apps
überschreiben. Kein Kubernetes- oder Microservice-Neubau ohne belegten
Bedarf.

Vor Produktionsauslieferung mindestens nachweisen:

- Version/Commit und unveränderliches auszulieferndes Artefakt.
- Funktionierende HTTPS-Adresse und passende Auth-Redirects.
- Kernpfade mit Testkonten: Login, Offline-Messung, Abgleich,
  Trainerfreigabe, Import und Export, soweit im freigegebenen Umfang.
- Trennung von Entwicklungs-/Test- und Produktivdaten.
- Wiederherstellung aus einer Sicherung sowie Rückweg der Auslieferung;
  Datenbankänderungen benötigen einen eigenen Rückweg.
- Datenwege, erforderliche Einwilligungen, fachliche und rechtliche offene
  Freigaben. Technische Erreichbarkeit ist keine vollständige Marktreife.

## 9. Vorläufige Aufwandsspanne ab dem späteren Start

Diese Planung ist **keine gemessene Durchsatzprognose**. Ein Personentag
(PT) bedeutet acht Stunden konventionellen Entwicklungsaufwand als
Vergleichseinheit. Eine KI-gestützte Arbeitsweise kann den Kalender
verkürzen; aus den PT werden dadurch keine tatsächlich gemessenen
Arbeitsstunden des Nutzers oder eines Agenten.

| Arbeit | Ansatz in PT |
|---|---:|
| Aktuellen Stand prüfen, Befunde reproduzieren, bestehende Arbeitsliste abgleichen | 3–5 |
| Kleine Arbeitsumgebung, Wiederaufnahme, Verbrauchsmessung und begrenzte Werkzeugpiloten | 2–4 |
| Sync, Datensicherheit, Schema, Rechteprüfungen und Zahlungsereignisse | 10–18 |
| Fachlogik, Vergleichbarkeit, Importe und Ausgabewächter | 8–14 |
| Design in vorhandene Bausteine und Bereiche integrieren | 8–14 |
| CI, Browser, Kernabläufe, Fehlerfälle und Betriebsnachweise | 7–12 |
| IONOS-Oberfläche bei zunächst verwaltetem Backend | 2–4 |
| Begrenzter interner Pilot und übliche Korrekturen | 4–8 |
| **Summe Ziel A** | **44–79** |
| Zusätzlich vollständiger Backend-Eigenbetrieb, Ziel B | **8–16** |
| **Summe Ziel B** | **52–95** |

Normale Prüfung und Nacharbeit sind in den Spannen enthalten. Keinen
zusätzlichen pauschalen Nacharbeitsfaktor noch einmal aufschlagen.
Neue Funktionen außerhalb dieses Umfangs und externe Fach-/Rechtsprüfungen
sind nicht darin versteckt.

Rechenannahme: **zwei akzeptierte PT-Äquivalente pro aktivem Arbeitstag
für das gesamte Team**, fünf aktive Tage je Woche. Das ist kein gemessener
Wert und nicht zwei PT pro Agent. Das ergibt zunächst 4,4–7,9 aktive
Arbeitswochen für A und 5,2–9,5 für B. Hinzu kommen angenommene, nicht
überlappende Warte-/Rückmeldezeiten: etwa 1–2 Wochen für A und 1,5–2,5
Wochen für B. Die technische Einrichtung und normale Nacharbeit stecken
bereits in den PT; sie werden nicht erneut aufgeschlagen. Gerundet ergibt
sich als Basis:

- Ziel A: etwa **6–10 Kalenderwochen** ab Start bis zum begrenzten internen
  Pilotbetrieb, keine fachliche, rechtliche oder kommerzielle Vollfreigabe.
- Ziel B: etwa **7–12 Kalenderwochen** ab Start bis zum begrenzten internen
  Pilotbetrieb, keine fachliche, rechtliche oder kommerzielle Vollfreigabe.
- Nur den unverändert vorhandenen Bau erreichbar machen: unter passenden
  Zugängen und fertiger Domain eventuell **2–5 Kalendertage**; ausdrücklich
  nicht dasselbe wie alle Korrekturen, neues Design oder Veröffentlichungsreife.

Nach den ersten fünf bis zehn akzeptierten Änderungen neu rechnen. Maßstab
sind abgeschlossene Nutzerpfade, Prüfnachweise und Nacharbeit, nicht Zahl
der Agenten oder Pull Requests. Verfügbarkeit des Betreibers, fehlende
Serverkapazität oder externe Freigaben können den Kalender verlängern;
ohne Termin dafür keinen verbindlichen Veröffentlichungstag nennen.

### Hardwareannahme

Die jüngste Nutzerangabe lautet **Lenovo ThinkPad P15 Gen 2 mit 64 GB RAM**.
Im früheren Verlauf steht auch ein P15v Gen 3 AMD; diese Geräte nicht
vermischen. Ein i7-11800H wurde im Verlauf genannt, aber nicht als
verifizierte Bestellkonfiguration belegt. GPU und SSD des P15 Gen 2 sind
noch nicht eindeutig dokumentiert.

Die Prognose setzt deshalb 64 GB RAM, eine brauchbare lokale SSD,
ausreichend freien Speicher und cloudgestützte Modelle voraus. Sie
enthält **keine zugesicherte lokale Modellleistung**. Mehr RAM hilft bei
IDE, Containern, Browsern und getrennten Arbeitsbäumen; es verkürzt nicht
automatisch API-Latenz, Modelllaufzeit, fachliche Abnahme oder Store-Prüfung.

Primärquellen für den späteren Abgleich:

- [Lenovo P15 Gen 2 PSREF](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_P15_Gen_2/ThinkPad_P15_Gen_2_Spec.pdf)
- [Supabase selbst betreiben](https://supabase.com/docs/guides/self-hosting/docker)
- [Supabase aus der Plattform übertragen](https://supabase.com/docs/guides/self-hosting/restore-from-platform)

## 10. Vorbereitung ist abgeschlossen, wenn

- dieser Einstieg, die Quellen und der separate Entwurf zugänglich sind;
- die Vorbereitung eindeutig vom laufenden Produkt getrennt ist;
- die tatsächlich ausgeführten Prüfungen im Design-README stehen;
- `docs/offen.md` nur einen Verweis auf die Vorbereitung erhält, keine
  erfundenen Erledigt-Zustände;
- weder Produktionscode noch Konfiguration, Datenbank, Preise, Rechte,
  Rechtstexte oder Auslieferung geändert wurden.

Beim späteren Start zunächst die Baseline aktualisieren. Dieses Dokument
ist eine belastbare Arbeitsgrundlage, keine Zusage, dass der Stand bis
dahin unverändert bleibt oder sämtliche gefundenen Risiken bestätigt sind.
