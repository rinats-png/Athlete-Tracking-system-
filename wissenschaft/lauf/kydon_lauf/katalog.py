"""Tests und Sportarten aus dem Git-Stand des Produkts nach config/katalog.json."""
from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

from . import konfig


def exportieren(ref: str = "umbau/integration") -> dict:
    from .ablauf import node_pfad
    repo, node = konfig.repo(), node_pfad()
    esbuild = repo / "node_modules" / ".bin" / "esbuild"
    if not node or not esbuild.exists():
        raise RuntimeError("node/esbuild fehlt; vorhandene config/katalog.json bleibt gültig")
    stand = subprocess.run(["git", "-C", str(repo), "rev-parse", "--verify", ref + "^{commit}"],
                           check=True, capture_output=True, text=True).stdout.strip()
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        tar = subprocess.run(["git", "-C", str(repo), "archive", stand, "src"], check=True, capture_output=True).stdout
        subprocess.run(["tar", "-x", "-C", str(t)], input=tar, check=True)
        (t / "e.ts").write_text("import {TEST_CATALOG as T} from '@/data/testCatalog'\n"
                                "import {DISCIPLINES as D} from '@/data/sportProfiles'\n"
                                "console.log(JSON.stringify({tests:T.map(x=>({slug:x.slug,name_de:x.name.de,name_en:x.name.en})),"
                                "disziplinen:D.map(x=>({id:x.id,name_de:x.name.de,name_en:x.name.en}))}))\n")
        subprocess.run([str(esbuild), str(t / "e.ts"), "--bundle", "--platform=node", "--format=esm", f"--alias:@={t}/src",
                        "--log-level=error", "--define:import.meta.env={}", f"--outfile={t}/a.mjs"], check=True)
        daten = json.loads(subprocess.run([node, str(t / "a.mjs")], check=True, capture_output=True, text=True, cwd=t).stdout)
    daten = {"ref": ref, "commit": stand, **daten}
    (konfig.WURZEL / "config" / "katalog.json").write_text(json.dumps(daten, ensure_ascii=False, indent=1), encoding="utf-8")
    return daten
