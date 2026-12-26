"""Bericht: JSON (vollständig) und kurzer Text als Markdown und HTML.

Ränge (Vorgabe Schritt 5):
  gemessen      – Schrittfrequenz; Fußaufsatzwinkel als „gemessen (markerlos,
                  Fehler ±x°)“ mit x aus der künstlichen Prüfung bei Bildrate
                  und Rauschen DIESES Videos
  Orientierung  – Schienbeinwinkel (Richtung belegt, keine Schwelle),
                  Rumpfneigung (5–10° ist Erfahrungswert, keine Norm)
  Rohwert       – Knöchel vor Hüfte, Kniebeugung, Kontaktzeit (nur ab 100 B/s)
Keine Note, kein Punktwert, kein Zielwert.
"""

from __future__ import annotations

import html
import json
from pathlib import Path

import numpy as np

from . import lauf as L

QUELLEN = {
    "altman_davis": "Altman AR, Davis IS (2012). A kinematic method for footstrike pattern detection "
                    "in barefoot and shod runners. Gait Posture 35:298–300.",
    "zeni": "Zeni JA, Richards JG, Higginson JS (2008). Two simple methods for determining gait events "
            "during treadmill and overground walking using kinematic data. Gait Posture 27:710–714.",
    "heiderscheit": "Heiderscheit BC et al. (2011). Effects of step rate manipulation on joint mechanics "
                    "during running. Med Sci Sports Exerc 43:296–302.",
    "boise": "Boise State University (2026), Kongress-Abstract: markerlos gemessener Fußaufsatzwinkel "
             "stimmt nur schwach mit Markersystemen überein (aus der Recherche des Auftraggebers; "
             "genaue Fundstelle im Projekt nachtragen).",
    "linthorne": "Linthorne NP (2001). Analysis of standing vertical jumps using a force platform. "
                 "Am J Phys 69:1198–1204.",
}


def _z(x, nach=1):
    if x is None or not np.isfinite(x):
        return "–"
    return f"{x:.{nach}f}".replace(".", ",")


