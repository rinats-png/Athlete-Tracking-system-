"""Gemeinsamer Datenzugang für R13-X2 (neuronal, DTW, Fusion).

Liest NUR die Entwicklungsgruppe von MyDeadlift (131 Videos, Personen S01, S02, S03, S05, S06):
- Manifest von R13-P: /home/user/kydon-daten/_manifeste/mydeadlift.json
- Produktive KYDON-Ergebnisse von R13-P: /home/user/kydon-daten/_ergebnisse/mydeadlift/<sha256>.json
  (Punkte roh mit z, App-Sicht, Zählerzustände – Verfahren A)

SPERRE (R13.9): Einträge der Gruppe 'test' oder ohne bekannte Gruppe werden weder ausgewählt noch
geöffnet. Nur mit `endtest=True` (CLI `--endtest`, erst nach Freigabe durch den Koordinator) anders.

Die Kategorie (GB/LLK/PB) und die Person dienen nur der Gruppierung der Auswertung und der
Kreuzvalidierung, nie als Eingabe eines Verfahrens. Referenz der Zählung: genau 1 Wiederholung je Video
(Datensatzaufbau, keine Sensormessung).
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

DATEN = Path(os.environ.get("KYDON_DATEN", "/home/user/kydon-daten"))
MANIFEST = DATEN / "_manifeste" / "mydeadlift.json"
ERGEBNISSE = DATEN / "_ergebnisse" / "mydeadlift"
AUSGABE = DATEN / "_ergebnisse" / "r13-x2"
GESPERRT = {"test", "unbekannt"}
PERSONEN_ENTWICKLUNG = ("S01", "S02", "S03", "S05", "S06")


@dataclass
class Clip:
    """Ein reales MyDeadlift-Video der Entwicklungsgruppe, wie R13-P es durch den echten KYDON-Code geschickt hat."""

    id: str
    person: str
    kategorie: str  # nur Gruppierung, nie Eingabe
    t: np.ndarray  # [N] s
    lm: np.ndarray  # [N, 33, 5] x, y, z, Sichtbarkeit, Präsenz (NaN = keine Person)
    aspect: float
    referenz: int = 1
    A: dict = field(default_factory=dict)  # produktiver Regelzähler (R13-P)
    ms_je_bild: float | None = None


def eintraege(endtest: bool = False) -> list[dict]:
    m = json.loads(MANIFEST.read_text())
    aus = []
    for e in m["eintraege"]:
        gesperrt = e.get("gruppe", "unbekannt") in GESPERRT or e.get("gesperrt")
        if gesperrt and not endtest:
            continue
        if not e.get("sha256"):
            continue
        aus.append(e)
    if not endtest:
        assert all(e["person"] in PERSONEN_ENTWICKLUNG for e in aus), "Sperre verletzt"
    return aus


def _rep_zeiten(regel: dict) -> list[dict]:
    reps = (regel.get("summary") or {}).get("reps") or []
    return [{"startT": r.get("startT"), "turnT": r.get("turnT"), "endT": r.get("endT")} for r in reps]


def lade_clip(e: dict) -> Clip | None:
    datei = ERGEBNISSE / f"{e['sha256']}.json"
    if not datei.exists():
        return None
    d = json.loads(datei.read_text())
    if d.get("fehler") or not d.get("ergebnis"):
        return None
    erg = d["ergebnis"]
    bilder = [b for b in erg["bilder"] if not b.get("ausgelassen")]
    n = len(bilder)
    t = np.array([b["ms"] / 1000.0 for b in bilder], np.float64)
    lm = np.full((n, 33, 5), np.nan, np.float32)
    for i, b in enumerate(bilder):
        if b.get("raw"):
            r = np.asarray(b["raw"], np.float32)
            lm[i, :, : r.shape[1]] = r
            if r.shape[1] == 4:
                lm[i, :, 4] = 1.0
    aspect = float(next((b["aspect"] for b in bilder if b.get("aspect")), 480 / 848))
    A = {}
    for regel in erg["auswertung"]["regeln"]:
        rid = regel.get("regel") or (regel.get("summary") or {}).get("ruleId")
        A[rid] = {"anzahl": len((regel.get("summary") or {}).get("reps") or []), "wdh": _rep_zeiten(regel),
                  "verworfen": len((regel.get("summary") or {}).get("skipped") or [])}
    proc = erg.get("leistung", {}).get("procMs") or []
    return Clip(
        id=e["id"], person=e["person"], kategorie=(e.get("labels") or {}).get("kategorie") or "?",
        t=t, lm=lm, aspect=aspect, referenz=int((e.get("referenz") or {}).get("wiederholungen", 1)), A=A,
        ms_je_bild=float(np.mean(proc)) if proc else None,
    )


STAND = AUSGABE / "clipliste.json"


def lade_alle(endtest: bool = False) -> tuple[list[Clip], int]:
    """Alle vorhandenen Entwicklungs-Clips; zweiter Wert = Zahl der Einträge ohne R13-P-Ergebnis.

    Der Bestand wird beim ersten Lauf in `clipliste.json` eingefroren, damit alle Verfahren (A–E) auf
    identischen Folgen rechnen, auch wenn R13-P währenddessen weitere Ergebnisse schreibt. Neuer Stand:
    Datei löschen und alle Verfahren neu rechnen.
    """
    frei = set(json.loads(STAND.read_text())["ids"]) if STAND.exists() and not endtest else None
    clips, fehlend = [], 0
    for e in eintraege(endtest):
        if frei is not None and e["id"] not in frei:
            fehlend += 1
            continue
        c = lade_clip(e)
        if c is None:
            fehlend += 1
        else:
            clips.append(c)
    if frei is None and not endtest:
        schreibe_json(STAND, {"ids": sorted(c.id for c in clips), "anzahl": len(clips)})
    return clips, fehlend


def schreibe_json(pfad: Path, obj) -> None:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_text(json.dumps(obj, ensure_ascii=False, indent=1, default=_np))


def _np(o):
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.floating,)):
        return None if np.isnan(o) else float(o)
    if isinstance(o, np.ndarray):
        return o.tolist()
    raise TypeError(type(o))
