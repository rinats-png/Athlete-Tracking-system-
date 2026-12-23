# P0-INT: Inventur und Integrationsvorschlag (nur gelesen, 23.12., ca. 17 Uhr UTC)

Stand: `cloud/p0-nachtrag` 21dcdd1a gegen `cloud/integration` 0567e080 (Basis 20643c6a). 136 Commits ohne Zusammenführungen.

## Kern
- **Nicht in Cherry-pick-Pakete zerlegen.** Probe (nur Git, Objekte ausserhalb des Repos): auf den Integrationsstand gehen nacheinander nur A 1/35, B 0/16, C 5/25, D 2/23; der ganze Zweig der Reihe nach stoppt beim zweiten Commit. Direktes Einmischen ergibt 37 Konfliktdateien.
- **Die Auflösung gibt es schon:** `cloud/kandidat-abgleich-2` (a14aa9d9) enthält 126 der 136 Commits (bis f3713e50). Vorschlag: drei Zusammenführungen mit je einer Konfliktdatei.
- **Kein Haltepunkt ist nachweislich im vollen Browserlauf grün.** «success» auf p0-nachtrag und kandidat-abgleich-2 ist nur das schnelle Tor; die Browserfälle wurden übersprungen.

## Gruppen
**A Gleichzeitig/Konflikte (35):** ab388faa 47331dd0 74b35733 2ad39d18 82e47cfe 7d6f7e84 893097ad 8cefc837 01442b92 a6f9fb37 92378e03 ab5c1ede b92b6371 bea652ef f0038e51 1582dc5e fb314108 f8f91e45 b264f7dd 181b2814 afb7b678 c2b84cd7 505c37fa 874f54c7 1295f6b8 cb9d3087 eb11553d 1c3a9677 8c392e6a f7fba3cb 4af5f4c2 f3713e50 03460877 a43486dd 21dcdd1a
**B Löschung/Wiederherstellung (16):** 4fe45a86 ba1adc7b 432744e0 8d84faa8 6ad93302 0e25ccf8 23d763b0 85f7dcea f706a42a eedf6a7a 99eca100 d8701152 edd8001b af6ce6e3 1a08954a d624be7e
**C Kontowechsel/Offline, inkl. voller Speicher (25):** f075eeb5 cf3b6902 cb6e54de 82fb7004 454a270f 0881a4d9 c171d4e1 9b3200d6 4d4d5895 fc00c91b 8cbb395d 3ee96b7d 2eb403a3 fd4abca6 82a72997 5a06afcd afc8d4f5 0930907e bb8c2106 0369768b 5a29cd7d 0f092181 4e688392 b5a123ce 4452f784
**D Gesundheit/Einwilligung (23):** da11ee22 26db124f 295d66f4 90251ec7 b6249e50 0e908311 92a348e4 8b3be40b 15001be0 e038ab87 1a5a718f 04bf35d0 def1e038 253954c2 35dd3ae6 f2e3df9b bc83d88b 421771f6 29827aa3 ac5393c4 8b667d03 707348b5 b4841f76
**E Datenbank/Migration (2):** 686e7b45 26c1cce9 (Migrationen auch in da11ee22; Schema 53 in e038ab87)
**F nur Prüffälle/Werkzeug (28):** 3ec52e70 7c820db1 f429ba7b 69ebc18d ebcf3fb1 f74d5207 aaad00fd 163746af 292793b1 5eda260a 3e8bc32d 46d66f32 a712348c a2b83a05 2d103827 df2e758e 19a2f7bb 9abfb551 e41335f4 9daa60ec 7504a730 0a5b5097 6df3aef4 81883d8d 09c5e173 7c61f6e9 7c0147b6 115f96fe
**X Doku/Fremdes (7):** cb864a0a 0d7853e8 56ec3556 (Doku) · 97a2f597 992aaaff aec35a4d (Fassungswechsel) · c65d0ede (Startpaket)

Zuordnung nach Titel und Dateiliste, nicht nach Lesen jedes Diffs.

## Abhängigkeiten (belegt)
| Gemeinsame Stelle | Commits nach Gruppe |
|---|---|
| `lib/supabase/sync.ts` (29) | A 23, B 3, D 2, C 1; `decideConflict` und `syncUnlocked` je 6 Commits, `runIn` 4 |
| `lib/store/AppDataProvider.tsx` (31) | C 14, A 6, D 6, B 3, X 2; `AppDataProvider` selbst 30 |
| `lib/supabase/healthSync.ts` (20) | D 8, B 7, A 3, C 2 |
| `lib/health/sync.ts` (13) / `lib/store/backup.ts` (11) | B 7, D 6 / C 6, B 3, D 1, A 1 |

