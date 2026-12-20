# R13-L – Lokale Vision-Language-Modelle (Studie und Lenovo-Vorbereitung)

Stand 20.12.2026. Auftrag: `entscheidungen-verarbeitungsort.md`. Keine externen Modell-APIs, keine Cloud,
nichts Kostenpflichtiges. Quellen: Hugging-Face-API (`https://huggingface.co/api/models/<id>?blobs=true`,
abgerufen 20.12.2026 mit `tools/motion-validation/abstrakt/vlm_quellen.py`, Rohdaten lokal unter
`$KYDON_DATEN/_modelle/vlm/quellen-hf.json`), die Modellkarten (README) der Repositories und der
llama.cpp-Quelltext (`docs/multimodal.md`, `tools/mtmd`, Stand `80d05b1`).

## Kurzfassung

- **Lizenz zuerst:** Für einen späteren Einsatz bei KYDON kommen Modelle mit **Apache 2.0** (oder MIT) in Frage:
  Qwen3-VL, Qwen3.5, Gemma 4, InternVL3.5, SmolVLM/SmolVLM2, LLaVA-OneVision (0.5B/7B), moondream2,
  MiniCPM-V 4.6/4.7, Molmo2, Kimi-VL, GLM-4.1V. **Nicht** ohne Weiteres: Qwen2.5-VL-**3B** (Qwen Research
  License, nur nicht kommerziell), Gemma 3/3n (Gemma-Nutzungsbedingungen, Zugriff nur nach Zustimmung),
  LFM2.5-VL (LFM Open License: kommerziell nur unter 10 Mio. USD Jahresumsatz), moondream3-preview
  (Business Source License 1.1 mit Zusatzerlaubnis), LLaVA-NeXT-Video-7B (Llama-2-Lizenz). Rechtliche
  Bewertung der Einzelfälle ist **Betreiberfrage** (siehe unten).
- **Wiederholungszählung ist für kein untersuchtes Modell belegt.** Einige Karten nennen Zählen von
  **Objekten** in Bildern (CountBench: Qwen3.5; CountBenchQA: moondream2) oder Zählen in kurzen Videos
  (Molmo2). Das ist nicht dasselbe wie das Zählen von Bewegungswiederholungen; Eignung muss gemessen werden.
- **Laufzeit:** llama.cpp (`llama-mtmd-cli`, `llama-server`) ist der gemeinsame Nenner: GGUF, CPU ohne GPU,
  CUDA mit NVIDIA, Quantisierung Q4/Q8, offline. Video gibt es dort generisch (ffmpeg zerlegt in Bilder,
  `--video`, `--video-fps`), d. h. die Modelle sehen eine Bildfolge – genau wie bei unseren Kontaktbögen.
- **Kleinversuch hier: nicht durchgeführt.** Gewichte wurden kurz geladen (2,3 GB, SHA-256 geprüft), dann
  kam die Betreiberentscheidung (entscheidungen-api-recherche.md §4: «lokale VLM-Gewichte hier nicht laden,
  ~14 GB frei, keine GPU, nur in den Lenovo-Skripten vorsehen»). Gewichte und llama.cpp-Bau wurden daraufhin
  gelöscht bzw. abgebrochen, **kein Modell wurde ausgeführt**. Es gibt daher keine gemessenen Zeiten,
  Speicherwerte oder Trefferquoten aus dieser Umgebung. Der Versuchsaufbau (synthetische Kontaktbögen
  Kniebeuge 0/1/3/5, Auswertung gegen Baselines) liegt fertig vor und läuft auf dem Lenovo.

## Modelltabelle

Parameter laut `safetensors.total` der HF-API (bei GGUF-Repos: Sprachmodell ohne mmproj). GGUF-Größen
laut Dateiliste (Sprachmodell + mmproj, Q4_K_M bzw. Q8_0). «llama.cpp» = in `docs/multimodal.md` des
geprüften Stands als vorquantisiertes Modell geführt oder Projektortyp im Quelltext vorhanden.

