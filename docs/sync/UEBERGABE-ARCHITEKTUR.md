# Übergabe Architekturprüfung Abgleich

Stand 23.12.2026, Zweig `cloud/s-architektur`.

- **Ziel:** gemeinsame Ursachen stiller Verluste finden, kleinste belastbare Korrektur vorschlagen.
- **Fertig:** Prüfung, Datenregeln, Korrekturvorschlag; Migration B als Entwurf (`59860090`); [Vorschlag zur Tagesentscheidung](VORSCHLAG-TAGESENTSCHEIDUNG.md) mit Modell; Behebung der bekannten Reste 1 und 2 auf `cloud/p0-leerwert` `91d69116`.
- **Nachstellen:** `KYDON_NO_SERVER=1 KYDON_TIEFE=6 npx playwright test tests/tagesentscheidung-modell.spec.ts --project=phone --workers=1` (gut eine Minute). Behebung: `tests/bekannte-reste.spec.ts`.
- **Verworfen:** Kennung aus dem Datum (kein klarer Gewinn); Tagesregel in der bisherigen Form (rot bei sechs Schritten); fünfte Bedingung am Server (mit festgehaltener Entscheidung unnötig); Sperren und Löschen in einer Transaktion (verklemmt sich).
- **Vorsicht beim Messen:** Höchstens etwa 230 Geräteläufe je Prüflauf, sonst reicht der Speicher nicht. Ohne Bau (`KYDON_NO_SERVER=1`) scheitern alle Browserfälle, das ist kein Befund.
- **Nächste Schritte:** alte App und Umstellung vorhandener Tage ins Modell; unabhängige Prüfung von Regel und Prüfer; Migration B mit der Ergänzung am echten Stapel messen.
- **Entscheidet der Betreiber:** Migration B ja oder nein; ab wann alte Fassungen abgewiesen werden; ausliefern mit dem benannten Rest oder auf die Tagesentscheidung warten.
