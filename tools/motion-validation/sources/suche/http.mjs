// Höflicher HTTP-Abruf für die Datensatzsuche: robots.txt, Mindestabstand je Host, Wiederholung bei 429/5xx,
// Zwischenspeicher auf der Platte. Keine Anmeldung, keine Schlüssel, keine personenbezogenen Kopfzeilen.

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const USER_AGENT = 'kydon-recherche/1.0 (Datensatzsuche, Metadaten; ohne Konto)';

const letzterAbruf = new Map(); // host -> Zeitpunkt
const warteschlange = new Map(); // host -> Promise (seriell je Host)
const robotsCache = new Map(); // host -> Regeln

/**
 * Dokumentierte Programmierschnittstellen, deren robots.txt den API-Pfad für Crawler sperrt, deren Betreiber
 * aber eine eigene API-Nutzungsregel mit Abrufraten veröffentlichen. Für diese Hosts gilt die API-Regel
 * (Abstand unten), nicht die Crawler-Regel; jede Abweichung wird im Lauf protokolliert. Für alle anderen
 * Hosts und für Webseiten gilt robots.txt unverändert.
 */
export const DOKUMENTIERTE_APIS = {
  'zenodo.org': {
    pfad: /^\/api\/records/,
    regel: 'https://developers.zenodo.org/ (Gäste: 60/min global, Suche 30/min, Seitengröße ≤ 25)',
  },
  'api.osf.io': { pfad: /^\/v2\//, regel: 'https://developer.osf.io/ (öffentliche Knoten ohne Anmeldung lesbar)' },
  'share.osf.io': { pfad: /^\/api\/v3\/index-card-search/, regel: 'SHARE/OSF-Suchschnittstelle, https://share.osf.io/api/v3/' },
  'eutils.ncbi.nlm.nih.gov': {
    pfad: /^\/entrez\/eutils\//,
    regel: 'https://www.ncbi.nlm.nih.gov/books/NBK25497/ (ohne Schlüssel ≤ 3/s; tool und email erbeten)',
  },
};

/** Mindestabstand je Host in ms (konservativ unter den veröffentlichten Grenzen). */
const ABSTAND = { 'zenodo.org': 2100, 'share.osf.io': 2000, 'api.osf.io': 1100, 'eutils.ncbi.nlm.nih.gov': 400, default: 1100 };

export const protokoll = []; // Abweichungen von robots.txt zugunsten dokumentierter API-Regeln

let cacheDir = null;
export function setzeCache(dir) {
  cacheDir = dir;
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Sehr kleiner robots.txt-Leser: Abschnitte für `*` bzw. unseren Agenten, Disallow/Allow, Präfix und `*`. */
export function parseRobots(text) {
  const regeln = [];
  let gilt = false;
  let gruppeHatteRegel = false;
  for (const zeile of text.split(/\r?\n/)) {
    const z = zeile.replace(/#.*/, '').trim();
    const m = /^([A-Za-z-]+)\s*:?\s*(.*)$/.exec(z);
    if (!m) continue;
    const feld = m[1].toLowerCase();
    const wert = m[2].trim();
    if (feld === 'user-agent') {
      if (gruppeHatteRegel) {
        gilt = false;
        gruppeHatteRegel = false;
      }
      if (wert === '*' || /kydon/i.test(wert)) gilt = true;
    } else if (feld === 'disallow' || feld === 'allow') {
      gruppeHatteRegel = true;
      if (gilt && wert) regeln.push({ erlaubt: feld === 'allow', muster: wert });
    }
  }
  return regeln;
}

export function passt(muster, pfad) {
  const re = new RegExp('^' + muster.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
  return re.test(pfad);
}

/** true, wenn robots.txt den Pfad für uns erlaubt (längste passende Regel gewinnt). */
export async function robotsErlaubt(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.host)) {
    let regeln = [];
    try {
      const r = await fetch(`${u.protocol}//${u.host}/robots.txt`, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(15000),
      });
      if (r.ok) regeln = parseRobots(await r.text());
    } catch {
      /* nicht erreichbar → keine Regeln */
    }
    robotsCache.set(u.host, regeln);
  }
  const pfad = u.pathname + u.search;
  let best = null;
  for (const r of robotsCache.get(u.host)) {
    if (passt(r.muster, pfad) && (!best || r.muster.length > best.muster.length)) best = r;
  }
  if (!best || best.erlaubt) return true;
  const api = DOKUMENTIERTE_APIS[u.host];
  if (api && api.pfad.test(u.pathname)) {
    if (!protokoll.some((p) => p.host === u.host))
      protokoll.push({ host: u.host, robots: best.muster, regel: api.regel, hinweis: 'robots.txt sperrt Crawler; dokumentierte API-Regel angewandt' });
    return true;
  }
  return false;
}

async function imTakt(host, fn) {
  const vorher = warteschlange.get(host) || Promise.resolve();
  const jetzt = vorher.then(async () => {
    const abstand = ABSTAND[host] ?? ABSTAND.default;
    const warten = (letzterAbruf.get(host) || 0) + abstand - Date.now();
    if (warten > 0) await pause(warten);
    try {
      return await fn();
    } finally {
      letzterAbruf.set(host, Date.now());
    }
  });
  warteschlange.set(host, jetzt.catch(() => {}));
  return jetzt;
}

/**
 * JSON (oder Text) holen. Optionen: method, body, headers, text (true = Text statt JSON), cache (Standard true).
 * Wirft bei robots-Verbot oder endgültigem Fehler.
 */
export async function hole(url, opt = {}) {
  const { method = 'GET', body, headers = {}, text = false, cache = true } = opt;
  const key = createHash('sha256').update(method + ' ' + url + ' ' + (body || '')).digest('hex').slice(0, 32);
  if (cache && cacheDir) {
    try {
      const roh = await readFile(join(cacheDir, key + '.json'), 'utf8');
      const c = JSON.parse(roh);
      return text ? c.body : JSON.parse(c.body);
    } catch {
      /* nicht im Cache */
    }
  }
  if (!(await robotsErlaubt(url))) throw new Error(`robots.txt verbietet ${url}`);
  const host = new URL(url).host;
  let letzterFehler;
  for (let versuch = 0; versuch < 4; versuch++) {
    const res = await imTakt(host, () =>
      fetch(url, {
        method,
        body,
        headers: { 'User-Agent': USER_AGENT, Accept: text ? '*/*' : 'application/json', ...headers },
        signal: AbortSignal.timeout(45000),
      }).catch((e) => ({ ok: false, status: 0, fehler: e })),
    );
    if (res.ok) {
      const b = await res.text();
      if (cache && cacheDir) {
        await mkdir(cacheDir, { recursive: true });
        await writeFile(join(cacheDir, key + '.json'), JSON.stringify({ url, method, body: b, abgerufen: new Date().toISOString() }));
      }
      return text ? b : JSON.parse(b);
    }
    letzterFehler = `${res.status} ${res.fehler?.message || ''}`.trim();
    if (res.status && res.status < 500 && res.status !== 429) break; // 4xx außer 429: nicht wiederholen
    const ra = Number(res.headers?.get?.('retry-after'));
    await pause(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2000 * 2 ** versuch);
  }
  throw new Error(`Abruf fehlgeschlagen (${letzterFehler}): ${url}`);
}
