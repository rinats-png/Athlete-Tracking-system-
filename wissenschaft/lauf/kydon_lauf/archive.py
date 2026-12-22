"""Datenarchive (Zenodo, Dataverse, Figshare, OSF, PhysioNet, UCI, sonst DataCite): nur offene
Metadaten-Schnittstellen. Keine Anmeldung, keine Rohdaten, keine Personendaten.

Ein «Stand» hält je Datensatz fest: Version, Änderungsdatum, Lizenz und die vom Archiv genannten
Prüfsummen (ohne Dateinamen). Verglichen wird immer nur mit dem eigenen früheren Stand."""
from __future__ import annotations

import hashlib
import json
import re
from urllib.parse import unquote

from . import konfig
from .netz import AnfrageFehler
from .quellen import doi_norm

ENTFERNT = (404, 410)
GESPERRT = (401, 403, 429)
MAX_SUMMEN = 40      # im Stand abgelegt; verglichen wird über die Gesamtsumme aller


# ---------------------------------------------------------------- Kennungen
MUSTER = [
    ("zenodo", r"zenodo\.org/(?:api/)?records?/(\d+)|10\.5281/zenodo\.(\d+)"),
    ("figshare", r"figshare\.com/(?:v2/)?articles/(?:[^\s\"']*?/)?(\d{5,})|10\.6084/m9\.figshare\.(\d+)"),
    ("osf", r"(?<![\w.])osf\.io/([a-z0-9]{5})(?![a-z0-9])|10\.17605/osf\.io/([a-z0-9]{5})"),
    ("physionet", r"physionet\.org/(?:content|files)/([a-z0-9-]+)"),
    ("uci", r"archive\.ics\.uci\.edu/(?:ml/)?dataset/(\d+)"),
]
DOI = re.compile(r"10\.\d{4,9}/[^\s;,\"'<>|\\\]\)\}]+", re.I)


def kennungen(text: str) -> list[tuple[str, str]]:
    """Alle Archivkennungen in einer Zeichenkette, als (Archiv, Kennung)."""
    text = unquote(text or "")
    aus = []
    for art, muster in MUSTER:
        for m in re.finditer(muster, text, re.I):
            aus.append((art, next(g for g in m.groups() if g).lower()))
    k = konfig.quellen()
    for d in DOI.findall(text):
        d = doi_norm(d.rstrip("."))
        if not d:
            continue
        vorsatz = d.split("/")[0]
        if vorsatz in k.get("dataverse_hosts", {}):
            aus.append(("dataverse", d))
        elif vorsatz in k["datenarchive"]["datacite_vorsaetze"]:
            aus.append(("datacite", d))
    return list(dict.fromkeys(aus))


def schluessel(art: str, kennung: str) -> str:
    return f"{art}:{kennung}"


def verzeichnis() -> tuple[list[tuple[str, str]], list[str]]:
    """Datensätze aus docs/forschung/referenzdb/verzeichnis*.json. Das Format gehört einem anderen
    Arbeitsschritt: Es werden nur Kennungen aus allen Zeichenketten gelesen, unbekannte Felder
    stören nicht, eine fehlende Datei ist kein Fehler."""
    funde, probleme = [], []
    ordner = konfig.repo() / "docs" / "forschung" / "referenzdb"
    for f in sorted(ordner.glob("verzeichnis*.json")) if ordner.is_dir() else []:
        try:
            stapel = [json.loads(f.read_text(encoding="utf-8"))]
        except (OSError, ValueError, RecursionError) as e:
            probleme.append(f"{f.name} nicht lesbar ({type(e).__name__})")
            continue
        while stapel:
            x = stapel.pop()
            if isinstance(x, dict):
                stapel.extend(x.values())
            elif isinstance(x, list):
                stapel.extend(x)
            elif isinstance(x, str):
                funde += kennungen(x)
    return sorted(set(funde)), probleme


