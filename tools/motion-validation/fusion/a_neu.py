"""A nach R12.19 (b, c, h): derselbe Bestand durch den produktiven Regelzähler auf dem Stand von kydon-redesign
nach der Zusammenführung von R12.19b/c/h. Vergleich mit A vor R12.19 (R13-P-Ergebnisse bzw. alte Regelbrücke)
zeigt, was die Regeländerungen an identischen Folgen bewirken. Produktcode wird nur gelesen.

    cd tools/motion-validation
    ../../node_modules/.bin/esbuild fusion/regelbruecke.ts --bundle --platform=node --format=esm \
      --alias:@=../../src --outfile=/home/user/kydon-daten/_ergebnisse/r13-x2/regelbruecke-r1219.mjs
    nice /home/user/kydon-daten/_venv-neural/bin/python -m fusion.a_neu

Ausgabe: vorhersagen/A-r1219.json (gleiches Format wie C und D; Vergleich übernimmt es als «A:R12.19»).
"""

from __future__ import annotations

import subprocess

from . import bestand, daten

BRUECKE_NEU = daten.AUSGABE / "regelbruecke-r1219.mjs"


def main():
    b = bestand.lade()
    folgen = [f for h in ("real", "zusammengesetzt", "synthetisch", "fremd_real") for f in b[h]]
    stand = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    alt = bestand.BRUECKE
    bestand.BRUECKE = BRUECKE_NEU
    try:
        for f in folgen:
            f.A2 = None
        # Kreuzheben-Regel auf allen Folgen (wie A); M-Sätze zusätzlich mit der Kniebeugen-Regel
        for i in range(0, len(folgen), 50):  # in Stücken: Node liest Eingaben nur bis 512 MB als Zeichenkette
            bestand._A_fuer(folgen[i:i + 50], daten.AUSGABE / "A-r1219.json", feld="A2")
        m = [f for f in b["fremd_real"] if f.person.startswith("M:")]
        for f in m:
            f.K2 = None
        for i in range(0, len(m), 50):
            bestand._A_fuer(m[i:i + 50], daten.AUSGABE / "A-r1219-kniebeuge-m.json", uebung="kniebeuge", feld="K2")
    finally:
        bestand.BRUECKE = alt
    erg = []
    for f in folgen:
        if f.A2 is None:
            continue
        erg.append({"id": f.id, "herkunft": f.herkunft, "art": f.art, "person": f.person, "referenz": f.referenz,
                    "anzahl": f.A2["anzahl"], "wdh": [(w["startT"], w["endT"]) for w in f.A2["wdh"]],
                    "ms": f.A2.get("ms") or 0.0, "bilder15": round(float(f.t[-1] - f.t[0]) * 15) if len(f.t) else 0})
    km = [{"id": f.id, "person": f.person, "anzahl": f.K2["anzahl"], "wdh": [(w["startT"], w["endT"]) for w in f.K2["wdh"]]}
          for f in m if getattr(f, "K2", None)]
    daten.schreibe_json(daten.AUSGABE / "vorhersagen" / "A-r1219.json",
                        {"verfahren": "A", "variante": "R12.19", "stand": stand, "ergebnisse": erg, "kniebeuge_m": km})
    print(f"A-r1219: {len(erg)} Folgen, Kniebeuge M: {len(km)} Sätze, Stand {stand}")


if __name__ == "__main__":
    main()
