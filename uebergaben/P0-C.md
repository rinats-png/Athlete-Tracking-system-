# Übergabe Entwicklung B (P0-C, Reste aus ENT-1 und /fragen)

Ziel: P0-C Kontowechsel/Offline, zuerst Zwei-Reiter-Verlust.

Stand (alles gepusht, nichts abgenommen):
- cloud/b-rueckfall 770a6d40: Rückfallfassung; wartet auf F1–F7 (Supabase). Paketgrösse über Prüfgrenze, schon auf main.
- cloud/b-ent1 05f3b6ac: Schutz neuerer Bestand auf b-nachladen-klein b27c19ad; 141 betroffene Fälle grün, nicht mit integration gemischt.
- cloud/b-entwicklung ca8a27ab: /fragen (Bewertung A: ja), R4-1..5 (Wissenschaft 1 prüft).

Reproduktion: cloud/b-ent1, tests/zwei-fassungen.spec.ts (test.fail): älterer Reiter schreibt, adoptExternal ersetzt, Messung weg.
Weg: älteres Schema erkennen und zusammenführen (domain/syncMerge) statt ersetzen.

Offen klein (/fragen, askKydon.ts):
1. Ab drei vergleichbaren Messungen auch bei comparedTo «previous» den Bezug nennen.
2. Bewertete Messung alter Anleitung, danach neue ohne Wert: «Warum unverändert?» sagt fälschlich «noch keine bewertete».
Koordination wünschte: alle Sätze aus einer Aufzählung je Messung ableiten, Zufallsfall (vor dem Ja geschrieben).

Verworfen: zweite Update-Logik neben pwaUpdate.updateNow.
Nächster Schritt: /fragen-Reste (klein), dann P0-C.
Bekannt rot: abnahme-trainer-formeln:63 auch auf basis-5.
Rest im Container: /dist-nb (Löschen abgelehnt).

Nachtrag:
- P0-C-Auftrag: Basis cloud/p0-nachtrag e850eea8; schreiben nur unsent.ts, foreignStore.ts, foreignKeep.ts, wipeDevice.ts und neue Tests; sync.ts/client.ts nur roter Fall. Lagen: docs/sync/RESTE-STUFE1.md.
- Wissenschaft 1, Runde 5 (cloud/s-k3-pruefung d574510a2): R4 Übernahme ja; R5-7 ist seit ca8a27ab erledigt. Vor Auslieferung R5-1 (MeaningPanel: falscher Grund) und R5-2 (ältere Messung samt Datum nennen); weiter R5-3..6 und Sprachkleinigkeiten nl/da/sv.
