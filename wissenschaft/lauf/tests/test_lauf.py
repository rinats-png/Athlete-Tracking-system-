"""Prüfungen ohne Netz. Aufruf: ../venv/bin/python -m unittest discover -s tests -v"""
import os
import tempfile
import unittest
import urllib.error
from datetime import date, datetime
from pathlib import Path
from unittest import mock
from zoneinfo import ZoneInfo

from kydon_lauf import __main__ as haupt
from kydon_lauf import ablauf, archive, fassung, konfig, melden, pruefung, quellen
from kydon_lauf.netz import KontingentFehler, Netz, NetzFehler, SperrFehler, _Weiterleitung

GUT = {"id": "t-1", "test": "grip_strength", "kennzahl": "gripKg", "einheit": "kg", "richtung": "higher_is_better",
       "geschlecht": "male", "alter": "20-29", "n": 100, "statistik": "Perzentile P10/50/90",
       "werte": {"p10": 30, "p50": 45, "p90": 60}, "nutzung": "CC BY 4.0",
       "quelle": {"titel": "Beispielstudie Griffkraft", "jahr": 2025, "tabelle": "Table 2", "doi": "10.1234/abc"}}


def satz(doi="10.1234/abc", pmid="111", titel="Normative reference values of grip strength in adults", **kw):
    return quellen.satz("europepmc", titel, doi, pmid, jahr=2025, kurz="Normative grip strength percentile.", **kw)


