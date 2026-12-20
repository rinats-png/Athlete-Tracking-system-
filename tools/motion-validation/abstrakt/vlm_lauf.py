#!/usr/bin/env python3
"""R13-L: Lokales Vision-Language-Modell (llama.cpp, llama-mtmd-cli) auf abstrahierte Kontaktbögen anwenden.

  python vlm_lauf.py --cli …/llama-mtmd-cli --lm …gguf --mmproj …gguf --eingabe <abstrakt-Ordner>
                     --aus <Ordner> --ort lenovo_lokal|entwicklungsumgebung [--threads 2] [--ngl 0]

Blindprinzip (nachtrag-visuell.md §7):
- Das Modell bekommt nur das Bild und eine neutrale Frage – keine erwartete Zahl,
  kein KYDON-Ergebnis, keine anderen Vorhersagen, keinen Dateinamen (das Bild wird
  unter einem Zufallsnamen in einen leeren Ordner kopiert).
- Die Rohantwort wird gespeichert, bevor irgendein Vergleich stattfindet
  (`rohantworten.jsonl`, nur anhängen). Verglichen wird getrennt (`vlm_auswertung.py`).
- Mehrere Läufe desselben Modells sind keine unabhängigen Messsysteme.

Eingaben: nur Ausgaben von `abstrahiere.py` (Kontaktbögen aus Punkten). Originalbilder
nur mit `--original-freigabe` UND Datei `$KYDON_DATEN/_freigabe-original.txt` mit dem Wort
`zulaessig` (Betreiberentscheidung); sonst Abbruch.

Ausgabe je Eingabe: `kydon.annotation.v1` mit Herkunft `ki_visuell_geprueft`; der Ort steht
in `herkunft.system` und als Label `ort` (das Schema lässt kein eigenes Feld `ort` zu).
Konfidenz bleibt `null` – eine Modellantwort ist keine kalibrierte Wahrscheinlichkeit.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

FRAGE = (
    "The image is a contact sheet of a stick-figure animation, frames ordered left to right, top to bottom, "
    "each tile labelled with frame number and time. How many complete exercise repetitions (down and back up) "
    "are performed in total? Answer with a single integer only."
)
ORTE = ("lenovo_lokal", "entwicklungsumgebung")


def sha256_datei(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def erste_zahl(text: str) -> int | None:
    m = re.search(r"\b(\d{1,3})\b", text)
    if m:
        return int(m.group(1))
    woerter = {"zero": 0, "none": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10}
    for w, n in woerter.items():
        if re.search(rf"\b{w}\b", text.lower()):
            return n
    return None


def starte(cmd: list[str], timeout: int) -> tuple[int, str, str, int]:
    """Prozess starten, Ausgaben lesen, Spitzenspeicher (RSS, kB) genau dieses Kindprozesses über wait4 messen."""
    with tempfile.TemporaryFile() as fo, tempfile.TemporaryFile() as fe:
        p = subprocess.Popen(cmd, stdout=fo, stderr=fe, env={**os.environ, "LLAMA_LOG_COLORS": "0"})
        ende = time.monotonic() + timeout
        while True:
            pid, status, ru = os.wait4(p.pid, os.WNOHANG)
            if pid:
                break
            if time.monotonic() > ende:
                p.kill()
                pid, status, ru = os.wait4(p.pid, 0)
                break
            time.sleep(0.2)
        p.returncode = os.waitstatus_to_exitcode(status)
        fo.seek(0)
        fe.seek(0)
        return p.returncode, fo.read().decode("utf-8", "replace"), fe.read().decode("utf-8", "replace"), ru.ru_maxrss


def frage_modell(a, bild: Path) -> dict:
    with tempfile.TemporaryDirectory(prefix="vlm-") as tmp:
        blind = Path(tmp) / f"{secrets.token_hex(8)}.png"
        shutil.copyfile(bild, blind)
        cmd = [a.cli, "-m", a.lm, "--mmproj", a.mmproj, "--image", str(blind), "-p", a.frage,
               "-n", str(a.max_token), "--temp", "0", "-t", str(a.threads), "-ngl", str(a.ngl), "--no-warmup"]
        if a.ctx:
            cmd += ["-c", str(a.ctx)]
        if a.trocken:
            return {"befehl": " ".join(cmd[:2] + ["…"]), "antwort": None, "zahl": None, "sekunden": 0.0, "rss_mb": None}
        t0 = time.monotonic()
        rueck, stdout, stderr, rss_kb = starte(cmd, a.timeout)
        dauer = time.monotonic() - t0
        antwort = stdout.strip()
        # Kodierzeit des Bildes aus dem Protokoll (llama.cpp schreibt «image slice encoded in … ms»)
        enc = [float(x) for x in re.findall(r"encoded in\s+([\d.]+)\s*ms", stderr)]
        return {"antwort": antwort[-400:], "zahl": erste_zahl(antwort), "sekunden": round(dauer, 2),
                "bild_kodierung_ms": round(sum(enc), 1) if enc else None,
                "rss_mb": round(rss_kb / 1024, 1), "rueckgabe": rueck,
                "fehler": None if rueck == 0 else stderr.strip()[-300:]}


def annotation(a, kennung: str, sha: str, bild: Path, ergebnis: dict, darst: str, variante: str) -> dict:
    jetzt = datetime.now(timezone.utc).isoformat(timespec="seconds")
    herkunft = {
        "art": "ki_visuell_geprueft",
        "quelle": f"lokales VLM {a.repo} ({Path(a.lm).name})",
        "verfahren": f"Kontaktbogen aus Körperpunkten (abstrahiert, {variante}/{darst}); Blindfrage Wiederholungszahl; Temperatur 0",
        "version": f"llama.cpp {a.llama_commit}",
        "system": f"ort={a.ort}; threads={a.threads}; ngl={a.ngl}",
        "erstellt": jetzt,
    }
    return {
        "format": "kydon.annotation.v1",
        "video": {"datensatz": a.datensatz, "sha256": sha},
        "herkunft": herkunft,
        "wiederholungen": {"vollstaendig": ergebnis["zahl"], "teil": None, "konfidenz": None, "herkunft": herkunft},
        "ereignisse": [],
        "labels": [
            {"schluessel": "ort", "wert": a.ort},
            {"schluessel": "darstellung", "wert": f"{variante}/{darst}"},
            {"schluessel": "abstrakt_kennung", "wert": kennung},
        ],
    }


def original_pakete(a, eingabe: Path) -> int:
    """Blinde Bildpakete aus Originalaufnahmen (von R13-V erzeugt, Zufallsnamen). Nur nach Freigabe, nur lokal."""
    aus = Path(a.aus)
    aus.mkdir(parents=True, exist_ok=True)
    roh = aus / "rohantworten.jsonl"
    n = 0
    for bild in sorted(p for p in eingabe.iterdir() if p.suffix.lower() in (".png", ".jpg", ".jpeg")):
        erg = frage_modell(a, bild)
        with open(roh, "a", encoding="utf-8") as f:
            f.write(json.dumps({"paket": bild.stem, "darstellung": "original", "modell": Path(a.lm).name, "ort": a.ort, **erg}, ensure_ascii=False) + "\n")
        ann = annotation(a, bild.stem, sha256_datei(bild), bild, erg, "original_bildpaket", "original")
        (aus / f"{bild.stem}.{Path(a.lm).stem}.ki.json").write_text(json.dumps(ann, ensure_ascii=False, indent=1), encoding="utf-8")
        n += 1
    print(json.dumps({"pakete": n, "rohantworten": str(roh)}))
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--cli", required=True)
    ap.add_argument("--lm", required=True)
    ap.add_argument("--mmproj", required=True)
    ap.add_argument("--repo", default="unbekannt")
    ap.add_argument("--llama-commit", default="unbekannt")
    ap.add_argument("--eingabe", required=True, help="Ausgabeordner von abstrahiere.py")
    ap.add_argument("--aus", required=True)
    ap.add_argument("--ort", required=True, choices=ORTE)
    ap.add_argument("--datensatz", default="unbekannt")
    ap.add_argument("--darstellung", default="kontakt_2d", choices=["kontakt_2d", "kontakt_koerper", "kontakt_3d", "stroboskop"])
    ap.add_argument("--variante", default="normalisiert", choices=["normalisiert", "erhalten"])
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--ngl", type=int, default=0)
    ap.add_argument("--ctx", type=int, default=0)
    ap.add_argument("--max-token", type=int, default=12)
    ap.add_argument("--timeout", type=int, default=1800)
    ap.add_argument("--frage", default=FRAGE)
    ap.add_argument("--laeufe", type=int, default=1, help="Wiederholte Läufe (prüft nur Determinismus, keine Unabhängigkeit)")
    ap.add_argument("--original-freigabe", action="store_true")
    ap.add_argument("--trocken", action="store_true")
    a = ap.parse_args(argv)

    eingabe = Path(a.eingabe)
    if a.original_freigabe:
        frei = Path(os.environ.get("KYDON_DATEN", str(Path.home() / "kydon-daten"))) / "_freigabe-original.txt"
        if not frei.exists() or frei.read_text(encoding="utf-8").strip().splitlines()[:1] != ["zulaessig"]:
            print("Abgebrochen: Originalbilder nur mit Betreiberfreigabe (_freigabe-original.txt, erste Zeile: zulaessig).", file=sys.stderr)
            return 3
        return original_pakete(a, eingabe)

    zuordnung = {}
    zdatei = eingabe / "_zuordnung.lokal.jsonl"
    if zdatei.exists():
        for z in zdatei.read_text(encoding="utf-8").splitlines():
            if z.strip():
                d = json.loads(z)
                zuordnung[d["kennung"]] = d
    aus = Path(a.aus)
    aus.mkdir(parents=True, exist_ok=True)
    roh = aus / "rohantworten.jsonl"
    n = 0
    for ordner in sorted(p for p in eingabe.iterdir() if p.is_dir() and not p.name.startswith("_")):
        bild = ordner / a.variante / f"{a.darstellung}.png"
        if not bild.exists():
            continue
        for lauf in range(a.laeufe):
            erg = frage_modell(a, bild)
            # 1. Rohantwort zuerst sichern (vor jedem Vergleich)
            with open(roh, "a", encoding="utf-8") as f:
                f.write(json.dumps({"kennung": ordner.name, "lauf": lauf, "darstellung": f"{a.variante}/{a.darstellung}", "modell": Path(a.lm).name, "ort": a.ort, **erg}, ensure_ascii=False) + "\n")
        # 2. Annotation (Videobezug erst jetzt aus der lokalen Zuordnung)
        quelle = zuordnung.get(ordner.name, {}).get("quelle")
        stamm = Path(quelle).stem if quelle else ""
        sha = stamm if re.fullmatch(r"[0-9a-f]{64}", stamm) else sha256_datei(Path(quelle) if quelle and Path(quelle).exists() else bild)
        ann = annotation(a, ordner.name, sha, bild, erg, a.darstellung, a.variante)
        (aus / f"{ordner.name}.{Path(a.lm).stem}.ki.json").write_text(json.dumps(ann, ensure_ascii=False, indent=1), encoding="utf-8")
        n += 1
        print(f"{ordner.name}: {erg['zahl']} ({erg['sekunden']} s)", flush=True)
    print(json.dumps({"eingaben": n, "rohantworten": str(roh)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
