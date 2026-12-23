"""Prüft jede Quelle mit PMID, PMCID oder DOI auf Rückzug, Bedenken der Redaktion und Berichtigung.

    python3 -I scripts/referenzdb/rueckzuege.py [--schreiben] [--ordner PFAD] [--ohne-crossref]

Liest die Kennungen aus src/, docs/, landing/ und supabase/, fragt PubMed und für DOI ausserhalb von
PubMed Crossref. Bei Übersichtsarbeiten prüft es auch die Literaturliste (PubMed und Europe PMC).
Vergleicht mit docs/forschung/rueckzuege.json; nur --schreiben ändert diese Datei. Ändert nie Werte der App.
Rückkehrcode 0: kein neuer Vermerk. 1: neuer Vermerk. 2: unvollständig geprüft, kein Freispruch.
"""
import argparse
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import date
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
ERGEBNIS = REPO / 'docs' / 'forschung' / 'rueckzuege.json'
ORTE = ('src', 'docs', 'landing/src', 'supabase')
ENDUNGEN = {'.ts', '.tsx', '.md', '.json', '.csv', '.sql'}
EIGENE = {'rueckzuege.json', 'RUECKZUEGE.md'}
EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
IDCONV = 'https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/'
EUROPEPMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest/MED/'
CROSSREF = 'https://api.crossref.org/works'
VERMERKE = {
    'RetractionIn': 'rueckzug',
    'PartialRetractionIn': 'teilrueckzug',
    'ExpressionOfConcernIn': 'bedenken',
    'ErratumIn': 'berichtigung',
    'CorrectedandRepublishedIn': 'berichtigt_neu_veroeffentlicht',
    'RetractedandRepublishedIn': 'rueckzug',
}
CROSSREF_ARTEN = {
    'retraction': 'rueckzug', 'withdrawal': 'rueckzug', 'removal': 'rueckzug', 'partial_retraction': 'teilrueckzug',
    'expression_of_concern': 'bedenken', 'correction': 'berichtigung', 'corrigendum': 'berichtigung', 'erratum': 'berichtigung',
}
DOI = re.compile(r'10\.\d{4,9}/[^\s"\'`<>|,;\\\]}{«»]+', re.I)
PMID = re.compile(r'(?:pmid["\'\s:=]*|pubmed\.ncbi\.nlm\.nih\.gov/|/med/)(\d{5,9})\b', re.I)
PMC = re.compile(r'\bPMC\d{5,9}\b', re.I)


def doi_saubern(roh):
    roh = urllib.parse.unquote(roh).lower()
    while roh:
        kurz = re.sub(r'(\.full)?\.pdf$|v\d+\.full\.pdf$', '', roh.rstrip('.:*_~…?/'))
        if kurz.endswith(')') and kurz.count(')') > kurz.count('('):
            kurz = kurz[:-1]
        if kurz == roh:
            break
        roh = kurz
    return re.split(r'\)\]|\)\(|\*\*', roh)[0]


def sammeln():
    """Kennung -> Fundstellen «datei:zeile»."""
    funde = {'doi': defaultdict(list), 'pmid': defaultdict(list), 'pmcid': defaultdict(list)}
    for ort in ORTE:
        for pfad in sorted((REPO / ort).rglob('*')):
            if pfad.suffix not in ENDUNGEN or pfad.name in EIGENE or 'node_modules' in pfad.parts:
                continue
            kurz = pfad.relative_to(REPO).as_posix()
            for nr, zeile in enumerate(pfad.read_text(encoding='utf-8', errors='replace').splitlines(), 1):
                stelle = f'{kurz}:{nr}'
                for art, muster, form in (('doi', DOI, doi_saubern), ('pmid', PMID, str), ('pmcid', PMC, str.upper)):
                    for m in muster.findall(zeile):
                        k = form(m)
                        if k and stelle not in funde[art][k]:
                            funde[art][k].append(stelle)
    return funde


ZITAT = re.compile(r'\b(?:citation|reference|source|titel|cite)\??\s*:\s*([\'"`])((?:(?!\1).)*\b(?:19|20)\d{2}\b(?:(?!\1).)*)\1')


