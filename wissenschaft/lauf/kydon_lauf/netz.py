"""HTTP mit Cache, Ratenbegrenzung, Wiederholungen. Nur Standardbibliothek."""
from __future__ import annotations

import hashlib
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

MAX_BYTES = 25_000_000


class NetzFehler(Exception):
    """Vorübergehend: kein Netz, Zeitüberschreitung, 5xx, 429."""


class KontingentFehler(NetzFehler):
    """Tageskontingent der Quelle erschöpft."""


class AnfrageFehler(Exception):
    """4xx: die Anfrage selbst ist falsch; Wiederholen hilft nicht."""

    def __init__(self, text: str, code: int | None = None):
        super().__init__(text)
        self.code = code


class SperrFehler(AnfrageFehler):
    """Domain steht auf der Sperrliste."""


def gesperrt(url: str, domains) -> bool:
    host = (urllib.parse.urlsplit(url).hostname or "").rstrip(".").lower()
    return any(host == d or host.endswith("." + d) for d in domains)


class _Weiterleitung(urllib.request.HTTPRedirectHandler):
    def __init__(self, domains):
        self.domains = domains

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if gesperrt(newurl, self.domains):
            raise SperrFehler("Weiterleitung auf gesperrte Domain")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class Netz:
    def __init__(self, cache: Path, konfig: dict, frisch_seit: float = 0.0):
        self.cache = cache
        self.allg = konfig["allgemein"]
        self.frisch_seit = frisch_seit
        self.letzte: dict[str, float] = {}
        self.abrufe = 0
        self.aus_cache = 0
        self.sperre = [d.lower() for d in konfig.get("sperre", {}).get("domains", [])]
        self.oeffner = urllib.request.build_opener(_Weiterleitung(self.sperre))
        cache.mkdir(parents=True, exist_ok=True)
        grenze = time.time() - self.allg["cache_behalten_tage"] * 86400
        for alt in cache.glob("*.json"):
            if len(alt.stem) == 32 and alt.stat().st_mtime < grenze:       # nur eigene Hash-Dateien
                alt.unlink(missing_ok=True)

    def holen(self, url: str, params: dict, abstand_s: float = 0.5, geheim: dict | None = None) -> str:
        if gesperrt(url, self.sperre):
            raise SperrFehler(f"gesperrte Domain: {urllib.parse.urlsplit(url).hostname}")
        voll = url + "?" + urllib.parse.urlencode(params) if params else url
        datei = self.cache / (hashlib.sha256(voll.encode()).hexdigest()[:32] + ".json")
        if datei.exists():
            alt = json.loads(datei.read_text(encoding="utf-8"))
            zeit = alt["zeit"]
            if time.time() - zeit < self.allg["cache_stunden"] * 3600 or (self.frisch_seit and zeit >= self.frisch_seit):
                self.aus_cache += 1
                return alt["text"]
        host = urllib.parse.urlsplit(url).netloc
        anfrage_url = voll + ("&" if "?" in voll else "?") + urllib.parse.urlencode(geheim) if geheim else voll
        pausen = [0] + list(self.allg["wiederholungen"])
        fehler = "unbekannt"
        for pause in pausen:
            if pause:
                time.sleep(pause)
            warte = abstand_s - (time.time() - self.letzte.get(host, 0))
            if warte > 0:
                time.sleep(warte)
            self.letzte[host] = time.time()
            try:
                req = urllib.request.Request(anfrage_url, headers={"User-Agent": self.allg["user_agent"]})
                with self.oeffner.open(req, timeout=self.allg["timeout_s"]) as r:
                    roh = r.read(MAX_BYTES + 1)
                if len(roh) > MAX_BYTES:
                    raise AnfrageFehler(f"Antwort über {MAX_BYTES} Byte: {host}")
                text = roh.decode("utf-8", "replace")
                self.abrufe += 1
                tmp = datei.with_suffix(".tmp")
                tmp.write_text(json.dumps({"zeit": time.time(), "url": voll, "text": text}), encoding="utf-8")
                os.replace(tmp, datei)
                return text
            except urllib.error.HTTPError as e:
                fehler = f"HTTP {e.code} {host}"
                if e.code == 429:
                    nach = e.headers.get("Retry-After", "")
                    if nach.isdigit() and int(nach) > 120:          # Tageskontingent
                        raise KontingentFehler(fehler) from None
                elif e.code < 500:
                    raise AnfrageFehler(fehler, e.code) from None
            except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
                fehler = f"{type(e).__name__} {host}: {getattr(e, 'reason', e)}"
        raise NetzFehler(fehler)

    def json(self, url: str, params: dict, abstand_s: float = 0.5, geheim: dict | None = None) -> dict:
        text = self.holen(url, params, abstand_s, geheim)
        try:
            return json.loads(text)
        except json.JSONDecodeError as e:
            raise NetzFehler(f"keine gültige JSON-Antwort: {e}") from None
