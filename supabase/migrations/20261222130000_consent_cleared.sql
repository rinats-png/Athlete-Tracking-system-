-- =============================================================================
-- Widerruf: für welchen ist der eigene Bestand geräumt?
--
-- WARUM: Nach einem Widerruf räumt die App die gesundheitsnahen Angaben aus dem
-- eigenen Bestand (docs/datenschutz-art9-abgleich.md). Bisher merkte sich jedes
-- GERÄT, ob es geräumt hat. Ein zweites Gerät desselben Kontos räumte deshalb
-- später noch einmal — und löschte dabei, was ein Trainer mit eigener gültiger
-- Einwilligung inzwischen eingetragen hatte. Geräumt wird je WIDERRUF, nicht je
-- Gerät; merken kann sich das nur der Server.
--
-- WAS: eine Spalte am bestehenden Nachweis. Sie trägt den Wert von
-- `withdrawn_at`, für den das Räumen abgeschlossen ist. Eine neue Einwilligung
-- und ein neuer Widerruf haben einen neuen Zeitpunkt; dann wird wieder geräumt.
--
-- RECHTE: unverändert. Zeilenregeln und Tabellenrechte aus
-- 20261013100000_sensitive_consents.sql gelten für die ganze Zeile: jeder liest
-- und ändert nur die eigene.
--
-- Reihenfolge: VOR die App-Auslieferung. Ohne die Spalte arbeitet die App wie
-- bisher (geräumt je Gerät) und meldet keinen Fehler.
-- =============================================================================

alter table public.sensitive_consents
  add column if not exists cleared_withdrawal timestamptz;

comment on column public.sensitive_consents.cleared_withdrawal is
  'Der Widerruf (Wert von withdrawn_at), für den die App den eigenen Bestand von gesundheitsnahen Angaben geräumt hat.';