def beobachtete() -> tuple[dict[str, dict], list[str]]:
    """{Schlüssel: {art, id, herkunft, tests, themen}} aus der Zweitrecherche und dem Verzeichnis."""
    aus: dict[str, dict] = {}

    def merke(art, kennung, herkunft, tests=(), themen=()):
        e = aus.setdefault(schluessel(art, kennung), {"art": art, "id": kennung, "herkunft": set(),
                                                      "tests": set(), "themen": set()})
        e["herkunft"].add(herkunft)
        e["tests"].update(tests)
        e["themen"].update(themen)

    for d in konfig.beobachtet()["datensaetze"]:
        merke(d["art"], d["id"], "zweitrecherche", d.get("tests", ()), d.get("themen", ()))
    funde, probleme = verzeichnis()
    for art, kennung in funde:
        merke(art, kennung, "referenzdb")
    return aus, probleme


# ---------------------------------------------------------------- Lizenz
def lizenz_klasse(angabe: str | None) -> str:
    """«frei» nur CC BY, CC0 und gemeinfrei; «nicht frei» jede andere Angabe; «unbekannt» ohne Angabe."""
    t = (angabe or "").lower().strip()
    if not t or t in ("unbekannt", "unknown", "other"):
        return "unbekannt"
    if re.search(r"[- /](nc|nd|sa)\b|non.?commercial|no.?deriv|share.?alike", t):
        return "nicht frei"
    frei = (r"\bcc[- ]?0\b|publicdomain/(zero|mark)|public domain|gemeinfrei|\bpddl\b|cc-pddc|"
            r"creativecommons\.org/licenses/by/\d|\bcc[- ]by\b|creative commons attribution")
    return "frei" if re.search(frei, t) else "nicht frei"


def _rechte(liste) -> str | None:
    """DataCite-rightsList zu einer Zeichenkette; reine Zugriffsvermerke zählen nicht als Lizenz."""
    # Eingetragene Kennungen (SPDX) sind eindeutig; Freitexte nur, wenn es keine gibt.
    liste = liste or []
    kurz = [r["rightsIdentifier"] for r in liste if r.get("rightsIdentifier")]
    namen = [n for n in kurz or [r.get("rights") or r.get("rightsUri") for r in liste]
             if n and not re.search(r"^(open|closed|embargoed|restricted)( ?access)?$|access.?rights|info:eu-repo|"
                                    r"^(open|closed|embargoed|restricted) access", n, re.I)]
    return " | ".join(sorted(set(namen))) or None


# ---------------------------------------------------------------- Stände je Archiv
def stand(version=None, geaendert=None, lizenz=None, summen=(), neueste=None) -> dict:
    summen = sorted({s for s in summen if s})
    return {"status": "vorhanden", "version": None if version is None else str(version), "neueste": neueste,
            "geaendert": geaendert, "lizenz": lizenz, "dateien": len(summen), "pruefsummen": summen[:MAX_SUMMEN],
            "gesamtsumme": hashlib.sha256("\n".join(summen).encode()).hexdigest()[:16] if summen else None}


def _zenodo(netz, k, kid):
    d = netz.json(f"{k['url']}/records/{kid}/versions/latest", {}, k["abstand_s"])
    m = d["metadata"]
    return stand(m.get("version"), d.get("modified") or d.get("updated"), (m.get("license") or {}).get("id"),
                 [f.get("checksum") for f in d.get("files", [])], str(d["id"]))


def _figshare(netz, k, kid):
    d = netz.json(f"{k['url']}/articles/{kid}", {}, k["abstand_s"])
    return stand(d.get("version"), d.get("modified_date"), (d.get("license") or {}).get("name"),
                 [f"md5:{f['computed_md5']}" for f in d.get("files", []) if f.get("computed_md5")],
                 str(d.get("version")))


