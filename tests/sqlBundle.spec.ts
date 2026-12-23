import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
// @ts-expect-error — reine .mjs-Datei ohne Typen
import { buildBundle, OPEN_MIGRATIONS } from '../scripts/buildSqlBundle.mjs'

/** Sammeldatei der offenen Migrationen: enthält die Einzeldateien unverändert und in der richtigen Reihenfolge. */
test('die Sammeldatei ist aktuell und folgt der Reihenfolge der Migrationen', () => {
  const file = readFileSync('supabase/einspielen/offene_migrationen.sql', 'utf8')
  expect(file, 'npm run sql:bundle ausführen').toBe(buildBundle())
  let pos = -1
  for (const f of OPEN_MIGRATIONS as string[]) {
    const at = file.indexOf(`-- ########## ${f} ##########`)
    expect(at, f).toBeGreaterThan(pos)
    pos = at
    expect(file).toContain(readFileSync(`supabase/migrations/${f}`, 'utf8').trim())
  }
  // Die Reihenfolge entspricht der Zeitstempel-Reihenfolge der Dateinamen.
  expect([...(OPEN_MIGRATIONS as string[])].sort()).toEqual(OPEN_MIGRATIONS)
})
test('die Sammeldatei enthält kein Geheimnis', () => {
  const file = readFileSync('supabase/einspielen/offene_migrationen.sql', 'utf8')
  // Ruft ein Zeitplan die Push-Funktion auf, holt er das Geheimnis aus dem Vault.
  if (file.includes('x-cron-secret')) expect(file).toMatch(/vault\.decrypted_secrets/)
  expect(file).not.toMatch(/x-cron-secret['"]\s*,\s*'[A-Za-z0-9]{16,}/)
})

test('alle Migrationen seit der ersten offenen des Abgleichs stehen in der Sammeldatei', () => {
  const neuere = readdirSync('supabase/migrations').filter((f) => f >= '20261222').sort()
  expect((OPEN_MIGRATIONS as string[]).filter((f) => f >= '20261222')).toEqual(neuere)
})

test('die Abfrage «was fehlt» nennt jede offene Migration und ändert nichts', () => {
  const sql = readFileSync('supabase/einspielen/was_fehlt.sql', 'utf8')
  for (const f of OPEN_MIGRATIONS as string[]) expect(sql).toContain(`'${f.replace('.sql', '')}'`)
  const ohneKommentar = sql.replace(/--.*$/gm, '').trim()
  expect(ohneKommentar.match(/;/g)).toHaveLength(1)
  expect(ohneKommentar).toMatch(/^with /)
  expect(ohneKommentar.replace(/'[^']*'/g, '')).not.toMatch(/\b(insert|update|delete|alter|drop|create|grant|revoke|truncate|call|do)\b/i)
})
