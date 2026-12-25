import { readFileSync } from 'node:fs'
import { emptyData } from '../src/lib/store/schema'
import { expect, type Page } from '@playwright/test'

/**
 * Google Fonts blockieren.
 *
 * In gesperrten Netzen hängt `networkidle` sonst bis zum Timeout — und das
 * Ergebnis der Prüfung hängt nicht davon ab, ob die Schrift geladen ist.
 */
export async function blockFonts(page: Page) {
  await page.route('**fonts.g**', (route) => route.abort())
}

/**
 * Seitenaufruf im Aufbau eines Falls. Firefox bricht ihn gelegentlich ab, wenn der vorige
 * noch lädt (`NS_BINDING_ABORTED`, `NS_ERROR_FAILURE`); dann wird er wiederholt. Nur für
 * den Aufbau: Im Fall selbst wäre ein abgebrochener Aufruf ein Befund.
 */
async function imAufbau(aufruf: () => Promise<unknown>) {
  for (let versuch = 1; ; versuch++) {
    try {
      return await aufruf()
    } catch (e) {
      if (versuch === 4 || !/NS_BINDING_ABORTED|NS_ERROR_FAILURE/.test(String(e))) throw e
      await new Promise((weiter) => setTimeout(weiter, 500))
    }
  }
}

/**
 * Sauberer Ausgangszustand.
 *
 * Bewusst NICHT über `addInitScript`: das läuft vor jeder Navigation erneut
 * und würde den gewählten Modus bei jedem `goto` wieder löschen — der Test
 * landete dann mitten im Ablauf zurück auf dem Willkommensbildschirm.
 */
