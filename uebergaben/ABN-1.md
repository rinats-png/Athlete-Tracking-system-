# Übergabe ABN-1 (unabhängige Abnahme)

**Ziel:** Pakete gegen Abschnitt G und die Matrix prüfen, belegen, melden. Nichts beheben, nichts «abgenommen» nennen ohne Nachweis.

**Sicherer Stand:** cloud/s-abnahme e5d8cb95. Bericht docs/sprint/ABNAHME-PAKETE.md (letzter Abschnitt), ABNAHME-G.md, ABNAHMEMATRIX.md. Alles gepusht.

**Reproduktion:** bau.sh und lauf.sh; eigene Fälle tests/abnahme-*.spec.ts auf cloud/s-abnahme-<teil>. Mängel als test.fail. Firefox und WebKit nur über einen Push auf cloud/browserlauf-2 (bricht den laufenden Lauf ab).

**Befund:** 25 Pakete, abgenommen 0, abnahmefähig 13. Offene Mängel: K-043-1 und ZK-1 (schwer), K-050-3, MF-1, -2, -5, RT-2, -3, PF-1, ZK-2 bis -5, VG-1, -2, PW-5, PR-6, A13-2, -4, A14-1 bis -4, -12, TF-1, -2, RS-2, PZ-1.

**Verworfen:** rs1-Fehler in Firefox und WebKit sind Prüffallfehler (Seitenwechsel beim Laden), kein App-Mangel.

**Nächster Schritt:**
1. Browserlauf 51396645001 auswerten (rs1, pz, hu, k3-2).
2. Endgültiger Abgleichs-Commit geht vor, sobald genannt; danach A19.
3. Nachprüfen: cloud/b-kasse, cloud/b-bedienung, PF-1, VG, PR-6, PW-5, MF, TF.
4. cloud/g-lauf erst auf Wort der Koordination.
