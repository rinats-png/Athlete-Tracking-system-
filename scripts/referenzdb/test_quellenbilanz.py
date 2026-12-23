#!/usr/bin/env python3
"""Prueffaelle fuer quellenbilanz.py, ohne Netz: python3 -I scripts/referenzdb/test_quellenbilanz.py"""
import importlib.util
import unittest
from pathlib import Path

s = importlib.util.spec_from_file_location('q', Path(__file__).with_name('quellenbilanz.py'))
q = importlib.util.module_from_spec(s)
s.loader.exec_module(q)
HAND = {'ohne_kennung': {'x|Buch 1990': {'status': 'D', 'grund': 'Katalog'}}, 'treffer_pubmed': {'doi:1': 1, 'doi:9': 9}, 'treffer_je_angabe': {'A, B & C 2000': 1}}


def zeile(**k):
    return {'schluessel': 'x', 'quelle': 'A 2000', 'link': '', 'link_status': 'kein Link', 'kennung': 'doi:1', 'kennung_aus': 'von Hand',
            'titel': 'nicht genannt', 'band_seite': 'nicht genannt', 'befund': 'stimmt', **k}


class Bilanz(unittest.TestCase):
    def stufe(self, **k):
        return q.einstufen(zeile(**k), HAND)[0]

    def test_stufen(self):
        self.assertEqual(self.stufe(), 'A')
        self.assertEqual(self.stufe(kennung='doi:9'), 'B')
        self.assertEqual(self.stufe(kennung='doi:1 doi:9'), 'B')
        self.assertEqual(self.stufe(kennung='doi:9', band_seite='stimmt'), 'A')
        self.assertEqual(self.stufe(kennung='doi:9', quelle='A, B & C 2000'), 'A')
        self.assertEqual(self.stufe(kennung='', quelle='Buch 1990'), 'D')

    def test_neues_und_falsches_bleibt_offen(self):
        self.assertIsNone(self.stufe(kennung='', quelle='Neu 2030'))
        self.assertIsNone(self.stufe(kennung='doi:unbekannt'))
        self.assertIsNone(self.stufe(befund='ABWEICHUNG'))
        self.assertIsNone(self.stufe(kennung='doi:unbekannt', link='https://x', link_status='tot'))

    def test_bestand_lueckenlos(self):
        zeilen, veraltet = q.bilanz()
        self.assertEqual(len(zeilen), len(q.lies('abgleich.csv')))
        self.assertEqual([z for z in zeilen if z['status'] == 'OFFEN'], [])
        self.assertEqual(veraltet, [])
        self.assertEqual([tuple(z.values())[1:4] for z in q.lies('bilanz.csv')], [(z['ort'], z['schluessel'], z['quelle']) for z in zeilen])


if __name__ == '__main__':
    unittest.main()
