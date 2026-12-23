# Übergabe NL-1

**Ziel:** Fremdprüfung von b-nachladen-klein und b-kontosicht, dann Rückfrage bei Bestand ohne Besitzer.

**Stände:** cloud/b-nachladen-klein 60ebbc06 (V5/V8 behoben); cloud/b-kontosicht dddbb212; cloud/s-abgleich-browser (Bericht docs/pruefung-abgleich-browser.md).

**Befund Sprache:** Abbruch des vorgezogenen Abrufs nach 300 ms und 2 s ist auf 0567e080 grün. Rot (3 von 3) ist dort der Fall, in dem der eigene Abruf der App der erste ist und abreisst (abnahme-ladezeit, «reisst auf einem ausgelasteten Gerät»). Auf 60ebbc06 grün.

**Nächster Schritt, Rückfrage (Auftrag der Koordination, nicht begonnen):**
- claimStore (syncState.ts) übernimmt herrenlosen Bestand still; keepOrphan (parkedStore.ts) legt ihn schon beiseite, wenn für das Konto einer wartet.
- Solange kein Besitzer feststeht: nichts lesen, nichts senden (Muster storeIsForeign in loadData/saveData). Ja: claimStore. Nein: beiseitelegen, nichts löschen. Dazu «Abmelden».
- Leerer oder reiner Demo-Bestand: nicht fragen. Schliesst localStorage geräumt / nur Zweitschrift ein.
- 8 Sprachen. Fall mit test.fail in kontobindung.spec.ts, «abgemeldet aktualisiert».
- Reproduktion: KYDON_ALT=<Bau fcb5f5c8> KYDON_RUECK=<Bau 770a6d40>, beide je im eigenen Ordner mit dessen bau.sh.
- Dateien gehören P0-C (31562e41): vorher abstimmen und zusammenführen.

**Rest:** Firefox 4 rot (NS_BINDING_ABORTED), ohne Ursache. abnahme-ladezeit «Trainer» auf b-kontosicht rot, bis b-nachladen-klein dazukommt. Kein voller Telefonlauf.
