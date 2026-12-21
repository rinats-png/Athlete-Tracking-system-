# Modellinventar und Nachladesperre (R13.21-Modellrechte)

Stand: 21.12.2026. Grundlage: [entscheidungen-2026-12-21.md](entscheidungen-2026-12-21.md) §4, [r13-21-modellrechte.md](r13-21-modellrechte.md), [lizenzen.md](lizenzen.md).
Maschinenlesbares Inventar: [modellinventar.json](modellinventar.json) (ohne lokale Benutzerpfade; Ort ist `$KYDON_DATEN/_modelle/…`).
Prüffall: `tests/modellrechte.spec.ts` (9 Prüfungen, offline, ohne Browser).

Keine Gewichte geladen, nichts ausgeführt. Ausnahme: Lizenzseiten und Metadaten (siehe §5).

## 1. Zusammenfassung

| Größe | Wert |
|---|---|
| Dateien unter `$KYDON_DATEN/_modelle/` | 37 |
| davon Gewichte und Original-Archive | 15 (1 MediaPipe, 2 MoveNet, 2 LiteHRNet, 5 RTMPose/YOLOX-ONNX, 5 OpenMMLab-Zips + 1 Qualcomm-Zip) |
| davon Konfigurations-/Metadaten-/Headerdateien | 22 |
| Gewichte mit **geklärtem** Recht (Apache-2.0 ausdrücklich) | 3 (MediaPipe Heavy, MoveNet Lightning, MoveNet Thunder) |
| Gewichte und Archive **ungeklärt** | 10 Dateien (LiteHRNet-18 tflite + Zip; RTMPose m-Halpe26, m-COCO17, s, t: je ONNX + Zip) |
| Gewichte und Archive **nicht kommerziell** | 2 Dateien: YOLOX-tiny Human-Art (ONNX + Zip) |
| VLM-Gewichte (GGUF) lokal vorhanden | **0** (nur Katalogdateien `vlm/hf-sha.txt`, `vlm/quellen-hf.json`) |
| Produktgewichte im Repository (`public/models/`) | 2 (MediaPipe Lite, Full; Apache-2.0; Prüfsummen mit Katalog abgeglichen) |
| Entfernte Dateien | **0** (siehe §4) |
| Prüfsummen-Abgleich Inventar ↔ Katalog (`katalog.json`, `altpose/gewichte.json`) | 17 von 17 Gewichtsdateien stimmen überein |

## 2. Inventar der Gewichte und Archive

Spalten: Datei (relativ zu `_modelle/`) · Größe · SHA-256 (Anfang) · Lizenzstatus · Verwendung · Ausführung.

