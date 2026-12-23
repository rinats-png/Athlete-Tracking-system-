"""Prüffälle zu quellenabgleich.py, ohne Netz: python3 -I scripts/referenzdb/test_quellenabgleich.py"""
import importlib.util
import io
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

spec = importlib.util.spec_from_file_location('quellenabgleich', Path(__file__).with_name('quellenabgleich.py'))
qa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)

MSSE = ['Medicine & Science in Sports & Exercise', 'Med Sci Sports Exerc']


def werk(**k):
    return {'autoren': ['Muster'], 'jahre': {'2017'}, 'titel': 'Effects of heavy load carriage on running economy', 'zeitschriften': MSSE, 'band': '39', 'seite': '1358-1365'} | k


LEER = {'kennungen': {}, 'keine_kennung': {}, 'beurteilt': {}}


def zeile(quelle, w, link='https://doi.org/10.1000/a', zuordnung=LEER, handle=True, links=None):
    liste = [{'ort': 'Formel', 'schluessel': 'x', 'quelle': quelle, 'link': link}]
    return qa.pruefen(liste, zuordnung, {'doi:10.1000/a': w} if w else {}, {'10.1000/a': handle}, links or {})[0]


class Vergleich(unittest.TestCase):
    def test_richtige_angabe(self):
        z = zeile('Muster et al. (2017). Effects of heavy load carriage on running economy. Med Sci Sports Exerc 39(8):1358–1365', werk())
        self.assertEqual((z['befund'], z['erstautor'], z['jahr'], z['titel'], z['zeitschrift'], z['band_seite']), ('stimmt',) + ('stimmt',) * 5)

    def test_link_auf_eine_andere_arbeit(self):
        # Der Fall vom 23.12.: gleiches Jahr, aber fremder Autor, Titel und Band.
        fremd = werk(autoren=['Anders', 'Dritter'], titel='Renal outcomes after transplantation in children', zeitschriften=['Kidney International'], band='91', seite='77')
        z = zeile('Muster et al. (2017). Effects of heavy load carriage on running economy. Med Sci Sports Exerc 39(8):1358–1365', fremd)
        self.assertEqual(z['befund'], 'ABWEICHUNG')
        self.assertEqual(z['abweichung'], 'erstautor, titel, zeitschrift, band_seite')

    def test_mitautor_ist_kein_erstautor(self):
        z = zeile('Zweit et al. (2017)', werk(autoren=['Muster', 'Zweit']))
        self.assertEqual((z['befund'], z['erstautor']), ('ABWEICHUNG', 'nicht Erstautor: Zweit'))

    def test_kennung_einer_zweiten_arbeit_im_text(self):
        q = 'Alt (1981), Am Sci 69(3), wiedergegeben bei Muster 2017, doi:10.1000/a'
        self.assertIn('erstautor', zeile(q, werk(), link=None)['abweichung'])
        zu = LEER | {'kennungen': {q: ['pmid:1']}}
        self.assertEqual(qa.kennung_von({'quelle': q, 'link': None}, zu), (['pmid:1'], 'von Hand'))

    def test_falsches_jahr_und_falscher_band(self):
        z = zeile('Muster (2016), Med Sci Sports Exerc 38(8):1358', werk())
        self.assertEqual(z['abweichung'], 'jahr, band_seite')

    def test_seitenzahl_ist_kein_jahr(self):
        self.assertEqual(qa.jahr('Muster, Med Sci Sports Exerc 39:2017–2028', werk()), 'nicht genannt')

    def test_schreibweisen(self):
        for name, quelle in (('Kjær', 'Kjaer 2017'), ('Pareja‐Blanco', 'Pareja-Blanco et al. 2017'), ('Léger', 'Leger 2017'), ('Clemente-Suárez', 'Suarez 2017')):
            self.assertEqual(qa.erstautor(quelle, werk(autoren=[name])), 'stimmt', name)

    def test_zeitschrift(self):
        self.assertTrue(qa.zeitschrift_treffer('Muster 2017, Br J Sports Med 51:1', 'British Journal of Sports Medicine'))
        self.assertFalse(qa.zeitschrift_treffer('Muster 2017, Br J Sports Med 51:1', 'Journal of Sports Sciences'))
        self.assertEqual(qa.zeitschrift('Muster 2017, Br J Sports Med 51:1', werk(), MSSE + ['British Journal of Sports Medicine']), 'weicht ab: British Journal of Sports Medicine')

    def test_mehrere_arbeiten_muessen_alle_passen(self):
        zu = LEER | {'kennungen': {'Muster (2008, 2017)': ['doi:10.1000/a', 'doi:10.1000/b']}}
        liste = [{'ort': 'Formel', 'schluessel': 'x', 'quelle': 'Muster (2008, 2017)', 'link': None}]
        werke = {'doi:10.1000/a': werk(), 'doi:10.1000/b': werk(jahre={'2008'})}
        self.assertEqual(qa.pruefen(liste, zu, werke, {}, {})[0]['befund'], 'stimmt')
        werke['doi:10.1000/b'] = werk(autoren=['Fremd'], jahre={'2008'})
        self.assertEqual(qa.pruefen(liste, zu, werke, {}, {})[0]['abweichung'], 'erstautor')


