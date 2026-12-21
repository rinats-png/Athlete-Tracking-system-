// Lighthouse CI gegen den gebauten Stand (dist). Labormessungen, keine Felddaten.
// Profil per Umgebungsvariable: LH_PRESET=mobile (Standard) oder desktop.
// SEO wird nur für die Startseite geprüft: /go/ ist absichtlich noindex (Kampagnenroute).
const preset = process.env.LH_PRESET === 'desktop' ? 'desktop' : 'mobile'
const chrome = process.env.KYDON_CHROMIUM || '/opt/pw-browsers/chromium'

const basis = {
  'categories:performance': ['error', { minScore: preset === 'desktop' ? 0.95 : 0.9 }],
  'categories:accessibility': ['error', { minScore: 1 }],
  'categories:best-practices': ['error', { minScore: 1 }],
  'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
}

module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      url: ['http://localhost/index.html', 'http://localhost/go/index.html'],
      numberOfRuns: 3,
      settings: {
        ...(preset === 'desktop' ? { preset: 'desktop' } : {}),
        chromeFlags: '--no-sandbox',
        chromePath: process.env.CHROME_PATH || chrome,
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      },
    },
    upload: { target: 'filesystem', outputDir: process.env.LH_OUT || './lighthouse-bericht' },
    assert: {
      assertMatrix: [
        {
          matchingUrlPattern: '^https?://[^/]+/index\\.html$',
          assertions: { ...basis, 'categories:seo': ['error', { minScore: 1 }] },
        },
        {
          matchingUrlPattern: '/go/index\\.html$',
          assertions: basis,
        },
      ],
    },
  },
}
