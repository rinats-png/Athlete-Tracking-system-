import { expect, test } from '@playwright/test'
import { abgleichen, anmelden, bestand, loeschen, messen, tagebuch, werte } from './geraet'
import { nachgleichen } from './handgriffe'
import { befundLoeschen, befunde, einGeraet, neu, offen, schichtAbgleichen, serverLabor } from './schicht'
import { ausfuehren, dokumente, festhalten, konto, reihen, sql } from './stack'

/**
 * Wozu die Aufbewahrung der Löschvermerke dient: Gerät 1 löscht, Gerät 2 war dabei
 * länger weg als die Frist. Kommt Gelöschtes zurück, wenn der Vermerk schon geräumt ist?
 * Gemessen wird der Ist-Stand; Bewertung in docs/sprint/AUFBEWAHRUNG-90-TAGE.md.
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

test('R1 Messung und Tagebuchtag gelöscht, Vermerke geräumt, dann meldet sich Gerät 2: nichts kommt zurück', async ({ browser }) => {
  const k = await konto('r1')
  const eins = await neu(browser, 'Gerät 1')
  await anmelden(eins, k)
  await messen(eins, 3000)
  await messen(eins, 3111)
  await tagebuch(eins, { gewicht: 71 })
  await abgleichen(eins)
  const zwei = await neu(browser, 'Gerät 2')
  await anmelden(zwei, k)
  await abgleichen(zwei)
  expect(await werte(zwei), 'Ausgangslage').toEqual([3000, 3111])
  await loeschen(eins, (await bestand(eins)).athletes[0].results.find((r) => r.score === 3111)!.id)
  // Der Tagebuchtag geht als Löschvermerk der Zeile, wie ihn `push_series` schreibt.
  await eins.page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes[0]
    const at = new Date().toISOString()
    a.deletions = [...a.deletions, ...a.diary.map((d: { id: string }) => ({ area: 'diary', id: d.id, at, n: 1, gone: true }))]
    a.diary = []
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await eins.page.reload({ waitUntil: 'domcontentloaded' })
  await abgleichen(eins)
  const vermerke = sql<{ kind: string; day: string; leer: boolean }>(`select kind, day::text, payload = '{}'::jsonb as leer from public.athlete_series where owner_id = '${k.id}' and deleted_at is not null`)
  ausfuehren(`update public.athlete_series set deleted_at = now() - interval '91 days' where owner_id = '${k.id}' and deleted_at is not null; select public.purge_expired()`)
  expect(reihen(k.id), 'die Zeile ist geräumt').toEqual([])
  await abgleichen(zwei)
  await nachgleichen(eins)
  const danach = { zwei: await werte(zwei), tage: (await bestand(zwei)).athletes[0].diary.length, reihen: reihen(k.id).filter((r) => !r.deleted_at).length, dokument: dokumente(k.id).map((d) => (d.document.results ?? []).map((r) => r.score)) }
  festhalten('r1', { vermerke, danach })
  expect(danach).toEqual({ zwei: [3000], tage: 0, reihen: 0, dokument: [[3000]] })
})

// R2 (Vermerk geräumt, Gerät 2 meldet sich mit dem alten Stand) prüft jetzt E3 in rueckfrage.real.ts: die App fragt, statt neu anzulegen.
test('R3 Befund gelöscht, Frist nicht abgelaufen, Gerät 2 meldet sich mit dem alten Stand: solange der Vermerk steht, kommt nichts zurück', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'r3')
  const zwei = await neu(browser, 'Gerät 2')
  await anmelden(zwei, k)
  await abgleichen(zwei)
  await schichtAbgleichen(zwei, phrase)
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(zwei, phrase)
  expect({ zwei: await befunde(zwei), server: (await serverLabor(k, phrase)).lebend }).toEqual({ zwei: [52], server: [52] })
})