| Modell (HF-Kennung) | Lizenz (HF) | Param. | GGUF (offiziell/Community) | Video / Bildfolge laut Karte | Zählen laut Karte | llama.cpp | Bemerkung |
|---|---|---|---|---|---|---|---|
| Qwen/Qwen2.5-VL-3B-Instruct | qwen-research (nicht kommerziell) | 3,8 B | ggml-org Q4_K_M 1,93 + mmproj Q8 0,84 GB | ja (Video, lange Videos) | unbelegt | ja | Lizenz schließt kommerziellen Einsatz aus |
| Qwen/Qwen2.5-VL-7B-Instruct | apache-2.0 | 8,3 B | ggml-org (Liste) | ja | unbelegt | ja | |
| Qwen/Qwen3-VL-2B-Instruct | apache-2.0 | 2,1 B | Qwen offiziell: Q4_K_M 1,11 + mmproj Q8 0,45 GB | ja (Video, Zeitstempel) | unbelegt | ja (Projektor qwen3vl) | kleinster Qwen-VL mit offiziellem GGUF |
| Qwen/Qwen3-VL-4B-Instruct | apache-2.0 | 4,4 B | Qwen offiziell: Q4_K_M 2,50 + 0,45 GB | ja | unbelegt | ja | **Standardwahl Lenovo CPU / GPU ≥ 3,5 GB** |
| Qwen/Qwen3-VL-8B-Instruct | apache-2.0 | 8,8 B | Qwen offiziell: Q4_K_M 5,03 + 0,75 GB | ja | unbelegt | ja | **Standardwahl GPU ≥ 7,5 GB** |
| Qwen/Qwen3.5-2B / -4B / -9B | apache-2.0 | 2,3 / 4,7 / 9,7 B | Community (unsloth u. a.) | ja (`num_frames`) | Objektzählen (CountBench) | nicht geprüft | nativ multimodal; GGUF-Unterstützung im gepinnten Stand nicht geprüft |
| google/gemma-3-4b-it, -12b-it | Gemma-Bedingungen, Zugriff nach Zustimmung | 4,3 / 12,2 B | ggml-org Q4_K_M 2,49 + 0,85 GB | nein (Karte nennt kein Video) | unbelegt | ja | Lizenzprüfung nötig |
| google/gemma-3n-E2B-it | Gemma-Bedingungen | 5,4 B | Community | – | unbelegt | nicht geprüft | |
| google/gemma-4-E2B-it / E4B-it | apache-2.0 | 5,1 / 8,0 B (effektiv 2/4 B) | ggml-org Q4_0 2,84 / Q8 4,97 + mmproj Q8 0,56 GB | ja («Video Understanding», Bildfolgen) | unbelegt | ja (inkl. Audio) | Alternative zu Qwen3-VL |
| google/gemma-4-26B-A4B-it | apache-2.0 | 25,8 B (MoE, 4 B aktiv) | ggml-org (Liste) | ja | unbelegt | ja | nur mit viel RAM/GPU |
| OpenGVLab/InternVL3-1B | apache-2.0 (Sprachteil: Qwen-Lizenz) | 0,9 B | ggml-org (Liste) | ja | unbelegt | ja | gemischte Lizenz – prüfen |
| OpenGVLab/InternVL3_5-1B/2B/4B/8B | apache-2.0 | 1,1 / 2,3 / 4,7 / 8,5 B | Community (bartowski, mradermacher) | ja | unbelegt | InternVL3 ja; 3.5 nicht in der Liste, nicht geprüft | |
| HuggingFaceTB/SmolVLM-256M / -500M-Instruct | apache-2.0 | 0,26 / 0,51 B | ggml-org Q8 0,18+0,10 / 0,44+0,11 GB | Einzelbilder | unbelegt | ja | sehr klein, Rauchtest |
| HuggingFaceTB/SmolVLM2-256M/500M-Video-Instruct | apache-2.0 | 0,26 / 0,51 B | ggml-org Q8 0,44 + 0,11 GB (500M) | ja (Video) | unbelegt | ja | kleinstes Videomodell |
| HuggingFaceTB/SmolVLM2-2.2B-Instruct | apache-2.0 | 2,2 B | ggml-org Q4_K_M 1,11 + 0,59 GB | ja | unbelegt | ja | |
| llava-hf/llava-onevision-qwen2-0.5b-ov-hf / 7b | apache-2.0 | 0,9 / 8,0 B | Community | ja (OneVision: Bild/Video) | unbelegt | nicht geprüft | |
| lmms-lab/LLaVA-Video-7B-Qwen2 | apache-2.0 | 8,0 B | Community | ja (Videomodell) | unbelegt | nicht geprüft | |
| llava-hf/LLaVA-NeXT-Video-7B-hf | llama2 | 7,1 B | Community | ja | unbelegt | nicht geprüft | Llama-2-Lizenz |
| lmms-lab/LLaVA-OneVision-1.5-8B-Instruct | apache-2.0 | 8,5 B | Community | ja | unbelegt | nicht geprüft | |
| vikhyatk/moondream2 | apache-2.0 | 1,9 B | ggml-org (Stand 2025-04-14) f16 2,84 + 0,91 GB | nein | Objektzählen (CountBenchQA) | ja (Stand 2025-04) | GGUF nur f16, älterer Stand |
| moondream/moondream3-preview | BSL 1.1 + Zusatzerlaubnis | 9,3 B | Community | – | – | nicht geprüft | Lizenz einschränkend |
| openbmb/MiniCPM-V-4.7-1B / MiniCPM-V-4.6 | apache-2.0 | 1,6 / 1,3 B | openbmb offiziell (Q4_K_M 0,67 GB u. a.) | ja (Video) | unbelegt | ja (Projektor minicpmv4_7) | interessant für CPU |
| LiquidAI/LFM2.5-VL-450M / 1.6B | LFM Open License v1.0 (Umsatzschwelle) | 0,45 / 1,6 B | offiziell (Q4_K_M 0,23 + mmproj 0,10 GB) | nein | unbelegt | ja (Projektor lfm) | Lizenzschwelle 10 Mio. USD |
| allenai/Molmo2-4B | apache-2.0 | 4,9 B | Community | ja (Video, Zeigen/Zählen) | Zählen in kurzen Videos (Karte, ohne Zahlen hier) | nicht geprüft | nächster Kandidat für Zählversuche |
| microsoft/Phi-4-multimodal-instruct | mit | 5,6 B | Community | – | – | nicht geprüft | Schwerpunkt Sprache/Audio |
| mistralai/Mistral-Small-3.2-24B-Instruct-2506 | apache-2.0 | 24 B | Community | nein | – | ja (3.1 in der Liste) | groß |
| moonshotai/Kimi-VL-A3B-Instruct | mit | 16,4 B (MoE, ~3 B aktiv) | ggml-org (Thinking) | ja | – | ja | |
| zai-org/GLM-4.1V-9B-Thinking | mit | 10,3 B | Community | ja | – | nicht geprüft | |
| DAMO-NLP-SG/VideoLLaMA3-2B | apache-2.0 | 2,0 B | – | ja (Videomodell, fps/max_frames) | unbelegt | nein | nur über Python/Transformers |

