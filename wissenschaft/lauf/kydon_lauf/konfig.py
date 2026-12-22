"""Zentrale Konfiguration: Pfade und Datenquellen. Alle Pfade per Umgebung umlenkbar."""
from __future__ import annotations

import json
import os
import re
import tomllib
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent          # .../privat/forschung/lauf
PRIVAT = Path(os.environ.get("KYDON_PRIVAT", WURZEL.parent.parent))


def _pfad(name: str, standard: Path) -> Path:
    return Path(os.environ.get(name) or standard)


def daten() -> Path:
    return _pfad("KYDON_FORSCHUNG_DATEN", WURZEL / "daten")


def cache() -> Path:
    # REGELN.md: Cache liegt unter forschung/cache/. Bei umgelenkten Daten eigener Cache.
    if os.environ.get("KYDON_FORSCHUNG_DATEN"):
        return daten() / "cache"
    return WURZEL.parent / "cache" / "lauf"


def suchprotokoll() -> Path:
    if os.environ.get("KYDON_FORSCHUNG_DATEN"):
        return daten() / "SUCHPROTOKOLL.csv"
    return WURZEL.parent / "out" / "SUCHPROTOKOLL.csv"


def repo() -> Path:
    """Produkt-Repo. Liegt das Programm im Repo selbst (wissenschaft/lauf), ist es das Standardziel;
    sonst gilt der frühere lokale Aufbau (privat/forschung/lauf neben repo/)."""
    selbst = WURZEL.parent.parent
    return _pfad("KYDON_REPO", selbst if (selbst / "src" / "data" / "referenceBase").is_dir() else PRIVAT.parent / "repo")


def quellen() -> dict:
    with open(WURZEL / "config" / "quellen.toml", "rb") as f:
        return tomllib.load(f)


def beobachtet() -> dict:
    """Aus der Zweitrecherche übernommene Kennungen: beobachtet, nicht geprüft."""
    f = WURZEL / "config" / "beobachtet.json"
    d = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    return {"publikationen": d.get("publikationen", []), "datensaetze": d.get("datensaetze", [])}


def katalog() -> dict:
    f = WURZEL / "config" / "katalog.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"tests": [], "disziplinen": []}


FUELLWOERTER = {"test", "max", "maximum", "maximal", "and", "of", "the", "with", "for", "in", "on", "a", "to", "time", "trial", "athletes"}


def begriff_aus_namen(name: str) -> str:
    """«Repeated sprint, bike» -> «repeated + sprint + bike»: alle Wörter verlangt, nicht die Wortfolge.
    Zahl und Einheit bleiben zusammen («10 km»)."""
    s = _suchname(name).lower().replace("×", "x")
    s = re.sub(r"(\d+(?:\.\d+)?)[ -]?(km|m|s|min|rm)\b", r"\1_\2", s)
    woerter = []
    for w in re.split(r"[\s,:;+&]+", s):
        w = w.strip(".-–")
        if len(w) > 4 and w.endswith("s") and not w.endswith("ss"):
            w = w[:-1]
        if len(w) > 1 and w not in FUELLWOERTER and w not in woerter:
            woerter.append(w.replace("_", " "))
    return " + ".join(woerter) or _suchname(name).lower()


def passt(text: str, muss: list[str]) -> bool:
    """Eine Alternative genügt; innerhalb «a + b» müssen alle Teile vorkommen."""
    return any(all(teil in text for teil in m.split(" + ")) for m in muss)


def bereiche() -> list[dict]:
    """Handgeschriebene Suchstrategien plus je eine erzeugte Strategie für jeden
    nicht abgedeckten Test und jede Sportart. So wird nichts stillschweigend ausgelassen."""
    with open(WURZEL / "config" / "bereiche.toml", "rb") as f:
        hand = tomllib.load(f)
    normbezug = hand["kontext"]["norm"]
    liste = [dict(b, hand=True) for b in hand["bereich"]]
    abgedeckt = {s for b in liste for s in b.get("tests", [])}
    for b in liste:
        b.setdefault("kontext", normbezug)
        b.setdefault("muss", [x.lower() for x in b["begriffe"]])
    kat = katalog()
    for t in kat["tests"]:
        if t["slug"] in abgedeckt:
            continue
        name = begriff_aus_namen(t["name_en"])
        liste.append({"id": "test_" + t["slug"], "titel": t["name_de"], "tests": [t["slug"]],
                      "begriffe": [name], "kontext": normbezug, "muss": [name], "hand": False})
    for d in kat["disziplinen"]:
        name = begriff_aus_namen(d["name_en"])
        liste.append({"id": "sport_" + d["id"], "titel": "Sportart " + d["name_de"], "tests": [],
                      "begriffe": [name], "kontext": normbezug, "muss": [name], "hand": False})
    return liste


def _suchname(name: str) -> str:
    return " ".join(name.split("(")[0].replace('"', " ").replace("/", " ").split())
