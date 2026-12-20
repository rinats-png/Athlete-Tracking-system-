"""Nahtstellen-Kontrolle: Lernt C an zusammengesetzten Folgen die Schnittstellen statt der Bewegung?

Zusammengesetzte Folgen hängen Clips hart aneinander (`kontrollen._verbinde`). An jeder Naht springen die Punkte
(andere Aufnahme, andere Lage im Bild). Ein Modell, das an solchen Folgen trainiert ist, könnte Nähte zählen.
Kontrolle: Folgen NUR aus ruhigen Haltephasen verschiedener Clips derselben Person (Ausgangs- oder Endhaltung,
je 2 s, real gezittert) – Nähte ohne Bewegung, Referenz 0. Ausgewertet mit dem Modell der Falte dieser Person
(nie mit einem Modell, das die Person gesehen hat). Künstlich verändert; eigene Tabelle.

    nice /home/user/kydon-daten/_venv-neural/bin/python -m fusion.nahtstellen
"""

from __future__ import annotations

import json

import numpy as np

from neural.tcn import NumpyTCN
from neural.training import prep, zaehle_folgen

from . import bestand, daten, falten, kontrollen


def folgen_mit_naehten(clips, seed: int = 11) -> list:
    rng = np.random.default_rng(seed)
    aus = []
    nach: dict[str, list] = {}
    for c in clips:
        nach.setdefault(c.person, []).append(c)
    for person, cs in sorted(nach.items()):
        cs = sorted(cs, key=lambda c: c.id)
        for nr, (k, wo) in enumerate([(3, 0), (5, 0), (3, -1), (5, -1), (4, None)]):
            if len(cs) < k:
                continue
            q = [cs[i] for i in rng.choice(len(cs), size=k, replace=False)]
            teile = []
            for j, c in enumerate(q):
                w = wo if wo is not None else (0 if j % 2 == 0 else -1)  # gemischt: Start- und Endhaltung im Wechsel
                teile.append(kontrollen._pause(c.lm[w], 2.0, rng))
            t, lm, akt, pha, wahr = kontrollen._verbinde(teile)
            aus.append(kontrollen.Folge(id=f"{person}-naht-{nr:02d}", herkunft="naht", art=f"naht_{k}", person=person,
                                        t=t, lm=lm, aspect=q[0].aspect, referenz=0, wahr=[], phasen=pha, aktiv=akt,
                                        quelle=[c.id for c in q]))
    return aus


def main():
    clips, _ = daten.lade_alle(False)
    fs = folgen_mit_naehten(clips)
    bestand._A_fuer(fs, daten.AUSGABE / "A-naht.json")
    erg = {"folgen": len(fs), "naehte": int(sum(len(f.quelle) - 1 for f in fs)), "verfahren": {}}
    erg["verfahren"]["A"] = {"zaehlung_gt0": sum(1 for f in fs if f.A and f.A["anzahl"] > 0),
                             "summe": sum(f.A["anzahl"] for f in fs if f.A)}
    for v in ("real", "real+syn", "syn"):
        p = daten.AUSGABE / "vorhersagen" / f"C-{v}.json"
        if not p.exists():
            continue
        info = {x["falte"]: x for x in json.loads(p.read_text())["falten"]}
        n_gt0, summe = 0, 0
        for f in fs:
            i = falten.falte_von(f.person)
            m = daten.AUSGABE / "modelle" / f"C-{v}-falte{i}.npz"
            if i not in info or not m.exists():
                continue
            with np.load(m) as z:
                net = NumpyTCN({k: z[k] for k in z.files})
            n, _ = zaehle_folgen(net, [prep(f)], info[i]["schwelle"], info[i]["versatz"])[0]
            n_gt0 += int(n > 0)
            summe += n
        erg["verfahren"][f"C:{v}"] = {"zaehlung_gt0": n_gt0, "summe": summe}
    daten.schreibe_json(daten.AUSGABE / "nahtstellen.json", erg)
    print(json.dumps(erg, indent=1))


if __name__ == "__main__":
    main()
