# Koordination der Cloud-Sitzungen

Dieser Zweig enthält nur die Auftragsliste, das Verzeichnis der Prüfläufe und Übergaben. Kein Produktcode, nie zusammenführen.

```bash
git fetch origin cloud/koordination && git show FETCH_HEAD:koord.mjs > <arbeitsordner>/koord.mjs
node koord.mjs liste                          # wer macht was, mit Warnungen
node koord.mjs nimm <ID> "<Sitzung>"          # Übernahme; der Zweite wird abgewiesen
node koord.mjs puls <ID> "<Sitzung>" "<neues Ergebnis>" [status] [commit]
node koord.mjs uebergabe <ID> "<Sitzung>" <datei.md>
node koord.mjs bau <ordner>                   # Bau mit Stempel
node koord.mjs lauf <log> <port> <bau> <sek> <arbeiter> <projekt> <tests…>
```

**Regeln**

1. Ohne übernommenen Auftrag keine Codeänderung. Eine Datei hat höchstens einen schreibenden Auftrag; das prüft `nimm`.
   Prüfaufträge (`art: pruefung`) dürfen denselben Gegenstand mehrfach haben, Unabhängigkeit ist gewollt.
2. `puls` nur bei neuem Ergebnis: Commit, behobener Fall, Urteil, neuer Befund. Ein Lebenszeichen ist kein Fortschritt.
3. Nach 90 Minuten Umfang prüfen. Ab drei Kontextverdichtungen Übergabe schreiben, ab fünf am nächsten sicheren Punkt übergeben.
   Ausnahmen mit Begründung im `puls`.
4. Übergabe, höchstens zwei Seiten: Auftrag und Stand · Dateien und Commits · Entscheidungen · offene Fehler ·
   schon geprüfte Lösungswege · reproduzierbare Fälle · nächster Schritt.
5. Prüfläufe über `lauf`. Derselbe Lauf (Arbeitsbaum, Tests, Browser, Umgebung, Datenbankstand, Saat) wird
   wiederverwendet oder abgewiesen, wenn er schon läuft. Bewusste Wiederholung: `--neu="Grund"`. Eine unabhängige Prüfung
   darf immer selbst laufen lassen.
6. Kleine Änderung: zuerst betroffene Fälle. Voller Lauf nur auf Integrationsständen, ausgelöst von der Koordination.
7. Neue Saat ist ein neuer Lauf. Ein Fund wird ein fester Fall mit seiner Saat.
8. Status: offen · in Arbeit · Übergabe · fertig · geprüft · integriert · erledigt · verworfen.

Der Zweig ist öffentlich: keine Zugangsdaten, keine personenbezogenen Angaben, keine Modellnamen, keine E-Mail-Adressen.
