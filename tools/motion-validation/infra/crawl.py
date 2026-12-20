#!/usr/bin/env python3
"""Lokale Seitenextraktion mit Crawl4AI – ohne LLM-API, mit vorinstalliertem Chromium.

Zweck (R13-Nachtrag Nr. 4): öffentliche, dynamische Datensatzseiten (Zenodo, Mendeley,
Figshare, Universitätsseiten) lokal rendern und als Markdown plus Linkliste speichern,
um Downloadlinks, Lizenzangaben und DOIs zu finden. Bevorzugt bleiben die offiziellen
APIs (R13-D); dies ist der Weg für Seiten ohne API.

Warum CDP statt Playwright-Start: Die Python-Playwright-Version in der Crawl4AI-Umgebung
erwartet eine neuere Chromium-Revision als die vorinstallierte. Ein `playwright install`
ist nicht erlaubt. Deshalb startet dieses Skript das vorhandene Chromium selbst mit
Fernsteuerungsport und Crawl4AI verbindet sich über CDP (dokumentierter Modus).

Regeln: robots.txt wird geprüft (check_robots_txt), höchstens eine Seite gleichzeitig,
Pause zwischen Seiten, keine Anmeldung, kein Umgehen von Zugangssperren, keine
Extraktionsstrategie mit LLM.

Aufruf (Python aus /home/user/kydon-daten/_venv-crawl):
  python -I crawl.py --out DIR URL [URL ...]
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

CHROMIUM = os.environ.get("KYDON_CHROMIUM", "/opt/pw-browsers/chromium")


def freier_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def starte_chromium(port: int, profil: str) -> subprocess.Popen:
    args = [
        CHROMIUM,
        "--headless=new",
        f"--remote-debugging-port={port}",
        "--remote-debugging-address=127.0.0.1",
        f"--user-data-dir={profil}",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--disable-background-networking",
        "--metrics-recording-only",
        "--no-sandbox",
    ]
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    if proxy:
        args.append(f"--proxy-server={proxy}")
    return subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def warte_auf_cdp(port: int, timeout: float = 20.0) -> str:
    ende = time.time() + timeout
    url = f"http://127.0.0.1:{port}/json/version"
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    while time.time() < ende:
        try:
            with opener.open(url, timeout=2) as r:
                return json.load(r)["webSocketDebuggerUrl"]
        except Exception:
            time.sleep(0.3)
    raise RuntimeError(f"Chromium-CDP auf Port {port} nicht erreichbar")


async def crawle(urls: list[str], out: Path, pause: float) -> list[dict]:
    from crawl4ai import AsyncWebCrawler, BrowserConfig, CacheMode, CrawlerRunConfig

    port = freier_port()
    profil = tempfile.mkdtemp(prefix="kydon-crawl-")
    proc = starte_chromium(port, profil)
    ergebnisse: list[dict] = []
    try:
        ws = warte_auf_cdp(port)
        browser = BrowserConfig(browser_mode="cdp", cdp_url=ws, headless=True, verbose=False)
        lauf = CrawlerRunConfig(
            cache_mode=CacheMode.BYPASS,
            check_robots_txt=True,
            page_timeout=45000,
            wait_until="networkidle",
        )
        async with AsyncWebCrawler(config=browser) as crawler:
            for i, url in enumerate(urls):
                if i:
                    await asyncio.sleep(pause)
                r = await crawler.arun(url=url, config=lauf)
                schluessel = hashlib.sha256(url.encode()).hexdigest()[:16]
                eintrag = {
                    "url": url,
                    "ok": bool(r.success),
                    "status": r.status_code,
                    "fehler": r.error_message or None,
                    "datei": None,
                    "links_intern": 0,
                    "links_extern": 0,
                    "abgerufen": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                }
                if r.success:
                    md = r.markdown.raw_markdown if hasattr(r.markdown, "raw_markdown") else str(r.markdown)
                    links = r.links or {}
                    (out / f"{schluessel}.md").write_text(md, encoding="utf-8")
                    (out / f"{schluessel}.links.json").write_text(
                        json.dumps(links, ensure_ascii=False, indent=1), encoding="utf-8"
                    )
                    eintrag.update(
                        datei=f"{schluessel}.md",
                        links_intern=len(links.get("internal", [])),
                        links_extern=len(links.get("external", [])),
                        zeichen=len(md),
                    )
                ergebnisse.append(eintrag)
                print(json.dumps(eintrag, ensure_ascii=False))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
        shutil.rmtree(profil, ignore_errors=True)
    return ergebnisse


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", required=True, help="Zielordner für Markdown und Links")
    ap.add_argument("--pause", type=float, default=3.0, help="Sekunden zwischen zwei Seiten")
    ap.add_argument("urls", nargs="+")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    # Playwright-Treiber räumt seine Teilprozesse erst beim Beenden ab; die Meldung
    # «Event loop is closed» dabei ist folgenlos und wird unterdrückt.
    sys.unraisablehook = lambda u: None
    res = asyncio.run(crawle(a.urls, out, a.pause))
    (out / "index.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0 if all(r["ok"] for r in res) else 1


if __name__ == "__main__":
    sys.exit(main())
