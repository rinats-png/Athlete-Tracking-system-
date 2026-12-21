import { defineConfig, type Plugin } from 'vite'

/**
 * Relative Basis: die Seite wird auch von einem Unterpfad aus veröffentlicht
 * (Artifact-Vorschau), nicht nur von der Wurzel einer eigenen Domain. Mit
 * `base: './'` verweisen die von Vite erzeugten Skript- und Stylesheet-Pfade
 * relativ auf `assets/…`, egal unter welchem Pfad `index.html` am Ende liegt.
 *
 * Social-Preview: `og:image`, `og:url` und `twitter:image` brauchen eine
 * absolute Adresse. Die endgültige Domain ist noch nicht festgelegt, deshalb
 * kommt sie aus `VITE_SITE_URL` beim Bauen. Ohne Angabe entfallen diese
 * Tags statt eine erfundene Adresse auszuliefern.
 */
const siteUrl = (process.env.VITE_SITE_URL || '').replace(/\/$/, '')

function socialMeta(): Plugin {
  return {
    name: 'kydon-social-meta',
    transformIndexHtml(html) {
      if (siteUrl) return html.replaceAll('%KYDON_SITE_URL%', siteUrl)
      console.warn('[kydon] VITE_SITE_URL nicht gesetzt: Social-Preview-Tags werden weggelassen.')
      return html.replace(/\n\s*<meta[^>]*(%KYDON_SITE_URL%|og:image:)[^>]*\/>/g, '')
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [socialMeta()],
})
