# SRV-1, App-Teil: zwei Punkte aus der Gegenprüfung

Stand 23.12.2026, Zweig `cloud/srv-1-app`, Ausgang `cloud/b-laufmarke-p0` (`a1a482ff`). Nur lokaler, abgeschotteter Stapel. Nicht abgenommen.

| Punkt | Commit | Vorher | Nachher |
|---|---|---|---|
| Server antwortet beim Wiederaufleben 409 mit `hint: retry` | `42f80249` | echter Server 0 von 3 (der Abgleich endet mit Fehler) | 3 von 3, still wiederholt |
| Hinweis «Die App hat diese Freigabe zurückgezogen» fehlt, wenn die Seite vor der Antwort neu geladen wird | `6516addf` | echter Server 0 von 3 | 3 von 3 |

- Nachgestellt zuerst im Kern (`tests/gesundheit-besetzt.spec.ts`, `tests/freigabe-eintrag.spec.ts`), dann mit App und echtem Server (Code unten).
- A3 aus `alte-app.real.ts` mit der neuen Fassung: 8 von 8 grün. In einem früheren Lauf, den die eigene Zeitgrenze abbrach, war der gerade laufende A3 rot; die Meldung dazu ist nicht erhalten.
  Dass der eine rote A3 der Gegenprüfung genau diese Ursache hatte, ist wahrscheinlich, aber nicht bewiesen.
- Betroffene Prüffälle mit Browser: 415 von 415. Typprüfung ohne Fehler.
- Der 409 kommt nur bei eingeschalteter Regel `health`. Für die Messung wurde `needs_schema` auf 53 gesenkt und die Zusage in der Datenbank eingetragen, weil die App sie noch nicht sendet.

**Beim Zusammenführen mit `b-freigaben-seiten` (Konflikt in `shareRetraction.ts`):** Dort kann das Lesen der Freigaben unvollständig enden (`complete`).
Eine fehlende Zeile beweist dann nichts. Der neue Abgleich der Vermerke muss lauten: `if (!now && !complete) continue`, vor `noteEnded`. Sonst behauptet die App ein Ende, das nicht stattfand.
Die Konflikte mit `kl-1-loeschen` in `healthSync.ts` und `healthShare.ts` bestehen auch ohne diese Commits.

## Nachtrag: Befunde SV-a und SV-b der Fremdprüfung an `b1f53bfb`

Beide stimmten; SA2, SA3 und SA4 aus `tests/fremdpruefung-srv1-app.spec.ts` waren vorher rot und sind jetzt grün, ohne Änderung an den Fällen.

- **SV-a:** Ohne Antwort weiss die App nicht, wer die Freigabe beendet hat. Der Hinweis sagt dann nur «Diese Freigabe läuft nicht mehr.» (`health.share.endedUnsure`, 8 Sprachen), ohne Urheber und ohne Grund.
  Zieht der Mensch hier selbst zurück, verfällt der Vermerk schon vor der Anfrage: auch bei verlorener Antwort kein Hinweis.
- **SV-b:** Beendet ist eine Freigabe erst, wenn der Server die getroffene Zeile zurückgibt. Sonst bleibt der Entzug offen, und der nächste Lauf sieht nach.
- **Folge für `alte-app.real.ts` (A3):** Geht die Antwort dort verloren, steht nun der neutrale Satz da; der Fall erwartet den genauen Wortlaut mit Grund und wäre in diesem seltenen Fall rot.
- Geprüft: Browser 452 von 452; echter Server R1 und R2 je 3 von 3, A3 4 von 4, Serverfälle 44 von 44.

## Nachtrag: gelöscht, dann ins Team gewechselt

Gemeldet von `cloud/p0-kontowechsel` (`3e44215c`): Der Trainer las einen gelöschten Befund weiter, weil im Team unter derselben Kennung ein leerer Anfang ohne Einwilligung steht und die Kürzung für immer offen blieb.

- Jetzt endet die Freigabe ganz, mit Hinweis, wenn die Löschung auf diesem Gerät vorgemerkt ist und hier keine Einwilligung (mehr) steht.
- Ohne Vormerkung bleibt sie: einem frischen Gerät fehlt die Einwilligung vielleicht nur noch.
- Folge: Ist der eigene Gesundheitsbestand hier noch nicht wieder angekommen, endet die Freigabe ganz, statt gekürzt zu werden. Der Mensch kann neu freigeben.
- Geprüft im nachgestellten Server mit Browser: dieser Zweig 465 von 465; örtlich mit `p0-kontowechsel` zusammengeführt (ohne Konflikt) 474 von 474, darunter der gemeldete Fall.
  Dessen Zeile `toBeUndefined` ist hier angepasst: die Person darf dastehen, aber ohne Befunde. Am echten Server nicht nachgemessen.

## Prüffall am echten Server

