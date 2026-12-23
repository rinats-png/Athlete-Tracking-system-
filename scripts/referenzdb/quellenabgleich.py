"""Vergleicht jede sichtbare Quellenangabe der App mit dem Verzeichniseintrag, auf den sie zeigt.

    python3 -I scripts/referenzdb/quellenabgleich.py [--liste DATEI] [--ordner PFAD] [--schreiben] [--suchen]

Die Angaben sammelt quellenliste.mjs (braucht Node und node_modules). Je Angabe: PubMed-Nummer oder DOI auflösen und
Erstautor, Jahr, Titel, Zeitschrift sowie Band und erste Seite vergleichen, soweit die Angabe sie nennt. Angaben ohne
Kennung bekommen eine aus zuordnung.json, wenn dort eine von Hand bestätigt ist; --suchen druckt Vorschläge dafür.
Links ohne Kennung werden einmal abgerufen. Antwortet eine Seite mit 401, 403 oder 429, gilt sie als «Abruf abgelehnt»,
nicht als tot, und wird nicht weiter bedrängt. Stellen in NICHT_ABRUFEN ruft das Skript nie ab.
Ergebnis: docs/forschung/quellenprobe/abgleich.csv, nur mit --schreiben. Ändert nie Angaben der App.
Der Vergleich sagt nur, ob der Link zur genannten Arbeit führt, nicht, ob die Arbeit die Aussage trägt.
Rückkehrcode 0: nichts offen. 1: Abweichung, toter Link oder neue Angabe ohne Kennung, noch nicht in zuordnung.json beurteilt.
2: unvollständig geprüft, kein Freispruch. Prüffälle: test_quellenabgleich.py.
"""
import argparse
import csv
import importlib.util
import json
import re
import subprocess
import sys
import time
import traceback
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

_spec = importlib.util.spec_from_file_location('rueckzuege', Path(__file__).with_name('rueckzuege.py'))
rz = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rz)

REPO = Path(__file__).resolve().parents[2]
ORDNER = REPO / 'docs' / 'forschung' / 'quellenprobe'
ZUORDNUNG = ORDNER / 'zuordnung.json'
TABELLE = ORDNER / 'abgleich.csv'
SPALTEN = ['ort', 'schluessel', 'quelle', 'link', 'kennung', 'kennung_aus', 'link_status', 'erstautor', 'jahr', 'titel', 'zeitschrift',
           'band_seite', 'befund', 'abweichung', 'beurteilung', 'verzeichnis_erstautor', 'verzeichnis_jahr', 'verzeichnis_titel', 'verzeichnis_zeitschrift']
NICHT_ABRUFEN = ('bundeswehr.de', 'hyrox.com', 'cdc.gov', 'openpowerlifting.org')
PAUSE = 1.0
FUELLWORT = {'the', 'of', 'and', 'for', 'in', 'on', 'a', 'an', 'und', 'der', 'die', 'das', 'fur', 'to', 'de'}
ABKUERZUNG = {
    'ijerph': 'international journal of environmental research and public health', 'jssm': 'journal of sports science and medicine',
    'ijspp': 'international journal of sports physiology and performance', 'bjsm': 'british journal of sports medicine',
    'msse': 'medicine and science in sports and exercise', 'jama': 'jama',
}


# ---------- Vergleich (ohne Netz) ----------
def norm(s):
    s = (s or '').translate(str.maketrans({'ø': 'o', 'Ø': 'O', 'æ': 'ae', 'Æ': 'Ae', 'ß': 'ss', 'ł': 'l', 'Ł': 'L', 'đ': 'd', '₂': '2'}))
    s = re.sub(r'[\u2010-\u2015]', '-', re.sub(r'<[^>]+>', ' ', s))
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return ' '.join(re.findall(r'[a-z0-9]+', s))


def ohne_kennung(quelle):
    return rz.DOI.sub(' ', re.sub(r'https?://\S+', ' ', quelle))


