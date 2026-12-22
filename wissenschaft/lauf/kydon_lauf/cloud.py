"""Ablauf in frischen Cloud-Sitzungen (Anleitung: wissenschaft/CLOUD-LAUF.md).

Jede Sitzung beginnt ohne Daten. Deshalb liegen Zustand, Sperre und Berichte auf einem Arbeitszweig:
wissenschaft/zustand/LAUF.json (wer arbeitet an welchem Monat), zustand/forschung.db.gz (Datenbank ohne
Kurzfassungen), zustand/fassungen/ und berichte/JJJJ-MM/. Die Sperre gegen Doppelausführung ist der
Push ohne --force: Von zwei Sitzungen gewinnt nur eine.

Befehle: termin | beginnen [--manuell] | sichern [--phase ki] | abschliessen
Rückgabe: 0 weiter, 3 nicht fällig bzw. schon erledigt, 5 andere Sitzung aktiv, 1 Fehler.
"""
from __future__ import annotations

import argparse
import gzip
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from . import __main__ as haupt
from . import konfig, pruefung

BERLIN = ZoneInfo("Europe/Berlin")
ERSTER_LAUF = date(2027, 1, 3)
ZWEIG = "cloud/wissenschaft-laeufe"
CODEZWEIG = "cloud/integration"
VERWAIST_NACH = timedelta(hours=6)
# Nur hier wird committet bzw. darf sich während eines Laufs nichts ändern.
EIGENE_PFADE = ("wissenschaft/zustand", "wissenschaft/berichte")
PRODUKTPFADE = ("src", "supabase", "public", "landing")
KATALOG = "wissenschaft/lauf/config/katalog.json"


class Abbruch(Exception):
    def __init__(self, text: str, code: int = 1):
        super().__init__(text)
        self.code = code


# ---------------------------------------------------------------- Termin
def erster_sonntag(jahr: int, monat: int) -> date:
    erster = date(jahr, monat, 1)
    return erster + timedelta(days=(6 - erster.weekday()) % 7)


def faelligkeit(jetzt: datetime, fertige: set[str]) -> tuple[str | None, str, str]:
    """(«regulaer» | «nachholen» | None, Monat JJJJ-MM, Begründung). Regulär nur am ersten Sonntag ab 02:00
    Europe/Berlin; danach nur, wenn der Lauf dieses Monats noch fehlt (Auftrag §1: verpasste Läufe nachholen)."""
    t = jetzt.astimezone(BERLIN)
    monat = f"{t:%Y-%m}"
    s = erster_sonntag(t.year, t.month)
    termin = datetime(s.year, s.month, s.day, 2, tzinfo=BERLIN)
    if t.date() < ERSTER_LAUF:
        return None, monat, f"vor dem ersten regulären Lauf am {ERSTER_LAUF:%d.%m.%Y}"
    if monat in fertige:
        return None, monat, "Lauf dieses Monats ist schon abgeschlossen"
    if t < termin:
        return None, monat, f"erst ab dem ersten Sonntag, {termin:%d.%m.%Y %H:%M}"
    if t.date() == s:
        return "regulaer", monat, "erster Sonntag im Monat"
    return "nachholen", monat, f"Lauf vom {s:%d.%m.%Y} fehlt oder ist unfertig"


# ---------------------------------------------------------------- Git
def git(*args: str, pruefen: bool = True) -> subprocess.CompletedProcess:
    r = subprocess.run(["git", "-C", str(konfig.repo()), *args], capture_output=True, text=True, env=_umgebung(), timeout=300)
    if pruefen and r.returncode:
        raise Abbruch(f"git {' '.join(args)}: {r.stderr.strip() or r.stdout.strip()}")
    return r


def _adresse() -> str | None:
    """Noreply-Adresse der bisherigen Umbau-Commits; keine Adresse steht in dieser Datei."""
    for ref in ("origin/umbau/integration", "umbau/integration"):
        r = subprocess.run(["git", "-C", str(konfig.repo()), "log", "-1", "--format=%ae", ref], capture_output=True, text=True)
        if not r.returncode and "noreply" in r.stdout:
            return r.stdout.strip()
    return None


