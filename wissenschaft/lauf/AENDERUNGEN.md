# Änderungsprotokoll (Programm; Datenstände stehen in daten/fassungen/*/manifest.json)

## 1.1.0 – 22.12.2026
Lauf in frischen Cloud-Sitzungen (`kydon_lauf.cloud`, Anleitung `../CLOUD-LAUF.md`). Behoben: Repo-Standardpfad
(ohne `KYDON_REPO` schlugen 8 Prüfungen und jeder Lauf fehl); Zitationsabfragen ohne OpenAlex-Kontingent hielten den Lauf
dauerhaft offen; geänderte Werte bestehender Basiseinträge wurden nicht in die Fassung übernommen; Katalogexport nahm den
alten Zweig; zweiter Monatslauf im selben Monat war möglich; User-Agent jetzt neutral. Neu: `--treffer N`, `warteschlange --json`.

## 1.0.0 – 22.12.2026
Erste Fassung: vier Datenquellen, Wiederanlauf, Dedupe, Retraktions-/Korrekturprüfung, Validierung,
versionierte Referenzfassungen, Monatsbericht md/html, systemd-Benutzer-Timer, Sperrliste (bundeswehr.de).
Nach dem Probelauf noch in 1.0.0: Suchanfragen verlangen Wörter statt Wortfolge, Cache verfällt nach 40 Tagen,
kurze HTTP 429 werden wiederholt, optionale Quelle hält den Lauf höchstens drei Versuche offen.