def ohne_kennung():
    """Quellenangaben ohne DOI, PMID und PMCID. App: Zitat mit Jahreszahl, keine Kennung im Umkreis
    von sechs Zeilen (Näherung). Register: Einträge mit leerem Feld «doi»."""
    app, register = {}, {}
    for pfad in sorted((REPO / 'src').rglob('*.ts')):
        zeilen = pfad.read_text(encoding='utf-8').splitlines()
        for nr, zeile in enumerate(zeilen):
            for m in ZITAT.finditer(zeile):
                umfeld = zeile if len(zeile) > 400 else '\n'.join(zeilen[max(0, nr - 6):nr + 7])
                if not (DOI.search(umfeld) or PMID.search(umfeld) or PMC.search(umfeld)):
                    app.setdefault(m.group(2)[:200], f'{pfad.relative_to(REPO).as_posix()}:{nr + 1}')

    def gehen(o, datei):
        if isinstance(o, dict):
            if 'doi' in o and not any(o.get(k) for k in ('doi', 'pmid', 'pmcid')):
                name = next((str(o[k]) for k in ('titel', 'title', 'zitat', 'quelle', 'id', 'url') if o.get(k)), '(ohne Titel)')
                register.setdefault(datei, set()).add(name[:200])
            for v in o.values():
                gehen(v, datei)
        elif isinstance(o, list):
            for v in o:
                gehen(v, datei)

    for pfad in sorted((REPO / 'docs' / 'forschung').rglob('*.json')):
        if pfad.name not in EIGENE:
            gehen(json.loads(pfad.read_text(encoding='utf-8')), pfad.relative_to(REPO).as_posix())
    return {'app': [{'zitat': z, 'stelle': s} for z, s in app.items()], 'register': {d: sorted(n) for d, n in register.items()}}


def holen(url, daten=None, versuche=6):
    koerper = urllib.parse.urlencode(daten).encode() if daten else None
    for n in range(versuche):
        try:
            anfrage = urllib.request.Request(url, data=koerper, headers={'User-Agent': 'quellenpruefung/1.0'})
            with urllib.request.urlopen(anfrage, timeout=90) as antwort:
                inhalt = antwort.read()
            if b'API rate limit exceeded' not in inhalt[:400]:
                return inhalt
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code not in (429, 500, 502, 503, 504):
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            pass
        time.sleep(2 * 2 ** n)
    raise RuntimeError(f'keine Antwort: {url[:90]}')


def pakete(liste, groesse):
    liste = list(liste)
    for i in range(0, len(liste), groesse):
        yield liste[i:i + groesse]


def text(knoten, pfad):
    k = knoten.find(pfad)
    return ' '.join(''.join(k.itertext()).split()) if k is not None else ''


def pubmed(pmids):
    """PMID -> Eintrag mit Vermerken und Literaturliste."""
    aus = {}
    for paket in pakete(sorted(pmids), 150):
        baum = ET.fromstring(holen(EUTILS + 'efetch.fcgi', {'db': 'pubmed', 'retmode': 'xml', 'id': ','.join(paket)}))
        for a in baum.iter('PubmedArticle'):
            pmid = text(a, 'MedlineCitation/PMID')
            ids = {i.get('IdType'): (i.text or '').strip() for i in a.findall('PubmedData/ArticleIdList/ArticleId')}
            arten = [''.join(p.itertext()) for p in a.iter('PublicationType')]
            vermerke = [
                {'art': VERMERKE[c.get('RefType')], 'fundstelle': text(c, 'RefSource'), 'pmid': text(c, 'PMID') or None}
                for c in a.iter('CommentsCorrections') if c.get('RefType') in VERMERKE
            ]
            if 'Retracted Publication' in arten and not any(v['art'] == 'rueckzug' for v in vermerke):
                vermerke.append({'art': 'rueckzug', 'fundstelle': 'PubMed: Retracted Publication', 'pmid': None})
            literatur = [
                {i.get('IdType'): (i.text or '').strip() for i in r.findall('ArticleIdList/ArticleId')} | {'zitat': text(r, 'Citation')}
                for r in a.findall('PubmedData/ReferenceList//Reference')
            ]
            aus[pmid] = {
                'pmid': pmid, 'doi': (ids.get('doi') or '').lower() or None, 'titel': text(a, 'MedlineCitation/Article/ArticleTitle'),
                'zeitschrift': text(a, 'MedlineCitation/Article/Journal/ISOAbbreviation'),
                'jahr': text(a, 'MedlineCitation/Article/Journal/JournalIssue/PubDate/Year') or text(a, 'MedlineCitation/Article/ArticleDate/Year'),
                'arten': arten, 'vermerke': vermerke, 'literatur': literatur,
                'ist_vermerk': any(p in ('Published Erratum', 'Retraction of Publication', 'Retraction Notice', 'Expression of Concern') for p in arten),
            }
        time.sleep(1)
    return aus


def doi_zu_pmid(dois):
    """PubMed-Suche; die Zuordnung prüft der Aufrufer über die DOI im geladenen Eintrag."""
    treffer = set()
    for paket in pakete(sorted(dois), 40):
        frage = ' OR '.join(f'"{d}"[doi]' for d in paket)
        antwort = json.loads(holen(EUTILS + 'esearch.fcgi', {'db': 'pubmed', 'retmode': 'json', 'retmax': 500, 'term': frage}))
        treffer.update(antwort['esearchresult'].get('idlist', []))
        time.sleep(1)
    return treffer


