import numpy as np

from bewegung import geometrie as G
from bewegung import signale as S
from bewegung import lauf as L


def test_vorzeichen_fusswinkel_und_schienbein():
    g = np.array([1.0, 0.0])
    assert G.winkel_gegen_boden(np.array([1.0, 0.2]), g) > 0          # Zehe hoch = positiv
    assert G.winkel_gegen_boden(np.array([1.0, -0.2]), g) < 0
    assert G.winkel_gegen_senkrechte_nach_unten(np.array([0.2, -1.0]), g) > 0   # Knöchel vor Knie
    assert G.winkel_gegen_senkrechte_nach_oben(np.array([0.2, 1.0]), g) > 0     # Rumpf nach vorn
    assert abs(G.beugung(np.array([0, 2.0]), np.array([0, 1.0]), np.array([0, 0.0]))) < 1e-3


def test_normierung_spiegel():
    p = np.array([[100.0, 50.0], [130.0, 40.0]])
    rechts = G.normiere(p, 1)
    gesp = p.copy()
    gesp[:, 0] = 1000 - gesp[:, 0]
    links = G.normiere(gesp, -1)
    assert np.allclose(np.diff(rechts, axis=0), np.diff(links, axis=0))


def test_lokal_polynom_ohne_phasenverschiebung():
    t = np.sort(np.random.default_rng(0).uniform(0, 2, 400))
    y = np.sin(2 * np.pi * 1.0 * t)
    g = S.lokal_polynom(t, y, 0.05, ordnung=2)
    i = np.argmax(g[(t > 0.1) & (t < 0.4)])
    assert abs(t[(t > 0.1) & (t < 0.4)][i] - 0.25) < 0.01


def test_hauptfrequenz_und_hampel():
    t = np.arange(0, 6, 1 / 60)
    y = np.sin(2 * np.pi * 1.42 * t)
    assert abs(S.hauptfrequenz(t, y) - 1.42) < 0.01
    y2 = y.copy()
    y2[100] += 5
    h = S.hampel(t, y2, 0.1)
    assert np.isnan(h[100]) and np.isfinite(h[50])


def test_einordnung_nur_mit_band():
    assert L.aufsatzart(10) == "Ferse"
    assert L.aufsatzart(0) == "Mittelfuß"
    assert L.aufsatzart(-3) == "Vorfuß"
    a = L.aufsatzart_mit_band(7.0, 2.0)
    assert not a["eindeutig"] and "Grenzbereich" in a["klasse"]
    assert L.aufsatzart_mit_band(15.0, 2.0)["klasse"] == "Ferse"
