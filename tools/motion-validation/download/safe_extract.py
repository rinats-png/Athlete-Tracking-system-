#!/usr/bin/env python3
"""Sicheres Entpacken fremder Archive (R13-D).

Aufruf (immer mit `python3 -I`, damit nichts aus dem Arbeitsordner importiert wird):
    python3 -I safe_extract.py <archiv> <zielordner> [--max-gb 40] [--max-ratio 200] [--nur-liste]

Prüfungen vor dem Schreiben jeder Datei:
- kein absoluter Pfad, kein Laufwerksbuchstabe, kein `..`, keine Steuerzeichen
- Ziel liegt nach Auflösung innerhalb des Zielordners
- keine symbolischen oder harten Links, keine Geräte-/FIFO-Einträge
- Gesamtgröße entpackt <= --max-gb, Verhältnis entpackt/gepackt <= --max-ratio
  (Zip-Bomben); die Grenze wird zusätzlich beim tatsächlichen Schreiben gezählt,
  nicht nur aus den Kopfdaten übernommen.
Es wird nichts aus dem Archiv ausgeführt oder deserialisiert. Ausgabe: JSON-Liste
der entpackten Dateien (Pfad, Größe, SHA-256) auf stdout.
"""
import hashlib
import json
import os
import shutil
import stat
import subprocess
import sys
import tarfile
import zipfile

CHUNK = 1024 * 1024


def fehler(text):
    sys.stderr.write(f"FEHLER: {text}\n")
    sys.exit(2)


def pruefe_name(name):
    n = name.replace("\\", "/")
    while n.startswith("./"):
        n = n[2:]
    if not n or n.startswith("/") or (len(n) > 1 and n[1] == ":"):
        raise ValueError(f"absoluter Pfad: {name!r}")
    teile = [t for t in n.split("/") if t not in ("", ".")]
    if any(t == ".." for t in teile):
        raise ValueError(f"Pfad mit '..': {name!r}")
    if any(ord(c) < 32 for c in n):
        raise ValueError(f"Steuerzeichen im Pfad: {name!r}")
    return "/".join(teile)


def ziel_pfad(basis, rel):
    z = os.path.realpath(os.path.join(basis, rel))
    b = os.path.realpath(basis) + os.sep
    if not z.startswith(b):
        raise ValueError(f"verlässt Zielordner: {rel!r}")
    return z


class Zaehler:
    def __init__(self, max_bytes):
        self.max = max_bytes
        self.summe = 0

    def add(self, n):
        self.summe += n
        if self.summe > self.max:
            raise ValueError(f"Größenlimit überschritten ({self.max} Bytes)")


def schreibe(quelle, ziel, zaehler):
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    h = hashlib.sha256()
    tmp = ziel + ".part"
    with open(tmp, "wb") as out:
        while True:
            b = quelle.read(CHUNK)
            if not b:
                break
            zaehler.add(len(b))
            h.update(b)
            out.write(b)
    os.replace(tmp, ziel)
    return h.hexdigest()


def zip_eintraege(pfad):
    with zipfile.ZipFile(pfad) as z:
        for i in z.infolist():
            modus = (i.external_attr >> 16) & 0xFFFF
            typ = "datei"
            if i.is_dir():
                typ = "ordner"
            elif modus and (stat.S_ISLNK(modus) or not stat.S_ISREG(modus)):
                typ = "link-oder-sonder"
            yield i.filename, i.file_size, i.compress_size, typ


def tar_eintraege(pfad):
    with tarfile.open(pfad) as t:
        for m in t.getmembers():
            typ = "datei" if m.isfile() else "ordner" if m.isdir() else "link-oder-sonder"
            yield m.name, m.size, m.size, typ


def bsdtar_liste(pfad):
    out = subprocess.run(["bsdtar", "-tvf", pfad], capture_output=True, text=True, check=True).stdout
    for zeile in out.splitlines():
        teile = zeile.split(None, 8)
        if len(teile) < 9:
            continue
        rechte, groesse, name = teile[0], int(teile[4]), teile[8]
        typ = "ordner" if rechte.startswith("d") else "datei" if rechte.startswith("-") else "link-oder-sonder"
        yield name, groesse, None, typ


