"""Gemeinsames für die Referenzrechnung. Nur Standardbibliothek.

Regeln: docs/forschung/referenzdb/STATISTIKPLAN.md. Rohwerte bleiben im
Speicher und werden nie ausgegeben oder geschrieben.
"""
import hashlib
import json
import math
import random
import re
import xml.etree.ElementTree as ET
import zipfile
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

STARTWERT = 20261222
ZIEHUNGEN = 2000
MINDESTZAHL = {5: 400, 10: 200, 25: 120, 50: 50, 75: 120, 90: 200, 95: 400}
MINDEST_ANZEIGE = 30  # Betreiber 22.12.2026: darunter nur persönlicher Vergleich
STUFEN = ((400, 'p5p95'), (200, 'p10p90'), (120, 'quartile'), (50, 'median'), (30, 'orientierung'))
AUSSTEHEND = 'Unabhängige Prüfung steht aus.'  # Zurückstellungsgrund bis zur Prüfung
PLAN = 'STATISTIKPLAN.md Fassung 1'

_NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
_RID = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'


def pruefsumme(pfad):
    h = hashlib.sha256()
    with open(pfad, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def datei(ordner, datensatz, nr=0):
    """Pfad einer Quelldatei, nur mit richtiger Prüfsumme."""
    d = datensatz['dateien'][nr]
    pfad = Path(ordner) / d['name']
    if pruefsumme(pfad) != d['sha256']:
        raise ValueError(f"Prüfsumme passt nicht: {pfad}")
    return pfad


def _spalte(bezug):
    n = 0
    for c in re.match(r'[A-Z]+', bezug).group():
        n = n * 26 + ord(c) - 64
    return n - 1


def xlsx(pfad):
    """{Blattname: [Zeile, …]}; eine Zeile ist {Spaltenindex: Text}. Zahlen bleiben Text."""
    with zipfile.ZipFile(pfad) as z:
        texte = []
        if 'xl/sharedStrings.xml' in z.namelist():
            for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall(_NS + 'si'):
                texte.append(''.join(t.text or '' for t in si.iter(_NS + 't')))
        ziele = {r.get('Id'): r.get('Target')
                 for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
        blaetter = {}
        for s in ET.fromstring(z.read('xl/workbook.xml')).iter(_NS + 'sheet'):
            ziel = ziele[s.get(_RID)].lstrip('/')
            ziel = ziel if ziel.startswith('xl/') else 'xl/' + ziel
            zeilen = []
            for r in ET.fromstring(z.read(ziel)).iter(_NS + 'row'):
                zeile = {}
                for c in r.findall(_NS + 'c'):
                    v = c.find(_NS + 'v')
                    if c.get('t') == 'inlineStr':
                        wert = ''.join(t.text or '' for t in c.iter(_NS + 't'))
                    elif v is None or v.text is None:
                        continue
                    else:
                        wert = texte[int(v.text)] if c.get('t') == 's' else v.text
                    if wert.strip():
                        zeile[_spalte(c.get('r'))] = wert.strip()
                zeilen.append(zeile)
            blaetter[s.get('name')] = zeilen
    return blaetter


def zahl(text):
    """Zahl oder None. Nichts wird ersetzt oder umgedeutet."""
    try:
        x = float(text)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def quantil(sortiert, p):
    """Typ 7 (Hyndman und Fan 1996), p zwischen 0 und 1."""
    h = (len(sortiert) - 1) * p
    u = int(h)
    o = min(u + 1, len(sortiert) - 1)
    return sortiert[u] + (h - u) * (sortiert[o] - sortiert[u])


def runden(x, schritt):
    """Kaufmännisch auf die Auflösung der Quelle."""
    s = Decimal(str(schritt))
    q = (Decimal(repr(round(x, 9))) / s).quantize(Decimal(1), rounding=ROUND_HALF_UP)
    return float(q * s)


def hausvorschlag(n):
    """Höchste erlaubte Darstellung nach Gruppengrösse (Betreiber 22.12.2026, Nachtrag 11)."""
    for mindest, stufe in STUFEN:
        if n is not None and n >= mindest:
            return stufe
    return 'keine'


def orientierung(sortiert, schritt, grenzen):
    """30 bis 49 Personen: nur ein Mittelpunkt der Gruppe, bewusst nicht als p50 geführt."""
    u, o = grenzen(sortiert, [0.5])[0]
    return {'median': runden(quantil(sortiert, 0.5), schritt), 'ki95': [runden(u, schritt), runden(o, schritt)]}


def bootstrap(sortiert, anteile, schluessel, klumpen=None):
    """95-%-Intervalle (Perzentilmethode) je Anteil, Ziehung über Personen oder ganze Klumpen (Listen von Werten)."""
    zufall = random.Random(f'{STARTWERT}|{schluessel}')
    n = len(sortiert)
    ziehungen = [[] for _ in anteile]
    for _ in range(ZIEHUNGEN):
        if klumpen:
            probe = sorted(x for k in zufall.choices(klumpen, k=len(klumpen)) for x in k)
        else:
            probe = sorted(zufall.choices(sortiert, k=n))
        for liste, p in zip(ziehungen, anteile):
            liste.append(quantil(probe, p))
    grenzen = []
    for liste in ziehungen:
        liste.sort()
        grenzen.append((quantil(liste, 0.025), quantil(liste, 0.975)))
    return grenzen


def gruppe(werte, *, schritt, schluessel, test, passung, bedingungen, kennzahl, einheit,
           besser, geschlecht, alter_von=None, alter_bis=None, merkmale=None,
           n_art='personen', einheiten=None):
    """Eine empirische Gruppe laut Schema; unter der Mindestzahl steht None.

    einheiten: Schule oder Verein je Wert; dann werden diese für die Intervalle gezogen (Nachtrag 8).
    """
    klumpen = None
    if einheiten is not None:
        je = {}
        for e, x in zip(einheiten, werte, strict=True):
            je.setdefault(e, []).append(x)
        klumpen = [je[e] for e in sorted(je)]
    s = sorted(werte)
    n = len(s)
    g = {'test': test, 'passung': passung, 'bedingungen': bedingungen, 'kennzahl': kennzahl,
         'einheit': einheit, 'besser': besser, 'geschlecht': geschlecht,
         'alter_von': alter_von, 'alter_bis': alter_bis, 'merkmale': merkmale or {},
         'n': n, 'n_art': n_art}
    zulaessig = [p for p, mindest in MINDESTZAHL.items() if n >= mindest]
    for p in MINDESTZAHL:
        g[f'p{p}'] = runden(quantil(s, p / 100), schritt) if p in zulaessig else None
    g['ki95'] = {}
    if zulaessig:
        grenzen = bootstrap(s, [p / 100 for p in zulaessig], schluessel, klumpen)
        for p, (u, o) in zip(zulaessig, grenzen):
            g['ki95'][f'p{p}'] = [runden(u, schritt), runden(o, schritt)]
    if hausvorschlag(n) == 'orientierung':
        g['orientierung'] = orientierung(s, schritt, lambda w, a: bootstrap(w, a, schluessel, klumpen))
    g['hausvorschlag'] = hausvorschlag(n)
    return g


def ergebnis(datensatz_id, *, art, zuschreibung, lizenz, auswahl, ausschluesse, gruppen):
    return {'schema': 1, 'datensatz': datensatz_id, 'art': art, 'zuschreibung': zuschreibung,
            'lizenz': lizenz, 'auswahl': auswahl, 'plan': PLAN,
            'ausschluesse': ausschluesse, 'gruppen': gruppen}


def als_json(daten):
    """Eine Gruppe je Zeile: lesbare Unterschiede bei überschaubarer Grösse."""
    def kurz(x):
        return json.dumps(x, ensure_ascii=False, allow_nan=False)
    kopf = [f' {kurz(k)}: {kurz(v)}' for k, v in daten.items() if k != 'gruppen']
    gruppen = ',\n'.join('  ' + kurz(g) for g in daten['gruppen'])
    return '{\n' + ',\n'.join(kopf) + ',\n "gruppen": [\n' + gruppen + '\n ]\n}\n'
