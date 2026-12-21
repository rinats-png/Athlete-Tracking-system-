import { test, expect } from '@playwright/test'

test('keine Anfragen an fremde Hosts (Startseite und /go/)', async ({ page, baseURL }) => {
  const eigen = new URL(baseURL as string).origin
  const fremd: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (!['data:', 'blob:'].includes(u.protocol) && u.origin !== eigen) fremd.push(r.url())
  })
  for (const p of ['/', '/go/']) {
    await page.goto(p, { waitUntil: 'networkidle' })
  }
  expect(fremd).toEqual([])
})
