# Übergabe Fremdprüfung (23.12., 17:15 UTC)

**Ziel:** Fehler finden, nicht bestätigen. Keine Behebung; Push nur auf `cloud/abnahme-abgleich`. Bericht: `FREMDPRUEFUNG-P0.md`.

**Urteile:** Stufe 1 `b22ddac0` Ja (auch gegen laufenden Abgleich). `ce0cedd7` Ja, `cef1adaa` Ja mit leichten Resten.
`bd1799c1` noch nicht (D1, D2). `b27c19ad` noch nicht (V5, V8). Zusammenbau `20892101`: nichts verloren.

**Offen, der Reihe nach:**
1. Prüfcommit des Abgleichs gegen `9cc0f38e`, sobald genannt: M5, M6, M9, R1, Y2–Y9. Schwerpunkt Fehlaussperrung (Zurückrollen, zweites
   Fenster, geräumter Speicher). Zuerst müssen alle zwölf eingebauten Fehler (`tests/gegenproben`) auffallen, dann zählen die Saaten.
   Dazu drei eigene, geheime Fehler einbauen; die bisherigen liegen absichtlich nicht im Repository.
2. `cloud/b-loeschschutz-app` `90ed4b3d`: Nein (L1, L1b; L2, L3 leicht). Behebung mit `tests/fremdpruefung-loeschen-echt.spec.ts` nachprüfen.
3. V5/V8: behoben, siehe 9.
4. U1 an `e850eea8`: Ja, Rest U1a (Testtag anlegen). Nachprüfen mit `tests/fremdpruefung-kennung.spec.ts`.
5. Kasse `02971b1f`: Nein (K2, K1, K4; K3, K5 leicht). Nachprüfen mit `tests/fremdpruefung-kasse.spec.ts` und
   `scripts/fremdpruefung/kasse-echt.mjs`.
6. Vorschlag Tagesentscheidung `e8e65e0b`: Kern trägt, T1 bis T5 vor dem Bau klären. 
7. P0-A1 `91d69116`: Nein zu «gelöst» (A1a), Übernahme als Verbesserung ja. Prüfcommit Stufe 1 `e850eea8`: Nein (S1a), eingebaute Fehler F bis X3 laufen noch.
8. Löschschutz `a1a482ff`: Nein (L1c). Gesundheit `8defd0a9`: Nein (H1). Kasse `17b52735`: K1 bis K5 behoben, Nein wegen K6.
9. Tagesregel `34e9f059`: TR1 behoben, `e0bb0b35` behoben (Einbau in den Abgleich ungeprüft). Kasse `97fee6d5`: K6 behoben. Nachladen `60ebbc06`: V5/V8 behoben, V9 offen. Zweitschrift `b672f1e1`: Nein (Z2, Z3a). Punkt 3 ist damit erledigt.
   Danach laut Steuerung: KL-1, P0-B2 (Commit fehlt), später P0-A2 und SRV-1.

**Nachstellen:** `tests/fremdpruefung-*.spec.ts`, Aufruf im Kopf jeder Datei. Echter Stapel: `scripts/cloud/zahlung/aufbau.sh` auf
`ccae8b3d`; Wettlauf: `scripts/fremdpruefung/loeschen-rennen.mjs`.

**Fallen:** Proben gegen die App aus `main` aus einem Arbeitsordner auf `main` starten (Bestand 42 statt 52). Räumungsstand braucht rund
25 s. Chrome schiebt die Fassungsnachfrage kurz nach dem Einrichten auf: 45 s warten.
