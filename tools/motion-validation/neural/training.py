"""Training und personengruppierte Kreuzvalidierung des TCN-Zählers (Verfahren C).

    nice /home/user/kydon-daten/_venv-neural/bin/python -m neural.training --variante real+syn
    (Aufruf aus tools/motion-validation)

Varianten (Trainingsdaten je Falte, immer ohne die herausgehaltene und ohne die innere Validierungsgruppe):
  real       reale MyDeadlift-Clips + daraus zusammengesetzte Folgen derselben Personen + reale fremde Kniebeugen
  real+syn   wie real, dazu der synthetische Generator (Kreuzheben, fremde Übungen, Störungen, Perspektiven)
  syn        nur synthetisch (Übertragung Simulation → real)
  real+syn-gross  wie real+syn, aber Originalgröße (64 Kanäle, Dilatationen 1–32) zur Prüfung der Überanpassung

Etiketten: aktiv/Phase je Bild. Reale Clips: automatisch abgeleitetes Bewegungsintervall (Hilfsetikett,
Herkunft «automatisch Einzelmodell», keine Referenz). Synthetisch: Wahrheit des Generators.
Bewertet wird ausschließlich die Zahl (Referenz Datensatzaufbau bzw. Generator).

Auswahl von Epoche, Schwelle und Versatz nur an der inneren Validierungsgruppe. Gespeichert: npz ohne
Objekte (kein pickle) und JSON mit Verläufen.
"""

from __future__ import annotations

import argparse
import json
import math
import time

import numpy as np

from fusion import bestand, daten, falten
from fusion import merkmale as M
from fusion.bewertung import zaehlmetriken

from .tcn import NumpyTCN, baue_torch, exportiere, parameterzahl, receptive_field, zaehle

VARIANTEN = {
    "real": dict(quellen=("real", "zusammengesetzt", "fremd_real"), kanaele=32, dil=(1, 2, 4, 8, 16)),
    "real+syn": dict(quellen=("real", "zusammengesetzt", "fremd_real", "synthetisch"), kanaele=32, dil=(1, 2, 4, 8, 16)),
    "syn": dict(quellen=("synthetisch",), kanaele=32, dil=(1, 2, 4, 8, 16)),
    "real+syn-gross": dict(quellen=("real", "zusammengesetzt", "fremd_real", "synthetisch"), kanaele=64, dil=(1, 2, 4, 8, 16, 32)),
}
FENSTER = 96
TEMPI = (0.8, 1.0, 1.25)
STAPEL = 16


def vorbereiten(f, tempo: float = 1.0) -> dict:
    ts, lm = M.resample(f.t, f.lm, tempo=tempo)
    x = M.merkmale_tcn(lm, f.aspect, kausal=True)
    # nächstes Originalbild je neuem Bild (Etiketten nicht interpolieren: Phase springt zwischen Wdh.)
    t_src = ts * tempo
    idx = np.clip(np.searchsorted(f.t, t_src), 0, len(f.t) - 1)
    links = np.clip(idx - 1, 0, len(f.t) - 1)
    idx = np.where(np.abs(f.t[links] - t_src) < np.abs(f.t[idx] - t_src), links, idx)
    aktiv = f.aktiv[idx] if f.aktiv is not None else np.zeros(len(ts), np.float32)
    phase = f.phasen[idx] if f.phasen is not None else np.full(len(ts), np.nan, np.float32)
    return {"x": x, "aktiv": aktiv.astype(np.float32), "phase": phase.astype(np.float32), "t": ts}


