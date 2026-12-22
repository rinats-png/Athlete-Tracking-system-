"""Cloud-Ablauf und Zusicherungen des Recherchelaufs, ohne Netz (Git nur gegen ein Wegwerf-Repo)."""
import contextlib
import gzip
import hashlib
import io
import json
import os
import re
import shutil
import sqlite3
import subprocess
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

from kydon_lauf import __main__ as haupt
from kydon_lauf import ablauf, bericht, bestand, cloud, fassung, konfig, melden, quellen
from kydon_lauf.netz import NetzFehler
from test_lauf import GUT, Basis, satz

BERLIN = cloud.BERLIN
ERSTER_REGULAERER = datetime(2027, 1, 3, 2, 7, tzinfo=BERLIN)


def zweiter_januar_sonntag():
    return datetime(2027, 1, 10, 2, 7, tzinfo=BERLIN)


class Termin(unittest.TestCase):
    def test_regulaer_nur_am_ersten_sonntag(self):
        """Ein Jahr lang jeden Tag, Vormonate erledigt: «regulaer» genau einmal je Monat, am ersten Sonntag."""
        tage, d = [], date(2027, 1, 1)
        while d.year == 2027:
            art, monat, _ = cloud.faelligkeit(datetime(d.year, d.month, d.day, 2, 7, tzinfo=BERLIN), set())
            if art == "regulaer":
                tage.append(d)
            d += timedelta(days=1)
        self.assertEqual(len(tage), 12)
        self.assertTrue(all(t.weekday() == 6 and t.day <= 7 for t in tage))

    def test_spaetere_sonntage_nur_wenn_der_lauf_fehlt(self):
        self.assertIsNone(cloud.faelligkeit(zweiter_januar_sonntag(), {"2027-01"})[0])
        self.assertEqual(cloud.faelligkeit(zweiter_januar_sonntag(), set())[0], "nachholen")

    def test_zeitzone_berlin_nicht_utc(self):
        # 03.01. 01:07 UTC = 02:07 Berlin (Winter); 03.01. 00:59 UTC = 01:59 Berlin
        self.assertEqual(cloud.faelligkeit(datetime(2027, 1, 3, 1, 7, tzinfo=timezone.utc), set())[0], "regulaer")
        self.assertIsNone(cloud.faelligkeit(datetime(2027, 1, 3, 0, 59, tzinfo=timezone.utc), set())[0])
        # Sommerzeit: 04.04. 00:07 UTC = 02:07 Berlin
        self.assertEqual(cloud.faelligkeit(datetime(2027, 4, 4, 0, 7, tzinfo=timezone.utc), set())[0], "regulaer")

    def test_vor_dem_ersten_lauf_nichts(self):
        for t in (datetime(2026, 12, 6, 3, tzinfo=BERLIN), datetime(2026, 12, 22, 3, tzinfo=BERLIN),
                  datetime(2027, 1, 2, 3, tzinfo=BERLIN), datetime(2027, 2, 6, 3, tzinfo=BERLIN)):
            self.assertIsNone(cloud.faelligkeit(t, set())[0], t)