«unbelegt» heißt: weder Modellkarte noch geprüfte Quelle nennt Ergebnisse zum Zählen von
Bewegungswiederholungen. Spezialisierte Wiederholungszähler (Klasse der Repetition-Counting-Modelle)
sind ein eigener Forschungszweig und nicht Teil dieser Tabelle; für KYDON ist der Weg über Körperpunkte
(R13-X2) maßgeblich – ein VLM bleibt Kontroll- und Gegenprüfweg.

## Laufzeiten

| Laufzeit | Lizenz | CPU | NVIDIA-GPU | Bild / Video | Offline | Bemerkung |
|---|---|---|---|---|---|---|
| llama.cpp (`llama-mtmd-cli`, `llama-server`) | MIT | ja (AVX2/AVX-512) | CUDA (`-DGGML_CUDA=ON`), Vulkan | Bild; Video über ffmpeg-Hilfe (`--video`, `--video-fps`, `--video-timestamp-interval`) | ja | **gewählt**: GGUF mit SHA-256, gepinnter Stand, keine Telemetrie |
| Ollama | MIT | ja | ja (bringt eigene CUDA-Laufzeit mit) | Bild | ja nach dem Laden | bequem; Installation als Systemdienst mit sudo, Modelle aus eigener Bibliothek (Digest statt HF-Prüfsumme) – optional (`--laufzeit ollama`) |
| vLLM | Apache 2.0 | eingeschränkt | ja (Schwerpunkt) | Bild/Video | ja | für Server-GPU gedacht, unter WSL2 mit Laptop-GPU aufwendig; nicht vorgesehen |
| OpenVINO (GenAI) | Apache 2.0 | ja, Intel-optimiert | Intel-iGPU | Bild | ja | Option für die Intel-iGPU des i7-11850H; Modelle müssen konvertiert werden; nicht vorgesehen, falls NVIDIA vorhanden |
| Transformers (PyTorch) | Apache 2.0 | ja, langsam | ja | Bild/Video | ja | nötig für Modelle ohne GGUF (VideoLLaMA3, Molmo2) |

