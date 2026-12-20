#!/usr/bin/env python3
"""R13-L: Abstrahierte Bewegungsdarstellung aus Körperpunkt-Dateien erzeugen.

  python abstrahiere.py --ausgabe /home/user/kydon-daten/_abstrakt/real <punktdateien…>
  python abstrahiere.py --ausgabe DIR --varianten normalisiert --darstellungen skelett2d,koerper DATEI

Eingabe: nur Punktdateien (JSON). Video- oder Bilddateien werden abgelehnt.
Ausgabe je Eingabe: <ausgabe>/<zufallskennung>/<variante>/… und manifest.json.
Die Zuordnung Zufallskennung → Quelldatei steht nur in <ausgabe>/_zuordnung.lokal.jsonl
(Pseudonymisierungsschlüssel; nie weitergeben, mit --ohne-zuordnung abschaltbar).

Reale Daten dürfen nicht in ein Git-Arbeitsverzeichnis geschrieben werden.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402

import punkte  # noqa: E402
import render  # noqa: E402
import skelett  # noqa: E402

VERSION = "r13-l.1"
DARSTELLUNGEN = ("skelett2d", "skelett3d", "koerper", "stroboskop", "winkel", "bewegung", "punkte", "einzelbilder")
STANDARD = ("skelett2d", "skelett3d", "koerper", "stroboskop", "winkel", "bewegung", "punkte")


def in_git(pfad: Path) -> bool:
    p = pfad.resolve()
    for q in [p, *p.parents]:
        if (q / ".git").exists():
            return True
    return False


def varianten(seq: punkte.Sequenz, welche: list[str]) -> dict[str, tuple[np.ndarray, np.ndarray | None]]:
    out = {}
    if "erhalten" in welche:
        out["erhalten"] = (seq.p2, seq.p3)
    if "normalisiert" in welche:
        p2 = skelett.normalisiere(seq.p2, "faktor")
        p3 = skelett.normalisiere(seq.p3, "fest") if seq.p3 is not None else None
        out["normalisiert"] = (p2, p3)
    return out


def verarbeite(seq: punkte.Sequenz, ziel: Path, welche: list[str], darst: list[str], kacheln: int, azimut: float) -> dict:
    ergebnis = {"kennung": seq.kennung, "varianten": {}}
    for name, (p2, p3) in varianten(seq, welche).items():
        o = ziel / seq.kennung / name
        o.mkdir(parents=True, exist_ok=True)
        info: dict = {"dateien": []}
        hoehe_ref = 1.0 if name == "normalisiert" else None
        if "skelett2d" in darst:
            info["skelett2d"] = render.kontaktbogen(p2, seq.t, seq.bildindex, "skelett", o / "kontakt_2d.png", kacheln)
            info["dateien"].append("kontakt_2d.png")
        if "skelett3d" in darst and p3 is not None and not np.isnan(p3).all():
            xy, tiefe = render.projiziere3d(p3, azimut=azimut)
            render.kontaktbogen(xy, seq.t, seq.bildindex, "skelett", o / "kontakt_3d.png", kacheln, y_oben=True, tiefe=tiefe)
            info["dateien"].append("kontakt_3d.png")
        if "koerper" in darst:
            if p3 is not None and not np.isnan(p3).all():
                xy, tiefe = render.projiziere3d(p3, azimut=azimut)
                render.kontaktbogen(xy, seq.t, seq.bildindex, "koerper", o / "kontakt_koerper.png", kacheln, y_oben=True, tiefe=tiefe, hoehe_ref=hoehe_ref or skelett.eigene_groesse(p3))
            else:
                render.kontaktbogen(p2, seq.t, seq.bildindex, "koerper", o / "kontakt_koerper.png", kacheln, hoehe_ref=hoehe_ref or skelett.eigene_groesse(p2))
            info["dateien"].append("kontakt_koerper.png")
        if "stroboskop" in darst:
            render.stroboskop(p2, o / "stroboskop.png")
            info["dateien"].append("stroboskop.png")
        if "einzelbilder" in darst:
            info["einzelbilder"] = render.einzelbilder(p2, o / "bilder")
        # Winkel: 3D, wo vorhanden (Gelenkwinkel im Raum), sonst 2D (Bildebene).
        basis, y_oben, raum = (p3, True, "3d") if p3 is not None and not np.isnan(p3).all() else (p2, False, "2d")
        w = skelett.alle_winkel(basis, y_oben)
        if "winkel" in darst:
            render.winkelverlauf(seq.t, w, o / "winkel.png", f"Gelenkwinkel ({raum}) – {seq.kennung} – {name}")
            info["dateien"].append("winkel.png")
        if "bewegung" in darst:
            render.bewegungsdiagramm(seq.t, p2, o / "bewegung.png", f"Bewegung (Bildebene) – {seq.kennung} – {name}", y_oben=False)
            info["dateien"].append("bewegung.png")
        if "punkte" in darst:
            (o / "punkte.json").write_text(json.dumps(punkte.als_json(seq, p2, p3)), encoding="utf-8")
            info["dateien"].append("punkte.json")
        manifest = {
            "format": "kydon.abstrakt.manifest.v1",
            "kennung": seq.kennung,
            "variante": name,
            "herkunft": "synthetisch" if seq.synthetisch else "abgeleitet",
            "bilder": int(len(seq.t)),
            "dauerS": round(float(seq.t[-1]), 3),
            "winkelRaum": raum,
            "werkzeug": VERSION,
            "erzeugtAm": date.today().isoformat(),
            "hinweis": "Abstrahiert heißt nicht anonymisiert: Bewegungsmuster und (ohne Normalisierung) Körperproportionen bleiben personenbezogen. Siehe docs/r13/abstraktion.md.",
            **info,
        }
        (o / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
        ergebnis["varianten"][name] = manifest
    return ergebnis


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dateien", nargs="+")
    ap.add_argument("--ausgabe", required=True)
    ap.add_argument("--varianten", default="erhalten,normalisiert")
    ap.add_argument("--darstellungen", default=",".join(STANDARD))
    ap.add_argument("--kacheln", type=int, default=16)
    ap.add_argument("--azimut", type=float, default=90.0, help="Blickrichtung der 3D-Ansicht (0 vorn, 90 links)")
    ap.add_argument("--grenze", type=float, default=0.5, help="Sichtbarkeitsschwelle")
    ap.add_argument("--ohne-zuordnung", action="store_true")
    a = ap.parse_args(argv)
    ziel = Path(a.ausgabe)
    welche = [v for v in a.varianten.split(",") if v]
    darst = [d for d in a.darstellungen.split(",") if d]
    for d in darst:
        if d not in DARSTELLUNGEN:
            ap.error(f"unbekannte Darstellung {d}")
    zuordnung = []
    zaehler = {"ok": 0, "fehler": 0}
    for datei in a.dateien:
        try:
            seq = punkte.lade(datei, a.grenze)
            if not seq.synthetisch and in_git(ziel):
                raise SystemExit(f"Abgelehnt: Ausgaben aus realen Punktdaten nie in ein Git-Arbeitsverzeichnis ({ziel}).")
            verarbeite(seq, ziel, welche, darst, a.kacheln, a.azimut)
            zuordnung.append({"kennung": seq.kennung, "quelle": str(Path(datei).resolve()), "synthetisch": seq.synthetisch})
            zaehler["ok"] += 1
        except SystemExit:
            raise
        except Exception as e:  # einzelne Datei überspringen, Lauf fortsetzen
            zaehler["fehler"] += 1
            print(f"Fehler bei einer Eingabe: {type(e).__name__}: {e}", file=sys.stderr)
    if zuordnung and not a.ohne_zuordnung:
        ziel.mkdir(parents=True, exist_ok=True)
        with open(ziel / "_zuordnung.lokal.jsonl", "a", encoding="utf-8") as f:
            for z in zuordnung:
                f.write(json.dumps(z) + "\n")
    print(json.dumps(zaehler))
    return 0 if zaehler["fehler"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
