"""Datenarchive und Zweitrecherche, ohne Netz: nachgestellte Antworten anstelle von Netz.holen."""
import contextlib
import io
import json
import unittest
from pathlib import Path
from unittest import mock

from kydon_lauf import ablauf, archive, bestand, fassung, konfig, melden, quellen
from kydon_lauf.netz import AnfrageFehler, Netz, NetzFehler
from test_lauf import Basis, satz

ZEN = "zenodo:1000001"


def zenodo(nr=1000001, lizenz="cc-by-4.0", md5="md5:aaaa", version="1"):
    return {"id": nr, "modified": "2026-01-01T00:00:00+00:00",
            "metadata": {"version": version, "license": {"id": lizenz}}, "files": [{"key": "p01.csv", "checksum": md5}]}


def fund(doi, titel="Grip strength dataset of athletes", rechte="cc-by-4.0", stamm=None):
    a = {"doi": doi, "titles": [{"title": titel}], "descriptions": [],
         "rightsList": [{"rightsIdentifier": rechte}] if rechte else []}
    if stamm:
        a["relatedIdentifiers"] = [{"relationType": "IsVersionOf", "relatedIdentifierType": "DOI", "relatedIdentifier": stamm}]
    return {"attributes": a}


class Archivlauf(Basis):
    def setUp(self):
        super().setUp()
        self.zenodo = zenodo()
        self.funde = []
        self.anfragen = []
        self.repo = Path(self.t.name) / "repo"          # ohne Verzeichnis der Referenzdatenbank
        original_beobachtete, original_suche = archive.beobachtete, archive.suche
        original_verzeichnis = archive.verzeichnis

        def verzeichnis_im_versuch():                   # nie das echte Verzeichnis: es wächst mit jeder Lieferung
            with mock.patch.object(konfig, "repo", lambda: self.repo):
                return original_verzeichnis()

        self.falsche_quellen()
        for x in (mock.patch.object(archive, "beobachtete", original_beobachtete),
                  mock.patch.object(archive, "suche", original_suche),
                  mock.patch.object(archive, "verzeichnis", verzeichnis_im_versuch),
                  mock.patch.object(konfig, "beobachtet", lambda: {"publikationen": [], "datensaetze": [
                      {"art": "zenodo", "id": "1000001", "tests": ["grip_strength"]}]}),
                  mock.patch.object(Netz, "holen", lambda netz, url, params, *a, **k: self.antwort(url, params))):
            x.start()
            self.addCleanup(x.stop)

    def antwort(self, url, params):
        self.anfragen.append(url)
        if "datacite" in url:
            return json.dumps({"data": self.funde, "meta": {"total": len(self.funde)}})
        if "zenodo" in url:
            if isinstance(self.zenodo, Exception):
                raise self.zenodo
            return json.dumps(self.zenodo)
        raise AssertionError("unerwartete Adresse " + url)

    def lauf(self, bereiche=("griffkraft",)):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            code = ablauf.Lauf("inkrementell", list(bereiche)).ausfuehren()
        db = ablauf.datenbank()
        r = db.q("SELECT * FROM lauf ORDER BY id DESC LIMIT 1")[0]
        self.nr = r["id"]
        return code, db, Path(r["bericht"]).read_text(encoding="utf-8")

    def aenderungen(self, db):
        return [r[0] for r in db.q("SELECT art FROM datenaenderung WHERE lauf=? ORDER BY art", self.nr)]

    def test_erster_stand_ohne_aenderung_und_ohne_dateinamen(self):
        code, db, text = self.lauf()
        self.assertEqual(code, 0)
        stand = json.loads(db.q("SELECT stand FROM datensatz WHERE schluessel=?", ZEN)[0][0])
        self.assertEqual((stand["version"], stand["lizenz"], stand["pruefsummen"]), ("1", "cc-by-4.0", ["md5:aaaa"]))
        self.assertNotIn("p01", json.dumps(stand))
        self.assertEqual(self.aenderungen(db), [])
        self.assertIn("16. Datenarchive und Zweitrecherche", text)
        self.assertIn("Keine Änderungen an beobachteten Datensätzen", text)

    def test_lizenz_geaendert(self):
        self.lauf()
        self.zenodo = zenodo(lizenz="cc-by-nc-4.0")
        with self.zwischenspeicher_leer():
            _, db, text = self.lauf()
        self.assertEqual(self.aenderungen(db), ["lizenz_geaendert"])
        self.assertIn("Lizenz geändert (cc-by-4.0 → cc-by-nc-4.0)", text)
        self.assertEqual(db.q("SELECT prioritaet FROM warteschlange WHERE art='datensatz_pruefen'")[0][0], 1)

    def test_neue_version(self):
        self.lauf()
        self.zenodo = zenodo(nr=1000002, md5="md5:bbbb", version="2")
        with self.zwischenspeicher_leer():
            _, db, text = self.lauf()
        self.assertEqual(self.aenderungen(db), ["dateien_geaendert", "neue_version"])
        self.assertIn(f"{ZEN}: neue Version (1000001 → 1000002)", text)

    def test_datensatz_verschwunden_wird_einmal_gemeldet(self):
        self.lauf()
        self.zenodo = AnfrageFehler("HTTP 410 zenodo.org", 410)
        with self.zwischenspeicher_leer():
            code, db, text = self.lauf()
            self.assertEqual((code, self.aenderungen(db)), (0, ["entfernt"]))
            self.assertIn(f"{ZEN}: **entfernt**", text)
            _, db, _ = self.lauf()
        self.assertEqual(self.aenderungen(db), [])

    def test_archiv_nicht_erreichbar_ist_kein_befund(self):
        self.lauf()
        self.zenodo = NetzFehler("HTTP 503 zenodo.org")
        with self.zwischenspeicher_leer():
            code, db, text = self.lauf()
            self.assertEqual(code, 75)
            self.assertEqual(self.aenderungen(db), [])
            self.assertIn("Nicht geprüft: 1 Abfragen, Archive: zenodo", text)
            for _ in range(2):          # optionales Archiv: nach drei Versuchen fertig mit Lücke
                code, db, _ = self.lauf()
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(db.q("SELECT stand FROM datensatz")[0][0])["status"], "vorhanden")

    def test_sperre_403_ist_keine_entfernung_und_wird_geachtet(self):
        self.zenodo = AnfrageFehler("HTTP 403 zenodo.org", 403)
        zwei = {"publikationen": [], "datensaetze": [{"art": "zenodo", "id": "1000001"}, {"art": "zenodo", "id": "1000002"}]}
        with mock.patch.object(konfig, "beobachtet", lambda: zwei):
            _, db, _ = self.lauf()
        self.assertEqual(sum("zenodo" in u for u in self.anfragen), 1, "nach einer Sperre nicht weiter anklopfen")
        self.assertEqual(db.q("SELECT COUNT(*) FROM datensatz")[0][0], 0)

    def test_verzeichnis_der_referenzdatenbank(self):
        self.assertEqual(archive.verzeichnis()[1], [])          # fehlt: kein Fehler
        ordner = self.repo / "docs" / "forschung" / "referenzdb"
        ordner.mkdir(parents=True)
        (ordner / "verzeichnis.json").write_text(json.dumps({"neues_feld": 7, "saetze": [
            {"quelle": "https://zenodo.org/records/2000002", "doi": "10.18710/ABCDEF", "x": None},
            {"url": "https://example.org/ohne-kennung"}]}), encoding="utf-8")
        (ordner / "verzeichnis-kaputt.json").write_text("{", encoding="utf-8")
        with mock.patch.object(konfig, "repo", lambda: self.repo):
            funde, probleme = archive.verzeichnis()
            liste = archive.beobachtete()[0]
        self.assertEqual(funde, [("dataverse", "10.18710/abcdef"), ("zenodo", "2000002")])
        self.assertEqual(len(probleme), 1)
        self.assertEqual(liste["zenodo:2000002"]["herkunft"], {"referenzdb"})

    def test_suche_nur_freie_kandidaten_und_keine_doppelten(self):
        self.funde = [fund("10.5281/zenodo.3000001", stamm="10.5281/zenodo.3000000"),
                      fund("10.5281/zenodo.3000002", stamm="10.5281/zenodo.3000000"),
                      fund("10.6084/m9.figshare.400001", rechte="cc-by-nc-4.0"),
                      fund("10.17605/osf.io/abcde", rechte=None),
                      fund("10.5281/zenodo.1000001"),                       # schon beobachtet
                      fund("10.5281/zenodo.3000003", titel="Unrelated soil samples")]
        _, db, text = self.lauf()
        klassen = sorted(r[0] for r in db.q("SELECT klasse FROM datenfund"))
        self.assertEqual(klassen, ["frei", "nicht frei", "unbekannt"])
        self.assertIsNone(db.q("SELECT titel FROM datenfund WHERE klasse='nicht frei'")[0][0])
        self.assertIn("1 mit CC BY, CC0 oder gemeinfrei", text)
        self.assertIn("https://doi.org/10.5281/zenodo.3000000", text)
        self.assertNotIn("figshare.400001", text)

    def test_nichts_wird_freigeschaltet(self):
        fassung.sicherstellen()
        vorher = fassung.aktuell()
        self.lauf()
        self.assertEqual(fassung.aktuell()["referenzen"], vorher["referenzen"])
        self.assertEqual(fassung.aktuell()["sperrliste"], vorher["sperrliste"])

    @contextlib.contextmanager
    def zwischenspeicher_leer(self):
        with mock.patch.object(ablauf, "Netz", lambda *a, **k: Netz(Path(self.t.name) / "leer", a[1])):
            yield


