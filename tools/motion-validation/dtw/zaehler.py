"""Kreuzvalidierung des DTW-Zählers (Verfahren D).

    nice /home/user/kydon-daten/_venv-neural/bin/python -m dtw.zaehler --variante bibliothek
    (Aufruf aus tools/motion-validation)

Varianten:
  bibliothek   Kreuzheben-Vorlagen: Medoide der realen Trainingspersonen; fremde Klassen: synthetische Übungen
               und reale Kniebeugen der Trainingsgruppen
  individuell  wie bibliothek, aber Kreuzheben-Vorlagen aus 3 eigenen Clips der Testperson (individuelle
               Referenz wie eine Referenzaufnahme in der App); diese Clips und alle Folgen, die sie enthalten,
               werden nicht bewertet
θ und Kanalgewichte nur an der inneren Validierungsgruppe.
"""

from __future__ import annotations

import argparse
import time

import numpy as np

from fusion import bestand, daten, falten
from fusion.bewertung import zaehlmetriken

from .dtw import Bibliothek, folge_merkmale, intervall_15, medoide, waehle

K_ZIEL = 6
K_FREMD = 2


def segmente(f, x, ts):
    if f.herkunft == "fremd_real":
        return [x[max(0, int(s * 15)): int(e * 15) + 1] for s, e in getattr(f, "kniebeugen_intervalle", [])]
    return [x[s: e + 1] for s, e in intervall_15(f, ts)]


def baue(tr, rng, ziel_quelle=None):
    feats = {f.id: folge_merkmale(f) for f in tr}
    alle = np.concatenate([feats[f.id][1] for f in tr if f.herkunft == "real"] or [feats[f.id][1] for f in tr])
    mu = alle.mean(0)
    sd = alle.std(0) + 1e-6
    w = np.ones(len(mu))
    norm = lambda x: ((x - mu) / sd * w).astype(np.float64)  # noqa: E731
    ziel = [norm(s) for f in (ziel_quelle or [f for f in tr if f.herkunft == "real"]) for s in segmente(f, *feats.get(f.id, folge_merkmale(f))[::-1])]
    vorlagen = [("kreuzheben", m) for m in medoide(ziel, K_ZIEL, rng)]
    fremd = {}
    for f in tr:
        if f.herkunft == "synthetisch" and f.art.startswith("fremd:"):
            klasse = f.art[6:]
            if klasse == "rumaenisches_kreuzheben":
                continue  # nah verwandt, eigene Auswertung
            sx = feats[f.id][1]
            # Wiederholungen des fremden Generators: Zeitfenster aus der Bewegungsenergie (keine Wahrheit nötig)
            fremd.setdefault(klasse, []).append(norm(sx))
        if f.herkunft == "fremd_real":
            fremd.setdefault("kniebeuge_real", []).extend(norm(s) for s in segmente(f, feats[f.id][1], feats[f.id][0]))
    for klasse, liste in fremd.items():
        # synthetische ganze Folgen in 4 gleiche Stücke (Generator: 4 Wdh.) zerlegen, ohne Ruhe vorn/hinten
        stuecke = []
        for s in liste:
            if klasse != "kniebeuge_real" and len(s) > 60:
                kern = s[int(0.1 * len(s)): int(0.9 * len(s))]
                q = len(kern) // 4
                stuecke += [kern[i * q:(i + 1) * q] for i in range(4)]
            else:
                stuecke.append(s)
        stuecke = [s for s in stuecke if len(s) >= 8]
        vorlagen += [(klasse, m) for m in medoide(stuecke, K_FREMD, rng)]
    return Bibliothek(vorlagen, mu, sd, w)


def zaehle(bib, f, theta):
    ts, x = folge_merkmale(f)
    t1 = time.perf_counter()
    kand = bib.kandidaten(x)
    treffer, alle = waehle(kand, theta)
    ms = (time.perf_counter() - t1) * 1000
    return len(treffer), [(float(ts[s]), float(ts[e])) for _, s, e, _ in treffer], ms, len(ts), kand


def kalibriere(bib, va):
    kands = [(f, bib.kandidaten(folge_merkmale(f)[1])) for f in va]
    best = None
    for theta in np.quantile([c for _, k in kands for c, *_ in k] or [1.0], np.linspace(0.02, 0.6, 30)):
        n = [len(waehle(k, theta)[0]) for _, k in kands]
        m = zaehlmetriken(n, [f.referenz for f, _ in kands])
        key = (m["f1"], m["exakt"], -m["mae"])
        if best is None or key > best[0]:
            best = (key, float(theta), m)
    return best[1], best[2]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--variante", default="bibliothek", choices=["bibliothek", "individuell"])
    ap.add_argument("--endtest", action="store_true", help="nur nach Freigabe durch den Koordinator")
    ap.add_argument("--falten", default="0,1,2,3,4", help="nur zum Ausprobieren einschränken")
    args = ap.parse_args()
    b = bestand.lade(endtest=args.endtest)
    alle = [f for q in ("real", "zusammengesetzt", "synthetisch", "fremd_real") for f in b[q]]
    rng = np.random.default_rng(3)
    ergebnisse, faltinfo = [], []
    t0 = time.time()
    for i in [int(x) for x in args.falten.split(",")]:
        tr, va, te = falten.teile(alle, i)
        bib = baue(tr, rng)
        theta, mval = kalibriere(bib, [f for f in va if f.herkunft in ("real", "zusammengesetzt", "fremd_real", "synthetisch")])
        info = {"falte": i, "theta": theta, "val": mval, "vorlagen": {}}
        for k, _ in bib.vorlagen:
            info["vorlagen"][k] = info["vorlagen"].get(k, 0) + 1
        ausgeschlossen = set()
        if args.variante == "individuell":
            eigen = sorted([f for f in te if f.herkunft == "real"], key=lambda f: f.id)[:3]
            ausgeschlossen = {f.id for f in eigen}
            if eigen:
                bib_ind = baue(tr, rng, ziel_quelle=eigen)
                bib_ind.mu, bib_ind.sd = bib.mu, bib.sd
                bib = bib_ind
        for f in te:
            if ausgeschlossen and (f.id in ausgeschlossen or set(f.quelle) & ausgeschlossen):
                continue
            n, reps, ms, bilder, _ = zaehle(bib, f, theta)
            ergebnisse.append({"id": f.id, "herkunft": f.herkunft, "art": f.art, "person": f.person, "falte": i,
                               "referenz": f.referenz, "anzahl": n, "wdh": reps, "ms": ms, "bilder15": bilder})
        faltinfo.append(info)
        print(f"Falte {i}: θ {theta:.3f} val exakt {mval['exakt']:.2f} – {time.time() - t0:.0f}s", flush=True)
    daten.schreibe_json(daten.AUSGABE / "vorhersagen" / f"D-{args.variante}.json",
                        {"verfahren": "D", "variante": args.variante, "falten": faltinfo, "ergebnisse": ergebnisse,
                         "vorlagen_kreuzheben": K_ZIEL, "vorlagen_je_fremdklasse": K_FREMD})


if __name__ == "__main__":
    main()