class Stapel:
    def __init__(self, varianten: list[dict], seed: int):
        self.v = varianten
        self.rng = np.random.default_rng(seed)
        l = np.array([max(1, len(v["x"])) for v in varianten], float)
        self.p = l / l.sum()

    def ziehe(self, n: int):
        import torch

        F = self.v[0]["x"].shape[1]
        x = np.zeros((n, FENSTER, F), np.float32)
        a = np.zeros((n, FENSTER), np.float32)
        p = np.full((n, FENSTER), np.nan, np.float32)
        for b, k in enumerate(self.rng.choice(len(self.v), size=n, p=self.p)):
            v = self.v[k]
            m = len(v["x"])
            s = int(self.rng.integers(-FENSTER // 4, max(1, m - FENSTER // 2)))
            lo, hi = max(0, s), min(m, s + FENSTER)
            if hi > lo:
                x[b, lo - s: hi - s] = v["x"][lo:hi]
                a[b, lo - s: hi - s] = v["aktiv"][lo:hi]
                p[b, lo - s: hi - s] = v["phase"][lo:hi]
        da = x[:, :, -1:] > 0
        x[:, :, :29] += self.rng.normal(0, 0.02, x[:, :, :29].shape).astype(np.float32) * da
        return torch.from_numpy(x).transpose(1, 2), torch.from_numpy(a), torch.from_numpy(p)


def verlust(y, aktiv, phase):
    import torch
    from torch import nn

    la = nn.functional.binary_cross_entropy_with_logits(y[:, 0], aktiv)
    innen = ~torch.isnan(phase)
    ziel = torch.stack([torch.cos(2 * math.pi * phase), torch.sin(2 * math.pi * phase)], 1)
    pv = y[:, 1:3]
    unit = pv / (pv.norm(dim=1, keepdim=True) + 1e-6)
    ce = 1 - (unit * torch.nan_to_num(ziel)).sum(1)
    lp = (ce * innen).sum() / innen.sum().clamp(min=1)
    return la + lp


def vorhersage(net: NumpyTCN, prep: dict):
    y = net.ganz(prep["x"])
    return 1 / (1 + np.exp(-y[:, 0])), y[:, 1:3]


def zaehle_folgen(net, preps, schwelle, versatz):
    aus = []
    for p in preps:
        a, ph = vorhersage(net, p)
        n, reps = zaehle(a, ph, schwelle, versatz)
        aus.append((n, [(float(p["t"][s]), float(p["t"][e])) for s, e in reps]))
    return aus


def kalibriere(net, preps, refs):
    best = None
    ausgaben = [vorhersage(net, p) for p in preps]
    for s in (0.3, 0.4, 0.5, 0.6, 0.7):
        for o in (0.1, 0.25, 0.4, 0.55, 0.7):
            n = [zaehle(a, ph, s, o)[0] for a, ph in ausgaben]
            m = zaehlmetriken(n, refs)
            key = (m["f1"], m["exakt"], -m["mae"])
            if best is None or key > best[0]:
                best = (key, s, o, m)
    return best[1], best[2], best[3]


_CACHE: dict = {}


def prep(f, tempo: float = 1.0) -> dict:
    k = (f.id, len(f.t), tempo)
    if k not in _CACHE:
        _CACHE[k] = vorbereiten(f, tempo)
    return _CACHE[k]


def trainiere_falte(tr, va, cfg, seed, epochen, schritte, threads, val_alle: int = 3):
    import torch
    from torch.optim.swa_utils import AveragedModel, get_ema_multi_avg_fn

    torch.manual_seed(seed)
    torch.set_num_threads(threads)
    varianten = [prep(f, tempo) for f in tr for tempo in TEMPI]
    varianten = [v for v in varianten if len(v["x"]) > 4]
    va_prep = [prep(f) for f in va]
    va_ref = [f.referenz for f in va]
    model = baue_torch(43, cfg["kanaele"], cfg["dil"])
    ema = AveragedModel(model, multi_avg_fn=get_ema_multi_avg_fn(0.995), use_buffers=True)
    opt = torch.optim.AdamW(model.parameters(), lr=2e-3, weight_decay=1e-2)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=2e-3, total_steps=epochen * schritte, pct_start=0.1)
    st = Stapel(varianten, seed)
    verlauf, best = [], None
    for ep in range(1, epochen + 1):
        model.train()
        summe = 0.0
        for _ in range(schritte):
            x, a, p = st.ziehe(STAPEL)
            loss = verlust(model(x), a, p)
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            ema.update_parameters(model)
            summe += loss.item()
        if ep % val_alle and ep != epochen:
            verlauf.append({"epoche": ep, "train_verlust": summe / schritte})
            continue
        ema.module.eval()
        gew = exportiere(ema.module)
        net = NumpyTCN(gew)
        # Validierungsverlust (Über-/Unteranpassung) und Zählgüte auf der inneren Gruppe
        with torch.no_grad():
            vl = []
            for p in va_prep:
                if len(p["x"]) < 5:
                    continue
                y = ema.module(torch.from_numpy(p["x"]).T[None])
                vl.append(verlust(y, torch.from_numpy(p["aktiv"])[None], torch.from_numpy(p["phase"])[None]).item())
        n = [r[0] for r in zaehle_folgen(net, va_prep, 0.5, 0.25)]
        m = zaehlmetriken(n, va_ref)
        verlauf.append({"epoche": ep, "train_verlust": summe / schritte, "val_verlust": float(np.mean(vl)) if vl else None,
                        "val_exakt": m["exakt"], "val_f1": m["f1"], "val_mae": m["mae"]})
        key = (m["f1"], m["exakt"], -(verlauf[-1]["val_verlust"] or 0))
        if best is None or key > best[0]:
            best = (key, ep, gew)
    gew = best[2]
    net = NumpyTCN(gew)
    s, o, mval = kalibriere(net, va_prep, va_ref)
    return gew, {"epoche": best[1], "schwelle": s, "versatz": o, "val": mval, "verlauf": verlauf,
                 "trainingsfolgen": len(tr), "varianten": len(varianten)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--variante", default="real+syn", choices=list(VARIANTEN))
    ap.add_argument("--epochen", type=int, default=24)
    ap.add_argument("--schritte", type=int, default=60)
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--endtest", action="store_true", help="nur nach Freigabe durch den Koordinator")
    ap.add_argument("--falten", default="0,1,2,3,4", help="nur zum Ausprobieren einschränken")
    args = ap.parse_args()
    cfg = VARIANTEN[args.variante]
    b = bestand.lade(endtest=args.endtest)
    alle = [f for q in ("real", "zusammengesetzt", "synthetisch", "fremd_real") for f in b[q]]
    quellen = set(cfg["quellen"])
    ergebnisse, faltinfo = [], []
    t0 = time.time()
    for i in [int(x) for x in args.falten.split(",")]:
        tr, va, te = falten.teile(alle, i)
        tr = [f for f in tr if f.herkunft in quellen]
        va = [f for f in va if f.herkunft in quellen]
        gew, info = trainiere_falte(tr, va, cfg, args.seed + i, args.epochen, args.schritte, args.threads)
        net = NumpyTCN(gew)
        info["falte"] = i
        info["parameter"] = parameterzahl(gew)
        # Trainingsgüte (Überanpassung): Zählung auf den eigenen Trainingsfolgen (ohne Tempo-Varianten)
        tr_prep = [prep(f) for f in tr if f.herkunft in ("real", "zusammengesetzt")]
        tr_ref = [f.referenz for f in tr if f.herkunft in ("real", "zusammengesetzt")]
        if tr_prep:
            info["train_real_zus"] = zaehlmetriken([r[0] for r in zaehle_folgen(net, tr_prep, info["schwelle"], info["versatz"])], tr_ref)
        (daten.AUSGABE / "modelle").mkdir(parents=True, exist_ok=True)
        np.savez(daten.AUSGABE / "modelle" / f"C-{args.variante}-falte{i}.npz", **gew)
        for f in te:
            p = prep(f)
            t1 = time.perf_counter()
            n, reps = zaehle_folgen(net, [p], info["schwelle"], info["versatz"])[0]
            ms = (time.perf_counter() - t1) * 1000
            ergebnisse.append({"id": f.id, "herkunft": f.herkunft, "art": f.art, "person": f.person, "falte": i,
                               "referenz": f.referenz, "anzahl": n, "wdh": reps, "ms": ms, "bilder15": len(p["x"])})
        faltinfo.append(info)
        print(f"Falte {i}: Epoche {info['epoche']} Schwelle {info['schwelle']} Versatz {info['versatz']} "
              f"val exakt {info['val']['exakt']:.2f} – {time.time() - t0:.0f}s", flush=True)
    daten.schreibe_json(daten.AUSGABE / "vorhersagen" / f"C-{args.variante}.json",
                        {"verfahren": "C", "variante": args.variante, "konfig": {k: list(v) if isinstance(v, tuple) else v for k, v in cfg.items()},
                         "rezeptives_feld_bilder": receptive_field(cfg["dil"]), "rate": M.RATE, "falten": faltinfo,
                         "ergebnisse": ergebnisse, "fehlend_ohne_R13P": b["fehlend"]})


if __name__ == "__main__":
    main()
