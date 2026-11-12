import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

test('production build contains an installable manifest and offline service worker', () => {
  const manifestPath = new URL('../dist/manifest.webmanifest', import.meta.url)
  const workerPath = new URL('../dist/sw.js', import.meta.url)
  assert.ok(existsSync(manifestPath), 'manifest is generated')
  assert.ok(existsSync(workerPath), 'service worker is generated')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  assert.equal(manifest.display, 'standalone')
  assert.deepEqual(manifest.icons.map(({ sizes }: { sizes: string }) => sizes), ['192x192', '512x512'])
  const worker = readFileSync(workerPath, 'utf8')
  assert.match(worker, /index\.html/)
  assert.match(worker, /assets\/index-/)
})