def pmc_zu_pmid(pmcids):
    aus = {}
    for paket in pakete(sorted(pmcids), 100):
        antwort = json.loads(holen(IDCONV + '?' + urllib.parse.urlencode({'ids': ','.join(paket), 'format': 'json'})))
        for r in antwort.get('records', []):
            if r.get('pmid'):
                aus[r['requested-id'].upper()] = str(r['pmid'])
        time.sleep(1)
    return aus


def crossref(dois):
    """DOI -> (gefunden, Vermerke, Titel) aus «updated-by», dort stehen auch die Einträge von Retraction Watch."""
    aus = {d: (False, [], '') for d in dois}
    frage = {'filter': ','.join('doi:' + d for d in dois), 'rows': 2 * len(dois)}
    for m in json.loads(holen(CROSSREF + '?' + urllib.parse.urlencode(frage)))['message']['items']:
        vermerke = [
            {'art': CROSSREF_ARTEN[u.get('type', '').lower()], 'fundstelle': f"Crossref: {u.get('DOI')} ({u.get('source', 'publisher')})", 'pmid': None}
            for u in m.get('updated-by', []) if u.get('type', '').lower() in CROSSREF_ARTEN
        ]
        titel = (m.get('title') or [''])[0]
        if re.match(r'\W*(retracted|withdrawn)\b', titel, re.I) and not vermerke:
            vermerke.append({'art': 'rueckzug', 'fundstelle': 'Crossref: Titel', 'pmid': None})
        aus[m['DOI'].lower()] = (True, vermerke, titel)
    return aus


def literatur_europepmc(pmid):
    roh = holen(EUROPEPMC + f'{pmid}/references?format=json&pageSize=1000')
    liste = (json.loads(roh).get('referenceList') or {}).get('reference', []) if roh else []
    return [{'pubmed': str(x['id']) if x.get('source') == 'MED' else '', 'doi': x.get('doi') or '', 'zitat': x.get('title') or ''} for x in liste]


def ist_uebersicht(e):
    titel = unicodedata.normalize('NFKC', e['titel']).lower()
    return bool({'Meta-Analysis', 'Systematic Review', 'Network Meta-Analysis'} & set(e['arten'])) or bool(re.search(r'meta-?\s?analy|systematic', titel))


