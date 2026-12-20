"""Prüffälle R13.20-H (Python): nur künstliche Daten, kein Datensatz, keine Gewichte nötig.

  python -I tools/motion-validation/modelle/test_modelle.py      (braucht numpy; erkennen.py-Teile zusätzlich cv2)
"""
import importlib.util
import sys
import unittest
from pathlib import Path

import numpy as np

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))
sys.path.insert(0, str(HIER.parent / 'altpose'))
import bericht as b  # noqa: E402
import gemeinsam as g  # noqa: E402
import hybride as h  # noqa: E402

HAT_CV2 = importlib.util.find_spec('cv2') is not None


def figur(n, vis=0.95, versatz=0.0):
    """Seitlich stehende Figur (normierte Koordinaten), Hüfte senkt sich einmal (Sinus)."""
    raw = np.zeros((n, 33, 5))
    t = np.linspace(0, np.pi, n)
    tief = 0.1 * np.sin(t)
    for s, dx in ((0, -0.01), (1, 0.01)):
        raw[:, 11 + s, :2] = np.stack([0.5 + dx + 0 * t, 0.30 + tief], 1)   # Schulter
        raw[:, 13 + s, :2] = np.stack([0.55 + dx + 0 * t, 0.40 + tief], 1)  # Ellbogen
        raw[:, 15 + s, :2] = np.stack([0.55 + dx + 0 * t, 0.50 + tief], 1)  # Handgelenk
        raw[:, 23 + s, :2] = np.stack([0.5 + dx + 0 * t, 0.55 + tief], 1)   # Hüfte
        raw[:, 25 + s, :2] = np.stack([0.52 + dx + 0 * t, 0.72 + tief / 2], 1)
        raw[:, 27 + s, :2] = np.stack([0.5 + dx + 0 * t, 0.9 + 0 * t], 1)
    raw[:, :, :2] += versatz
    raw[:, :, 3] = vis
    raw[:, :, 4] = vis
    return {'raw': raw, 'ms': np.arange(n) * 1000 / 30, 'proc': np.full(n, 10.0), 'aspect': np.full(n, 0.5625), 'erstellt': 'x', 'meta': None}


class Stichprobe(unittest.TestCase):
    def test_geschichtet_und_gesperrt(self):
        eintraege = []
        for p, n in (('S01', 12), ('S02', 3), ('S04', 9), ('S07', 9)):
            for i in range(n):
                eintraege.append({'id': f'{p}{i:02d}', 'sha256': f'{p}{i:02d}', 'rel': f'{p}/{i:02d}', 'person': p,
                                  'gruppe': 'test' if p in ('S04', 'S07') else 'entwicklung', 'labels': {'kategorie': ['GB', 'LLK', 'PB'][i % 3]}})
        eintraege.append({'id': 'u', 'sha256': 'u', 'rel': 'u', 'person': 'S09', 'labels': {}})  # ohne Gruppe → gesperrt
        aus = g.stichprobe({'eintraege': eintraege}, 6)
        personen = [e['person'] for e in aus]
        self.assertEqual(personen.count('S01'), 6)
        self.assertEqual(personen.count('S02'), 3)  # weniger vorhanden → alle
        self.assertNotIn('S04', personen)
        self.assertNotIn('S07', personen)
        self.assertNotIn('S09', personen)
        kat = sorted(e['labels']['kategorie'] for e in aus if e['person'] == 'S01')
        self.assertEqual(kat, ['GB', 'GB', 'LLK', 'LLK', 'PB', 'PB'])
        self.assertEqual(aus, g.stichprobe({'eintraege': list(reversed(eintraege))}, 6))  # deterministisch

    def test_sperre_hart(self):
        with self.assertRaises(SystemExit):
            g.pruefe_sperre({'id': 'x', 'gruppe': 'entwicklung', 'person': 'S04'})