## Hardware Lenovo ThinkPad P15 Gen 2

i7-11850H (8 Kerne/16 Threads, AVX-512), 64 GB, WSL2 mit 48 GB und 14 vCPU. **Welche GPU eingebaut ist,
ist nicht bekannt** – der P15 Gen 2 wurde mit verschiedenen NVIDIA-Karten angeboten. Das Setup-Skript
ermittelt sie (`nvidia-smi` bzw. `/usr/lib/wsl/lib/nvidia-smi`, `/dev/dxg`, `lspci`) über
`lib-umgebung.sh` von R13-W und wählt danach:

| Erkannt | Modell | Speicher (Gewichte) | Backend |
|---|---|---|---|
| NVIDIA ≥ 7,5 GB VRAM | Qwen3-VL-8B Q4_K_M | 5,0 + 0,75 GB | CUDA, alle Schichten auf der GPU |
| NVIDIA 3,5–7,5 GB | Qwen3-VL-4B Q4_K_M | 2,5 + 0,45 GB | CUDA |
| keine nutzbare GPU, ≥ 16 GB RAM | Qwen3-VL-4B Q4_K_M | 2,5 + 0,45 GB | CPU (14 vCPU) – erwartbar Minuten je Kontaktbogen, **nicht gemessen** |
| sonst | Qwen3-VL-2B Q4_K_M | 1,1 + 0,45 GB | CPU |

Manuell: `--modell smolvlm2-500m` (Rauchtest), `gemma4-e2b` (Vergleich). Ohne CUDA-Toolkit in WSL wird
für CPU gebaut; das Skript nennt dann den Schritt (CUDA-Toolkit für WSL-Ubuntu nach NVIDIA-Anleitung, kein
Linux-Treiber in WSL).

## Anleitung Lenovo (WSL2 Ubuntu 24.04)

Voraussetzung: R13-W-Grundeinrichtung (`bash scripts/r13/setup-wsl2.sh`, legt `$KYDON_DATEN`, uv,
`_umgebung.env` an). Diese Skripte nutzen dessen `lib-umgebung.sh` und duplizieren nichts davon.

```bash
bash scripts/r13/vlm-setup-wsl2.sh --dry-run          # zeigt GPU, Modellwahl und alle Schritte
bash scripts/r13/vlm-setup-wsl2.sh                    # baut llama.cpp (gepinnt), lädt Gewichte mit SHA-256, venv _venv-l
bash scripts/r13/vlm-run.sh --punkte "$HOME/kydon-daten/_ergebnisse/mydeadlift"   # rendern + blinde Fragen
python tools/motion-validation/abstrakt/vlm_auswertung.py --roh <aus>/rohantworten.jsonl --eingabe <abstrakt>   # nur synthetisch
```