def kurzform(e):
    return {k: e[k] for k in ('pmid', 'doi', 'titel', 'zeitschrift', 'jahr')}


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--schreiben', action='store_true')
    p.add_argument('--ohne-crossref', action='store_true')
    p.add_argument('--ordner', type=Path, help='Zwischenspeicher für Crossref-Antworten, ausserhalb des Repositorys')
    a = p.parse_args()

    funde = sammeln()
    print({k: len(v) for k, v in funde.items()}, flush=True)
    pmc = pmc_zu_pmid(funde['pmcid'])
    kandidaten = set(funde['pmid']) | set(pmc.values()) | doi_zu_pmid(funde['doi'])
    eintraege = pubmed(kandidaten)
    nach_doi = {e['doi']: k for k, e in eintraege.items() if e['doi']}

    stellen = defaultdict(list)
    for art, zu in (('pmid', lambda k: k if k in eintraege else None), ('pmcid', pmc.get), ('doi', nach_doi.get)):
        for k, orte in funde[art].items():
            ziel = zu(k)
            if ziel in eintraege:
                stellen[ziel] += [o for o in orte if o not in stellen[ziel]]

    offen = {'pmid': sorted(set(funde['pmid']) - set(eintraege)), 'pmcid': sorted(set(funde['pmcid']) - set(pmc)), 'doi': [], 'uebersicht_ohne_literaturliste': []}
    gefunden = []
    for k, orte in stellen.items():
        e = eintraege[k]
        if e['vermerke']:
            gefunden.append(kurzform(e) | {'vermerke': e['vermerke'], 'stellen': orte})

    ausserhalb = sorted(d for d in funde['doi'] if d not in nach_doi)
    ohne_antwort = []
    crossref_ok = 0
    speicher = a.ordner / 'crossref.json' if a.ordner else None
    bekannt = json.loads(speicher.read_text()) if speicher and speicher.exists() else {}
    if not a.ohne_crossref:
        # Kommas trennen im Filter; solche Kennungen sind ohnehin Lesefehler.
        for paket in pakete([d for d in ausserhalb if d not in bekannt], 40):
            try:
                bekannt.update(crossref(paket))
            except (RuntimeError, urllib.error.HTTPError):
                ohne_antwort += paket
            time.sleep(1)
        if speicher:
            a.ordner.mkdir(parents=True, exist_ok=True)
            speicher.write_text(json.dumps(bekannt))
        for d in ausserhalb:
            if d in ohne_antwort:
                continue
            ok, vermerke, titel = bekannt[d]
            if not ok:
                offen['doi'].append(d)
                continue
            crossref_ok += 1
            if vermerke:
                gefunden.append({'pmid': None, 'doi': d, 'titel': titel, 'zeitschrift': '', 'jahr': '', 'vermerke': vermerke, 'stellen': funde['doi'][d]})
    else:
        ohne_antwort = ausserhalb

    uebersichten = {k for k in stellen if ist_uebersicht(eintraege[k])}
    in_app = {k for k in uebersichten if any(x.startswith('src/') for x in stellen[k])}
    angaben = {}
    zitiert = defaultdict(set)
    zitiert_doi = defaultdict(set)
    for k in uebersichten:
        listen = [eintraege[k]['literatur'], literatur_europepmc(k)]
        time.sleep(0.2)
        literatur = listen[0] + listen[1]
        # Die Listen überschneiden sich; je Liste zählen, die bessere nennen.
        angaben[k] = max(((len(x), sum(bool(r.get('pubmed') or r.get('doi')) for r in x)) for x in listen), key=lambda z: (z[1], z[0]))
        if not literatur:
            offen['uebersicht_ohne_literaturliste'].append(k)
        for r in literatur:
            if r.get('pubmed'):
                zitiert[r['pubmed']].add(k)
            elif r.get('doi'):
                zitiert_doi[r['doi'].lower()].add(k)
    zusatz = pubmed((set(zitiert) | doi_zu_pmid(zitiert_doi)) - set(eintraege))
    alle = eintraege | zusatz
    for k, e in alle.items():
        for u in zitiert_doi.get(e['doi'], ()):
            zitiert[k].add(u)
    for k in uebersichten:
        zitiert[k].discard(k)  # manche Listen nennen die Arbeit selbst
    in_uebersichten = [
        kurzform(alle[k]) | {'vermerke': [v for v in alle[k]['vermerke'] if v['art'] != 'berichtigung'], 'zitiert_in': sorted(us), 'in_app': bool(us & in_app)}
        for k, us in sorted(zitiert.items()) if us and k in alle and any(v['art'] != 'berichtigung' for v in alle[k]['vermerke'])
    ]

    kennungslos = ohne_kennung()
    gefunden.sort(key=lambda g: (g['doi'] or '', g['pmid'] or ''))
    neu = {
        'schema': 1, 'stand': date.today().isoformat(),
        'zahlen': {
            'doi_im_bestand': len(funde['doi']), 'pmid_im_bestand': len(funde['pmid']), 'pmcid_im_bestand': len(funde['pmcid']),
            'in_pubmed_geprueft': len(stellen), 'nur_crossref_geprueft': crossref_ok, 'ohne_antwort': len(ohne_antwort),
            'uebersichten': len(uebersichten), 'uebersichten_in_der_app': len(in_app), 'zitierte_arbeiten_geprueft': len([k for k in zitiert if k in alle]),
            'ohne_kennung_app': len(kennungslos['app']),
            'ohne_kennung_register': len(set().union(*kennungslos['register'].values())) if kennungslos['register'] else 0,
        },
        'quellen': gefunden, 'in_uebersichten': in_uebersichten,
        'uebersichten': [kurzform(eintraege[k]) | {'in_app': k in in_app, 'literaturangaben': angaben[k][0], 'mit_kennung': angaben[k][1]} for k in sorted(uebersichten)],
        'ohne_kennung': kennungslos, 'nicht_zuordenbar': offen, 'ohne_antwort': ohne_antwort,
    }

    def schluessel(d):
        s = {('quelle', q['doi'] or q['pmid'], v['art'], v['fundstelle']) for q in d['quellen'] for v in q['vermerke']}
        return s | {('zitiert', q['doi'] or q['pmid'], v['art'], u) for q in d['in_uebersichten'] for v in q['vermerke'] for u in q['zitiert_in']}

    alt = json.loads(ERGEBNIS.read_text(encoding='utf-8')) if ERGEBNIS.exists() else None
    frisch = schluessel(neu) - (schluessel(alt) if alt else set())
    print(json.dumps(neu['zahlen'], ensure_ascii=False))
    for f in sorted(frisch, key=str):
        print('NEU', *f)
    if a.schreiben:
        ERGEBNIS.write_text(json.dumps(neu, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    if ohne_antwort:
        print(f'UNVOLLSTÄNDIG: {len(ohne_antwort)} DOI ohne Antwort von Crossref')
    return 1 if frisch else 2 if ohne_antwort else 0


if __name__ == '__main__':
    sys.exit(main())
