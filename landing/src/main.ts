// Inter lokal (variable Achse wght), wie die App — keine externen Schriftabrufe.
import '@fontsource-variable/inter/wght.css'
import './style.css'
import { applyLocale, initialLocale, storeLocale, type Locale } from './i18n'
import type { Dict } from './i18n/en'

/** Wohin App- und Rechtslinks führen. Über Umgebungsvariablen beim Bauen änderbar. */
const APP_URL = import.meta.env.VITE_APP_URL || 'https://kydon.app'

const root = document.documentElement
root.classList.remove('no-js')
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

// --- Links ------------------------------------------------------------------
for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-app-link]')) a.href = APP_URL
for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-app-path]')) a.href = APP_URL.replace(/\/$/, '') + a.dataset.appPath

// --- Sprache und Texte ----------------------------------------------------------
let locale: Locale = initialLocale()
let dict: Dict = applyLocale(locale)
const t = (key: keyof Dict, vars?: Record<string, string>): string => {
  let s: string = dict[key]
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v)
  return s
}

// --- Sportart und Testbeschreibung ------------------------------------------------
const SPORTS: (keyof Dict)[] = ['w.sport.run', 'w.sport.judo', 'w.sport.row', 'w.sport.box', 'w.sport.bike']
const TESTS: (keyof Dict)[] = ['w.test.run', 'w.test.judo', 'w.test.row', 'w.test.box', 'w.test.bike']
const sportButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-test]')]
const sportName = document.getElementById('sport-name')!
const testDesc = document.getElementById('test-desc')!
let sportIndex = 0

function selectSport(i: number) {
  sportIndex = i
  sportButtons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
  sportName.textContent = t(SPORTS[i])
  testDesc.textContent = t(TESTS[i])
}
sportButtons.forEach((b, i) => b.addEventListener('click', () => selectSport(i)))

// --- Wochenplan ---------------------------------------------------------------------
// Eintrag: [Übungsschlüssel, Angabe]. Angaben mit "@" sind Schlüssel, sonst Text.
const WEEK: [keyof Dict, string][][] = [
  [['w.ex.squat', '4 × 6'], ['w.ex.lunge', '3 × 10'], ['w.ex.calf', '3 × 12']],
  [['w.ex.easy', '30 min'], ['w.ex.mob', '10 min']],
  [['w.ex.pull', '4 × 5'], ['w.ex.bench', '3 × 8'], ['w.ex.row', '3 × 10']],
  [['w.ex.rest', '@w.ex.recovery']],
  [['w.ex.dead', '4 × 5'], ['w.ex.ohp', '3 × 8'], ['w.ex.plank', '3 × 45 s']],
  [['w.ex.long', '45 min']],
  [['w.ex.rest', '@w.ex.recovery']],
]
const dayButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-day]')]
const routine = document.getElementById('routine')!
let dayIndex = 0

function renderRoutine() {
  routine.innerHTML = WEEK[dayIndex]
    .map(([ex, sets]) => {
      const value = sets.startsWith('@') ? t(sets.slice(1) as keyof Dict) : sets
      return `<div class="row"><b>${t(ex)}</b><span>${value}</span></div>`
    })
    .join('')
}

function selectDay(i: number) {
  dayIndex = i
  dayButtons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
  renderRoutine()
}
dayButtons.forEach((b, i) => b.addEventListener('click', () => selectDay(i)))

// --- Leitstand: Trainingsgruppe ---------------------------------------------------------
// Status 0 = aktuell, 1 = fällig, 2 = prüfen. Namen sind erfundene Beispiele.
const TEAM: [string, keyof Dict, number][] = [
  ['Mira K.', 'w.act.sprint', 1],
  ['Jonas W.', 'w.act.jump', 0],
  ['Alex M.', 'w.act.grip', 2],
  ['Ida B.', 'w.act.jump', 1],
  ['Kim R.', 'w.act.sprint', 0],
]
const STATUS: (keyof Dict)[] = ['w.st.now', 'w.st.due', 'w.st.check']
const filterButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')]
const teamList = document.getElementById('team')!
let filterIndex = 0