class Hybride(unittest.TestCase):
    def test_ausrichten_gleich_und_versetzt(self):
        a, c = figur(30), figur(30)
        self.assertTrue(np.array_equal(h.ausrichten(a, c), np.arange(30)))
        c2 = figur(15)
        c2['ms'] = np.arange(15) * 2000 / 30
        idx = h.ausrichten(a, c2)
        self.assertEqual(idx[0], 0)
        self.assertEqual(idx[29], 14)

    def test_b_ausloeser_nur_bei_schlechter_sicht(self):
        P, S = figur(60), figur(60, vis=1.0, versatz=0.02)
        P['raw'][20:30, :, 3] = 0.3
        raw, proc, info = h.arch_b(P, S, np.arange(60), 0.7, 'B')
        self.assertAlmostEqual(info['ausloeserAnteil'], 10 / 60, places=3)
        self.assertTrue(np.allclose(raw[25], S['raw'][25]))
        self.assertTrue(np.allclose(raw[5], P['raw'][5]))
        self.assertEqual(proc[25], 20.0)
        self.assertEqual(proc[5], 10.0)

    def test_b_ausloeser_bei_sprung(self):
        P, S = figur(40), figur(40)
        P['raw'][10, 23:29, 0] += 0.3  # Ausreißer in einem Bild
        _, _, info = h.arch_b(P, S, np.arange(40), 0.0, 'B')
        self.assertGreater(info['ausloeserAnteil'], 0)

    def test_c_ergaenzen_und_mittel(self):
        P, S = figur(20), figur(20, vis=1.0, versatz=0.02)
        P['raw'][:, 26, 3] = 0.1  # Knie rechts bei lite unsichtbar
        raw, _, info = h.arch_c(P, S, np.arange(20), 'ergaenzen', 'C')
        self.assertTrue(np.allclose(raw[:, 26, :2], S['raw'][:, 26, :2]))
        self.assertTrue(np.allclose(raw[:, 25, :2], P['raw'][:, 25, :2]))
        raw, _, _ = h.arch_c(P, S, np.arange(20), 'mittel', 'C')
        self.assertTrue(np.allclose(raw[:, 25, :2], P['raw'][:, 25, :2] + 0.01))

    def test_d_hysterese_und_glatter_wechsel(self):
        n = 120
        P, S = figur(n), figur(n, vis=1.0, versatz=0.05)
        P['raw'][30:80, :, 3] = 0.2  # lange schlechte Sicht
        raw, proc, info = h.arch_d(P, S, np.arange(n), False, 'D')
        self.assertEqual(info['wechsel'], 2)  # einmal hin, einmal zurück – kein Flattern
        self.assertGreater(info['sprungAmWechselMedian'], 0)
        rawg, _, infog = h.arch_d(P, S, np.arange(n), True, 'Dg')
        self.assertEqual(infog['wechsel'], 2)
        # erstes Bild auf dem zweiten Modell: ohne Glättung springt die Hüfte um den Versatz, mit Glättung nicht
        i = int(np.argmax(~np.isclose(raw[:, 23, 0], P['raw'][:, 23, 0])))
        self.assertAlmostEqual(raw[i, 23, 0] - P['raw'][i, 23, 0], 0.05, places=6)
        self.assertAlmostEqual(rawg[i, 23, 0], P['raw'][i, 23, 0], places=6)
        self.assertTrue(np.allclose(rawg[i + h.D_ABBAU + 1, 23, :2], S['raw'][i + h.D_ABBAU + 1, 23, :2]))
        # Überlappungsbild kostet beide Modelle
        self.assertEqual(proc[i], 20.0)

    def test_d_kurzer_aussetzer_wechselt_nicht(self):
        P, S = figur(60), figur(60)
        P['raw'][10:12, :, 3] = 0.2  # nur 2 Bilder < D_ANZAHL
        _, _, info = h.arch_d(P, S, np.arange(60), False, 'D')
        self.assertEqual(info['wechsel'], 0)

    def test_e_takt(self):
        M = figur(30)
        weg = h.arch_e(M, 10)
        self.assertEqual(int((~weg).sum()), 10)
        self.assertFalse(weg[0])
        self.assertEqual(int((~h.arch_e(M, 30)).sum()), 30)

    def test_qualitaet_bessere_seite(self):
        P = figur(5)
        P['raw'][:, h.SEITE_R, 3] = 0.0
        self.assertTrue(np.allclose(h.qualitaet(P['raw']), 0.95))


class Statistik(unittest.TestCase):
    def test_wilson(self):
        lo, hi = b.wilson(27, 30)
        self.assertTrue(0.73 < lo < 0.75 and 0.96 < hi < 0.98)
        self.assertEqual(b.wilson(0, 0), (None, None))

    def test_mcnemar(self):
        self.assertEqual(b.mcnemar(0, 0), 1.0)
        self.assertAlmostEqual(b.mcnemar(0, 6), 0.0312, places=3)
        self.assertEqual(b.mcnemar(3, 3), 1.0)


