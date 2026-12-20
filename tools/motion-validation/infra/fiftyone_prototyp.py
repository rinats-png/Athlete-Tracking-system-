#!/usr/bin/env python3
"""FiftyOne-Prototyp für die R13-Validierung (R13-Nachtrag Nr. 9) – lokal, ohne Konto, ohne Telemetrie.

Baut aus einem Manifest einen FiftyOne-Datensatz:
  - Videos mit Metadaten: Person, Übung, Perspektive, Datensatz, Gruppe (entwicklung/validierung/test)
  - Körperpunkte je Bild als Keypoints (MediaPipe-33-Skelett), wenn eine Punktdatei angegeben ist
  - Vorhersage gegen Referenz (Wiederholungen), Zählfehler, Fehlzählungs-Markierung
  - gespeicherte Filteransichten (Fehlzählungen, Testgruppe, je Perspektive)
  - exakte Duplikate über Datei-Prüfsumme, Ähnlichkeit/Fast-Duplikate über ein einfaches
    CPU-Merkmal (Graustufen-Miniaturen aus 8 Bildern; kein neuronales Modell, keine GPU)
  - Messwerte: Laufzeit, Speicher (RSS Python + mongod + App), Platz der Datenbank

Datenschutz: keine Uploads. Die FiftyOne-App wird nur auf 127.0.0.1 gestartet.
Telemetrie: FIFTYONE_DO_NOT_TRACK=true wird hier erzwungen.

Manifest (JSON-Liste):
  [{"video": "/pfad/a.mp4", "person": "P01", "uebung": "kreuzheben", "perspektive": "seitlich",
    "datensatz": "mydeadlift", "gruppe": "entwicklung", "wdh_referenz": 1, "wdh_vorhersage": 1,
    "referenz_herkunft": "datensatzlabel", "punkte": "/pfad/a.punkte.json"}]
Punktdatei (kydon-Zwischenformat, wie von R13-P geplant; Felder werden tolerant gelesen):
  {"fps": 30, "bilder": [{"bild": 1, "t_ms": 0, "punkte": [[x, y, sichtbarkeit], ... 33×]}]}
  x/y normiert 0..1. Fehlt ein Bild, bleibt es leer.

Aufruf (Python aus /home/user/kydon-daten/_venv-fiftyone):
  python -I fiftyone_prototyp.py --probe-erzeugen DIR      # selbst erzeugte Probe (synthetisch)
  python -I fiftyone_prototyp.py --manifest M.json [--name N] [--persistent] [--app-test] [--bericht B.json]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import subprocess
import sys
import time
from pathlib import Path

os.environ["FIFTYONE_DO_NOT_TRACK"] = "true"
DATEN = Path(os.environ.get("KYDON_DATEN", "/home/user/kydon-daten"))
os.environ.setdefault("FIFTYONE_DATABASE_DIR", str(DATEN / "_fiftyone" / "db"))
os.environ.setdefault("FIFTYONE_DEFAULT_DATASET_DIR", str(DATEN / "_fiftyone" / "datasets"))

# MediaPipe-Pose-Verbindungen (33 Punkte), für die Skelettdarstellung in der App
MP_KANTEN = [
    (0, 1), (1, 2), (2, 3), (3, 7), (0, 4), (4, 5), (5, 6), (6, 8), (9, 10),
    (11, 12), (11, 13), (13, 15), (15, 17), (15, 19), (15, 21), (17, 19),
    (12, 14), (14, 16), (16, 18), (16, 20), (16, 22), (18, 20),
    (11, 23), (12, 24), (23, 24), (23, 25), (24, 26), (25, 27), (26, 28),
    (27, 29), (28, 30), (29, 31), (30, 32), (27, 31), (28, 32),
]


def rss_mb(pids: list[int]) -> float:
    gesamt = 0
    for pid in pids:
        try:
            with open(f"/proc/{pid}/status") as f:
                for z in f:
                    if z.startswith("VmRSS:"):
                        gesamt += int(z.split()[1])
        except OSError:
            pass
    return round(gesamt / 1024, 1)


def pids_von(name: str, exakt: bool = False) -> list[int]:
    r = subprocess.run(["pgrep", "-x" if exakt else "-f", name], capture_output=True, text=True)
    return [int(p) for p in r.stdout.split() if p.strip()]


def ordnergroesse_mb(p: Path) -> float:
    if not p.exists():
        return 0.0
    return round(sum(f.stat().st_size for f in p.rglob("*") if f.is_file()) / 1024**2, 1)


def sha256(pfad: str) -> str:
    h = hashlib.sha256()
    with open(pfad, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


# ---------------------------------------------------------------- Probe (synthetisch)

def probe_erzeugen(ziel: Path) -> Path:
    """Erzeugt 6 kurze Videos mit ffmpeg plus synthetische Punktdateien. Ausdrücklich keine realen Daten."""
    ziel.mkdir(parents=True, exist_ok=True)
    eintraege = []
    plan = [
        ("p01_kniebeuge_seitlich", "P01", "kniebeuge", "seitlich", "entwicklung", 5, 5),
        ("p01_kniebeuge_frontal", "P01", "kniebeuge", "frontal", "entwicklung", 5, 4),
        ("p02_kreuzheben_seitlich", "P02", "kreuzheben", "seitlich", "validierung", 3, 3),
        ("p02_kreuzheben_diagonal", "P02", "kreuzheben", "diagonal", "validierung", 3, 5),
        ("p03_kniebeuge_seitlich", "P03", "kniebeuge", "seitlich", "test", 4, 4),
    ]
    for i, (name, person, uebung, persp, gruppe, ref, vorh) in enumerate(plan):
        video = ziel / f"{name}.mp4"
        if not video.exists():
            # bewegtes Rechteck auf je anderem Testbild, 4 s, 30 fps, 640×360 – jedes Video anders
            quelle = ["testsrc2", "smptehdbars", "mandelbrot", "rgbtestsrc", "cellauto"][i]
            subprocess.run([
                "ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi",
                "-i", f"{quelle}=s=640x360:r=30" + ("" if quelle in ("mandelbrot", "cellauto") else ":d=4"),
                "-t", "4",
                "-vf", f"drawbox=x='200+120*sin(2*PI*t*{ref}/4)':y=150:w=60:h=60:color=white@0.9:t=fill,"
                       f"drawtext=text='{name}':x=10:y=10:fontcolor=white:fontsize=18",
                "-c:v", "libx264", "-pix_fmt", "yuv420p", str(video),
            ], check=True)
        punkte = ziel / f"{name}.punkte.json"
        bilder = []
        for b in range(120):
            t = b / 30
            tiefe = 0.08 * (1 - math.cos(2 * math.pi * t * ref / 4)) / 2
            pts = []
            for k in range(33):
                x = 0.5 + 0.03 * math.sin(k)
                y = 0.15 + k * 0.022 + (tiefe if k >= 11 and k < 25 else 0)
                pts.append([round(x, 4), round(min(y, 0.98), 4), 0.9])
            bilder.append({"bild": b + 1, "t_ms": round(t * 1000, 1), "punkte": pts})
        punkte.write_text(json.dumps({"fps": 30, "quelle": "synthetisch", "bilder": bilder}))
        eintraege.append({
            "video": str(video), "person": person, "uebung": uebung, "perspektive": persp,
            "datensatz": "probe-synthetisch", "gruppe": gruppe, "wdh_referenz": ref,
            "wdh_vorhersage": vorh, "referenz_herkunft": "synthetisch", "punkte": str(punkte),
        })
    # absichtliches Duplikat: gleiches Video neu kodiert (andere Datei, gleicher Inhalt)
    dup = ziel / "p01_kniebeuge_seitlich_kopie.mp4"
    if not dup.exists():
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(ziel / "p01_kniebeuge_seitlich.mp4"),
                        "-c:v", "libx264", "-crf", "30", str(dup)], check=True)
    eintraege.append({**eintraege[0], "video": str(dup), "punkte": None})
    manifest = ziel / "manifest.json"
    manifest.write_text(json.dumps(eintraege, ensure_ascii=False, indent=1))
    print(f"Probe erzeugt: {manifest} ({len(eintraege)} Videos, synthetisch)")
    return manifest


# ---------------------------------------------------------------- Merkmal für Ähnlichkeit

def video_merkmal(pfad: str, bilder: int = 8, kante: int = 16):
    """Einfaches CPU-Merkmal: 8 gleichverteilte Bilder, Graustufen 16×16, aneinandergehängt, normiert."""
    import cv2
    import numpy as np

    cap = cv2.VideoCapture(pfad)
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    teile = []
    for i in range(bilder):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(i * (n - 1) / max(bilder - 1, 1)))
        ok, bild = cap.read()
        if not ok:
            teile.append(np.zeros(kante * kante, dtype=np.float32))
            continue
        g = cv2.resize(cv2.cvtColor(bild, cv2.COLOR_BGR2GRAY), (kante, kante), interpolation=cv2.INTER_AREA)
        teile.append(g.astype(np.float32).ravel())
    cap.release()
    v = np.concatenate(teile)
    v -= v.mean()
    return v / (np.linalg.norm(v) or 1.0)


# ---------------------------------------------------------------- Aufbau

def lies_punkte(pfad: str | None):
    if not pfad or not Path(pfad).exists():
        return {}
    d = json.loads(Path(pfad).read_text())
    je_bild = {}
    if d.get("format") == "kydon.benchmark.video.v1":
        # R13-P-Ergebnis: ergebnis.bilder[i] mit ms (echter Bildzeitpunkt) und raw = 33×[x, y, z, sichtbarkeit, praesenz]
        fps = (d.get("videoMeta") or {}).get("fpsMittel") or 30
        for e in (d.get("ergebnis") or {}).get("bilder", []):
            if e.get("ausgelassen") or not e.get("raw"):
                continue
            nr = int(round(e.get("ms", 0) / 1000 * fps)) + 1
            je_bild[nr] = [[p[0], p[1], p[3] if len(p) > 3 else None] for p in e["raw"]]
        return je_bild
    for e in d.get("bilder", d.get("frames", [])):
        nr = int(e.get("bild", e.get("frame", 0)))
        pts = e.get("punkte", e.get("landmarks", []))
        if nr >= 1 and pts:
            je_bild[nr] = pts
    return je_bild


def baue(manifest: list[dict], name: str, persistent: bool):
    import fiftyone as fo

    if name in fo.list_datasets():
        fo.delete_dataset(name)
    ds = fo.Dataset(name, persistent=persistent)
    ds.skeletons = {"koerper": fo.KeypointSkeleton(labels=[str(i) for i in range(33)], edges=[list(e) for e in MP_KANTEN])}

    samples = []
    for m in manifest:
        s = fo.Sample(filepath=m["video"])
        s["person"] = m.get("person")
        s["uebung"] = m.get("uebung")
        s["perspektive"] = m.get("perspektive")
        s["datensatz"] = m.get("datensatz")
        s["gruppe"] = m.get("gruppe")
        s["referenz_herkunft"] = m.get("referenz_herkunft")
        s["klasse"] = m.get("klasse")
        s["wdh_referenz"] = m.get("wdh_referenz")
        s["wdh_vorhersage"] = m.get("wdh_vorhersage")
        if m.get("wdh_referenz") is not None and m.get("wdh_vorhersage") is not None:
            fehler = int(m["wdh_vorhersage"]) - int(m["wdh_referenz"])
            s["zaehlfehler"] = fehler
            s["fehlzaehlung"] = fehler != 0
            s.tags.append("fehlzaehlung" if fehler else "richtig")
        s.tags.append(m.get("gruppe") or "ohne-gruppe")
        s["sha256"] = sha256(m["video"])
        for nr, pts in lies_punkte(m.get("punkte")).items():
            s.frames[nr]["koerper"] = fo.Keypoints(keypoints=[
                fo.Keypoint(label="koerper", points=[(p[0], p[1]) for p in pts],
                            confidence=[p[2] if len(p) > 2 else None for p in pts])
            ])
        samples.append(s)
    ds.add_samples(samples)
    ds.compute_metadata()
    return ds


def ansichten(ds):
    from fiftyone import ViewField as F

    ds.save_view("fehlzaehlungen", ds.match(F("fehlzaehlung") == True))  # noqa: E712
    ds.save_view("ohne-vorhersage", ds.match(F("wdh_vorhersage") == None))  # noqa: E711
    ds.save_view("testgruppe", ds.match(F("gruppe") == "test"))
    for p in ds.distinct("perspektive"):
        if p:
            ds.save_view(f"perspektive-{p}", ds.match(F("perspektive") == p))
    return ds.list_saved_views()


def duplikate(ds):
    import numpy as np
    import fiftyone.brain as fob

    ergebnis = {"exakt": [], "aehnlich": [], "verfahren": "sha256 + Graustufenmerkmal (CPU)"}
    nach_hash: dict[str, list[str]] = {}
    for s in ds.select_fields(["sha256", "filepath"]):
        nach_hash.setdefault(s["sha256"], []).append(Path(s.filepath).name)
    ergebnis["exakt"] = [v for v in nach_hash.values() if len(v) > 1]

    ids = ds.values("id")
    pfade = ds.values("filepath")
    emb = np.stack([video_merkmal(p) for p in pfade])
    t = time.time()
    idx = fob.compute_similarity(ds, embeddings=emb, brain_key="aehnlich", backend="sklearn", metric="cosine")
    # Fast-Duplikate: Kosinusabstand unter Schwelle
    sim = emb @ emb.T
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            if sim[i, j] > 0.98:
                ergebnis["aehnlich"].append({"a": Path(pfade[i]).name, "b": Path(pfade[j]).name, "kosinus": round(float(sim[i, j]), 4)})
    ergebnis["index_sekunden"] = round(time.time() - t, 2)
    ergebnis["brain_runs"] = ds.list_brain_runs()
    # Beispiel einer Ähnlichkeitssortierung, wie sie die App anbietet
    naechste = ds.sort_by_similarity(ids[0], k=3, brain_key="aehnlich")
    ergebnis["naechste_zu_erstem"] = [Path(p).name for p in naechste.values("filepath")]
    del idx
    return ergebnis


def app_server_starten(port: int) -> subprocess.Popen:
    """Startet den FiftyOne-App-Server direkt (nur 127.0.0.1).

    Bewusst nicht über fo.launch_app(): Im Container blieb der Aufruf mit remote=True beim
    Beenden der Sitzung hängen (gemessen 20.12.2026); der direkte Serverprozess ist
    deterministisch startbar und beendbar."""
    import fiftyone.server as srv

    main_py = Path(srv.__file__).parent / "main.py"
    return subprocess.Popen(
        [sys.executable, str(main_py), "--port", str(port), "--address", "127.0.0.1"],
        cwd=str(main_py.parent), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def app_test(port: int) -> dict:
    import urllib.request

    t = time.time()
    proc = app_server_starten(port)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    status = None
    try:
        for _ in range(90):
            try:
                with opener.open(f"http://127.0.0.1:{port}/", timeout=3) as r:
                    status = r.status
                    break
            except Exception:
                time.sleep(1)
        erg = {"http_status": status, "start_sekunden": round(time.time() - t, 1)}
        time.sleep(2)
        erg["rss_mb_app_server"] = rss_mb([proc.pid])
        erg["rss_mb_mongod"] = rss_mb(pids_von("mongod", exakt=True))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=15)
        except subprocess.TimeoutExpired:
            proc.kill()
    return erg


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--probe-erzeugen", metavar="DIR")
    ap.add_argument("--manifest")
    ap.add_argument("--name", default="kydon-r13-prototyp")
    ap.add_argument("--persistent", action="store_true", help="Datensatz in der lokalen DB behalten")
    ap.add_argument("--app-test", action="store_true", help="App lokal starten, Erreichbarkeit und Speicher messen, beenden")
    ap.add_argument("--app", action="store_true", help="App lokal starten und offen lassen (Strg+C beendet)")
    ap.add_argument("--port", type=int, default=5151)
    ap.add_argument("--bericht", help="Messwerte als JSON speichern")
    a = ap.parse_args()

    if a.probe_erzeugen:
        m = probe_erzeugen(Path(a.probe_erzeugen))
        if not a.manifest:
            a.manifest = str(m)
    if not a.manifest:
        ap.error("--manifest oder --probe-erzeugen angeben")

    manifest = json.loads(Path(a.manifest).read_text())
    mess: dict = {"videos": len(manifest), "fiftyone_do_not_track": os.environ["FIFTYONE_DO_NOT_TRACK"]}
    t0 = time.time()
    import fiftyone as fo

    mess["fiftyone_version"] = fo.__version__
    mess["import_sekunden"] = round(time.time() - t0, 1)
    t = time.time()
    ds = baue(manifest, a.name, a.persistent)
    mess["aufbau_sekunden"] = round(time.time() - t, 1)
    mess["bilder_mit_punkten"] = int(sum(len(s.frames) for s in ds.select_fields("id")))
    mess["ansichten"] = ansichten(ds)
    mess["fehlzaehlungen"] = len(ds.load_saved_view("fehlzaehlungen"))
    mess["duplikate"] = duplikate(ds)
    mess["rss_mb_python"] = rss_mb([os.getpid()])
    mess["rss_mb_mongod"] = rss_mb(pids_von("mongod", exakt=True))
    mess["rss_mb_db_dienst"] = rss_mb(pids_von("fiftyone/service/main.py"))
    if a.app_test:
        mess["app"] = app_test(a.port)
    mess["db_platz_mb"] = ordnergroesse_mb(Path(os.environ["FIFTYONE_DATABASE_DIR"]))
    mess["gesamt_sekunden"] = round(time.time() - t0, 1)
    print(json.dumps(mess, ensure_ascii=False, indent=1))
    if a.bericht:
        Path(a.bericht).write_text(json.dumps(mess, ensure_ascii=False, indent=1))
    if a.app:
        if not a.persistent:
            ds.persistent = True  # der Serverprozess liest den Datensatz aus der lokalen DB
        proc = app_server_starten(a.port)
        print(f"FiftyOne-App: http://127.0.0.1:{a.port}/datasets/{a.name} (nur lokal). Strg+C beendet.")
        try:
            proc.wait()
        except KeyboardInterrupt:
            proc.terminate()
    if not a.persistent:
        ds.delete()
    return 0


if __name__ == "__main__":
    sys.exit(main())
