import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { ProgramIndex } from '../src/domain/libraryTypes'

/**
 * Prüfung der 37 Methodenregeln (docs/training-engine-pruefung.md/.json):
 * jede Regel genau einmal, Prüfstatus aus der festen Liste, keine Regel
 * umgestellt. Eine Freigabe ist nur durch eine fachkundige Person möglich.
 */
const STATUS = ['geprüft mit Quelle', 'offen', 'zurückgestellt'] as const

test.describe('Prüfung der Trainingsregeln', () => {
  const index: ProgramIndex = JSON.parse(readFileSync('src/data/library/programIndex.json', 'utf8'))
  const audit = JSON.parse(readFileSync('docs/training-engine-pruefung.json', 'utf8')) as {
    anzahl: number
    regeln: { id: string; pruefstatus: string; review_status_nach_pruefung: string; entscheidung: string; quellen: { doi: string; crossref: string }[] }[]
  }

  test('jede der 37 Methodenregeln steht genau einmal in der Prüfung', () => {
    const registerIds = index.methodRules.map((r) => r.rule_id).sort()
    const auditIds = audit.regeln.map((r) => r.id).sort()
    expect(audit.anzahl).toBe(37)
    expect(auditIds).toEqual(registerIds)
  })

  test('Prüfstatus ist einer der drei festen Werte; keine Regel wird als geprüft freigegeben', () => {
    for (const r of audit.regeln) {
      expect(STATUS, r.id).toContain(r.pruefstatus)
      expect(r.review_status_nach_pruefung, r.id).toBe('DRAFT_UNREVIEWED')
      expect(r.entscheidung, r.id).toBeTruthy()
    }
    for (const r of index.methodRules) expect(r.review_status, r.rule_id).toBe('DRAFT_UNREVIEWED')
  })

  test('jede Quelle der Regeln ist im Crossref-Abgleich bestätigt; Regeln ohne Quelle sind zurückgestellt', () => {
    for (const r of audit.regeln) {
      for (const q of r.quellen) expect(q.crossref, `${r.id} ${q.doi}`).toBe('bestätigt')
      if (r.quellen.length === 0) expect(r.pruefstatus, r.id).toBe('zurückgestellt')
    }
  })

  test('Auslieferung: Trainingsplan aus, solange Regeln ungeprüft sind', () => {
    const toml = readFileSync('netlify.toml', 'utf8')
    expect(toml).toMatch(/VITE_TRAINING_PLAN\s*=\s*"off"/)
    expect(toml).not.toMatch(/VITE_TRAINING_PLAN\s*=\s*"(preview|on)"/)
  })
})
