#!/usr/bin/env python3
"""R13-L: Angaben zu lokalen Vision-Language-Modellen von der Hugging-Face-API holen.

  python vlm_quellen.py /home/user/kydon-daten/_modelle/vlm/quellen-hf.json

Fragt je Modell `https://huggingface.co/api/models/<id>?blobs=true` ab und
hält fest: Lizenz (cardData), Parameterzahl (safetensors), Pipeline, Tags
(z. B. video), GGUF-Dateien mit Größe, letzte Änderung. Sendet nichts außer
der Modellkennung (keine Daten, keine Bilder). Ergebnis nur lokal; die Studie
`docs/r13/lokale-vlm.md` zitiert daraus.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.request

MODELLE = [
    # Qwen-VL-Familie
    "Qwen/Qwen2.5-VL-3B-Instruct", "Qwen/Qwen2.5-VL-7B-Instruct", "ggml-org/Qwen2.5-VL-3B-Instruct-GGUF",
    "Qwen/Qwen3-VL-2B-Instruct", "Qwen/Qwen3-VL-4B-Instruct", "Qwen/Qwen3-VL-8B-Instruct",
    "Qwen/Qwen3-VL-2B-Instruct-GGUF", "Qwen/Qwen3-VL-4B-Instruct-GGUF", "Qwen/Qwen3-VL-8B-Instruct-GGUF",
    "Qwen/Qwen3.5-2B", "Qwen/Qwen3.5-4B", "Qwen/Qwen3.5-9B",
    # Gemma mit Bild
    "google/gemma-3-4b-it", "google/gemma-3-12b-it", "ggml-org/gemma-3-4b-it-GGUF",
    "google/gemma-3n-E2B-it", "google/gemma-4-E2B-it", "google/gemma-4-E4B-it", "google/gemma-4-26B-A4B-it",
    "ggml-org/gemma-4-E2B-it-GGUF",
    # InternVL
    "OpenGVLab/InternVL3-1B", "OpenGVLab/InternVL3_5-1B", "OpenGVLab/InternVL3_5-2B", "OpenGVLab/InternVL3_5-4B", "OpenGVLab/InternVL3_5-8B",
    "bartowski/OpenGVLab_InternVL3_5-2B-GGUF",
    # SmolVLM
    "HuggingFaceTB/SmolVLM-256M-Instruct", "HuggingFaceTB/SmolVLM-500M-Instruct", "HuggingFaceTB/SmolVLM2-256M-Video-Instruct",
    "HuggingFaceTB/SmolVLM2-500M-Video-Instruct", "HuggingFaceTB/SmolVLM2-2.2B-Instruct",
    "ggml-org/SmolVLM-256M-Instruct-GGUF", "ggml-org/SmolVLM-500M-Instruct-GGUF", "ggml-org/SmolVLM2-500M-Video-Instruct-GGUF",
    "ggml-org/SmolVLM2-2.2B-Instruct-GGUF",
    # LLaVA
    "llava-hf/llava-onevision-qwen2-0.5b-ov-hf", "llava-hf/llava-onevision-qwen2-7b-ov-hf", "lmms-lab/LLaVA-Video-7B-Qwen2",
    "llava-hf/LLaVA-NeXT-Video-7B-hf", "lmms-lab/LLaVA-OneVision-1.5-8B-Instruct",
    # Moondream
    "vikhyatk/moondream2", "ggml-org/moondream2-20250414-GGUF", "moondream/moondream3-preview",
    # weitere
    "openbmb/MiniCPM-V-4.7-1B", "openbmb/MiniCPM-V-4.7-1B-gguf", "openbmb/MiniCPM-V-4.6",
    "LiquidAI/LFM2.5-VL-450M", "LiquidAI/LFM2.5-VL-1.6B", "LiquidAI/LFM2.5-VL-450M-GGUF",
    "allenai/Molmo2-4B", "microsoft/Phi-4-multimodal-instruct", "mistralai/Mistral-Small-3.2-24B-Instruct-2506",
    "moonshotai/Kimi-VL-A3B-Instruct", "zai-org/GLM-4.1V-9B-Thinking", "DAMO-NLP-SG/VideoLLaMA3-2B",
]


def hole(mid: str) -> dict:
    url = f"https://huggingface.co/api/models/{mid}?blobs=true"
    req = urllib.request.Request(url, headers={"User-Agent": "kydon-vlm-studie/1"})
    with urllib.request.urlopen(req, timeout=30) as r:
        d = json.load(r)
    card = d.get("cardData") or {}
    st = d.get("safetensors") or {}
    gguf = [{"datei": s["rfilename"], "bytes": s.get("size")} for s in d.get("siblings", []) if s["rfilename"].lower().endswith(".gguf")]
    gguf_info = d.get("gguf") or {}
    return {
        "id": d.get("id", mid),
        "url": f"https://huggingface.co/{mid}",
        "lizenz": card.get("license") or next((t[8:] for t in d.get("tags", []) if t.startswith("license:")), None),
        "lizenzName": card.get("license_name"),
        "lizenzLink": card.get("license_link"),
        "gated": d.get("gated"),
        "parameter": st.get("total") or gguf_info.get("total"),
        "pipeline": d.get("pipeline_tag"),
        "tags": [t for t in d.get("tags", []) if any(k in t for k in ("video", "image", "gguf", "multimodal", "base_model:"))][:20],
        "basis": card.get("base_model"),
        "gguf": gguf,
        "geaendert": d.get("lastModified"),
        "sha": d.get("sha"),
    }


def main() -> int:
    ziel = sys.argv[1] if len(sys.argv) > 1 else "quellen-hf.json"
    out = []
    for mid in MODELLE:
        try:
            out.append(hole(mid))
        except Exception as e:  # Modell fehlt oder nicht erreichbar: festhalten, weiter
            out.append({"id": mid, "fehler": f"{type(e).__name__}: {e}"})
        time.sleep(0.3)
    with open(ziel, "w", encoding="utf-8") as f:
        json.dump({"abgerufen": time.strftime("%Y-%m-%d"), "modelle": out}, f, ensure_ascii=False, indent=1)
    print(f"{len(out)} Modelle → {ziel}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
