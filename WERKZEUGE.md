# Werkzeuge: nur den passenden Abschnitt lesen

Vorrang: was schon da ist. Git, ripgrep, TypeScript-Werkzeuge, Playwright, axe-core, zod, eigene Zufallstests,
`koord.mjs lauf` (Wiederverwendung) und `koord.mjs log` (Kurzfassung langer Prüfausgaben).
Jedes weitere Werkzeug erst nach Prüfung von Herkunft, fester Version, Lizenz, Rechten, Netzverkehr, Hooks und Rückbau;
keine globale Installation, keine neue Bibliothek ohne Freigabe des Betreibers. Ergebnis der Erstprüfung folgt unten.

## Erstprüfung der 46 Projekte (23.12., nur Projektseiten gelesen, nichts installiert)

| Befund | Projekte |
|---|---|
| Schon im Einsatz | playwright, axe-core, zod |
| Idee übernommen (ohne Installation: `koord.mjs log`, kurze Regeln, kleine Diffs) | rtk, sqz, token-efficiency, probe, ponytail, addyosmani/agent-skills, andrej-karpathy-skills |
| Später, nur mit Freigabe als neue Entwicklungsabhängigkeit | ast-grep, scip-typescript, toon, fast-check, lighthouse, playwright-cli |
| Zurzeit nicht (globale Installation, Hooks/MCP, Schlüssel, Netzdienst, Docker oder zweiter Testläufer) | die übrigen |

Hinweise: rtk nennt neben Apache-2.0 auch BUSL-1.1; serena GPL-3.0; context-mode ELv2. Vor jeder Nutzung Lizenz neu prüfen.
Der lokale Supabase-Stack der Prüfungen bleibt wie bisher.
