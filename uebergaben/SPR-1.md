# Übergabe SPR-1 (Korrekturen)

**Ziel:** Sprungprofil-Sperre nach Mindestlast, Pflichttexte, K3-1.

**Stand:** `cloud/b-texte-pflicht` 8aa01fb2 (gepusht), enthält basis-12 92e98297 und `cloud/b-k3-basis` 9c8113bd.

**Änderung seit bcc6760f:** Schwelle halbe Körpermasse − 2,5 kg (`fieldPhysiology.ts`), kein Pmax über 100 W/kg (zusätzlich zum Auftrag), zwei getrennte Gründe (`entryHints.ts`), keine Zahl und keine Aufforderung in den Texten, kein Ziel beim Sprungprofil (`GoalBlock.tsx`), `dimsNoReference` neu. Die 5,8-%-Sperre ist entfallen.

**Nachweis:** 470 betroffene Fälle grün, lint, checkLocale (7), Bau ok.

**Offen:** Gegenlesen RefDB2; voller Lauf und a11y-axe, Reflow, Ladezeit erst auf einem Integrationsstand. Fachperson: 50 % für Jugendliche und Ungeübte (auch das Beispiel in der Anleitung), `docs/offen.md`.

**Verworfen:** 40 % als Schwelle; 1-cm-Grenze statt Obergrenze (liess über 200 W/kg durch).

**Nächster Schritt:** Befund der Gegenprüfung einarbeiten. `cloud/b-k3-rest` auf origin unverändert lassen; Rechtstexte nicht anfassen.
