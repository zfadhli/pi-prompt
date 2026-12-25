import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

test('/prompt extension is the sole Pi surface', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.deepEqual(pkg.pi?.extensions, ['./extensions/prompt.ts'])
  assert.equal(
    Object.hasOwn(pkg.pi ?? {}, 'skills'),
    false,
    'skills must not be exposed as a Pi resource when /prompt is the sole surface',
  )
})