def _umgebung() -> dict:
    u = dict(os.environ)
    a = _adresse()
    if a:
        u.update(GIT_AUTHOR_NAME="Claude", GIT_AUTHOR_EMAIL=a, GIT_COMMITTER_NAME="Claude", GIT_COMMITTER_EMAIL=a)
    return u


def _existiert(ref: str) -> bool:
    return git("rev-parse", "--verify", "--quiet", ref, pruefen=False).returncode == 0


def _commit_push(text: str):
    pfade = [p for p in EIGENE_PFADE if (konfig.repo() / p).exists()]
    git("add", "-A", "--", *pfade)
    if git("diff", "--cached", "--quiet", "--", *pfade, pruefen=False).returncode:
        a = _adresse()
        trailer = ["-m", f"Co-Authored-By: Claude Code <{a}>"] if a else []
        git("commit", "-m", text, *trailer, "--", *pfade)
    r = git("push", "origin", f"HEAD:refs/heads/{ZWEIG}", pruefen=False)
    if r.returncode:
        if any(w in r.stderr for w in ("non-fast-forward", "fetch first", "[rejected]", "cannot lock ref")):
            raise Abbruch("Push abgewiesen: Eine andere Sitzung war schneller. Diese Sitzung beenden, nichts erzwingen.", 5)
        raise Abbruch(f"Push fehlgeschlagen: {r.stderr.strip()}")


def _zweig_holen():
    if (konfig.repo() / KATALOG).exists():
        git("checkout", "--", KATALOG, pruefen=False)      # Katalogexport ist jederzeit neu erzeugbar
    # Cloud-Klone können flach sein oder nur einen Zweig kennen.
    if git("rev-parse", "--is-shallow-repository").stdout.strip() == "true":
        git("fetch", "--unshallow", "origin")
    git("fetch", "origin", "+refs/heads/*:refs/remotes/origin/*")
    fern = f"origin/{ZWEIG}"
    if _existiert(ZWEIG):
        git("checkout", ZWEIG)
        if _existiert(fern) and git("merge", "--ff-only", fern, pruefen=False).returncode:
            raise Abbruch(f"Lokaler Zweig {ZWEIG} und {fern} sind auseinandergelaufen; nicht erzwingen, melden.")
    elif _existiert(fern):
        git("checkout", "-b", ZWEIG, fern)
    else:
        git("checkout", "-b", ZWEIG)
    code = f"origin/{CODEZWEIG}"
    if _existiert(code) and git("merge", "--no-edit", code, pruefen=False).returncode:
        git("merge", "--abort", pruefen=False)
        raise Abbruch(f"{code} lässt sich nicht konfliktfrei übernehmen; melden.")


# ---------------------------------------------------------------- Zustand
def _wurzel() -> Path:
    return konfig.repo() / "wissenschaft"


def lies_lauf() -> dict:
    f = _wurzel() / "zustand" / "LAUF.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"fertige_monate": []}


def _schreibe_lauf(d: dict):
    f = _wurzel() / "zustand" / "LAUF.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def _marke() -> Path:
    return konfig.daten() / "sitzung"