class Befund(unittest.TestCase):
    def test_tote_doi(self):
        z = zeile('Muster 2017', None, handle=False)
        self.assertEqual((z['link_status'], z['befund'], z['abweichung']), ('tot', 'ABWEICHUNG', 'kennung unbekannt, link'))

    def test_beurteilung_gilt_nur_fuer_genau_diese_abweichung(self):
        zu = LEER | {'beurteilt': {'Muster 2016|doi:10.1000/a|jahr': 'online früher'}}
        self.assertEqual(zeile('Muster 2016', werk(), zuordnung=zu)['befund'], 'beurteilt')
        self.assertEqual(zeile('Muster 2016', werk(autoren=['Fremd']), zuordnung=zu)['befund'], 'ABWEICHUNG')

    def test_neue_angabe_ohne_kennung_faellt_auf(self):
        self.assertEqual(zeile('Muster 2017', None, link=None)['befund'], 'NICHT ZUGEORDNET')
        self.assertEqual(zeile('Muster 2017', None, link=None, zuordnung=LEER | {'keine_kennung': {'Muster 2017': 'Lehrbuch'}})['befund'], 'ohne Verzeichniseintrag')

    def test_seite_ohne_antwort_ist_kein_freispruch(self):
        zu = LEER | {'keine_kennung': {'Verband 2022': 'Regelwerk'}}
        self.assertEqual(zeile('Verband 2022', None, link='https://example.org/a.pdf', zuordnung=zu)['befund'], 'unvollständig')
        self.assertEqual(zeile('Verband 2022', None, link='https://example.org/a.pdf', zuordnung=zu, links={'https://example.org/a.pdf': 'tot (404)'})['befund'], 'ABWEICHUNG')


class Abruf(unittest.TestCase):
    def test_gesperrte_stellen_nie_abrufen(self):
        with mock.patch.object(qa.urllib.request, 'urlopen', side_effect=AssertionError('abgerufen')):
            for url in ('https://www.cdc.gov/x.pdf', 'https://hyrox.com/', 'https://www.openpowerlifting.org'):
                self.assertEqual(qa.link_status(url), 'nicht abgerufen')

    def test_abgelehnt_ist_nicht_tot(self):
        for code, soll in ((403, 'Abruf abgelehnt (403)'), (429, 'Abruf abgelehnt (429)'), (404, 'tot (404)'), (503, 'ohne Antwort (503)')):
            fehler = urllib.error.HTTPError('https://example.org', code, '', {}, io.BytesIO())
            with mock.patch.object(qa.urllib.request, 'urlopen', side_effect=fehler):
                self.assertEqual(qa.link_status('https://example.org'), soll)


if __name__ == '__main__':
    unittest.main()
