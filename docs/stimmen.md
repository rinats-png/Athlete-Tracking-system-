# Stimmen: fest eingebaute Ansagen

Stand 28.10.2026. Entscheidung des Auftraggebers (F5 in
`docs/training-starten.md`): Phasenwechsel werden angesagt, mit einer
weiblichen und einer männlichen Stimme, die fester Bestandteil der App sind.

## Was es gibt

- **Zwei Stimmen** in allen 8 Sprachen (de, en, fr, es, nl, da, sv, nb):
  Frau («Stephanie v2») und Mann («Justin Harris») aus der Stimmbibliothek
  von ElevenLabs, erzeugt am 28.10.2026 mit dem Sprachmodell v4 von
  ElevenLabs (mehrsprachig, Norwegisch eingeschlossen).
- **Baukasten je Sprache und Stimme (74 Dateien):** 21 feste Sätze, die Zahlen
  1–50 und drei Wörter, die vor eine Zahl gestellt werden («Runde 3»,
  «Intervall 6», «Kilometer 21»). Kennungen in `src/lib/voiceClips.ts`.
- **Dateien:** `public/voice/<sprache>/<f|m>/<kennung>.mp3`, Mono, 22,05 kHz,
  gleiche Lautheit (RMS −16 dBFS, Spitzen unter −1 dBFS), zusammen rund 5 MB.

| Kennung | Deutsch |
|---|---|
| go | Los! |
| rest | Pause. |
| jogRest | Trabpause. |
| done | Geschafft! |
| allIntervals | Alle Intervalle geschafft. |
| last100 | Noch hundert Meter. |
| lastRound | Letzte Runde. |
| halfway | Halbzeit. |
| last3 / last5 / last10 | Letzte drei / fünf / zehn Sekunden. |
| nextSet | Nächster Satz. |
| nextExercise | Nächste Übung. |
| restOver | Pause vorbei. |
| start | Training startet. |
| saved | Training gespeichert. |
| paused | Pausiert. |
| resumed | Weiter geht's. |
| faster / slower / onPace | Etwas schneller. / Etwas langsamer. / Im Zieltempo. |
| wRound / wInterval / wKm | Runde / Intervall / Kilometer |
| n1 … n50 | 1 … 50 |

Die Texte der anderen Sprachen stehen in `scripts/voice/phrases.py` und entsprechen den
i18n-Schlüsseln `workout.*.say.*`.

## Wo angesagt wird

| Stelle | Ansage |
|---|---|
| Rundenuhr (`ClockScreen`) | «Los!» bei Runde 1 und AMRAP, «Runde n», «Letzte Runde», «Pause», «Letzte 3/5/10 Sekunden», «Geschafft!» |
| Lauf mit Intervallen (`RunScreen`) | «Intervall n», «Trabpause», «Noch hundert Meter», «Alle Intervalle geschafft» |
| Intervallblöcke im Player (`SessionPlayerScreen`) | «Los!», «Pause», «Geschafft!» |
| Satzpause (`SetLogger`) | «Pause vorbei» |

Sätze wie «Etwas schneller», «Kilometer n», «Nächster Satz» liegen bereit für
die Zielpace-Führung und die Kamerazählung (Zahlen) und werden dort genutzt,
wo die Funktion sie auslöst.

## Wie es abläuft

1. Der Start-Tipp schaltet den Audiokontext frei (iOS) und lädt die Dateien
   der eingestellten Sprache und Stimme im Hintergrund (`preloadVoice`).
2. Eine Ansage (`announce(cue, text, sprache)`) spielt die Dateien
   hintereinander über denselben Audiokontext wie die Töne.
3. Fehlt etwas (Systemstimme gewählt, Zahl über 50, Datei nicht geladen,
   Sprache ohne Stimme), spricht die Sprachausgabe des Geräts den Text aus
   i18n. Töne und Vibration kommen immer.
4. Der Service Worker legt die Dateien im Zwischenspeicher `voice` ab; danach
   laufen die Ansagen ohne Netz. Sie stehen nicht im Vorab-Speicher (nur die
   genutzte Sprache und Stimme wird geladen).

**Einstellung:** Profil → Training → «Stimme der Ansagen»: Frauenstimme
(Vorgabe), Männerstimme, Stimme des Geräts (`kydon.workout.voiceKind`).

## Rechte

Erzeugt mit einem bezahlten Zugang bei ElevenLabs; die Nutzungsbedingungen
erlauben die kommerzielle Nutzung erzeugter Audiodateien auf bezahlten
Plänen. Die beiden Stimmen stammen aus der Stimmbibliothek (Voice Library);
deren Nutzung für erzeugte Inhalte ist mit dem Plan abgedeckt. Eintrag in
`docs/fremdquellen.md`. Vor dem Marktstart: Plan und Bedingungen zum
Erzeugungsdatum ablegen (Nachweis).

## Neu erzeugen

Alle Sätze einer Sprache in einem Durchgang, getrennt durch `[long pause]`,
dann an der Stille geschnitten (Prüfung: genau 24 Sätze bzw. 51 Zahlen, sonst
abweichende Stilleschwelle). Werkzeuge in `scripts/voice/`: `phrases.py`
(Texte), `seg.py` (Schnitt), `cut.py raw/ → public/voice` (Rohaufnahmen als
`raw/<f|m>_<sprache>_<ph|num>.mp3`; Python mit numpy, scipy, soundfile).
Prüffall: `tests/voiceClips.spec.ts` (jede Datei in jeder Sprache und Stimme).
