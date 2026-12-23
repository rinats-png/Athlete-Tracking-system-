# Übergabe SCH-1 (Sitzung Schutzregeln), 23.12.2026 17:05 UTC

## Auftrag und Stand
SCH-1: cloud/kandidat-abgleich-2 (basis-9 e79ff7ad + p0-nachtrag f3713e50) abschliessen, dann auf Abgleich Stufe 1 nachführen, **erst wenn P0-S1 «fertig» meldet**. Abnahme: Fremdprüfung, voller Lauf, echte lokale Datenbank (noch nichts davon mit echter Datenbank).

## Zweige (nichts abgenommen, kein PR, nichts nach integration/main von hier)
| Zweig | SHA | Stand |
|---|---|---|
| kandidat-abgleich-2 | a14aa9d9 | gepusht; Grosslauf auf d9d4e53d; wartet auf Stufe 1 |
| b-beschwerden (Nr. 31/32) | 3d3ff24c | bei Wissenschaft 1 (letztes Urteil war zu 4b647ad6: nein; seither B1–B9, Sicherungsfall) |
| b-formelrest | d7553ffa | Nachprüfung Bewertung A: Ja |
| b-formelfehler | 42eb0418 | von der Koordination in die Basis übernommen |
| b-formelklaerung-2 | 907a7b68 | Prüfung Formelabgleich: nein (Texte); Behebung läuft (Rohschlüssel quality.exerciseUnknown, «Je Hand», carryForm 1, Beleg Hellard) |
| s-schutz, s-schutz-2 | | übernommen |

## Entscheidungen
- Widerruf «Symptome» geht vor: gemerkte Beschwerden weg, kein Vermerk. Angaben an erledigten Einheiten: Nutzer wählt, nicht vorausgewählt. Widerruf nur des Abgleichs: bleiben, Sperre auch.
- Ein Kontobegriff (accountHere/mine/keyHere in syncState.ts); deviceAccount.ts entfernt. Schema 53.
- sync.ts im Kandidaten gleich f3713e50 halten. consentGrant.ts NICHT von T9 ausnehmen; Ausnahme in ausgehend.spec darf beim Nachführen nicht zurückkommen.
- Verlassene Einheit ist nur mit gemessener Dauer «echt» (bestätigt). Keine Tagesregel in Stufe 1.

## Offene Fehler am Kandidaten (alle beim Abgleich)
sync-adressen (5, >400 Anfragen), fremdpruefung-tor T9 (dort behoben, 707348b5), abnahme-p1p2:50 und beschwerdenLoeschen:56 (Umbenennung, U1 in Stufe 1; Fälle nicht anpassen), security:178 (nach «Gerät leeren» steht kydon.reserve = «x» wieder da; Entscheidung beim Abgleich).

## Reproduzieren
Bau scripts/cloud/bau.sh bzw. koord bau; Läufe über koord lauf, Projekt phone, höchstens 2 Arbeiter. Ausgaben in scratchpad/kand-aus. Arbeitsbäume: scratchpad/{kand,beschw,klaerung,fehler}.

## Sonst offen
- b-beschwerden ist nicht im Kandidaten.
- docs/offen.md: «nicht gefragt» ≠ «keine Beschwerden» braucht Schemaänderung (Entwurf docs/sprint/ENTWURF-BESCHWERDEN-ABFRAGE.md); Montagsbrief-Meldung westlich UTC−7 am Sonntag; C-10/C-76/C-77 in anderen Zeitzonen rot (Prüffallfehler).
- Widerruf-Dialog und Kontotexte nicht muttersprachlich geprüft; 10RM-Variantenliste fachlich nicht durchgesehen.

## Nächster Schritt
Auf P0-S1 «fertig» warten → Stufe 1 in den Kandidaten mischen (eigener Commit) → betroffene Fälle → voller Lauf → Fremdprüfung.