class Sitzungen(Basis):
    """Zwei «frische Sitzungen» = zwei Klone eines Wegwerf-Repos mit je eigenem Datenordner."""

    def setUp(self):
        super().setUp()
        t = Path(self.t.name)
        self.fern = t / "fern.git"
        saat = t / "saat"
        basis = saat / "src" / "data" / "referenceBase"
        basis.mkdir(parents=True)
        shutil.copy(konfig.repo() / "src" / "data" / "referenceBase" / "entries.generated.ts", basis)
        (saat / "wissenschaft").mkdir()
        (saat / "wissenschaft" / "REGELN.md").write_text("x\n")
        ident = {"GIT_AUTHOR_NAME": "p", "GIT_AUTHOR_EMAIL": "p@invalid", "GIT_COMMITTER_NAME": "p",
                 "GIT_COMMITTER_EMAIL": "p@invalid", "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_SYSTEM": os.devnull}
        u = mock.patch.dict(os.environ, ident)
        u.start()
        self.addCleanup(u.stop)
        g = lambda *a, c=saat: subprocess.run(["git", "-C", str(c), *a], check=True, capture_output=True, text=True)
        subprocess.run(["git", "init", "-q", "--bare", str(self.fern)], check=True)
        g("init", "-q", "-b", cloud.CODEZWEIG)
        g("add", "-A")
        g("commit", "-qm", "saat")
        g("push", "-q", str(self.fern), cloud.CODEZWEIG)
        self.klone = {}
        for n in ("a", "b"):
            subprocess.run(["git", "clone", "-q", "-b", cloud.CODEZWEIG, str(self.fern), str(t / n)], check=True, capture_output=True)
            self.klone[n] = t / n

    @contextlib.contextmanager
    def sitzung(self, n, daten=None):
        with mock.patch.dict(os.environ, {"KYDON_REPO": str(self.klone[n]),
                                          "KYDON_FORSCHUNG_DATEN": str(Path(self.t.name) / (daten or "daten-" + n))}), \
                contextlib.redirect_stdout(io.StringIO()) as aus:
            yield aus

    def fern_lauf(self):
        r = subprocess.run(["git", "-C", str(self.fern), "show", f"{cloud.ZWEIG}:wissenschaft/zustand/LAUF.json"],
                           check=True, capture_output=True, text=True)
        return json.loads(r.stdout)

    def bericht_anlegen(self, monat="2027-01"):
        ablauf.datenbank().x("INSERT INTO lauf(modus,filter,status,bis) VALUES('inkrementell','','fertig',?)", monat + "-03")
        p = konfig.daten() / "berichte" / monat
        p.mkdir(parents=True, exist_ok=True)
        (p / f"KYDON-Monatsupdate-{monat}_lauf001.md").write_text("# Probe\n")

    def test_keine_doppelausfuehrung(self):
        with self.sitzung("a"):
            self.assertEqual(cloud.beginnen(jetzt=ERSTER_REGULAERER), 0)
        with self.sitzung("b") as aus:
            self.assertEqual(cloud.beginnen(jetzt=ERSTER_REGULAERER + timedelta(minutes=5)), 5)
            self.assertIn("andere Sitzung", aus.getvalue())

    def test_gleichzeitiger_start_nur_ein_push_gewinnt(self):
        """Beide haben den freien Stand gelesen: Der zweite Push wird abgewiesen, nichts wird erzwungen."""
        echt = cloud._zweig_holen
        with self.sitzung("b"):
            echt()                                  # b liest den Stand, bevor a beansprucht
        with self.sitzung("a"):
            self.assertEqual(cloud.beginnen(jetzt=ERSTER_REGULAERER), 0)
        gewonnen = self.fern_lauf()["sitzung"]
        with self.sitzung("b"), mock.patch.object(cloud, "_zweig_holen", lambda: None):
            with self.assertRaises(cloud.Abbruch) as e:
                cloud.beginnen(jetzt=ERSTER_REGULAERER)
        self.assertEqual(e.exception.code, 5)
        self.assertEqual(self.fern_lauf()["sitzung"], gewonnen)

    def test_abgeschlossener_monat_wird_nicht_wiederholt(self):
        with self.sitzung("a"):
            cloud.beginnen(jetzt=ERSTER_REGULAERER)
            self.bericht_anlegen()
            self.assertEqual(cloud.sichern(fertig=True, jetzt=ERSTER_REGULAERER + timedelta(hours=3)), 0)
        with self.sitzung("b"):
            self.assertEqual(cloud.beginnen(jetzt=zweiter_januar_sonntag()), 3)
        self.assertEqual(self.fern_lauf()["fertige_monate"], ["2027-01"])

    def test_abschluss_nur_mit_bericht(self):
        with self.sitzung("a"):
            cloud.beginnen(jetzt=ERSTER_REGULAERER)
            with self.assertRaises(cloud.Abbruch):
                cloud.sichern(fertig=True)
        self.assertEqual(self.fern_lauf()["fertige_monate"], [])

    def test_unvollstaendiger_lauf_schliesst_den_monat_nicht(self):
        with self.sitzung("a"):
            cloud.beginnen(jetzt=ERSTER_REGULAERER)
            self.bericht_anlegen()
            ablauf.datenbank().x("UPDATE lauf SET status='unvollstaendig'")
            with self.assertRaisesRegex(cloud.Abbruch, "unvollständig"):
                cloud.sichern(fertig=True)
        self.assertEqual(self.fern_lauf()["fertige_monate"], [])

    def test_wiederanlauf_in_frischer_sitzung(self):
        """Sitzung a bricht nach dem Zwischenstand ab; b setzt Datenbank, Warteschlange und Phase fort."""
        with self.sitzung("a"):
            cloud.beginnen(jetzt=ERSTER_REGULAERER)
            self.falsche_quellen([satz()])
            ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren()
            cloud.sichern("ki", jetzt=ERSTER_REGULAERER + timedelta(hours=1))
            gz = self.klone["a"] / "wissenschaft" / "zustand" / "forschung.db.gz"
            stand = gz.read_bytes()
            ablauf.datenbank().x("UPDATE warteschlange SET status='erledigt' WHERE art='screening'")
            cloud.sichern(jetzt=ERSTER_REGULAERER + timedelta(hours=1, minutes=30))
            self.assertEqual(gz.read_bytes(), stand, "Lebenszeichen schreibt die Datenbank nicht neu")
        with self.sitzung("b") as aus:
            self.assertEqual(cloud.beginnen(jetzt=ERSTER_REGULAERER + timedelta(hours=8)), 0)
            self.assertIn("PHASE ki", aus.getvalue())
            db = ablauf.datenbank()
            self.assertEqual([tuple(r) for r in db.q("SELECT status FROM warteschlange WHERE art='screening'")], [("erledigt",)])
            self.assertIsNone(db.q("SELECT kurz FROM pub")[0][0], "Kurzfassungen gehören nicht ins öffentliche Repo")
            self.assertIsNotNone(fassung.aktuell())
        # a darf nach der Übernahme nichts mehr sichern
        with self.sitzung("a"), self.assertRaises(cloud.Abbruch) as e:
            cloud.sichern("ki")
        self.assertEqual(e.exception.code, 5)

    def test_wiederanlauf_wiederholt_erledigte_abfragen_nicht(self):
        aufrufe = []

        def suche(*a):
            aufrufe.append(1)
            if len(aufrufe) == 3:
                raise KeyboardInterrupt
            return [satz()], 1

        self.falsche_quellen(suche=suche)
        with self.sitzung("a"):
            cloud.beginnen(jetzt=ERSTER_REGULAERER)
            with self.assertRaises(KeyboardInterrupt):
                ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren()
            cloud.sichern(jetzt=ERSTER_REGULAERER + timedelta(minutes=30))
        with self.sitzung("b"):
            cloud.beginnen(jetzt=ERSTER_REGULAERER + timedelta(hours=8))
            self.assertEqual(ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren(), 0)
            self.assertEqual(ablauf.datenbank().q("SELECT COUNT(*) FROM lauf")[0][0], 1)
        self.assertEqual(len(aufrufe), 5)

    def test_produktdateien_und_geschuetzte_zahlen_blockieren_das_sichern(self):
        with self.sitzung("a"):
            cloud.beginnen(jetzt=ERSTER_REGULAERER)
            vorher = self.fern_lauf()
            fremd = self.klone["a"] / "src" / "neu.ts"
            fremd.write_text("export {}\n")
            with self.assertRaisesRegex(cloud.Abbruch, "Produktdateien"):
                cloud.sichern("ki")
            fremd.unlink()
            p = self.klone["a"] / "wissenschaft" / "berichte" / "2027-01"
            p.mkdir(parents=True)
            (p / "erstlesung.json").write_text(json.dumps([{**GUT, "nutzung": "CC BY-NC 4.0"}]))
            with self.assertRaisesRegex(cloud.Abbruch, "ohne freie Lizenz"):
                cloud.sichern("ki")
        self.assertEqual(self.fern_lauf(), vorher)

    def test_nur_eigene_pfade_im_commit(self):
        with self.sitzung("a"):
            (self.klone["a"] / "notiz.txt").write_text("x")
            cloud.beginnen(jetzt=ERSTER_REGULAERER)
        r = subprocess.run(["git", "-C", str(self.fern), "diff", "--name-only", f"{cloud.ZWEIG}~1", cloud.ZWEIG],
                           check=True, capture_output=True, text=True)
        self.assertEqual(r.stdout.split(), ["wissenschaft/zustand/LAUF.json"])


