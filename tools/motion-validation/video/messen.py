"""Misst einen Befehl samt aller Kindprozesse: Wandzeit, CPU-Zeit, maximaler Speicher.

Aufruf: python messen.py -- befehl args...   → JSON auf stdout (letzte Zeile).
ru_maxrss der Kinder = größter Einzelprozess (KiB unter Linux).
"""
import json
import resource
import subprocess
import sys
import time

argv = sys.argv[sys.argv.index("--") + 1:]
t0 = time.time()
r = subprocess.run(argv, capture_output=True, text=True)
wand = time.time() - t0
u = resource.getrusage(resource.RUSAGE_CHILDREN)
print(json.dumps({
    "status": r.returncode,
    "wandS": round(wand, 3),
    "cpuS": round(u.ru_utime + u.ru_stime, 3),
    "cpuAnteil": round((u.ru_utime + u.ru_stime) / wand, 2) if wand else None,
    "maxRssMb": round(u.ru_maxrss / 1024, 1),
    "stdout": r.stdout[-4000:],
    "stderr": r.stderr[-2000:],
}))
