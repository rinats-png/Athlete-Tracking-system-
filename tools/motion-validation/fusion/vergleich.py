"""Vergleich A–E auf identischen Folgen, Baselines, Konfidenz, Abweichungsmarken.

    nice /home/user/kydon-daten/_venv-neural/bin/python -m fusion.vergleich [--c real+syn] [--d bibliothek]
    (Aufruf aus tools/motion-validation; vorher neural.training und dtw.zaehler laufen lassen)

A  produktiver Regelzähler: reale Clips aus R13-P (echter KYDON-Code im Browser); zusammengesetzte, synthetische
   und fremde Folgen über die Regelbrücke (dieselbe Zählerschnittstelle in Node). Gleichheit beider Wege wird
   auf den realen Clips geprüft (Parität).
B  räumlicher Zähler: ausstehend (wartet auf R12.19a).
C  neuronal (TCN), D  DTW – Vorhersagen aus der personengruppierten Kreuzvalidierung.
E  adaptive Kombination: Mehrheit aus A, C, D; ohne Mehrheit der Median. Adaptiv: Verwirft A die Folge
   wegen fehlender Seitenansicht (A = 0, Seitenansicht < 0,5), entscheidet der Median aus C und D.
   Keine Parameter, nichts an Testdaten abgestimmt.

Ausgabe (nur aggregiert): /home/user/kydon-daten/_ergebnisse/r13-x2/vergleich.json und vergleich.md;
Abweichungsmarken je Folge (Eingabe für R13-V): abweichungen.json (außerhalb des Repositorys).
"""

from __future__ import annotations

import argparse
import json
import statistics

import numpy as np

from . import bestand, daten, falten
from .bewertung import baselines, zaehlmetriken, zeitabgleich
from .konfidenz import MERKMALE, Logit, kalibrierung, merkmale_folge, stufe

HERKUENFTE = ["real", "zusammengesetzt", "synthetisch", "fremd_real"]
NAH = {"fremd:rumaenisches_kreuzheben", "fremd:kettlebell_swing"}


def gruppe(f) -> str:
    a = f.art
    if f.herkunft == "zusammengesetzt":
        for p in ("voll_teil_voll", "voll_abbruch", "kette", "tempo", "teil", "abbruch", "pause", "ruhe"):
            if a.startswith(p):
                return p
    if f.herkunft == "synthetisch":
        if a in NAH:
            return "fremd (nah verwandt)"
        if a.startswith("fremd:"):
            return "fremd"
        if a.startswith("stoerung:"):
            return "störung"
        if a.startswith("perspektive:"):
            return a
        if a.startswith("anzahl_"):
            return "anzahl"
    return a


def lade_vorhersage(name: str) -> dict:
    p = daten.AUSGABE / "vorhersagen" / f"{name}.json"
    if not p.exists():
        return {}
    d = json.loads(p.read_text())
    return {r["id"]: r for r in d["ergebnisse"]} | {"__meta__": {k: v for k, v in d.items() if k != "ergebnisse"}}


X1 = daten.AUSGABE.parent / "mydeadlift"


def lade_x1() -> dict:
    """R13-X1 je realem Clip: RTMPose (anderes Posenmodell, gleiche Regel) und optischer Fluss (ohne Posenmodell).
    Rückgabe: {verfahren: {id16: {"anzahl", "wdh"}}}."""
    p = X1 / "altpose" / "rtmpose-m-halpe26" / "_vergleich-alle.json"
    if not p.exists():
        return {}
    aus = {"X1:rtmpose-roh": {}, "X1:rtmpose-schwelle": {}, "X1:fluss": {}}
    for v in json.loads(p.read_text())["videos"]:
        i = v["videohash"][:16]
        z = v.get("zaehlung") or {}
        for k, q in (("X1:rtmpose-roh", "roh"), ("X1:rtmpose-schwelle", "schwelle")):
            d = (z.get(q) or {}).get("deadlift")
            if d is not None:
                aus[k][i] = {"anzahl": d["n"], "wdh": [(r["startT"], r["endT"]) for r in d.get("reps", [])]}
        of = v.get("optflow")
        if of and of.get("zyklen") is not None:
            u = [x for x in of.get("umkehr") or []]
            tief = [x[1] for x in u if x[2] == "tief"]
            wdh = list(zip(tief[:-1], tief[1:]))
            aus["X1:fluss"][i] = {"anzahl": of["zyklen"], "wdh": wdh, "einig": of.get("einig")}
    return aus


