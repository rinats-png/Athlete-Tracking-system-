"""Negativkontrollen und Vergleichsfälle (methodischer Nachtrag des Betreibers zu R13-X2).

Drei streng getrennte Herkünfte – sie erscheinen in getrennten Tabellen und werden nie gemischt:

1. `real`           unveränderte MyDeadlift-Clips (Entwicklungsgruppe), Referenz 1 aus dem Datensatzaufbau.
2. `zusammengesetzt` aus realen Clips EINER Person gebaut (aneinandergehängt, Pausen eingefügt, Tempo
                    verändert, gekürzt, Teilbewegung gespiegelt). Bleibt in der Kreuzvalidierungsfalte dieser
                    Person. Referenz = Zahl der vollständigen Original-Clips darin (aus dem Datensatzaufbau);
                    Teil- und Abbruchstücke zählen 0. Wo ein Stück an der Umkehr geschnitten wird, kommt die
                    Schnittstelle aus dem automatisch abgeleiteten Bewegungsintervall (keine Referenz).
3. `synthetisch`    Bewegungsgenerator `tests/motion` (Wahrheit des Generators) – Perspektiven, fremde Übungen,
                    Störungen, Teilwiederholungen, Tempo.
4. `fremd_real`     3D-Kniebeugen (Zenodo 10.5281/zenodo.24918574, CC BY 4.0, Datensatz C), in eine seitliche
                    Kamera projiziert (künstlich verändert: Projektion). Für Kreuzheben ist die Erwartung 0.

Keine Sequenz enthält Teile verschiedener Personen; Testpersonen (S04, S07) kommen nirgends vor.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from . import merkmale as M
from .daten import DATEN, Clip

FPS = 30.0


@dataclass
class Folge:
    id: str
    herkunft: str  # real | zusammengesetzt | synthetisch | fremd_real
    art: str  # z. B. kette_3, pause, tempo_0.6, teil, abbruch, ruhe, fremd:kniebeuge, perspektive:frontal
    person: str  # Gruppierung der Kreuzvalidierung (synthetisch: 'SYN', fremd_real: 'C:<Person>')
    t: np.ndarray
    lm: np.ndarray  # [N, 33, 5]
    aspect: float
    referenz: int  # erwartete Zahl gezählter Kreuzheben-Wiederholungen
    wahr: list = field(default_factory=list)  # [(start, ende)] s der erwarteten Wiederholungen
    A: dict | None = None  # produktiver Regelzähler (R13-P bzw. Brücke)
    phasen: np.ndarray | None = None  # [N] Hilfsetikett Phase 0..1 / NaN (nur Training)
    aktiv: np.ndarray | None = None  # [N] Hilfsetikett 0/1 (nur Training)
    quelle: list = field(default_factory=list)  # Clip-Ids


def _etikett(c: Clip) -> tuple[np.ndarray, np.ndarray, tuple | None]:
    """Hilfsetiketten (aktiv, Phase) je Originalbild aus dem automatisch abgeleiteten Intervall."""
    n = len(c.t)
    aktiv = np.zeros(n, np.float32)
    phase = np.full(n, np.nan, np.float32)
    iv = M.bewegungsintervall(c.lm, c.aspect)
    if iv is None:
        return aktiv, phase, None
    a, u, e = iv
    if e <= a:
        return aktiv, phase, None
    aktiv[a: e + 1] = 1
    # Phase: Beginn 0 → Umkehr 0,5 → Ende 1
    if u > a:
        phase[a: u + 1] = 0.5 * (np.arange(a, u + 1) - a) / (u - a)
    if e > u:
        phase[u: e + 1] = 0.5 + 0.5 * (np.arange(u, e + 1) - u) / (e - u)
    return aktiv, phase, iv


def aus_clip(c: Clip) -> Folge:
    aktiv, phase, _ = _etikett(c)
    return Folge(id=c.id, herkunft="real", art="einzeln", person=c.person, t=c.t - c.t[0], lm=c.lm, aspect=c.aspect,
                 referenz=c.referenz, wahr=[(0.0, float(c.t[-1] - c.t[0]))], A=c.A.get("deadlift"), phasen=phase,
                 aktiv=aktiv, quelle=[c.id])


def _halten(lm_bild: np.ndarray, sek: float, rng: np.random.Generator) -> np.ndarray:
    n = max(1, int(round(sek * FPS)))
    out = np.repeat(lm_bild[None], n, axis=0).copy()
    out[:, :, :2] += rng.normal(0, 0.0015, out[:, :, :2].shape).astype(np.float32)  # Ruhe-Zittern
    return out


def _verbinde(teile: list[tuple[np.ndarray, np.ndarray, np.ndarray, int]]) -> tuple:
    """teile: (lm [n,33,5], aktiv [n], phase [n], wdh) → t, lm, aktiv, phase, wahre Intervalle."""
    lms, akt, pha, wahr = [], [], [], []
    t0 = 0
    for lm, a, p, w in teile:
        lms.append(lm), akt.append(a), pha.append(p)
        if w:
            wahr.append((t0 / FPS, (t0 + len(lm) - 1) / FPS))
        t0 += len(lm)
    lm = np.concatenate(lms)
    return np.arange(len(lm)) / FPS, lm, np.concatenate(akt), np.concatenate(pha), wahr


def _clipteil(c: Clip) -> tuple[np.ndarray, np.ndarray, np.ndarray, int]:
    a, p, _ = _etikett(c)
    return c.lm, a, p, 1


def _pause(lm: np.ndarray, sek: float, rng) -> tuple:
    h = _halten(lm, sek, rng)
    return h, np.zeros(len(h), np.float32), np.full(len(h), np.nan, np.float32), 0


def _teilbewegung(c: Clip, anteil: float) -> tuple | None:
    """Bis `anteil` des Wegs zur Umkehr, dann gespiegelt zurück: Teilwiederholung (zählt 0)."""
    _, _, iv = _etikett(c)
    if iv is None:
        return None
    a, u, _ = iv
    k = a + int(round(anteil * (u - a)))
    if k <= a + 2:
        return None
    hin = c.lm[: k + 1]
    lm = np.concatenate([hin, hin[::-1][1:]])
    return lm, np.zeros(len(lm), np.float32), np.full(len(lm), np.nan, np.float32), 0


def _abbruch(c: Clip, anteil: float) -> tuple | None:
    """Bewegung bricht bei `anteil` des Wegs zur Umkehr ab, Person bleibt stehen (zählt 0)."""
    _, _, iv = _etikett(c)
    if iv is None:
        return None
    a, u, _ = iv
    k = a + int(round(anteil * (u - a)))
    if k <= a + 2:
        return None
    lm = c.lm[: k + 1]
    return lm, np.zeros(len(lm), np.float32), np.full(len(lm), np.nan, np.float32), 0


def _tempo(t: np.ndarray, faktor: float) -> np.ndarray:
    return t / faktor


def zusammengesetzt(clips: list[Clip], seed: int = 7) -> list[Folge]:
    """Vergleichsfälle je Person (nur aus deren eigenen Clips)."""
    rng = np.random.default_rng(seed)
    aus: list[Folge] = []
    nach_person: dict[str, list[Clip]] = {}
    for c in clips:
        nach_person.setdefault(c.person, []).append(c)
    for person, cs in sorted(nach_person.items()):
        cs = sorted(cs, key=lambda c: c.id)
        nr = 0

        def neu(art, teile, quelle, tempo=1.0):
            nonlocal nr
            t, lm, akt, pha, wahr = _verbinde(teile)
            t = _tempo(t, tempo)
            wahr = [(s / tempo, e / tempo) for s, e in wahr]
            aus.append(Folge(id=f"{person}-{art}-{nr:02d}", herkunft="zusammengesetzt", art=art, person=person, t=t, lm=lm,
                             aspect=cs[0].aspect, referenz=len(wahr), wahr=wahr, phasen=pha, aktiv=akt,
                             quelle=[c.id for c in quelle]))
            nr += 1

        def zieh(k):
            idx = rng.choice(len(cs), size=min(k, len(cs)), replace=False)
            return [cs[i] for i in idx]

        # 0 Wiederholungen: Ruhe aus der Ausgangshaltung (real gezittert), 4 s
        for c in zieh(2):
            neu("ruhe", [_pause(c.lm[0], 4.0, rng)], [c])
        # Ketten verschiedener Länge (mehrere Wiederholungen hintereinander)
        for n in (2, 3, 4, 5, 6):
            if n > len(cs):
                continue
            for _ in range(2):
                q = zieh(n)
                neu(f"kette_{len(q)}", [_clipteil(c) for c in q], q)
        # Pausen zwischen den Wiederholungen
        for _ in range(2):
            q = zieh(3)
            teile = []
            for i, c in enumerate(q):
                teile.append(_clipteil(c))
                if i < len(q) - 1:
                    teile.append(_pause(c.lm[-1], float(rng.uniform(1.5, 4.0)), rng))
            neu("pause", teile, q)
        # Geschwindigkeiten (Einzelclip und Kette)
        for f in (0.6, 1.6, 2.2):
            q = zieh(1)
            neu(f"tempo_{f}", [_clipteil(q[0])], q, tempo=f)
            q = zieh(3)
            neu(f"tempo_{f}", [_clipteil(c) for c in q], q, tempo=f)
        # Teilwiederholungen: allein (0) und zwischen zwei vollen (2)
        for anteil in (0.3, 0.5):
            q = zieh(3)
            tb = _teilbewegung(q[0], anteil)
            if tb is not None:
                neu(f"teil_{anteil}", [tb], q[:1])
                if len(q) >= 3:
                    neu(f"voll_teil_voll_{anteil}", [_clipteil(q[1]), tb, _clipteil(q[2])], q)
        # Abbrüche: Bewegung bricht ab, Person bleibt stehen
        for anteil in (0.4, 0.7):
            q = zieh(2)
            ab = _abbruch(q[0], anteil)
            if ab is not None:
                neu(f"abbruch_{anteil}", [ab, _pause(ab[0][-1], 2.0, rng)], q[:1])
                if len(q) >= 2:
                    neu(f"voll_abbruch_{anteil}", [_clipteil(q[1]), ab, _pause(ab[0][-1], 2.0, rng)], q)
    return aus


# --- Datensatz C: 3D-Kniebeugen, seitlich projiziert -------------------------------------------------

C_WURZEL = DATEN / "C-squat-3d-keypoints" / "extracted" / "dataset" / "preprocessed_data"
C_ZUORDNUNG = {"Nose": 0, "LShoulder": 11, "RShoulder": 12, "LElbow": 13, "RElbow": 14, "LWrist": 15, "RWrist": 16,
               "LHip": 23, "RHip": 24, "LKnee": 25, "RKnee": 26, "LAnkle": 27, "RAnkle": 28, "LHeel": 29, "RHeel": 30,
               "LBigToe": 31, "RBigToe": 32}
C_PERSONEN = {"A": range(1, 7), "B": range(7, 14), "C": range(14, 21), "D": range(21, 34, 2), "E": range(22, 35, 2),
              "F": range(35, 42), "G": range(42, 49), "H": range(49, 56), "I": range(56, 63), "J": range(63, 70),
              "K": range(70, 77), "L": range(77, 84), "M": range(84, 91), "N": range(91, 98), "O": range(98, 105),
              "P": range(105, 112), "Q": range(112, 119), "R": [119, 120, 121, 123, 124, 125, 126], "S": range(127, 134)}


def _lies_trc(pfad: Path) -> tuple[np.ndarray, dict[str, np.ndarray], float]:
    zeilen = pfad.read_text().splitlines()
    rate = float(zeilen[2].split("\t")[0])
    namen = [n for n in zeilen[3].split("\t")[2:] if n.strip()]
    daten = np.array([[float(v) if v.strip() else np.nan for v in z.split("\t")[: 2 + 3 * len(namen)]] for z in zeilen[5:] if z.strip()])
    t = daten[:, 1]
    pkt = {n: daten[:, 2 + 3 * i: 5 + 3 * i] for i, n in enumerate(namen)}
    return t, pkt, rate


def fremd_kniebeugen(max_aufnahmen: int | None = None) -> list[Folge]:
    """Reale Kniebeugen (Datensatz C), orthografisch in eine seitliche Kamera projiziert.

    Erwartung für Kreuzheben: 0 (fremde Übung). Mitgeführt wird die Zahl der Kniebeugen laut `reps.csv`
    (automatische Segmentierung der Datensatz-Pipeline, Herkunft «automatisch Einzelmodell», keine Referenz).
    """
    aus = []
    person_von = {f"p{i}": p for p, r in C_PERSONEN.items() for i in r}
    ordner = sorted([d for d in C_WURZEL.glob("p*") if (d / "points3d.trc").exists()], key=lambda d: int(d.name[1:]))
    for d in ordner[: max_aufnahmen or None]:
        try:
            t, pkt, _ = _lies_trc(d / "points3d.trc")
        except Exception:
            continue
        n = len(t)
        welt = np.full((n, 33, 3), np.nan)
        for name, idx in C_ZUORDNUNG.items():
            if name in pkt:
                welt[:, idx] = pkt[name]
        quer = np.nanmedian(welt[:, 23] - welt[:, 24], axis=0)  # links − rechts
        quer[1] = 0
        quer /= np.linalg.norm(quer) + 1e-9
        oben = np.array([0.0, 1.0, 0.0])
        vor = np.cross(quer, oben)  # Blickrichtung (rechtshändig: links × oben = vorn? Vorzeichen egal, Merkmale vereinheitlichen)
        x = welt @ vor
        y = -(welt @ oben)
        hoehe = np.nanmax(-y) - np.nanmin(-y)
        sx = 0.5 + (x - np.nanmedian(x)) / (2.2 * hoehe)
        sy = 0.5 + (y - np.nanmedian(y)) / (1.6 * hoehe)
        lm = np.zeros((n, 33, 5), np.float32)
        lm[:, :, 0], lm[:, :, 1] = sx, sy
        lm[:, :, 2] = 0
        vis = np.where(np.isnan(sx), 0.0, 0.95)
        # nicht zugeordnete Punkte (Augen, Ohren, Mund, Finger) bei Nase bzw. Hand, unsichtbar
        for j in range(33):
            if j not in C_ZUORDNUNG.values():
                quelle = 0 if j <= 10 else (15 if j % 2 else 16)
                lm[:, j, :2] = lm[:, quelle, :2]
                vis[:, j] = 0.2
        lm[:, :, 3] = vis
        lm[:, :, 4] = 1.0
        lm[np.isnan(lm[:, 23, 0])] = np.nan
        reps = []
        rp = d / "reps.csv"
        if rp.exists():
            for z in rp.read_text().splitlines()[1:]:
                if z.strip():
                    _, s, e = z.split(",")
                    reps.append((float(s) / 29.97, float(e) / 29.97))
        f = Folge(id=f"C-{d.name}", herkunft="fremd_real", art="fremd:kniebeuge", person=f"C:{person_von.get(d.name, '?')}",
                  t=t - t[0], lm=lm, aspect=1.0, referenz=0, wahr=[], aktiv=np.zeros(n, np.float32),
                  phasen=np.full(n, np.nan, np.float32), quelle=[d.name])
        f.kniebeugen_auto = len(reps)  # type: ignore[attr-defined]
        f.kniebeugen_intervalle = reps  # type: ignore[attr-defined]
        aus.append(f)
    return aus


# --- Synthetisch ---------------------------------------------------------------------------------------

def synth_spez() -> list[dict]:
    """Szenarien für den Generator (Herkunft «synthetisch»)."""
    sp = []
    koerper = ["mittel", "langbeinig", "langer_rumpf", "gross_langarmig", "klein_breit"]
    seed = 100

    def s(name, **kw):
        nonlocal seed
        seed += 1
        sp.append({"name": name, "szenario": {"seed": seed, **kw}})

    for i, k in enumerate(koerper):
        for n in (0, 1, 3, 6):
            if n == 0:
                s(f"kreuzheben_0_{k}", stoerung="stehen", koerper=k, perspektive="seitlich")
            else:
                s(f"kreuzheben_{n}_{k}", uebung="kreuzheben", wdh=n, koerper=k, perspektive="seitlich")
        s(f"kreuzheben_teil_{k}", uebung="kreuzheben", wdh=3, koerper=k, perspektive="seitlich", teilwdh=[{"nach": 1, "anteil": 0.4}])
        for tempo in (0.6, 1.8):
            s(f"kreuzheben_tempo{tempo}_{k}", uebung="kreuzheben", wdh=4, koerper=k, tempo=tempo, perspektive="seitlich")
        s(f"kreuzheben_pause_{k}", uebung="kreuzheben", wdh=4, koerper=k, perspektive="seitlich", mitten=[{"nach": 2, "stoerung": "stehen"}])
        for p in ("frontal", "schraeg", "seitlich_rechts", "schraeg_hinten"):
            s(f"kreuzheben_persp_{p}_{k}", uebung="kreuzheben", wdh=4, koerper=k, perspektive=p)
        for u in ("kniebeuge", "rumaenisches_kreuzheben", "hip_thrust", "ausfallschritt", "schulterdruecken",
                  "hampelmann", "rudern_vorgebeugt", "kettlebell_swing", "bizepscurl", "liegestuetz"):
            s(f"fremd_{u}_{k}", uebung=u, wdh=4, koerper=k, perspektive="seitlich")
        for st in ("gehen", "aufheben", "ablegen", "satzvorbereitung", "hinsetzen_aufstehen", "dehnen"):
            s(f"stoerung_{st}_{k}", stoerung=st, koerper=k, perspektive="seitlich")
    return sp


def aus_synth(eintrag: dict) -> Folge:
    """Ausgabe der Regelbrücke → Folge. Referenz = vollständige Kreuzheben-Wiederholungen der Wahrheit."""
    bilder = eintrag["bilder"]
    t = np.array([b["t"] for b in bilder])
    lm = np.full((len(bilder), 33, 5), np.nan, np.float32)
    for i, b in enumerate(bilder):
        if b["lm"]:
            a = np.asarray(b["lm"], np.float32)
            lm[i, :, :4] = a
            lm[i, :, 4] = 1
    sz = eintrag["szenario"]
    ist_kh = sz.get("uebung") == "kreuzheben"
    wdh = eintrag["wahrheit"]["wdh"]
    voll = [(w["start"], w["ende"]) for w in wdh if w["vollstaendig"]] if ist_kh else []
    aktiv = np.zeros(len(t), np.float32)
    phase = np.full(len(t), np.nan, np.float32)
    if ist_kh:
        for w in wdh:
            if not w["vollstaendig"]:
                continue
            innen = (t >= w["start"]) & (t <= w["ende"])
            aktiv[innen] = 1
            vor = innen & (t <= w["umkehr"])
            phase[vor] = 0.5 * (t[vor] - w["start"]) / max(1e-6, w["umkehr"] - w["start"])
            nach = innen & (t > w["umkehr"])
            phase[nach] = 0.5 + 0.5 * (t[nach] - w["umkehr"]) / max(1e-6, w["ende"] - w["umkehr"])
    name = eintrag["name"]
    if name.startswith("fremd_"):
        art = "fremd:" + sz["uebung"]
    elif name.startswith("stoerung_"):
        art = "stoerung:" + sz["stoerung"]
    elif "_persp_" in name:
        art = "perspektive:" + sz["perspektive"]
    elif "_teil_" in name:
        art = "teil"
    elif "_tempo" in name:
        art = "tempo"
    elif "_pause_" in name:
        art = "pause"
    else:
        art = f"anzahl_{len(voll)}"
    return Folge(id=f"SYN-{name}", herkunft="synthetisch", art=art, person=f"SYN:{sz.get('koerper', 'mittel')}", t=t - t[0],
                 lm=lm, aspect=float(eintrag["aspect"]), referenz=len(voll), wahr=voll, A=eintrag.get("A"),
                 phasen=phase, aktiv=aktiv, quelle=[name])


# --- Datensatz M: Kurzhantel-Kniebeugen bis zur Ermüdung (Zenodo 23979972, CC BY 4.0), Markerdaten -------

M_WURZEL = DATEN / "M-fatigue-squat" / "extracted" / "Fatigue_Squat_2026_dataset" / "Fatigue_Squat_2026_dataset" / "participants"
M_ZUORDNUNG = {"Left_acromioclavicular_joint": 11, "Right_acromioclavicular_joint": 12, "Left_olecranon": 13,
               "Right_olecranon": 14, "Left_ulna_head": 15, "Right_ulna_head": 16, "Left_greater_trochanter": 23,
               "Right_greater_trochanter": 24, "Left_lateral_epicondyle": 25, "Right_lateral_epicondyle": 26,
               "Left_lateral_malleolus": 27, "Right_lateral_malleolus": 28, "Left_calcaneal_tuberosity": 29,
               "Right_calcaneal_tuberosity": 30, "Left_toe_distal_phalanx": 31, "Right_toe_distal_phalanx": 32}


def _projiziere_seitlich(welt: np.ndarray, oben_achse: int) -> np.ndarray:
    """Weltpunkte [n, 33, 3] → Bildpunkte einer orthografischen seitlichen Kamera, MediaPipe-ähnlich [n, 33, 5]."""
    n = len(welt)
    oben = np.zeros(3)
    oben[oben_achse] = 1.0
    quer = np.nanmedian(welt[:, 23] - welt[:, 24], axis=0)
    quer[oben_achse] = 0
    quer /= np.linalg.norm(quer) + 1e-9
    vor = np.cross(quer, oben)
    x = welt @ vor
    y = -(welt @ oben)
    hoehe = np.nanmax(-y) - np.nanmin(-y)
    lm = np.zeros((n, 33, 5), np.float32)
    lm[:, :, 0] = 0.5 + (x - np.nanmedian(x)) / (2.2 * hoehe)
    lm[:, :, 1] = 0.5 + (y - np.nanmedian(y)) / (1.6 * hoehe)
    lm[:, :, 3] = np.where(np.isnan(lm[:, :, 0]), 0.0, 0.95)
    lm[:, :, 4] = 1.0
    return lm


def fremd_mocap(max_personen: int | None = None) -> list[Folge]:
    """Reale Kniebeugen-Sätze (Markerdaten, 100 Hz → 30 Hz), seitlich projiziert. Herkunft «reale Punktdaten»:
    validiert nur die nachgelagerte Zähllogik, nicht die Kameraerkennung. Erwartung für Kreuzheben: 0.
    Referenz der Kniebeugen: `squat_repetitions.csv` (Beginn, Tiefpunkt, Ende je Wiederholung) des Datensatzes."""
    import gzip

    aus = []
    personen = sorted(d for d in M_WURZEL.glob("S*") if d.is_dir())[: max_personen or None]
    for d in personen:
        reps_alle: dict[str, list] = {}
        rp = d / "squat_repetitions.csv"
        if rp.exists():
            for z in rp.read_text().splitlines()[1:]:
                if z.strip():
                    tr, _, s, b, e = z.split(",")
                    reps_alle.setdefault(tr, []).append((float(s), float(b), float(e)))
        for datei in sorted(d.glob("P*_markers.csv.gz")):
            trial = datei.name.split("_")[0]
            if trial not in reps_alle:
                continue
            with gzip.open(datei, "rt") as fh:
                kopf = fh.readline().strip().split(",")
                roh = np.loadtxt(fh, delimiter=",", dtype=np.float64, ndmin=2)
            roh = roh[::3]  # 100 Hz → 33,3 Hz
            t = roh[:, 0]
            welt = np.full((len(t), 33, 3), np.nan)
            spalte = {n: i for i, n in enumerate(kopf)}
            for name, j in M_ZUORDNUNG.items():
                if f"{name}_x" in spalte:
                    i = spalte[f"{name}_x"]
                    welt[:, j] = roh[:, i: i + 3]
            for name, j in (("Right_temporal_bone", 0), ("Left_temporal_bone", 0)):
                if f"{name}_x" in spalte:
                    i = spalte[f"{name}_x"]
                    welt[:, 0] = roh[:, i: i + 3] if np.isnan(welt[:, 0, 0]).all() else 0.5 * (welt[:, 0] + roh[:, i: i + 3])
            lm = _projiziere_seitlich(welt, oben_achse=2)
            for j in range(33):
                if j not in M_ZUORDNUNG.values() and j != 0:
                    q = 0 if j <= 10 else (15 if j % 2 else 16)
                    lm[:, j, :2] = lm[:, q, :2]
                    lm[:, j, 3] = 0.2
            lm[np.isnan(lm[:, 23, 0])] = np.nan
            t0 = t[0]
            reps = [(s - t0, e - t0) for s, _, e in reps_alle[trial]]
            f = Folge(id=f"M-{d.name}-{trial}", herkunft="fremd_real", art="fremd:kniebeuge_mocap", person=f"M:{d.name}",
                      t=t - t0, lm=lm, aspect=1.0, referenz=0, wahr=[], aktiv=np.zeros(len(t), np.float32),
                      phasen=np.full(len(t), np.nan, np.float32), quelle=[f"{d.name}/{trial}"])
            f.kniebeugen_auto = len(reps)  # type: ignore[attr-defined]
            f.kniebeugen_intervalle = reps  # type: ignore[attr-defined]
            f.kniebeugen_tief = [b - t0 for _, b, _ in reps_alle[trial]]  # type: ignore[attr-defined]
            aus.append(f)
    return aus
