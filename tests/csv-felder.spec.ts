import { expect, test } from '@playwright/test'
import { escapeField } from '../src/lib/export/csv'

test('CSV: Formelanfänge werden entschärft, Zahlen bleiben Zahlen', () => {
  for (const s of ['=1+1', '+1', '-1', '@x', '\t=1', ' =1', '  -cmd', '\n=1', '＝1', '＋1', '－1', '＠x']) expect(escapeField(s).replace(/^"/, '').startsWith("'"), JSON.stringify(s)).toBe(true)
  expect(escapeField(-12.5)).toBe('-12.5')
  expect(escapeField(0)).toBe('0')
  expect(escapeField('a - b')).toBe('a - b')
  expect(escapeField(' ruhig')).toBe(' ruhig')
  expect(escapeField('=A1;B1')).toBe('"\'=A1;B1"')
  expect(escapeField(null)).toBe('')
})
