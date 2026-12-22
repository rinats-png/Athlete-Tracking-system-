"""Adapter für Europe PMC, PubMed, OpenAlex, Crossref. Alle liefern dieselbe Satzform."""
from __future__ import annotations

import html
import os
import re
import xml.etree.ElementTree as ET

RETRAKTION = "zurueckgezogen"
BEDENKEN = "bedenken"
KORRIGIERT = "korrigiert"


def doi_norm(doi: str | None) -> str | None:
    if not doi:
        return None
    d = re.sub(r"^(https?://(dx\.)?doi\.org/|doi:)", "", doi.strip(), flags=re.I).lower()
    return d if re.match(r"^10\.\d{4,9}/\S+$", d) else None


def _text(s) -> str:
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", s or "")).split())


def satz(quelle, titel, doi=None, pmid=None, pmcid=None, jahr=None, journal=None,
         kurz=None, lizenz=None, flags=(), meldungen=()):
    return {"quelle": quelle, "titel": _text(titel), "doi": doi_norm(doi), "pmid": pmid or None,
            "pmcid": pmcid or None, "jahr": int(jahr) if jahr else None, "journal": _text(journal) or None,
            "kurz": _text(kurz)[:4000] or None, "lizenz": lizenz or None,
            "flags": sorted(set(flags)), "meldungen": sorted(set(meldungen))}


# ---------------------------------------------------------------- Abfragesprachen
def abfrage(quelle: str, bereich: dict) -> str:
    """Ein Begriff «a + b» verlangt beide Teile."""
    b, k = bereich["begriffe"], bereich["kontext"]
    if quelle == "crossref":                                       # nur Freitext
        return f"{b[0].replace(' + ', ' ')} normative reference values"
    form = {"europepmc": lambda x: f'(TITLE:"{x}" OR ABSTRACT:"{x}")', "pubmed": lambda x: f'"{x}"[tiab]',
            "openalex": lambda x: f'"{x}"'}[quelle]

    def begriff(x):
        teile = [form(t) for t in x.split(" + ")]
        return teile[0] if len(teile) == 1 else "(" + " AND ".join(teile) + ")"

    return f"({' OR '.join(map(begriff, b))}) AND ({' OR '.join(map(begriff, k))})"


# ---------------------------------------------------------------- Europe PMC
def _epmc_satz(r: dict) -> dict:
    typen = " ".join((r.get("pubTypeList") or {}).get("pubType", [])).lower()
    flags, meld = [], []
    if "retracted publication" in typen:
        flags.append(RETRAKTION)
    for c in (r.get("commentCorrectionList") or {}).get("commentCorrection", []):
        art = (c.get("type") or "").lower()
        if art.startswith("retraction in"):
            flags.append(RETRAKTION)
        elif art.startswith("expression of concern in"):
            flags.append(BEDENKEN)
        elif art.startswith("erratum in") or art.startswith("corrected and republished in"):
            flags.append(KORRIGIERT)
        else:
            continue
        meld.append(f"europepmc:{art}:{c.get('id') or c.get('reference', '')}")
    j = ((r.get("journalInfo") or {}).get("journal") or {}).get("title")
    return satz("europepmc", r.get("title"), r.get("doi"), r.get("pmid"), r.get("pmcid"),
                r.get("pubYear"), j, r.get("abstractText"), r.get("license"), flags, meld)


def suche_europepmc(netz, k, anfrage, von, bis, grenze):
    q = anfrage
    if von:
        q += f" AND (FIRST_IDATE:[{von} TO {bis}] OR FIRST_PDATE:[{von} TO {bis}])"
    cursor, saetze, gesamt = "*", [], 0
    while len(saetze) < grenze:
        d = netz.json(k["url"] + "/search", {"query": q, "format": "json", "resultType": "core",
                      "pageSize": min(100, grenze - len(saetze)), "cursorMark": cursor}, k["abstand_s"])
        if "hitCount" not in d:
            raise ValueError(f"unerwartete Antwort Europe PMC: {str(d)[:200]}")
        gesamt = d["hitCount"]
        treffer = d.get("resultList", {}).get("result", [])
        saetze += map(_epmc_satz, treffer)
        neu = d.get("nextCursorMark")
        if not treffer or not neu or neu == cursor:
            break
        cursor = neu
    return saetze, gesamt


