import { expect, type Page, type Request } from '@playwright/test'
import { emptyData } from '../../src/lib/store/schema'
import { ruhe, type Geraet } from './geraet'
import { API, dokumente, reihen } from './stack'

/** Gemeinsame Handgriffe der Regressions- und Bruchfälle am echten Stack. */

export const dbWerte = (owner: string) => dokumente(owner).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort((a, b) => a - b)
export const zeilen = (owner: string) => ({ dokumente: dokumente(owner), reihen: reihen(owner) })
export const dbText = (owner: string) => JSON.stringify(zeilen(owner))

/**
 * Nur die Datenwege sperren, die Anmeldung bleibt erreichbar: so kommt vor dem
 * Abmelden sicher nichts mehr beim Dienst an, egal wann der Zeitgeber feuert.
 */
export async function datenweg(g: Geraet) {
  const weg = { gesperrt: false }
  await g.context.route(`${API}/rest/**`, (route) => (weg.gesperrt ? route.abort('internetdisconnected') : route.fallback()))
  return weg
}

/** Die erste passende Anfrage DIESES Reiters (`g.page`) an den Dienst festhalten, bis `frei()` gerufen wird. */
export async function haltestelle(g: Geraet, trifft: (req: Request, url: URL) => boolean) {
  let erreicht!: () => void
  let frei!: () => void
  const da = new Promise<void>((r) => (erreicht = r))
  const los = new Promise<void>((r) => (frei = r))
  let scharf = true
  await g.context.route(`${API}/**`, async (route) => {
    const req = route.request()
    if (scharf && req.method() !== 'OPTIONS' && req.frame().page() === g.page && trifft(req, new URL(req.url()))) {
      scharf = false
      erreicht()
      await los
    }
    await route.fallback()
  })
  return { erreicht: da, frei }
}

/** Warten, bis kein Abgleich mehr läuft oder ansteht (die Sperre des Abgleichs ist frei). */
export async function laufZuEnde(page: Page) {
  await expect
    .poll(() => page.evaluate(async () => {
      const q = await navigator.locks.query()
      return [...(q.held ?? []), ...(q.pending ?? [])].filter((l) => l.name === 'kydon-sync').length
    }), { timeout: 40_000, message: 'kein Abgleich mehr unterwegs' })
    .toBe(0)
}

/** «Jetzt abgleichen» anstossen, ohne auf ein Ergebnis zu warten. */
export async function anstossen(g: Geraet) {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
}

/**
 * Warten, bis nach `seit` Anfragen überhaupt wieder etwas hinausging und danach
 * Ruhe ist. `ruhe()` allein kehrt nach einer Pause sofort zurück.
 */
export async function ausgelaufen(g: Geraet, seit: number) {
  await expect.poll(() => g.anfragen.length, { timeout: 20_000 }).toBeGreaterThan(seit).catch(() => {})
  await ruhe(g, 3_000, 40_000)
  await laufZuEnde(g.page)
}

/**
 * Abgleichen, so weit die Oberfläche es zulässt: eine Korrektur darf hier
 * zurückfragen oder den Lauf anhalten, deshalb wird kein Erfolg verlangt.
 */
export async function nachgleichen(g: Geraet) {
  g.netz = true
  const vorher = g.anfragen.length
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const knopf = g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' })
  const da = await knopf.waitFor({ timeout: 20_000 }).then(() => true, () => false)
  // Erst den Abgleich beim Laden abwarten, dann ausdrücklich noch einen.
  await ausgelaufen(g, vorher)
  if (!da) return
  const dann = g.anfragen.length
  await knopf.click({ timeout: 10_000 }).catch(() => {})
  await ausgelaufen(g, dann)
}

// --- Gerätespeicher ------------------------------------------------------------------

/** Alles, was die App auf dem Gerät liegen hat: localStorage und jede IndexedDB-Ablage, je Schlüssel als Text. */
export const speicher = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(async () => {
    const out: Record<string, string> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!
      out[`local:${k}`] = localStorage.getItem(k) ?? ''
    }
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((ok, nein) => {
        const o = indexedDB.open(name!)
        o.onsuccess = () => ok(o.result)
        o.onerror = () => nein(o.error)
      })
      for (const store of Array.from(db.objectStoreNames)) {
        const eintraege = await new Promise<[IDBValidKey, unknown][]>((ok) => {
          const liste: [IDBValidKey, unknown][] = []
          const c = db.transaction(store).objectStore(store).openCursor()
          c.onsuccess = () => {
            if (!c.result) return ok(liste)
            liste.push([c.result.key, c.result.value])
            c.result.continue()
          }
        })
        for (const [k, v] of eintraege) out[`idb:${store}/${String(k)}`] = JSON.stringify(v) ?? ''
      }
      db.close()
    }
    return out
  })

/** Die Ablagen, in denen `marke` vorkommt. */
export const fundstellen = (alles: Record<string, string>, marke: string) => Object.keys(alles).filter((k) => alles[k].includes(marke))

/** Den Bestand auf dem Gerät ändern, wo die Oberfläche dafür zu umständlich ist. Lädt neu. */
export async function bestandSetzen(g: Geraet, patch: { profile?: Record<string, unknown>; name?: string; notes?: string }) {
  g.netz = false
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((p) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = d.athletes.find((x: { id: string }) => x.id === d.activeAthleteId)
    if (p.name != null) a.name = p.name
    if (p.notes != null) a.notes = p.notes
    Object.assign(a.profile, p.profile ?? {})
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, patch)
}

/** Die Ersteinrichtung auf einem Gerät ohne Bestand abschliessen: ein leerer, eingerichteter Bestand. */
export async function eingerichtet(g: Geraet) {
  const leer = emptyData()
  leer.athletes[0].profile.onboardingCompletedAt = new Date().toISOString()
  await g.page.evaluate((s) => {
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.mode', 'own')
    localStorage.setItem('kydon.data.v1', s)
  }, JSON.stringify(leer))
}
