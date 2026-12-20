#!/usr/bin/env python3
"""R13-L: Restrisiko der abstrahierten Darstellung messen – wie gut lassen sich Personen wiedererkennen?

  python restrisiko.py --csv <MyDeadlift Extracted_keypoints.csv> --punkte <Liste realer Punktdateien>
                       --manifest <B-mydeadlift/manifest.json> --synth <Ordner> --aus <json>

Nur lokal, nur Kennzahlen. Es werden keine Werte einzelner Personen ausgegeben,
nur Trefferquoten, Zufallsniveau, Permutations-p-Werte und AUC.

Gesperrt: Die Testpersonen S04 und S07 (60 MyDeadlift-Testvideos). Ihre Zeilen
und Dateien werden beim Einlesen anhand des Namens verworfen, bevor ein Wert
gelesen wird.

Versuche
A  Bewegungsmerkmale (Gelenkwinkelverläufe Knie, Hüfte, Rücken aus der
   Datensatz-CSV, 131 Entwicklungsvideos, 5 Personen). Winkel bleiben bei der
   Normalisierung exakt erhalten (Prüffälle) – das Ergebnis gilt deshalb
   unverändert auch für die normalisierte Darstellung.
   A1 Wiedererkennung, geschichtete 5-fache Kreuzvalidierung (gleiche Sitzung, optimistisch)
   A2 Wiedererkennung über Technikklassen hinweg (Training auf zwei Klassen, Test auf der dritten)
   A3 Verifikation mit personengetrennter Aufteilung (Merkmalsskalierung/LDA auf 3 Personen,
      Prüfung «gleiche/andere Person» nur an den 2 übrigen; alle 10 Aufteilungen)
   A4 wie A2, nur Zeitmerkmale (Dauer, Lage der Extremwerte) – Tempo als Merkmal
B  Körperproportionen aus realen Punktdateien (MediaPipe-Welt 3D, sonst 2D),
   vor und nach der Normalisierung.
C  Synthetische Population (5 Körperbauten): Proportionen und Winkelverläufe
   vor/nach Normalisierung – zeigt, dass Proportionen über die Bewegung
   (Winkel) durchscheinen, auch wenn die Längen normiert sind.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis  # noqa: E402
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.metrics import roc_auc_score  # noqa: E402
from sklearn.model_selection import StratifiedKFold  # noqa: E402
from sklearn.neighbors import KNeighborsClassifier  # noqa: E402
from sklearn.pipeline import make_pipeline  # noqa: E402
from sklearn.preprocessing import StandardScaler  # noqa: E402

import punkte  # noqa: E402
import skelett  # noqa: E402

GESPERRT = {"S04", "S07"}
RNG = np.random.default_rng(20261220)


def person_aus_name(name: str) -> str | None:
    m = re.search(r"_(S\d\d)_", name)
    return m.group(1) if m else None


# ---------------------------------------------------------------- Merkmale

def verlauf_merkmale(kurven: dict[str, np.ndarray], stuetz: int = 10) -> tuple[np.ndarray, np.ndarray]:
    """Form- und Zeitmerkmale je Video. → (alle Merkmale, nur Zeitmerkmale)."""
    form, zeit = [], []
    n = len(next(iter(kurven.values())))
    zeit.append(float(n))
    for k, w in kurven.items():
        w = np.asarray(w, float)
        ok = ~np.isnan(w)
        if ok.sum() < 3:
            w = np.zeros(n)
            ok = np.ones(n, bool)
        w = np.interp(np.arange(n), np.where(ok)[0], w[ok])
        form += [w.min(), w.max(), w.mean(), w.std(), w.max() - w.min()]
        form += list(np.interp(np.linspace(0, n - 1, stuetz), np.arange(n), w))
        zeit += [np.argmin(w) / n, np.argmax(w) / n]
    return np.array(form + zeit), np.array(zeit)


def lade_csv(pfad: Path) -> dict[str, dict]:
    videos: dict[str, dict] = {}
    with open(pfad, encoding="utf-8") as f:
        for row in csv.DictReader(f, delimiter=";"):
            v = row["Video"]
            p = person_aus_name(v)
            if p is None or p in GESPERRT:
                continue  # gesperrte Testpersonen: verworfen, bevor ein Wert gelesen wird
            d = videos.setdefault(v, {"person": p, "klasse": row["Label"], "werte": defaultdict(list)})
            for k in ("Sudut_Lutut", "Sudut_Pinggul", "Sudut_Punggung_Vertikal"):
                d["werte"][k].append(float(row[k].replace(",", ".")))
    return videos


# ---------------------------------------------------------------- Auswertung

def modelle():
    return {
        "knn1": make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=1)),
        "logreg": make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
    }


def trefferquote_cv(X, y, splits, modell) -> float:
    richtig = 0
    gesamt = 0
    for tr, te in splits:
        m = modell()
        m.fit(X[tr], y[tr])
        richtig += int((m.predict(X[te]) == y[te]).sum())
        gesamt += len(te)
    return richtig / gesamt


def mit_permutation(X, y, splits, modell, n_perm: int = 200) -> dict:
    echt = trefferquote_cv(X, y, splits, modell)
    perm = []
    for _ in range(n_perm):
        yp = RNG.permutation(y)
        perm.append(trefferquote_cv(X, yp, splits, modell))
    perm = np.array(perm)
    werte, anz = np.unique(y, return_counts=True)
    return {
        "trefferquote": round(echt, 3),
        "zufall_gleichverteilt": round(1 / len(werte), 3),
        "mehrheitsklasse": round(anz.max() / len(y), 3),
        "permutation_mittel": round(float(perm.mean()), 3),
        "permutation_p95": round(float(np.percentile(perm, 95)), 3),
        "p_wert": round(float((1 + (perm >= echt).sum()) / (1 + n_perm)), 4),
        "n": int(len(y)),
    }


def klassen_splits(gruppen: np.ndarray):
    for g in np.unique(gruppen):
        yield np.where(gruppen != g)[0], np.where(gruppen == g)[0]


def verifikation(X, personen) -> dict:
    """Personengetrennt: Skalierung + LDA auf 3 Personen, AUC gleich/anders auf den 2 übrigen."""
    ps = sorted(set(personen))
    aucs = []
    for test in combinations(ps, 2):
        tr = np.array([p not in test for p in personen])
        te = ~tr
        sc = StandardScaler().fit(X[tr])
        lda = LinearDiscriminantAnalysis(n_components=min(2, len(ps) - 3 + 1)).fit(sc.transform(X[tr]), personen[tr])
        Z = lda.transform(sc.transform(X[te]))
        pt = personen[te]
        d, gleich = [], []
        for i, j in combinations(range(len(Z)), 2):
            d.append(-np.linalg.norm(Z[i] - Z[j]))
            gleich.append(pt[i] == pt[j])
        aucs.append(roc_auc_score(gleich, d))
    return {"auc_mittel": round(float(np.mean(aucs)), 3), "auc_min": round(float(np.min(aucs)), 3), "auc_max": round(float(np.max(aucs)), 3), "aufteilungen": len(aucs), "zufall": 0.5}


# ---------------------------------------------------------------- Proportionen

PROP = [
    (("huefte_l", "knie_l"), ("knie_l", "knoechel_l")),
    (("huefte_l", "knie_l"), ("huefte_l", "schulter_l")),
    (("schulter_l", "ellbogen_l"), ("ellbogen_l", "handgelenk_l")),
    (("schulter_l", "ellbogen_l"), ("huefte_l", "knie_l")),
    (("hueftmitte", "huefte_l"), ("huefte_l", "schulter_l")),
]


def proportionen(kern: np.ndarray) -> np.ndarray:
    l = skelett.segmentlaengen(kern)

    def seg(schluessel):
        # beide Seiten zusammen (Median), damit die abgewandte Seite fehlen darf
        rechts = (schluessel[0].replace("_l", "_r"), schluessel[1].replace("_l", "_r"))
        vals = np.concatenate([l[schluessel], l.get(rechts, np.array([]))])
        return np.nanmedian(vals)

    def schulterbreite():
        return np.nanmedian(np.linalg.norm(kern[:, skelett.K["schulter_l"]] - kern[:, skelett.K["schulter_r"]], axis=1))

    out = [seg(zaehler) / seg(nenner) for zaehler, nenner in PROP]
    out.append(schulterbreite() / seg(("huefte_l", "schulter_l")))
    # auf 6 Stellen runden: nach der Normalisierung konstante Verhältnisse sollen konstant sein und
    # nicht durch Gleitkommarauschen (das die Standardisierung aufbläst) scheinbar trennen
    return np.round(np.array(out), 6)


def versuch_b(dateien: list[Path], h2p: dict[str, str]) -> dict:
    zeilen = []
    for f in dateien:
        pfad = h2p.get(f.stem, "")
        person = person_aus_name(Path(pfad).name)
        if person is None or person in GESPERRT:
            continue
        klasse = Path(pfad).name.split("_")[0]
        seq = punkte.lade(f)
        art = "3d" if seq.p3 is not None and not np.isnan(seq.p3).all() else "2d"
        kern = seq.p3 if art == "3d" else seq.p2
        norm = skelett.normalisiere(kern, "fest" if art == "3d" else "faktor")
        zeilen.append({"person": person, "klasse": klasse, "art": art, "quelle": "altpose" if "altpose" in str(f) else "mediapipe",
                       "vor": proportionen(kern), "nach": proportionen(norm)})
    erg: dict = {"dateien": len(zeilen)}
    for art in ("3d", "2d"):
        z = [r for r in zeilen if r["art"] == art]
        ps = sorted({r["person"] for r in z})
        erg[art] = {"videos": len(z), "personen": len(ps)}
        if len(ps) < 2 or len(z) < 6:
            erg[art]["hinweis"] = "zu wenige Personen/Videos für eine Klassifikation"
            continue
        y = np.array([r["person"] for r in z])
        minklasse = min(np.unique(y, return_counts=True)[1])
        k = min(5, minklasse)
        if k < 2:
            erg[art]["hinweis"] = "eine Person mit nur einem Video"
            continue
        splits = list(StratifiedKFold(k, shuffle=True, random_state=1).split(np.zeros(len(y)), y))
        for wann in ("vor", "nach", "nach_nur_baumsegmente"):
            X = np.nan_to_num(np.array([r["nach" if wann != "vor" else "vor"] for r in z]))
            if wann == "nach_nur_baumsegmente":
                X = X[:, : len(PROP)]
            erg[art][wann] = mit_permutation(X, y, splits, lambda: modelle()["knn1"], 100)
            erg[art][f"{wann}_streuung_zwischen_personen_cv"] = round(float(np.mean(np.std([X[y == p].mean(0) for p in ps], axis=0) / (np.abs(X.mean(0)) + 1e-9))), 4)
    return erg


# ---------------------------------------------------------------- synthetisch

def versuch_c(ordner: Path) -> dict:
    zeilen = []
    for f in sorted(ordner.glob("pop_*.punkte.json")):
        teile = f.name.split("_")
        # pop_<koerper…>_<uebung>_<seed>.punkte.json
        seed = teile[-1].split(".")[0]
        uebung = teile[-2]
        koerper = "_".join(teile[1:-2])
        seq = punkte.lade(f)
        norm = skelett.normalisiere(seq.p3, "fest")
        w = skelett.alle_winkel(norm, True)
        kurven = {k: w[k] for k in ("knie_l", "huefte_l", "rumpf")}
        merk, _ = verlauf_merkmale(kurven)
        zeilen.append({"koerper": koerper, "uebung": uebung, "seed": seed, "vor": proportionen(seq.p3), "nach": proportionen(norm), "winkel": merk})
    if not zeilen:
        return {"hinweis": "keine synthetische Population gefunden"}
    y = np.array([r["koerper"] for r in zeilen])
    gruppen = np.array([r["seed"] for r in zeilen])
    splits = list(klassen_splits(gruppen))  # Wiederholungen (Seeds) getrennt
    erg = {"aufnahmen": len(zeilen), "koerperbauten": len(set(y))}
    for name, key, spalten in (("proportionen_vor", "vor", None), ("proportionen_nach", "nach", None),
                               ("proportionen_nach_nur_baumsegmente", "nach", slice(0, len(PROP))),
                               ("schulterbreite_nach", "nach", slice(len(PROP), len(PROP) + 1)),
                               ("winkelverlauf_nach_normalisierung", "winkel", None)):
        X = np.nan_to_num(np.array([r[key] for r in zeilen]))
        if spalten is not None:
            X = X[:, spalten]
        erg[name] = mit_permutation(X, y, splits, lambda: modelle()["knn1"], 100)
    return erg


# ---------------------------------------------------------------- Hauptteil

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--punkte", help="Datei mit einer Punktdatei je Zeile")
    ap.add_argument("--synth")
    ap.add_argument("--aus", required=True)
    a = ap.parse_args()

    ergebnis: dict = {"format": "kydon.restrisiko.v1", "gesperrt": sorted(GESPERRT)}

    # A: Bewegungsmerkmale aus der Datensatz-CSV
    videos = lade_csv(Path(a.csv))
    namen = sorted(videos)
    X, Xt, y, klassen = [], [], [], []
    for v in namen:
        d = videos[v]
        f, t = verlauf_merkmale({k: np.array(w) for k, w in d["werte"].items()})
        X.append(f)
        Xt.append(t)
        y.append(d["person"])
        klassen.append(d["klasse"])
    X, Xt, y, klassen = np.array(X), np.array(Xt), np.array(y), np.array(klassen)
    A: dict = {"videos": len(y), "personen": len(set(y)), "klassen": sorted(set(klassen)), "merkmale": int(X.shape[1])}
    cv5 = list(StratifiedKFold(5, shuffle=True, random_state=1).split(X, y))
    for name in ("knn1", "logreg"):
        A[f"A1_{name}"] = mit_permutation(X, y, cv5, lambda n=name: modelle()[n], 200)
        A[f"A2_{name}"] = mit_permutation(X, y, list(klassen_splits(klassen)), lambda n=name: modelle()[n], 200)
    A["A3_verifikation_lda"] = verifikation(X, y)
    A["A4_nur_zeit_knn1"] = mit_permutation(Xt, y, list(klassen_splits(klassen)), lambda: modelle()["knn1"], 200)
    # Kontrolle: Technikklasse statt Person (zeigt, dass die Merkmale nicht nur Person tragen)
    A["kontrolle_klasse_aus_bewegung_knn1"] = mit_permutation(X, klassen, cv5, lambda: modelle()["knn1"], 100)
    ergebnis["A_bewegung"] = A

    # B: Proportionen aus realen Punktdateien
    if a.punkte:
        m = json.loads(Path(a.manifest).read_text())
        h2p = {f["sha256"]: f["pfad"] for f in m["dateien"]}
        dateien = [Path(z.strip()) for z in Path(a.punkte).read_text().splitlines() if z.strip()]
        ergebnis["B_proportionen_real"] = versuch_b(dateien, h2p)

    # C: synthetische Population
    if a.synth:
        ergebnis["C_synthetisch"] = versuch_c(Path(a.synth))

    Path(a.aus).parent.mkdir(parents=True, exist_ok=True)
    Path(a.aus).write_text(json.dumps(ergebnis, ensure_ascii=False, indent=1))
    print(json.dumps(ergebnis, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