def pruefe_europepmc(netz, k, dois):
    q = " OR ".join(f'DOI:"{d}"' for d in dois)
    d = netz.json(k["url"] + "/search", {"query": q, "format": "json", "resultType": "core", "pageSize": 100}, k["abstand_s"])
    return [_epmc_satz(r) for r in d.get("resultList", {}).get("result", [])]


# ---------------------------------------------------------------- PubMed
def _pubmed_saetze(xml: str) -> list[dict]:
    wurzel = ET.fromstring(xml)
    saetze = []
    for a in wurzel.iter("PubmedArticle"):
        ids = {i.get("IdType"): (i.text or "") for i in a.findall("./PubmedData/ArticleIdList/ArticleId")}
        typen = [(t.text or "").lower() for t in a.iter("PublicationType")]
        flags, meld = [], []
        if "retracted publication" in typen:
            flags.append(RETRAKTION)
        for c in a.iter("CommentsCorrections"):
            art = c.get("RefType", "")
            flag = {"RetractionIn": RETRAKTION, "ExpressionOfConcernIn": BEDENKEN, "ErratumIn": KORRIGIERT,
                    "CorrectedandRepublishedIn": KORRIGIERT}.get(art)
            if flag:
                flags.append(flag)
                meld.append(f"pubmed:{art}:{c.findtext('PMID') or c.findtext('RefSource')}")
        t = a.find(".//ArticleTitle")
        jahr = a.findtext(".//JournalIssue/PubDate/Year") or (a.findtext(".//JournalIssue/PubDate/MedlineDate") or "")[:4]
        saetze.append(satz("pubmed", "".join(t.itertext()) if t is not None else "", ids.get("doi"),
                           ids.get("pubmed"), ids.get("pmc"), jahr if jahr.isdigit() else None,
                           a.findtext(".//Journal/Title"),
                           " ".join("".join(x.itertext()) for x in a.iter("AbstractText")), None, flags, meld))
    return saetze


def pruefe_pubmed(netz, k, pmids):
    if not pmids:
        return []
    return _pubmed_saetze(netz.holen(k["url"] + "/efetch.fcgi", {"db": "pubmed", "id": ",".join(pmids), "retmode": "xml"}, k["abstand_s"]))


def suche_pubmed(netz, k, anfrage, von, bis, grenze):
    p = {"db": "pubmed", "term": anfrage, "retmode": "json", "retmax": grenze, "sort": "pub_date"}
    if von:
        p.update(datetype="edat", mindate=von.replace("-", "/"), maxdate=bis.replace("-", "/"))
    d = netz.json(k["url"] + "/esearch.fcgi", p, k["abstand_s"]).get("esearchresult", {})
    if "idlist" not in d:
        raise ValueError(f"unerwartete Antwort PubMed: {str(d)[:200]}")
    ids, saetze = d["idlist"], []
    for i in range(0, len(ids), 100):
        saetze += pruefe_pubmed(netz, k, ids[i:i + 100])
    return saetze, int(d.get("count", len(ids)))


# ---------------------------------------------------------------- OpenAlex
def _geheim(k):
    s = os.environ.get(k.get("schluessel_umgebung", ""), "")
    return {"api_key": s} if s else None


def _oa_satz(r):
    inv = r.get("abstract_inverted_index") or {}
    woerter = sorted((p, w) for w, ps in inv.items() for p in ps)
    ort = r.get("primary_location") or {}
    return satz("openalex", r.get("display_name"), r.get("doi"),
                ((r.get("ids") or {}).get("pmid") or "").rstrip("/").split("/")[-1] or None, None,
                r.get("publication_year"), (ort.get("source") or {}).get("display_name"),
                " ".join(w for _, w in woerter), ort.get("license"),
                [RETRAKTION] if r.get("is_retracted") else [])


