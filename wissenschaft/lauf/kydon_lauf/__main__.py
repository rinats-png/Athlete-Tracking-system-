"""Befehle: monatlich | inkrementell | vollstaendig | probelauf | nachholen | status | warteschlange |
meldungen | pruefe-referenzen | pruefe-doi | katalog | zuruecksetzen"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from . import ablauf, bestand, fassung, katalog, konfig, melden, pruefung, quellen
from .netz import AnfrageFehler, Netz, NetzFehler

PROBE = ["griffkraft", "cooper", "cmj", "vo2max", "judo"]


def naechster_termin(jetzt: datetime | None = None) -> datetime:
    """Erster Sonntag des Monats, 02:00 Europe/Berlin (Gegenprobe zum systemd-Timer)."""
    tz = ZoneInfo("Europe/Berlin")
    jetzt = (jetzt or datetime.now(tz)).astimezone(tz)
    j, m = jetzt.year, jetzt.month
    while True:
        erster = date(j, m, 1)
        s = erster + timedelta(days=(6 - erster.weekday()) % 7)
        t = datetime(s.year, s.month, s.day, 2, tzinfo=tz)
        if t > jetzt:
            return t
        j, m = (j + 1, 1) if m == 12 else (j, m + 1)


def vollpruefung_faellig(heute: date | None = None) -> bool:
    """Fällig, solange seit Beginn des laufenden Quartalsmonats keine vollständige Prüfung
    (alle Bereiche) gelungen ist. So wird ein im Januar verpasster Lauf im Februar voll nachgeholt."""
    heute = heute or date.today()
    monate = konfig.quellen()["allgemein"]["vollpruefung_monate"]
    fruehere = [m for m in monate if m <= heute.month]
    beginn = date(heute.year, max(fruehere), 1) if fruehere else date(heute.year - 1, max(monate), 1)
    return not ablauf.datenbank().q("SELECT 1 FROM lauf WHERE modus='vollstaendig' AND filter='' AND status='fertig' "
                                    "AND bis>=? LIMIT 1", beginn.isoformat())


def monat_erledigt(heute: date | None = None) -> bool:
    """Ein fertiger Lauf über alle Bereiche in diesem Monat: kein zweiter Monatslauf."""
    heute = heute or date.today()
    return bool(ablauf.datenbank().q("SELECT 1 FROM lauf WHERE filter='' AND status='fertig' AND substr(bis,1,7)=? LIMIT 1",
                                     f"{heute:%Y-%m}"))


def _doi(e: dict) -> str | None:
    q = e.get("quelle")
    return quellen.doi_norm(q.get("doi")) if isinstance(q, dict) else None


def retraktionen_pruefen(db, eintraege: list) -> set:
    """Fragt Crossref nach jeder DOI. Rückgabe: DOI, deren Status offen bleibt."""
    dois = sorted({_doi(e) for e in eintraege} - {None})
    k = konfig.quellen()
    netz, gefunden = Netz(konfig.cache(), k), set()
    for i in range(0, len(dois), 20):
        try:
            for s in quellen.pruefe_crossref(netz, k["quelle"]["crossref"], dois[i:i + 20]):
                db.vergleiche_stand(0, s)
                gefunden.add(s["doi"])
        except (NetzFehler, AnfrageFehler) as f:
            ablauf.fehlerprotokoll(0, "retraktionspruefung", str(f))
    return set(dois) - gefunden


def status():
    db = ablauf.datenbank()
    print("Läuft gerade:", "ja" if ablauf.laeuft() else "nein")
    for r in db.q("SELECT * FROM lauf ORDER BY id DESC LIMIT 5"):
        print(f"Lauf {r['id']}: {r['modus']} {r['filter'] or '(alle)'} {r['status']} {r['beginn']} – {r['ende'] or '…'}")
    r = db.q("SELECT * FROM lauf WHERE status='fertig' ORDER BY id DESC LIMIT 1")
    print("Letzter erfolgreicher Lauf:", f"{r[0]['ende']} (Lauf {r[0]['id']}, {r[0]['bericht']})" if r else "keiner")
    print("Nächster regulärer Lauf:", f"{naechster_termin():%d.%m.%Y %H:%M %Z}")
    try:
        t = subprocess.run(["systemctl", "--user", "list-timers", "kydon-*", "--all", "--no-pager"], capture_output=True, text=True, timeout=20)
        print(t.stdout.strip() or t.stderr.strip())
    except (OSError, subprocess.SubprocessError) as e:
        print("systemd nicht abfragbar:", e)
    print("KI-Warteschlange offen:", db.q("SELECT COUNT(*) FROM warteschlange WHERE status='offen'")[0][0])
    print("Publikationen:", db.q("SELECT COUNT(*) FROM pub")[0][0])
    f = fassung.aktuell()
    print("Fassung:", f["manifest"]["version"] if f else "noch keine")
    print("Nicht zugestellte Meldungen:", len(melden.offene()))


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="kydon_lauf", description=__doc__)
    s = p.add_subparsers(dest="befehl", required=True)
    for n in ("monatlich", "inkrementell", "vollstaendig", "probelauf"):
        x = s.add_parser(n)
        x.add_argument("--bereiche", help="Kommaliste; Standard: alle")
        x.add_argument("--treffer", type=int, help="Probe: höchstens N Treffer je Abfrage (nur mit --bereiche)")
    for n in ("nachholen", "status", "meldungen"):
        s.add_parser(n)
    w = s.add_parser("warteschlange")
    w.add_argument("--anzahl", type=int, default=20)
    w.add_argument("--erledigt", type=int, nargs="*", help="Kennungen als erledigt markieren")
    w.add_argument("--json", action="store_true", help="eine JSON-Zeile je Aufgabe mit DOI, PMID und Kurzfassung")
    r = s.add_parser("pruefe-referenzen")
    r.add_argument("datei")
    r.add_argument("--zweit")
    s.add_parser("pruefe-doi").add_argument("dois", nargs="+")
    s.add_parser("katalog").add_argument("ref", nargs="?", default="HEAD")
    s.add_parser("zuruecksetzen").add_argument("version")
    a = p.parse_args(argv)

    try:
        if a.befehl in ("monatlich", "inkrementell", "vollstaendig", "probelauf"):
            filter_ = a.bereiche.split(",") if a.bereiche else (PROBE if a.befehl == "probelauf" else None)
            if a.treffer and (a.befehl == "monatlich" or not filter_ or a.treffer < 1):
                raise SystemExit("--treffer ist nur für Probeläufe mit --bereiche bzw. probelauf erlaubt.")
            modus = a.befehl
            if modus == "monatlich" and not a.bereiche and monat_erledigt():
                print("Für diesen Monat gibt es schon einen vollständigen Monatslauf; nichts zu tun.")
                return 0
            if modus == "monatlich":
                modus = "vollstaendig" if vollpruefung_faellig() else "inkrementell"
                try:
                    katalog.exportieren()
                except (RuntimeError, OSError, subprocess.SubprocessError, ValueError) as e:
                    ablauf.fehlerprotokoll(0, "katalog", str(e))
            elif modus == "probelauf":
                modus = "inkrementell"
            return ablauf.Lauf(modus, filter_, a.treffer).ausfuehren()
        if a.befehl == "nachholen":
            if ablauf.laeuft():
                return 0
            r = ablauf.datenbank().q("SELECT modus,filter FROM lauf WHERE status NOT IN ('fertig','verworfen') ORDER BY id DESC LIMIT 1")
            if not r:
                return 0
            namen, _, treffer = r[0]["filter"].partition(";treffer=")
            return ablauf.Lauf(r[0]["modus"], namen.split(",") if namen else None, int(treffer or 0) or None).ausfuehren()
        if a.befehl == "status":
            status()
        elif a.befehl == "meldungen":
            for f, m in melden.offene():
                print(f"{m['erstellt']} [{m['art']}] {m['text']}  ({f})")
        elif a.befehl == "warteschlange":
            db = ablauf.datenbank()
            for i in a.erledigt or []:
                db.x("UPDATE warteschlange SET status='erledigt' WHERE id=?", i)
            for z in db.q("SELECT w.id,w.prioritaet,w.art,w.bereich,w.bezug,p.titel,p.doi,p.pmid,p.pmcid,p.jahr,p.kurz "
                          "FROM warteschlange w LEFT JOIN pub p ON w.bezug='pub:'||p.id WHERE w.status='offen' "
                          "ORDER BY w.prioritaet,w.id LIMIT ?", a.anzahl):
                print(json.dumps(dict(z), ensure_ascii=False) if a.json else
                      f"{z['id']}\tP{z['prioritaet']}\t{z['art']}\t{z['bereich']}\t{z['titel'] or z['bezug']}")
        elif a.befehl == "pruefe-referenzen":
            db = ablauf.datenbank()
            erst = pruefung.lade_json(a.datei)
            zweit = {e.get("id"): e for e in pruefung.lade_json(a.zweit)} if a.zweit else {}
            basis, schlecht = bestand.basis(), 0
            ungeprueft = retraktionen_pruefen(db, erst)
            for e in erst:
                kat, grund = pruefung.einordnen(e, zweit.get(e.get("id")), basis, db)
                if kat in ("A", "B") and _doi(e) in ungeprueft:
                    kat, grund = "D", "Retraktionsstatus nicht prüfbar (keine Verbindung oder nicht bei Crossref)"
                schlecht += kat == "abgelehnt"
                print(f"{e.get('id')}\t{kat}\t{grund}")
            return 1 if schlecht else 0
        elif a.befehl == "pruefe-doi":
            k = konfig.quellen()
            netz = Netz(konfig.cache(), k)
            dois = [d for d in map(quellen.doi_norm, a.dois) if d]
            for satz in quellen.pruefe_crossref(netz, k["quelle"]["crossref"], dois):
                print(json.dumps({n: satz[n] for n in ("doi", "titel", "flags", "meldungen")}, ensure_ascii=False))
        elif a.befehl == "katalog":
            d = katalog.exportieren(a.ref)
            print(f"{len(d['tests'])} Tests, {len(d['disziplinen'])} Sportarten aus {d['commit'][:12]}")
        elif a.befehl == "zuruecksetzen":
            with ablauf.sperre():
                fassung.zuruecksetzen(a.version)
            print("Aktuelle Fassung:", a.version)
        return 0
    except ablauf.Gesperrt as e:
        print(e, file=sys.stderr)
        return 0


if __name__ == "__main__":
    sys.exit(main())