def kombiniere(a, c, d, seitenansicht):
    werte = [v for v in (a, c, d) if v is not None]
    if not werte:
        return None, "keine"
    if a == 0 and seitenansicht is not None and seitenansicht < 0.5 and c is not None and d is not None:
        return int(round(statistics.median([c, d]) + 1e-9)), "adaptiv: A verwirft Perspektive"
    for v in set(werte):
        if werte.count(v) >= 2:
            return v, "mehrheit"
    return int(statistics.median_low(werte)), "median"


def tabelle(zeilen: list[dict], spalten: list[str]) -> str:
    kopf = "| " + " | ".join(spalten) + " |\n|" + "|".join("---" for _ in spalten) + "|\n"
    return kopf + "".join("| " + " | ".join(str(z.get(s, "–")) for s in spalten) + " |\n" for z in zeilen)


def fmt(m: dict, k: str, p=2):
    v = m.get(k)
    return "–" if v is None else (f"{v:.{p}f}" if isinstance(v, float) else str(v))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--c", default="real+syn")
    ap.add_argument("--d", default="bibliothek")
    ap.add_argument("--endtest", action="store_true", help="nur nach Freigabe durch den Koordinator")
    ap.add_argument("--alle", action="store_true", help="nicht auf die gemeinsame Folgenmenge von A, C, D beschränken")
    args = ap.parse_args()
    b = bestand.lade(endtest=args.endtest)
    folgen = [f for h in HERKUENFTE for f in b[h]]
    # Parität A: Regelbrücke auf den realen Clips gegen R13-P
    kopie = [type(f)(**{**f.__dict__, "A": None}) for f in b["real"]]
    bestand._A_fuer(kopie, daten.AUSGABE / "A-real-bruecke.json")
    paritaet = {"clips": len(kopie), "gleich": sum(1 for f, g in zip(b["real"], kopie) if f.A and g.A and f.A["anzahl"] == g.A["anzahl"])}

    Cv = {v: lade_vorhersage(f"C-{v}") for v in ("real", "real+syn", "syn", "real+syn-gross")}
    Dv = {v: lade_vorhersage(f"D-{v}") for v in ("bibliothek", "individuell")}
    Cp, Dp = Cv.get(args.c) or {}, Dv.get(args.d) or {}
    # Identische Daten: nur Folgen, für die A, das gewählte C und das gewählte D vorliegen.
    vorher = len(folgen)
    if not args.alle and Cp and Dp:
        folgen = [f for f in folgen if f.A is not None and f.id in Cp and f.id in Dp]
    gemeinsam = {"vorher": vorher, "nachher": len(folgen), "c": args.c, "d": args.d,
                 "eingeschraenkt": bool(not args.alle and Cp and Dp)}

    Av = lade_vorhersage("A-r1219")
    x1 = lade_x1()
    verfahren = {"A": {}, "E": {}}
    if Av:
        verfahren["A:R12.19"] = {}
    for v, pr in Cv.items():
        if pr:
            verfahren[f"C:{v}"] = {}
    for v, pr in Dv.items():
        if pr:
            verfahren[f"D:{v}"] = {}
    for k in x1:
        verfahren[k] = {}
    zeiten = {k: {} for k in verfahren}
    laufzeit = {k: [] for k in verfahren}
    konf_daten = []
    abweichungen = []
    for f in folgen:
        a = f.A["anzahl"] if f.A else None
        verfahren["A"][f.id] = a
        zeiten["A"][f.id] = [(w["startT"], w["endT"]) for w in (f.A or {}).get("wdh", [])]
        if f.A and f.A.get("ms") is not None:
            laufzeit["A"].append((f.A["ms"], len(f.t) / 30.0))
        for v, pr in Cv.items():
            if pr and f.id in pr:
                verfahren[f"C:{v}"][f.id] = pr[f.id]["anzahl"]
                zeiten[f"C:{v}"][f.id] = pr[f.id]["wdh"]
                laufzeit[f"C:{v}"].append((pr[f.id]["ms"], pr[f.id]["bilder15"] / 15.0))
        for v, pr in Dv.items():
            if pr and f.id in pr:
                verfahren[f"D:{v}"][f.id] = pr[f.id]["anzahl"]
                zeiten[f"D:{v}"][f.id] = pr[f.id]["wdh"]
                laufzeit[f"D:{v}"].append((pr[f.id]["ms"], pr[f.id]["bilder15"] / 15.0))
        if Av and f.id in Av:
            verfahren["A:R12.19"][f.id] = Av[f.id]["anzahl"]
            zeiten["A:R12.19"][f.id] = Av[f.id]["wdh"]
            laufzeit["A:R12.19"].append((Av[f.id]["ms"], max(Av[f.id]["bilder15"], 1) / 15.0))
        if f.herkunft == "real":
            for k, pr in x1.items():
                if f.id in pr:
                    verfahren[k][f.id] = pr[f.id]["anzahl"]
                    zeiten[k][f.id] = pr[f.id]["wdh"]
        c = Cp.get(f.id, {}).get("anzahl") if Cp else None
        d = Dp.get(f.id, {}).get("anzahl") if Dp else None
        reps = {"A": zeiten["A"][f.id], "C": (Cp.get(f.id) or {}).get("wdh"), "D": (Dp.get(f.id) or {}).get("wdh")}
        m0 = merkmale_folge(f, {"A": a, "C": c, "D": d}, 0, reps)
        e, weg = kombiniere(a, c, d, m0["seitenansicht"])
        verfahren["E"][f.id] = e
        zeiten["E"][f.id] = reps["A"] if e == a else (reps["D"] if e == d else reps["C"]) or []
        m = merkmale_folge(f, {"A": a, "C": c, "D": d}, e, reps)
        konf_daten.append((f, m, e, weg))
        # Abweichungsmarken: Wiederholungen eines Verfahrens ohne Gegenstück in einem anderen
        if len({v for v in (a, c, d) if v is not None}) > 1:
            marken = []
            for k1 in ("A", "C", "D"):
                for s, e1 in reps.get(k1) or []:
                    fehlt = [k2 for k2 in ("A", "C", "D") if k2 != k1 and reps.get(k2) is not None
                             and not any(min(e1, y) - max(s, x) > 0 for x, y in reps[k2])]
                    if fehlt:
                        marken.append({"von": round(s, 2), "bis": round(e1, 2), "gezaehlt_von": k1, "nicht_von": fehlt})
            abweichungen.append({"folge": f.id, "herkunft_folge": f.herkunft, "art": f.art,
                                 "zaehlungen": {"A": a, "C": c, "D": d, "E": e}, "marken": marken,
                                 "annotation_herkunft": "automatisch Mehrmodell", "status": "zu prüfen"})

    # --- Konfidenz: logistische Regression je Falte, nur Folgen mit Referenz ---
    X = np.array([[m[k] for k in MERKMALE] for _, m, _, _ in konf_daten])
    y = np.array([1.0 if e is not None and e == f.referenz else 0.0 for f, _, e, _ in konf_daten])
    fal = np.array([falten.falte_von(f.person) for f, _, _, _ in konf_daten])
    p = np.zeros(len(y))
    gewichte = []
    for i in range(5):
        tr = fal != i
        if len(set(y[tr])) < 2:
            p[~tr] = y[tr].mean()
            continue
        lr = Logit(l2=2.0).fit(X[tr], y[tr])
        p[~tr] = lr.p(X[~tr])
        gewichte.append(dict(zip(["achse"] + MERKMALE, lr.w.round(3).tolist())))
    herk = np.array([f.herkunft for f, _, _, _ in konf_daten])
    konf = {h: kalibrierung(p[herk == h], y[herk == h]) for h in HERKUENFTE if (herk == h).any()}
    konf["alle"] = kalibrierung(p, y)
    # Vergleich: nur Zustimmung als Score (ohne Lernen)
    zust = X[:, MERKMALE.index("zustimmung")]
    konf["nur_zustimmung_alle"] = kalibrierung(zust, y)
    stufen = {}
    quellen_je = {}
    for (f, _, _, _), pi in zip(konf_daten, p):
        e = verfahren["E"][f.id]
        q = 1 if e is not None else 0  # MediaPipe-Familie (A, C, D)
        if f.herkunft == "real":
            q += int(x1.get("X1:rtmpose-roh", {}).get(f.id, {}).get("anzahl") == e)  # anderes Posenmodell, gleiche Regel
            q += int(x1.get("X1:fluss", {}).get(f.id, {}).get("anzahl") == e)  # ohne Posenmodell
        quellen_je[f.id] = q
        s = stufe(float(pi), quellen=q)
        stufen.setdefault(f.herkunft, {}).setdefault(s, [0, 0])
        stufen[f.herkunft][s][0] += 1
        stufen[f.herkunft][s][1] += int(verfahren["E"][f.id] == f.referenz)

    # --- Kennzahlen je Herkunft und Gruppe; Baselines je Falte ---
    erg = {"paritaet_A": paritaet, "gemeinsame_folgen": gemeinsam, "fehlend_ohne_R13P": b["fehlend"], "herkunft": {}, "laufzeit": {}, "konfidenz": konf,
           "konfidenz_gewichte_je_falte": gewichte, "stufen": stufen,
           "quellen_verteilung": {h: {str(q): sum(1 for f, _, _, _ in konf_daten if f.herkunft == h and quellen_je[f.id] == q)
                                      for q in range(4)} for h in HERKUENFTE},
           "C_falten": {v: (pr.get("__meta__") or {}).get("falten") for v, pr in Cv.items() if pr},
           "D_falten": {v: (pr.get("__meta__") or {}).get("falten") for v, pr in Dv.items() if pr}}
    for h in HERKUENFTE:
        fs = [f for f in folgen if f.herkunft == h]
        if not fs:
            continue
        blk = {"folgen": len(fs), "personen": sorted({f.person for f in fs}), "verfahren": {}, "gruppen": {}}
        for k, pred in verfahren.items():
            ids = [f for f in fs if pred.get(f.id) is not None]
            if not ids:
                continue
            m = zaehlmetriken([pred[f.id] for f in ids], [f.referenz for f in ids])
            za = [zeitabgleich(zeiten[k].get(f.id) or [], f.wahr) for f in ids if f.wahr is not None]
            m |= {x: sum(z[x] for z in za) for x in ("treffer", "doppelt", "ohne_bezug", "uebersehen")}
            blk["verfahren"][k] = m
        # Baselines: Trainingsverteilung = Referenzen derselben Herkunft in den anderen Falten
        bl_n = {"konstant_1": [], "konstant_median": [], "zufall_trainingsverteilung": []}
        for i in range(5):
            te = [f.referenz for f in fs if falten.falte_von(f.person) == i]
            trr = [f.referenz for f in fs if falten.falte_von(f.person) != i]
            if not te:
                continue
            bl = baselines(trr, te, seed=i)
            for k in bl_n:
                bl_n[k].append((len(te), bl[k]))
        for k, liste in bl_n.items():
            n = sum(x for x, _ in liste)
            if n:
                blk["verfahren"][f"Baseline {k}"] = {key: sum(x * m[key] for x, m in liste) / n for key in ("precision", "recall", "f1", "exakt", "mae")} | {"folgen": n}
        for g in sorted({gruppe(f) for f in fs}):
            gf = [f for f in fs if gruppe(f) == g]
            blk["gruppen"][g] = {"folgen": len(gf), "referenz_summe": sum(f.referenz for f in gf)}
            for k, pred in verfahren.items():
                ids = [f for f in gf if pred.get(f.id) is not None]
                if ids:
                    mm = zaehlmetriken([pred[f.id] for f in ids], [f.referenz for f in ids])
                    blk["gruppen"][g][k] = {"exakt": mm["exakt"], "mae": mm["mae"], "zuviel": mm["zuviel"], "zuwenig": mm["zuwenig"], "n": mm["folgen"]}
        erg["herkunft"][h] = blk
    for k, l in laufzeit.items():
        if l:
            ms = np.array([x for x, _ in l])
            s = np.array([y for _, y in l])
            erg["laufzeit"][k] = {"ms_je_s_video_median": float(np.median(ms / np.maximum(s, 1e-6))), "folgen": len(l)}
    # Kategorie-Auswertung realer Clips (Datensatzlabel nur zur Gruppierung)
    kat = {}
    ids_gem = {f.id for f in folgen}
    for f in (f for f in b["real"] if f.id in ids_gem):
        c = next((c for c in b["clips"] if c.id == f.id), None)
        k = c.kategorie if c else "?"
        for v, pred in verfahren.items():
            if pred.get(f.id) is not None:
                kat.setdefault(k, {}).setdefault(v, [0, 0])
                kat[k][v][0] += 1
                kat[k][v][1] += int(pred[f.id] == 1)
    erg["real_nach_kategorie"] = kat
    weg = {}
    for f, _, _, w in konf_daten:
        weg.setdefault(f.herkunft, {}).setdefault(w, 0)
        weg[f.herkunft][w] += 1
    erg["E_entscheidungsweg"] = weg
    # --- Fehlerarten getrennt (Pose, Perspektive, Regel, Zählung, Zeit; Winkel nicht Teil von X2) ---
    mk = {f.id: m for f, m, _, _ in konf_daten}
    arten = {}
    r13v = []
    for f in folgen:
        g = gruppe(f)
        for k, pred in verfahren.items():
            n = pred.get(f.id)
            if n is None:
                continue
            za = zeitabgleich(zeiten[k].get(f.id) or [], f.wahr)
            if n == f.referenz:
                art = "zeit" if (za["ohne_bezug"] or za["doppelt"]) and f.referenz else None
            elif mk[f.id]["praesenz"] < 0.8 or mk[f.id]["sicht"] < 0.5:
                art = "pose"
            elif g.startswith("perspektive") or (mk[f.id]["seitenansicht"] < 0.5 and n < f.referenz):
                art = "perspektive"
            elif f.referenz == 0 or g in ("teil", "voll_teil_voll", "abbruch", "voll_abbruch", "fremd", "fremd (nah verwandt)", "störung"):
                art = "regel"
            else:
                art = "zaehlung"
            if art:
                arten.setdefault(f.herkunft, {}).setdefault(k, {}).setdefault(art, 0)
                arten[f.herkunft][k][art] += 1
            if f.herkunft == "real" and n != f.referenz and not k.startswith(("Baseline", "X1:")):
                rz = zeiten[k].get(f.id) or []
                von = min([x for x, _ in rz], default=0.0)
                bis = max([y for _, y in rz], default=float(f.t[-1]))
                r13v.append({"video": f.id, "verfahren": f"R13-X2 {k}", "regel": "deadlift" if k.startswith("A") else k,
                             "erwartet": f.referenz, "erkannt": n, "zeitraum": {"von": round(von, 2), "bis": round(bis, 2)}})
    erg["fehlerarten"] = arten
    daten.schreibe_json(daten.AUSGABE / "abweichungen-r13v.json", r13v)
    daten.schreibe_json(daten.AUSGABE / "vergleich.json", erg)
    daten.schreibe_json(daten.AUSGABE / "abweichungen.json", {"format": "kydon.x2.abweichung.v1", "hinweis":
                        "Zeitbereiche, in denen die Verfahren A, C, D verschieden zählen; Eingabe für die Fehleranalyse (R13-V). Herkunft automatisch Mehrmodell, nicht geprüft.",
                        "folgen": abweichungen})
    # Markdown (nur aggregiert)
    md = [f"Parität A (Regelbrücke vs. R13-P) auf realen Clips: {paritaet['gleich']}/{paritaet['clips']} gleiche Zählung.\n",
          f"Gemeinsame Folgenmenge (A, C:{args.c}, D:{args.d}): {gemeinsam['nachher']} von {gemeinsam['vorher']}"
          f"{'' if gemeinsam['eingeschraenkt'] else ' (nicht eingeschränkt)'}.\n"]
    for h, blk in erg["herkunft"].items():
        md.append(f"\n### {h} ({blk['folgen']} Folgen, Gruppen: {', '.join(blk['personen'])})\n")
        zeilen = []
        for k, m in blk["verfahren"].items():
            zeilen.append({"Verfahren": k, "n": m.get("folgen"), "P": fmt(m, "precision"), "R": fmt(m, "recall"), "F1": fmt(m, "f1"),
                           "exakt": fmt(m, "exakt"), "MAE": fmt(m, "mae"), "zu viel": m.get("zuviel", "–"), "zu wenig": m.get("zuwenig", "–"),
                           "doppelt": m.get("doppelt", "–"), "übersehen": m.get("uebersehen", "–"), "ohne Bezug": m.get("ohne_bezug", "–")})
        md.append(tabelle(zeilen, ["Verfahren", "n", "P", "R", "F1", "exakt", "MAE", "zu viel", "zu wenig", "doppelt", "übersehen", "ohne Bezug"]))
        gz = []
        for g, gd in blk["gruppen"].items():
            z = {"Gruppe": g, "n": gd["folgen"], "Ref. Σ": gd["referenz_summe"]}
            for k in verfahren:
                if k in gd:
                    z[k] = f"{gd[k]['exakt']:.2f}"
            gz.append(z)
        md.append("\nexakt je Gruppe:\n\n" + tabelle(gz, ["Gruppe", "n", "Ref. Σ"] + list(verfahren)))
    (daten.AUSGABE / "vergleich.md").write_text("".join(md))
    print("".join(md))
    print(json.dumps({"laufzeit": erg["laufzeit"], "konfidenz": {k: {x: v[x] for x in ("n", "richtig", "brier", "ece", "auroc")} for k, v in konf.items()}, "stufen": stufen, "weg": weg}, indent=1))


if __name__ == "__main__":
    main()
