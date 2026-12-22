"""Monatsbericht (Markdown + HTML) aus Datenbank und Fassung. Nur gezählte Fakten."""
from __future__ import annotations

import html
import json
import re
from datetime import date

from . import archive, bestand, fassung, konfig

MONATE = "Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split()


def kennzahlen(f: dict) -> dict:
    gesperrt = {s["id"] for s in f["sperrliste"]}
    e = [x for x in f["referenzen"] if x["id"] not in gesperrt]
    tests = lambda p=lambda x: True: len({x["testSlug"] for x in e if p(x)})
    alter: dict = {}
    for x in e:
        alter.setdefault((x["testSlug"], x["geschlecht"], x["gruppe"]["id"]), set()).add((x["alter"]["min"], x["alter"]["max"]))
    return {
        "Gesamtzahl der Tests": len(konfig.katalog()["tests"]),
        "Tests mit wissenschaftlichen Fremdvergleichen": tests(),
        "altersabhängige Referenzen (Tests)": len({k[0] for k, v in alter.items() if len(v) > 1}),
        "geschlechtsspezifische Referenzen (Tests)": tests(lambda x: x["geschlecht"] != "all"),
        "sportartspezifische Referenzen (Tests)": tests(lambda x: x["sport"] is not None),
        "leistungsniveauspezifische Referenzen (Tests)": tests(lambda x: x["niveau"] is not None or x["gruppe"]["kohorte"] == "athlete"),
        "positionsspezifische Referenzen (Tests)": tests(lambda x: x["position"] is not None),
        "echte Perzentilvergleiche (Tests)": tests(lambda x: x["statistik"]["art"] == "perzentile"),
        "wissenschaftliche Quellen (überwacht, auch ungeprüfte)": len(bestand.ueberwachte_quellen()),
        "nutzbare Referenzdatensätze (Fassung)": len(e),
    }


def _z(s):
    return str(s or "").replace("|", "/").replace("\n", " ")


ARTEN = {"neue_version": "neue Version", "lizenz_geaendert": "Lizenz geändert", "dateien_geaendert": "Prüfsummen geändert",
         "datum_geaendert": "Änderungsdatum neu", "entfernt": "**entfernt**", "wieder_vorhanden": "wieder vorhanden"}


def datenabschnitt(db, nr: int, ueberwacht: dict, probleme: list) -> list[str]:
    """Abschnitt 16. Beobachtet heißt nicht geprüft; nichts wird übernommen oder freigeschaltet."""
    liste, _ = archive.beobachtete()
    pubs = [v for v in ueberwacht.values() if bestand.nur_beobachtet(v)]
    z = [f"Beobachtet, **nicht geprüft**: {len(pubs)} Veröffentlichungen der Zweitrecherche (zusätzlich zum Bestand), "
         f"{len(liste)} Datensätze ({sum('referenzdb' in e['herkunft'] for e in liste.values())} davon im Verzeichnis der Referenzdatenbank).", ""]
    for k, v in sorted(ueberwacht.items()):
        f = db.flags(v["doi"] or k) if bestand.nur_beobachtet(v) else None
        if f:
            z.append(f"- Hinweis zu beobachteter Veröffentlichung: {k} ({', '.join(sorted(f))})")
    for r in db.q("SELECT schluessel,art,alt,neu FROM datenaenderung WHERE lauf=? ORDER BY schluessel,art", nr):
        was = ARTEN.get(r["art"], r["art"])
        if r["art"] in ("neue_version", "lizenz_geaendert"):
            was += f" ({_z(r['alt']) or 'ohne Angabe'} → {_z(r['neu']) or 'ohne Angabe'})"
        z.append(f"- {r['schluessel']}: {was}")
    if not db.q("SELECT 1 FROM datenaenderung WHERE lauf=? LIMIT 1", nr):
        z.append("- Keine Änderungen an beobachteten Datensätzen festgestellt.")
    offen = db.q("SELECT schluessel,fehler FROM aufgabe WHERE lauf=? AND status!='ok' AND "
                 "(schluessel LIKE 'daten|%' OR schluessel LIKE 'datensuche|%')", nr)
    if offen:
        archive_ = sorted({r["schluessel"].rsplit("|", 1)[1] for r in offen})
        z.append(f"- Nicht geprüft: {len(offen)} Abfragen, Archive: {', '.join(archive_)} "
                 "(nicht erreichbar oder gesperrt; kein Befund über die Datensätze).")
    z += [f"- Verzeichnis der Referenzdatenbank: {p}" for p in probleme]
    klassen = {r["klasse"]: r["n"] for r in db.q("SELECT klasse, COUNT(*) n FROM datenfund WHERE lauf=? GROUP BY klasse", nr)}
    z += ["", f"Neue Datensätze je Testbereich: {klassen.get('frei', 0)} mit CC BY, CC0 oder gemeinfrei (Kandidaten, ungeprüft); "
          f"nur gezählt: {klassen.get('nicht frei', 0)} mit anderer Lizenz, {klassen.get('unbekannt', 0)} ohne Lizenzangabe.", ""]
    z += [f"- [{r['bereich']}] {_z(r['titel'])} https://doi.org/{r['doi']} ({_z(r['lizenz'])})" for r in
          db.q("SELECT * FROM datenfund WHERE lauf=? AND klasse='frei' ORDER BY bereich,doi LIMIT 30", nr)]
    return z


