"""Versionierte Integrationsfassungen KYDON-REFERENCES-JJJJ.MM samt Auswirkungsanalyse.

Fassungen sind unveränderlich. Das Produkt liest sie nicht; die Übernahme in die App
bleibt den bestehenden Freigaberegeln vorbehalten."""
from __future__ import annotations

import hashlib
import json
from datetime import date

from . import bestand, konfig
from .quellen import doi_norm

ALTER = (8, 12, 16, 19, 25, 35, 45, 55, 65, 75, 85)
STUFEN = (0.1, 0.3, 0.5, 0.7, 0.9)


def ordner():
    return konfig.daten() / "fassungen"


def aktuell() -> dict | None:
    f = ordner() / "AKTUELL"
    if not f.exists():
        return None
    v = ordner() / f.read_text().strip()
    return {n: json.loads((v / f"{n}.json").read_text(encoding="utf-8")) for n in ("manifest", "referenzen", "sperrliste")}


def _zeiger(version: str):
    ordner().mkdir(parents=True, exist_ok=True)
    (ordner() / "AKTUELL").write_text(version + "\n")


def _neue_version() -> str:
    stamm = f"KYDON-REFERENCES-{date.today():%Y.%m}"
    v, i = stamm, 1
    while (ordner() / v).exists():
        i += 1
        v = f"{stamm}.{i}"
    return v


def schreibe(referenzen: list[dict], sperrliste: list[dict], grund: str, extra: dict | None = None) -> dict:
    alt = aktuell()
    version = _neue_version()
    auswirkung = auswirkungen(alt["referenzen"] if alt else referenzen, alt["sperrliste"] if alt else [], referenzen, sperrliste)
    gesperrt = {s["id"] for s in sperrliste}
    betroffen = [e for e in referenzen if e["id"] in gesperrt]
    if alt:
        vorher = {e["id"]: e for e in alt["referenzen"]}
        betroffen += [e for e in referenzen if vorher.get(e["id"]) != e]
    manifest = {
        "version": version, "vorherige_version": alt["manifest"]["version"] if alt else None,
        "datum": date.today().isoformat(), "aenderungsgrund": grund,
        "quellen": sorted({e["quelle"].get("doi") or e["quelle"].get("url") or "?" for e in (betroffen or referenzen)}),
        "betroffene_tests": sorted({e["testSlug"] for e in betroffen}),
        "betroffene_referenzgruppen": sorted({e["gruppe"]["id"] for e in betroffen}),
        "pruefergebnisse": (extra or {}).get("pruefergebnisse", {}),
        "auswirkungen": auswirkung,
        "ruecknahme": f"python -m kydon_lauf zuruecksetzen {alt['manifest']['version']}" if alt else "Grundfassung",
        "pruefsumme": hashlib.sha256(json.dumps([referenzen, sperrliste], sort_keys=True).encode()).hexdigest(),
    }
    ziel = ordner() / version
    ziel.mkdir(parents=True)
    for n, d in (("manifest", manifest), ("referenzen", referenzen), ("sperrliste", sperrliste)):
        (ziel / f"{n}.json").write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    _zeiger(version)
    return manifest


def sicherstellen() -> dict:
    """Grundfassung aus der Referenzbasis anlegen; ändert sich die Basis, entsteht eine neue Fassung."""
    basis = bestand.basis()
    if not basis:
        raise RuntimeError("Referenzbasis nicht gefunden (KYDON_REPO prüfen)")
    alt = aktuell()
    if alt is None:
        schreibe(basis, [], "Grundfassung aus src/data/referenceBase")
    else:
        vorher = {e["id"]: e for e in alt["referenzen"]}
        neu = [e for e in basis if e["id"] not in vorher]
        geaendert = [e for e in basis if e["id"] in vorher and _mit_kennungen(e, vorher[e["id"]]) != vorher[e["id"]]]
        if neu or geaendert:
            zusammen = vorher | {e["id"]: _mit_kennungen(e, vorher.get(e["id"])) for e in basis}
            schreibe(list(zusammen.values()), alt["sperrliste"],
                     f"Referenzbasis geändert ({len(neu)} neu, {len(geaendert)} geänderte Einträge)")
    return aktuell()


def _mit_kennungen(e: dict, alt: dict | None) -> dict:
    """Von der Fassung ergänzte PMID/PMCID bleiben erhalten, wenn die Basis sie nicht führt."""
    q = dict(e["quelle"])
    for n in ("pmid", "pmcid"):
        if alt and not q.get(n) and alt["quelle"].get(n):
            q[n] = alt["quelle"][n]
    return {**e, "quelle": q}