def zustand_sichern(nur_abgehakt: bool = False):
    """Datenbank (ohne Kurzfassungen: fremde Texte gehören nicht ins öffentliche Repo), Fassungen,
    Suchprotokoll und Berichte nach wissenschaft/. `nur_abgehakt`: Lebenszeichen in der KI-Phase legen statt
    der ganzen Datenbank nur die erledigten Kennungen ab, damit das Repo nicht bei jedem Schritt wächst."""
    ziel = _wurzel() / "zustand"
    ziel.mkdir(parents=True, exist_ok=True)
    db = konfig.daten() / "forschung.db"
    abgehakt = ziel / "erledigt.json"
    if db.exists() and nur_abgehakt and (ziel / "forschung.db.gz").exists():
        c = sqlite3.connect(db)
        abgehakt.write_text(json.dumps([r[0] for r in c.execute("SELECT id FROM warteschlange WHERE status='erledigt' ORDER BY id")])
                            + "\n", encoding="utf-8")
        c.close()
    elif db.exists():
        abgehakt.unlink(missing_ok=True)
        with tempfile.TemporaryDirectory() as t:
            kopie = Path(t) / "k.db"
            quelle, neu = sqlite3.connect(db), sqlite3.connect(kopie)
            with neu:
                quelle.backup(neu)
            neu.execute("UPDATE pub SET kurz=NULL")
            neu.commit()
            neu.execute("VACUUM")
            neu.close()
            quelle.close()
            (ziel / "forschung.db.gz").write_bytes(gzip.compress(kopie.read_bytes(), mtime=0))
    for quelle_, name in ((konfig.daten() / "fassungen", ziel / "fassungen"), (konfig.daten() / "berichte", _wurzel() / "berichte")):
        if quelle_.exists():
            shutil.copytree(quelle_, name, dirs_exist_ok=True)
    if konfig.suchprotokoll().exists():
        shutil.copyfile(konfig.suchprotokoll(), ziel / "SUCHPROTOKOLL.csv")


def zustand_laden():
    """Stellt Daten aus wissenschaft/zustand/ her. Vorhandene lokale Daten werden ersetzt."""
    ziel, daten = _wurzel() / "zustand", konfig.daten()
    daten.mkdir(parents=True, exist_ok=True)
    gz = ziel / "forschung.db.gz"
    if gz.exists():
        (daten / "forschung.db").write_bytes(gzip.decompress(gz.read_bytes()))
        if (ziel / "erledigt.json").exists():
            c = sqlite3.connect(daten / "forschung.db")
            with c:
                c.executemany("UPDATE warteschlange SET status='erledigt' WHERE id=?",
                              [(i,) for i in json.loads((ziel / "erledigt.json").read_text(encoding="utf-8"))])
            c.close()
    if (ziel / "fassungen").exists():
        shutil.copytree(ziel / "fassungen", daten / "fassungen", dirs_exist_ok=True)
    if (ziel / "SUCHPROTOKOLL.csv").exists():
        konfig.suchprotokoll().parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ziel / "SUCHPROTOKOLL.csv", konfig.suchprotokoll())


# ---------------------------------------------------------------- Schutz vor stiller Übernahme
def schutz_pruefen():
    """Ein Recherchelauf ändert das Produkt nicht und legt keine geschützten Zahlen ab."""
    geaendert = git("status", "--porcelain", "--", *PRODUKTPFADE).stdout.strip()
    if geaendert:
        raise Abbruch("Produktdateien wurden geändert; ein Recherchelauf darf das nicht:\n" + geaendert)
    for f in sorted((_wurzel() / "berichte").rglob("*.json")):
        for e in pruefung.lade_json(f):
            if isinstance(e, dict) and e.get("werte") and not pruefung.lizenz_frei(str(e.get("nutzung", ""))):
                raise Abbruch(f"{f.name}: Eintrag {e.get('id')} enthält Zahlen ohne freie Lizenz; nur Fundstelle ablegen.")


# ---------------------------------------------------------------- Befehle
def beginnen(manuell: bool = False, jetzt: datetime | None = None) -> int:
    jetzt = (jetzt or datetime.now(BERLIN)).astimezone(BERLIN)
    _zweig_holen()
    lauf = lies_lauf()
    art, monat, grund = faelligkeit(jetzt, set(lauf["fertige_monate"]))
    if manuell and not art:
        art, grund = "manuell", "von Hand ausgelöst"
    if not art:
        print(f"Nicht fällig ({monat}): {grund}.")
        return 3
    eigene = _marke().read_text().strip() if _marke().exists() else None
    fortsetzen = lauf.get("monat") == monat and lauf.get("phase") in ("recherche", "ki")
    if lauf.get("phase") in ("recherche", "ki") and lauf.get("sitzung") != eigene:
        alter = jetzt - datetime.fromisoformat(lauf["herzschlag"])
        if alter < VERWAIST_NACH:
            print(f"Eine andere Sitzung arbeitet an {lauf['monat']} (letztes Lebenszeichen vor {alter.seconds // 60} min).")
            return 5
    # Eigene lokale Daten (gleicher Rechner, Abbruch) sind neuer als der gesicherte Stand.
    if lauf.get("sitzung") != eigene or not (konfig.daten() / "forschung.db").exists():
        zustand_laden()
    sitzung = eigene or uuid.uuid4().hex
    konfig.daten().mkdir(parents=True, exist_ok=True)
    _marke().write_text(sitzung)
    phase = lauf["phase"] if fortsetzen else "recherche"
    _schreibe_lauf({**lauf, "monat": monat, "phase": phase, "art": art, "sitzung": sitzung,
                    "herzschlag": jetzt.isoformat(timespec="seconds")})
    _commit_push(f"Wissenschaftslauf {monat}: {'fortgesetzt' if fortsetzen else 'begonnen'}")
    print(f"PHASE {phase} ({monat}, {art}: {grund})")
    return 0