def erzeugen(db, nr: int, befunde: dict, datenprobleme: list = ()):
    lauf = db.q("SELECT * FROM lauf WHERE id=?", nr)[0]
    f = fassung.aktuell()
    jetzt_ = kennzahlen(f)
    db.x("UPDATE lauf SET kennzahlen=? WHERE id=?", json.dumps(jetzt_), nr)
    monat = lauf["bis"][:7]
    vor = db.q("SELECT kennzahlen FROM lauf WHERE kennzahlen IS NOT NULL AND substr(bis,1,7)<? ORDER BY bis DESC, id DESC LIMIT 1", monat)
    vor = json.loads(vor[0][0]) if vor else {}
    jahr, m = int(monat[:4]), int(monat[5:])

    aufg = db.q("SELECT * FROM aufgabe WHERE lauf=?", nr)
    such = [a for a in aufg if a["schluessel"].startswith(("suche|", "zitationen|", "literaturliste|")) and a["status"] == "ok"]
    zahl = lambda sql, *p: db.q(sql, *p)[0][0]
    distinct = zahl("SELECT COUNT(DISTINCT pub) FROM zuordnung WHERE lauf=?", nr)
    neu = zahl("SELECT COUNT(*) FROM pub WHERE erstmals_lauf=?", nr)
    verworfen = db.q("SELECT grund, COUNT(DISTINCT pub) n FROM zuordnung z WHERE lauf=? AND status='verworfen' "
                     "AND NOT EXISTS(SELECT 1 FROM zuordnung k WHERE k.pub=z.pub AND k.status='kandidat') GROUP BY grund ORDER BY n DESC", nr)
    kandidaten = db.q("""SELECT p.titel,p.doi,p.pmid,p.jahr,z.bereich,z.punkte FROM zuordnung z JOIN pub p ON p.id=z.pub
                      WHERE z.lauf=? AND z.status='kandidat' ORDER BY z.punkte DESC, p.jahr DESC""", nr)
    aend = db.q("SELECT doi,quelle,art,neu FROM aenderung WHERE lauf=? ORDER BY doi", nr)
    ueberwacht = bestand.ueberwachte_quellen()
    # Hinweise auf Quellen des Bestands, dauerhaft (nicht nur im Erstbefund-Lauf).
    markiert = sorted({(d, ", ".join(sorted(db.flags(d)))) for d in
                       (v["doi"] for v in ueberwacht.values() if not bestand.nur_beobachtet(v)) if d and db.flags(d)})
    schlange = db.q("SELECT art, COUNT(*) n FROM warteschlange WHERE status='offen' GROUP BY art ORDER BY n DESC")
    freigabe = db.q("SELECT art,bezug,bereich FROM warteschlange WHERE status='offen' AND (art LIKE '%\\_B' ESCAPE '\\' OR art LIKE '%\\_C' ESCAPE '\\')")
    offen = [a for a in aufg if a["status"] != "ok"]
    mani = f["manifest"]
    referenziert = {e["testSlug"] for e in f["referenzen"]}
    ohne = [t["slug"] for t in konfig.katalog()["tests"] if t["slug"] not in referenziert]
    leer = [r["schluessel"].split("|", 1)[1] for r in such if r["geholt"] == 0]

    z = [f"# KYDON – Wissenschaftliches Monatsupdate", f"## {MONATE[m - 1]} {jahr}", "",
         f"Lauf {nr}, Modus {lauf['modus']}, Stand {lauf['bis']}, Status **{lauf['status']}**"
         + (f", eingeschränkt auf: {lauf['filter']}" if lauf["filter"] else " (alle Tests und Sportarten)") + ".",
         "Deterministischer Teil. Fachliche Bewertung (Volltext, Extraktion) steht in der KI-Warteschlange und ist **nicht** erfolgt.", ""]

    def abschnitt(titel, zeilen):
        z.extend([f"## {titel}", "", *(zeilen or ["keine"]), ""])

    abschnitt("1. Gefundene Publikationen", [f"{sum(a['geholt'] or 0 for a in such)} abgerufene Treffer, {distinct} erstmals einem Bereich zugeordnete Publikationen "
              f"(Gesamttreffer laut Datenbanken ohne Crossref-Freitext, mit Überschneidungen: "
              f"{sum(a['treffer'] or 0 for a in such if not a['schluessel'].endswith('|crossref'))}).",
              f"Gekürzt (mehr Treffer als geholt): {sum(1 for a in such if (a['treffer'] or 0) > (a['geholt'] or 0))} von {len(such)} Abfragen."])
    abschnitt("2. Neu identifizierte Studien", [f"{neu} (nach DOI-/PMID-Abgleich)."])
    abschnitt("3. Vollständig geprüfte Studien", ["0 – Volltextprüfung und Zweitextraktion sind KI-/Fachschritte (Warteschlange)."])
    abschnitt("4. Automatisch zurückgestellte Studien mit Gründen", [f"- {r['grund']}: {r['n']}" for r in verworfen])
    abschnitt("5. Neue wissenschaftliche Erkenntnisse", ["Noch keine geprüften. Höchstbewertete **ungeprüfte** Kandidaten:", ""] +
              [f"- [{k['bereich']}] {_z(k['titel'])} ({k['jahr']}) {'https://doi.org/' + k['doi'] if k['doi'] else 'PMID ' + str(k['pmid'])}" for k in kandidaten[:20]])
    abschnitt("6. Neue Referenzwerte und Vergleichsgruppen", ["Keine (Übernahme erst nach Zweitextraktion)."])
    abschnitt("7. Aktualisierte Referenzwerte", ["Keine."])
    abschnitt("8. Neue oder geänderte Testprotokolle", ["Nicht automatisch erkennbar; Prüfung über die Warteschlange."])
    abschnitt("9. Fehlerhafte, zurückgezogene oder geänderte Quellen",
              [f"- Bestandsquelle mit Hinweis: {d} ({fl})" for d, fl in markiert] +
              [f"- Änderung seit letzter Prüfung: {a['doi']} [{a['quelle']}] {a['art']}"
               + (" (beobachtet, Zweitrecherche)" if bestand.nur_beobachtet(ueberwacht.get(a["doi"], {"verwendet_in": set()})) else "")
               for a in aend if a["art"] != "erstbefund_hinweis"] +
              [f"- Gesperrt: {len(f['sperrliste'])} Referenzeinträge"] + [f"- Validierungsbefunde in referenzen/*/geprueft.json: {len(befunde)} Einträge (daten/validierung.json)",
               f"- Nicht schemavalidiert (eigene Formate): {len(bestand.extrakte())} Dateien in forschung/extrakte; ihre DOI werden überwacht."])
    abschnitt("10. Automatisch integrierte Änderungen", [f"Aktuelle Fassung: **{mani['version']}** (Vorgänger: {mani['vorherige_version'] or '–'}).",
              f"Änderungsgrund: {mani['aenderungsgrund']}.", "Die App liest die Fassungen nicht; Produktübernahme nur nach Freigabe."])
    abschnitt("11. Vorbereitete Änderungen zur Freigabe", [f"- {r['art']}: {r['bezug']}" for r in freigabe])
    a = mani["auswirkungen"]
    abschnitt("12. Auswirkungen auf bestehende Bewertungen", [f"Letzte Fassung: {a['geaenderte_bewertungen']} von {a['synthetische_faelle']} synthetischen Fällen ändern sich."] +
              [f"- {k}: {v}" for k, v in a["gruende"].items()] +
              ["Historische Ergebnisse: unberührt (nur versionierte Fassung). App-Regressionstests (Diagramme, Texte, Coach-/Athletenansicht) sind nicht Teil dieses Programms."])
    abschnitt("13. Neue interessante Leistungstests (ungeprüfte Kandidaten)",
              [f"- {_z(k['titel'])} {'https://doi.org/' + k['doi'] if k['doi'] else ''}" for k in kandidaten if k["bereich"] == "neue_tests"][:10])
    abschnitt("14. Verbleibende Forschungslücken", [f"{len(ohne)} Tests ohne Referenz in der Fassung.",
              f"Abfragen ohne Treffer: {', '.join(leer[:30]) or 'keine'}" + (" …" if len(leer) > 30 else "")])
    empf = []
    if offen:
        empf.append(f"- {len(offen)} Abfragen " + ("in diesem Lauf ausgelassen (Kontingent der optionalen Quelle); der nächste Lauf fragt sie erneut ab."
                    if lauf["status"] == "fertig" else "offen; `nachholen` wiederholt sie.") + " Fehlerprotokoll: daten/fehler.log.")
    if any(fl for _, fl in markiert if "zurueckgezogen" in fl or "bedenken" in fl):
        empf.append("- Kritische Quellen sofort fachlich prüfen (Kategorie C).")
    empf.append("- KI-Warteschlange nach Priorität abarbeiten: " + (", ".join(f"{r['art']} {r['n']}" for r in schlange) or "leer"))
    abschnitt("15. Handlungsempfehlungen", empf)
    abschnitt("16. Datenarchive und Zweitrecherche", datenabschnitt(db, nr, ueberwacht, list(datenprobleme)))

    zeilen = ["| Kennzahl | Vormonat | aktuell | absolut | prozentual |", "|---|---|---|---|---|"]
    for k, v in jetzt_.items():
        alt = vor.get(k)
        zeilen.append(f"| {k} | {'–' if alt is None else alt} | {v} | {'–' if alt is None else f'{v - alt:+d}'} | "
                      f"{'–' if not alt else f'{(v - alt) / alt * 100:+.1f} %'} |")
    abschnitt("Vergleichstabelle", zeilen + ["", "Grundlage: aktuelle Fassung (zweitgelesen, hinterlegt) – nicht gleich Nutzbarkeit in der App."])
    if offen:
        abschnitt("Fehlgeschlagene Abfragen", [f"- {a['schluessel']}: {a['status']} – {_z(a['fehler'])}" for a in offen[:40]])

    ziel = konfig.daten() / "berichte" / monat
    ziel.mkdir(parents=True, exist_ok=True)
    md = ziel / f"KYDON-Monatsupdate-{monat}_lauf{nr:03d}{'_teil' if lauf['filter'] else ''}.md"
    md.write_text("\n".join(z), encoding="utf-8")
    md.with_suffix(".html").write_text(als_html(z), encoding="utf-8")
    return md


