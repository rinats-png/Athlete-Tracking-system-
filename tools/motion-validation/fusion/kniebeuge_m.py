"""Reale Punktdaten mit unabhängiger Zeitreferenz: Kurzhantel-Kniebeugen bis zur Ermüdung (Datensatz M,
Zenodo 23979972, CC BY 4.0, 11 Personen, Sätze à 15 Wiederholungen, Markerdaten 100 Hz).

    nice /home/user/kydon-daten/_venv-neural/bin/python -m fusion.kniebeuge_m
    (Aufruf aus tools/motion-validation)

Bewertet wird NUR die nachgelagerte Zähllogik auf seitlich projizierten Markerpunkten – keine Kameraerkennung,
keine Kameravalidierung. Referenz: `squat_repetitions.csv` (Beginn, Tiefpunkt, Ende) des Datensatzes.

A  produktive Regel für Kniebeuge (wie die App sie für EX_STR_BAR_001_KNIEBEUGE wählt), über die Regelbrücke
D  DTW mit Kniebeuge-Vorlagen aus den Referenzintervallen der Trainingspersonen (personengruppiert, 5 Falten);
   θ an der inneren Validierungsgruppe
Baselines: konstant 1, konstant Median der Trainingsmenge, zufällig nach Trainingsverteilung.
Zeitfehler: Ende der gezählten Wiederholung gegen das Referenzende (zugeordnete Paare).
"""

from __future__ import annotations

import numpy as np

from dtw.dtw import Bibliothek, folge_merkmale, medoide, waehle

from . import bestand, daten, falten, kontrollen
from .bewertung import baselines, zaehlmetriken, zeitabgleich


def _zeitfehler(reps, wahr):
    d = []
    for s, e in reps:
        m = 0.5 * (s + e)
        kand = [(abs(m - 0.5 * (a + b)), b) for a, b in wahr if a - 0.25 <= m <= b + 0.25]
        if kand:
            d.append(e - min(kand)[1])
    return d


def main():
    fs = kontrollen.fremd_mocap()
    for f in fs:
        f.wahr = list(f.kniebeugen_intervalle)
        f.referenz = len(f.wahr)
        f.A = None
    bestand._A_fuer(fs, daten.AUSGABE / "A-mocap-kniebeuge.json", uebung="kniebeuge")
    rng = np.random.default_rng(5)
    D, Dz = {}, {}
    feats = {f.id: folge_merkmale(f) for f in fs}
    info = []
    for i in range(5):
        tr, va, te = falten.teile(fs, i)
        if not te:
            continue
        alle = np.concatenate([feats[f.id][1] for f in tr])
        mu, sd = alle.mean(0), alle.std(0) + 1e-6
        segs = []
        for f in tr:
            ts, x = feats[f.id]
            xn = (x - mu) / sd
            for s, e in f.wahr:
                a, b = np.searchsorted(ts, s), np.searchsorted(ts, e)
                if b - a > 5:
                    segs.append(xn[a:b])
        bib = Bibliothek([("kniebeuge", m) for m in medoide(segs, 6, rng)], mu, sd, np.ones(len(mu)))
        kand_va = [(f, bib.kandidaten(feats[f.id][1])) for f in va]
        best = None
        for th in np.quantile([c for _, k in kand_va for c, *_ in k], np.linspace(0.02, 0.6, 30)):
            m = zaehlmetriken([len(waehle(k, th, klasse_ziel="kniebeuge")[0]) for _, k in kand_va], [f.referenz for f, _ in kand_va])
            key = (m["f1"], m["exakt"])
            if best is None or key > best[0]:
                best = (key, float(th))
        th = best[1]
        info.append({"falte": i, "theta": th, "personen_test": sorted({f.person for f in te})})
        for f in te:
            ts, x = feats[f.id]
            tr_, _ = waehle(bib.kandidaten(x), th, klasse_ziel="kniebeuge")
            D[f.id] = len(tr_)
            Dz[f.id] = [(float(ts[s]), float(ts[e])) for _, s, e, _ in tr_]
    erg = {"saetze": len(fs), "personen": len({f.person for f in fs}), "wiederholungen_ref": sum(f.referenz for f in fs), "falten": info}
    for name, pred, zeit in (("A (Regel Kniebeuge)", {f.id: f.A["anzahl"] for f in fs if f.A}, {f.id: [(w["startT"], w["endT"]) for w in f.A["wdh"]] for f in fs if f.A}),
                             ("D (DTW)", D, Dz)):
        ids = [f for f in fs if f.id in pred]
        m = zaehlmetriken([pred[f.id] for f in ids], [f.referenz for f in ids])
        za = [zeitabgleich(zeit.get(f.id, []), f.wahr) for f in ids]
        m |= {k: sum(z[k] for z in za) for k in ("treffer", "doppelt", "ohne_bezug", "uebersehen")}
        zf = [x for f in ids for x in _zeitfehler(zeit.get(f.id, []), f.wahr)]
        if zf:
            zf = np.array(zf)
            m |= {"endzeit_bias_s": float(zf.mean()), "endzeit_mae_s": float(np.abs(zf).mean()), "endzeit_p95_s": float(np.percentile(np.abs(zf), 95))}
        erg[name] = m
    bl = {}
    for i in range(5):
        te = [f.referenz for f in fs if falten.falte_von(f.person) == i]
        trr = [f.referenz for f in fs if falten.falte_von(f.person) != i]
        if te:
            for k, v in baselines(trr, te, seed=i).items():
                bl.setdefault(k, []).append((len(te), v))
    for k, l in bl.items():
        n = sum(x for x, _ in l)
        erg[f"Baseline {k}"] = {q: sum(x * v[q] for x, v in l) / n for q in ("precision", "recall", "f1", "exakt", "mae")}
    # A und D auf denselben Sätzen nach Satzposition im Ermüdungsverlauf (Satz 1–9)
    nach_satz = {}
    for f in fs:
        nr = f.id.rsplit("-P", 1)[1]
        nach_satz.setdefault(nr, []).append(f)
    erg["exakt_nach_satz"] = {nr: {"n": len(l), "A": float(np.mean([f.A["anzahl"] == f.referenz for f in l if f.A])),
                                   "D": float(np.mean([D.get(f.id) == f.referenz for f in l]))} for nr, l in sorted(nach_satz.items())}
    daten.schreibe_json(daten.AUSGABE / "kniebeuge-mocap.json", erg)
    import json

    print(json.dumps(erg, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