function setCounts() {
  const count = (n: number) => TEAM.filter((m) => m[2] === n).length
  document.getElementById('count-all')!.textContent = String(TEAM.length)
  document.getElementById('count-due')!.textContent = String(count(1))
  document.getElementById('count-check')!.textContent = String(count(2))
}

function renderTeam() {
  teamList.innerHTML = TEAM.filter((m) => filterIndex === 0 || m[2] === filterIndex)
    .map(([name, act, n]) => `<div class="row"><b>${name}</b><span>${t(act)}</span><i class="s${n}">${t(STATUS[n])}</i></div>`)
    .join('')
}

function selectFilter(i: number) {
  filterIndex = i
  filterButtons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
  renderTeam()
}
filterButtons.forEach((b, i) => b.addEventListener('click', () => selectFilter(i)))

// --- Fortschritt: Messschwankung und Regler ------------------------------------------------
// Beispieldaten. Das Band 38–42 cm entspricht ±2 cm um 40 cm.
const slider = document.getElementById('slider') as HTMLInputElement
const curve = document.getElementById('curve')!
const measure = document.getElementById('measure')!
const verdict = document.getElementById('verdict')!

function renderSlider() {
  const n = Number(slider.value)
  const values = [40, 39, 41, 42, 43, n]
  const pts = values.map((v, i) => [48 + i * 81, 138 - (v - 40) * 16])
  curve.innerHTML =
    `<polyline stroke="#187a42" stroke-width="4" fill="none" points="${pts.map((p) => p.join(',')).join(' ')}"/>` +
    pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" stroke="white" stroke-width="3" fill="#187a42"/>`).join('')
  measure.textContent = t('w.prog.change', { n: String(n) })
  verdict.textContent = n > 42 ? t('w.prog.above') : n < 38 ? t('w.prog.below') : t('w.prog.within')
}
slider.addEventListener('input', renderSlider)

// --- Video-Schleife im Hero ------------------------------------------------------------------
const SCENE_SECONDS = 5.5
const reel = document.querySelector<HTMLElement>('[data-reel]')!
const frames = [...reel.querySelectorAll<HTMLElement>('[data-frame]')]
const videos = frames.map((f) => f.querySelector('video')!)
const sceneButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-scene]')]
const pause = document.getElementById('pause') as HTMLButtonElement
let current = 0
let playing = !reducedMotion.matches
let visible = true
let swipedAt = 0
let touchStart: Touch | null = null

function label() {
  pause.textContent = playing ? 'Ⅱ' : '▶'
  pause.setAttribute('aria-label', playing ? t('w.reel.pause') : t('w.reel.play'))
}

/** Clip erst laden, wenn er gebraucht wird; so laden nicht alle vier Videos gleichzeitig. */
function ensureSource(i: number) {
  const v = videos[i]
  const src = v.dataset.src
  if (src) {
    v.src = src
    delete v.dataset.src
  }
}

/** Clip nicht ladbar: Startbild als Hintergrund, Wiedergabe aus, Steuerung bleibt. */
function markBroken(i: number) {
  frames[i].classList.add('is-broken')
  frames[i].style.backgroundImage = `url("${videos[i].getAttribute('poster') ?? ''}")`
  frames[i].style.backgroundSize = 'cover'
  if (current === i) {
    playing = false
    sync()
  }
}

function sync() {
  label()
  const v = videos[current]
  if (playing && visible && !document.hidden && !frames[current].classList.contains('is-broken')) {
    v.muted = true
    v.play().catch((e: DOMException) => {
      if (e.name === 'NotAllowedError') {
        playing = false
        label()
      }
    })
  } else {
    videos.forEach((x) => x.pause())
  }
}

/** Folgeclip erst nach dem Laden der Seite vorladen, damit er den ersten Eindruck nicht bremst. */
let warm = false
function prefetchNext() {
  if (!warm) return
  const next = (current + 1) % 4
  ensureSource(next)
  videos[next].preload = 'auto'
}
const startWarm = () => {
  if (warm) return
  warm = true
  prefetchNext()
}
if (document.readyState === 'complete') window.setTimeout(startWarm, 3000)
else window.addEventListener('load', () => window.setTimeout(startWarm, 3000), { once: true })

