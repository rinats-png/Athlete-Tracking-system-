# Übergabe Architekturprüfung Abgleich, P0-A2

Stand 23.12.2026. Die Vorgängersitzung ist nach zehn Verdichtungen abgelöst.

- **Ziel:** Tagesregel ohne stillen Verlust, der Server darf dazugehören (Auftrag 12, Abschnitt B). Prüfen muss jemand anderes.
- **Stände:** `cloud/p0-a2` = Behebung der Reste 1 und 2 (`91d69116`) plus `tests/verlustablaeufe.spec.ts`. Vorschlag, Modell und Migration B: `cloud/s-architektur`. Gegenlesen: `cloud/abnahme-abgleich` `bb8f7f95`.
- **Nachstellen:** `KYDON_NO_SERVER=1 npx playwright test tests/verlustablaeufe.spec.ts --project=phone --workers=1` (halbe Minute). Auf `e850eea8` 129 von 129 rot, auf `cloud/p0-a2` keiner. Suche nach neuen Abläufen: [lagen-suche](werkzeuge/lagen-suche.spec.ts.txt) als `tests/*.spec.ts` ablegen, `GEZIELT=1 VON=0 ANZ=260`.
- **Befund:** Der verbleibende Rest (18 rote Startwerte) kommt daher, dass Ablösungen nicht festgehalten sind.
- **Verworfen:** Kennung aus dem Datum; Tagesregel in der bisherigen Form; «alles oder nichts» beim Schreiben; Sperren und Löschen in einer Transaktion.
- **Vorsicht:** höchstens 230 Geräteläufe je Prozess, sonst reicht der Speicher nicht. Ohne Bau scheitern alle Browserfälle, das ist kein Befund.
- **Nächster Schritt:** Regeln T1 bis T5 aus dem [Vorschlag](VORSCHLAG-TAGESENTSCHEIDUNG.md) ins Modell nehmen, mit alter App und Auslöser am Server, zwei bis fünf Geräte, bis sechs Schritte, Prüfer vom Verfahren getrennt. Hält es nicht, anhalten. Danach die Liste aus Abschnitt B.
- **Entscheidet der Betreiber:** Migration B; Auslieferung.
