import base from './playwright.config'

/** Nur zur Ursachensuche: ohne Service Worker (`KYDON_OHNE_SW=1`), sonst wie immer. */
export default { ...base, use: { ...base.use, ...(process.env.KYDON_ECHTER_SERVER ? { ignoreHTTPSErrors: true } : {}), ...(process.env.KYDON_OHNE_SW ? { serviceWorkers: 'block' as const } : {}) } }
