"""Schritt 4: Prüfung der Messkette am künstlichen Läufer.

Die Grenzen sind keine Wunschwerte, sondern liegen knapp über dem, was die
Kette am 27.10.2026 erreicht hat (siehe README, Tabelle „Gemessene Fehler“).
Sie sollen Rückschritte sichtbar machen."""

import numpy as np

from bewegung import pruefung as PR


def test_vorzeichen_beide_richtungen():
    r = PR.vorzeichenprobe()
    assert r["bestanden"], r


def test_spiegelprobe():
    r = PR.spiegelprobe(n=2)
    assert r["richtung_gedreht"]
    assert r["max_rel_abweichung"] < 0.02


def test_fusstausch_konsistent():
    r = PR.pruefe_fusstausch(n=2, anteil=0.3)
    assert r["konsistenz_min"] >= 0.99
    assert abs(r["schrittfrequenz_mit_reparatur_mittel"] - r["schrittfrequenz_wahr_mittel"]) < 1.0


def test_bodenlinie_folgt_der_kipp():
    r = PR.pruefe_bodenlinie(n=3, kipp=(0.0, 15.0))
    for k, v in r.items():
        assert abs(v["bias"]) < 1.0, (k, v)
        assert v["rmse"] < 3.0, (k, v)


def test_kette_120_bilder():
    r = PR.pruefe_lauf(120, n=4, seed=120)
    js, jd = r["je_schritt"], r["je_durchlauf"]
    assert r["aufsaetze_gefunden"] >= 0.85 * r["aufsaetze_erwartet"]
    assert jd["schrittfrequenz"]["max_abs"] < 1.0
    assert js["aufsatzwinkel"]["rmse"] < 9.0
    assert abs(js["aufsatzwinkel"]["bias"]) < 3.0
    assert js["aufsatz_ms"]["rmse"] < 40.0
