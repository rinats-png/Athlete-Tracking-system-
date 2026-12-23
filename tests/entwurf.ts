import type { Page } from '@playwright/test'

/** Der Entwurf unter «Station|Tag[|Testtag]», gleich in welchem Konto (oder ohne, wie vor p0). */
export const draftRaw = (page: Page, rest: string) =>
  page.evaluate((wanted) => {
    const plain = (k: string) => {
      const r = k.slice('kydon.draft.group.'.length)
      return /^[^|]*\|\d{4}-/.test(r) ? r : r.slice(r.indexOf('|') + 1)
    }
    const key = Object.keys(sessionStorage).find((k) => k.startsWith('kydon.draft.group.') && plain(k) === wanted)
    return key ? sessionStorage.getItem(key) : null
  }, rest)

/** Die Marke «die Zweitschrift ist neuer» steht (früher im localStorage, heute neben der Zweitschrift). */
export const backupMarked = (page: Page) =>
  page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const open = indexedDB.open('kydon')
        open.onerror = () => resolve(false)
        open.onsuccess = () => {
          const db = open.result
          if (!db.objectStoreNames.contains('snapshots')) return (db.close(), resolve(false))
          const get = db.transaction('snapshots').objectStore('snapshots').get('overtaken')
          get.onsuccess = () => (db.close(), resolve(get.result != null))
        }
      }),
  )

/** Den Entwurf dort überschreiben, wo er liegt (im Konto); gibt es ihn nicht, ohne Konto ablegen. */
export const seedDraft = (page: Page, rest: string, value: string) =>
  page.evaluate(([wanted, raw]) => {
    const key = Object.keys(sessionStorage).find((k) => k.startsWith('kydon.draft.group.') && k.endsWith(`|${wanted}`))
    sessionStorage.setItem(key ?? `kydon.draft.group.${wanted}`, raw)
  }, [rest, value])
