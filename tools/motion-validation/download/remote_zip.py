#!/usr/bin/env python3
"""Teilentnahme aus einem entfernten ZIP-Archiv über HTTP Range (R13-D).

Für sehr große Archive (z. B. Georgia Tech ProcessedData 13 GB), von denen nur
ausgewählte Einträge gebraucht werden. Es werden nur das Inhaltsverzeichnis und
die gewählten Einträge übertragen. Netz über curl (Proxy der Umgebung).

    python3 -I remote_zip.py liste  <url>
    python3 -I remote_zip.py hole   <url> <zielordner> --muster <regex> [--max-gb 5]

Sicherheit wie safe_extract.py: Pfadprüfung, keine Links, Größenlimit beim
Schreiben, CRC-Prüfung durch zipfile beim Lesen, nichts wird ausgeführt.
Ausgabe: JSON (Liste bzw. entnommene Dateien mit SHA-256).
"""
import hashlib
import io
import json
import os
import re
import stat
import subprocess
import sys
import zipfile

# Eindeutiger User-Agent ohne Kontaktdaten (docs/r13/entscheidungen-api-recherche.md).
UA = "kydon-motion-validation/1.0 (Forschungsdaten-Import; curl)"

BLOCK = 4 * 1024 * 1024


class HttpDatei(io.RawIOBase):
    """Lesbare, suchbare Datei über HTTP Range mit einfachem Blockpuffer."""

    def __init__(self, url):
        self.url = url
        self.pos = 0
        self.cache = {}
        kopf = subprocess.run(["curl", "-sS", "-L", "-A", UA, "--retry", "5", "-r", "0-0", "-D", "-", "-o", "/dev/null", url],
                              capture_output=True, text=True, check=True).stdout
        m = re.findall(r"content-range:\s*bytes\s+\d+-\d+/(\d+)", kopf, re.I)
        if not m:
            raise RuntimeError("Server unterstützt keine Range-Anfragen")
        self.laenge = int(m[-1])
        self.uebertragen = 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.laenge + off
        return self.pos

    def _block(self, nr):
        if nr not in self.cache:
            a = nr * BLOCK
            e = min(self.laenge, a + BLOCK) - 1
            for versuch in range(6):
                r = subprocess.run(["curl", "-sS", "-L", "-A", UA, "--fail", "--retry", "5", "-r", f"{a}-{e}", self.url], capture_output=True)
                if r.returncode == 0 and len(r.stdout) == e - a + 1:
                    break
            else:
                raise RuntimeError(f"Bereich {a}-{e} nicht ladbar")
            self.uebertragen += len(r.stdout)
            if len(self.cache) > 64:
                self.cache.clear()
            self.cache[nr] = r.stdout
        return self.cache[nr]

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.laenge - self.pos
        n = max(0, min(n, self.laenge - self.pos))
        aus = bytearray()
        while n > 0:
            nr, off = divmod(self.pos, BLOCK)
            b = self._block(nr)[off:off + n]
            aus += b
            self.pos += len(b)
            n -= len(b)
        return bytes(aus)

    def readinto(self, puffer):
        d = self.read(len(puffer))
        puffer[:len(d)] = d
        return len(d)


def pruefe_name(name):
    n = name.replace("\\", "/")
    if n.startswith("/") or (len(n) > 1 and n[1] == ":") or ".." in n.split("/") or any(ord(c) < 32 for c in n):
        raise ValueError(f"unsicherer Pfad: {name!r}")
    return "/".join(t for t in n.split("/") if t not in ("", "."))


def main():
    a = sys.argv[1:]
    befehl, url = a[0], a[1]
    f = HttpDatei(url)
    z = zipfile.ZipFile(f)
    if befehl == "liste":
        print(json.dumps([{"pfad": i.filename, "groesse": i.file_size, "gepackt": i.compress_size}
                          for i in z.infolist() if not i.is_dir()], ensure_ascii=False))
        return
    ziel = a[2]
    muster = re.compile(a[a.index("--muster") + 1])
    max_bytes = float(a[a.index("--max-gb") + 1]) * 1e9 if "--max-gb" in a else 5e9
    gewaehlt = [i for i in z.infolist() if not i.is_dir() and muster.search(i.filename)]
    if sum(i.file_size for i in gewaehlt) > max_bytes:
        raise SystemExit(f"FEHLER: Auswahl {sum(i.file_size for i in gewaehlt)} B > Limit")
    summe = 0
    aus = []
    for i in gewaehlt:
        modus = (i.external_attr >> 16) & 0xFFFF
        if modus and not stat.S_ISREG(modus):
            raise SystemExit(f"FEHLER: Link/Sonderdatei abgelehnt: {i.filename!r}")
        rel = pruefe_name(i.filename)
        pfad = os.path.realpath(os.path.join(ziel, rel))
        if not pfad.startswith(os.path.realpath(ziel) + os.sep):
            raise SystemExit(f"FEHLER: verlässt Zielordner: {rel!r}")
        if os.path.exists(pfad) and os.path.getsize(pfad) == i.file_size:
            aus.append({"pfad": rel, "groesse": i.file_size, "sha256": None, "status": "vorhanden"})
            continue
        os.makedirs(os.path.dirname(pfad), exist_ok=True)
        h = hashlib.sha256()
        with z.open(i) as q, open(pfad + ".part", "wb") as o:
            while True:
                b = q.read(1 << 20)
                if not b:
                    break
                summe += len(b)
                if summe > max_bytes:
                    raise SystemExit("FEHLER: Größenlimit beim Schreiben überschritten")
                h.update(b)
                o.write(b)
        os.replace(pfad + ".part", pfad)
        aus.append({"pfad": rel, "groesse": i.file_size, "sha256": h.hexdigest()})
        sys.stderr.write(f"  {rel} ({i.file_size} B)\n")
    sys.stderr.write(f"übertragen: {f.uebertragen} B für {len(aus)} Einträge\n")
    print(json.dumps(aus, ensure_ascii=False))


if __name__ == "__main__":
    main()