def sperren(dois: set[str], grund: str) -> dict | None:
    """Kategorie C: alle Einträge mit diesen Quellen in einer neuen Fassung sperren."""
    f = sicherstellen()
    schon = {s["id"] for s in f["sperrliste"]}
    neu = [{"id": e["id"], "doi": doi_norm(e["quelle"].get("doi")), "grund": grund, "seit": date.today().isoformat()}
           for e in f["referenzen"] if doi_norm(e["quelle"].get("doi")) in dois and e["id"] not in schon]
    if not neu:
        return None
    return schreibe(f["referenzen"], f["sperrliste"] + neu, f"Sperre: {grund}")


def zuruecksetzen(version: str):
    if not (ordner() / version / "manifest.json").exists():
        raise SystemExit(f"Fassung {version} gibt es nicht")
    _zeiger(version)


# ---------------------------------------------------------------- Auswirkungsanalyse
def _passt(e, alter, geschlecht, niveau) -> bool:
    a = e["alter"]
    if e["geschlecht"] not in (geschlecht, "all"):
        return False
    if a.get("art") == "stuetzstelle":
        if abs(alter - a["min"]) > 2.5:
            return False
    elif not (a["min"] or 0) <= alter <= (a["max"] if a["max"] is not None else 200):
        return False
    return niveau == "athlet" or e["gruppe"]["kohorte"] != "athlete"


def _bewerte(e, wert) -> str:
    s = e["statistik"]
    if s["art"] == "stufen":
        gerundet = round(wert / s["rundung"]) * s["rundung"]
        return next(x["stufe"] for x in s["stufen"] if x["bis"] is None or gerundet <= x["bis"] + 1e-9)
    if s["art"] == "kennwerte":  # nur Lage zum Mittel: aus Mittelwert und SD werden keine Perzentile gerechnet
        mitte = s["median"] if s["mittelwert"] is None else s["mittelwert"]
        return "ab Mittelwert" if wert >= mitte else "unter Mittelwert"
    besser = e["richtung"] == "higher_is_better"
    erreicht = [p["p"] for p in s["werte"] if (wert >= p["wert"] if besser else wert <= p["wert"])]
    return f"P{max(erreicht):g}" if erreicht else "unter kleinstem Perzentil"


def _zahlen(s) -> list[float]:
    if s["art"] == "perzentile":
        return [p["wert"] for p in s["werte"]]
    if s["art"] == "kennwerte":
        mitte = s["median"] if s["mittelwert"] is None else s["mittelwert"]
        return [mitte, mitte - (s["sd"] or 0), mitte + (s["sd"] or 0)]
    return [x["bis"] for x in s["stufen"] if x["bis"] is not None]


def auswirkungen(alt: list, alt_sperre: list, neu: list, neu_sperre: list) -> dict:
    """Synthetische Personen (Alter × Geschlecht × Niveau × Leistung). Keine echten Nutzerdaten.
    Nachbildung der Zuordnungsregeln, nicht die Auswahlfunktion der App."""
    def nutzbar(liste, sperre):
        weg = {s["id"] for s in sperre}
        return [e for e in liste if e["id"] not in weg]

    a, n = nutzbar(alt, alt_sperre), nutzbar(neu, neu_sperre)
    bereiche: dict[tuple, list] = {}
    for e in alt + neu:
        bereiche.setdefault((e["testSlug"], e["metricKey"]), []).extend(_zahlen(e["statistik"]))
    geprueft = geaendert = 0
    gruende: dict[str, int] = {}
    for (test, metrik), zahlen in bereiche.items():
        werte = [min(zahlen) + q * (max(zahlen) - min(zahlen)) for q in STUFEN]
        ea = [e for e in a if (e["testSlug"], e["metricKey"]) == (test, metrik)]
        en = [e for e in n if (e["testSlug"], e["metricKey"]) == (test, metrik)]
        for alter in ALTER:
            for g in ("male", "female"):
                for niveau in ("freizeit", "athlet"):
                    pa = [e for e in ea if _passt(e, alter, g, niveau)]
                    pn = [e for e in en if _passt(e, alter, g, niveau)]
                    for w in werte:
                        va = {e["gruppe"]["id"] + str(e["alter"]["min"]): _bewerte(e, w) for e in pa}
                        vn = {e["gruppe"]["id"] + str(e["alter"]["min"]): _bewerte(e, w) for e in pn}
                        geprueft += 1
                        if va != vn:
                            geaendert += 1
                            grund = ("Vergleich entfällt" if not vn else "Vergleich neu" if not va else "Einordnung geändert") + f" ({test})"
                            gruende[grund] = gruende.get(grund, 0) + 1
    return {"synthetische_faelle": geprueft, "geaenderte_bewertungen": geaendert, "gruende": gruende}