class Sperre(Basis):
    def test_retraktion_im_lauf_sperrt_und_ueberlebt_die_frische_sitzung(self):
        doi = quellen.doi_norm(bestand.basis()[0]["quelle"]["doi"])
        betroffen = sorted(e["id"] for e in bestand.basis() if quellen.doi_norm(e["quelle"]["doi"]) == doi)
        zurueck = quellen.satz("crossref", "Zurückgezogene Arbeit", doi, flags=[quellen.RETRAKTION])
        self.falsche_quellen()
        with mock.patch.object(quellen, "pruefe_crossref", lambda netz, k, dois: [zurueck] if doi in dois else []):
            self.assertEqual(ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren(), 0)
        f = fassung.aktuell()
        self.assertEqual(sorted(s["id"] for s in f["sperrliste"]), betroffen)
        self.assertTrue(any(m["art"] == "kritisch" for _, m in melden.offene()))
        db = ablauf.datenbank()
        self.assertEqual(db.q("SELECT prioritaet FROM warteschlange WHERE art='kritisch_C'")[0][0], 0)
        self.assertIn(doi, Path(db.q("SELECT bericht FROM lauf")[0][0]).read_text(encoding="utf-8"))
        # Sichern und in leerem Datenordner wiederherstellen, ohne dass die Quelle erneut antwortet
        repo = Path(self.t.name) / "repo"
        with mock.patch.object(cloud, "_wurzel", lambda: repo / "wissenschaft"):
            cloud.zustand_sichern()
            with mock.patch.dict(os.environ, {"KYDON_FORSCHUNG_DATEN": str(Path(self.t.name) / "neu")}):
                cloud.zustand_laden()
                self.assertEqual(sorted(s["id"] for s in fassung.aktuell()["sperrliste"]), betroffen)
                self.assertIn(quellen.RETRAKTION, ablauf.datenbank().flags(doi))