def main():
    a = sys.argv[1:]
    if len(a) < 2:
        fehler(__doc__)
    archiv, basis = a[0], a[1]
    max_gb = float(a[a.index("--max-gb") + 1]) if "--max-gb" in a else 40.0
    max_ratio = float(a[a.index("--max-ratio") + 1]) if "--max-ratio" in a else 200.0
    nur_liste = "--nur-liste" in a
    gepackt = os.path.getsize(archiv)
    endung = archiv.lower()

    if zipfile.is_zipfile(archiv):
        art, eintraege = "zip", list(zip_eintraege(archiv))
    elif endung.endswith(".rar") or endung.endswith(".7z"):
        if not shutil.which("bsdtar"):
            fehler("bsdtar fehlt (für RAR/7z nötig)")
        art, eintraege = "bsdtar", list(bsdtar_liste(archiv))
    elif tarfile.is_tarfile(archiv):
        art, eintraege = "tar", list(tar_eintraege(archiv))
    else:
        fehler(f"unbekanntes Archivformat: {archiv}")

    summe = 0
    geprueft = []
    for name, groesse, _, typ in eintraege:
        if typ == "link-oder-sonder":
            raise SystemExit(f"FEHLER: Link oder Sonderdatei im Archiv abgelehnt: {name!r}")
        rel = pruefe_name(name)
        if typ == "ordner" or not rel:
            continue
        summe += groesse
        geprueft.append((name, rel, groesse))
    if summe > max_gb * 1e9:
        fehler(f"entpackt {summe} Bytes > Limit {max_gb} GB")
    if gepackt > 0 and summe / gepackt > max_ratio:
        fehler(f"Verhältnis {summe / gepackt:.0f} > {max_ratio} (Verdacht auf Zip-Bombe)")
    if nur_liste:
        print(json.dumps([{"pfad": r, "groesse": g} for _, r, g in geprueft], ensure_ascii=False))
        return

    os.makedirs(basis, exist_ok=True)
    zaehler = Zaehler(int(max_gb * 1e9))
    ergebnis = []
    if art == "zip":
        with zipfile.ZipFile(archiv) as z:
            for name, rel, groesse in geprueft:
                ziel = ziel_pfad(basis, rel)
                if os.path.exists(ziel) and os.path.getsize(ziel) == groesse:
                    ergebnis.append({"pfad": rel, "groesse": groesse, "sha256": None, "status": "vorhanden"})
                    continue
                with z.open(name) as q:
                    sha = schreibe(q, ziel, zaehler)
                ergebnis.append({"pfad": rel, "groesse": os.path.getsize(ziel), "sha256": sha})
    elif art == "tar":
        with tarfile.open(archiv) as t:
            for name, rel, groesse in geprueft:
                ziel = ziel_pfad(basis, rel)
                q = t.extractfile(name)
                sha = schreibe(q, ziel, zaehler)
                ergebnis.append({"pfad": rel, "groesse": os.path.getsize(ziel), "sha256": sha})
    else:
        # RAR/7z: jede Datei einzeln über bsdtar nach stdout streamen; Pfad wird
        # von uns bestimmt, nicht von bsdtar (kein Schreiben durch das Archivwerkzeug).
        for name, rel, groesse in geprueft:
            ziel = ziel_pfad(basis, rel)
            p = subprocess.Popen(["bsdtar", "-xOf", archiv, name], stdout=subprocess.PIPE)
            sha = schreibe(p.stdout, ziel, zaehler)
            if p.wait() != 0:
                fehler(f"bsdtar konnte {name!r} nicht lesen")
            ergebnis.append({"pfad": rel, "groesse": os.path.getsize(ziel), "sha256": sha})
    print(json.dumps(ergebnis, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except ValueError as e:
        fehler(str(e))
