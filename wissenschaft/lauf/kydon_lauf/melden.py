"""Benachrichtigungen. Vorhanden ist kein aus Skripten nutzbarer Smartphone-Push:
Ablage in daten/benachrichtigungen/ + Journal; optional eigener Befehl aus quellen.toml."""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys

from . import konfig
from .db import jetzt


def ordner():
    return konfig.daten() / "benachrichtigungen"


def melde(art: str, text: str) -> dict:
    ordner().mkdir(parents=True, exist_ok=True)
    f = ordner() / f"{art}-{hashlib.sha256(text.encode()).hexdigest()[:12]}.json"
    if f.exists():
        return json.loads(f.read_text(encoding="utf-8"))
    m = {"art": art, "text": text, "erstellt": jetzt(), "zugestellt": False, "weg": "nur abgelegt (kein Push-Kanal)"}
    befehl = konfig.quellen().get("benachrichtigung", {}).get("befehl") or []
    if befehl:
        try:
            r = subprocess.run([*befehl, text], timeout=60, capture_output=True)
            m["weg"] = f"Befehl {befehl[0]}: Rückgabe {r.returncode}"
            m["zugestellt"] = r.returncode == 0
        except (OSError, subprocess.SubprocessError) as e:
            m["weg"] = f"Befehl fehlgeschlagen: {e}"
    f.write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"KYDON-MELDUNG [{art}] {text} ({m['weg']})", file=sys.stderr)
    return m


def offene() -> list[tuple]:
    if not ordner().exists():
        return []
    alle = [(f, json.loads(f.read_text(encoding="utf-8"))) for f in sorted(ordner().glob("*.json"))]
    return [(f, m) for f, m in alle if not m["zugestellt"]]