Ketten (aus Titeln, gemeinsamen Dateien): 47331dd0 (gebundene Läufe) → A, C, D · 0881a4d9 (Tor für Ausgehendes) → f2e3df9b, 707348b5 · e038ab87 (Kennung je Zusage, Schema 53) → f706a42a, 421771f6, d8701152, edd8001b, d624be7e · ba1adc7b → Migration 26c1cce9 · Tagesregel cb9d3087 → eb11553d → 1c3a9677 → f7fba3cb → 4af5f4c2 → 03460877 → a43486dd → 21dcdd1a. Die Gruppen sind also keine lieferbaren Einheiten.

## Pakete und Reihenfolge
| Nr. | Inhalt | Konflikt (merge-tree, aufeinander aufbauend) |
|---|---|---|
| 1 | `kandidat-abgleich-2` a14aa9d9 (126 P0-Commits, 7 eigene) | `domain/motionRecord.ts`; dazu 34 neue Integrationscommits (61 Dateien in `src`) fachlich gegenprüfen |
| 2 | `p0-nachtrag` 21dcdd1a (Rest 10: 09c5e173 707348b5 b4841f76 03460877 a43486dd 7c61f6e9 7c0147b6 115f96fe 56ec3556 21dcdd1a) | `lib/store/localStore.ts` |
| 3 | `p0-zwischenstand` 9f021e4f (1 Commit, nicht in den 136) | `AppDataProvider.tsx`; laut Commit-Text `followRenamedAthletes` auf `heirOf` umstellen |

1 und 2 getrennt halten (Fehlersuche). Laufende Aufträge P0-S1/A/D schreiben in `sync.ts`: erst 1–3, dann darauf weiterbauen.

**Vor jeder Übernahme** (auf einem Prüfzweig, der die Browserfälle wirklich fährt): `npm run lint`, `npm run security` (Migrationen, Edge Functions), `checkLocale` für 7 Sprachen, betroffene Fälle (`sync-*`, `alteAppAktualisiert`, `fremdpruefung-*`, `platzReserve`, `beschwerden*`), dann alle 10 Teile; Rot gegen denselben Lauf der Integration vergleichen. Die 3 Migrationen sind nicht eingespielt und bleiben es; RLS und echte lokale Datenbank (P0-E) vor jeder Abnahme. Bisher nur nachgestellter Server: **keine Abnahme**.

## Was über Haltepunkte bekannt ist
- b68d0562 (Actions mit richtigem Prüfbau, e33ab9a0): rot; in Teil 1, 7, 10 zusammen 13 Fälle, Teil 4 ebenfalls rot (nicht ausgezählt).
- edd8001b und b68d0562 mit früherem Bau ohne Serveradresse: Hunderte rot, nicht verwertbar.
- 169c0b96: laut Commit 234 Fälle grün, voller Lauf damals offen.
- Integration: e79ff7ad abgebrochen, 0567e080 lief beim Schreiben noch (Vergleichsmassstab abwarten). Merge 20892101 im Kandidaten: «Prüfläufe stehen noch aus».

## Offene Zweige
| Zweig | gegen heutige Integration | nach Paket 1–3 (in dieser Folge) |
|---|---|---|
| `b-formelklaerung-2` | `testVariants.ts` | `testVariants.ts`; klein, danach zuerst |
| `b-ruhetag-2` | `cockpit.ts`, Doku | dazu `schema.ts`. **Schema 55:** verlangt vorher 53 (Paket 1) und 54 (Rolle «Beides», in keinem hier geprüften Stand); laut Code «so nicht ausliefern» |
| `b-loeschschutz-app` | viele (gegen p0: `deletionNote.ts`, `sync.ts`, `main.tsx`) | `billing.ts`, `deletionNote.ts`, `sync.ts`, `main.tsx`; bringt Edge Functions mit |
| `b-nachladen-klein` | Domain, 8 Sprachdateien, Store | 29 Dateien (8 Sprachen, `sync.ts`, `AppDataProvider.tsx`, Workout); zuletzt, vom Eigentümer nachführen |
| `kandidat-abgleich-2` | = Paket 1 | – |

Die Folgekonflikte nach Paket 1–3 sind mit stehen gelassenen Konfliktmarken simuliert, also eine Näherung.

## Lücken
Diffs nicht einzeln gelesen; keine eigenen Prüfläufe; Berichte im Repo zu früheren vollen Läufen nur stichprobenweise; stille (semantische) Konflikte nach den Zusammenführungen sind ungeprüft.
