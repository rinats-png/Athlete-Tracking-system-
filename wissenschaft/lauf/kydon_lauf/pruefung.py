"""Deterministische Validierung von Referenzdaten (Schema, Plausibilität, Zweitextraktion)."""
from __future__ import annotations

import json
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .quellen import RETRAKTION, doi_norm


class Quelle(BaseModel):
    model_config = ConfigDict(extra="allow")
    titel: str = Field(min_length=5)
    jahr: int = Field(ge=1950, le=2100)
    tabelle: str = Field(min_length=1)
    doi: str | None = None
    pmid: str | None = None
    url: str | None = None


class Eintrag(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str = Field(pattern=r"^[A-Za-z0-9_+.-]+$")
    test: str = Field(min_length=1)
    kennzahl: str = Field(min_length=1)
    einheit: str = Field(min_length=1)
    richtung: Literal["higher_is_better", "lower_is_better", "neutral"]
    geschlecht: Literal["male", "female", "all"]
    alter: str = Field(min_length=1)
    n: int | str | None
    statistik: str = Field(min_length=1)
    werte: dict | list
    nutzung: str = Field(min_length=1)
    quelle: Quelle


# Plausible Bereiche je Kennzahl (Einheit, min, max).
BEREICHE = {"gripKg": ("kg", 1, 120), "jumpHeightCm": ("cm", 2, 90), "distanceM": ("m", 500, 4500),
            "vo2max_ml_kg_min": (None, 8, 97), "sjft_index": (None, 5, 40), "totalThrows": (None, 1, 80)}
FREI = re.compile(r"cc[ -]?by(?!.*(nc|nd))|cc0|public domain|gemeinfrei", re.I)


def lizenz_frei(text: str) -> bool:
    return bool(FREI.search(text or "")) and not re.search(r"\bNC\b|-NC|nicht.kommerz|ungekl", text or "", re.I)


def pruefe_eintrag(roh: dict, db=None) -> list[str]:
    try:
        e = Eintrag.model_validate(roh)
    except ValidationError as f:
        return [f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in f.errors()]
    fehler = []
    q = e.quelle
    if not (q.doi or q.pmid or q.url):
        fehler.append("Quelle ohne DOI, PMID und URL")
    if q.doi and not doi_norm(q.doi):
        fehler.append(f"DOI ungültig: {q.doi}")
    if db is not None and doi_norm(q.doi) and RETRAKTION in db.flags(doi_norm(q.doi)):
        fehler.append("Quelle ist zurückgezogen")
    if e.n is None:
        fehler.append("n fehlt (statistische Grundlage unvollständig)")
    elif str(e.n).isdigit() and int(e.n) <= 0:
        fehler.append("n nicht positiv")
    zahlen = re.findall(r"\d+", e.alter)
    if any(110 < int(z) != 999 for z in zahlen):          # 999 = nach oben offen
        fehler.append(f"unmögliches Alter: {e.alter}")
    werte = e.werte if isinstance(e.werte, dict) else {}
    perz = sorted((float(k[1:]), v) for k, v in werte.items() if re.fullmatch(r"p\d+(\.\d+)?", k) and isinstance(v, (int, float)))
    if perz:
        if not re.search(r"perzentil|zentil|percentile|quantil|median|\bP\d{1,2}\b", e.statistik, re.I):
            fehler.append("Perzentile ohne Perzentilangabe in der Statistik (mögliche Ableitung aus Mittel/SD)")
        folge = [v for _, v in perz]
        auf = all(a <= b for a, b in zip(folge, folge[1:]))
        ab = all(a >= b for a, b in zip(folge, folge[1:]))
        if not (auf or (ab and e.richtung == "lower_is_better")):
            fehler.append("Perzentile nicht monoton")
    if isinstance(werte.get("sd"), (int, float)) and werte["sd"] <= 0:
        fehler.append("SD nicht positiv")
    if e.kennzahl in BEREICHE:
        einheit, lo, hi = BEREICHE[e.kennzahl]
        if einheit and e.einheit != einheit:
            fehler.append(f"Einheit «{e.einheit}», erwartet «{einheit}»")
        for k, v in werte.items():
            if k != "sd" and re.fullmatch(r"p[\d.]+|mean|median", k) and isinstance(v, (int, float)) and not lo <= v <= hi:
                fehler.append(f"Wert {k}={v} ausserhalb {lo}–{hi}")
    return fehler


def pruefe_liste(liste: list[dict], db=None) -> dict[str, list[str]]:
    befunde, ids = {}, set()
    for i, roh in enumerate(liste):
        kennung = str(roh.get("id") or f"#{i}") if isinstance(roh, dict) else f"#{i}"
        f = pruefe_eintrag(roh, db) if isinstance(roh, dict) else ["kein Objekt"]
        if kennung in ids:
            f = f + ["doppelte ID"]
        ids.add(kennung)
        if f:
            befunde[kennung] = f
    return befunde


ZAHLFELDER = ("test", "kennzahl", "einheit", "geschlecht", "alter", "werte")


def vergleiche_zweitextraktion(a: dict, b: dict) -> list[str]:
    ab = [n for n in ZAHLFELDER if a.get(n) != b.get(n)]
    if str(a.get("n")) != str(b.get("n")):
        ab.append("n")
    return ab


def einordnen(a: dict, b: dict | None, basis: list[dict], db=None) -> tuple[str, str]:
    """Kategorie A–D (Auftrag §6). Rückgabe (Kategorie oder 'abgelehnt', Begründung)."""
    q = a.get("quelle") or {}
    doi = doi_norm(q.get("doi"))
    if db is not None and doi and RETRAKTION in db.flags(doi):
        return "C", "Quelle zurückgezogen"
    fehler = pruefe_eintrag(a, db)
    if fehler:
        return "abgelehnt", "; ".join(fehler)
    if not lizenz_frei(a["nutzung"]):
        return "D", "Nutzungsstatus nicht frei bzw. ungeklärt"
    if b is None:
        return "D", "unabhängige Zweitextraktion fehlt"
    ab = vergleiche_zweitextraktion(a, b)
    if ab:
        return "abgelehnt", "Zweitextraktion weicht ab: " + ", ".join(ab)
    gleiche = [e for e in basis if e["testSlug"] == a["test"] and e["metricKey"] == a["kennzahl"]]
    if not gleiche:
        return "B", "neue Bewertungsmethode (Test/Kennzahl noch ohne freigegebene Referenz)"
    m = re.findall(r"\d+", a["alter"])
    lo = int(m[0]) if m else 0
    hi = int(m[1]) if len(m) > 1 else (110 if "+" in a["alter"] else lo)
    for e in gleiche:
        if e["geschlecht"] in (a["geschlecht"], "all") and lo <= (e["alter"]["max"] or 110) and hi >= (e["alter"]["min"] or 0):
            return "B", f"überschneidet bestehende Referenz {e['id']} (Austausch nur nach fachlicher Entscheidung)"
    return "A", "neue Gruppe in freigegebener Methode, zwei übereinstimmende Extraktionen, freie Lizenz"


def lade_json(pfad) -> list:
    d = json.loads(open(pfad, encoding="utf-8").read())
    return d if isinstance(d, list) else d.get("eintraege", [d])