OA_FELDER = "id,doi,ids,display_name,publication_year,primary_location,abstract_inverted_index,is_retracted"


def suche_openalex(netz, k, anfrage, von, bis, grenze):
    p = {"search": anfrage, "per-page": min(grenze, 100), "select": OA_FELDER}
    if von:
        p["filter"] = f"from_publication_date:{von},to_publication_date:{bis}"
    d = netz.json(k["url"] + "/works", p, k["abstand_s"], _geheim(k))
    if "results" not in d:
        raise ValueError(f"unerwartete Antwort OpenAlex: {str(d)[:200]}")
    return [_oa_satz(r) for r in d["results"]], d["meta"]["count"]


def zitationen_openalex(netz, k, doi, von):
    """Neuere Arbeiten, die eine Schlüsselstudie zitieren."""
    w = netz.json(f"{k['url']}/works/doi:{doi}", {"select": "id"}, k["abstand_s"], _geheim(k))
    f = "cites:" + w["id"].rsplit("/", 1)[-1] + (f",from_publication_date:{von}" if von else "")
    d = netz.json(k["url"] + "/works", {"filter": f, "per-page": 100, "select": OA_FELDER,
                  "sort": "publication_date:desc"}, k["abstand_s"], _geheim(k))
    return [_oa_satz(r) for r in d["results"]], d["meta"]["count"]


# ---------------------------------------------------------------- Crossref
CR_FLAGS = {"retraction": RETRAKTION, "withdrawal": RETRAKTION, "removal": RETRAKTION,
            "partial_retraction": RETRAKTION, "expression_of_concern": BEDENKEN,
            "correction": KORRIGIERT, "erratum": KORRIGIERT, "corrigendum": KORRIGIERT}


def _cr_satz(r):
    flags, meld = [], []
    for u in r.get("updated-by") or []:
        art = (u.get("type") or "").lower().replace("-", "_")
        if art in CR_FLAGS:
            flags.append(CR_FLAGS[art])
            meld.append(f"crossref:{art}:{u.get('DOI')}:{u.get('source', '')}")
    teile = ((r.get("published") or r.get("issued") or {}).get("date-parts") or [[None]])[0]
    lizenz = " ".join(sorted({x.get("URL", "") for x in r.get("license") or [] if "creativecommons" in x.get("URL", "")}))
    return satz("crossref", " ".join(r.get("title") or []), r.get("DOI"), None, None, teile[0],
                " ".join(r.get("container-title") or []), r.get("abstract"), lizenz, flags, meld)


def suche_crossref(netz, k, anfrage, von, bis, grenze):
    f = "type:journal-article"
    if von:
        f += f",from-created-date:{von},until-created-date:{bis}"
    d = netz.json(k["url"] + "/works", {"query.bibliographic": anfrage, "filter": f, "rows": grenze}, k["abstand_s"])
    m = d.get("message", {})
    if "items" not in m:
        raise ValueError(f"unerwartete Antwort Crossref: {str(d)[:200]}")
    return [_cr_satz(r) for r in m["items"]], m["total-results"]


def pruefe_crossref(netz, k, dois):
    f = ",".join(f"doi:{d}" for d in dois if "," not in d)
    d = netz.json(k["url"] + "/works", {"filter": f, "rows": 100}, k["abstand_s"])
    return [_cr_satz(r) for r in d.get("message", {}).get("items", [])]


def literaturliste_crossref(netz, k, doi):
    d = netz.json(f"{k['url']}/works/{doi}", {}, k["abstand_s"])
    refs = d.get("message", {}).get("reference", [])
    s = [satz("crossref-literaturliste", r.get("article-title") or r.get("unstructured"), r.get("DOI"),
              jahr=(r.get("year") or "")[:4] if (r.get("year") or "")[:4].isdigit() else None,
              journal=r.get("journal-title")) for r in refs if r.get("DOI")]
    return s, len(refs)


SUCHE = {"europepmc": suche_europepmc, "pubmed": suche_pubmed, "openalex": suche_openalex, "crossref": suche_crossref}
