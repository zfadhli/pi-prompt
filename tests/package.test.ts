import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const skillsRoot = fileURLToPath(new URL('../skills', import.meta.url))

function skillFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...skillFiles(path))
    else if (entry.name === 'SKILL.md') found.push(path)
  }
  return found
}

function skillName(path: string): string | undefined {
  const content = readFileSync(path, 'utf8')
  const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] ?? ''
  return frontmatter.match(/^name:[ \t]*(.+?)[ \t]*$/m)?.[1]
}

test('bundled skill names are prefixed and do not collide with sharpen', () => {
  const files = skillFiles(skillsRoot)
  assert.ok(files.length > 0, 'expected at least one bundled skill')
  for (const file of files) {
    const name = skillName(file)
    assert.ok(name, `missing frontmatter name in ${file}`)
    assert.notEqual(name, 'sharpen', `bare sharpen name collides with existing skill in ${file}`)
    assert.match(name!, /^pi-prompt-/, `bundled skill name must start with pi-prompt- in ${file}`)
  }
})

test('/prompt extension is the sole Pi surface', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.deepEqual(pkg.pi?.extensions, ['./extensions/prompt.ts'])
  assert.equal(
    Object.hasOwn(pkg.pi ?? {}, 'skills'),
    false,
    'skills must not be exposed as a Pi resource when /prompt is the sole surface',
  )
})
