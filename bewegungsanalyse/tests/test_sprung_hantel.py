import numpy as np

from bewegung import hantel as HM
from bewegung import pruefung as PR
from bewegung import synthetik as S


def test_sprung_240():
    r = PR.pruefe_sprung(240, n=8)
    assert abs(r["flugzeit_ms"]["bias"]) < 5
    assert r["flugzeit_ms"]["rmse"] < 6
    assert r["hoehe_cm"]["rmse"] < 1.5


def test_hantel_gerendert():
    p = S.HantelParameter(wiederholungen=2, konz_dauer=(0.7, 0.9), bildgroesse=(960, 540),
                          pixel_pro_meter=220, neigung_scheibe=15, seed=2)
    t, bild, hand, wahr = S.kuenstliche_hantel(p)
    r0 = 0.5 * p.scheibe * p.pixel_pro_meter
    v = HM.verfolge_scheibe(t, (bild(i) for i in range(len(t))), HM.HantelOptionen(),
                            handgelenke=hand, r_bereich=(0.6 * r0, 1.5 * r0))
    assert v["erkannt_anteil"] > 0.9
    assert abs(v["pixel_pro_meter"] / wahr["pixel_pro_meter"] - 1) < 0.03
    w = HM.werte_hantel(v, HM.HantelOptionen())
    assert len(w["wiederholungen"]) == 2
    for a, b in zip(w["wiederholungen"], wahr["wiederholungen"]):
        # gemessen am 27.10.: -4 bis -5 % (Maßstab +1,8 %, Phasenende leicht spät)
        assert abs(a["mittlere_konz_geschw_ms"] / b["mittlere_konz_geschw"] - 1) < 0.07
        assert abs(a["weg_m"] - b["weg"]) < 0.03
