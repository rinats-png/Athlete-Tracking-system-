"""Prüft jede Quelle mit PMID, PMCID oder DOI auf Rückzug, Bedenken der Redaktion und Berichtigung.

    python3 -I scripts/referenzdb/rueckzuege.py [--schreiben] [--ordner PFAD] [--ohne-crossref]

Liest die Kennungen aus src/, content/, docs/, landing/, supabase/ und wissenschaft/, fragt PubMed und für DOI
ausserhalb von PubMed Crossref. Bei Übersichtsarbeiten prüft es auch die Literaturliste (PubMed und Europe PMC),
zitierte DOI ausserhalb von PubMed nicht. Vergleicht mit docs/forschung/rueckzuege.json; nur --schreiben ändert
diese Datei. Ändert nie Werte der App. Prüffälle: test_rueckzuege.py.
Rückkehrcode 0: kein neuer Vermerk. 1: neuer Vermerk. 2: unvollständig geprüft oder abgebrochen, kein Freispruch.
Unvollständig heisst: Ein Dienst fiel aus, oder eine Kennung kam nicht zurück, die in rueckzuege.json nicht schon
als Lücke steht. Mit neuem Vermerk bleibt es bei 1; die Zeile «UNVOLLSTÄNDIG» steht trotzdem da.
"""
import argparse
import json
import re
import sys
import time
import traceback
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
ERGEBNIS = REPO / 'docs' / 'forschung' / 'rueckzuege.json'
ORTE = ('src', 'content', 'docs', 'landing/src', 'supabase', 'wissenschaft')
ENDUNGEN = {'.ts', '.tsx', '.md', '.json', '.csv', '.sql'}
AUSGELASSEN = {'node_modules', 'tests'}  # Prüfdaten tragen erfundene Kennungen
SPEICHER_TAGE = 7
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
# Ältere DOI der Form «10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2» tragen Zeichen, an denen DOI sonst endet.
SICI = re.compile(r'10\.\d{4,9}/[\d-]+\(\d+\)[\w.:-]*(?:<|%3c|&lt;)\w+:\w+(?:>|%3e|&gt;)\d\.\d\.co(?:;|%3b)[\dx-]', re.I)
PMID = re.compile(r'(?:pmids?["\'\s:=]*|pubmed\.ncbi\.nlm\.nih\.gov/|/med/)(\d{5,9}(?:(?:\s*[,;/]\s*|\s+und\s+)\d{5,9})*)\b', re.I)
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


def kennungen(zeile):
    """(Art, Kennung) je Fund in einer Zeile."""
    for m in SICI.findall(zeile):
        yield 'doi', urllib.parse.unquote(m).lower().replace('&lt;', '<').replace('&gt;', '>')
    for m in DOI.findall(SICI.sub(' ', zeile)):
        yield 'doi', doi_saubern(m)
    for m in PMID.findall(zeile):
        for k in re.findall(r'\d{5,9}', m):
            yield 'pmid', k
    for m in PMC.findall(zeile):
        yield 'pmcid', m.upper()


def sammeln():
    """Kennung -> Fundstellen «datei:zeile»."""
    funde = {'doi': defaultdict(list), 'pmid': defaultdict(list), 'pmcid': defaultdict(list)}
    for ort in ORTE:
        for pfad in sorted((REPO / ort).rglob('*')):
            if pfad.suffix not in ENDUNGEN or pfad.name in EIGENE or AUSGELASSEN & set(pfad.relative_to(REPO).parts):
                continue
            kurz = pfad.relative_to(REPO).as_posix()
            for nr, zeile in enumerate(pfad.read_text(encoding='utf-8', errors='replace').splitlines(), 1):
                stelle = f'{kurz}:{nr}'
                for art, k in kennungen(zeile):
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
    # Was im ersten Durchgang fehlt, wird einmal nachgefragt. Was dann noch fehlt, meldet main() als Lücke.
    for _ in range(2):
        aus |= pubmed_laden(sorted(set(pmids) - set(aus)))
    return aus


def pubmed_laden(pmids):
    aus = {}
    for paket in pakete(pmids, 150):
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


def doi_zu_pmid(dois, ausfaelle):
    """PubMed-Suche; die Zuordnung prüft der Aufrufer über die DOI im geladenen Eintrag."""
    treffer = set()
    for paket in pakete(sorted(dois), 40):
        frage = ' OR '.join(f'"{d}"[doi]' for d in paket)
        for n in range(4):
            antwort = json.loads(holen(EUTILS + 'esearch.fcgi', {'db': 'pubmed', 'retmode': 'json', 'retmax': 500, 'term': frage})).get('esearchresult') or {}
            if 'ERROR' not in antwort and 'idlist' in antwort and int(antwort.get('count', -1)) == len(antwort['idlist']):
                treffer.update(antwort['idlist'])
                break
            time.sleep(2 * 2 ** n)
        else:
            ausfaelle.append(f'PubMed-Suche für {len(paket)} DOI ab {paket[0]}')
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


def crossref_werk(m):
    vermerke = [
        {'art': CROSSREF_ARTEN[u.get('type', '').lower()], 'fundstelle': f"Crossref: {u.get('DOI')} ({u.get('source', 'publisher')})", 'pmid': None}
        for u in m.get('updated-by', []) if u.get('type', '').lower() in CROSSREF_ARTEN
    ]
    titel = (m.get('title') or [''])[0]
    if re.match(r'\W*(retracted|withdrawn)\b', titel, re.I) and not vermerke:
        vermerke.append({'art': 'rueckzug', 'fundstelle': 'Crossref: Titel', 'pmid': None})
    return True, vermerke, titel


