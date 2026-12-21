# RTMPose-L · Prüfsumme und Herkunft

Stand: 21.12.2026 · Gehört zu [`lizenzpruefung-rtmpose-litehrnet.md`](lizenzpruefung-rtmpose-litehrnet.md) und [`r13-21-modellrechte.md`](r13-21-modellrechte.md)

## Ergebnis

**Keine verifizierbare SHA-256-Prüfsumme gefunden.** Der Katalogeintrag bleibt ohne Prüfsumme. Es wurde nichts erfunden, und das Gewicht wurde nicht heruntergeladen.

## Quellen (offiziell, geprüft)

- MMPose-Projektseite RTMPose, Modellübersicht RTMPose-l mit Downloadlinks: <https://github.com/open-mmlab/mmpose/blob/main/projects/rtmpose/README.md>
- Dokumentation Modellzoo Body 2D: <https://mmpose.readthedocs.io/en/latest/model_zoo/body_2d_keypoint.html>
- Issue #3273 (Lizenzfrage zweier RTMPose-Gewichte, enthält Hashes nur für RTMDet-nano und RTMPose-s, nicht für RTMPose-l): <https://github.com/open-mmlab/mmpose/issues/3273>

Die Seite der README wurde am 21.12.2026 vollständig gelesen (die letzten 992 Zeichen nicht; sie enthielten laut Abruf keine weiteren Checksummen-Angaben, dies ist nicht vollständig belegt). Ergebnis: **keine Prüfsumme auf der Seite**.

## Was gefunden wurde

- Downloadlinks (Host `download.openmmlab.com`) für RTMPose-l in mehreren Varianten (Body8, Halpe26, Human-Art, COCO-WholeBody, UBody). Der Katalogeintrag `rtmpose-l-halpe26` (`tools/motion-validation/modelle/katalog.json`) nennt die ONNX-ZIP der Variante `body7_pt-body7-halpe26_700e-256x192-2abb7558_20230605`.
- Die achtstellige Hexfolge im Dateinamen (`2abb7558`) ist ein Versionskürzel, **keine SHA-256** und damit keine Prüfsumme. Sie darf nicht als Prüfsumme eingetragen werden.

## Konsequenzen

1. Katalogfeld für SHA-256 bleibt leer. Die Auslieferung ist für diese Variante nicht prüfbar.
2. `modelle-setup-wsl2.sh` (Lenovo, Flag `--mit-gross`) hat laut `docs/r13/modellinventar.md` einen **Erstabruf mit Vertrauen** (Prüfsumme wird beim ersten Abruf festgeschrieben). Diese Vertrauensannahme ist **nicht** durch eine offizielle Quelle gedeckt. Der Befund bleibt offen: Erstabruf ist für RTMPose-l nicht akzeptabel, solange keine offizielle SHA-256 vorliegt.
3. Lizenz der Gewichte bleibt **ungeklärt** (Katalog: `lizenzGewichte: ungeklärt`); die Prüfsumme ändert daran nichts.

## Offen (Betreiber / Technik)

- Betreiber: Entscheidung, ob ein Erstabruf mit Herkunftsnachweis (Hash durch Rückfrage beim Herausgeber) zugelassen wird oder RTMPose-l gestrichen bleibt. Bis dahin: nicht laden.
- Technik: Den Erstabruf-Pfad in `modelle-setup-wsl2.sh` durch einen Abbruch ohne feste SHA-256 ersetzen. Diese Änderung wurde in dieser Runde **nicht** vorgenommen (Skript liegt außerhalb des freigegebenen Umfangs dieses Auftrags); siehe Abschlussbericht.