| Datei | Größe (B) | SHA-256 | Lizenzstatus | Verwendung | Ausführung |
|---|---:|---|---|---|---|
| `mediapipe/pose_landmarker_heavy.task` | 30 664 242 | 64437af8… | geklärt (Apache-2.0, Modellkarte) | Prüfstand H; nicht im Produkt | ausgeführt (`r13-20h/zaehlung/mediapipe-heavy`, 30); Zugriffsstatus nicht geprüft (§10) |
| `movenet/movenet_lightning_f16.tflite` | 4 758 512 | 0fac2226… | geklärt (Apache-2.0 ausdrücklich) | Prüfstand H; nicht im Produkt | ausgeführt (61 Auswertungen + Kontrollen + Hybrid E) |
| `movenet/movenet_thunder_f16.tflite` | 12 584 128 | 41641538… | geklärt (Apache-2.0 ausdrücklich) | Prüfstand H; nicht im Produkt | ausgeführt (61 + Kontrollen + Hybrid B/C/D/E) |
| `litehrnet/litehrnet.tflite` | 4 711 108 | 05eb7e93… | **ungeklärt** (K2) | nur intern | ausgeführt (`r13-20h/zaehlung/litehrnet-18-coco`, 30; `logs/lhr-lauf.log`) |
| `litehrnet/zip/litehrnet-tflite-float.zip` | 4 218 653 | f2099448… | ungeklärt (wie oben) | Herkunftsnachweis | Archiv; entpackt zu `litehrnet.tflite` |
| `rtmlib/onnx/rtmpose-m_…halpe26…/end2end.onnx` | 55 685 444 | 26f3a19e… | **ungeklärt** (K2; MPII) | Hauptlauf H (K2-Vorbehalt) | ausgeführt (131 Videos: `r13-21c/zusammenfassung.json`, `r13-20h/zaehlung/rtmpose-m-r13x1`) |
| `rtmlib/zip/rtmpose-m_…halpe26….zip` | 52 089 522 | 55b81170… | ungeklärt | Herkunft | Archiv |
| `rtmlib/onnx/rtmpose-m_…body7_420e…/end2end.onnx` | 54 330 655 | 5c0a4bf6… | **ungeklärt** (K2) | nicht verwendet | **nie ausgeführt** (kein Lauf-Nachweis; nur geladen) |
| `rtmlib/zip/rtmpose-m_…body7_420e….zip` | 50 799 818 | f7fbb6c5… | ungeklärt | Herkunft | Archiv |
| `rtmlib/onnx/rtmpose-s_…halpe26…/end2end.onnx` | 22 793 379 | 85c5d669… | **ungeklärt** (K2) | Prüfstand H | ausgeführt (`r13-20h/zaehlung/rtmpose-s-halpe26`, 30; `logs/nachlauf-20261220-183051.log`) |
| `rtmlib/zip/rtmpose-s_…halpe26….zip` | 21 371 025 | 0b3d2545… | ungeklärt | Herkunft | Archiv |
| `rtmlib/onnx/rtmpose-t_…halpe26…/end2end.onnx` | 14 027 777 | 7d0075fb… | **ungeklärt** (K2) | Prüfstand H | ausgeführt (`r13-20h/zaehlung/rtmpose-t-halpe26`, 30; Hybrid E) |
| `rtmlib/zip/rtmpose-t_…halpe26….zip` | 13 179 169 | de5fa6ef… | ungeklärt | Herkunft | Archiv |
| `rtmlib/onnx/yolox_tiny_…humanart…/end2end.onnx` | 20 283 006 | ceb11c07… | **nicht kommerziell** (Human-Art) | Personendetektor (nur intern) | ausgeführt als Detektor (`logs/nachlauf-…log`) |
| `rtmlib/zip/yolox_tiny_…humanart….zip` | 18 887 737 | 36e09ca5… | nicht kommerziell | Herkunft | Archiv |

Konfigurationsdateien (`deploy.json`, `detail.json`, `pipeline.json` je Modellverzeichnis, `*.zip.headers`, `litehrnet/metadata.json`, `vlm/hf-sha.txt`, `vlm/quellen-hf.json`) sind im JSON vollständig mit Größe und SHA-256 aufgeführt. Sie tragen keine Gewichte; ihre Lizenzspalte ist «nicht anwendbar».

Die Prüfsummen aller 15 Gewichte und Archive stimmen mit `tools/motion-validation/modelle/katalog.json` bzw. `tools/motion-validation/altpose/gewichte.json` überein.

**Abweichung zu korrigieren:** Der Katalog führt LiteHRNet-18 (COCO) mit dem Vermerk «Hugging-Face-Karte verweist auf Apache-2.0». Nach R13.21-R (§1) ist der Status **ungeklärt**. Das Inventar folgt R13.21-R. Der Katalogwortlaut sollte angepasst werden (nicht in diesem Paket geändert).

## 3. Produktgewichte im Repository (außerhalb `_modelle/`)

| Datei | Größe (B) | SHA-256 (Anfang) | Status |
|---|---:|---|---|
| `public/models/pose_landmarker_lite.task` | 5 777 746 | 59929e1d… | geklärt, produktfähig, ausgeliefert |
| `public/models/pose_landmarker_full.task` | 9 398 198 | 4eaa5eb7… | geklärt, produktfähig, ausgeliefert |

Beide Dateien stammen aus der Modellkarte (Apache-2.0) und sind im Prüffall als einzige Gewichte in `public/` zugelassen. `src/lib/pose.ts` lädt ausschließlich `/models/pose_landmarker_{lite|full}.task` (Typ `PoseModel = 'lite' | 'full'`).

## 4. Entfernungen

**Keine Datei gelöscht.** Die Entscheidung erlaubt nur Löschungen von Kopien mit identischer SHA-256.

- Es gibt **keine** Gewichtskopien mit gleicher SHA-256. Die Zips und die daraus entpackten `end2end.onnx` haben verschiedene Prüfsummen (Archiv ≠ Inhalt), gelten also nicht als Kopien.
- Gleiche SHA-256 gibt es nur bei Konfigurationsdateien: `deploy.json` (`42cdb5a0…`) liegt 4× vor, `pipeline.json` (`212763bd…`) ebenfalls 4× (je im Verzeichnis RTMPose-m Halpe26, RTMPose-m COCO17, RTMPose-s, RTMPose-t). Sie wurden **nicht** gelöscht: Sie sind Teil der Modellverzeichnisse, die die Läufe und der Herkunftsnachweis nennen. Ein Löschen brächte keinen Platzgewinn von Belang (je wenige Hundert Byte). Falls der Betreiber das trotzdem will, ist es eine Entscheidung für eine Folgeaufgabe.

