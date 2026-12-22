/**
 * TLS-Vermittler 127.0.0.1:54843 -> 127.0.0.1:54321, nur für den lokalen Teststack:
 * die App verlangt https, der Stack spricht http. Schlüssel und Zertifikat (selbst
 * ausgestellt, für 127.0.0.1) liegen ausserhalb des Repos: REAL_TLS_KEY, NODE_EXTRA_CA_CERTS.
 */
import { readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'

const { REAL_TLS_KEY, NODE_EXTRA_CA_CERTS } = process.env
if (!REAL_TLS_KEY || !NODE_EXTRA_CA_CERTS) throw new Error('REAL_TLS_KEY und NODE_EXTRA_CA_CERTS fehlen')

https
  .createServer({ key: readFileSync(REAL_TLS_KEY), cert: readFileSync(NODE_EXTRA_CA_CERTS) }, (req, res) => {
    const weiter = http.request({ host: '127.0.0.1', port: 54321, method: req.method, path: req.url, headers: { ...req.headers, host: '127.0.0.1:54321' } }, (antwort) => {
      res.writeHead(antwort.statusCode, antwort.headers)
      antwort.pipe(res)
    })
    weiter.on('error', () => res.destroy())
    req.on('error', () => weiter.destroy())
    res.on('close', () => weiter.destroy())
    req.pipe(weiter)
  })
  .listen(54843, '127.0.0.1')