def erstautor(quelle, werk):
    """Der Erstautor muss vor dem ersten Jahr stehen; «nicht genannt», wenn die Angabe gar keinen Namen führt."""
    if not werk['autoren']:
        return 'nicht im Verzeichnis'
    kopf = f" {norm(re.split(r'(?:19|20)[0-9]{2}', ohne_kennung(quelle), maxsplit=1)[0])} "
    name = norm(werk['autoren'][0])
    if f' {name} ' in kopf:
        return 'stimmt'
    # Mehrteilige Namen werden verkürzt zitiert («Sillero-Quintana» als «Quintana», «St Jeor»).
    teile = [t for t in name.split() if len(t) > 3]
    if any(f' {t} ' in kopf for t in teile):
        return 'stimmt'
    andere = [a for a in werk['autoren'][1:] if len(norm(a)) > 3 and f' {norm(a)} ' in kopf]
    return 'nicht Erstautor: ' + andere[0] if andere else 'weicht ab'


def jahr(quelle, werk):
    genannt = set(re.findall(r'(?<![\d.:/–-])(?:19|20)\d\d(?![\d:]|[–-]\d)', ohne_kennung(quelle)))
    if not genannt:
        return 'nicht genannt'
    if not werk['jahre']:
        return 'nicht im Verzeichnis'
    return 'stimmt' if genannt & werk['jahre'] else 'weicht ab'


def zeitschrift_treffer(quelle, name):
    """Länge der Übereinstimmung: «Med Sci Sports Exerc» zu «Medicine & Science in Sports & Exercise», Wort für Wort."""
    voll = [w for w in norm(name.replace('&amp;', '&')).split() if w not in FUELLWORT]
    if not voll:
        return 0
    worte = [w for w in norm(ohne_kennung(quelle)).split() if w not in FUELLWORT]
    if any(ABKUERZUNG.get(w) and [x for x in ABKUERZUNG[w].split() if x not in FUELLWORT] == voll for w in worte):
        return len(voll)
    for i in range(len(worte) - len(voll) + 1):
        if all(v.startswith(w) or (len(w) > 3 and w.startswith(v)) or (len(w) > 2 and w[0] == v[0] and w[-1] == v[-1] and len(w) <= 5)
               for w, v in zip(worte[i:], voll)) and any(len(w) > 1 for w in worte[i:i + len(voll)]):
            return len(voll)
    return 0


def zeitschrift(quelle, werk, alle_namen):
    if any(zeitschrift_treffer(quelle, n) for n in werk['zeitschriften']):
        return 'stimmt'
    fremd = [n for n in alle_namen if len(norm(n).split()) > 1 and zeitschrift_treffer(quelle, n)]
    if fremd:
        return 'weicht ab: ' + max(fremd, key=len)
    return 'nicht erkannt' if re.search(r'\d+\s?\(\d+[^)]*\)|\d+:\d+', ohne_kennung(quelle)) else 'nicht genannt'


def titelanteil(quelle, werk):
    worte = {w for w in norm(werk['titel']).split() if len(w) > 3}
    da = set(norm(ohne_kennung(quelle)).split())
    return sum(w in da for w in worte) / len(worte) if worte else 0


def titel(quelle, werk):
    """«genannt» heisst: Hinter dem Jahr steht ein Satz, nicht nur Zeitschrift und Band."""
    if titelanteil(quelle, werk) >= 0.6:
        return 'stimmt'
    rest = re.split(r'\((?:19|20)\d\d\)\.?', ohne_kennung(quelle), maxsplit=1)
    if len(rest) == 2:
        satz = re.split(r'\.\s', rest[1], maxsplit=1)[0]
    else:  # «Autoren. Titel. Zeitschrift Jahr;Band»
        satz = (re.split(r'\.\s', quelle) + ['', ''])[1] if re.search(r'(?:19|20)\d\d;', quelle) else ''
    worte = [w for w in norm(satz).split() if len(w) > 3]
    if len(worte) >= 4 and sum(w in norm(werk['titel']).split() for w in worte) / len(worte) >= 0.8:
        return 'stimmt'  # gekürzter Titel
    lang = len(worte) >= 4 and not any(zeitschrift_treffer(satz, n) for n in werk['zeitschriften']) and not re.search(r'\d+\s?\(\d+|\d+:\w?\d+|https?:', satz)
    return 'weicht ab' if lang else 'nicht genannt'


