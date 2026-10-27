"""Aufruf:  python -m bewegung <lauf|hantel|sprung|pruefung> ...

Beispiele (im Ordner bewegungsanalyse/):
  .venv/bin/python -m bewegung lauf eingang/lauf.mov
  .venv/bin/python -m bewegung hantel eingang/kniebeuge.mp4 --scheibe 0.45
  .venv/bin/python -m bewegung sprung eingang/sprung_240.mov
  .venv/bin/python -m bewegung pruefung            (künstliche Prüfung, schreibt ausgabe/pruefung.*)
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np

from . import bericht as B
from . import geometrie as G
from . import halpe as H
from . import signale as S
from . import video as V

WURZEL = Path(__file__).resolve().parent.parent


def _ausgabeordner(eingabe: Path, ziel: str | None) -> Path:
    o = Path(ziel) if ziel else WURZEL / "ausgabe" / eingabe.stem
    o.mkdir(parents=True, exist_ok=True)
    return o


def _vorbereiten(eingabe: Path, ordner: Path):
    h264 = ordner / "quelle_h264.mp4"
    if not h264.exists():
        print("Wandle nach H.264 um (dreht nach dem Drehvermerk, Zeitstempel bleiben) …")
        V.vorbereiten(eingabe, h264)
    info = V.info(h264)
    print(f"  {info['breite']}×{info['hoehe']}, {info['bilder']} Bilder, {info['dauer_s']:.2f} s, "
          f"Bildrate aus den Zeitstempeln {info['bildrate_aus_pts']:.2f}/s "
          f"(Streuung der Bildabstände {info['bildabstand_streuung_ms']:.2f} ms)")
    return h264, info


def _pose(h264: Path, ordner: Path):
    from . import pose as PO
    from . import personenwahl as PW
    print("Pose je Bild (CPU, rund 1 s je Bild; Zwischenstand wird gespeichert) …")
    roh = PO.schaetze_video(h264, cache=ordner / "pose_roh.npz")
    wahl = PW.waehle_person(roh["t"], roh["personen"])
    return roh["t"], wahl


# ---------------------------------------------------------------------------

def lauf(args):
    from . import lauf as L
    from . import pruefung as PR
    eingabe = Path(args.video)
    ordner = _ausgabeordner(eingabe, args.ausgabe)
    h264, info = _vorbereiten(eingabe, ordner)
    t, wahl = _pose(h264, ordner)
    P, C, K = wahl["punkte"], wahl["zuversicht"], wahl["kaesten"]
    pruef = B.aufnahme_pruefen(t, P, C, K, wahl["bilder_mit_mehreren_personen"], wahl["hoechstzahl_personen"])
    print("Prüfung der Aufnahme:")
    for p in pruef:
        print("  " + p)
    erg = L.analysiere_lauf(t, P, C, L.LaufOptionen(stativ=args.stativ))
    if "fehler" in erg:
        print("Abbruch: " + erg["fehler"])
        return 1
    print(f"Fußpunkte in {erg['fusstausch']['bilder_getauscht']} von {len(t)} Bildern getauscht.")
    print("Fehlerband aus der künstlichen Prüfung mit Bildrate und Rauschen dieses Videos …")
    fehler = PR.fehler_fuer_video(erg["bildrate"], erg["rauschen_fuss_px"] / erg["beinlaenge_px"],
                                  n=args.pruefdurchlaeufe)
    ein = B.lauf_einordnung(erg, fehler)
    md = B.lauf_markdown(erg, ein, pruef, info, eingabe.name)
    daten = {"video": info, "pruefung_aufnahme": pruef, "einordnung": ein,
             "messung": L.nach_json(erg), "fehler_kuenstlich": fehler,
             "personen": {"bilder_mit_mehreren": wahl["bilder_mit_mehreren_personen"],
                          "hoechstzahl": wahl["hoechstzahl_personen"]}}
    B.schreibe(ordner / "bericht", daten, md)
    _pruefbilder(h264, ordner, t, erg)
    if not args.ohne_video:
        _overlay_lauf(h264, ordner, info, t, P, C, K, erg, ein)
    print(f"Fertig: {ordner}")
    print("Bitte ansehen (Schritt 4, zweite Hälfte): ausgabe/…/aufsatz_pruefbilder/ – berührt der Schuh "
          "im berechneten Bild den Boden, und mit dem Teil des Fußes, den die Zahl behauptet?")
    return 0


def _pruefbilder(h264, ordner, t, erg, anzahl=3, umfeld=4):
    """Schritt 4, zweite Hälfte: Für drei gewertete Aufsätze die vier Bilder
    davor und danach in voller Auflösung, auf den Fuß zugeschnitten, als
    Bogen speichern – zum Ansehen, nicht zum Rechnen."""
    from PIL import Image, ImageDraw
    from .overlay import _schrift, _SANS
    gew = sorted([x for x in erg["schritte"] if x["gewertet"]], key=lambda x: -x["zuversicht"])[:anzahl]
    if not gew:
        return
    s = erg["kameranah"]
    Qb = G.zurueck_ins_bild(erg["punkte_norm"], erg["richtung"])
    ziel = ordner / "aufsatz_pruefbilder"
    ziel.mkdir(exist_ok=True)
    wunsch = {}
    for k, x in enumerate(gew):
        i = int(np.searchsorted(t, x["t_aufsatz"]))
        for j in range(max(0, i - umfeld), min(len(t), i + umfeld)):
            wunsch.setdefault(j, []).append(k)
    ausschnitte = {k: [] for k in range(len(gew))}
    for j, tj, bild in V.bilder(h264):
        if j not in wunsch:
            continue
        for k in wunsch[j]:
            pk = np.array([Qb[j, H.FERSE[s]], Qb[j, H.GROSSZEHE[s]], Qb[j, H.KNOECHEL[s]]])
            pk = pk[np.all(np.isfinite(pk), axis=1)]
            if not len(pk):
                continue
            m = np.mean(pk, axis=0)
            r = max(60.0, 1.2 * float(np.ptp(pk[:, 0])) + 40.0)
            x0, y0 = int(max(m[0] - r, 0)), int(max(m[1] - r, 0))
            x1, y1 = int(min(m[0] + r, bild.shape[1])), int(min(m[1] + r, bild.shape[0]))
            if x1 - x0 < 10 or y1 - y0 < 10:
                continue
            ausschnitte[k].append((j, tj, bild[y0:y1, x0:x1, ::-1].copy()))
    schrift = _schrift(_SANS, 18)
    for k, x in enumerate(gew):
        teile = ausschnitte[k]
        if not teile:
            continue
        h = max(a[2].shape[0] for a in teile)
        w = max(a[2].shape[1] for a in teile)
        bogen = Image.new("RGB", (w * len(teile), h + 50), (20, 22, 28))
        d = ImageDraw.Draw(bogen)
        for n, (j, tj, a) in enumerate(teile):
            bogen.paste(Image.fromarray(a), (n * w, 50))
            dt = 1000 * (tj - x["t_aufsatz"])
            d.text((n * w + 6, 4), f"Bild {j}", font=schrift, fill=(240, 240, 240))
            d.text((n * w + 6, 26), f"{dt:+.0f} ms", font=schrift,
                   fill=(90, 230, 210) if abs(dt) < 0.5 * 1000 * float(np.median(np.diff(t))) else (170, 170, 170))
        bogen.save(ziel / f"aufsatz_{k + 1}_t{x['t_aufsatz']:.3f}s_{x['aufsatz_punkt'].replace(' ', '_')}"
                          f"_{x['aufsatzwinkel']:+.1f}grad.png")


def _overlay_lauf(h264, ordner, info, t, P, C, K, erg, ein):
    from . import lauf as L
    from .overlay import Zeichner, FARBE_AUFSATZ, RANG_FARBE, GRAU, WEISS, AKZENT
    from PIL import Image
    s = erg["kameranah"]
    Qb = G.zurueck_ins_bild(erg["punkte_norm"], erg["richtung"])
    T = erg["schrittzeit_s"]
    becken = 0.5 * (erg["punkte_norm"][:, H.HUEFTE["L"]] + erg["punkte_norm"][:, H.HUEFTE["R"]])
    kurve = (erg["punkte_norm"][:, H.FERSE[s], 0] - becken[:, 0]) / erg["beinlaenge_px"]
    kurve_glatt = S.lokal_polynom(t, kurve, 0.06 * T)
    gew = [x for x in erg["schritte"] if x["gewertet"]]
    punkte = [(x["t_aufsatz"], S.interp_bei(t, kurve_glatt, x["t_aufsatz"])) for x in gew]
    farben = [FARBE_AUFSATZ.get(L.aufsatzart(x["aufsatzwinkel"]), AKZENT) for x in gew]
    knie = G.beugung(erg["punkte_norm"][:, H.HUEFTE[s]], erg["punkte_norm"][:, H.KNIE[s]],
                     erg["punkte_norm"][:, H.KNOECHEL[s]])
    faw = ein["aufsatzwinkel"]
    klasse = faw["klasse"]["klasse"]
    eindeutig = faw["klasse"]["eindeutig"]
    rang_faw = klasse if eindeutig else "nicht eindeutig"
    klassenfarbe = FARBE_AUFSATZ.get(klasse, RANG_FARBE["Orientierung"])
    z = B._z
    kacheln = [
        {"titel": "Schrittfrequenz", "rang": "gemessen", "rang_farbe": RANG_FARBE["gemessen"],
         "wert": z(ein["schrittfrequenz"]["wert"], 1), "einheit": "/min"},
        {"titel": "Fußaufsatz", "rang": rang_faw, "rang_farbe": klassenfarbe,
         "wert": z(faw["median"], 1) + "°", "einheit": f"± {z(faw['fehler_je_schritt_p95'], 0)}° markerlos"},
        {"titel": "Schienbein", "rang": "Orientierung", "rang_farbe": RANG_FARBE["Orientierung"],
         "wert": z(ein["schienbein"].get("median"), 1) + "°", "einheit": "beim Aufsatz"},
        {"titel": "Rumpf", "rang": "Orientierung", "rang_farbe": RANG_FARBE["Orientierung"],
         "wert": z(ein["rumpfneigung"].get("median"), 1) + "°", "einheit": "nach vorn"},
        {"titel": "Knöchel vor Hüfte", "rang": "Rohwert", "rang_farbe": RANG_FARBE["Rohwert"],
         "wert": z(ein["knoechel_vor_huefte"].get("median"), 2), "einheit": "× Bein"},
        {"titel": "Kniebeugung", "rang": "Rohwert", "rang_farbe": RANG_FARBE["Rohwert"],
         "wert": z(ein["kniebeugung_aufsatz"].get("median"), 0) + "°", "einheit": "beim Aufsatz"},
    ]
    satz = ((f"Fußaufsatz {klasse}" if eindeutig else "Fußaufsatz nicht eindeutig einzuordnen")
            + f", {z(ein['schrittfrequenz']['wert'], 0)} Schritte/min – gemessen, nicht bewertet.")
    klein = [f"{len(gew)} von {len(erg['schritte'])} Kontakten gewertet · nur das kameranahe Bein",
             ("Kontaktzeit bei {:.0f} B/s nicht belegbar".format(erg["bildrate"]) if not ein["kontaktzeit"]["messbar"]
              else "Kontaktzeit: Rohwert, siehe Bericht"),
             f"Fußaufsatz je Schritt ±{z(faw['fehler_je_schritt_p95'], 0)}° (künstliche Prüfung), dazu Fehler des Posenmodells"]
    W, Hh = info["breite"], info["hoehe"]
    Z = Zeichner(W, Hh)
    schreiber = V.Schreiber(ordner / "analyse.mp4", W, Hh, info["bildrate_aus_pts"])
    bestes = None
    if gew:
        bestes = max(gew, key=lambda x: x["zuversicht"])
    i_still = int(np.argmin(np.abs(t - bestes["t_aufsatz"]))) if bestes else -1
    for i, ti, bild in V.bilder(h264):
        if i >= len(t):
            break
        e = Z.neue_ebene()
        unten = Z.kopfleiste(e, "LAUFANALYSE", "RTMPose-x · Halpe26 · Ferse und Zehen gemessen",
                             [f"BILD {i:05d}", f"{t[i]:6.3f} S · {erg['bildrate']:5.1f} B/S".replace(".", ",")])
        gute = float(np.nanmean(C[i, H.BEINPUNKTE[s]]))
        Z.guete(e, unten + Z.rand // 2, gute, 0.75)
        Z.ecken(e, K[i], f"{int(np.sum(C[i] > 0.5))}/26 Punkte")
        vor = [x for x in gew if x["t_aufsatz"] <= ti]
        fussfarbe = FARBE_AUFSATZ.get(L.aufsatzart(vor[-1]["aufsatzwinkel"]), WEISS) if vor else WEISS
        hu, kn, ka = Qb[i, H.HUEFTE[s]], Qb[i, H.KNIE[s]], Qb[i, H.KNOECHEL[s]]
        fe, gz, hals = Qb[i, H.FERSE[s]], Qb[i, H.GROSSZEHE[s]], Qb[i, H.HALS]
        y_dia = Hh - Z.rand - Z.diagramm_hoehe()
        Z.kacheln(e, unten + Z.rand // 2, kacheln, y_dia - Z.rand // 2)
        Z.diagramm(e, t, kurve_glatt, ti, punkte, "Ferse vor Becken (× Beinlänge)", satz, klein,
                   punkt_farben=farben, y_beschriftung="Punkt = gewerteter Aufsatz")
        Z.skelett(e, [((hu, kn), WEISS), ((kn, ka), WEISS), ((ka, fe), fussfarbe), ((fe, gz), fussfarbe),
                      ((hu, hals), WEISS)], [hu, kn, ka, fe, gz, hals])
        Z.wertplatte(e, kn, "Knie", f"{z(knie[i], 0)}°")
        aus = Z.auflegen(bild, e)
        schreiber.schreibe(aus, ti)
        if i == i_still:
            Image.fromarray(aus[..., ::-1]).save(ordner / "aufsatz_standbild.png")
    schreiber.schliessen()


# ---------------------------------------------------------------------------

def hantel(args):
    from . import hantel as HM
    from . import pruefung as PR
    from .overlay import Zeichner, RANG_FARBE, AKZENT, WEISS
    eingabe = Path(args.video)
    ordner = _ausgabeordner(eingabe, args.ausgabe)
    h264, info = _vorbereiten(eingabe, ordner)
    opt = HM.HantelOptionen(scheibe_m=args.scheibe, koerpergroesse_m=args.koerpergroesse,
                            detektor_onnx=args.detektor)
    t = np.array([ti for _, ti, _ in V.bilder(h264)])
    hand = kasten = None
    if not args.ohne_pose:
        _, wahl = _pose(h264, ordner)
        hand = HM.handgelenke_aus_pose(wahl["punkte"], wahl["zuversicht"])
        kasten = wahl["kaesten"]
    print("Scheibe suchen und verfolgen …")
    v = HM.verfolge_scheibe(t, (b for _, _, b in V.bilder(h264)), opt, hand, kasten, fortschritt=True)
    w = HM.werte_hantel(v, opt)
    if "fehler" in w:
        print("Abbruch: " + w["fehler"])
        return 1
    fehler = PR.pruefe_hantel(n=1, bildrate=round(info["bildrate_aus_pts"])) if args.pruefen else None
    md = B.hantel_markdown(w, fehler, info, eingabe.name, opt)
    B.schreibe(ordner / "bericht", {"video": info, "ergebnis": w, "fehler_kuenstlich": fehler,
                                    "optionen": opt.__dict__}, md)
    if not args.ohne_video:
        Z = Zeichner(info["breite"], info["hoehe"])
        schr = V.Schreiber(ordner / "analyse.mp4", info["breite"], info["hoehe"], info["bildrate_aus_pts"])
        g = v["glatt"]
        z = B._z
        for i, ti, bild in V.bilder(h264):
            e = Z.neue_ebene()
            unten = Z.kopfleiste(e, "HANTELWEG", "Scheibe erkannt · Kalman + RTS · Maßstab aus Scheibendurchmesser",
                                 [f"BILD {i:05d}", f"{ti:6.3f} S".replace(".", ",")])
            from PIL import ImageDraw
            d = ImageDraw.Draw(e)
            spur = [(g[j, 0], g[j, 1]) for j in range(0, i + 1) if np.isfinite(g[j, 0])]
            if len(spur) > 1:
                d.line(spur, fill=(0, 0, 0, 180), width=max(2, int(7 * Z.k)))
                d.line(spur, fill=AKZENT + (255,), width=max(1, int(3 * Z.k)))
            r = v["roh"][i]
            if np.isfinite(r[0]):
                d.ellipse([r[0] - r[2], r[1] - r[2], r[0] + r[2], r[1] + r[2]], outline=WEISS + (220,),
                          width=max(1, int(2 * Z.k)))
            fertig = [x for x in w["wiederholungen"] if x["ende_konz_s"] <= ti]
            letzte = fertig[-1] if fertig else None
            kacheln = [
                {"titel": "Wiederholung", "rang": "gezählt", "rang_farbe": RANG_FARBE["gemessen"],
                 "wert": str(len(fertig)), "einheit": f"von {len(w['wiederholungen'])}"},
                {"titel": "Mittl. konz. Geschw.", "rang": "Rohwert", "rang_farbe": RANG_FARBE["Rohwert"],
                 "wert": z(letzte["mittlere_konz_geschw_ms"], 2) if letzte else "–", "einheit": "m/s"},
                {"titel": "Weg", "rang": "Rohwert", "rang_farbe": RANG_FARBE["Rohwert"],
                 "wert": z(letzte["weg_m"], 2) if letzte else "–", "einheit": "m"},
                {"titel": "Seitlich", "rang": "Rohwert", "rang_farbe": RANG_FARBE["Rohwert"],
                 "wert": z(letzte["seitlich_spanne_cm"], 1) if letzte else "–", "einheit": "cm Spanne"},
            ]
            y_dia = info["hoehe"] - Z.rand - Z.diagramm_hoehe()
            Z.kacheln(e, unten + Z.rand // 2, kacheln, y_dia - Z.rand // 2)
            pkt = [(x["start_konz_s"], np.interp(x["start_konz_s"], t, w["y_m"])) for x in w["wiederholungen"]]
            Z.diagramm(e, t, w["y_m"], ti, pkt, "Höhe der Scheibenmitte (m)",
                       f"{len(w['wiederholungen'])} Wiederholungen – Rohwerte, nicht bewertet.",
                       [f"Maßstab ±{z(100 * w['massstab_fehler_rel'], 1)} % · Scheibe {opt.scheibe_m:.2f} m",
                        "Punkt = Beginn der konzentrischen Phase"])
            schr.schreibe(Z.auflegen(bild, e), ti)
        schr.schliessen()
    print(f"Fertig: {ordner}")
    return 0


def sprung(args):
    from . import sprung as SP
    from . import pruefung as PR
    from .overlay import Zeichner, RANG_FARBE, WEISS
    eingabe = Path(args.video)
    ordner = _ausgabeordner(eingabe, args.ausgabe)
    h264, info = _vorbereiten(eingabe, ordner)
    if info["bildrate_aus_pts"] < 100:
        print(f"Hinweis: {info['bildrate_aus_pts']:.0f} Bilder/s – für die Flugzeit ist Zeitlupe "
              "(120/240) nötig; das Ergebnis ist nur auf einige Bilddauern genau.")
    t, wahl = _pose(h264, ordner)
    r = SP.analysiere_sprung(t, wahl["punkte"], wahl["zuversicht"])
    if "fehler" in r:
        print("Abbruch: " + r["fehler"])
        return 1
    fehler = PR.pruefe_sprung(round(r["bildrate"]), n=12)
    md = B.sprung_markdown(r, fehler, info, eingabe.name)
    B.schreibe(ordner / "bericht", {"video": info, "ergebnis": {k: v for k, v in r.items() if k not in ("t", "tief")},
                                    "fehler_kuenstlich": fehler}, md)
    if not args.ohne_video:
        Z = Zeichner(info["breite"], info["hoehe"])
        schr = V.Schreiber(ordner / "analyse.mp4", info["breite"], info["hoehe"], info["bildrate_aus_pts"])
        z = B._z
        for i, ti, bild in V.bilder(h264):
            if i >= len(t):
                break
            e = Z.neue_ebene()
            unten = Z.kopfleiste(e, "SPRUNG", "Flugzeit aus Zeitlupe · h = g·t²/8",
                                 [f"BILD {i:05d}", f"{ti:6.3f} S · {r['bildrate']:5.1f} B/S".replace(".", ",")])
            Z.ecken(e, wahl["kaesten"][i], "")
            kacheln = [
                {"titel": "Flugzeit", "rang": "gemessen", "rang_farbe": RANG_FARBE["gemessen"],
                 "wert": z(1000 * r["flugzeit_s"], 0), "einheit": f"ms ± {z(fehler['flugzeit_ms'].get('rmse'), 0)}"},
                {"titel": "Sprunghöhe", "rang": "gemessen", "rang_farbe": RANG_FARBE["gemessen"],
                 "wert": z(100 * r["sprunghoehe_m"], 1), "einheit": f"cm ± {z(fehler['hoehe_cm'].get('rmse'), 1)}"},
            ]
            y_dia = info["hoehe"] - Z.rand - Z.diagramm_hoehe()
            Z.kacheln(e, unten + Z.rand // 2, kacheln, y_dia - Z.rand // 2)
            Z.diagramm(e, t, r["tief"], ti, [(r["absprung_s"], 0.0), (r["landung_s"], 0.0)],
                       "Tiefster Fußpunkt über dem Stand (px)",
                       f"Flugzeit {z(1000 * r['flugzeit_s'], 0)} ms – Höhe {z(100 * r['sprunghoehe_m'], 1)} cm.",
                       ["Gleiche Haltung bei Absprung und Landung vorausgesetzt (Linthorne 2001)",
                        "Punkte = Absprung und Landung (zwischen den Bildern bestimmt)"])
            schr.schreibe(Z.auflegen(bild, e), ti)
        schr.schliessen()
    print(f"Fertig: {ordner}")
    return 0


def pruefung(args):
    from . import pruefung as PR
    import json
    ordner = WURZEL / "ausgabe"
    ordner.mkdir(exist_ok=True)
    print("Künstliche Prüfung läuft (ohne --schnell rund 20–40 Minuten) …")
    erg = PR.alles(schnell=args.schnell)
    (ordner / "pruefung.json").write_text(json.dumps(B.json_sauber(erg), ensure_ascii=False, indent=2),
                                         encoding="utf-8")
    md = pruefung_markdown(erg)
    (ordner / "pruefung.md").write_text(md, encoding="utf-8")
    print(md)
    return 0


def pruefung_markdown(erg) -> str:
    z = B._z
    zeilen = ["# Künstliche Prüfung", "",
              "| Bildrate | Aufsätze gefunden | Fußaufsatzwinkel je Schritt: Bias / RMSE / 95 % | Mittel eines Beins 95 % | Aufsatzzeit Bias / RMSE | Schienbein RMSE | Kniebeugung Bias / RMSE | Schrittfrequenz RMSE / max | Rumpf Bias / RMSE | Kontaktzeit Bias / RMSE |",
              "|---|---|---|---|---|---|---|---|---|---|"]
    for fps, r in erg["lauf"].items():
        js, jd = r["je_schritt"], r["je_durchlauf"]
        zeilen.append(
            f"| {fps} | {r['aufsaetze_gefunden']}/{r['aufsaetze_erwartet']} | "
            f"{z(js['aufsatzwinkel'].get('bias'))}° / {z(js['aufsatzwinkel'].get('rmse'))}° / {z(js['aufsatzwinkel'].get('p95_abs'))}° | "
            f"{z(jd['aufsatzwinkel_mittel'].get('p95_abs'))}° | "
            f"{z(js['aufsatz_ms'].get('bias'), 0)} / {z(js['aufsatz_ms'].get('rmse'), 0)} ms | "
            f"{z(js['schienbein'].get('rmse'))}° | "
            f"{z(js['kniebeugung_aufsatz'].get('bias'))}° / {z(js['kniebeugung_aufsatz'].get('rmse'))}° | "
            f"{z(jd['schrittfrequenz'].get('rmse'), 2)} / {z(jd['schrittfrequenz'].get('max_abs'), 2)} | "
            f"{z(jd['rumpfneigung'].get('bias'))}° / {z(jd['rumpfneigung'].get('rmse'))}° | "
            f"{z(jd['kontaktzeit_ms'].get('bias'), 0)} / {z(jd['kontaktzeit_ms'].get('rmse'), 0)} ms |")
    r6 = erg["lauf_rauschen_6px_60"]
    zeilen += ["", f"Doppeltes Rauschen (6 px Körper, 9 px Fuß), 60 B/s: Fußaufsatzwinkel RMSE "
               f"{z(r6['je_schritt']['aufsatzwinkel'].get('rmse'))}°, 95 % {z(r6['je_schritt']['aufsatzwinkel'].get('p95_abs'))}°.",
               "", "## Bodenlinie mit den wahren Aufsatzzeitpunkten", ""]
    for k, v in erg["bodenlinie_wahre_aufsaetze"].items():
        zeilen.append(f"- Kamera um {k}° gekippt: Abweichung Bias {z(v.get('bias'), 2)}°, RMSE {z(v.get('rmse'), 2)}°")
    f = erg["fusstausch"]
    zeilen += ["", "## Fußpunkt-Reparatur", "",
               f"- {100 * f['anteil_vertauscht']:.0f} % der Bilder absichtlich vertauscht: Zuordnung danach zu "
               f"{100 * f['konsistenz_min']:.1f} % (schlechtester Lauf) konsistent.",
               f"- Schrittfrequenz ohne Reparatur {z(f['schrittfrequenz_ohne_reparatur_mittel'], 1)}, mit "
               f"{z(f['schrittfrequenz_mit_reparatur_mittel'], 1)}, wahr {z(f['schrittfrequenz_wahr_mittel'], 1)} /min."]
    sp = erg["spiegelprobe"]
    zeilen += ["", "## Spiegelprobe", "",
               f"- Größte relative Abweichung gespiegelt/ungespiegelt: {sp['max_rel_abweichung'] * 100:.2g} %; "
               f"Richtung gedreht erkannt: {'ja' if sp['richtung_gedreht'] else 'NEIN'}."]
    vz = erg["vorzeichen"]
    zeilen += ["", "## Vorzeichen", "",
               f"- Bestanden: {'ja' if vz['bestanden'] else 'NEIN'} (Ferse {z(vz['Ferse_rechts'])}°/{z(vz['Ferse_links'])}°, "
               f"flach {z(vz['flach_rechts'])}°/{z(vz['flach_links'])}°, Vorfuß {z(vz['Vorfuß_rechts'])}°/{z(vz['Vorfuß_links'])}°; "
               f"Schienbein Fuß weit vorn {z(vz['schienbein_weit_vorn_rechts'])}° > unter der Hüfte {z(vz['schienbein_unter_huefte_rechts'])}°)"]
    zeilen += ["", "## Sprung (Flugzeit)", ""]
    for fps, r in erg["sprung"].items():
        zeilen.append(f"- {fps} B/s: Flugzeit Bias {z(r['flugzeit_ms'].get('bias'), 1)} ms, RMSE "
                      f"{z(r['flugzeit_ms'].get('rmse'), 1)} ms; Höhe RMSE {z(r['hoehe_cm'].get('rmse'), 2)} cm")
    h = erg["hantel"]
    zeilen += ["", "## Hantel (gerenderte Scheibe)", "",
               f"- Mittlere konzentrische Geschwindigkeit: Bias {z(h['mittlere_konz_geschw_prozent'].get('bias'))} %, "
               f"RMSE {z(h['mittlere_konz_geschw_prozent'].get('rmse'))} %",
               f"- Weg RMSE {z(h['weg_cm'].get('rmse'))} cm; seitliche Spanne RMSE {z(h['seitlich_spanne_cm'].get('rmse'))} cm; "
               f"Maßstab Bias {z(h['massstab_prozent'].get('bias'))} %"]
    return "\n".join(zeilen) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(prog="bewegung", description="Bewegungsanalyse aus Video (außerhalb der App).")
    sub = ap.add_subparsers(dest="befehl", required=True)
    for name in ("lauf", "hantel", "sprung"):
        p = sub.add_parser(name)
        p.add_argument("video")
        p.add_argument("--ausgabe", help="Ausgabeordner (Standard: ausgabe/<Videoname>)")
        p.add_argument("--ohne-video", action="store_true", help="kein Overlay-Video schreiben")
        if name == "lauf":
            p.add_argument("--stativ", action="store_true",
                           help="Kamera stand fest: Bodenlinie aus den Kontaktpunkten mehrerer Schritte")
            p.add_argument("--pruefdurchlaeufe", type=int, default=12)
        if name == "hantel":
            p.add_argument("--scheibe", type=float, default=0.45, help="Scheibendurchmesser in m")
            p.add_argument("--koerpergroesse", type=float, default=1.75, help="nur für den Suchbereich")
            p.add_argument("--ohne-pose", action="store_true", help="ohne Handgelenke (schneller, unsicherer)")
            p.add_argument("--detektor", help="feinjustiertes ONNX-Modell (training/)")
            p.add_argument("--pruefen", action="store_true", help="Fehler an gerenderter Scheibe mitrechnen")
    p = sub.add_parser("pruefung")
    p.add_argument("--schnell", action="store_true")
    a = ap.parse_args(argv)
    return {"lauf": lauf, "hantel": hantel, "sprung": sprung, "pruefung": pruefung}[a.befehl](a)


if __name__ == "__main__":
    sys.exit(main())
