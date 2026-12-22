"""Literaturdatenbank (SQLite): Publikationen mit DOI-/PMID-Dedupe, Läufe, Zwischenstände."""
from __future__ import annotations

import json
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS pub(id INTEGER PRIMARY KEY, titel TEXT, doi TEXT, pmid TEXT, pmcid TEXT,
  jahr INTEGER, journal TEXT, kurz TEXT, lizenz TEXT, quellen TEXT, erstmals_lauf INTEGER, erstmals TEXT);
CREATE TABLE IF NOT EXISTS kennung(k TEXT PRIMARY KEY, pub INTEGER);
CREATE TABLE IF NOT EXISTS zuordnung(pub INTEGER, bereich TEXT, status TEXT, grund TEXT, punkte INTEGER,
  lauf INTEGER, PRIMARY KEY(pub, bereich));
CREATE TABLE IF NOT EXISTS lauf(id INTEGER PRIMARY KEY, modus TEXT, filter TEXT, beginn TEXT, ende TEXT,
  status TEXT, bis TEXT, kennzahlen TEXT, bericht TEXT);
CREATE TABLE IF NOT EXISTS aufgabe(lauf INTEGER, schluessel TEXT, status TEXT, versuche INTEGER DEFAULT 0,
  treffer INTEGER, geholt INTEGER, neu INTEGER, fehler TEXT, zeit TEXT, PRIMARY KEY(lauf, schluessel));
CREATE TABLE IF NOT EXISTS erfolg(schluessel TEXT PRIMARY KEY, bis TEXT);
CREATE TABLE IF NOT EXISTS pruefstand(doi TEXT, quelle TEXT, stand TEXT, PRIMARY KEY(doi, quelle));
CREATE TABLE IF NOT EXISTS aenderung(id INTEGER PRIMARY KEY, lauf INTEGER, doi TEXT, quelle TEXT,
  art TEXT, alt TEXT, neu TEXT, zeit TEXT);
CREATE TABLE IF NOT EXISTS warteschlange(id INTEGER PRIMARY KEY, art TEXT, bezug TEXT, bereich TEXT,
  prioritaet INTEGER, status TEXT DEFAULT 'offen', lauf INTEGER, erstellt TEXT, UNIQUE(art, bezug, bereich));
CREATE TABLE IF NOT EXISTS datensatz(schluessel TEXT PRIMARY KEY, stand TEXT, geprueft TEXT);
CREATE TABLE IF NOT EXISTS datenaenderung(id INTEGER PRIMARY KEY, lauf INTEGER, schluessel TEXT, art TEXT,
  alt TEXT, neu TEXT, zeit TEXT, UNIQUE(lauf, schluessel, art));
CREATE TABLE IF NOT EXISTS datenfund(doi TEXT PRIMARY KEY, titel TEXT, lizenz TEXT, klasse TEXT, bereich TEXT,
  lauf INTEGER);
