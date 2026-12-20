// Adapter für offizielle, kontofreie Such-APIs. Jeder Adapter: `suche(abfrage, n)` → Kandidaten im
// gemeinsamen Schema; optional `dateien(kandidat)` → Dateiliste aus der API (nur Metadaten, kein Download).
//
// Mendeley Data: Die eigene Such-API braucht ein Konto (OAuth) und robots.txt verbietet /api/ und ?search=.
// Mendeley-DOIs (Präfix 10.17632) sind bei DataCite registriert → Suche über DataCite mit `prefix`.

import { hole } from './http.mjs';
import { leererKandidat, normDoi, lizenzVorbewertung } from './schema.mjs';

const enc = encodeURIComponent;
const kurz = (s, n = 600) => (s ? String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : null);

function basis(api, abfrage, felder) {
  const k = leererKandidat();
  for (const [f, v] of Object.entries(felder)) if (v !== undefined) k[f] = v; // undefined → bleibt null
  k.doi = normDoi(k.doi);
  k.id = k.doi ? 'doi:' + k.doi : k.url ? 'url:' + k.url : null;
  k.lizenz = { ...leererKandidat().lizenz, ...(felder.lizenz || {}) };
  if (k.lizenz.angabe) Object.assign(k.lizenz, lizenzVorbewertung(k.lizenz.angabe));
  k.fundstellen = [{ api, abfrage: abfrage.text, sprache: abfrage.sprache, abgerufen: new Date().toISOString().slice(0, 10) }];
  return k;
}

