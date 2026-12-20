#!/usr/bin/env python3
"""R13-L: Gespeicherte VLM-Rohantworten nachträglich mit der Wahrheit vergleichen (nur synthetische Daten).

  python vlm_auswertung.py --roh <aus>/rohantworten.jsonl --eingabe <abstrakt-Ordner> [--json ziel.json]

Läuft erst nach dem Modelllauf (Blindprinzip): die Wahrheit kommt aus den
`*.wahrheit.json` der synthetischen Aufnahmen, gefunden über `_zuordnung.lokal.jsonl`.
Vergleich immer auch gegen triviale Baselines (konstant 0, konstant 1, häufigste
Wahrheit), damit kein Verfahren durch eine konstante Ausgabe gut aussieht.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--roh", required=True)
    ap.add_argument("--eingabe", required=True)
    ap.add_argument("--json")
    a = ap.parse_args()
    zuordnung = {}
    for z in (Path(a.eingabe) / "_zuordnung.lokal.jsonl").read_text().splitlines():
        if z.strip():
            d = json.loads(z)
            zuordnung[d["kennung"]] = d
    wahr = {}
    for k, d in zuordnung.items():
        w = Path(d["quelle"].replace(".punkte.json", ".wahrheit.json"))
        if d.get("synthetisch") and w.exists():
            wahr[k] = json.loads(w.read_text())["wiederholungenVollstaendig"]
    gruppen = defaultdict(list)
    for z in Path(a.roh).read_text().splitlines():
        if not z.strip():
            continue
        r = json.loads(z)
        if r.get("kennung") in wahr:
            gruppen[(r["modell"], r["darstellung"])].append(r)
    ergebnis = {}
    werte = list(wahr.values())
    haeufig = Counter(werte).most_common(1)[0][0] if werte else None
    for (modell, darst), rs in sorted(gruppen.items()):
        faelle = [{"wahr": wahr[r["kennung"]], "antwort": r["zahl"], "roh": r["antwort"][:60], "s": r["sekunden"], "rss_mb": r.get("rss_mb")} for r in rs]
        n = len(faelle)

        def quote(f):
            return round(sum(f(x) == x["wahr"] for x in faelle) / n, 3)

        ergebnis[f"{modell} · {darst}"] = {
            "n": n,
            "exakt": quote(lambda x: x["antwort"]),
            "mae": round(sum(abs((x["antwort"] if x["antwort"] is not None else 0) - x["wahr"]) for x in faelle) / n, 2),
            "ohne_zahl": sum(x["antwort"] is None for x in faelle),
            "baseline_konstant_0": quote(lambda x: 0),
            "baseline_konstant_1": quote(lambda x: 1),
            "baseline_haeufigste": quote(lambda x: haeufig),
            "sekunden_median": sorted(x["s"] for x in faelle)[n // 2],
            "rss_mb_max": max((x["rss_mb"] or 0) for x in faelle),
            "faelle": faelle,
        }
    text = json.dumps(ergebnis, ensure_ascii=False, indent=1)
    if a.json:
        Path(a.json).write_text(text)
    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
