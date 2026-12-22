"""Ein Recherchelauf: Sperre, Wiederanlauf, Aufgaben mit Zwischenstand, Auswertung."""
from __future__ import annotations

import csv
import fcntl
import hashlib
import json
import os
import shutil
import signal
import subprocess
import time
import xml.etree.ElementTree as ET
from contextlib import contextmanager
from datetime import date, datetime, timedelta

from . import archive, bericht, bestand, fassung, konfig, melden, pruefung, quellen
from .db import DB, jetzt
from .netz import AnfrageFehler, KontingentFehler, Netz, NetzFehler

NORMWOERTER = ("normative", "reference value", "reference standard", "percentile", "norms", "reliability", "validity",
               "minimal detectable", "smallest worthwhile", "standard error", "measurement error", "cut-off",
               "systematic review", "meta-analysis", "protocol", "classificatory")
OHNE_NORMZWANG = {"training", "neue_tests"}


def quelle_der_aufgabe(schluessel: str) -> str:
    """suche|bereich|quelle, pruefen|quelle|paket, zitationen|doi, literaturliste|doi, werkzeuge|pypi,
    daten|archiv:kennung|archiv, datensuche|bereich|datacite."""
    teile = schluessel.split("|")
    fest = {"zitationen": "openalex", "literaturliste": "crossref"}
    return fest.get(teile[0]) or (teile[1] if teile[0] == "pruefen" else teile[-1])


class Gesperrt(Exception):
    pass


@contextmanager
def sperre():
    """flock: wird vom Kern auch bei Absturz freigegeben."""
    konfig.daten().mkdir(parents=True, exist_ok=True)
    with open(konfig.daten() / "lauf.lock", "a+") as f:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise Gesperrt("Es läuft bereits ein Recherchelauf.") from None
        f.seek(0)
        f.truncate()
        f.write(str(os.getpid()))
        f.flush()
        yield


def laeuft() -> bool:
    try:
        with sperre():
            return False
    except Gesperrt:
        return True


def datenbank() -> DB:
    return DB(konfig.daten() / "forschung.db")


def fehlerprotokoll(lauf, schluessel, text):
    konfig.daten().mkdir(parents=True, exist_ok=True)
    with open(konfig.daten() / "fehler.log", "a", encoding="utf-8") as f:
        f.write(f"{jetzt()}\tlauf={lauf}\t{schluessel}\t{text}\n")


def protokolliere(bereich, quelle, anfrage, treffer, grund=""):
    f = konfig.suchprotokoll()
    f.parent.mkdir(parents=True, exist_ok=True)
    neu = not f.exists()
    with open(f, "a", encoding="utf-8", newline="") as h:
        fcntl.flock(h, fcntl.LOCK_EX)
        w = csv.writer(h, delimiter=";", lineterminator="\n")
        if neu:
            w.writerow(["bereich", "datenbank", "anfrage", "datum", "treffer", "ausgeschlossen_grund"])
        w.writerow([bereich, quelle, anfrage, date.today().isoformat(), treffer, grund])


def vorfiltern(s: dict, bereich: dict) -> tuple[str, str, int]:
    """Deterministischer Vorfilter; keine fachliche Bewertung."""
    titel, kurz = s["titel"].lower(), (s["kurz"] or "").lower()
    text = titel + " " + kurz
    if quellen.RETRAKTION in s["flags"]:
        return "verworfen", "zurückgezogen", 0
    punkte = sum(w in text for w in NORMWOERTER)
    if not konfig.passt(text, bereich["muss"]):
        return "verworfen", "Suchbegriffe nicht in Titel/Kurzfassung", punkte
    if punkte == 0 and bereich["id"] not in OHNE_NORMZWANG:
        if not kurz:
            return "kandidat", "ohne Kurzfassung", 0
        return "verworfen", "kein Norm-/Messgütebezug in Titel/Kurzfassung", 0
    return "kandidat", "", punkte