export async function resetState(page: Page) {
  await blockFonts(page)
  await offlineServer(page)
  await imAufbau(() => page.goto('/', { waitUntil: 'domcontentloaded' }))
  // Ein eingerichteter, aber leerer Bestand: der Einstieg (Konzept §3) gilt
  // als durchlaufen, damit nicht jeder Fall zuerst sechs Schritte
  // beantworten muss. Die Fälle, die den Einstieg selbst prüfen, benutzen
  // `openFirstRun`.
  const seeded = emptyData()
  seeded.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  await page.evaluate(({ store, account, session }) => {
    localStorage.clear()
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    // Die Intro-Sequenz gehört zum Öffnen der App durch einen Menschen,
    // nicht zu einem Prüflauf: sie liefe sonst vor jedem einzelnen Fall.
    // Der eigene Fall dafür schaltet sie ausdrücklich wieder ein.
    localStorage.setItem('kydon.intro', 'off')
    // Die Frage nach der Nutzungsstatistik gehört wie die Intro zum ersten
    // Öffnen durch einen Menschen. Beantwortet mit «Nein» — so schickt auch
    // kein Prüflauf je ein Ereignis ab. Der eigene Fall prüft die Frage.
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    // Angemeldet: Konto UND Sitzung, denn ohne beides lässt das Tor niemanden
    // herein. Die Anmeldung durch jeden der ~2400 Fälle zu klicken würde nur
    // Zeit kosten, ohne etwas zu belegen. Der eigene Fall geht durch das Tor.
    localStorage.setItem('kydon.account.v1', JSON.stringify(account))
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    // Der Abgleich läuft mit dem Konto von selbst. In einem Prüflauf bleibt
    // er aus: kein Fall soll nebenher einen Server ansprechen. Die Fälle zum
    // Abgleich (autoSync.spec.ts, sync.spec.ts) schalten ihn ein.
    localStorage.setItem('kydon.sync.enabled', 'off')
    // «Neu bei KYDON» ist ein Hinweis für Menschen nach einem Update; ein
    // Prüflauf mit vorbelegtem Bestand sähe es sonst in jedem Fall. Der eigene
    // Fall (whatsNew.spec.ts) setzt die Marke zurück und prüft das Fenster.
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, { store: seeded, account: SEEDED_ACCOUNT, session: stubSession() })
  await imAufbau(() => page.reload({ waitUntil: 'domcontentloaded' }))
}

/**
 * Eine gespeicherte Anmeldung, wie supabase-js sie unter `kydon.auth` ablegt.
 * Das Tor prüft nur, OB sie da ist (lib/supabase/session.ts).
 */
export function stubSession(email = 'pruef@baseline.test', id = '00000000-0000-4000-8000-000000000001') {
  const user = { id, email }
  return {
    access_token: 'stub',
    refresh_token: 'stub',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user,
  }
}

/**
 * Kein Fall spricht den echten Dienst an. Die Route liegt am KONTEXT: Routen
 * einer Seite (stubAuth, eigene Abfangregeln eines Falls) gehen ihr vor, egal
 * in welcher Reihenfolge sie angelegt wurden. Was keiner beschreibt, wird
 * abgewiesen — für die App ist das «kein Netz».
 */
export async function offlineServer(page: Page) {
  await page.context().route('**/*.supabase.co/**', (route) => route.abort())
}

/** Das Konto, mit dem die Faelle das Tor passieren. */
const SEEDED_ACCOUNT = {
  name: 'Prueflauf',
  email: 'pruef@baseline.test',
  role: 'athlete',
  planId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  dpaAcceptedAt: null,
  dpaVersion: null,
}

/**
 * Kaltstart: kein Konto, keine Vorbelegung. Genau der Zustand, in dem ein
 * Mensch die App zum ersten Mal oeffnet — nur fuer die Faelle, die das Tor
 * selbst pruefen.
 */
export async function openColdStart(page: Page) {
  await blockFonts(page)
  await offlineServer(page)
  await imAufbau(() => page.goto('/', { waitUntil: 'domcontentloaded' }))
  await page.evaluate(() => {
    localStorage.clear()
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    // Die Frage nach der Nutzungsstatistik gehört wie die Intro zum ersten
    // Öffnen durch einen Menschen. Beantwortet mit «Nein» — so schickt auch
    // kein Prüflauf je ein Ereignis ab. Der eigene Fall prüft die Frage.
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
  })
  await imAufbau(() => page.reload({ waitUntil: 'domcontentloaded' }))
}

/** Startet die App mit dem eigenen, leeren Bestand. */
export async function openGuest(page: Page) {
  await resetState(page)
  await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

/**
 * Erster Start ohne jede Vorbelegung — inklusive des Einstiegs.
 * Nur für die Fälle, die genau diesen Ablauf prüfen.
 */
export async function openFirstRun(page: Page) {
  await blockFonts(page)
  await offlineServer(page)
  await imAufbau(() => page.goto('/', { waitUntil: 'domcontentloaded' }))
  await page.evaluate((session) => {
    localStorage.clear()
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    // Die Intro-Sequenz gehört zum Öffnen der App durch einen Menschen,
    // nicht zu einem Prüflauf: sie liefe sonst vor jedem einzelnen Fall.
    // Der eigene Fall dafür schaltet sie ausdrücklich wieder ein.
    localStorage.setItem('kydon.intro', 'off')
    // Die Frage nach der Nutzungsstatistik gehört wie die Intro zum ersten
    // Öffnen durch einen Menschen. Beantwortet mit «Nein» — so schickt auch
    // kein Prüflauf je ein Ereignis ab. Der eigene Fall prüft die Frage.
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem(
      'kydon.account.v1',
      JSON.stringify({
        name: 'Prueflauf',
        email: 'pruef@baseline.test',
        role: 'athlete',
        planId: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        dpaAcceptedAt: null,
        dpaVersion: null,
      }),
    )
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    localStorage.setItem('kydon.sync.enabled', 'off')
  }, stubSession())
  await imAufbau(() => page.reload({ waitUntil: 'domcontentloaded' }))
  await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

/** Startet die App mit dem Demobestand. */
export async function openDemo(page: Page) {
  await resetState(page)
  const knopf = page.getByRole('button', { name: /Demo ansehen/ })
  await knopf.click()
  // Auch die Willkommensseite hat eine Überschrift: erst muss sie weg sein.
  await knopf.waitFor({ state: 'detached' })
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

/** Geometrie der Navigationsleiste, sofern sie sichtbar ist. */
export async function bottomBarBox(page: Page) {
  return page.evaluate(() => {
    // Die Kopfnavigation trägt denselben Namen — hier ausdrücklich die
    // Leiste ausserhalb des <header>.
    const nav = [...document.querySelectorAll('nav[aria-label]')].find((n) => !n.closest('header'))
    if (!nav) return null
    const style = getComputedStyle(nav)
    if (style.display === 'none' || style.visibility === 'hidden') return null
    const rect = nav.getBoundingClientRect()
    if (rect.height === 0) return null

    // Massgeblich ist der SICHTBARE Ausschnitt, nicht der Layout-Viewport.
    // Genau dort fallen beide auseinander, wenn eine Tastatur offen ist,
    // gezoomt wird oder mobile Emulation läuft — und genau dort verschwand
    // die Leiste unter dem Bildschirmrand.
    const viewport = window.visualViewport
    const visibleBottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight

    return {
      position: style.position,
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom),
      height: Math.round(rect.height),
      layoutViewportHeight: window.innerHeight,
      visibleBottom: Math.round(visibleBottom),
      flushWithBottom: Math.abs(rect.bottom - visibleBottom) <= 2,
    }
  })
}

/** Ist ab dieser Breite die Kopfnavigation zuständig? */
export async function headerNavVisible(page: Page) {
  return page.evaluate(() => {
    const nav = [...document.querySelectorAll('nav[aria-label]')].find((n) => n.closest('header'))
    return !!nav && getComputedStyle(nav).display !== 'none'
  })
}

/**
 * Leerer Bestand EINES Athleten.
 *
 * Die Auswertungen arbeiten auf dieser Sicht, nicht auf dem Gesamtbestand des
 * Geräts — ein Test, der den Gesamtbestand hineinreicht, würde eine Struktur
 * prüfen, die im Produktivcode nie bei diesen Funktionen ankommt.
 */
export function emptyAthleteView() {
  const store = emptyData()
  const athlete = store.athletes[0]
  return {
    branding: store.branding,
    profile: athlete.profile,
    biometrics: athlete.biometrics,
    assessments: athlete.assessments,
    results: athlete.results,
  }
}

/**
 * Den Anmeldedienst abfangen.
 *
 * ZWEI GRÜNDE, WARUM DAS SEIN MUSS: ein Prüflauf mit 2 500 Fällen darf keinen
 * echten Dienst ansprechen — das wäre langsam, kostet fremde Kontingente und
 * macht das Ergebnis von einem Netz abhängig, das nichts mit dem Code zu tun
 * hat. Und ein Fall, der ein echtes Konto anlegt, hinterlässt Spuren, die
 * niemand aufräumt.
 *
 * Abgefangen wird die HERKUNFT, nicht einzelne Pfade: was hier nicht
 * beschrieben ist, wird abgewiesen statt durchgelassen. Ein vergessener
 * Endpunkt fällt so als Fehler auf und nicht als stiller Netzzugriff.
 */
export async function stubAuth(
  page: Page,
  options: { signIn?: 'ok' | 'invalid'; signUp?: 'confirm' | 'taken'; user?: boolean } = {},
) {
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

    if (url.includes('/auth/v1/token')) {
      return options.signIn === 'invalid'
        ? json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' })
        : json(200, { access_token: 'stub', token_type: 'bearer', expires_in: 3600, refresh_token: 'stub', user })
    }
    if (url.includes('/auth/v1/signup')) {
      return options.signUp === 'taken'
        ? json(400, { message: 'User already registered' })
        : json(200, { user, session: null })
    }
    if (url.includes('/auth/v1/user')) {
      return options.user === false ? json(401, { message: 'unauthorized' }) : json(200, user)
    }
    if (url.includes('/auth/v1/recover') || url.includes('/auth/v1/logout')) return json(200, {})
    if (url.includes('/rest/v1/athlete_documents')) return json(200, [])
    // Alles Übrige gilt als Fehler im Prüfaufbau, nicht als Netzzugriff.
    return route.abort()
  })
}

/**
 * Das Wörterbuch einer Sprache, so wie die App es zur Laufzeit sieht.
 *
 * Kern und Zusatzteil zusammen: seit der Zusatzteil erst mit dem ersten
 * nachgeladenen Bildschirm kommt, liegt ein Teil der Texte nicht mehr in
 * `de.json`. Eine Prüfung, die nur die Kerndatei liest, prüfte ab da die
 * halbe Wahrheit.
 */
export function readDict(lang: string): Record<string, any> {
  const read = (name: string) =>
    JSON.parse(readFileSync(new URL(`../src/i18n/${name}`, import.meta.url), 'utf-8'))
  // Tief zusammengeführt wie in der App (addResourceBundle): ein Namensraum kann in beiden Teilen liegen.
  const merge = (x: Record<string, any>, y: Record<string, any>): Record<string, any> => {
    const out = { ...x }
    for (const [k, v] of Object.entries(y)) out[k] = typeof v === 'object' && typeof out[k] === 'object' ? merge(out[k], v) : v
    return out
  }
  return merge(read(`${lang}.json`), read(`${lang}.extra.json`))
}

/**
 * Prüft, ob im Chiffrat Klartext steht — richtig herum.
 *
 * DER FEHLER, DEN DAS BEHEBT. Der erste Versuch suchte die Wörter im
 * BASE64-TEXT des Chiffrats. Das ist aus zwei Gründen falsch:
 *
 *   1. Base64 verwischt die Bytegrenzen. Ein Wort, das wirklich im Chiffrat
 *      stünde, wäre dort je nach Versatz gar nicht als Zeichenfolge zu
 *      sehen — der Fall hätte ein echtes Leck durchgehen lassen.
 *   2. Umgekehrt enthält zufälliges Base64 kurze Folgen ständig. «48» stand
 *      im Lauf vom 22.09.2026 als «…jiq48x…» im Chiffrat und liess den Fall
 *      scheitern, obwohl nichts durchgesickert war.
 *
 * Deshalb: erst zurück in die Bytes, dann suchen — und nur nach Wörtern, die
 * lang genug sind, um ein Beleg zu sein. Eine zwei Zeichen lange Folge ist
 * in 200 Byte Zufall kein Fund, sondern eine Münze.
 */
export function cipherBytes(blob: string): string {
  const parts = blob.split('.')
  const body = parts.length === 3 ? parts[2] : blob
  return Buffer.from(body, 'base64').toString('latin1').toLowerCase()
}

/** Kürzer als das ist kein Beleg, sondern Zufall. */
export const MIN_EVIDENCE_LENGTH = 4

/**
 * «Profil» unter lg: beim Athleten in der Kopfzeile, beim Trainer (und ohne
 * Trainingsbereich) im Dock.
 */
export const profileEntry = (page: Page) => page.locator('[data-testid="header-profile"], [data-testid="dock-dockProfile"]').filter({ visible: true })

/**
 * Öffnet das Profil über die Navigation: unter lg liegt
 * «Profil» direkt; ab lg übernimmt die Kopfzeile mit den Bereichen der
 * Doktrin, dort führt der Weg über «Mehr» → «Profil».
 */
export async function openProfileViaNav(page: Page) {
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await profileEntry(page).click()
    return
  }
  await nav.getByRole('button', { name: 'Mehr' }).click()
  await page.locator('main a[href="/profil"]').first().click()
}

