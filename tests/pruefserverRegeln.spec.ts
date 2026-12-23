import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
// @ts-expect-error — Prüfskripte sind bewusst reines JavaScript (wie scripts/auditPolicies.mjs).
import { kopfFuer, leseHeaders, leseRedirects, musterZuRegex, pruefeErkennung, starte } from '../scripts/auslieferungsServer.mjs'

/**
 * R12.19h: Regeln des auslieferungsnahen Prüfservers, ohne Browser und ohne Server.
 * (Läuft in der normalen Konfiguration, auch mit KYDON_NO_SERVER=1.)
 *
 * Liest der Server `_headers` falsch, prüfen alle Auslieferungsfälle gegen
 * falsche Kopfzeilen — dieser Fall hält die Lesart fest.
 */

type Regel = { muster: string; kopf: [string, string][] }

test.describe('Prüfserver: Lesart von _headers und _redirects', () => {
  test('Pfadmuster wie Netlify: * als Rest, :name als ein Segment', () => {
    expect(musterZuRegex('/*').test('/')).toBe(true)
    expect(musterZuRegex('/*').test('/plan/hantelweg')).toBe(true)
    expect(musterZuRegex('/assets/*').test('/assets/a/b.js')).toBe(true)
    expect(musterZuRegex('/assets/*').test('/assetsx/a.js')).toBe(false)
    expect(musterZuRegex('/sw.js').test('/swajs')).toBe(false)
    expect(musterZuRegex('/plan/:id').test('/plan/7')).toBe(true)
    expect(musterZuRegex('/plan/:id').test('/plan/7/x')).toBe(false)
  })

  test('alle passenden Regeln gelten; gleiche Kopfzeile mehrerer Regeln wird verbunden', () => {
    const regeln = leseHeaders('/*\n  X-A: 1\n  Cache-Control: no-cache\n# Kommentar\n/assets/*\n  Cache-Control: immutable\n  X-B: 2\n')
    const k = kopfFuer(regeln, '/assets/x.js') as Map<string, { name: string; wert: string }>
    expect(k.get('x-a')?.wert).toBe('1')
    expect(k.get('x-b')?.wert).toBe('2')
    expect(k.get('cache-control')?.wert).toBe('no-cache, immutable')
    expect((kopfFuer(regeln, '/index.html') as Map<string, unknown>).has('x-b')).toBe(false)
  })

  test('die echte public/_headers: jede Kopfzeile wird gelesen, keine geht verloren', () => {
    const text = readFileSync('public/_headers', 'utf8')
    const regeln = leseHeaders(text) as Regel[]
    const zeilen = text.split('\n').filter((z) => /^\s+[A-Za-z-]+:\s/.test(z) && !z.trim().startsWith('#'))
    expect(regeln.flatMap((r) => r.kopf)).toHaveLength(zeilen.length)
    expect(regeln.map((r) => r.muster)).toEqual(['/*', '/sw.js', '/index.html', '/assets/*'])
    const dok = kopfFuer(regeln, '/') as Map<string, { wert: string }>
    expect(dok.get('content-security-policy')?.wert).toContain("media-src 'self' blob:")
    expect(dok.get('permissions-policy')?.wert).toContain('camera=(self)')
  })

  test('_redirects: Umschreiben und Weiterleitung, erzwungene Regeln', () => {
    const r = leseRedirects('# SPA\n/*  /index.html  200\n/alt  /neu  301!\n/x /y\n')
    expect(r).toHaveLength(3)
    expect(r[0]).toMatchObject({ von: '/*', nach: '/index.html', status: 200, erzwungen: false })
    expect(r[1]).toMatchObject({ status: 301, erzwungen: true })
    expect(r[2]).toMatchObject({ status: 301, erzwungen: false })
    expect(leseRedirects(readFileSync('public/_redirects', 'utf8'))).toEqual([
      expect.objectContaining({ von: '/assets/*', nach: '/fehlt.txt', status: 404 }),
      expect.objectContaining({ von: '/*', nach: '/index.html', status: 200 }),
    ])
  })

  test('Bau ohne Erkennung (kein public/mediapipe, keine Modelle): der Server startet nicht', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'kydon-ohne-erkennung-'))
    writeFileSync(path.join(dir, 'index.html'), '<!doctype html>')
    writeFileSync(path.join(dir, '_headers'), '/*\n  X-A: 1\n')
    expect(pruefeErkennung(dir)).toEqual(['mediapipe/vision_wasm_internal.js', 'mediapipe/vision_wasm_internal.wasm', 'models/pose_landmarker_lite.task', 'models/pose_landmarker_full.task'])
    // Leere Platzhalter zählen nicht.
    mkdirSync(path.join(dir, 'models'))
    writeFileSync(path.join(dir, 'models/pose_landmarker_lite.task'), '')
    expect(pruefeErkennung(dir)).toContain('models/pose_landmarker_lite.task')
    expect(() => starte({ dir, port: 0, host: '127.0.0.1' })).toThrow(/Bau ohne Erkennung/)
  })
})
