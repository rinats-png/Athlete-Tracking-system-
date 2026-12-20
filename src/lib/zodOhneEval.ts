/**
 * Prüfregeln ohne Codeerzeugung (R12.19h).
 *
 * zod 4 baut für Objektschemata einen schnelleren Prüfer mit `new Function`
 * und probiert dafür beim ersten Schema einmal aus, ob die Seite das darf.
 * Unter der Inhaltsrichtlinie der Auslieferung (`script-src` ohne
 * 'unsafe-eval') darf sie es nicht: die Probe scheitert still, meldet aber
 * bei jedem Start einen CSP-Verstoß («Refused to evaluate a string as
 * JavaScript»). Geprüft wird danach ohnehin ohne den schnellen Weg — hier
 * wird er nur von Anfang an ausgeschaltet, damit die Probe gar nicht läuft
 * und echte Verstöße nicht im Rauschen untergehen.
 *
 * Muss vor dem ersten Schema laufen: src/main.tsx bindet die Datei gleich
 * nach dem Speicherumzug ein.
 */
import { z } from 'zod'

z.config({ jitless: true })
