import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { moveWarnings, redistributeMissed } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'

/** Befunde der unabhängigen Prüfung zum Produktpaket: reine Fachlogik und Bauskript (ohne Seite). */

const NOW = '2026-11-01T00:00:00.000Z'
const sitzung = (id: string, day: number, over: Record<string, unknown> = {}) => ({ id, day, weekFrom: 1, weekTo: 1, kind: 'open', ruleId: null, ruleVersion: null, primaryIntent: 'MAX_STRENGTH', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: null, highIntensity: true, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false, ...over })
const block = (sessions: unknown[], eventDay: string | null = null) => ({ id: 'b', family: 'hybrid', disciplineId: 'hyrox', phase: 'BUILD', startDay: '2026-11-09', weeks: 3, retestMetrics: [], templateId: null, eventDay, sessions, completions: [], status: 'active', createdAt: NOW, updatedAt: NOW }) as unknown as StoredTrainingBlock
const konflikt = (r: ReturnType<typeof redistributeMissed>) => r.placements.flatMap((p) => moveWarnings(r.block, p.sessionId, p.planned, p.to).filter((w) => w !== 'outside_block'))

test('M4: harte Einheiten kommen nicht in die zwei Tage vor dem Wettkampf', () => {
  const r = redistributeMissed(block([sitzung('a', 1)], '2026-11-20'), '2026-11-18', NOW)
  expect(konflikt(r)).toEqual([])
  expect(r.placements.map((p) => p.to)).toEqual(['2026-11-21'])
})

test('M4: zwei verpasste Termine derselben harten Einheit landen nicht nebeneinander', () => {
  const r = redistributeMissed(block([sitzung('a', 1, { weekTo: 2 })]), '2026-11-25', NOW)
  expect(r.placements).toHaveLength(2)
  expect(konflikt(r)).toEqual([])
})

test('M4: nachgeholte Einheiten werden nicht Tag an Tag gestaut, sonst sagt es die Vorschau', () => {
  const locker = (id: string, day: number) => sitzung(id, day, { highIntensity: false })
  const r = redistributeMissed(block([locker('a', 1), locker('b', 2)]), '2026-11-18', NOW)
  expect(r.placements.map((p) => p.to)).toEqual(['2026-11-18', '2026-11-20'])
  expect(r.placements.flatMap((p) => p.warnings)).toEqual([])
  // Nur noch zwei Tage nebeneinander frei: beide werden gelegt und benannt.
  const eng = redistributeMissed(block([locker('a', 1), locker('b', 2)]), '2026-12-12', NOW)
  expect(eng.placements.map((p) => p.to)).toEqual(['2026-12-12', '2026-12-13'])
  expect(eng.placements.at(-1)!.warnings).toContain('back_to_back')
})

test('N4: der Bau «wie die Auslieferung» hat Teamziele aus, der Prüfbau an', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kydon-bau-'))
  try {
    writeFileSync(join(dir, 'npx'), '#!/bin/sh\nwhile [ $# -gt 1 ]; do [ "$1" = --outDir ] && mkdir -p "$2"; shift; done\n')
    chmodSync(join(dir, 'npx'), 0o755)
    const schalter = (env: Record<string, string>) => {
      const out = join(dir, 'bau')
      execFileSync('bash', ['scripts/cloud/bau.sh', out], { env: { PATH: `${dir}:${process.env.PATH}`, ...env }, stdio: 'ignore' })
      return readFileSync(`${out}.env`, 'utf8')
    }
    expect(schalter({ VITE_PLAN_ADVICE: 'off' })).toContain('VITE_TEAM_GOALS=off')
    expect(schalter({})).toContain('VITE_TEAM_GOALS=on')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