## 5. Prüfungen und Maßnahmen

### 5.1 Produktbau (Punkt 2)
- `tests/modellrechte.spec.ts`: `public/` und `dist/` (falls vorhanden) dürfen nur Gewichte aus dem Inventar mit Status «geklärt» und `produktfaehig: true` enthalten, mit exakt dieser Prüfsumme.
- Keine Prüfsumme einer gesperrten Datei darf in `public/`, `dist/`, `src/` oder der Build-Konfiguration vorkommen.
- `src/` darf nicht auf das lokale Modellverzeichnis verweisen.
- Ergebnis: bestanden (heute liegen im Build ohnehin keine ungeklärten Gewichte; der Prüffall sichert das künftig ab).

### 5.2 Nachladesperre im Produktcode (Punkt 3)
- `src/lib/pose.ts` enthält keine externe Modell-URL; `fetchModel` holt nur `/models/pose_landmarker_{lite|full}.task`. Nach Prüfung kein Nachladepfad für ungeklärte Modelle im Produkt.

### 5.3 Werkzeugcode (Punkt 3)
Gefunden und geändert (Commit auf Branch `r21-modellrechte`):

| Datei | Befund vorher | Änderung |
|---|---|---|
| `scripts/r13/modelle-setup-wsl2.sh` | lud alle Gewichte ohne Flag; Erstabruf-Vertrauen bei fehlender Prüfsumme (`SHA256SUMS`-Fortschreibung); `--mit-gross` ohne Katalog-Prüfsumme | Ohne `--laden`: Abbruch mit Hinweis, Exit 3, nichts wird angelegt. Ohne festgeschriebene 64-stellige SHA-256: nicht laden. Erstabruf entfernt. RTMPose-l wird ohne Katalog-Prüfsumme nicht geladen. `--dry-run` unverändert ohne Abruf. |
| `scripts/r13/vlm-setup-wsl2.sh` | lud das Standardmodell ohne Flag; für 4B, 8B, Gemma 4 Prüfsumme beim ersten Abruf aus der HF-API übernommen | Ohne `--laden`: Abbruch, Exit 3. HF-API-Erstabruf entfernt. Ohne festgeschriebene Prüfsumme: nicht laden (im Dry-Run nur Warnung). |
| `tools/motion-validation/abstrakt/vlm_quellen.py` | liest HF-Metadaten (kein Gewichtsabruf) | unverändert |

Prüfung: `tests/modellrechte.spec.ts` ruft beide Skripte ohne `--laden` auf und verlangt Exit 3, den Hinweis «--laden» und ein fehlendes Modellverzeichnis. Eine weitere Prüfung verbietet die Erstabruf-Fortschreibung im Quelltext.

### 5.4 Katalog
- Alle Modelle mit `imProdukt: true` haben eine Apache-2.0-Gewichtslizenz (geprüft in `modellrechte.spec.ts`).

### 5.5 Lizenz- und Metadatenabfragen (erlaubte Prüfung, keine Gewichte)
- Hugging Face Modell-API (nur Metadaten, Lizenz-Tag): `usyd-community/vitpose-plus-small`, `vitpose-base-simple`, `vitpose-base`, `vitpose-plus-base`, `Qwen/Qwen3-VL-2B-Instruct`, `Qwen/Qwen3-VL-2B-Instruct-GGUF`, `ggml-org/SmolVLM2-500M-Video-Instruct-GGUF`, `ggml-org/SmolVLM-256M-Instruct-GGUF`. Abgerufen 21.12.2026.
- Lizenzdatei MAE (`facebookresearch/mae`, LICENSE, Rohdatei): «Attribution-NonCommercial 4.0 International» (CC BY-NC 4.0).
- ViTPose-Repository (`ViTAE-Transformer/ViTPose`, README): keine Aussage zur Gewichtslizenz.

## 6. ViTPose+ (Punkt 5)

**Befund:** Keine alternative ViTPose-Variante mit eindeutig geeigneten Nutzungsbedingungen. ViTPose+ bleibt ausgeschlossen. Es wurde nichts ausgeführt und keine Gewichte geladen.