export const adapter = {
  zenodo: {
    async suche(a, n) {
      const d = await hole(`https://zenodo.org/api/records?q=${enc(a.text)}&size=${Math.min(n, 25)}&type=dataset&sort=bestmatch`);
      return d.hits.hits.map((h) =>
        basis('zenodo', a, {
          name: h.metadata.title,
          herkunft: 'Zenodo',
          doi: h.doi,
          url: h.links?.self_html || `https://zenodo.org/records/${h.id}`,
          version: h.metadata.version || null,
          veroeffentlicht: h.metadata.publication_date,
          lizenz: { angabe: h.metadata.license?.id || null, spdx: h.metadata.license?.id || null, bedingungen: h.metadata.access_right || null },
          beschreibung: kurz(h.metadata.description),
          quelleRoh: 'zenodo:' + h.id,
          dateien: (h.files || []).map((f) => ({ name: f.key, groesse: f.size, url: f.links?.self || null, pruefsumme: f.checksum || null })),
          volumenBytes: (h.files || []).reduce((s, f) => s + (f.size || 0), 0) || null,
        }),
      );
    },
  },

  figshare: {
    async suche(a, n) {
      const d = await hole('https://api.figshare.com/v2/articles/search', {
        method: 'POST',
        body: JSON.stringify({ search_for: a.text, item_type: 3, page_size: n }),
        headers: { 'Content-Type': 'application/json' },
      });
      return d.map((x) =>
        basis('figshare', a, {
          name: x.title,
          herkunft: 'Figshare',
          doi: x.doi,
          url: x.url_public_html,
          veroeffentlicht: x.published_date?.slice(0, 10),
          quelleRoh: 'figshare:' + x.id,
        }),
      );
    },
    async dateien(k) {
      const id = k.quelleRoh?.split(':')[1];
      if (!id) return k;
      const d = await hole(`https://api.figshare.com/v2/articles/${id}`);
      k.version = k.version ?? String(d.version ?? '');
      k.lizenz.angabe = k.lizenz.angabe ?? d.license?.name ?? null;
      if (k.lizenz.angabe) Object.assign(k.lizenz, lizenzVorbewertung(k.lizenz.angabe));
      k.beschreibung = k.beschreibung ?? kurz(d.description);
      k.dateien = (d.files || []).map((f) => ({ name: f.name, groesse: f.size, url: f.download_url, pruefsumme: f.computed_md5 ? 'md5:' + f.computed_md5 : null }));
      k.volumenBytes = k.dateien.reduce((s, f) => s + (f.groesse || 0), 0) || null;
      return k;
    },
  },

  datacite: {
    async suche(a, n) {
      const prefix = a.prefix ? `&prefix=${enc(a.prefix)}` : '';
      const d = await hole(`https://api.datacite.org/dois?query=${enc(a.text)}&resource-type-id=dataset&page%5Bsize%5D=${n}${prefix}`);
      return d.data.map((x) => {
        const at = x.attributes;
        const r = at.rightsList?.[0];
        return basis('datacite', a, {
          name: at.titles?.[0]?.title,
          herkunft: at.publisher?.name || at.publisher || null,
          doi: at.doi,
          url: at.url,
          version: at.version || null,
          veroeffentlicht: at.publicationYear ? String(at.publicationYear) : null,
          lizenz: { angabe: r ? r.rights || r.rightsIdentifier || r.rightsUri : null, spdx: r?.rightsIdentifier || null },
          beschreibung: kurz(at.descriptions?.[0]?.description),
          quelleRoh: 'datacite:' + at.doi,
          einschraenkungen: at.sizes?.length ? 'Größenangabe DataCite: ' + at.sizes.join(', ') : null,
        });
      });
    },
  },

  crossref: {
    async suche(a, n) {
      const d = await hole(`https://api.crossref.org/works?query=${enc(a.text)}&filter=type:dataset&rows=${n}`);
      return d.message.items.map((x) =>
        basis('crossref', a, {
          name: x.title?.[0],
          herkunft: x.publisher,
          doi: x.DOI,
          url: x.URL,
          veroeffentlicht: x.issued?.['date-parts']?.[0]?.join('-') || null,
          lizenz: { angabe: x.license?.[0]?.URL || null },
          quelleRoh: 'crossref:' + x.DOI,
        }),
      );
    },
  },

  openalex: {
    async suche(a, n) {
      const d = await hole(`https://api.openalex.org/works?search=${enc(a.text)}&filter=type:dataset&per-page=${n}`);
      return d.results.map((x) =>
        basis('openalex', a, {
          name: x.title,
          herkunft: x.primary_location?.source?.display_name || null,
          doi: x.doi,
          url: x.primary_location?.landing_page_url || x.id,
          veroeffentlicht: x.publication_date,
          lizenz: { angabe: x.primary_location?.license || x.best_oa_location?.license || null },
          quelleRoh: 'openalex:' + x.id,
        }),
      );
    },
  },

  openaire: {
    async suche(a, n) {
      const d = await hole(`https://api.openaire.eu/graph/v2/researchProducts?search=${enc(a.text)}&type=dataset&pageSize=${n}`);
      return (d.results || []).map((x) => {
        const inst = x.instances?.[0];
        return basis('openaire', a, {
          name: x.mainTitle,
          herkunft: x.publisher || inst?.hostedBy?.value || null,
          doi: x.pids?.find((p) => p.scheme === 'doi')?.value || null,
          url: inst?.urls?.[0] || null,
          version: x.version || null,
          veroeffentlicht: x.publicationDate,
          lizenz: { angabe: inst?.license || null, bedingungen: x.bestAccessRight?.label || null },
          beschreibung: kurz(x.descriptions?.[0]),
          quelleRoh: 'openaire:' + x.id,
        });
      });
    },
  },

  osf: {
    async suche(a, n) {
      const d = await hole(
        `https://share.osf.io/api/v3/index-card-search?cardSearchText=${enc(a.text)}&cardSearchFilter%5BresourceType%5D=Project,Registration&page%5Bsize%5D=${n}`,
      );
      return (d.data || [])
        .filter((x) => x['@id'])
        .map((x) =>
          basis('osf', a, {
            name: x.title?.[0]?.['@value'] || x.name?.[0]?.['@value'] || null,
            herkunft: 'OSF',
            url: x['@id'],
            veroeffentlicht: x.dateCreated?.[0]?.['@value'] || null,
            lizenz: { angabe: x.rights?.[0]?.name?.[0]?.['@value'] || x.rights?.[0]?.['@id'] || null },
            beschreibung: kurz(x.description?.[0]?.['@value']),
            quelleRoh: 'osf:' + x['@id'],
          }),
        );
    },
  },

  huggingface: {
    async suche(a, n) {
      const d = await hole(`https://huggingface.co/api/datasets?search=${enc(a.text)}&limit=${n}&full=true`);
      return d.map((x) =>
        basis('huggingface', a, {
          name: x.id,
          herkunft: 'Hugging Face Hub',
          url: `https://huggingface.co/datasets/${x.id}`,
          veroeffentlicht: x.createdAt?.slice(0, 10),
          lizenz: {
            angabe: x.cardData?.license ? String(x.cardData.license) : x.tags?.find((t) => t.startsWith('license:'))?.slice(8) || null,
            bedingungen: x.gated ? 'gated (Zustimmung auf der Seite nötig)' : null,
          },
          beschreibung: kurz(x.description),
          quelleRoh: 'hf:' + x.id,
        }),
      );
    },
    async dateien(k) {
      const id = k.quelleRoh?.slice(3);
      const d = await hole(`https://huggingface.co/api/datasets/${id}/tree/main?recursive=false`);
      k.dateien = d.map((f) => ({ name: f.path, groesse: f.size ?? null, url: `https://huggingface.co/datasets/${id}/resolve/main/${f.path}`, pruefsumme: f.lfs?.oid ? 'sha256:' + f.lfs.oid : null }));
      return k;
    },
  },

  dataverse: {
    async suche(a, n) {
      const d = await hole(`https://dataverse.harvard.edu/api/search?q=${enc(a.text)}&type=dataset&per_page=${n}`);
      return d.data.items.map((x) =>
        basis('dataverse', a, {
          name: x.name,
          herkunft: 'Harvard Dataverse' + (x.name_of_dataverse ? ' / ' + x.name_of_dataverse : ''),
          doi: x.global_id?.startsWith('doi:') ? x.global_id : null,
          url: x.url,
          version: x.majorVersion != null ? `${x.majorVersion}.${x.minorVersion}` : null,
          veroeffentlicht: x.published_at?.slice(0, 10),
          beschreibung: kurz(x.description),
          quelleRoh: 'dataverse:' + x.global_id,
        }),
      );
    },
    async dateien(k) {
      const pid = k.quelleRoh?.slice('dataverse:'.length);
      const d = await hole(`https://dataverse.harvard.edu/api/datasets/:persistentId/?persistentId=${enc(pid)}`);
      const v = d.data.latestVersion;
      k.lizenz.angabe = k.lizenz.angabe ?? v.license?.name ?? (v.termsOfUse ? kurz(v.termsOfUse, 300) : null);
      if (k.lizenz.angabe) Object.assign(k.lizenz, lizenzVorbewertung(k.lizenz.angabe));
      k.dateien = (v.files || []).map((f) => ({
        name: f.dataFile.filename,
        groesse: f.dataFile.filesize,
        url: `https://dataverse.harvard.edu/api/access/datafile/${f.dataFile.id}`,
        pruefsumme: f.dataFile.checksum ? `${f.dataFile.checksum.type}:${f.dataFile.checksum.value}`.toLowerCase() : null,
        eingeschraenkt: f.restricted || false,
      }));
      k.volumenBytes = k.dateien.reduce((s, f) => s + (f.groesse || 0), 0) || null;
      return k;
    },
  },

  europepmc: {
    // Publikationen (Data Descriptors, Supplements) – keine Datensätze; Treffer dienen als Spur zu Daten.
    async suche(a, n) {
      const d = await hole(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${enc(a.text)}&format=json&pageSize=${n}&resultType=lite`);
      return (d.resultList?.result || []).map((x) =>
        basis('europepmc', a, {
          name: x.title,
          herkunft: 'Publikation: ' + (x.journalTitle || x.source),
          doi: x.doi || null,
          url: x.doi ? `https://doi.org/${x.doi}` : `https://europepmc.org/article/${x.source}/${x.id}`,
          veroeffentlicht: x.firstPublicationDate || x.pubYear,
          quelleRoh: `europepmc:${x.source}:${x.id}`,
          einschraenkungen: 'Publikation, kein Datensatzeintrag – Datenverfügbarkeit im Artikel prüfen',
        }),
      );
    },
  },

  ncbi: {
    // PubMed über E-Utilities (ohne Schlüssel ≤ 3 Abfragen/s). Liefert Publikationen als Spur.
    // Standardmäßig AUS (`--apis ncbi` schaltet ein): NCBI erbittet eine E-Mail-Adresse je Anfrage; wir
    // senden keine personenbezogenen Angaben. Europe PMC deckt PubMed-Inhalte ab.
    standardAus: true,
    async suche(a, n) {
      const s = await hole(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${enc(a.text)}&retmode=json&retmax=${n}&tool=kydon-recherche`);
      const ids = s.esearchresult?.idlist || [];
      if (!ids.length) return [];
      const d = await hole(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(',')}&retmode=json&tool=kydon-recherche`);
      return ids.map((id) => {
        const x = d.result[id];
        const doi = x?.articleids?.find((i) => i.idtype === 'doi')?.value || null;
        return basis('ncbi', a, {
          name: x?.title,
          herkunft: 'Publikation: ' + (x?.fulljournalname || x?.source || 'PubMed'),
          doi,
          url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
          veroeffentlicht: x?.sortpubdate?.slice(0, 10).replace(/\//g, '-') || null,
          quelleRoh: 'pubmed:' + id,
          einschraenkungen: 'Publikation, kein Datensatzeintrag – Datenverfügbarkeit im Artikel prüfen',
        });
      });
    },
  },
};

/** Zenodo-Einzeleintrag per DOI oder Record-ID (für die Prüfung am Original). */
export async function zenodoEintrag(id) {
  return hole(`https://zenodo.org/api/records/${id}`);
}

/** DataCite-Einzeleintrag (Lizenz, Größe, Version am Registereintrag). */
export async function dataciteEintrag(doi) {
  return hole(`https://api.datacite.org/dois/${enc(normDoi(doi))}`);
}