class Referenzbestand(Basis):
    def test_jede_quelle_der_app_wird_ueberwacht(self):
        """Beide Dateien der App; die Forschungswerte fehlten hier zuvor ganz."""
        ordner = konfig.repo() / "src" / "data" / "referenceBase"
        text = "".join((ordner / f"{n}.generated.ts").read_text(encoding="utf-8") for n in ("entries", "forschung"))
        im_code = {quellen.doi_norm(d) for d in re.findall(r'"doi":"([^"]+)"', text)}
        self.assertGreater(len(im_code), 8)
        self.assertEqual(im_code - set(bestand.ueberwachte_quellen()), set())
        zeilen = sum(z.startswith("  {") for z in text.splitlines())
        self.assertEqual(len(bestand.basis()), zeilen)

    def test_ruecknahme_sperrt_auch_forschungswerte(self):
        doi = "10.3389/fpubh.2020.00458"
        fassung.sicherstellen()
        fassung.sperren({doi}, "Prüffall")
        f = fassung.aktuell()
        soll = {e["id"] for e in bestand.basis() if quellen.doi_norm(e["quelle"].get("doi")) == doi}
        self.assertTrue(soll)
        self.assertEqual({x["id"] for x in f["sperrliste"]}, soll)
        self.assertGreater(f["manifest"]["auswirkungen"]["geaenderte_bewertungen"], 0)

    def test_unlesbare_basis_bricht_ab(self):
        ordner = Path(self.t.name) / "kaputt" / "src" / "data" / "referenceBase"
        ordner.mkdir(parents=True)
        (ordner / "entries.generated.ts").write_text("export const EINTRAEGE = [ { }")
        with mock.patch.object(konfig, "repo", lambda: Path(self.t.name) / "kaputt"), self.assertRaises(RuntimeError):
            bestand.basis()


