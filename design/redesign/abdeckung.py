#!/usr/bin/env python3
"""Vollständigkeit der KYDON-Nachweise. Die Gestaltung selbst ist visuell zu prüfen."""
import argparse
import csv
import json
from pathlib import Path
from collections import Counter

paket = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("ordner", nargs="?", type=Path, default=paket / "pruefung")
parser.add_argument("--streng", action="store_true", help="Bei offenen Fällen mit Status 1 enden.")
a = parser.parse_args()
def tabelle(p):
    with p.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f, delimiter=";"))
def problem(hinweis):
    raise SystemExit("Fehler im Inventar. " + hinweis)
def protokoll():
    index = json.loads((a.ordner / "index.json").read_text(encoding="utf-8"))
    pfade = [x["url"] for x in index["routes"]]
    if not pfade or len(pfade) != len(set(pfade)):
        problem("Die Pfade fehlen oder sind nicht eindeutig.")
    if index.get("warnings"):
        print("Routershinweise manuell klären.", *index["warnings"], sep="\n")
    gruppen = [r["Prüfgruppe"] for r in tabelle(paket / "pruefung" / "zusatz.csv")]
    offen = len(index.get("warnings", []))
    for datei, feld, erwartet in [("routen.csv", "Pfad", pfade), ("zusatz.csv", "Prüfgruppe", gruppen)]:
        zeilen = tabelle(a.ordner / datei)
        schluessel = [r[feld] for r in zeilen]
        if len(set(schluessel)) != len(zeilen):
            problem("Doppelte Einträge in " + datei)
        if set(erwartet) != set(schluessel):
            problem(datei + " weicht vom Inventar ab. " + str(sorted(set(erwartet) ^ set(schluessel))))
        for modus in ["Hell", "Dunkel"]:
            stand = Counter()
            for r in zeilen:
                status = (r[modus] or "").strip().casefold()
                if status not in {"geprüft", "offen", "fehler", "blockiert"}:
                    problem(f"{datei} / {r[feld]} / {modus} hat einen ungültigen Status.")
                if status == "geprüft" and not all((r[k] or "").strip() for k in ("Zustände und Rollen","Beleg oder Abweichung")):
                    status = "ohne Beleg oder Zustand"
                stand[status] += 1
            rest = len(zeilen) - stand["geprüft"]
            offen += rest
            detail = ", ".join(f"{n} {s}" for s,n in sorted(stand.items()) if s != "geprüft")
            print(f"{datei} · {modus} · {stand['geprüft']}/{len(zeilen)} belegt" + (" · " + detail if detail else ""))
    print("Geprüft wurden Tabellen und Pflichtfelder. Inhalt und Screenshots separat abnehmen.")
    return int(bool(offen and a.streng))
try:
    raise SystemExit(protokoll())
except (ValueError, KeyError, OSError, TypeError) as err:
    problem(str(err))