class Lizenz(unittest.TestCase):
    def test_nur_cc_by_cc0_gemeinfrei(self):
        for t in ("cc-by-4.0", "cc0-1.0", "CC0 1.0", "CC-By Attribution 4.0 International", "CC BY 4.0", "cc-pddc",
                  "Creative Commons Attribution 4.0 International"):
            self.assertEqual(archive.lizenz_klasse(t), "frei", t)
        for t in ("cc-by-nc-4.0", "cc-by-nd-4.0", "cc-by-sa-4.0", "CC BY-NC-SA", "MIT", "odbl-1.0",
                  "Creative Commons Attribution Non Commercial 4.0", "cc-by-4.0 | cc-by-nc-4.0"):
            self.assertEqual(archive.lizenz_klasse(t), "nicht frei", t)
        for t in (None, "", "other"):
            self.assertEqual(archive.lizenz_klasse(t), "unbekannt", t)


class Beobachtet(Basis):
    def test_datei_enthaelt_nur_kennungen_und_zuordnung(self):
        d = konfig.beobachtet()
        self.assertTrue(d["publikationen"] and d["datensaetze"])
        slugs = {t["slug"] for t in konfig.katalog()["tests"]}
        for e in d["publikationen"]:
            self.assertLessEqual(set(e), {"doi", "pmid", "tests", "themen"})
            self.assertTrue(e.get("doi") or e.get("pmid"))
            self.assertLessEqual(set(e.get("tests", [])), slugs)
        schluessel = [e.get("doi") or e["pmid"] for e in d["publikationen"]]
        self.assertEqual(len(schluessel), len(set(schluessel)))
        basis = {quellen.doi_norm(e["quelle"].get("doi")) for e in bestand.basis()} - {None}
        self.assertFalse(basis & {e.get("doi") for e in d["publikationen"]}, "Bestand nicht erneut anlegen")

    def test_rueckzug_einer_beobachteten_quelle_sperrt_nicht_und_ist_nicht_kritisch(self):
        doi = "10.1234/beobachtet"
        with mock.patch.object(konfig, "beobachtet", lambda: {"publikationen": [{"doi": doi}], "datensaetze": []}):
            self.falsche_quellen()
            zurueck = quellen.satz("crossref", "Zurückgezogen", doi, flags=[quellen.RETRAKTION])
            with mock.patch.object(quellen, "pruefe_crossref", lambda n, k, dois: [zurueck] if doi in dois else []), \
                    contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren(), 0)
        db = ablauf.datenbank()
        self.assertEqual([tuple(r) for r in db.q("SELECT art,bezug,prioritaet FROM warteschlange")],
                         [("beobachtet_hinweis", "doi:" + doi, 1)])
        self.assertEqual(fassung.aktuell()["sperrliste"], [])
        self.assertFalse(any(m["art"] == "kritisch" for _, m in melden.offene()))
        self.assertIn(f"Hinweis zu beobachteter Veröffentlichung: {doi}",
                      Path(db.q("SELECT bericht FROM lauf")[0][0]).read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