def sichern(phase: str | None = None, fertig: bool = False, jetzt: datetime | None = None) -> int:
    jetzt = (jetzt or datetime.now(BERLIN)).astimezone(BERLIN)
    git("fetch", "origin", f"+refs/heads/{ZWEIG}:refs/remotes/origin/{ZWEIG}")
    fern = json.loads(git("show", f"origin/{ZWEIG}:wissenschaft/zustand/LAUF.json").stdout)
    eigene = _marke().read_text().strip() if _marke().exists() else None
    lauf = lies_lauf()
    if not eigene or fern.get("sitzung") != eigene:
        raise Abbruch("Diese Sitzung hält die Sperre nicht (mehr); nichts gesichert.", 5)
    schutz_pruefen()
    zustand_sichern(nur_abgehakt=phase is None and not fertig and lauf["phase"] == "ki")
    lauf = {**lauf, "herzschlag": jetzt.isoformat(timespec="seconds"), "phase": phase or lauf["phase"]}
    if fertig:
        if not list((_wurzel() / "berichte" / lauf["monat"]).glob("KYDON-Monatsupdate-*.md")):
            raise Abbruch(f"Kein Monatsbericht für {lauf['monat']} vorhanden; nicht als abgeschlossen markiert.")
        jahr, m = map(int, lauf["monat"].split("-"))
        if lauf.get("art") != "manuell" and not haupt.monat_erledigt(date(jahr, m, 1)):
            raise Abbruch("Der Monatslauf ist unvollständig; `nachholen` ausführen. Sonst offen lassen und mit "
                          "`sichern` beenden – der nächste Sonntag holt ihn nach.")
        lauf["phase"] = "fertig"
        # Ein von Hand ausgelöster Lauf ersetzt den regulären Lauf des Monats nicht.
        if lauf.get("art") != "manuell":
            lauf["fertige_monate"] = sorted(set(lauf["fertige_monate"]) | {lauf["monat"]})
    _schreibe_lauf(lauf)
    _commit_push(f"Wissenschaftslauf {lauf['monat']}: {'abgeschlossen' if fertig else 'Zwischenstand (' + lauf['phase'] + ')'}")
    print("Gesichert:", lauf["monat"], lauf["phase"])
    return 0


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="kydon_lauf.cloud", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="befehl", required=True)
    s.add_parser("termin")
    s.add_parser("beginnen").add_argument("--manuell", action="store_true", help="auch außerhalb des Termins")
    s.add_parser("sichern").add_argument("--phase", choices=["recherche", "ki"])
    s.add_parser("abschliessen")
    a = p.parse_args(argv)
    try:
        if a.befehl == "termin":
            art, monat, grund = faelligkeit(datetime.now(BERLIN), set(lies_lauf()["fertige_monate"]))
            print(f"{monat}: {art or 'nicht fällig'} – {grund} (Stand des ausgecheckten Zweigs)")
            return 0 if art else 3
        if a.befehl == "beginnen":
            return beginnen(a.manuell)
        if a.befehl == "sichern":
            return sichern(a.phase)
        return sichern(fertig=True)
    except Abbruch as e:
        print(e, file=sys.stderr)
        return e.code


if __name__ == "__main__":
    sys.exit(main())