class Lauf:
    def __init__(self, modus: str, filter_: list[str] | None = None, treffer_max: int | None = None):
        self.treffer_max = treffer_max      # Probe: begrenzt Treffer, schreibt kein Zeitfenster fort
        self.k = konfig.quellen()
        self.allg = self.k["allgemein"]
        self.modus = modus
        self.filter = ",".join(sorted(filter_)) if filter_ else ""
        if treffer_max:
            self.filter += f";treffer={treffer_max}"      # nachholen übernimmt die Begrenzung
        alle = konfig.bereiche()
        unbekannt = set(filter_ or []) - {b["id"] for b in alle}
        if unbekannt:
            raise SystemExit(f"Unbekannte Bereiche: {', '.join(sorted(unbekannt))}")
        self.bereiche = [b for b in alle if not filter_ or b["id"] in filter_]
        self.netzfehler: dict[str, int] = {}

    # ------------------------------------------------------------ Lauf anlegen / fortsetzen
    def _oeffnen(self):
        grenze = (datetime.now().astimezone() - timedelta(days=self.allg["kurs_eines_laufs_verwerfen_tage"])).isoformat()
        offen = self.db.q("SELECT * FROM lauf WHERE status!='fertig' AND status!='verworfen' ORDER BY id DESC")
        for r in offen:
            if r["modus"] == self.modus and r["filter"] == self.filter and r["beginn"] > grenze:
                self.db.x("UPDATE lauf SET status='laeuft' WHERE id=?", r["id"])
                print(f"Setze Lauf {r['id']} fort (Beginn {r['beginn']}).")
                return r["id"], r["bis"], r["beginn"]
        for r in offen:
            if r["filter"] == self.filter:
                self.db.x("UPDATE lauf SET status='verworfen' WHERE id=?", r["id"])
        beginn, bis = jetzt(), date.today().isoformat()
        nr = self.db.x("INSERT INTO lauf(modus,filter,beginn,status,bis) VALUES(?,?,?,'laeuft',?)",
                       self.modus, self.filter, beginn, bis).lastrowid
        return nr, bis, beginn

    def _von(self, schluessel: str) -> str | None:
        if self.modus == "vollstaendig":
            return None
        r = self.db.q("SELECT bis FROM erfolg WHERE schluessel=?", schluessel)
        if r:
            return (date.fromisoformat(r[0][0]) - timedelta(days=self.allg["ueberlappung_tage"])).isoformat()
        return (date.fromisoformat(self.bis) - timedelta(days=self.allg["erstlauf_tage"])).isoformat()

    # ------------------------------------------------------------ Aufgabe mit Zwischenstand
    def aufgabe(self, schluessel: str, quelle: str, tun) -> bool:
        self.gesehen.add(schluessel)
        r = self.db.q("SELECT status FROM aufgabe WHERE lauf=? AND schluessel=?", self.nr, schluessel)
        if r and r[0][0] == "ok":
            self.uebersprungen += 1
            return True
        if self.netzfehler.get(quelle, 0) >= self.allg["abbruch_nach_netzfehlern"]:
            self._merke(schluessel, "zurueckgestellt", fehler="Quelle nicht erreichbar bzw. Kontingent erschöpft")
            return False
        try:
            treffer, geholt, neu = tun()
        except KontingentFehler as e:
            self.netzfehler[quelle] = 10**6
            self._fehler(schluessel, "fehler", e)
        except NetzFehler as e:
            self.netzfehler[quelle] = self.netzfehler.get(quelle, 0) + 1
            self._fehler(schluessel, "fehler", e)
        except (AnfrageFehler, ValueError, KeyError, TypeError, ET.ParseError) as e:
            self._fehler(schluessel, "fehler_anfrage", e)
        else:
            self.netzfehler[quelle] = 0
            self._merke(schluessel, "ok", treffer, geholt, neu)
            self.db.c.commit()
            pause = float(os.environ.get("KYDON_TESTPAUSE", "0"))   # nur für die Unterbrechungsprobe
            if pause:
                time.sleep(pause)
            return True
        return False

    def _merke(self, schluessel, status, treffer=None, geholt=None, neu=None, fehler=None):
        self.db.x("""INSERT INTO aufgabe(lauf,schluessel,status,versuche,treffer,geholt,neu,fehler,zeit)
            VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(lauf,schluessel) DO UPDATE SET status=excluded.status,
            versuche=versuche+excluded.versuche, treffer=excluded.treffer, geholt=excluded.geholt,
            neu=excluded.neu, fehler=excluded.fehler, zeit=excluded.zeit""",
                  self.nr, schluessel, status, 0 if status == "zurueckgestellt" else 1, treffer, geholt, neu, fehler, jetzt())

    def _fehler(self, schluessel, status, e):
        self.db.c.rollback()
        self._merke(schluessel, status, fehler=str(e)[:500])
        fehlerprotokoll(self.nr, schluessel, f"{type(e).__name__}: {e}")

    # ------------------------------------------------------------ 1. Bekannte Quellen prüfen
    def quellen_pruefen(self):
        self.ueberwacht = bestand.ueberwachte_quellen()
        offene = [r[0] for r in self.db.q("""SELECT DISTINCT p.doi FROM pub p JOIN warteschlange w ON w.bezug='pub:'||p.id
                  WHERE w.status='offen' AND p.doi IS NOT NULL ORDER BY p.doi LIMIT 2000""")]
        dois = sorted({v["doi"] for v in self.ueberwacht.values() if v["doi"]})
        pmids = sorted({v["pmid"] for v in self.ueberwacht.values() if v["pmid"]})
        extra = sorted(set(offene) - set(dois))
        plan = [("crossref", quellen.pruefe_crossref, dois + extra, 20),
                ("europepmc", quellen.pruefe_europepmc, dois, 20),
                ("pubmed", quellen.pruefe_pubmed, pmids, 50)]
        for name, funktion, liste, block in plan:
            k = self.k["quelle"][name]
            if not k["aktiv"]:
                continue
            for i in range(0, len(liste), block):
                teil = liste[i:i + block]
                schluessel = f"pruefen|{name}|{hashlib.sha256(','.join(teil).encode()).hexdigest()[:10]}"

                def tun(teil=teil, funktion=funktion, k=k):
                    saetze = funktion(self.netz, k, teil)
                    for s in saetze:
                        self.db.vergleiche_stand(self.nr, s)
                        self._bibliografie(s)
                    return len(teil), len(saetze), 0

                self.aufgabe(schluessel, name, tun)
        self._kategorie_c()

    def _bibliografie(self, s):
        if s["quelle"] == "europepmc" and s["doi"] and (s["pmid"] or s["pmcid"]):
            self.biblio.setdefault(s["doi"], {n: s[n] for n in ("pmid", "pmcid")})

    def _kategorie_c(self):
        kritisch = {}
        for k, v in self.ueberwacht.items():
            if bestand.nur_beobachtet(v):
                # Nicht geprüft und in keiner Referenz verwendet: Hinweis, weder kritisch noch Sperre.
                f = self.db.flags(v["doi"] or k)
                if f:
                    self.db.einreihen("beobachtet_hinweis", k if k.startswith("pmid:") else "doi:" + k,
                                      bestand.BEOBACHTET, 1 if f & {quellen.RETRAKTION, quellen.BEDENKEN} else 2, self.nr)
                continue
            doi = v["doi"]
            if not doi:
                continue
            f = self.db.flags(doi)
            if quellen.KORRIGIERT in f:
                self.db.einreihen("korrektur_pruefen_B", "doi:" + doi, "bestand", 1, self.nr)
            if f & {quellen.RETRAKTION, quellen.BEDENKEN}:
                kritisch[doi] = v
        for doi, v in kritisch.items():
            self.db.einreihen("kritisch_C", "doi:" + doi, "bestand", 0, self.nr)
            melden.melde("kritisch", f"KYDON: Quelle {doi} zurückgezogen oder mit Bedenken versehen "
                                     f"(verwendet in: {', '.join(sorted(v['verwendet_in']))}).")
        if kritisch:
            m = fassung.sperren(set(kritisch), "Retraktion/Expression of Concern")
            if m:
                melden.melde("kritisch", f"KYDON: Referenzen gesperrt in {m['version']}.")

    # ------------------------------------------------------------ 2. Suchen
    def _aufnehmen(self, saetze, bereich) -> int:
        neu = 0
        for s in saetze:
            if not s["titel"]:
                continue
            pid, ist_neu = self.db.aufnehmen(s, self.nr)
            neu += ist_neu
            status, grund, punkte = vorfiltern(s, bereich)
            alt = self.db.c.execute("SELECT status,punkte FROM zuordnung WHERE pub=? AND bereich=?", (pid, bereich["id"])).fetchone()
            if alt is None:
                self.db.c.execute("INSERT INTO zuordnung VALUES(?,?,?,?,?,?)", (pid, bereich["id"], status, grund, punkte, self.nr))
            elif status == "kandidat" and alt["status"] != "kandidat":
                # Eine zweite Quelle liefert die fehlende Kurzfassung.
                self.db.c.execute("UPDATE zuordnung SET status=?,grund=?,punkte=? WHERE pub=? AND bereich=?",
                                  (status, grund, punkte, pid, bereich["id"]))
            if status == "verworfen" and grund == "zurückgezogen":
                self.db.c.execute("UPDATE zuordnung SET status=?,grund=? WHERE pub=?", (status, grund, pid))
        return neu

    def suchen(self):
        oa_rest = self.k["quelle"]["openalex"]["max_suchen_je_lauf"]
        for b in self.bereiche:
            for name, suche in quellen.SUCHE.items():
                k = self.k["quelle"][name]
                art = "hand" if b["hand"] else "auto"
                grenze = k["treffer_voll" if self.modus == "vollstaendig" else "treffer"][art]
                if not k["aktiv"] or not grenze:
                    continue
                if self.treffer_max:
                    grenze = min(grenze, self.treffer_max)
                if name == "openalex":
                    if oa_rest <= 0:
                        continue
                    oa_rest -= 1
                schluessel = f"suche|{b['id']}|{name}"
                anfrage = quellen.abfrage(name, b)
                von = self._von(schluessel)

                def tun(b=b, name=name, suche=suche, k=k, grenze=grenze, anfrage=anfrage, von=von, schluessel=schluessel):
                    saetze, gesamt = suche(self.netz, k, anfrage, von, self.bis, grenze)
                    neu = self._aufnehmen(saetze, b)
                    if not self.treffer_max:
                        self.db.c.execute("INSERT OR REPLACE INTO erfolg VALUES(?,?)", (schluessel, self.bis))
                    gekuerzt = f"nur {len(saetze)} von {gesamt} geholt" if gesamt > len(saetze) else ""
                    protokolliere(b["id"], name, f"{anfrage} [{von or 'alle'}..{self.bis}]", gesamt, gekuerzt)
                    return gesamt, len(saetze), neu

                if not self.aufgabe(schluessel, name, tun):
                    r = self.db.q("SELECT status,fehler FROM aufgabe WHERE lauf=? AND schluessel=?", self.nr, schluessel)[0]
                    protokolliere(b["id"], name, anfrage, "", f"{r['status']}: {r['fehler']}")

    # ------------------------------------------------------------ 2b. Datenarchive
    def _gesperrt_merken(self, quelle: str, tun):
        """403/429 eines Archivs: nicht weiter anklopfen; der Rest dieses Archivs wird zurückgestellt."""
        try:
            return tun()
        except AnfrageFehler as e:
            if e.code in archive.GESPERRT:
                self.netzfehler[quelle] = 10**6
            raise

    def daten_beobachten(self):
        liste, probleme = archive.beobachtete()
        self.datenprobleme = probleme
        for key, e in sorted(liste.items()):
            art = e["art"]
            if not self.k["quelle"].get(art, {}).get("aktiv"):
                continue

            def tun(key=key, e=e, art=art):
                stand = archive.abfragen(self.netz, art, e["id"])
                for aenderung in self.db.datenstand(self.nr, key, e["id"], stand):
                    if aenderung != "datum_geaendert":
                        self.db.einreihen("datensatz_pruefen", key, "datenarchive",
                                          1 if aenderung in ("entfernt", "lizenz_geaendert") else 2, self.nr)
                return 1, 1, 0

            self.aufgabe(f"daten|{key}|{art}", art, lambda t=tun, a=art: self._gesperrt_merken(a, t))

    def daten_suchen(self):
        k = self.k["quelle"].get("datacite", {})
        if not k.get("aktiv"):
            return
        bekannt = set(archive.beobachtete()[0])
        for b in self.bereiche:
            schluessel = f"datensuche|{b['id']}|datacite"
            von = self._von(schluessel)
            grenze = k["treffer_voll" if self.modus == "vollstaendig" else "treffer"]
            if self.treffer_max:
                grenze = min(grenze, self.treffer_max)

            def tun(b=b, schluessel=schluessel, von=von, grenze=grenze):
                funde, gesamt = archive.suche(self.netz, k, b, von, self.bis, grenze)
                neu = 0
                for f in funde:
                    if any(archive.schluessel(*x) in bekannt for x in archive.kennungen(f["doi"])):
                        continue
                    klasse = archive.lizenz_klasse(f["lizenz"])
                    # Titel nur von freien Kandidaten ablegen; alle anderen werden nur gezählt.
                    neu += self.db.c.execute("INSERT OR IGNORE INTO datenfund VALUES(?,?,?,?,?,?)",
                                             (f["doi"], f["titel"] if klasse == "frei" else None, f["lizenz"],
                                              klasse, b["id"], self.nr)).rowcount
                if not self.treffer_max:
                    self.db.c.execute("INSERT OR REPLACE INTO erfolg VALUES(?,?)", (schluessel, self.bis))
                protokolliere(b["id"], "datacite", f"Datensätze [{von or 'alle'}..{self.bis}]", gesamt)
                return gesamt, len(funde), neu

            self.aufgabe(schluessel, "datacite", lambda t=tun: self._gesperrt_merken("datacite", t))

    # ------------------------------------------------------------ 3. Vierteljährliche Zusätze
    def vollpruefung(self):
        basis_dois = sorted({quellen.doi_norm(e["quelle"].get("doi")) for e in bestand.basis()} - {None})
        ids = {b["id"] for b in self.bereiche}
        je_test = {s: b for b in self.bereiche for s in b.get("tests", [])}
        for e in bestand.basis():
            doi, b = quellen.doi_norm(e["quelle"].get("doi")), je_test.get(e["testSlug"])
            if doi not in basis_dois or not b or b["id"] not in ids:
                continue
            basis_dois.remove(doi)
            for art, funktion, q in (("zitationen", lambda d: quellen.zitationen_openalex(self.netz, self.k["quelle"]["openalex"], d, None), "openalex"),
                                     ("literaturliste", lambda d: quellen.literaturliste_crossref(self.netz, self.k["quelle"]["crossref"], d), "crossref")):
                def tun(doi=doi, b=b, funktion=funktion, art=art, q=q):
                    saetze, gesamt = funktion(doi)
                    neu = self._aufnehmen(saetze, b)
                    protokolliere(b["id"], q, f"{art} {doi}", gesamt)
                    return gesamt, len(saetze), neu

                self.aufgabe(f"{art}|{doi}", q, tun)
        # Folgearbeiten auch zu beobachteten Quellen der Zweitrecherche, sofern ein Test zugeordnet ist.
        for e in konfig.beobachtet()["publikationen"]:
            doi = e.get("doi")
            b = next((je_test[t] for t in e.get("tests", []) if t in je_test), None)
            if not doi or not b or b["id"] not in ids:
                continue

            def tun(doi=doi, b=b):
                saetze, gesamt = quellen.zitationen_openalex(self.netz, self.k["quelle"]["openalex"], doi, None)
                neu = self._aufnehmen(saetze, b)
                protokolliere(b["id"], "openalex", f"zitationen {doi}", gesamt)
                return gesamt, len(saetze), neu

            self.aufgabe(f"zitationen|{doi}", "openalex", tun)
        self.aufgabe("werkzeuge|pypi", "pypi", self._werkzeuge)
        for art in ("suchstrategien_pruefen", "forschungsluecken_bewerten", "bewertungsmethoden_pruefen"):
            self.db.einreihen(art, f"quartal:{self.bis[:7]}", "alle", 2, self.nr)

    def _werkzeuge(self):
        from importlib import metadata
        stand = {}
        for p in ("pydantic", "pyalex", "biopython", "habanero", "pdfplumber"):
            neueste = self.netz.json(f"https://pypi.org/pypi/{p}/json", {})["info"]["version"]
            try:
                stand[p] = {"installiert": metadata.version(p), "neueste": neueste}
            except metadata.PackageNotFoundError:
                stand[p] = {"installiert": None, "neueste": neueste}
        (konfig.daten() / "werkzeuge.json").write_text(json.dumps(stand, indent=1))
        return len(stand), len(stand), 0

    # ------------------------------------------------------------ 4. Auswertung
    def bibliografie_ergaenzen(self):
        """Kategorie A: fehlende PMID/PMCID der Referenzbasis aus Europe PMC (per DOI bestätigt)."""
        f = fassung.sicherstellen()
        neu, geaendert = [], 0
        for e in f["referenzen"]:
            info = self.biblio.get(quellen.doi_norm(e["quelle"].get("doi"))) or {}
            q = dict(e["quelle"])
            for n in ("pmid", "pmcid"):
                if not q.get(n) and info.get(n):
                    q[n] = info[n]
                    geaendert += 1
            neu.append({**e, "quelle": q})
        if not geaendert:
            return
        ergebnis = referenzbasis_pruefen(neu)
        if ergebnis["status"] == "bestanden":
            fassung.schreibe(neu, f["sperrliste"], f"{geaendert} bibliografische Ergänzungen (Kategorie A)",
                             {"pruefergebnisse": ergebnis})
        else:
            self.db.einreihen("biblio_pruefen", f"lauf:{self.nr}", "bestand", 1, self.nr)

    def einreihen(self):
        hand = {b["id"] for b in self.bereiche if b["hand"]}
        for r in self.db.q("SELECT z.*, p.doi FROM zuordnung z JOIN pub p ON p.id=z.pub WHERE z.lauf=? AND z.status='kandidat'", self.nr):
            prio = 1 if r["punkte"] >= 3 else 2 if r["bereich"] in hand else 3
            self.db.einreihen("screening", f"pub:{r['pub']}", r["bereich"], prio, self.nr)
        schlange = konfig.daten() / "warteschlange"
        schlange.mkdir(exist_ok=True)
        with open(schlange / "offen.jsonl", "w", encoding="utf-8") as f:
            for r in self.db.q("""SELECT w.id,w.art,w.bereich,w.prioritaet,w.bezug,p.titel,p.doi,p.pmid,p.pmcid,p.jahr,p.lizenz
                    FROM warteschlange w LEFT JOIN pub p ON w.bezug='pub:'||p.id WHERE w.status='offen' ORDER BY w.prioritaet,w.id"""):
                f.write(json.dumps(dict(r), ensure_ascii=False) + "\n")

    def _abschluss(self) -> tuple[int, str]:
        # Prüfpakete ändern sich mit dem Bestand: Reste früherer Zuschnitte sind durch die neuen ersetzt.
        for r in self.db.q("SELECT schluessel FROM aufgabe WHERE lauf=? AND status!='ok'", self.nr):
            if r[0] not in self.gesehen:
                self.db.x("DELETE FROM aufgabe WHERE lauf=? AND schluessel=?", self.nr, r[0])
        offen = self.db.q("SELECT schluessel, versuche FROM aufgabe WHERE lauf=? AND status!='ok'", self.nr)
        if not offen:
            return 0, "fertig"
        optional = {n for n, k in self.k["quelle"].items() if k.get("optional")}
        nur_optional = all(quelle_der_aufgabe(r["schluessel"]) in optional for r in offen)
        aufgegeben = nur_optional and max(r["versuche"] for r in offen) >= 3
        return len(offen), "fertig" if aufgegeben else "unvollstaendig"

    def ausfuehren(self) -> int:
        with sperre():
            self.db = datenbank()
            self.nr, self.bis, beginn = self._oeffnen()
            frisch = datetime.fromisoformat(beginn).timestamp()
            self.netz = Netz(konfig.cache(), self.k, frisch_seit=frisch)
            self.biblio, self.uebersprungen, self.gesehen = {}, 0, set()

            def abbruch(signum, _):
                self.db.c.rollback()
                self.db.x("UPDATE lauf SET status='unterbrochen' WHERE id=?", self.nr)
                raise SystemExit(75)

            signal.signal(signal.SIGTERM, abbruch)
            signal.signal(signal.SIGINT, abbruch)
            fassung.sicherstellen()
            self.quellen_pruefen()
            self.suchen()
            self.daten_beobachten()
            self.daten_suchen()
            if self.modus == "vollstaendig":
                self.vollpruefung()
            self.bibliografie_ergaenzen()
            self.einreihen()
            befunde = pruefung.pruefe_liste(bestand.recherche(), self.db)
            (konfig.daten() / "validierung.json").write_text(json.dumps(befunde, ensure_ascii=False, indent=1), encoding="utf-8")
            offen, status = self._abschluss()
            self.db.x("UPDATE lauf SET status=?, ende=? WHERE id=?", status, jetzt(), self.nr)
            pfad = bericht.erzeugen(self.db, self.nr, befunde, self.datenprobleme)
            self.db.x("UPDATE lauf SET bericht=? WHERE id=?", str(pfad), self.nr)
            text = f"KYDON Wissenschaftsupdate: Lauf {self.nr} {status}, Bericht {pfad.name}."
            if offen:
                text += f" {offen} Abfragen {'ausgelassen' if status == 'fertig' else 'offen'}."
            melden.melde("bericht" if status == "fertig" else "fehler", text)
            print(f"Lauf {self.nr}: {status}; Netzabrufe {self.netz.abrufe}, Cache {self.netz.aus_cache}, "
                  f"übersprungene Aufgaben {self.uebersprungen}, offene {offen}\nBericht: {pfad}")
            return 0 if status == "fertig" else 75


