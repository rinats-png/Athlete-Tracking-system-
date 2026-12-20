// API-Adapter der Repositorien. Jeder Adapter liest den AKTUELLEN
// Originaleintrag über die offizielle Schnittstelle und liefert:
//   { titel, version, lizenz: { roh, norm, url }, zugang, dateien: [
//       { pfad, groesse, url, pruefsumme: { algo, wert } | null, zugang } ] }
// Lizenz und Zugang werden live geprüft – nie aus dem Register übernommen.

import { curlJson, curlText, normLizenz, sichererRelPfad } from '../lib/common.mjs'

// ---------------------------------------------------------------- Mendeley
async function mendeley(q) {
  const basis = `https://data.mendeley.com/public-api/datasets/${q.id}`
  const meta = await curlJson(`${basis}?version=${q.version}`)
  const ordner = await curlJson(`${basis}/folders/${q.version}`).catch(() => [])
  const nachId = new Map(ordner.map((o) => [o.id, o]))
  const ordnerPfad = (id) => {
    const teile = []
    let o = nachId.get(id)
    while (o) {
      teile.unshift(o.name)
      o = o.parent_id ? nachId.get(o.parent_id) : null
    }
    return teile.join('/')
  }
  const dateien = []
  for (const fid of ['root', ...ordner.map((o) => o.id)]) {
    const liste = await curlJson(`${basis}/files?folder_id=${fid}&version=${q.version}`)
    for (const f of liste) {
      const cd = f.content_details ?? {}
      const pfad = sichererRelPfad(fid === 'root' ? f.filename : `${ordnerPfad(fid)}/${f.filename}`)
      dateien.push({
        pfad,
        groesse: f.size ?? cd.size,
        url: cd.download_url,
        pruefsumme: cd.sha256_hash ? { algo: 'sha256', wert: cd.sha256_hash } : null,
        zugang: f.status === 'COMPLETED' ? 'offen' : f.status,
      })
    }
  }
  const lz = meta.data_licence ?? {}
  return {
    titel: meta.name,
    version: meta.version,
    veroeffentlicht: meta.publish_date,
    doi: meta.doi?.id,
    lizenz: { roh: lz.full_name ?? lz.short_name, norm: normLizenz(lz.short_name ?? lz.url), url: lz.url },
    zugang: meta.confidential ? 'vertraulich' : 'offen',
    beschreibung: meta.description,
    methode: meta.method,
    dateien,
  }
}

// ---------------------------------------------------------------- Zenodo
async function zenodo(q) {
  const d = await curlJson(`https://zenodo.org/api/records/${q.id}`)
  const m = d.metadata ?? {}
  const dateien = (d.files ?? []).map((f) => {
    const [algo, wert] = String(f.checksum ?? '').split(':')
    return {
      pfad: sichererRelPfad(f.key),
      groesse: f.size,
      url: f.links?.self ?? f.links?.content,
      pruefsumme: wert ? { algo, wert } : null,
      zugang: (m.access_right ?? 'open') === 'open' ? 'offen' : m.access_right,
    }
  })
  return {
    titel: m.title,
    version: m.version ?? d.revision,
    veroeffentlicht: m.publication_date,
    doi: d.doi,
    lizenz: { roh: m.license?.id, norm: normLizenz(m.license?.id), url: null },
    zugang: m.access_right,
    beschreibung: m.description,
    dateien,
  }
}

// ---------------------------------------------------------------- Figshare
async function figshare(q) {
  const d = await curlJson(`https://api.figshare.com/v2/articles/${q.id}${q.version ? `/versions/${q.version}` : ''}`)
  const dateien = (d.files ?? []).map((f) => ({
    pfad: sichererRelPfad(f.name),
    groesse: f.size,
    url: f.download_url,
    pruefsumme: f.computed_md5 ? { algo: 'md5', wert: f.computed_md5 } : null,
    zugang: f.is_link_only ? 'nur-link' : 'offen',
  }))
  return {
    titel: d.title,
    version: d.version,
    veroeffentlicht: d.published_date,
    doi: d.doi,
    lizenz: { roh: d.license?.name ?? null, norm: normLizenz(d.license?.name), url: d.license?.url ?? null },
    zugang: d.is_embargoed ? 'embargo' : 'offen',
    beschreibung: d.description,
    dateien,
  }
}

