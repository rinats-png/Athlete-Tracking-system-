"""Vorhandener Referenzbestand (nur lesend): Recherchedateien, Referenzbasis, Quelleninventar."""
from __future__ import annotations

import json
import re

from . import konfig
from .quellen import doi_norm


def basis() -> list[dict]:
    """Zweitgelesene Referenzbasis aus dem Produktcode (je Zeile ein JSON-Objekt)."""
    for wurzel in (konfig.repo(), konfig.PRIVAT.parent / "wt" / "refbase"):
        f = wurzel / "src" / "data" / "referenceBase" / "entries.generated.ts"
        if f.exists():
            return [json.loads(z.strip().rstrip(",")) for z in f.read_text(encoding="utf-8").splitlines()
                    if z.startswith("  {")]
    return []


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
