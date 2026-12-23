import { expect, test } from '@playwright/test'
import { PROTOCOL_V1 } from '../src/data/protocolTexts'
import { TEST_PROCEDURES } from '../src/data/testProcedure'

/** Eine Wertung an beiden Stellen: die Stufe, nicht die einzelne 20-m-Strecke. */
test('20-m-Shuttle-Run: Protokoll und Anleitung werten beide die letzte vollständige Stufe', () => {
  const protocol = JSON.stringify(PROTOCOL_V1.beep_test_20m.valid)
  expect(protocol).toContain('letzte vollständig erreichte Stufe')
  expect(protocol).toContain('last fully completed stage')
  expect(protocol).not.toContain('Strecke.')
  expect(JSON.stringify(TEST_PROCEDURES.beep_test_20m.valid)).toContain('zuletzt vollständig erreichte Stufe')
})
