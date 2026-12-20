"""Grenzwerte der Bewegungsmodelle an realen Daten prüfen (Ursachenanalyse für Verfahren A).

    nice /home/user/kydon-daten/_venv-neural/bin/python -m fusion.grenzwerte

Fragestellung: Die Anforderungen `hipDominant` (Kreuzheben, kneeHipRatio ≤ 0,85 in der Ausgangsstellung) und
`kneeAndHip` (Kniebeuge, kneeHipRatio ≥ 0,8 im Umkehrpunkt) in `src/domain/motionModels/models.ts` sind laut
Begründung synthetisch hergeleitet. Wie verteilen sich die Werte an realen Bewegungen, und was bewirkte ein anderer
Grenzwert? Gerechnet wird mit dem produktiven Zähler über die Regelbrücke (Befehl `werte`), nichts am Produkt
geändert. Ein Zyklus gilt als «würde gezählt», wenn alle übrigen Anforderungen erfüllt sind und der Wert die
gedachte Grenze einhält.

Reale Daten: MyDeadlift-Entwicklungsclips (MediaPipe aus R13-P), Kniebeugen C (3D, projiziert) und M (Marker,
projiziert). Die Projektionen sind keine Kamerabilder; ihre Winkel sind nicht gleichwertig zu MediaPipe-Winkeln
(Markerorte ≠ Gelenkzentren der Posenerkennung). Das Ergebnis ist ein Hinweis, keine Kalibrierung.
"""

from __future__ import annotations

import json
import subprocess

import numpy as np

from . import bestand, daten, kontrollen


def werte(folgen, uebung: str, name: str):
    cache = daten.AUSGABE / f"werte-{name}-{uebung}.json"
    if not cache.exists():
        ein = [{"id": f.id, "aspect": f.aspect, "bilder": [{"t": round(float(t), 4), "lm": None if np.isnan(lm[0, 0]) else np.round(lm[:, :4], 5).tolist()} for t, lm in zip(f.t, f.lm)]} for f in folgen]
        tmp = daten.AUSGABE / "_werte_ein.json"
        tmp.write_text(json.dumps(ein))
        subprocess.run(["nice", "node", str(bestand.BRUECKE), "werte", str(tmp), str(cache), uebung], check=True)
        tmp.unlink(missing_ok=True)
    return json.loads(cache.read_text())


def auswertung(laeufe, anforderung: str, grenzen, richtung: str):
    """Je Grenze: Zyklen, die gezählt würden (übrige Anforderungen erfüllt, Wert innerhalb der Grenze)."""
    zyklen = []
    for l in laeufe:
        for z in l["zyklen"]:
            q = {a["id"]: a for a in z["anforderungen"]}
            if anforderung not in q:
                continue
            uebrige = all(a["erfuellt"] for k, a in q.items() if k != anforderung)
            zyklen.append((l["id"], q[anforderung]["wert"], uebrige, z["urteil"]))
    werte_ = np.array([w for _, w, _, _ in zyklen if w is not None], float)
    aus = {"zyklen": len(zyklen), "mit_wert": int(len(werte_)),
           "verteilung": {"p5": float(np.percentile(werte_, 5)), "median": float(np.median(werte_)), "p95": float(np.percentile(werte_, 95))} if len(werte_) else None,
           "je_grenze": {}}
    for g in grenzen:
        ok = lambda w: w is not None and (w <= g if richtung == "hoechstens" else w >= g)  # noqa: E731
        folgen_mit = {i for i, w, u, _ in zyklen if u and ok(w)}
        aus["je_grenze"][str(g)] = {"zyklen_gezaehlt": sum(1 for _, w, u, _ in zyklen if u and ok(w)), "folgen_mit_zaehlung": len(folgen_mit)}
    return aus


def main():
    clips, _ = daten.lade_alle()
    dl = [kontrollen.aus_clip(c) for c in clips]
    c_sq = kontrollen.fremd_kniebeugen()
    m_sq = kontrollen.fremd_mocap()
    erg = {"hinweis": __doc__.split("\n\n")[1], "n": {"kreuzheben_clips": len(dl), "kniebeugen_C": len(c_sq), "kniebeugen_M_saetze": len(m_sq),
                                                     "kniebeugen_M_wdh": sum(f.kniebeugen_auto for f in m_sq)}}
    g_dl = [0.85, 0.9, 0.95, 1.0, 1.1]
    erg["regel_kreuzheben_hipDominant"] = {
        "kreuzheben_real": auswertung(werte(dl, "kreuzheben", "dl"), "hipDominant", g_dl, "hoechstens"),
        "kniebeuge_C": auswertung(werte(c_sq, "kreuzheben", "c"), "hipDominant", g_dl, "hoechstens"),
        "kniebeuge_M": auswertung(werte(m_sq, "kreuzheben", "m"), "hipDominant", g_dl, "hoechstens"),
    }
    g_sq = [0.8, 0.75, 0.7, 0.65, 0.6]
    erg["regel_kniebeuge_kneeAndHip"] = {
        "kniebeuge_M": auswertung(werte(m_sq, "kniebeuge", "m"), "kneeAndHip", g_sq, "mindestens"),
        "kniebeuge_C": auswertung(werte(c_sq, "kniebeuge", "c"), "kneeAndHip", g_sq, "mindestens"),
        "kreuzheben_real": auswertung(werte(dl, "kniebeuge", "dl"), "kneeAndHip", g_sq, "mindestens"),
    }
    daten.schreibe_json(daten.AUSGABE / "grenzwerte.json", erg)
    print(json.dumps(erg, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