class Fluss(unittest.TestCase):
    def test_kombination(self):
        self.assertEqual(b.kombiniere(1, None, 0, 'min'), 0)       # keine Bildbewegung → keine Zählung
        self.assertEqual(b.kombiniere(2, None, 2, 'min'), 2)
        self.assertEqual(b.kombiniere(0, 'Pose: occluded', 1, 'ersatz'), 1)
        self.assertEqual(b.kombiniere(0, 'kein Bewegungskandidat', 1, 'ersatz'), 1)
        self.assertEqual(b.kombiniere(0, 'Regel: hipDominant', 1, 'ersatz'), 0)  # Regel bleibt
        self.assertEqual(b.kombiniere(1, None, 3, 'ersatz'), 1)

    def test_veraenderungen(self):
        import fluss as F
        M = figur(30)
        for art, laenge in (('unveraendert', 30), ('eingefroren', 30), ('doppelt', 60), ('zeitlupe', 60), ('rueckwaerts', 30)):
            r, ms, _ = F.veraendere(M, art)
            self.assertEqual(len(r), laenge)
            self.assertTrue(np.all(np.diff(ms) > 0))
        r, _, _ = F.veraendere(M, 'eingefroren')
        self.assertLess(np.abs(r[:, 23, 1] - M['raw'][0, 23, 1]).max(), 0.02)
        r, _, _ = F.veraendere(M, 'rueckwaerts')
        self.assertTrue(np.allclose(r[0], M['raw'][-1]))


@unittest.skipUnless(HAT_CV2, 'OpenCV fehlt (venv _venv-modelle)')
class Zuschnitt(unittest.TestCase):
    def test_rueckabbildung(self):
        import erkennen as e
        W, H = 480, 848
        q = e.voll_quadrat(W, H)
        bild = np.zeros((H, W, 3), dtype=np.uint8)
        bild[400:410, 200:210] = 255
        a = e.ausschnitt(bild, q, 192)
        ys, xs = np.nonzero(a[:, :, 0] > 128)
        x0, y0, s = q
        self.assertAlmostEqual(x0 + xs.mean() / 192 * s, 205, delta=6)
        self.assertAlmostEqual(y0 + ys.mean() / 192 * s, 405, delta=6)

    def test_quadrat_aus_punkten(self):
        import erkennen as e
        kp = np.array([[100, 200], [140, 600], [120, 400], [110, 300], [130, 500]], dtype=float)
        sc = np.array([0.9, 0.9, 0.9, 0.9, 0.9])
        x0, y0, s = e.quadrat_aus_punkten(kp, sc, 480, 848)
        self.assertAlmostEqual(s, 400 * 1.4)
        self.assertAlmostEqual(y0 + s / 2, 400)
        self.assertEqual(e.quadrat_aus_punkten(kp, sc * 0.1, 480, 848), e.voll_quadrat(480, 848))

    def test_kasten_34_und_feinpunkte(self):
        import erkennen as e
        kp = np.array([[100, 200], [140, 600], [120, 400], [110, 300], [130, 500]], dtype=float)
        sc = np.full(5, 0.9)
        x0, y0, w = e.box_34(kp, sc, 480, 848)
        self.assertAlmostEqual(w / 0.75, 400 * 1.25)  # Höhe bestimmt, Breite = 3/4
        self.assertAlmostEqual(y0 + w / 0.75 / 2, 400)
        self.assertIsNone(e.box_34(kp, sc * 0.1, 480, 848))
        x0, y0, w = e.voll_34(480, 848)
        self.assertAlmostEqual(w / 0.75, 848)
        # Wärmebild: Höchstwert bei (x=10, y=20), rechter und unterer Nachbar größer → +¼
        hm = np.zeros((17, 64, 48), dtype=np.float32)
        hm[:, 20, 10] = 0.9
        hm[:, 20, 11] = 0.5
        hm[:, 21, 10] = 0.4
        p, s = e.feinpunkte(hm)
        self.assertTrue(np.allclose(p, [[10.25, 20.25]] * 17))
        self.assertTrue(np.allclose(s, 0.9))


if __name__ == '__main__':
    unittest.main(verbosity=1)