def crossref(dois, bekannte_luecken=()):
    """DOI -> (gefunden, Vermerke, Titel) aus «updated-by», dort stehen auch die Einträge von Retraction Watch.
    Die Sammelabfrage lässt gelegentlich eine vorhandene DOI weg; was neu fehlt, wird deshalb einzeln nachgefragt."""
    aus = {}
    frage = {'filter': ','.join('doi:' + d for d in dois), 'rows': 2 * len(dois)}
    for m in json.loads(holen(CROSSREF + '?' + urllib.parse.urlencode(frage)))['message']['items']:
        aus[m['DOI'].lower()] = crossref_werk(m)
    for d in dois:
        if d not in aus:
            roh = None if d in bekannte_luecken else holen(CROSSREF + '/' + urllib.parse.quote(d, safe='/'))
            aus[d] = crossref_werk(json.loads(roh)['message']) if roh else (False, [], '')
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

    alt = json.loads(ERGEBNIS.read_text(encoding='utf-8')) if ERGEBNIS.exists() else None
    ausfaelle = []  # Dienst antwortet nicht brauchbar
    funde = sammeln()
    print({k: len(v) for k, v in funde.items()}, flush=True)
    pmc = pmc_zu_pmid(funde['pmcid'])
    kandidaten = set(funde['pmid']) | set(pmc.values()) | doi_zu_pmid(funde['doi'], ausfaelle)
    eintraege = pubmed(kandidaten)
    nach_doi = {e['doi']: k for k, e in eintraege.items() if e['doi']}

    stellen = defaultdict(list)
    for art, zu in (('pmid', lambda k: k if k in eintraege else None), ('pmcid', pmc.get), ('doi', nach_doi.get)):
        for k, orte in funde[art].items():
            ziel = zu(k)
            if ziel in eintraege:
                stellen[ziel] += [o for o in orte if o not in stellen[ziel]]

    offen = {'pmid': sorted(kandidaten - set(eintraege)), 'pmcid': sorted(set(funde['pmcid']) - set(pmc)), 'doi': [], 'uebersicht_ohne_literaturliste': []}
    gefunden = []
    for k, orte in stellen.items():
        e = eintraege[k]
        if e['vermerke']:
            gefunden.append(kurzform(e) | {'vermerke': e['vermerke'], 'stellen': orte})

    ausserhalb = sorted(d for d in funde['doi'] if d not in nach_doi)
    ohne_antwort = []
    crossref_ok = 0
    speicher = a.ordner / 'crossref.json' if a.ordner else None
    grenze = (date.today() - timedelta(days=SPEICHER_TAGE)).isoformat()
    gespeichert = json.loads(speicher.read_text()) if speicher and speicher.exists() else {}
    gespeichert = {d: v for d, v in gespeichert.items() if isinstance(v, dict) and v['am'] > grenze}
    bekannt = {d: v['antwort'] for d, v in gespeichert.items()}
    if not a.ohne_crossref:
        # Kommas trennen im Filter; solche Kennungen sind ohnehin Lesefehler.
        for paket in pakete([d for d in ausserhalb if d not in bekannt], 40):
            try:
                bekannt.update(crossref(paket, alt['nicht_zuordenbar']['doi'] if alt else ()))
            except (RuntimeError, urllib.error.HTTPError):
                ohne_antwort += paket
            time.sleep(1)
        if speicher:
            a.ordner.mkdir(parents=True, exist_ok=True)
            heute = date.today().isoformat()
            # Nicht gefundene DOI nie speichern: nächstes Mal neu fragen.
            speicher.write_text(json.dumps({d: gespeichert.get(d) or {'am': heute, 'antwort': v} for d, v in bekannt.items() if v[0]}))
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
    zusatz_pmids = (set(zitiert) | doi_zu_pmid(zitiert_doi, ausfaelle)) - set(eintraege)
    zusatz = pubmed(zusatz_pmids)
    offen['zitierte_pmid'] = sorted(zusatz_pmids - set(zusatz))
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

    frisch = schluessel(neu) - (schluessel(alt) if alt else set())
    print(json.dumps(neu['zahlen'], ensure_ascii=False))
    for f in sorted(frisch, key=str):
        print('NEU', *f)
    luecken = [f'{len(ohne_antwort)} DOI ohne Antwort von Crossref'] if ohne_antwort else []
    luecken += ausfaelle
    if alt:
        for art, liste in offen.items():
            luecken += [f'{art} {k}: vom Dienst nicht zurückgegeben' for k in sorted(set(liste) - set(alt['nicht_zuordenbar'].get(art, [])))]
        vorher = {u['pmid']: u['mit_kennung'] for u in alt['uebersichten']}
        luecken += [f'Übersicht {k}: nur {angaben[k][1]} statt {vorher[k]} zitierte Arbeiten mit Kennung' for k in sorted(uebersichten) if angaben[k][1] < vorher.get(k, 0)]
        luecken += [f'Übersicht {k}: nicht mehr gefunden' for k in sorted(set(vorher) - set(uebersichten))]
    for z in luecken:
        print('UNVOLLSTÄNDIG:', z)
    if a.schreiben:
        ERGEBNIS.write_text(json.dumps(neu, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return 1 if frisch else 2 if luecken else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        print('UNVOLLSTÄNDIG: abgebrochen')
        sys.exit(2)