def _dataverse(netz, k, doi):
    host = konfig.quellen()["dataverse_hosts"][doi.split("/")[0]]
    d = netz.json(f"https://{host}/api/datasets/:persistentId/",
                  {"persistentId": "doi:" + doi.upper().replace("DOI:", "")}, k["abstand_s"])
    v = d["data"]["latestVersion"]
    summen = []
    for f in v.get("files", []):
        df = f.get("dataFile") or {}
        c = df.get("checksum") or {}
        if c.get("value"):
            summen.append(f"{str(c.get('type', '')).lower()}:{c['value']}")
        elif df.get("md5"):
            summen.append("md5:" + df["md5"])
    version = f"{v.get('versionNumber')}.{v.get('versionMinorNumber')}"
    lizenz = v.get("license") or v.get("termsOfUse")
    if isinstance(lizenz, dict):
        lizenz = lizenz.get("name")
    return stand(version, v.get("lastUpdateTime"), lizenz[:120] if lizenz else None, summen, version)


def _osf(netz, k, kid):
    d = netz.json(f"{k['url']}/nodes/{kid}/", {"embed": "license"}, k["abstand_s"])["data"]
    lizenz = ((((d.get("embeds") or {}).get("license") or {}).get("data") or {}).get("attributes") or {}).get("name")
    summen = []      # nur die oberste Ebene des OSF-Speichers
    dateien = netz.json(f"{k['url']}/nodes/{kid}/files/osfstorage/", {"page[size]": 100}, k["abstand_s"])
    for f in dateien.get("data", []):
        h = ((f.get("attributes") or {}).get("extra") or {}).get("hashes") or {}
        if h.get("sha256"):
            summen.append("sha256:" + h["sha256"])
    return stand(None, d["attributes"].get("date_modified"), lizenz, summen)


def _datacite(netz, k, doi):
    a = netz.json(f"{k['url']}/dois/{doi}", {}, k["abstand_s"])["data"]["attributes"]
    geaendert = max((x.get("date", "") for x in a.get("dates") or [] if x.get("dateType") == "Updated"), default=None)
    return stand(a.get("version"), geaendert, _rechte(a.get("rightsList")), neueste=a.get("version"))


def _physionet(netz, k, slug):
    liste = netz.json(f"{k['url']}/api/v1/project/published/{slug}/", {}, k["abstand_s"])
    if not isinstance(liste, list):
        raise ValueError("unerwartete Antwort PhysioNet")
    if not liste:
        raise AnfrageFehler("PhysioNet: nicht veröffentlicht", 404)
    neu = max(liste, key=lambda x: [int(n) for n in re.findall(r"\d+", x.get("version", "0"))])
    version = neu["version"]
    text = netz.holen(f"{k['url']}/files/{slug}/{version}/SHA256SUMS.txt", {}, k["abstand_s"])
    summen = ["sha256:" + z.split()[0] for z in text.splitlines() if re.match(r"[0-9a-f]{64} ", z)]
    # Die Schnittstelle nennt keine Lizenz; sie steht beim Datensatz-DOI (DataCite).
    lizenz = None
    m = DOI.search(neu.get("citation") or "")
    if m:
        dc = konfig.quellen()["quelle"]["datacite"]
        lizenz = _datacite(netz, dc, m.group(0).rstrip("."))["lizenz"]
    return stand(version, None, lizenz, summen, version)


def _uci(netz, k, kid):
    d = netz.json(f"{k['url']}/api/dataset", {"id": kid}, k["abstand_s"])
    if d.get("status") != 200:
        raise AnfrageFehler(f"UCI: {d.get('message')}", d.get("status"))
    x, lizenz = d["data"], None
    if x.get("dataset_doi"):
        dc = konfig.quellen()["quelle"]["datacite"]
        lizenz = _datacite(netz, dc, x["dataset_doi"])["lizenz"]
    return stand(None, x.get("last_updated"), lizenz)


ADAPTER = {"zenodo": _zenodo, "figshare": _figshare, "dataverse": _dataverse, "osf": _osf,
           "datacite": _datacite, "physionet": _physionet, "uci": _uci}