// ---------------------------------------------------------------- Dataverse
async function dataverse(q) {
  const host = q.host ?? 'entrepot.recherche.data.gouv.fr'
  const d = await curlJson(`https://${host}/api/datasets/:persistentId/?persistentId=doi:${q.doi}`)
  const v = d.data.latestVersion
  const dateien = (v.files ?? []).map((f) => {
    const df = f.dataFile
    const rel = f.directoryLabel ? `${f.directoryLabel}/${df.filename}` : df.filename
    return {
      pfad: sichererRelPfad(rel),
      groesse: df.filesize,
      url: `https://${host}/api/access/datafile/${df.id}?format=original`,
      pruefsumme: df.checksum ? { algo: df.checksum.type.toLowerCase().replace('-', ''), wert: df.checksum.value } : null,
      zugang: f.restricted ? 'eingeschraenkt' : 'offen',
    }
  })
  const titel = v.metadataBlocks?.citation?.fields?.find((x) => x.typeName === 'title')?.value
  return {
    titel,
    version: `${v.versionNumber}.${v.versionMinorNumber}`,
    veroeffentlicht: v.releaseTime,
    doi: q.doi,
    lizenz: { roh: v.license?.name ?? v.termsOfUse ?? null, norm: normLizenz(v.license?.name ?? v.license?.uri), url: v.license?.uri ?? null },
    zugang: v.fileAccessRequest ? 'anfrage-moeglich' : 'offen',
    nutzungsbedingungen: v.termsOfUse ?? v.termsOfAccess ?? null,
    dateien,
  }
}

// ---------------------------------------------------------------- Bath (EPrints)
async function bath(q) {
  const d = await curlJson(`https://researchdata.bath.ac.uk/cgi/export/eprint/${q.id}/JSON/bata-eprint-${q.id}.js`)
  const dateien = []
  const lizenzen = new Set()
  for (const doc of d.documents ?? []) {
    if (doc.license) lizenzen.add(doc.license)
    for (const f of doc.files ?? []) {
      dateien.push({
        pfad: sichererRelPfad(f.filename),
        groesse: Number(f.filesize),
        url: `https://researchdata.bath.ac.uk/${q.id}/${doc.pos}/${encodeURIComponent(f.filename)}`,
        pruefsumme: f.hash ? { algo: String(f.hash_type).toLowerCase(), wert: f.hash } : null,
        // «staffonly» heißt: nur nach Antrag/Zustimmung – nie laden.
        zugang: doc.security === 'public' ? 'offen' : doc.security,
        lizenz: doc.license ?? null,
      })
    }
  }
  const roh = [...lizenzen].join(', ')
  return {
    titel: d.title,
    version: d.date,
    veroeffentlicht: d.date,
    doi: d.doi,
    lizenz: { roh, norm: lizenzen.size === 1 ? normLizenz(roh) : 'GEMISCHT', url: null },
    zugang: dateien.every((f) => f.zugang === 'offen') ? 'offen' : 'teilweise-auf-anfrage',
    dateien,
  }
}

// ---------------------------------------------------------------- DSpace 7 (Georgia Tech)
async function dspace(q) {
  const host = q.host ?? 'repository.gatech.edu'
  const item = await curlJson(`https://${host}/server/api/core/items/${q.id}`)
  const md = item.metadata ?? {}
  const wert = (k) => md[k]?.[0]?.value ?? null
  const bundles = await curlJson(`https://${host}/server/api/core/items/${q.id}/bundles`)
  const original = bundles._embedded.bundles.find((b) => b.name === 'ORIGINAL')
  const bs = await curlJson(`${original._links.bitstreams.href}?size=500`)
  const dateien = bs._embedded.bitstreams.map((b) => ({
    pfad: sichererRelPfad(b.name),
    groesse: b.sizeBytes,
    url: `https://${host}/server/api/core/bitstreams/${b.id}/content`,
    pruefsumme: b.checkSum?.value ? { algo: b.checkSum.checkSumAlgorithm.toLowerCase(), wert: b.checkSum.value } : null,
    zugang: 'offen',
  }))
  return {
    titel: wert('dc.title'),
    version: wert('dc.date.issued'),
    veroeffentlicht: wert('dc.date.issued'),
    doi: q.doi,
    lizenz: { roh: wert('dc.rights'), norm: normLizenz(wert('dc.rights.uri') ?? wert('dc.rights')), url: wert('dc.rights.uri') },
    zugang: 'offen',
    dateien,
  }
}

// ---------------------------------------------------------------- generisch HTTP
// Für Quellen mit fester Dateiliste im Register (z. B. Projektseiten).
// Die Lizenz wird hier aus einer live abgerufenen Seite per Textsuche belegt.
async function http(q) {
  let lizenz = { roh: null, norm: null, url: null }
  if (q.lizenzSeite) {
    const t = await curlText(q.lizenzSeite)
    const treffer = (q.lizenzMuster ?? []).find((m) => t.includes(m))
    lizenz = { roh: treffer ?? null, norm: normLizenz(treffer), url: q.lizenzSeite }
  }
  return {
    titel: q.name,
    version: q.version ?? null,
    lizenz,
    zugang: 'offen',
    dateien: (q.dateien ?? []).map((f) => ({ ...f, pfad: sichererRelPfad(f.pfad), zugang: 'offen' })),
  }
}

export const ADAPTER = { mendeley, zenodo, figshare, dataverse, bath, dspace, http }

export async function auflisten(q) {
  const a = ADAPTER[q.repository]
  if (!a) throw new Error(`Kein Adapter für Repository «${q.repository}»`)
  return a(q)
}