"""


def jetzt() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def titelschluessel(titel: str, jahr) -> str | None:
    t = re.sub(r"[^a-z0-9]", "", titel.lower())
    return f"titel:{t}:{jahr}" if len(t) > 25 and jahr else None


class DB:
    def __init__(self, pfad: Path):
        pfad.parent.mkdir(parents=True, exist_ok=True)
        self.c = sqlite3.connect(pfad, timeout=30)
        self.c.row_factory = sqlite3.Row
        self.c.executescript(SCHEMA)

    def q(self, sql, *p):
        return self.c.execute(sql, p).fetchall()

    def x(self, sql, *p):
        cur = self.c.execute(sql, p)
        self.c.commit()
        return cur

    def aufnehmen(self, s: dict, lauf: int) -> tuple[int, bool]:
        """Fügt einen Satz ein oder führt ihn mit vorhandenen zusammen. Rückgabe (id, neu)."""
        eigene = [f"{n}:{s[n]}" for n in ("doi", "pmid", "pmcid") if s.get(n)]
        treffer = []
        for k in eigene:
            r = self.c.execute("SELECT pub FROM kennung WHERE k=?", (k,)).fetchone()
            if r and r[0] not in treffer:
                treffer.append(r[0])
        tk = titelschluessel(s["titel"], s["jahr"])
        if not treffer and tk:
            r = self.c.execute("SELECT p.id, p.doi FROM kennung k JOIN pub p ON p.id=k.pub WHERE k.k=?", (tk,)).fetchone()
            # Gleicher Titel, aber zwei verschiedene DOI = zwei Werke (z. B. Vorabdruck).
            if r and not (s["doi"] and r["doi"] and r["doi"] != s["doi"]):
                treffer.append(r["id"])
        neu = not treffer
        if neu:
            pid = self.c.execute("INSERT INTO pub(titel,quellen,erstmals_lauf,erstmals) VALUES(?,?,?,?)",
                                 (s["titel"], "", lauf, jetzt())).lastrowid
        else:
            pid = min(treffer)
            for weg in set(treffer) - {pid}:
                self._verschmelzen(weg, pid)
        alt = self.c.execute("SELECT * FROM pub WHERE id=?", (pid,)).fetchone()
        werte = {n: alt[n] or s.get(n) for n in ("titel", "doi", "pmid", "pmcid", "jahr", "journal", "kurz", "lizenz")}
        quellen = sorted(set(filter(None, (alt["quellen"] or "").split(","))) | {s["quelle"]})
        self.c.execute("UPDATE pub SET titel=?,doi=?,pmid=?,pmcid=?,jahr=?,journal=?,kurz=?,lizenz=?,quellen=? WHERE id=?",
                       (*werte.values(), ",".join(quellen), pid))
        for k in eigene + ([tk] if tk else []):
            self.c.execute("INSERT OR IGNORE INTO kennung VALUES(?,?)", (k, pid))
        return pid, neu

    def _verschmelzen(self, weg: int, ziel: int):
        a = self.c.execute("SELECT * FROM pub WHERE id=?", (weg,)).fetchone()
        for n in ("doi", "pmid", "pmcid", "jahr", "journal", "kurz", "lizenz"):
            if a[n]:
                self.c.execute(f"UPDATE pub SET {n}=COALESCE({n},?) WHERE id=?", (a[n], ziel))
        self.c.execute("UPDATE kennung SET pub=? WHERE pub=?", (ziel, weg))
        self.c.execute("UPDATE OR IGNORE zuordnung SET pub=? WHERE pub=?", (ziel, weg))
        self.c.execute("DELETE FROM zuordnung WHERE pub=?", (weg,))
        self.c.execute("DELETE FROM pub WHERE id=?", (weg,))

    def vergleiche_stand(self, lauf: int, s: dict) -> list[dict]:
        """Erkennt geänderte Publikationen je Prüfquelle (Titel, Journal, Jahr, Lizenz, Hinweise)."""
        doi = s["doi"] or (f"pmid:{s['pmid']}" if s.get("pmid") else None)
        if not doi:
            return []
        stand = {n: s[n] for n in ("titel", "journal", "jahr", "lizenz", "flags", "meldungen")}
        r = self.c.execute("SELECT stand FROM pruefstand WHERE doi=? AND quelle=?", (doi, s["quelle"])).fetchone()
        gefunden = []
        if r is None:
            if s["flags"]:
                gefunden.append(("erstbefund_hinweis", None, s["flags"]))
        else:
            alt = json.loads(r[0])
            gefunden += [(n, alt.get(n), v) for n, v in stand.items() if alt.get(n) != v]
        for art, a, n in gefunden:
            self.c.execute("INSERT INTO aenderung(lauf,doi,quelle,art,alt,neu,zeit) VALUES(?,?,?,?,?,?,?)",
                           (lauf, doi, s["quelle"], art, json.dumps(a), json.dumps(n), jetzt()))
        self.c.execute("INSERT OR REPLACE INTO pruefstand VALUES(?,?,?)", (doi, s["quelle"], json.dumps(stand)))
        self.c.commit()
        return [{"doi": doi, "quelle": s["quelle"], "art": a, "alt": x, "neu": y} for a, x, y in gefunden]

    def flags(self, doi: str) -> set[str]:
        return {f for r in self.q("SELECT stand FROM pruefstand WHERE doi=?", doi) for f in json.loads(r[0])["flags"]}

    def datenstand(self, lauf: int, schluessel: str, kennung: str, neu: dict) -> list[str]:
        """Vergleicht mit dem letzten Stand und protokolliert Änderungen. Rückgabe: Änderungsarten."""
        from .archive import unterschiede
        r = self.c.execute("SELECT stand FROM datensatz WHERE schluessel=?", (schluessel,)).fetchone()
        alt = json.loads(r[0]) if r else None
        if neu["status"] == "entfernt" and alt:
            neu = {**alt, "status": "entfernt"}
        aus = unterschiede(alt, neu, kennung)
        for art, a, n in aus:
            self.c.execute("INSERT OR IGNORE INTO datenaenderung(lauf,schluessel,art,alt,neu,zeit) VALUES(?,?,?,?,?,?)",
                           (lauf, schluessel, art, a, n, jetzt()))
        self.c.execute("INSERT OR REPLACE INTO datensatz VALUES(?,?,?)", (schluessel, json.dumps(neu), jetzt()))
        return [a for a, _, _ in aus]

    def einreihen(self, art, bezug, bereich, prio, lauf) -> bool:
        cur = self.x("INSERT OR IGNORE INTO warteschlange(art,bezug,bereich,prioritaet,lauf,erstellt) VALUES(?,?,?,?,?,?)",
                     art, bezug, bereich, prio, lauf, jetzt())
        return cur.rowcount == 1