- **Abrufschutz:** llama.cpp wird mit `GIT_LFS_SKIP_SMUDGE=1 --filter=blob:none --no-checkout` geklont, der
  Ordner `models/` per sparse-checkout ausgelassen. Gewichte nur aus den offiziellen HF-Repos (ggml-org,
  Qwen), Prüfsumme fest im Skript (SmolVLM2-500M, Qwen3-VL-2B) bzw. beim ersten Abruf aus der HF-API in
  `SHA256SUMS` festgeschrieben (4B, 8B, Gemma 4) und danach geprüft; falsche Prüfsumme ⇒ Datei gelöscht, Abbruch.
- **Ergebnisse:** `kydon.annotation.v1` je Eingabe, Herkunft `ki_visuell_geprueft`, Konfidenz `null`.
  Der Ort steht in `herkunft.system` (`ort=lenovo_lokal`) und als Label `ort`; das Schema von R13-V erlaubt
  kein eigenes Feld `ort` (Abstimmung mit R13-V offen, siehe unten).
- **Blindprinzip (§7):** nur Bild + neutrale Frage; Bild unter Zufallsnamen; Rohantwort wird vor jedem
  Vergleich angehängt (`rohantworten.jsonl`); Vergleich getrennt. Mehrere Läufe desselben Modells zählen als
  **eine** Quelle.
- **Originalbilder:** nur mit `--original <Ordner mit blinden Bildpaketen von R13-V>` und nur, wenn
  `$KYDON_DATEN/_freigabe-original.txt` in der ersten Zeile `zulaessig` enthält. Diese Datei legt nur der
  Betreiber an. MyDeadlift bleibt gesperrt.
- **Idempotent:** vorhandener Bau (gleicher Stand, gleiches Backend), geprüfte Gewichte und aktuelle venv
  werden übersprungen. `--dry-run` führt nichts aus. Keine Geheimnisse.
- Syntax hier geprüft (`bash -n`), Trockenläufe beider Skripte hier ausgeführt (Ort «gehostet», GPU «keine»,
  Modellwahl Qwen3-VL-2B wegen 15 GB RAM).

## Kleinversuch (vorbereitet, hier nicht ausgeführt)

- Eingaben: Generator-Kniebeuge mit bekannter Zahl 0/1/3/5 (`synthExport.ts vlm`), gerendert mit
  `abstrahiere.py --varianten normalisiert` als Kontaktbogen (16 Kacheln, Bildnummer und Zeit je Kachel),
  2D-Skelett und Körpermodell. Diese Bilder sind synthetisch; sie wurden hier angesehen.
- Ablauf: `vlm_lauf.py` (Frage: Anzahl vollständiger Wiederholungen, nur ganze Zahl, Temperatur 0), danach
  `vlm_auswertung.py` mit exakter Trefferquote, mittlerem absolutem Fehler, Zeit, Spitzenspeicher (RSS über
  `wait4`) und den Baselines «konstant 0», «konstant 1», «häufigster Wert».
- Bekannte Grenze des Aufbaus: 16 gleichmäßig verteilte Kacheln können bei vielen oder schnellen
  Wiederholungen Umkehrpunkte auslassen (Unterabtastung). Für echte Zählversuche mehr Kacheln oder
  bewegungsabhängige Auswahl (Umkehrpunkte aus den Winkeln) – das wäre aber nicht mehr blind gegenüber der
  Punktauswertung.

## Offene Betreiberfragen

1. Welche Lizenzen sind für einen **späteren Produkteinsatz** annehmbar (nur Apache 2.0/MIT, oder auch
   Gemma-Bedingungen, LFM-Lizenz mit Umsatzschwelle, BSL)? Für die interne Prüfung reichen Apache-Modelle.
2. Soll der Kleinversuch auf dem Lenovo zuerst mit Qwen3-VL-4B oder mit Gemma 4 E2B laufen?
3. `ort` als eigenes Feld im Annotationsschema (R13-V) – bis dahin `herkunft.system` + Label.
