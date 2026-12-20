#!/usr/bin/env python3
"""Liest alle Einträge eines ZIP-Archivs strombasiert und gibt je Datei
Name, Größe, CRC32 und SHA-256 als JSON aus – ohne etwas auf die Platte zu
schreiben. Für den Duplikatabgleich mehrerer Gliederungen desselben Datensatzes.

    python3 -I zip_hashes.py <archiv.zip>
"""
import hashlib
import json
import sys
import zipfile

def main():
    pfad = sys.argv[1]
    aus = []
    with zipfile.ZipFile(pfad) as z:
        for i in z.infolist():
            if i.is_dir():
                continue
            h = hashlib.sha256()
            with z.open(i) as f:
                while True:
                    b = f.read(1 << 20)
                    if not b:
                        break
                    h.update(b)
            aus.append({"pfad": i.filename, "groesse": i.file_size, "crc32": f"{i.CRC:08x}", "sha256": h.hexdigest()})
    print(json.dumps(aus, ensure_ascii=False))

if __name__ == "__main__":
    main()