def _inline(s: str) -> str:
    s = html.escape(s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"`(.+?)`", r"<code>\1</code>", s)
    return re.sub(r"(https://doi\.org/[^\s<]+)", r'<a href="\1">\1</a>', s)


def als_html(zeilen: list[str]) -> str:
    """Kleiner Wandler für genau die hier verwendeten Markdown-Formen; alles wird maskiert."""
    aus, block = [], None

    def wechsle(neu):
        nonlocal block
        if block != neu:
            if block:
                aus.append(f"</{block}>")
            if neu:
                aus.append(f"<{neu}>")
            block = neu

    for z in zeilen:
        if z.startswith("#"):
            wechsle(None)
            n = len(z) - len(z.lstrip("#"))
            aus.append(f"<h{n}>{_inline(z[n:].strip())}</h{n}>")
        elif z.startswith("|"):
            if set(z) <= set("|- "):
                continue
            kopf = block != "table"
            wechsle("table")
            t = "th" if kopf else "td"
            aus.append("<tr>" + "".join(f"<{t}>{_inline(c.strip())}</{t}>" for c in z.strip("|").split("|")) + "</tr>")
        elif z.startswith("- "):
            wechsle("ul")
            aus.append(f"<li>{_inline(z[2:])}</li>")
        else:
            wechsle(None)
            if z.strip():
                aus.append(f"<p>{_inline(z)}</p>")
    wechsle(None)
    return ('<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
            "<title>KYDON – Wissenschaftliches Monatsupdate</title><style>body{font-family:system-ui,sans-serif;max-width:60rem;"
            "margin:2rem auto;padding:0 1rem}table{border-collapse:collapse}td,th{border:1px solid #999;padding:.25rem .5rem}</style>"
            + "\n".join(aus) + "</html>")