Braucht `schicht.ts` und `handgriffe.ts` aus `cloud/s-supabase`, deshalb hier als Text und nicht unter `tests/real/`.

```ts
import { spawn } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { aktiver } from './geraet'
import { befunde, befundLoeschen, einGeraet, gesundheit, neu, offen, schichtAbgleichen, serverLabor, trainerMitSchluessel, verknuepfen } from './schicht'
test.afterEach(() => ausfuehren(`update public.consent_rules set enforced = false where area = 'health'`))
import { API, ausfuehren, festhalten, sql } from './stack'
test.afterEach(async () => { for (const g of offen.splice(0)) await g.context.close() })

for (const n of [1, 2, 3])
test(`R1.${n} die Seite wird neu geladen, bevor die Antwort auf das Beenden der Freigabe da ist: der Hinweis steht danach da`, async ({ browser }) => {
  const { trainer } = await trainerMitSchluessel(browser, `r1${n}-tr`)
  const { k, eins } = await einGeraet(browser, `r1${n}`)
  await verknuepfen(trainer, k)
  eins.netz = true
  await gesundheit(eins)
  const anzahl = () => sql(`select 1 from public.health_shares where owner_id = '${k.id}'`).length
  await eins.page.getByTestId('health-share').getByRole('button', { name: 'Freigeben' }).first().click()
  await expect.poll(anzahl, { timeout: 20_000 }).toBe(1)
  // Wie aus der alten App: zu diesem Umschlag ist nicht vermerkt, was darin steht.
  ausfuehren(`update public.health_shares set envelope = envelope || ' ' where owner_id = '${k.id}'`)
  let weg = () => {}
  const angekommen = new Promise<void>((r) => (weg = r))
  await eins.context.route(`${API}/rest/v1/health_shares*`, async (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    await route.fetch()
    weg()
  }, { times: 40 })
  await befundLoeschen(eins, 48)
  eins.netz = true
  await gesundheit(eins)
  await angekommen
  await eins.page.reload({ waitUntil: 'domcontentloaded' })
  await expect(eins.page.getByTestId('consent-lab')).toBeVisible({ timeout: 20_000 })
  await eins.page.waitForTimeout(5_000)
  const hinweis = await eins.page.getByTestId('share-ended-lab').allInnerTexts()
  festhalten(`r1-${n}`, { anzahl: anzahl(), hinweis })
  expect(anzahl(), 'am Server beendet').toBe(0)
  expect(hinweis.length, 'der Hinweis steht da').toBe(1)
})

for (const n of [1, 2, 3])
test(`R2.${n} die Person ist am Server gerade gesperrt, während ihre Einträge wieder aufleben: der Abgleich wiederholt still`, async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, `r2${n}`)
  const id = (await aktiver(eins)).id
  // Die App meldet ihre Zusage dem Server noch nicht selbst; hier steht sie, damit die Regel an sein kann.
  ausfuehren(`insert into public.health_layer_consents (owner_id, athlete_id, version, granted_at) select '${k.id}', '${id}', versions[1], now() from public.consent_rules where area = 'health'`)
  ausfuehren(`update public.health_entries set deleted_at = now() where owner_id = '${k.id}'`)
  ausfuehren(`update public.consent_rules set enforced = true, needs_schema = 53 where area = 'health'`)
  let gesperrt = false
  const antworten: number[] = []
  eins.page.on('response', (r) => { if (r.url().includes('/health_entries') && r.request().method() === 'PATCH') antworten.push(r.status()); if (r.request().method() === 'PATCH') console.log(Date.now() % 100000, r.status(), decodeURIComponent(r.url().split('?')[1] ?? ''), (r.request().postData() ?? '').slice(0, 60)) })
  await eins.context.route(`${API}/rest/v1/health_entries*`, async (route) => {
    if (route.request().method() !== 'PATCH' || gesperrt) return route.fallback()
    gesperrt = true
    spawn('psql', [process.env.REAL_DB_URL!, '-qAtc', `begin; select 1 from public.athlete_documents where owner_id='${k.id}' and athlete_id='${id}' for update; select pg_sleep(1); commit`], { stdio: 'ignore' }).on('exit', (c) => console.log(Date.now() % 100000, 'psql', c))
    await new Promise((r) => setTimeout(r, 350))
    await route.fallback()
  })
  const fehler = await schichtAbgleichen(eins, phrase, 12_000).then(() => null, (e: Error) => e.message.split('\n')[0])
  const stand = { antworten, fehler, geraet: await befunde(eins), server: (await serverLabor(k, phrase)).lebend }
  festhalten(`r2-${n}`, stand)
  expect(antworten, 'Ausgangslage: der Server war besetzt').toContain(409)
  expect(stand).toMatchObject({ fehler: null, geraet: [48, 52], server: [48, 52] })
})
```