def band_seite(quelle, werk):
    q = re.sub(r'\s*(?:Suppl|Supplement)\.?\s*\d+', '', ohne_kennung(quelle))
    m = re.search(r'\b(\d{1,3})(?<!:\d)(?<!:\d\d)\s?(?:\(([^)]*)\))?\s?:\s?([A-Za-z]?\d+)', q)
    if not m or not werk['band']:
        return 'nicht genannt' if not m else 'nicht im Verzeichnis'
    if m[1] != re.sub(r'\D.*', '', werk['band']).lstrip('0'):
        return f"Band {m[1]} statt {werk['band']}"
    seite = re.split(r'[-–]', werk['seite'] or '')[0].lower()
    if seite and m[3].lower().lstrip('s') != seite.lstrip('s'):  # Beiheft: «S25» und «25»
        return f"Seite {m[3]} statt {werk['seite']}"
    return 'stimmt'


def abweichungen(felder):
    schlecht = ('weicht ab', 'nicht Erstautor', 'nicht erkannt', 'Band ', 'Seite ')
    return [k for k, v in felder.items() if v.startswith(schlecht)]


# ---------- Verzeichnisse ----------
def ordner_pfad(werk):
    return {'autoren': werk['autoren'], 'jahre': sorted(werk['jahre']), 'titel': werk['titel'], 'zeitschriften': werk['zeitschriften'], 'band': werk['band'], 'seite': werk['seite']}


def crossref_lesen(m):
    autoren = [a.get('family') or a.get('name', '') for a in m.get('author') or m.get('editor') or []]
    jahre = {str(m[k]['date-parts'][0][0]) for k in ('published', 'published-print', 'published-online', 'issued', 'posted') if (m.get(k) or {}).get('date-parts', [[None]])[0][0]}
    titel_ = ' '.join((m.get('title') or [''])[:1] + (m.get('subtitle') or [])[:1])
    namen = [n.replace('&amp;', '&') for n in (m.get('container-title') or []) + (m.get('short-container-title') or [])]
    if m.get('type') == 'posted-content':
        namen += [i.get('name', '') for i in m.get('institution') or []] or []
    return {'autoren': autoren, 'jahre': jahre, 'titel': titel_, 'zeitschriften': namen, 'band': m.get('volume') or '', 'seite': m.get('page') or m.get('article-number') or ''}


def crossref(dois):
    aus = {}
    for paket in rz.pakete([d for d in dois if ',' not in d], 20):
        frage = {'filter': ','.join('doi:' + d for d in paket), 'rows': 2 * len(paket)}
        for m in json.loads(rz.holen(rz.CROSSREF + '?' + urllib.parse.urlencode(frage)))['message']['items']:
            aus[m['DOI'].lower()] = crossref_lesen(m)
        time.sleep(PAUSE)
    for d in dois:
        if d not in aus:  # Die Sammelabfrage lässt gelegentlich Vorhandenes weg.
            roh = rz.holen(rz.CROSSREF + '/' + urllib.parse.quote(d, safe='/'))
            if roh:
                aus[d] = crossref_lesen(json.loads(roh)['message'])
            time.sleep(PAUSE)
    return aus


def pubmed(pmids):
    aus = {}
    for paket in rz.pakete(pmids, 100):
        baum = ET.fromstring(rz.holen(rz.EUTILS + 'efetch.fcgi', {'db': 'pubmed', 'retmode': 'xml', 'id': ','.join(paket)}))
        for a in baum.iter('PubmedArticle'):
            art = 'MedlineCitation/Article/'
            jahre = {rz.text(a, art + 'Journal/JournalIssue/PubDate/Year'), rz.text(a, art + 'ArticleDate/Year'), rz.text(a, art + 'Journal/JournalIssue/PubDate/MedlineDate')[:4]} - {''}
            doi = [i.text for i in a.findall('PubmedData/ArticleIdList/ArticleId') if i.get('IdType') == 'doi']
            aus[rz.text(a, 'MedlineCitation/PMID')] = {
                'autoren': [rz.text(x, 'LastName') or rz.text(x, 'CollectiveName') for x in a.findall(art + 'AuthorList/Author')], 'jahre': jahre,
                'titel': rz.text(a, art + 'ArticleTitle'), 'zeitschriften': [rz.text(a, art + 'Journal/Title').split(' : ')[0], rz.text(a, art + 'Journal/ISOAbbreviation')],
                'band': rz.text(a, art + 'Journal/JournalIssue/Volume'), 'seite': rz.text(a, art + 'Pagination/MedlinePgn') or rz.text(a, art + 'Pagination/StartPage'),
                'doi': doi[0].lower() if doi else '',
            }
        time.sleep(PAUSE)
    return aus