/**
 * Querformat ist der Blickmodus der Vollbild-Bühnen (`src/features/workout/Stage.tsx`,
 * `LAND_HIDE`): «Handy quer an der Wand — dann nur Phase und Zahl». Bedient wird hochkant.
 *
 * Im flachen Querformat (Höhe ≤ 540 px, Projekt `phone-landscape`) prüft das, dass die
 * genannten Bedienelemente quer wirklich ausgeblendet sind, und dreht dann das Telefon
 * wie der Nutzer auf hochkant. In allen anderen Lagen tut es nichts. So prüfen dieselben
 * Abläufe im Querformat das beabsichtigte Verhalten, statt an ausgeblendeten Knöpfen zu
 * scheitern (R12.0; offene Bedienmöglichkeiten im Querformat: Entscheidung A18).
 */
export async function querBlickDannHochkant(page: Page, querAusgeblendet: string[]) {
  const vp = page.viewportSize()
  if (!vp || vp.width <= vp.height || vp.height > 540) return
  for (const id of querAusgeblendet) await expect(page.getByTestId(id)).toBeHidden()
  await page.setViewportSize({ width: vp.height, height: vp.width })
  for (const id of querAusgeblendet) await expect(page.getByTestId(id)).toBeVisible()
}

/**
 * Schalter des geprüften Baus (`VITE_TRAINING_PLAN`, übernimmt playwright.config.ts
 * aus `<KYDON_DIST>.env`). `PLAN_ON`: der Trainingsbereich ist sichtbar. `PLAN_LIVE`
 * (`on`): sichtbar, aber nur mit fachlich geprüften Regeln — ungeprüfte Regeln
 * und Pläne gibt es nur in der Vorschau (Regel 11).
 */
