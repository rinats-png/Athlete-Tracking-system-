import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { formatSigned } from '../src/lib/format'
import { barLossLine } from '../src/domain/barPath'
import { APP_LOCALES } from '../src/i18n/locales'

/**
 * Vorzeichen in allen Analysebereichen und acht Sprachen (R12.19c,
 * docs/r12/tempo.md §5 Fundliste). Rein, ohne Browser.
 */

function walk(d: unknown, p = ''): [string, string][] {
  if (typeof d === 'string') return [[p, d]]
  if (d && typeof d === 'object') return Object.entries(d).flatMap(([k, v]) => walk(v, p ? `${p}.${k}` : k))
  return []
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : []
  })
}

test.describe('Zahl mit Vorzeichen', () => {
  test('formatSigned: «+» über 0, Minus der Sprache darunter, kein Vorzeichen bei (gerundet) 0', () => {
    for (const l of APP_LOCALES) {
      expect(formatSigned(5, l, 0), l).toMatch(/^\+5$/)
      expect(formatSigned(-5, l, 0), l).toMatch(/^[−-]5$/)
      // Vorher: `${v > 0 ? '+' : ''}${formatNumber(v)}` ergab «-0,0».
      expect(formatSigned(-0.04, l, 1), l).toMatch(/^0[.,]0$/)
      expect(formatSigned(0.04, l, 1), l).toMatch(/^0[.,]0$/)
      expect(formatSigned(-12.34, l, 1), l).toMatch(/^[−-]12[.,]3$/)
      expect(formatSigned(null, l, 1)).toBe('—')
    }
  })

  test('kein Vorzeichen mehr von Hand vor formatNumber/toFixed in src', () => {
    const bad: string[] = []
    for (const f of files('src')) {
      if (f.includes('i18n')) continue
      const lines = readFileSync(f, 'utf-8').split('\n')
      lines.forEach((line, i) => {
        // `${v > 0 ? '+' : ''}${formatNumber(v …)}` und `${v > 0 ? '+' : ''}${v.toFixed(…)}`: «-0,0», fremdes Dezimalzeichen.
        if (/\? '\+' : ''\}\$\{(formatNumber\(|[\w.]+\.toFixed\()/.test(line)) bad.push(`${f}:${i + 1}`)
        // Zweizeilige Form in JSX: `{v > 0 ? '+' : ''}` gefolgt von formatNumber/toFixed.
        if (/\{[\w.]+ > 0 \? '\+' : ''\}\s*$/.test(line) && /formatNumber\(|\.toFixed\(/.test(lines[i + 1] ?? '')) bad.push(`${f}:${i + 1}`)
      })
    }
    expect(bad).toEqual([])
  })
})

test.describe('Vorlagen mit festem Vorzeichen', () => {
  /**
   * Jede Vorlage mit «−{{…}}» oder «+{{…}}» in irgendeiner Sprache, geprüft samt
   * der Stelle, die sie füllt (Fundliste in docs/r12/tempo.md §5). Eine neue
   * solche Vorlage muss hier mit Begründung eingetragen werden.
   */
  const REVIEWED: Record<string, string> = {
    'barPath.phase.dip': 'dropPct = Abfall nach dem ersten Gipfel, ≥ 0 (barPath.ts)',
    'barPath.result.loss': 'nur über barLossLine mit percent > 0',
    'cockpit.effect.above_noise_down': 'Math.abs, Richtung im Schlüssel (cockpit.ts)',
    'cockpit.effect.above_noise_up': 'Math.abs, Richtung im Schlüssel',
    'deviceCheck.runs.overUnderValue': 'Zählungen zu viel/zu wenig, beide ≥ 0',
    'motionLog.bar.loss': 'nur über barLossLine mit percent > 0',
    'motionTrend.change.higher': 'Math.abs, Richtung im Schlüssel (MotionTrendPanel)',
    'motionTrend.change.lower': 'Math.abs, Richtung im Schlüssel',
    'sportAnalysis.combat.decay': 'Math.abs, decayUp bei negativem Wert (14729ce)',
    'sportAnalysis.combat.decayUp': 'Math.abs',
    'workout.camera.gain': 'lossLine: −percent bei negativem Verlust (R12.18); in der Oberfläche seit R12.19c durch workout.camera.pace ersetzt',
    'workout.camera.loss': 'lossLine: nur percent ≥ 0; in der Oberfläche seit R12.19c ersetzt',
    'year.cardSentenceGain': 'biggestGain nur mit changePercent > 0 (yearReview.ts)',
    'year.drop': 'Math.abs',
    'year.gain': 'biggestGain nur mit changePercent > 0',
  }

  test('Bestand der Vorlagen mit Vorzeichen vor einem Platzhalter ist geprüft', () => {
    const found = new Set<string>()
    for (const l of APP_LOCALES) {
      for (const f of [`${l}.json`, `${l}.extra.json`]) {
        for (const [k, v] of walk(JSON.parse(readFileSync(`src/i18n/${f}`, 'utf-8')))) {
          // Vorzeichen direkt vor dem Platzhalter, nicht der Bis-Strich einer Spanne «{{a}}–{{b}}».
          if (/(^|[^}\w])[−+-]\s?\{\{/.test(v.replace(/\}\}\s?[–-]\s?\{\{/g, '}}..{{'))) found.add(k)
        }
      }
    }
    expect([...found].sort()).toEqual(Object.keys(REVIEWED).sort())
  })

  test('Platzhalter, die schon ein Vorzeichen tragen, stehen ohne festes Vorzeichen', () => {
    // Die Zeilen der Tempozeile (R12.19c) und des Technikfeedbacks füllen {{delta}} bzw. {{percent}} mit `signed`.
    for (const l of APP_LOCALES) {
      const d = JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf-8'))
      for (const v of [d.workout.camera.pace.detailCon, d.workout.camera.pace.detailTotal, d.workout.camera.pace.detailRom, d.feedback.detail.rom, d.feedback.detail.history]) {
        expect(v, l).not.toMatch(/[−+±-]\s?\{\{(delta|percent)\}\}/)
      }
    }
  })
})

test.describe('Hantel: Tempoverlust gegen die schnellste Wiederholung', () => {
  test('letzte am schnellsten: eigene Zeile statt «im Messfehler (±0)»', () => {
    expect(barLossLine({ percent: 0, bandPct: 0, withinNoise: true })).toEqual({ key: 'fastest' })
    // Nur aus fremden Daten möglich: die letzte war nicht langsamer.
    expect(barLossLine({ percent: -3, bandPct: 4, withinNoise: true })).toEqual({ key: 'fastest' })
    expect(barLossLine({ percent: 5, bandPct: 8, withinNoise: true })).toEqual({ key: 'noise', band: 8 })
    expect(barLossLine({ percent: 25, bandPct: 8, withinNoise: false })).toEqual({ key: 'loss', percent: 25, band: 8 })
    expect(barLossLine(null, 'lastUnmeasured')).toEqual({ key: 'lastUnmeasured' })
    expect(barLossLine(null, 'fewReps')).toEqual({ key: 'fewReps' })
    expect(barLossLine(null)).toEqual({ key: 'none' })
  })

  test('Texte in allen acht Sprachen', () => {
    for (const l of APP_LOCALES) {
      const d = JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf-8'))
      expect(typeof d.barPath.result.lossFastest, l).toBe('string')
      expect(typeof d.motionLog.bar.lossFastest, l).toBe('string')
    }
  })
})