def doi_loest_auf(doi):
    """Fragt den Auflösungsdienst selbst; Verlage weisen automatische Abrufe oft ab."""
    roh = rz.holen('https://doi.org/api/handles/' + urllib.parse.quote(doi, safe='/'))
    return bool(roh) and json.loads(roh).get('responseCode') == 1


def link_status(url):
    host = urllib.parse.urlparse(url).hostname or ''
    if any(host == h or host.endswith('.' + h) for h in NICHT_ABRUFEN):
        return 'nicht abgerufen'
    try:
        anfrage = urllib.request.Request(url, headers={'User-Agent': 'quellenpruefung/1.0'})
        with urllib.request.urlopen(anfrage, timeout=45) as antwort:
            antwort.read(2048)
            return 'erreichbar'
    except urllib.error.HTTPError as e:
        if e.code in (404, 410):
            return f'tot ({e.code})'
        return f'Abruf abgelehnt ({e.code})' if e.code in (401, 403, 405, 406, 429) else f'ohne Antwort ({e.code})'
    except (urllib.error.URLError, TimeoutError, ConnectionError, OSError):
        return 'ohne Antwort'


def kennung_von(eintrag, zuordnung):
    """(Liste der Kennungen, Herkunft). Der Link geht vor der Zuordnung von Hand, diese vor dem Text: Dort kann
    die Kennung einer zweiten Arbeit stehen («Riegel 1981, wiedergegeben bei …»)."""
    link = eintrag['link'] or ''
    m = re.search(r'pubmed\.ncbi\.nlm\.nih\.gov/(\d+)', link)
    if m:
        return ['pmid:' + m[1]], 'Link'
    gefunden = [rz.doi_saubern(d) for d in rz.DOI.findall(link)]
    if gefunden:
        return ['doi:' + gefunden[0]], 'Link'
    if eintrag['quelle'] in zuordnung['kennungen']:
        return zuordnung['kennungen'][eintrag['quelle']], 'von Hand'
    gefunden = [rz.doi_saubern(d) for d in rz.DOI.findall(eintrag['quelle'])]
    if gefunden:
        return ['doi:' + gefunden[0]], 'Text'
    return [], ''


def suchen(eintraege):
    for quelle in sorted({e['quelle'] for e in eintraege}):
        frage = {'query.bibliographic': quelle[:300], 'rows': 3, 'select': 'DOI,title,author,issued,container-title'}
        print('\n' + quelle)
        try:
            treffer = json.loads(rz.holen(rz.CROSSREF + '?' + urllib.parse.urlencode(frage)))['message']['items']
        except (RuntimeError, urllib.error.HTTPError) as fehler:
            print('    keine Antwort:', fehler)
            continue
        for w, m in ((crossref_lesen(m), m) for m in treffer):
            print('   ', m['DOI'], '|', (w['autoren'] or ['?'])[0], '|', '/'.join(sorted(w['jahre'])), '|', w['titel'][:110], '|', (w['zeitschriften'] or [''])[0])
        time.sleep(PAUSE)


