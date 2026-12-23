"""Prüffälle zu rueckzuege.py mit nachgestellten Antworten, ohne Netz: python3 -I scripts/referenzdb/test_rueckzuege.py"""
import contextlib
import importlib.util
import io
import json
import sys
import tempfile
import unittest
import urllib.parse
from pathlib import Path

spec = importlib.util.spec_from_file_location('rueckzuege', Path(__file__).with_name('rueckzuege.py'))
rz = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rz)
rz.time.sleep = lambda s: None

ARTEN = {'11111111': '', '22222222': '', '33333333': '', '44444444': '<PublicationType>Meta-Analysis</PublicationType>'}
DOIS = {'10.1000/a': '11111111', '10.1000/m': '44444444'}


def artikel(pmid, rueckzug=False):
    doi = next((d for d, p in DOIS.items() if p == pmid), '')
    art = ARTEN[pmid] + ('<PublicationType>Retracted Publication</PublicationType>' if rueckzug else '')
    verweis = '<ReferenceList><Reference><Citation>x</Citation><ArticleIdList><ArticleId IdType="pubmed">33333333</ArticleId></ArticleIdList></Reference></ReferenceList>'
    return (f'<PubmedArticle><MedlineCitation><PMID>{pmid}</PMID><Article><ArticleTitle>T{pmid}</ArticleTitle><PublicationTypeList>{art}</PublicationTypeList></Article></MedlineCitation>'
            f'<PubmedData><ArticleIdList><ArticleId IdType="doi">{doi}</ArticleId></ArticleIdList>{verweis if pmid == "44444444" else ""}</PubmedData></PubmedArticle>')


class Netz:
    """Antwortet wie die vier Dienste; je Fall lässt sich eine Störung einschalten."""

    def __init__(self, **stoerung):
        self.s = stoerung

    def werk(self, doi):
        return {'DOI': doi, 'title': ['T'], 'updated-by': [{'type': 'retraction', 'DOI': '10.1000/r'}] if self.s.get('crossref_rueckzug') else []}

    def __call__(self, url, daten=None, versuche=6):
        s = self.s
        if 'efetch' in url:
            ids = [i for i in daten['id'].split(',') if i not in s.get('efetch_fehlt', ())]
            return ('<S>' + ''.join(artikel(i, i in s.get('zurueckgezogen', ())) for i in ids) + '</S>').encode()
        if 'esearch' in url:
            if s.get('esearch_fehler'):
                return json.dumps({'esearchresult': {'ERROR': 'Search Backend failed'}}).encode()
            ids = [p for d, p in DOIS.items() if f'"{d}"' in daten['term'] and p not in s.get('suche_ohne', ())]
            return json.dumps({'esearchresult': {'count': str(len(ids)), 'idlist': ids}}).encode()
        if 'idconv' in url:
            return json.dumps({'records': [] if s.get('idconv_leer') else [{'requested-id': 'PMC1000001', 'pmid': 22222222}]}).encode()
        if 'crossref' in url:
            if '/works/' in url:  # Einzelabruf
                return None if s.get('crossref_leer') else json.dumps({'message': self.werk(urllib.parse.unquote(url.split('/works/')[1]))}).encode()
            dois = [f[4:] for f in urllib.parse.parse_qs(urllib.parse.urlparse(url).query)['filter'][0].split(',')]
            treffer = [self.werk(d) for d in dois if d in ('10.2000/b', '10.1000/m') and not s.get('crossref_leer') and not s.get('sammelabfrage_leer')]
            return json.dumps({'message': {'items': treffer}}).encode()
        return json.dumps({'referenceList': {'reference': []}}).encode()


