# Zwischenlösung zu TW-i und TW-j (nicht eingebaut)

**Überholt am 24.12.:** Die feste Personenkennung ist auf `cloud/abgleich-abschluss` gebaut (Schema 58). Der Patch passt dort nicht mehr und wird nicht gebraucht.

Der Betreiber hat die feste Personenkennung bestätigt. Dieser Patch ist nur die Rückfallebene, falls sie sich verzögert.

- **Datei:** `tw-ij-zwischenloesung.patch`. Sie passt auf den Kern **mit** dem Kontowechsel (`cloud/p0-kontowechsel` ccabc333, Schema 57), nicht auf `32037fca` allein: `git apply --3way docs/sprint/tw-ij-zwischenloesung.patch`.
- **Fehler:** Steht im eigenen Konto unter der alten Kennung inzwischen jemand anderes, übernimmt `learnBirths` dessen Anlagezeitpunkt für die eigene Person im Team. Zwei Menschen werden einer.
- **Lösung:** Nie raten. Gibt es keinen gemeinsamen Anlagezeitpunkt, wird nichts übernommen (`learnBirths` entfällt).
- **Preis:** Bei einem echten Zweifel ruht der Gesundheitsabgleich im Team für diese Person, bis sie eindeutig ist. Gefragt wird nicht.
- **Geprüft, nur im Nachbau:** Anlagezeiten, offene Frage, mitgenommene Gesundheitszeilen: 60 grün. Voller Lauf, Browser und echter Stapel nicht geprüft.