# ---------- Ablauf ----------
def pruefen(liste, zuordnung, werke, handles, links):
    """Eine Tabellenzeile je Angabe. werke: Kennung -> Eintrag, handles: DOI -> löst auf, links: Adresse -> Zustand."""
    alle_namen = sorted({n for w in werke.values() for n in w['zeitschriften'] if n})
    zeilen = []
    for e in liste:
        kennungen, herkunft = kennung_von(e, zuordnung)
        z = {s: '' for s in SPALTEN} | {'ort': e['ort'], 'schluessel': e['schluessel'], 'quelle': e['quelle'], 'link': e['link'] or '', 'kennung': ' '.join(kennungen), 'kennung_aus': herkunft}
        gefunden = [werke[k] for k in kennungen if k in werke]
        if herkunft == 'Link':
            k = kennungen[0]
            z['link_status'] = 'löst auf' if (k in werke if k.startswith('pmid') else handles.get(k[4:])) else 'tot'
        elif e['link']:
            z['link_status'] = links.get(e['link'], 'ohne Antwort')
        else:
            z['link_status'] = 'kein Link'
        schlecht = []
        if gefunden:
            # Nennt eine Angabe mehrere Arbeiten, muss jede passen.
            def alle(f):
                werte = [f(w) for w in gefunden]
                return next((v for v in werte if v != 'stimmt'), 'stimmt')
            felder = {
                'erstautor': alle(lambda w: erstautor(e['quelle'], w)), 'jahr': alle(lambda w: jahr(e['quelle'], w)), 'titel': alle(lambda w: titel(e['quelle'], w)),
                'zeitschrift': alle(lambda w: zeitschrift(e['quelle'], w, alle_namen)), 'band_seite': alle(lambda w: band_seite(e['quelle'], w)),
            }
            schlecht = abweichungen(felder)
            z |= felder | {
                'verzeichnis_erstautor': ' / '.join((w['autoren'] or ['?'])[0] for w in gefunden), 'verzeichnis_jahr': ' / '.join('–'.join(sorted(w['jahre'])) for w in gefunden),
                'verzeichnis_titel': ' / '.join(' '.join(re.sub(r'<[^>]+>', '', w['titel']).split()) for w in gefunden), 'verzeichnis_zeitschrift': ' / '.join((w['zeitschriften'] or [''])[0] for w in gefunden),
            }
        if len(gefunden) < len(kennungen):
            schlecht.append('kennung unbekannt')
        if z['link_status'].startswith('tot'):
            schlecht.append('link')
        z['abweichung'] = ', '.join(schlecht)
        z['beurteilung'] = zuordnung['beurteilt'].get(f"{e['quelle']}|{z['kennung'] or z['link']}|{z['abweichung']}", '') if schlecht else ''
        z['befund'] = ('beurteilt' if z['beurteilung'] else 'ABWEICHUNG') if schlecht else 'stimmt'
        if not kennungen and not schlecht:
            z['beurteilung'] = zuordnung['keine_kennung'].get(e['quelle'], '')
            z['befund'] = 'ohne Verzeichniseintrag' if z['beurteilung'] else 'NICHT ZUGEORDNET'
        if z['link_status'].startswith('ohne Antwort'):
            z['befund'] = 'unvollständig'
        zeilen.append(z)
    return zeilen


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--liste', type=Path, help='fertige Ausgabe von quellenliste.mjs')
    p.add_argument('--ordner', type=Path, help='Zwischenspeicher, ausserhalb des Repositorys')
    p.add_argument('--schreiben', action='store_true')
    p.add_argument('--suchen', action='store_true', help='Vorschläge für Angaben ohne Kennung drucken, sonst nichts')
    a = p.parse_args()
    roh = a.liste.read_text(encoding='utf-8') if a.liste else subprocess.run(['node', str(Path(__file__).with_name('quellenliste.mjs'))], check=True, capture_output=True, text=True, cwd=REPO).stdout
    liste = json.loads(roh)
    zuordnung = json.loads(ZUORDNUNG.read_text(encoding='utf-8')) if ZUORDNUNG.exists() else {'kennungen': {}, 'keine_kennung': {}, 'beurteilt': {}}
    if a.suchen:
        suchen([e for e in liste if not kennung_von(e, zuordnung)[0] and e['quelle'] not in zuordnung['keine_kennung']])
        return 0

    speicher = a.ordner / 'quellenabgleich.json' if a.ordner else None
    grenze = (date.today() - timedelta(days=rz.SPEICHER_TAGE)).isoformat()
    alt = json.loads(speicher.read_text(encoding='utf-8')) if speicher and speicher.exists() else {}
    alt = {k: v for k, v in alt.items() if v['am'] > grenze}
    heute = date.today().isoformat()

    paare = [(e, *kennung_von(e, zuordnung)) for e in liste]
    kennungen = sorted({k for _, ks, _ in paare for k in ks})
    werke = {k[5:]: v['wert'] | {'jahre': set(v['wert']['jahre'])} for k, v in alt.items() if k.startswith('werk ')}
    fehlt = [k for k in kennungen if k not in werke]
    unvollstaendig = []

    def sichern(neu):
        alt.update({k: {'am': heute, 'wert': v} for k, v in neu.items()})
        if speicher:
            a.ordner.mkdir(parents=True, exist_ok=True)
            speicher.write_text(json.dumps(alt, ensure_ascii=False), encoding='utf-8')

    for art, holen_ in (('pmid:', pubmed), ('doi:', crossref)):
        for paket in rz.pakete([k[len(art):] for k in fehlt if k.startswith(art)], 40):
            try:
                neu = {art + k: w for k, w in holen_(paket).items()}
            except (RuntimeError, urllib.error.HTTPError) as fehler:
                unvollstaendig.append(f'{len(paket)} Kennungen ab {paket[0]}: {fehler}')
                continue
            werke |= neu
            sichern({'werk ' + k: ordner_pfad(w) for k, w in neu.items()})

    handles, links = {}, {}
    for doi in sorted({ks[0][4:] for _, ks, h in paare if h == 'Link' and ks[0].startswith('doi:')}):
        if f'handle {doi}' not in alt:
            try:
                ok = doi_loest_auf(doi)
            except (RuntimeError, urllib.error.HTTPError):
                unvollstaendig.append(f'Auflösung {doi}')
                handles[doi] = True  # nicht geprüft ist nicht tot; der Lauf gilt als unvollständig
                continue
            if ok:  # Totes nie speichern: nächstes Mal neu fragen.
                sichern({f'handle {doi}': True})
            handles[doi] = ok
            time.sleep(PAUSE / 4)
        else:
            handles[doi] = True
    for url in sorted({e['link'] for e, _, h in paare if e['link'] and h != 'Link'}):
        links[url] = link_status(url)
        time.sleep(PAUSE)

    zeilen = pruefen(liste, zuordnung, werke, handles, links)
    print(json.dumps({'angaben': len(zeilen), 'arbeiten': len(kennungen), **Counter(z['befund'] for z in zeilen)}, ensure_ascii=False))
    for z in zeilen:
        if z['befund'] == 'ABWEICHUNG':
            print('NEU', z['ort'], z['schluessel'], '|', z['quelle'][:140], '|', z['kennung'] or z['link'], '|', z['abweichung'], '|',
                  '; '.join(f"{k}: {z[k]}" for k in ('erstautor', 'zeitschrift', 'band_seite') if k in z['abweichung']), '=>', z['verzeichnis_erstautor'], z['verzeichnis_jahr'], z['verzeichnis_titel'][:110], '|', z['verzeichnis_zeitschrift'])
    for q in sorted({z['quelle'] for z in zeilen if z['befund'] == 'NICHT ZUGEORDNET'}):
        print('NICHT ZUGEORDNET', q, '(--suchen macht Vorschläge)')
    unvollstaendig += [f"{z['link']}: {z['link_status']}" for z in zeilen if z['befund'] == 'unvollständig']
    for u in unvollstaendig:
        print('UNVOLLSTÄNDIG:', u)
    if a.schreiben:
        with TABELLE.open('w', encoding='utf-8', newline='') as f:
            w = csv.DictWriter(f, SPALTEN, delimiter=';', lineterminator='\n')
            w.writeheader()
            w.writerows(zeilen)
    return 1 if any(z['befund'] in ('ABWEICHUNG', 'NICHT ZUGEORDNET') for z in zeilen) else 2 if unvollstaendig else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        print('UNVOLLSTÄNDIG: abgebrochen')
        sys.exit(2)