class Rueckkehrcode(unittest.TestCase):
    def setUp(self):
        ordner = tempfile.TemporaryDirectory()
        self.addCleanup(ordner.cleanup)
        self.repo = Path(ordner.name)
        (self.repo / 'src').mkdir()
        (self.repo / 'docs' / 'forschung').mkdir(parents=True)
        (self.repo / 'src' / 'a.ts').write_text("'10.1000/a'\n'10.1000/m'\n'10.2000/b'\n'PMC1000001'\n", encoding='utf-8')
        rz.REPO, rz.ERGEBNIS = self.repo, self.repo / 'docs' / 'forschung' / 'rueckzuege.json'
        self.assertEqual(self.lauf(['--schreiben'])[0], 0)

    def lauf(self, argumente=(), **stoerung):
        rz.holen = Netz(**stoerung)
        sys.argv = ['rueckzuege.py', *argumente]
        aus = io.StringIO()
        with contextlib.redirect_stdout(aus), contextlib.redirect_stderr(aus):
            code = rz.main()
        return code, aus.getvalue()

    def unvollstaendig(self, **stoerung):
        code, aus = self.lauf(**stoerung)
        self.assertEqual(code, 2, aus)
        self.assertIn('UNVOLLSTÄNDIG', aus)

    def test_unveraendert(self):
        self.assertEqual(self.lauf()[0], 0)

    def test_neuer_rueckzug(self):
        for pmid in ('11111111', '22222222', '33333333'):
            self.assertEqual(self.lauf(zurueckgezogen=(pmid,))[0], 1, pmid)
        self.assertEqual(self.lauf(crossref_rueckzug=True)[0], 1)

    def test_pubmed_laesst_eine_arbeit_weg(self):
        for pmid in ('11111111', '22222222', '33333333'):  # über DOI, über PMCID, nur zitiert
            with self.subTest(pmid):
                self.unvollstaendig(efetch_fehlt=(pmid,))

    def test_umrechnung_der_pmcid_leer(self):
        self.unvollstaendig(idconv_leer=True)

    def test_suche_meldet_fehler(self):
        self.unvollstaendig(esearch_fehler=True, crossref_leer=True)
        self.unvollstaendig(esearch_fehler=True)

    def test_suche_laesst_eine_uebersicht_weg(self):
        # Crossref kennt sie, ihre Literaturliste bliebe aber ungeprüft.
        code, aus = self.lauf(suche_ohne=('44444444',), zurueckgezogen=('33333333',))
        self.assertEqual(code, 2, aus)
        self.assertIn('Übersicht 44444444', aus)

    def test_crossref_kennt_eine_doi_nicht_mehr(self):
        self.unvollstaendig(crossref_leer=True)

    def test_sammelabfrage_laesst_eine_doi_weg(self):
        self.assertEqual(self.lauf(sammelabfrage_leer=True)[0], 0)
        self.assertEqual(self.lauf(sammelabfrage_leer=True, crossref_rueckzug=True)[0], 1)

    def test_neuer_vermerk_und_luecke(self):
        code, aus = self.lauf(zurueckgezogen=('11111111',), idconv_leer=True)
        self.assertEqual(code, 1)
        self.assertIn('UNVOLLSTÄNDIG', aus)

    def test_zwischenspeicher_laeuft_ab(self):
        ordner = self.repo / 'speicher'
        self.assertEqual(self.lauf(['--ordner', str(ordner)])[0], 0)
        self.assertEqual(self.lauf(['--ordner', str(ordner)], crossref_rueckzug=True)[0], 0)  # frisch: Antwort wiederverwendet
        datei = ordner / 'crossref.json'
        datei.write_text(datei.read_text().replace(rz.date.today().isoformat(), '2020-01-01'))
        self.assertEqual(self.lauf(['--ordner', str(ordner)], crossref_rueckzug=True)[0], 1)

    def test_alter_zwischenspeicher_ohne_datum(self):
        ordner = self.repo / 'speicher'
        ordner.mkdir()
        (ordner / 'crossref.json').write_text(json.dumps({'10.2000/b': [True, [], 'T']}))
        self.assertEqual(self.lauf(['--ordner', str(ordner)], crossref_rueckzug=True)[0], 1)

    def test_kennungen_lesen(self):
        (self.repo / 'src' / 'a.ts').write_text('PMID 11111111, 22222222\nPMIDs: 33333333\n10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2\n', encoding='utf-8')
        f = rz.sammeln()
        self.assertEqual(sorted(f['pmid']), ['11111111', '22222222', '33333333'])
        self.assertEqual(list(f['doi']), ['10.1519/1533-4287(2004)18<459:travof>2.0.co;2'])


if __name__ == '__main__':
    unittest.main()