def json_sauber(x):
    if isinstance(x, dict):
        return {str(k): json_sauber(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [json_sauber(v) for v in x]
    if isinstance(x, np.ndarray):
        return json_sauber(x.tolist())
    if isinstance(x, (np.floating, float)):
        return None if not np.isfinite(x) else float(x)
    if isinstance(x, (np.integer,)):
        return int(x)
    if isinstance(x, np.bool_):
        return bool(x)
    return x


def schreibe(pfad_ohne_endung: Path, daten: dict, markdown: str):
    pfad_ohne_endung.parent.mkdir(parents=True, exist_ok=True)
    pfad_ohne_endung.with_suffix(".json").write_text(
        json.dumps(json_sauber(daten), ensure_ascii=False, indent=2), encoding="utf-8")
    pfad_ohne_endung.with_suffix(".md").write_text(markdown, encoding="utf-8")
    pfad_ohne_endung.with_suffix(".html").write_text(md_nach_html(markdown), encoding="utf-8")


def md_nach_html(md: str) -> str:
    """Sehr kleiner Umsetzer (Überschriften, Listen, Tabellen, Absätze)."""
    zeilen = md.splitlines()
    out = []
    in_liste = in_tab = False
    for z in zeilen:
        if z.startswith("|"):
            zellen = [c.strip() for c in z.strip("|").split("|")]
            if set("".join(zellen)) <= set("-: "):
                continue
            if not in_tab:
                out.append("<table>")
                in_tab = True
                out.append("<tr>" + "".join(f"<th>{html.escape(c)}</th>" for c in zellen) + "</tr>")
            else:
                out.append("<tr>" + "".join(f"<td>{html.escape(c)}</td>" for c in zellen) + "</tr>")
            continue
        if in_tab:
            out.append("</table>")
            in_tab = False
        if z.startswith("- "):
            if not in_liste:
                out.append("<ul>")
                in_liste = True
            out.append(f"<li>{html.escape(z[2:])}</li>")
            continue
        if in_liste:
            out.append("</ul>")
            in_liste = False
        if z.startswith("#"):
            n = len(z) - len(z.lstrip("#"))
            out.append(f"<h{n}>{html.escape(z[n:].strip())}</h{n}>")
        elif z.strip():
            out.append(f"<p>{html.escape(z)}</p>")
    if in_liste:
        out.append("</ul>")
    if in_tab:
        out.append("</table>")
    stil = ("body{font-family:system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 16px;"
            "line-height:1.5;color:#1d1f24;background:#fafafa}table{border-collapse:collapse;margin:1rem 0}"
            "td,th{border:1px solid #ccd;padding:4px 8px;text-align:left}th{background:#eef}"
            "@media (prefers-color-scheme:dark){body{background:#15171c;color:#e8e9ec}th{background:#262a33}"
            "td,th{border-color:#3a3f4a}}")
    return ("<!doctype html><html lang=\"de\"><head><meta charset=\"utf-8\">"
            "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
            f"<title>Bewegungsanalyse</title><style>{stil}</style></head><body>"
            + "\n".join(out) + "</body></html>")


# ---------------------------------------------------------------------------
# Lauf
# ---------------------------------------------------------------------------

def lauf_einordnung(erg: dict, fehler: dict) -> dict:
    """Werte mit Rang und Fehlerband für Bericht und Overlay."""
    z = erg["zusammenfassung"]["gewertet"]
    js = fehler["je_schritt"]
    jd = fehler["je_durchlauf"]
    x_schritt = js["aufsatzwinkel"].get("p95_abs", np.nan)
    x_mittel = jd["aufsatzwinkel_mittel"].get("p95_abs", np.nan)
    faw = z["aufsatzwinkel"]
    n = faw.get("n", 0)
    band = np.nan
    if n:
        sd = faw.get("sd", np.nan)
        stat = 1.96 * sd / np.sqrt(n) if np.isfinite(sd) else 0.0
        band = float(np.hypot(x_mittel if np.isfinite(x_mittel) else 0.0, stat))
    klasse = L.aufsatzart_mit_band(faw.get("mittel", np.nan), band) if n else \
        {"klasse": "nicht messbar", "eindeutig": False, "band": [np.nan, np.nan]}
    spm = erg["schrittfrequenz"]["wert"]
    return {
        "schrittfrequenz": {"wert": spm, "rang": "gemessen",
                            "fehler_p95": jd["schrittfrequenz"].get("p95_abs", np.nan),
                            "plus5": spm * 1.05 if np.isfinite(spm) else np.nan,
                            "plus10": spm * 1.10 if np.isfinite(spm) else np.nan},
        "aufsatzwinkel": {"mittel": faw.get("mittel", np.nan), "median": faw.get("median", np.nan),
                          "sd": faw.get("sd", np.nan), "n": n,
                          "rang": f"gemessen (markerlos, Fehler ±{_z(x_schritt, 0)}°)",
                          "fehler_je_schritt_p95": x_schritt, "fehler_mittel_p95": x_mittel,
                          "band_mittel": band, "klasse": klasse},
        "schienbein": {**z["schienbein"], "rang": "Orientierung",
                       "fehler_rmse": js["schienbein"].get("rmse", np.nan)},
        "rumpfneigung": {**z["rumpfneigung"], "rang": "Orientierung",
                         "fehler_rmse": jd["rumpfneigung"].get("rmse", np.nan)},
        "knoechel_vor_huefte": {**z["knoechel_vor_huefte"], "rang": "Rohwert",
                                "fehler_rmse": js["knoechel_vor_huefte"].get("rmse", np.nan)},
        "kniebeugung_aufsatz": {**z["kniebeugung_aufsatz"], "rang": "Rohwert",
                                "fehler_rmse": js["kniebeugung_aufsatz"].get("rmse", np.nan)},
        "kniebeugung_mitte": {**z["kniebeugung_mitte"], "rang": "Rohwert"},
        "kontaktzeit": {**z["kontaktzeit"], "rang": "Rohwert",
                        "fehler_rmse_ms": jd["kontaktzeit_ms"].get("rmse", np.nan),
                        "messbar": bool(erg["kontaktzeit_messbar"])},
    }


def lauf_markdown(erg, ein, pruef, info, dateiname) -> str:
    z = erg["zusammenfassung"]
    faw = ein["aufsatzwinkel"]
    spm = ein["schrittfrequenz"]
    nah = "links" if erg["kameranah"] == "L" else "rechts"
    zeilen = [
        f"# Laufanalyse – {dateiname}",
        "",
        f"Bildrate {_z(erg['bildrate'], 1)} Bilder/s (aus den Zeitstempeln), Dauer {_z(info.get('dauer_s'), 1)} s, "
        f"Laufrichtung im Bild: {'nach rechts' if erg['richtung'] > 0 else 'nach links'} "
        f"({erg['richtung_info']['quelle']}).",
        "",
        "## Prüfung der Aufnahme",
        "",
    ]
    for p in pruef:
        zeilen.append(f"- {p}")
    zeilen += [
        "",
        "## Ergebnis",
        "",
        f"Bodenkontakte gefunden: {z['kontakte_gefunden']}, gewertet: {z['kontakte_gewertet']} "
        f"(nur das kameranahe Bein – laut Modell {nah} – und nur Kontakte mit Zuversicht ≥ 0,75). "
        "Kein Wert wurde verworfen, weil er unplausibel aussah.",
        "",
        "| Größe | Median | Streuung (SD) | n | Rang | Fehler aus der Prüfung |",
        "|---|---|---|---|---|---|",
        f"| Schrittfrequenz | {_z(spm['wert'], 1)} /min | – | {erg['schrittfrequenz']['n_aufsaetze']} Aufsätze | gemessen | ±{_z(spm['fehler_p95'], 1)} /min (95 %) |",
        f"| Fußaufsatzwinkel | {_z(faw['median'])}° | {_z(faw['sd'])}° | {faw['n']} | {faw['rang']} | je Schritt ±{_z(faw['fehler_je_schritt_p95'], 0)}°, Mittel ±{_z(faw['fehler_mittel_p95'], 0)}° (95 %) |",
        f"| Schienbeinwinkel beim Aufsatz | {_z(ein['schienbein'].get('median'))}° | {_z(ein['schienbein'].get('sd'))}° | {ein['schienbein'].get('n', 0)} | Orientierung | RMSE {_z(ein['schienbein']['fehler_rmse'])}° |",
        f"| Rumpfneigung | {_z(ein['rumpfneigung'].get('median'))}° | {_z(ein['rumpfneigung'].get('sd'))}° | {ein['rumpfneigung'].get('n', 0)} | Orientierung | RMSE {_z(ein['rumpfneigung']['fehler_rmse'])}° |",
        f"| Knöchel vor Hüfte / Beinlänge | {_z(ein['knoechel_vor_huefte'].get('median'), 2)} | {_z(ein['knoechel_vor_huefte'].get('sd'), 2)} | {ein['knoechel_vor_huefte'].get('n', 0)} | Rohwert | RMSE {_z(ein['knoechel_vor_huefte']['fehler_rmse'], 2)} |",
        f"| Kniebeugung beim Aufsatz | {_z(ein['kniebeugung_aufsatz'].get('median'))}° | {_z(ein['kniebeugung_aufsatz'].get('sd'))}° | {ein['kniebeugung_aufsatz'].get('n', 0)} | Rohwert | RMSE {_z(ein['kniebeugung_aufsatz']['fehler_rmse'])}° |",
        f"| Kniebeugung Mitte Bodenkontakt | {_z(ein['kniebeugung_mitte'].get('median'))}° | {_z(ein['kniebeugung_mitte'].get('sd'))}° | {ein['kniebeugung_mitte'].get('n', 0)} | Rohwert | – |",
    ]
    if ein["kontaktzeit"]["messbar"]:
        zeilen.append(
            f"| Bodenkontaktzeit | {_z(1000 * ein['kontaktzeit'].get('median', np.nan), 0)} ms | "
            f"{_z(1000 * ein['kontaktzeit'].get('sd', np.nan), 0)} ms | {ein['kontaktzeit'].get('n', 0)} | Rohwert | "
            f"RMSE {_z(ein['kontaktzeit']['fehler_rmse_ms'], 0)} ms |")
    k = faw["klasse"]
    zeilen += [
        "",
        "Fehler aus der Prüfung: dieselbe Messkette an einem künstlichen Läufer mit der Bildrate und dem "
        "im Video gemessenen Rauschen der Fußpunkte. Das ist eine Untergrenze: Der Fehler des "
        "Posenmodells gegenüber einem Markersystem kommt dazu (siehe Grenzen).",
        "",
        "## Einordnung",
        "",
        f"- Schrittfrequenz: {_z(spm['wert'], 1)} Schritte/min. Kein Zielwert – 180 ist eine Zählung bei "
        "Olympiafinalisten, keine Empfehlung. Belegt ist Relatives: 5–10 % mehr als die eigene Frequenz "
        "senkt bei gleichem Tempo die Belastung von Knie und Hüfte (Heiderscheit et al. 2011). "
        f"Für dich wären das {_z(spm['plus5'], 0)} (+5 %) bzw. {_z(spm['plus10'], 0)} (+10 %) Schritte/min.",
        f"- Fußaufsatz: Mittel {_z(faw['mittel'])}° ± {_z(faw['band_mittel'])}° (Unsicherheitsband des Mittels). "
        f"Einordnung nach Altman & Davis (Vorfuß < −1,6° ≤ Mittelfuß ≤ 8,0° < Ferse): **{k['klasse']}**"
        + ("" if k["eindeutig"] else " – das Band reicht über eine Grenze, eine Klasse ist aus diesem Clip nicht belegbar")
        + ". Keine der drei Aufsatzarten ist als die richtige belegt: Studien finden Unterschiede in der "
        "Belastung, aber keine geringere Verletzungshäufigkeit für eine von ihnen. Der Aufsatz wird hier nicht umgerechnet.",
        "- Schienbeinwinkel: Orientierung. Größer heißt: Knöchel weiter vor dem Knie beim Aufsatz. Die "
        "Richtung hängt mit der Bremskraft zusammen; eine Schwelle, ab der es zu viel ist, gibt es nicht.",
        "- Knöchel vor Hüfte, Kniebeugung: gemessen und angezeigt, nicht bewertet.",
        "- Rumpfneigung: Orientierung. 5–10° nach vorn sind ein verbreiteter Erfahrungswert, keine Norm.",
        "",
        "## Nicht messbar aus diesem Clip",
        "",
    ]
    if not ein["kontaktzeit"]["messbar"]:
        zeilen.append(
            f"- Bodenkontaktzeit und Flugzeit: bei {_z(erg['bildrate'], 0)} Bildern/s ist ein Kontakt "
            "(~200 ms) nur wenige Bilder lang, und der Abdruck hat beckenrelativ keine waagerechte Signatur. "
            "Mit Zeitlupe (120/240 Bilder/s) wird die Kontaktzeit messbar.")
    zeilen += [
        "- Schrittlänge, Tempo, Vertikalbewegung: brauchen ein Weltsystem; aus einem Video mit "
        "mitgezogener Kamera und Hintergrund in mehreren Tiefen nicht ehrlich zu gewinnen.",
        "- Seitenvergleich: ein Video von einer Seite misst ein Bein. Für links/rechts von beiden Seiten filmen. "
        "Die Werte des kamerafernen Beins stehen im JSON nur als Rohwert.",
        "- Frontalebene (Knie nach innen, Becken sackt ab): von der Seite nicht sichtbar; dafür von vorn/hinten filmen.",
        "",
        "## Was das heißt",
        "",
        "Erfinde dir aus diesen Zahlen keinen Änderungsbedarf: Eine Messung, die nichts Auffälliges findet, "
        "ist ein Ergebnis. Wenn du etwas änderst, dann immer nur eine Sache und danach neu filmen – wer "
        "Schrittfrequenz und Aufsatz gleichzeitig umstellt, weiß hinterher nicht, was gewirkt hat (und der "
        "Aufsatz ändert sich oft von allein mit, wenn nur die Frequenz steigt).",
        "",
        "Die Aufnahme, die mehr bringt: von der Seite, Kamera auf Hüfthöhe, 10–15 s, in Zeitlupe mit 120 oder "
        "240 Bildern/s; einmal von hinten für die Frontalebene.",
        "",
        "## Messkette (Kurzfassung)",
        "",
        f"- Fußpunkt-Reparatur: {erg['fusstausch']['bilder_getauscht']} von {erg['fusstausch']['bilder_gesamt']} Bildern getauscht. "
        + "Hauptfrequenz vorher/nachher (Oberschenkel | Ferse beckenrelativ): "
        + "; ".join(f"{s}: {_z(erg['fusstausch']['vorher_hz'][s]['oberschenkel'], 2)} | {_z(erg['fusstausch']['vorher_hz'][s]['ferse'], 2)} Hz → "
                    f"{_z(erg['fusstausch']['nachher_hz'][s]['oberschenkel'], 2)} | {_z(erg['fusstausch']['nachher_hz'][s]['ferse'], 2)} Hz" for s in "LR"),
        f"- Bodenlinie: {erg['boden']['methode_haeufigste']}, Median {_z(erg['boden']['winkel_median'])}°, "
        f"Spanne über den Clip {_z(erg['boden']['winkel_spanne'])}°.",
        f"- Rauschen der Fußpunkte im Stand: {_z(erg['rauschen_fuss_px'])} px bei {_z(erg['beinlaenge_px'], 0)} px Beinlänge.",
        "- Aufsatz grob beckenrelativ (Zeni 2008), fein aus der Höhe von Ferse/Großzehe mit Knickpunkt-Fit "
        "über die echten Bildzeitpunkte; Fußaufsatzwinkel nach Altman & Davis 2012 (Aufsatz gegen flachen Stand).",
        "",
        "## Quellen",
        "",
    ] + [f"- {q}" for q in (QUELLEN["altman_davis"], QUELLEN["zeni"], QUELLEN["heiderscheit"], QUELLEN["boise"])]
    return "\n".join(zeilen) + "\n"


def aufnahme_pruefen(t, P, C, kaesten, mehrere, hoechst) -> list[str]:
    """Schritt 2: Seitenansicht, Sichtbarkeit, Länge, weitere Personen."""
    from . import halpe as H
    aus = []
    m = np.all(C[:, [11, 12, 5, 6]] > 0.3, axis=1)
    if m.sum() > 5:
        hdx = np.abs(P[m, 11, 0] - P[m, 12, 0])
        schulter = 0.5 * (P[m, 5] + P[m, 6])
        huefte = 0.5 * (P[m, 11] + P[m, 12])
        verh = np.median(hdx / (np.linalg.norm(schulter - huefte, axis=1) + 1e-9))
        if verh > 0.25:
            aus.append(f"Seitenansicht: NEIN – Hüften liegen {_z(verh, 2)} Rumpflängen auseinander (> 0,25). "
                       "Die Kamera stand schräg; Winkel in der Seitenebene fallen zu klein aus.")
        else:
            aus.append(f"Seitenansicht: ja (Hüftabstand {_z(verh, 2)} Rumpflängen, Grenze 0,25).")
    beine = [H.HUEFTE["L"], H.HUEFTE["R"], H.KNIE["L"], H.KNIE["R"], H.KNOECHEL["L"], H.KNOECHEL["R"]]
    anteil = float(np.mean(C[:, beine] < 0.5))
    aus.append(f"Sichtbarkeit: {100 * anteil:.0f} % der Hüft-, Knie- und Knöchelpunkte unter Zuversicht 0,5"
               + (" – zu dunkel oder verdeckt." if anteil > 0.2 else "."))
    dauer = float(t[-1] - t[0]) if len(t) > 1 else 0.0
    aus.append(f"Länge: {_z(dauer, 1)} s" + (" – unter 5 s bleiben zu wenige Bodenkontakte; bitte länger filmen."
                                          if dauer < 5 else "."))
    if hoechst > 1:
        aus.append(f"Weitere Personen: in {mehrere} Bildern mehr als eine Person (bis zu {hoechst}); "
                   "gewählt wurde nach Größe und Bahn, nicht nach Zuversicht.")
    else:
        aus.append("Weitere Personen: keine.")
    return aus


# ---------------------------------------------------------------------------
# Hantel und Sprung
# ---------------------------------------------------------------------------

def hantel_markdown(w, fehler, info, dateiname, opt) -> str:
    z = [f"# Hantelweg – {dateiname}", "",
         f"Bildrate {_z(info.get('bildrate_aus_pts'), 1)} Bilder/s, Scheibe erkannt in "
         f"{_z(100 * w['erkannt_anteil'], 0)} % der Bilder, Maßstab {_z(w['pixel_pro_meter'], 1)} px/m "
         f"aus {opt.scheibe_m:.2f} m Scheibendurchmesser (Unsicherheit ±{_z(100 * w['massstab_fehler_rel'], 1)} %).",
         "",
         "| Wdh. | Weg (m) | mittl. konz. Geschw. (m/s) | Spitze (m/s) | seitliche Spanne (cm) | max. Abweichung konz. (cm) |",
         "|---|---|---|---|---|---|"]
    for r in w["wiederholungen"]:
        z.append(f"| {r['nr']} | {_z(r['weg_m'], 2)} | {_z(r['mittlere_konz_geschw_ms'], 2)} | "
                 f"{_z(r['spitzen_geschw_ms'], 2)} | {_z(r['seitlich_spanne_cm'], 1)} | "
                 f"{_z(r['seitlich_max_abweichung_konz_cm'], 1)} |")
    f = fehler or {}
    z += ["", "## Fehler aus der künstlichen Prüfung", ""]
    if f:
        z += [f"- Mittlere konzentrische Geschwindigkeit: Abweichung {_z(f['mittlere_konz_geschw_prozent'].get('bias'))} % "
              f"(RMSE {_z(f['mittlere_konz_geschw_prozent'].get('rmse'))} %)",
              f"- Weg: RMSE {_z(f['weg_cm'].get('rmse'))} cm; seitliche Spanne: RMSE {_z(f['seitlich_spanne_cm'].get('rmse'))} cm",
              f"- Maßstab: Abweichung {_z(f['massstab_prozent'].get('bias'))} %"]
    z += ["",
          "## Grenzen", "",
          "- Seitenansicht nötig: Die Hantelachse zeigt zur Kamera. Der Maßstab gilt in der Ebene der Scheibe.",
          "- Der Detektor ist klassisch (Kreis/Ellipse + Verfolgung) und an gerenderten Scheiben geprüft, "
          "nicht an echten Videos. Bunte Scheiben, Gegenlicht, verdeckte Scheiben oder mehrere Scheiben "
          "nebeneinander können ihn täuschen.",
          "- Bewegungsunschärfe verlängert die Scheibe in Bewegungsrichtung; deshalb wird der Maßstab nur "
          "aus ruhigen Bildern genommen.",
          "- Keine Bewertung: Geschwindigkeiten sind Rohwerte. Ein Vergleich über Wiederholungen ist nur "
          "aussagekräftig, wenn die Unterschiede größer sind als der Fehler oben."]
    return "\n".join(z) + "\n"


def sprung_markdown(r, fehler, info, dateiname) -> str:
    f = fehler or {}
    z = [f"# Sprung – {dateiname}", "",
         f"Bildrate {_z(r['bildrate'], 1)} Bilder/s (aus den Zeitstempeln).", "",
         f"- Flugzeit: {_z(1000 * r['flugzeit_s'], 0)} ms "
         f"(Absprung {_z(r['absprung_s'], 3)} s, Landung {_z(r['landung_s'], 3)} s)",
         f"- Sprunghöhe aus der Flugzeit: {_z(100 * r['sprunghoehe_m'], 1)} cm",
         ""]
    if f:
        z += [f"Fehler aus der künstlichen Prüfung bei dieser Bildrate: Flugzeit RMSE "
              f"{_z(f['flugzeit_ms'].get('rmse'), 1)} ms, Höhe RMSE {_z(f['hoehe_cm'].get('rmse'), 1)} cm.", ""]
    z += ["## Grenzen", "",
          "- Kamera muss stehen (Stativ); Bezug ist der ruhige Stand vor dem Sprung.",
          "- Die Formel setzt dieselbe Körperhaltung bei Absprung und Landung voraus. Landet man mit "
          "stärker gebeugten Knien oder Sprunggelenken, wird die Höhe zu groß (Linthorne 2001).",
          "- Unter 120 Bildern/s ist die Flugzeit nur auf einige Bilddauern genau.",
          "", "## Quellen", "", f"- {QUELLEN['linthorne']}"]
    return "\n".join(z) + "\n"