function show(index: number) {
  const old = current
  current = (index + 4) % 4
  ensureSource(current)
  if (videos[current].error) markBroken(current)
  prefetchNext()
  frames.forEach((f, i) => {
    const active = i === current
    f.classList.toggle('active', active)
    f.classList.toggle('outgoing', !active && i === old)
    f.setAttribute('aria-hidden', String(!active))
    if (active) videos[i].currentTime = 0
    else if (i !== old) videos[i].pause()
  })
  sceneButtons.forEach((b, i) => {
    b.setAttribute('aria-pressed', String(i === current))
    b.style.setProperty('--elapsed', '0%')
  })
  if (old !== current) {
    window.setTimeout(() => {
      if (old !== current && videos[current].currentTime > 0.55) {
        videos[old].pause()
        frames[old].classList.remove('outgoing')
      }
    }, 800)
  }
  sync()
}

function toggle() {
  playing = !playing
  sync()
}

videos.forEach((v, i) => {
  v.muted = true
  v.addEventListener('timeupdate', () => {
    if (current !== i) return
    sceneButtons[i].style.setProperty('--elapsed', `${Math.min(100, (v.currentTime / SCENE_SECONDS) * 100)}%`)
    if (playing && visible && !document.hidden && v.currentTime >= SCENE_SECONDS) show(i + 1)
  })
  v.addEventListener('ended', () => {
    if (current === i && playing) show(i + 1)
  })
  // Medienfehler: Startbild zeigen, Steuerung bleibt bedienbar, nichts läuft weiter.
  v.addEventListener('error', () => markBroken(i))
  if (v.error) markBroken(i)
  sceneButtons[i].addEventListener('click', () => {
    playing = true
    show(i)
  })
})

pause.addEventListener('click', toggle)

// Klick auf das Motiv pausiert oder setzt fort, außer direkt nach einem Wischen.
reel.addEventListener('click', () => {
  if (Date.now() - swipedAt > 450) toggle()
})
reel.addEventListener(
  'touchstart',
  (e) => {
    touchStart = e.touches[0]
  },
  { passive: true },
)
reel.addEventListener(
  'touchend',
  (e) => {
    if (!touchStart) return
    const end = e.changedTouches[0]
    const dx = end.clientX - touchStart.clientX
    const dy = end.clientY - touchStart.clientY
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      swipedAt = Date.now()
      playing = true
      show(current + (dx < 0 ? 1 : -1))
    }
    touchStart = null
  },
  { passive: true },
)

document.addEventListener('visibilitychange', sync)
new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting
  sync()
}).observe(reel)

// --- Mobile Navigation --------------------------------------------------------------------
const menu = document.getElementById('menu') as HTMLButtonElement
const nav = document.getElementById('nav')!
function setMenu(open: boolean) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
  menu.textContent = open ? '×' : '☰'
  menu.setAttribute('aria-label', open ? t('nav.menuClose') : t('nav.menuOpen'))
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')))
nav.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a')) setMenu(false)
})

// --- Quellen-Dialog ---------------------------------------------------------------------------
const dialog = document.getElementById('sources') as HTMLDialogElement
document.getElementById('sources-open')!.addEventListener('click', () => dialog.showModal())
document.getElementById('sources-close')!.addEventListener('click', () => dialog.close())
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close()
})

// --- Sprachwechsel -----------------------------------------------------------------------------
function renderAll() {
  setCounts()
  selectSport(sportIndex)
  renderRoutine()
  renderTeam()
  renderSlider()
  label()
  setMenu(nav.classList.contains('open'))
}

const langSelect = document.querySelector<HTMLSelectElement>('[data-lang-select]')
if (langSelect) {
  langSelect.value = locale
  langSelect.addEventListener('change', () => {
    locale = langSelect.value as Locale
    storeLocale(locale)
    dict = applyLocale(locale)
    renderAll()
  })
}

// --- Start -------------------------------------------------------------------------------------
selectSport(0)
selectDay(0)
selectFilter(0)
setCounts()
renderSlider()
show(0)
label()