def abfragen(netz, art: str, kennung: str) -> dict:
    """Aktueller Stand eines Datensatzes. Entfernt = 404/410; 403 und 429 sind Sperren, keine Entfernung."""
    try:
        return ADAPTER[art](netz, konfig.quellen()["quelle"][art], kennung)
    except AnfrageFehler as e:
        if e.code in ENTFERNT:
            return {"status": "entfernt"}
        raise


VERGLEICH = (("neueste", "neue_version"), ("version", "neue_version"), ("lizenz", "lizenz_geaendert"),
             ("gesamtsumme", "dateien_geaendert"), ("geaendert", "datum_geaendert"))


def unterschiede(alt: dict | None, neu: dict, kennung: str) -> list[tuple[str, str | None, str | None]]:
    if neu["status"] == "entfernt":
        return [] if alt and alt["status"] == "entfernt" else [("entfernt", None, None)]
    if alt is None:
        # Schon bei der Aufnahme überholt (Zenodo: die beobachtete Nummer ist eine frühere Fassung).
        veraltet = neu.get("neueste") and kennung.isdigit() and len(kennung) > 5 and neu["neueste"] != kennung
        return [("neue_version", kennung, neu["neueste"])] if veraltet else []
    if alt["status"] == "entfernt":
        return [("wieder_vorhanden", None, None)]
    aus, arten = [], set()
    for feld, art in VERGLEICH:
        if alt.get(feld) != neu.get(feld) and art not in arten:
            arten.add(art)
            aus.append((art, alt.get(feld), neu.get(feld)))
    # Das Datum allein zählt nur, wenn sich sonst nichts Benennbares geändert hat.
    return [a for a in aus if a[0] != "datum_geaendert" or len(aus) == 1]


# ---------------------------------------------------------------- Suche nach neuen Datensätzen
def anfrage(bereich: dict, von: str | None, bis: str) -> str:
    def begriff(x):
        teile = [f'(titles.title:"{t}" OR descriptions.description:"{t}")' for t in x.split(" + ")]
        return "(" + " AND ".join(teile) + ")"

    q = "(" + " OR ".join(map(begriff, bereich["begriffe"])) + ")"
    return q + (f" AND created:[{von} TO {bis}]" if von else "")


def suche(netz, k, bereich: dict, von: str | None, bis: str, grenze: int) -> tuple[list[dict], int]:
    """DataCite führt die Metadaten aller beobachteten Archive samt Lizenzangabe."""
    d = netz.json(k["url"] + "/dois", {"query": anfrage(bereich, von, bis), "resource-type-id": "dataset",
                  "prefix": ",".join(konfig.quellen()["datenarchive"]["suche_vorsaetze"]),
                  "page[size]": min(grenze, 100), "sort": "-created"}, k["abstand_s"])
    if "data" not in d:
        raise ValueError(f"unerwartete Antwort DataCite: {str(d)[:200]}")
    funde = []
    for r in d["data"]:
        a = r["attributes"]
        titel = " ".join(" ".join(t.get("title", "") for t in a.get("titles") or []).split())
        text = (titel + " " + " ".join(x.get("description") or "" for x in a.get("descriptions") or [])).lower()
        if not titel or not konfig.passt(text, bereich["muss"]):
            continue
        # Fassungen eines Datensatzes zählen einmal (Konzept-DOI, sofern genannt).
        stamm = next((x.get("relatedIdentifier") for x in a.get("relatedIdentifiers") or []
                      if x.get("relationType") == "IsVersionOf" and x.get("relatedIdentifierType") == "DOI"), None)
        funde.append({"doi": doi_norm(stamm) or doi_norm(a.get("doi")), "titel": titel[:300],
                      "lizenz": _rechte(a.get("rightsList"))})
    return [f for f in funde if f["doi"]], d.get("meta", {}).get("total", len(funde))