| Variante | Quelle | Lizenzangabe | Bewertung |
|---|---|---|---|
| ViTPose+ Small (ausgeschlossen) | `usyd-community/vitpose-plus-small` (HF); Original OneDrive | HF-Tag `apache-2.0` (Portierer); Original ohne Gewichtslizenz | **nein**: Trainingsdaten enthalten COCO-WholeBody («nur Forschung/nicht kommerziell») und MPII |
| ViTPose+ Base | `usyd-community/vitpose-plus-base` (HF) | HF-Tag `apache-2.0` | **nein**: gleiche Trainingsdaten wie Plus Small |
| ViTPose Base (COCO) | `usyd-community/vitpose-base` (HF) | HF-Tag `apache-2.0` | **ungeklärt**: Vortraining MAE; MAE-LICENSE = CC BY-NC 4.0 |
| ViTPose Base Simple (COCO) | `usyd-community/vitpose-base-simple` (HF) | HF-Tag `apache-2.0` | **ungeklärt**: gleiche MAE-Kette |
| ViTPose-S (mmpose, COCO) | mmpose-Repository; nur `.pth` | keine Gewichtslizenz; MAE-Vortraining | **nein** (Pickle-Format, ungeklärt) |

Begründung: Die HF-Tags «apache-2.0» stammen von den Portierern; sie sind nach §1 von R13.21-R keine Rechteeinräumung der Datensatz- und Vortrainingsinhaber. Für die COCO-only-Varianten bleibt die MAE-Vortrainingskette (CC BY-NC 4.0 im offiziellen Repository) offen. Eine Klärung wäre eine Anfrage bei Rechteinhabern, die der Betreiber entscheidet (K2). Eine Umgehung wurde nicht versucht.

## 7. Alternative Modelle mit geeigneten Rechten (nur Prüfung, nicht Ausführung in dieser Phase)

| Modell | Lizenzlage | Status |
|---|---|---|
| MediaPipe Pose Landmarker Lite / Full | Apache-2.0 ausdrücklich (Modellkarte) | Produkt (ausgeliefert) |
| MediaPipe Pose Landmarker Heavy | Apache-2.0 ausdrücklich | Prüfstand; Heavy-Produktnutzung nur mit Betreiberentscheidung (F2) |
| MoveNet Lightning / Thunder | Apache-2.0 ausdrücklich | Prüfstand |
| PoseNet (TF.js / TFLite) | Apache-2.0, abgekündigt | nicht empfohlen |
| BlazePose GHUM (ML Kit, TF.js) | Apache-2.0 laut Quelle; ML Kit Beta mit Telemetrie | nur prüfen, Telemetrie klären |
| Lokale VLM für Bildbewertung: Qwen3-VL-2B, SmolVLM 256M/500M (GGUF) | HF-Tag apache-2.0 (Metadaten, nicht Lizenzdatei) | nicht lokal vorhanden; keine Ausführung |

Nicht geeignet (laut R13.21-R): YOLO-Pose (AGPL), OpenPose (nur nicht kommerziell), Sapiens (CC BY-NC), YOLO-NAS-Pose (Deci-Lizenz).

## 8. Offene Punkte

1. **K2-Entscheidung Betreiber:** RTMPose (MPII, AIC, CrowdPose, Halpe), LiteHRNet (COCO-Bedingungen) und YOLOX (Human-Art) bleiben intern. Produktnutzung ist ausgeschlossen, solange nicht geklärt.
2. **ViTPose-Vortrainingskette** (MAE, CC BY-NC) beim Betreiber klären lassen, falls ViTPose überhaupt verfolgt werden soll.
3. **Katalog:** LiteHRNet-Lizenzvermerk auf «ungeklärt» setzen.
4. **VLM-Prüfsummen:** Für Qwen3-VL-4B/8B und Gemma 4 E2B fehlen festgeschriebene SHA-256. Das Skript lädt sie jetzt nicht mehr. Vor dem Lenovo-Lauf die LFS-SHA-256 aus den HF-Metadaten in `vlm-setup-wsl2.sh` eintragen (nur Metadaten).
5. **Zugriffsstatus** der MediaPipe-Heavy- und RTMPose-s-Läufe (§10): nicht geprüft in diesem Paket; die Dokumentation nennt die Entwicklungsgruppe.
6. Konfigurationsduplikate (§4) nur auf Wunsch entfernen.