class Basis(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        u = mock.patch.dict(os.environ, {"KYDON_FORSCHUNG_DATEN": self.t.name})
        u.start()
        self.addCleanup(u.stop)

    def falsche_quellen(self, saetze=(), fehler=None, suche=None):
        def standard(*a):
            if fehler:
                raise fehler
            return list(saetze), len(saetze)
        leer = lambda *a: []

        def ohne_datensaetze(*a):
            if fehler:
                raise fehler
            return [], 0

        flicken = [mock.patch.dict(quellen.SUCHE, {n: suche or standard for n in quellen.SUCHE}),
                   mock.patch.object(quellen, "pruefe_crossref", leer), mock.patch.object(quellen, "pruefe_europepmc", leer),
                   mock.patch.object(quellen, "pruefe_pubmed", leer),
                   mock.patch.object(archive, "beobachtete", lambda: ({}, [])),
                   mock.patch.object(archive, "suche", ohne_datensaetze)]
        for x in flicken:
            x.start()
            self.addCleanup(x.stop)

    def lauf(self, saetze=(), fehler=None):
        self.falsche_quellen(saetze, fehler)
        return ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren()


class Dubletten(Basis):
    def test_doi_pmid_und_zusammenfuehren(self):
        db = ablauf.datenbank()
        a, neu = db.aufnehmen(satz(pmid=None), 1)
        self.assertTrue(neu)
        self.assertEqual(db.aufnehmen(satz(doi="https://doi.org/10.1234/ABC"), 1), (a, False))
        db.aufnehmen(quellen.satz("pubmed", "Ein ganz anderer Titel über Sprungkraft bei Kindern", pmid="222", jahr=2024), 1)
        self.assertEqual(db.q("SELECT COUNT(*) FROM pub")[0][0], 2)
        self.assertFalse(db.aufnehmen(quellen.satz("openalex", "x", "10.1234/abc", "222"), 1)[1])
        self.assertEqual(db.q("SELECT COUNT(*) FROM pub")[0][0], 1)

    def test_gleicher_titel_verschiedene_doi_bleibt_getrennt(self):
        db = ablauf.datenbank()
        db.aufnehmen(satz(), 1)
        db.aufnehmen(satz(doi="10.9999/preprint", pmid=None), 1)
        self.assertEqual(db.q("SELECT COUNT(*) FROM pub")[0][0], 2)

    def test_wiederholter_lauf_ohne_dubletten(self):
        self.assertEqual(self.lauf([satz()]), 0)
        self.assertEqual(ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren(), 0)
        db = ablauf.datenbank()
        self.assertEqual(db.q("SELECT COUNT(*) FROM pub")[0][0], 1)
        self.assertEqual(db.q("SELECT COUNT(*) FROM warteschlange WHERE art='screening'")[0][0], 1)


class Stoerungen(Basis):
    def test_ohne_netz_unvollstaendig_dann_wiederanlauf(self):
        self.assertEqual(self.lauf(fehler=NetzFehler("kein Netz")), 75)
        db = ablauf.datenbank()
        self.assertEqual(db.q("SELECT status FROM lauf")[0][0], "unvollstaendig")
        self.assertEqual(db.q("SELECT COUNT(*) FROM erfolg")[0][0], 0, "Zeitfenster darf ohne Erfolg nicht wandern")
        self.assertTrue((Path(self.t.name) / "fehler.log").exists())
        self.assertEqual(self.lauf([satz()]), 0)
        self.assertEqual([tuple(r) for r in ablauf.datenbank().q("SELECT id,status FROM lauf")], [(1, "fertig")])

    def test_abbruch_mitten_im_lauf(self):
        aufrufe = []

        def suche(*a):
            aufrufe.append(1)
            if len(aufrufe) == 3:
                raise KeyboardInterrupt
            return [satz()], 1

        self.falsche_quellen(suche=suche)
        with self.assertRaises(KeyboardInterrupt):
            ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren()
        self.assertFalse(ablauf.laeuft(), "Sperre muss nach Abbruch frei sein")
        self.assertEqual(ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren(), 0)
        self.assertEqual(len(aufrufe), 5, "4 Abfragen; 2 erledigte nicht wiederholt, nur die abgebrochene")
        self.assertEqual(ablauf.datenbank().q("SELECT COUNT(*) FROM lauf")[0][0], 1)

    def test_optionale_quelle_ohne_kontingent_endet_nach_drei_versuchen(self):
        def suche(netz, k, *a):
            if "openalex" in k["url"]:
                raise NetzFehler("HTTP 429")
            return [satz()], 1

        self.falsche_quellen(suche=suche)
        codes = [ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren() for _ in range(3)]
        self.assertEqual(codes, [75, 75, 0])
        self.assertEqual(ablauf.datenbank().q("SELECT COUNT(*) FROM lauf")[0][0], 1)

    def test_verwaiste_pruefpakete_blockieren_nicht(self):
        self.assertEqual(self.lauf(fehler=NetzFehler("kein Netz")), 75)
        ablauf.datenbank().x("INSERT INTO aufgabe(lauf,schluessel,status,versuche) VALUES(1,'pruefen|crossref|alt','fehler',1)")
        self.assertEqual(self.lauf([satz()]), 0)

    def test_doppellauf_gesperrt(self):
        with ablauf.sperre():
            with self.assertRaises(ablauf.Gesperrt):
                ablauf.Lauf("inkrementell", ["griffkraft"]).ausfuehren()

    def test_ueberlappung_90_tage(self):
        self.lauf([satz()])
        x = ablauf.Lauf("inkrementell", ["griffkraft"])
        x.db, x.bis = ablauf.datenbank(), "2027-03-01"
        x.db.x("UPDATE erfolg SET bis='2027-01-03'")
        self.assertEqual(x._von("suche|griffkraft|pubmed"), "2026-10-05")


class Kontingent(Basis):
    def test_kurzes_429_wird_wiederholt_langes_bricht_ab(self):
        k = konfig.quellen()
        k["allgemein"]["wiederholungen"] = [0, 0]
        for nach, fehler, versuche in (("5", NetzFehler, 1), ("5000", KontingentFehler, 1)):
            netz = Netz(konfig.cache(), k)
            e = urllib.error.HTTPError("https://api.openalex.org", 429, "", {"Retry-After": nach}, None)
            with mock.patch.object(netz.oeffner, "open", side_effect=e) as offen, self.assertRaises(fehler) as ctx:
                netz.holen("https://api.openalex.org/works", {}, abstand_s=0)
            self.assertIs(type(ctx.exception), fehler)
            self.assertEqual(offen.call_count, 3 if fehler is NetzFehler else 1)


class Cache(Basis):
    def test_nur_alte_eigene_dateien_verfallen(self):
        c = konfig.cache()
        c.mkdir(parents=True)
        alt, neu, fremd = c / ("a" * 32 + ".json"), c / ("b" * 32 + ".json"), c / "notiz.json"
        for f in (alt, neu, fremd):
            f.write_text("{}")
        for f in (alt, fremd):
            os.utime(f, (0, 0))
        Netz(c, konfig.quellen())
        self.assertEqual([alt.exists(), neu.exists(), fremd.exists()], [False, True, True])


class Suchstrategien(Basis):
    def test_woerter_statt_wortfolge(self):
        self.assertEqual(konfig.begriff_aus_namen("Repeated sprint, bike"), "repeated + sprint + bike")
        self.assertEqual(konfig.begriff_aus_namen("10 km run"), "10 km + run")
        self.assertEqual(konfig.begriff_aus_namen("Max pull-ups"), "pull-up")
        b = {"begriffe": ["sled + drag"], "kontext": ["reliability"]}
        self.assertEqual(quellen.abfrage("pubmed", b), '(("sled"[tiab] AND "drag"[tiab])) AND ("reliability"[tiab])')
        self.assertTrue(konfig.passt("a drag test with a sled", b["begriffe"]))
        self.assertFalse(konfig.passt("a sled test", b["begriffe"]))


class Sperrliste(Basis):
    def test_bundeswehr_wird_nie_abgerufen(self):
        k = konfig.quellen()
        netz = Netz(konfig.cache(), k)
        with mock.patch.object(netz.oeffner, "open") as offen:
            for url in ("https://bundeswehr.de/x", "https://www.Bundeswehr.DE./y", "https://karriere.bundeswehr.de"):
                with self.assertRaises(SperrFehler):
                    netz.holen(url, {})
        offen.assert_not_called()
        with self.assertRaises(SperrFehler):
            _Weiterleitung(netz.sperre).redirect_request(None, None, 302, "", {}, "https://www.bundeswehr.de/z")


class Aenderungen(Basis):
    def test_geaenderte_publikation_und_retraktion(self):
        db = ablauf.datenbank()
        self.assertEqual(db.vergleiche_stand(1, satz()), [])
        self.assertEqual(db.vergleiche_stand(2, satz()), [])
        arten = {a["art"] for a in db.vergleiche_stand(3, satz(titel="RETRACTED: grip strength values", flags=[quellen.RETRAKTION]))}
        self.assertEqual(arten, {"titel", "flags"})

    def test_crossref_und_pubmed_hinweise(self):
        cr = quellen._cr_satz({"DOI": "10.1234/x", "title": ["T"], "updated-by": [{"type": "expression-of-concern"}]})
        self.assertEqual(cr["flags"], [quellen.BEDENKEN])
        xml = ("<S><PubmedArticle><MedlineCitation><Article><ArticleTitle>T</ArticleTitle></Article><CommentsCorrectionsList>"
               "<CommentsCorrections RefType='RetractionIn'><PMID>5</PMID></CommentsCorrections></CommentsCorrectionsList>"
               "</MedlineCitation><PubmedData/></PubmedArticle></S>")
        self.assertEqual(quellen._pubmed_saetze(xml)[0]["flags"], [quellen.RETRAKTION])

    def test_retraktion_sperrt_in_neuer_fassung(self):
        f = fassung.sicherstellen()
        doi = quellen.doi_norm(f["referenzen"][0]["quelle"]["doi"])
        alt = f["manifest"]["version"]
        m = fassung.sperren({doi}, "Probe-Retraktion")
        self.assertNotEqual(m["version"], alt)
        self.assertEqual(m["vorherige_version"], alt)
        self.assertGreater(m["auswirkungen"]["geaenderte_bewertungen"], 0)
        self.assertIsNone(fassung.sperren({doi}, "Probe-Retraktion"), "keine zweite Fassung für dieselbe Sperre")
        fassung.zuruecksetzen(alt)
        self.assertEqual(fassung.aktuell()["sperrliste"], [])


class Referenzen(Basis):
    def test_gueltig(self):
        self.assertEqual(pruefung.pruefe_eintrag(GUT), [])

    def test_uebliche_schreibweisen_sind_keine_befunde(self):
        self.assertEqual(pruefung.pruefe_eintrag({**GUT, "statistik": "P10/50/90", "alter": "70-999"}), [])
        self.assertIn("n fehlt", pruefung.pruefe_eintrag({**GUT, "n": None})[0])

    def test_fehlerhafte_werden_abgewiesen(self):
        faelle = {"einheit": "lb", "werte": {"p10": 50, "p50": 45, "p90": 60}, "alter": "20-290", "n": 0,
                  "statistik": "Mittel, SD"}
        for feld, wert in faelle.items():
            with self.subTest(feld):
                self.assertTrue(pruefung.pruefe_eintrag({**GUT, feld: wert}))
        self.assertTrue(pruefung.pruefe_eintrag({**GUT, "quelle": {**GUT["quelle"], "tabelle": ""}}))
        self.assertTrue(pruefung.pruefe_eintrag({k: v for k, v in GUT.items() if k != "nutzung"}))

    def test_kategorien(self):
        basis = [{"id": "x", "testSlug": "grip_strength", "metricKey": "gripKg", "geschlecht": "male",
                  "alter": {"min": 40, "max": 49}}]
        k = lambda a, b=None: pruefung.einordnen(a, b, basis)[0]
        self.assertEqual(k(GUT), "D")
        self.assertEqual(k(GUT, GUT), "A")
        self.assertEqual(k(GUT, {**GUT, "n": 99}), "abgelehnt")
        self.assertEqual(k({**GUT, "alter": "45-49"}, {**GUT, "alter": "45-49"}), "B")
        nc = {**GUT, "nutzung": "CC BY-NC 4.0"}
        self.assertEqual(k(nc, nc), "D")


class Retraktion(Basis):
    def test_pruefung_neuer_eintraege_erkennt_retraktion_und_offenen_status(self):
        db = ablauf.datenbank()
        zurueck = quellen.satz("crossref", "Zurückgezogene Arbeit", "10.1234/abc", flags=[quellen.RETRAKTION])
        with mock.patch.object(quellen, "pruefe_crossref", lambda *a: [zurueck]):
            self.assertEqual(haupt.retraktionen_pruefen(db, [GUT]), set())
        self.assertEqual(pruefung.einordnen(GUT, GUT, [], db)[0], "C")
        with mock.patch.object(quellen, "pruefe_crossref", side_effect=NetzFehler("aus")):
            self.assertEqual(haupt.retraktionen_pruefen(db, [GUT]), {"10.1234/abc"})


class BerichtTermin(Basis):
    def test_bericht_md_und_html(self):
        self.lauf([satz(titel="Normative <script> grip strength reference values")])
        md = Path(ablauf.datenbank().q("SELECT bericht FROM lauf")[0][0])
        text, seite = md.read_text(), md.with_suffix(".html").read_text()
        for i in range(1, 16):
            self.assertIn(f"## {i}. ", text)
        self.assertIn("Vergleichstabelle", text)
        self.assertNotIn("<script>", seite)

    def test_meldung_einmal_und_nicht_als_zugestellt(self):
        a, b = melden.melde("kritisch", "x"), melden.melde("kritisch", "x")
        self.assertEqual(a, b)
        self.assertFalse(a["zugestellt"])
        self.assertEqual(len(melden.offene()), 1)

    def test_termin(self):
        tz = ZoneInfo("Europe/Berlin")
        self.assertEqual(haupt.naechster_termin(datetime(2026, 12, 22, tzinfo=tz)), datetime(2027, 1, 3, 2, tzinfo=tz))
        sommer = haupt.naechster_termin(datetime(2027, 3, 8, tzinfo=tz))
        self.assertEqual((sommer.date(), sommer.utcoffset().seconds), (date(2027, 4, 4), 7200))

    def test_vollpruefung_wird_nachgeholt(self):
        self.assertTrue(haupt.vollpruefung_faellig(date(2027, 2, 7)))
        ablauf.datenbank().x("INSERT INTO lauf(modus,filter,status,bis) VALUES('vollstaendig','','fertig','2027-01-03')")
        self.assertFalse(haupt.vollpruefung_faellig(date(2027, 2, 7)))
        self.assertTrue(haupt.vollpruefung_faellig(date(2027, 4, 4)))


if __name__ == "__main__":
    unittest.main()
