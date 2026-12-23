import { expect, type BrowserContext } from '@playwright/test'

/**
 * Netz weg oder wieder da. In Chromium wie bisher über `setOffline`. Mit
 * `KYDON_NETZSCHALTER` (Firefox, WebKit) nimmt `scripts/cloud/netzschalter.mjs` den Server
 * vom Netz; `navigator.onLine` bleibt dabei wahr. Der Schalter gilt für alle Fälle
 * zugleich, darum nur mit einem Arbeiter.
 */
export async function netz(context: BrowserContext, da: boolean): Promise<void> {
  const port = process.env.KYDON_NETZSCHALTER
  if (!port) return context.setOffline(!da)
  const stelle = async (weg: string) => (await fetch(`http://127.0.0.1:${port}/${weg}`)).text()
  if (!da) context.once('close', () => void stelle('an'))
  expect(await stelle(da ? 'an' : 'aus')).toBe(da ? 'an' : 'aus')
}
