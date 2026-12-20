import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { appLandmarks, type Landmark } from '../../src/domain/repCounter'
import { aufnahme } from './aufnahme'
import { alleRegeln, zaehle } from './zaehler'

/**
 * Prüfung R12.18: Prüfstand und Prüfmodus zählen mit denselben Punkten wie
 * die App.
 *
 * Die App bekommt aus `detect` (src/lib/pose.ts) nur x, y und Sichtbarkeit.
 * Der Prüfstand R12.3 gab dem Zähler bis R12.18 die rauschfreie Tiefe des
 * Generators mit, der Echtgeräte-Prüfmodus die geschätzte Tiefe aus
 * `detectPose`. Mit Tiefe ordnet `frameView` eine Aufnahme von schräg (45°)
 * als «schräg» ein, ohne Tiefe oft als «von vorn» — gezählt wird dann
 * anders. Beide prüften also einen Zähler, den die App nicht hat.
 */

const regel = (id: string) => alleRegeln().find((r) => r.id === id)!

test.describe('Zählen wie in der App: ohne Tiefe (R12.18)', () => {
  test('appLandmarks: x, y, Sichtbarkeit wie `detect`, keine Tiefe', () => {
    const lm: Landmark[] = [{ x: 0.4, y: 0.5, z: -0.2, visibility: 0.9 }, { x: 0.6, y: 0.5, z: 0.1 }]
    expect(appLandmarks(lm)).toEqual([{ x: 0.4, y: 0.5, visibility: 0.9 }, { x: 0.6, y: 0.5, visibility: undefined }])
    expect(appLandmarks(lm)!.every((p) => !('z' in p) || p.z === undefined)).toBe(true)
    expect(appLandmarks(null)).toBeNull()
  })

  test('Prüfstand: zaehle() zählt ohne Tiefe; mit Tiefe nur auf ausdrücklichen Wunsch', () => {
    // Schräg (45°): hier entscheidet die Tiefe über die Ansicht. Klimmzug unter der Regel Schulterdrücken
    // und Kreuzheben (rumänisch) unter hip_hinge — im Versuch R12.18 je deutlich verschieden mit/ohne Tiefe.
    const faelle = [
      { uebung: 'klimmzug', regel: 'shoulder_press' },
      { uebung: 'rumaenisches_kreuzheben', regel: 'hip_hinge' },
    ]
    let verschieden = 0
    for (const f of faelle) {
      const a = aufnahme({ uebung: f.uebung, perspektive: 'schraeg', koerper: 'mittel', seed: 102 })
      expect(a.bilder.some((b) => b.punkte?.some((p) => (p as Landmark).z != null)), 'Generator liefert Tiefe').toBe(true)
      const ohneTiefe = { ...a, bilder: a.bilder.map((b) => ({ ...b, punkte: b.punkte ? b.punkte.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility })) : null })) }
      const app = zaehle(a, regel(f.regel)).ereignisse
      // Standard = wie die App (Punkte ohne Tiefe).
      expect(app, `${f.uebung} × ${f.regel}`).toEqual(zaehle(ohneTiefe as typeof a, regel(f.regel)).ereignisse)
      if (zaehle(a, regel(f.regel), false, { mitTiefe: true }).ereignisse.length !== app.length) verschieden++
    }
    // Die Wahl ist nicht folgenlos: mindestens ein Fall zählt mit Tiefe anders.
    expect(verschieden).toBeGreaterThan(0)
  })

  test('Prüfmodus (CameraCounter): gezählt wird im Standard ohne Tiefe, mit und ohne Prüfmodus gleich', () => {
    // Seit R12.19a geht jedes Bild durch die Vorverarbeitung (`motionSession.stepSession`); die Tiefe
    // (`raw`, `world`) geht hinein, das Standardverfahren 2D zählt aber ohne sie (`tests/motion/einWeg.spec.ts`).
    // Mit und ohne Prüfmodus ist es derselbe Aufruf — der Prüfmodus zählt nur zusätzlich parallel mit.
    const code = readFileSync('src/features/workout/CameraCounter.tsx', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code).toMatch(/const res = active\.detectPose\(v, now\)\s*\n\s*raw = res\?\.image \?\? null/)
    expect(code).not.toMatch(/lm = res\?\.image/)
    expect(code).not.toMatch(/if \(tel\) \{\s*\n[^}]*detectPose/)
    expect(code).toMatch(/landmarks: raw \?\? lm/)
    // Zähler und Merkmale lesen die Punkte des Hauptverfahrens aus derselben Sitzung.
    expect(code).toMatch(/stepSession\(session\.current, \{ t: now \/ 1000, aspect, image: raw, world \}, \{ count: counting \}\)/)
    expect(code).toMatch(/lm = stepped\.landmarks/)
    expect(code).toMatch(/pushBiomechFrame\(bio\.current, now \/ 1000, lm, null, aspect\)/)
    // Hauptverfahren ohne Prüfmodus: der Standard (2D, ohne Tiefe).
    expect(code).toMatch(/startSession\(rule, \{ method, parallel: telemetryRef\.current != null \}\)/)
    expect(readFileSync('src/features/plan/SetLogger.tsx', 'utf8')).not.toMatch(/<CameraCounter[^>]*\bmethod=/)
  })
})
