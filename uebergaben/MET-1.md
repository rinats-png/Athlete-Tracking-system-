**Ziel:** Methoden 17 und 20 nie startbar, solange für den Athleten, für den gestartet wird, «Schmerzen» angekreuzt ist. Danach neues Urteil von Wissenschaft 1.

**Stand:** `cloud/b-methoden-17-20-sperre` @ 39fec7d6 (Code = d7e063b9). Davon neuer Zweig. Nur zusammen mit `cloud/b-beschwerden` ausliefern.

**Befund (Wissenschaft 1, technisch Nein; ganze Abläufe hier nicht nachgestellt):**
1. Uhr läuft, in der Plan-Einheit Haken setzen, Uhr beenden, Rundenuhr, 17 oder 20: startet nach «Bestätige zuerst». Ebenso beim Haken im zweiten Tab.
2. Trainer: A ruht mit Haken unter der Uhr von B, bei A bestätigen, «Verwerfen und hier starten»: startet für A.

**Vorrang, auch ohne Schalter wirksam (nachgestellt, basis-12, Bau wie Auslieferung):** `/plan/uhr` starten, in der App zu `/plan/heute`, Haken setzen, zu `/plan` und zurück: Haken weg. Ohne andere Uhr bleibt er. In `main` geht er immer verloren.

**Ursache im Code:** `src/features/plan/useLockBlocks.ts` liest nur Meldungen und den Haken der *laufenden* Einheit.

**Vorschlag:** Jeder Haken sofort je Athlet im Gerät ablegen, egal welche Uhr läuft; die Sperre liest nur diese Stelle.

**Achtung:** `src/lib/pendingReports.ts` und `src/domain/pendingReport.ts` gehören Schutzregeln/Wissenschaft 1: vorher abstimmen. Haken keiner nur angesehenen Einheit zuordnen (Betreiber Nr. 32). Neues Speicherfeld im Schema nur mit Migration und Rückfrage. Personenwechsel und Kontobindung mitprüfen. `sync.ts`, `client.ts`, `syncSeries.ts`, `syncMerge.ts` nicht anfassen; wenn nötig, der Koordination melden.

**Zuerst rot:** beide Abläufe, je 17 und 20, mit zweitem Tab (`tests/uhrStartsperre.spec.ts`).

**Klein:** Kopfkommentar `src/data/clockFormats.ts` («neu allein in der Vorschau»); fünf bei «Plan an» rote Fälle nur nach Bauart bedingen.

**Offen:** Nach dem Neuladen fehlt die Uhr gelegentlich über 5 s, Bericht folgt. Ob eine KI-Prüfung genügt, entscheidet der Betreiber; bis dahin nicht freigeben.