def node_pfad() -> str | None:
    for p in (os.environ.get("KYDON_NODE"), shutil.which("node")):
        if p:
            return p
    for p in sorted(konfig.PRIVAT.parent.parent.glob("werk/**/bin/node")):
        return str(p)
    return None


def referenzbasis_pruefen(eintraege: list) -> dict:
    """Vollständige Schemavalidierung mit der Prüfung des Produkts (check.ts)."""
    node, check = node_pfad(), konfig.repo() / "src" / "data" / "referenceBase" / "check.ts"
    if not node or not check.exists():
        return {"status": "nicht ausgeführt", "grund": "node oder check.ts fehlt"}
    skript = ("import {pruefeReferenzbasis} from %s; let s=''; for await (const c of process.stdin) s+=c;"
              "console.log(JSON.stringify(pruefeReferenzbasis(JSON.parse(s))))") % json.dumps(check.as_uri())
    try:
        r = subprocess.run([node, "--input-type=module", "-e", skript], cwd=konfig.repo(), capture_output=True, text=True,
                           timeout=120, input=json.dumps({"version": "lauf", "eintraege": eintraege, "fundstellen": []}))
        fehler = json.loads(r.stdout)
    except (OSError, subprocess.SubprocessError, json.JSONDecodeError) as e:
        return {"status": "nicht ausgeführt", "grund": str(e)[:200]}
    return {"status": "bestanden" if not fehler else "nicht bestanden", "eintraege": len(eintraege), "fehler": fehler[:20]}
