"""Baut den gesamten Auswertungsbestand von R13-X2: reale Clips, zusammengesetzte Folgen, synthetische
Folgen, reale fremde Bewegungen. Zusammengesetzte Folgen werden zusätzlich durch den produktiven Regelzähler
geschickt (Regelbrücke, Node), damit A auf identischen Daten vorliegt.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import numpy as np

from . import daten, kontrollen

BRUECKE = daten.AUSGABE / "regelbruecke.mjs"
SYNTH = daten.AUSGABE / "synth.json"


def _A_fuer(folgen: list, cache: Path, uebung: str = "kreuzheben", feld: str = "A") -> None:
    """Fehlende A-Ergebnisse (zusammengesetzte Folgen) über die Regelbrücke berechnen; Cache nach Id + Länge."""
    alt = json.loads(cache.read_text()) if cache.exists() else {}
    offen = [f for f in folgen if getattr(f, feld, None) is None and f"{f.id}|{len(f.t)}" not in alt]
    if offen:
        ein = []
        for f in offen:
            bilder = []
            for t, lm in zip(f.t, f.lm):
                bilder.append({"t": round(float(t), 4), "lm": None if np.isnan(lm[0, 0]) else np.round(lm[:, :4], 5).tolist()})
            ein.append({"id": f"{f.id}|{len(f.t)}", "aspect": f.aspect, "bilder": bilder})
        tmp_ein = daten.AUSGABE / "_bruecke_ein.json"
        tmp_aus = daten.AUSGABE / "_bruecke_aus.json"
        tmp_ein.write_text(json.dumps(ein))
        subprocess.run(["nice", "node", str(BRUECKE), "zaehle", str(tmp_ein), str(tmp_aus), uebung], check=True)
        for r in json.loads(tmp_aus.read_text()):
            alt[r["id"]] = r
        cache.write_text(json.dumps(alt))
        tmp_ein.unlink(missing_ok=True)
        tmp_aus.unlink(missing_ok=True)
    for f in folgen:
        if getattr(f, feld, None) is None:
            r = alt.get(f"{f.id}|{len(f.t)}")
            if r:
                setattr(f, feld, {"anzahl": r["anzahl"], "wdh": r["wdh"], "ms": r.get("ms")})


def lade(mit_c: bool = True, mit_synth: bool = True, endtest: bool = False) -> dict:
    clips, fehlend = daten.lade_alle(endtest)
    real = [kontrollen.aus_clip(c) for c in clips]
    zus = kontrollen.zusammengesetzt(clips)
    _A_fuer(zus, daten.AUSGABE / "A-zusammengesetzt.json")
    syn = [kontrollen.aus_synth(e) for e in json.loads(SYNTH.read_text())] if mit_synth and SYNTH.exists() else []
    fremd = kontrollen.fremd_kniebeugen() if mit_c else []
    if mit_c:
        fremd += kontrollen.fremd_mocap()
    if fremd:
        _A_fuer(fremd, daten.AUSGABE / "A-fremd-real.json")
    return {"real": real, "zusammengesetzt": zus, "synthetisch": syn, "fremd_real": fremd, "fehlend": fehlend,
            "clips": clips}
