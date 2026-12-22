"""Vorhandener Referenzbestand (nur lesend): Recherchedateien, Referenzbasis, Quelleninventar."""
from __future__ import annotations

import copy
import json
import re
import subprocess

from . import konfig
from .quellen import doi_norm


_GELESEN: dict[tuple, list[dict]] = {}

_LESER = """const aus = [];
for (const u of process.argv.slice(1)) aus.push(...Object.values(await import(u)).filter(Array.isArray).flat());
console.log(JSON.stringify(aus));"""


def basis() -> list[dict]:
    """Referenzbasis aus dem Produktcode: zweitgelesene und Forschungseinträge.

    Gelesen über die Module selbst, nicht über ihren Text: Deren Schreibweise ändert sich (Startpaket).
    Lässt sich eine vorhandene Datei nicht lesen, bricht der Lauf ab. Eine leere Basis hiesse:
    keine Quelle überwacht, keine Rücknahme bemerkt.
    """
    for wurzel in (konfig.repo(), konfig.PRIVAT.parent / "wt" / "refbase"):
        ordner = wurzel / "src" / "data" / "referenceBase"
        dateien = [f for n in ("entries", "forschung") if (f := ordner / f"{n}.generated.ts").exists()]
        if not dateien:
            continue
        schluessel = tuple((str(f), f.stat().st_mtime_ns, f.stat().st_size) for f in dateien)
        if schluessel not in _GELESEN:
            _GELESEN[schluessel] = _lies_module(dateien)
        return copy.deepcopy(_GELESEN[schluessel])
    return []


def _lies_module(dateien: list) -> list[dict]:
    from .ablauf import node_pfad  # hier, weil ablauf dieses Modul lädt

    node = node_pfad()
    if not node:
        raise RuntimeError("Referenzbasis nicht lesbar: node fehlt")
    r = subprocess.run([node, "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", _LESER, "--",
                        *(f.resolve().as_uri() for f in dateien)], capture_output=True, text=True, timeout=120)
    if r.returncode:
        raise RuntimeError(f"Referenzbasis nicht lesbar: {r.stderr.strip()[-300:]}")
    liste = json.loads(r.stdout)
    if not liste or len({e["id"] for e in liste}) != len(liste):
        raise RuntimeError("Referenzbasis leer oder mit doppelten Kennungen")
    return liste


def recherche() -> list[dict]:
    """Einträge im geprüften Format (geprueft.json). Nur dieses Format wird schemavalidiert."""
    liste = []
    dateien = [konfig.PRIVAT / "referenzen" / "geprueft.json", konfig.PRIVAT / "referenzen" / "prio2" / "geprueft.json"]
    for f in dateien:
        if not f.exists():
            continue
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            continue
        teil = d if isinstance(d, list) else d.get("eintraege", d.get("referenzen", []))
        liste += [e for e in teil if isinstance(e, dict)]
    return liste


def extrakte() -> list:
    """Extraktionsdateien anderer Arbeitsschritte: je Datei eigenes Format."""
    return sorted((konfig.WURZEL.parent / "extrakte").glob("*.json"))


BEOBACHTET = "zweitrecherche"


def nur_beobachtet(v: dict) -> bool:
    return v["verwendet_in"] == {BEOBACHTET}


DOI_IM_TEXT = r"10\.\d{4,9}/[^\s;,\"'<>\\]+"


def ueberwachte_quellen() -> dict[str, dict]:
    """Alle DOI/PMID, auf die sich der Bestand stützt: {schluessel: {doi, pmid, verwendet_in}}."""
    aus: dict[str, dict] = {}

    def merke(doi, pmid, wo):
        doi = doi_norm(doi)
        k = doi or (f"pmid:{pmid}" if pmid else None)
        if k not in aus and not doi:          # gleiche PMID schon unter ihrer DOI geführt
            k = next((n for n, e in aus.items() if pmid and e["pmid"] == str(pmid)), k)
        if k:
            e = aus.setdefault(k, {"doi": doi, "pmid": None, "verwendet_in": set()})
            e["pmid"] = e["pmid"] or (str(pmid) if pmid else None)
            e["verwendet_in"].add(wo)

    for e in basis():
        merke(e["quelle"].get("doi"), e["quelle"].get("pmid"), "referenzbasis")
    for e in recherche():
        q = e.get("quelle") if isinstance(e.get("quelle"), dict) else {}
        merke(q.get("doi"), q.get("pmid"), "recherche")
    for f in extrakte():
        for d in re.findall(DOI_IM_TEXT, f.read_text(encoding="utf-8", errors="replace").replace("\\/", "/")):
            merke(d.rstrip(".)]|"), None, "extrakte")
    f = konfig.PRIVAT / "QUELLEN.csv"
    if f.exists():
        text = f.read_text(encoding="utf-8", errors="replace")
        for d in re.findall(DOI_IM_TEXT, text):
            merke(d.rstrip(".)]"), None, "inventar")
        for p in re.findall(r"PMID:?\s*(\d{6,9})", text):
            merke(None, p, "inventar")
    # Zweitrecherche: beobachtet, aber nicht geprüft (eigene Herkunft, kein Bestand).
    for e in konfig.beobachtet()["publikationen"]:
        merke(e.get("doi"), e.get("pmid"), BEOBACHTET)
    return aus