export const PLAN_ON = ['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? '')
export const PLAN_LIVE = process.env.VITE_TRAINING_PLAN === 'on'
/** Schlägt dieser Bau Training vor? In der Vorschau nur mit `VITE_PLAN_ADVICE=preview` (docs/training/EMPFEHLUNGSWEGE.md). */
export const ADVICE_ON = PLAN_LIVE || (PLAN_ON && process.env.VITE_PLAN_ADVICE === 'preview')
/** Fälle zu Empfehlungen überspringen: Bereich an, Empfehlungen aus. Bei ausgeschaltetem Bereich prüfen sie weiter die Sperre. */
export const SKIP_ADVICE = PLAN_ON && !ADVICE_ON
/** Sind die experimentellen Vorlagen (Methoden 17, 20, 63) in diesem Bau neu wählbar? */
export const EXPERIMENTAL_ON = ADVICE_ON && !PLAN_LIVE
export const ADVICE_OFF_REASON = 'Automatische Empfehlungen in diesem Bau aus'
export const PLAN_OFF_REASON = 'Trainingsbereich in diesem Bau aus'

/**
 * Öffnet die aufklappbaren Karten einer Seite (17B): das Ausführliche der
 * Testseiten steht erst nach dem Antippen da.
 */
export async function openDetails(page: Page) {
  await page.locator('main details').first().waitFor()
  await page.$$eval('main details', (nodes) => nodes.forEach((n) => ((n as HTMLDetailsElement).open = true)))
}

/** Uhr mit 8 × 20 s Arbeit und 10 s Pause stellen: die Vorlage «Tabata», in jedem Bau da. */
export async function uhr20zu10(page: Page): Promise<void> {
  await page.getByTestId('clock-preset-tabata').click()
}

/** Belegtes Alter ab 18: ohne das startet keine Uhrvorlage mit Startsperre (17, 20). Danach neu laden. */
export const erwachsen = (page: Page, birthDate: string | null = '1990-05-01') => page.evaluate((b) => {
  const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
  s.athletes.find((a: { id: string }) => a.id === s.activeAthleteId).profile.birthDate = b
  localStorage.setItem('kydon.data.v1', JSON.stringify(s))
}, birthDate)

/** Beantwortet und bestätigt die Startsperre, falls die gewählte Vorlage eine hat. */
export async function uhrBestaetigen(page: Page) {
  await page.getByTestId('clock-start').waitFor()
  if (!(await page.getByTestId('clock-guard').isVisible())) return
  const no = page.getByTestId('clock-guard-pain-no')
  if (await no.isVisible()) await no.click()
  await page.getByTestId('clock-guard-confirm').check()
}

/** Ergebnisansicht (Entwurf 007): die ausführlichen Vergleiche liegen zugeklappt unter «Alle Vergleiche». */
export async function openComparisons(page: Page) {
  const fold = page.getByTestId('result-development')
  await fold.waitFor()
  if ((await fold.getAttribute('open')) == null) await fold.locator('summary').first().click()
}