class KeineStilleUebernahme(Basis):
    def datei(self):
        return konfig.repo() / "src" / "data" / "referenceBase" / "entries.generated.ts"

    def test_lauf_mit_neuen_studien_aendert_weder_produkt_noch_werte(self):
        vorher = hashlib.sha256(self.datei().read_bytes()).hexdigest()
        self.assertEqual(self.lauf([satz()]), 0)
        self.assertEqual(hashlib.sha256(self.datei().read_bytes()).hexdigest(), vorher)
        f = fassung.aktuell()
        self.assertEqual(f["referenzen"], bestand.basis())
        self.assertIsNone(f["manifest"]["vorherige_version"])

    def test_pruefe_referenzen_ordnet_nur_ein(self):
        fassung.sicherstellen()
        versionen = sorted(p.name for p in fassung.ordner().iterdir())
        p = Path(self.t.name) / "a.json"
        p.write_text(json.dumps([{**GUT, "id": "neu", "test": "cooper_12min", "kennzahl": "distanceM", "einheit": "m",
                                  "werte": {"p10": 1800, "p50": 2400, "p90": 2900}}]))
        with mock.patch.object(quellen, "pruefe_crossref", lambda *a: []), contextlib.redirect_stdout(io.StringIO()) as aus:
            haupt.main(["pruefe-referenzen", str(p), "--zweit", str(p)])
        self.assertIn("\tD\t", aus.getvalue(), "Retraktionsstatus offen: nie A/B")
        self.assertEqual(sorted(x.name for x in fassung.ordner().iterdir()), versionen)

    def test_bibliografie_ohne_schemapruefung_wird_nicht_uebernommen(self):
        doi = quellen.doi_norm(bestand.basis()[0]["quelle"]["doi"])
        x = ablauf.Lauf("inkrementell", ["griffkraft"])
        x.db, x.nr, x.biblio = ablauf.datenbank(), 1, {doi: {"pmid": "999", "pmcid": "PMC999"}}
        ohne = [{**r, "quelle": {k: v for k, v in r["quelle"].items() if k not in ("pmid", "pmcid")}} for r in bestand.basis()]
        with mock.patch.object(bestand, "basis", lambda: ohne), \
                mock.patch.object(ablauf, "referenzbasis_pruefen", lambda _: {"status": "nicht ausgeführt"}):
            fassung.sicherstellen()
            version = fassung.aktuell()["manifest"]["version"]
            x.bibliografie_ergaenzen()
        self.assertEqual(fassung.aktuell()["manifest"]["version"], version)
        self.assertEqual(x.db.q("SELECT art FROM warteschlange")[0][0], "biblio_pruefen")

    def test_geaenderter_basiswert_erzeugt_sichtbare_fassung(self):
        alt = fassung.sicherstellen()["manifest"]["version"]
        neu = bestand.basis()
        neu[0] = {**neu[0], "version": neu[0]["version"] + 1}
        with mock.patch.object(bestand, "basis", lambda: neu):
            m = fassung.sicherstellen()["manifest"]
            self.assertEqual(fassung.sicherstellen()["manifest"]["version"], m["version"])
        self.assertNotEqual(m["version"], alt)
        self.assertIn("1 geänderte", m["aenderungsgrund"])


class Monatslauf(Basis):
    def test_zweiter_monatslauf_im_selben_monat_startet_nicht(self):
        self.assertFalse(haupt.monat_erledigt())
        ablauf.datenbank().x("INSERT INTO lauf(modus,filter,status,bis) VALUES('inkrementell','','fertig',?)",
                             date.today().isoformat())
        with mock.patch.object(ablauf, "Lauf") as lauf, contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(haupt.main(["monatlich"]), 0)
        lauf.assert_not_called()

    def test_zitationen_ohne_openalex_kontingent_halten_den_lauf_nicht_ewig_offen(self):
        for k, q in (("zitationen|10.1/x", "openalex"), ("literaturliste|10.1/x", "crossref"), ("suche|cmj|pubmed", "pubmed"),
                     ("pruefen|crossref|abc", "crossref")):
            self.assertEqual(ablauf.quelle_der_aufgabe(k), q)

    def test_begrenzter_probelauf_schreibt_kein_zeitfenster_fort(self):
        self.falsche_quellen([satz()])
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(ablauf.Lauf("inkrementell", ["griffkraft"], 5).ausfuehren(), 0)
        self.assertEqual(ablauf.datenbank().q("SELECT COUNT(*) FROM erfolg")[0][0], 0)

    def test_nachholen_behaelt_die_begrenzung(self):
        self.falsche_quellen(fehler=NetzFehler("kein Netz"))
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(ablauf.Lauf("inkrementell", ["griffkraft"], 5).ausfuehren(), 75)
            self.falsche_quellen([satz()])
            self.assertEqual(haupt.main(["nachholen"]), 0)
        db = ablauf.datenbank()
        self.assertEqual(db.q("SELECT COUNT(*) FROM lauf")[0][0], 1)
        self.assertEqual(db.q("SELECT COUNT(*) FROM erfolg")[0][0], 0)

    def test_standardpfad_ist_das_eigene_repo(self):
        with mock.patch.dict(os.environ):
            os.environ.pop("KYDON_REPO", None)
            self.assertTrue(bestand.basis(), "ohne KYDON_REPO muss die Referenzbasis gefunden werden")


if __name__ == "__main__":
    unittest.main()
