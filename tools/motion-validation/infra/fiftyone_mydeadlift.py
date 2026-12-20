#!/usr/bin/env python3
"""Manifest für den FiftyOne-Prototyp aus MyDeadlift (R13-D-Ablage) und den KYDON-Ergebnissen (R13-P).

Eingaben (nur lesen):
  $KYDON_DATEN/B-mydeadlift/manifest.json          Dateien mit SHA-256 (R13-D)
  $KYDON_DATEN/B-mydeadlift/raw/<Klasse>/<X>_Sxx_Ryy.mp4
  $KYDON_DATEN/_ergebnisse/mydeadlift/<sha256>.json  kydon.benchmark.video.v1 (R13-P), falls vorhanden

Metadaten:
  person      Sxx aus dem Dateinamen (Datensatzangabe, pseudonym)
  klasse      Datensatzlabel (Ausführungsqualität) – nur zur Anzeige/Filterung, nie Eingabe der Erkennung
  gruppe      offizielle Trennung: S04, S07 = test, sonst entwicklung
  wdh_referenz  1 (laut Datensatz genau eine Wiederholung je Video; Herkunft: datensatzlabel)
  wdh_vorhersage Anzahl der von KYDON gezählten Wiederholungen (verdict «counted») aus dem R13-P-Ergebnis

Testgruppe: wird standardmäßig NICHT aufgenommen (R13.9 – bis zur Endbewertung unangetastet).
Mit --mit-test nur zur Endbewertung.

Aufruf: python -I fiftyone_mydeadlift.py --out manifest.json [--mit-test] [--nur-mit-ergebnis]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

DATEN = Path(os.environ.get("KYDON_DATEN", "/home/user/kydon-daten"))
KLASSEN = {"Gerakan Benar": "korrekt", "Lutut Lebih Jari Kaki": "knie-ueber-zehen", "Punggung Bungkuk": "runder-ruecken"}
TEST_PERSONEN = {"S04", "S07"}


def gezaehlt(ergebnis: dict) -> int | None:
    a = (ergebnis.get("ergebnis") or {}).get("auswertung") or {}
    for r in a.get("regeln", []):
        reps = ((r.get("summary") or {}).get("reps")) or []
        return sum(1 for x in reps if ((x.get("assessment") or {}).get("verdict")) == "counted")
    return None


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", required=True)
    ap.add_argument("--mit-test", action="store_true", help="Testgruppe aufnehmen (nur zur Endbewertung)")
    ap.add_argument("--nur-mit-ergebnis", action="store_true", help="nur Videos mit KYDON-Ergebnis")
    a = ap.parse_args()

    basis = DATEN / "B-mydeadlift"
    erg_ordner = DATEN / "_ergebnisse" / "mydeadlift"
    manifest = json.loads((basis / "manifest.json").read_text())
    ausgabe, ausgelassen_test = [], 0
    for f in manifest.get("dateien", []):
        pfad = f.get("pfad", "")
        if not pfad.lower().endswith(".mp4"):
            continue
        m = re.search(r"_(S\d\d)_R(\d+)", pfad)
        person = m.group(1) if m else None
        gruppe = "test" if person in TEST_PERSONEN else "entwicklung"
        if gruppe == "test" and not a.mit_test:
            ausgelassen_test += 1
            continue
        erg_datei = erg_ordner / f"{f['sha256']}.json"
        erg = json.loads(erg_datei.read_text()) if erg_datei.exists() else None
        if a.nur_mit_ergebnis and not erg:
            continue
        ausgabe.append({
            "video": str(basis / "raw" / pfad),
            "person": person,
            "uebung": "kreuzheben",
            "perspektive": "seitlich",
            "datensatz": "mydeadlift",
            "gruppe": gruppe,
            "klasse": KLASSEN.get(pfad.split("/")[0], pfad.split("/")[0]),
            "wdh_referenz": 1,
            "referenz_herkunft": "datensatzlabel",
            "wdh_vorhersage": gezaehlt(erg) if erg else None,
            "punkte": str(erg_datei) if erg else None,
        })
    Path(a.out).write_text(json.dumps(ausgabe, ensure_ascii=False, indent=1))
    mit = sum(1 for x in ausgabe if x["punkte"])
    print(f"{len(ausgabe)} Videos ins Manifest, davon {mit} mit KYDON-Ergebnis; Testgruppe ausgelassen: {ausgelassen_test}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
