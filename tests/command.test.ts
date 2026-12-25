/**
 * Full-workflow tests for runPromptCommand: guards, asset and generation error
 * handling, extraction, editor review and main-editor placement, via fake
 * ctx/deps. No pi runtime import.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PromptDeps, PromptGenerateInput } from '../handler.ts'
import { runPromptCommand } from '../handler.ts'
import type { PromptAssets, PromptGenerationOutcome } from '../logic.ts'

interface Notify {
  message: string
  level: string
}

interface FixtureOptions {
  args?: string
  mode?: string
  model?: Record<string, unknown> | null
  loadAssets?: () => Promise<PromptAssets>
  generate?: (input: PromptGenerateInput) => Promise<PromptGenerationOutcome>
  editorResult?: string | undefined
}

const assets: PromptAssets = {
  skill: '---\nname: pi-prompt-sharpen\n---\n# Sharpen\n\nTurn rough into ready.',
  byTaskType: '# Per-class checklists',
  examples: '# Before / after',
}

function makeFixture(options: FixtureOptions = {}) {
  const notifications: Notify[] = []
  const editorCalls: Array<{ title: string; body: string }> = []
  const generateCalls: PromptGenerateInput[] = []
  const setEditorTexts: string[] = []

  const model =
    options.model === null
      ? null
      : { id: 'test-model', contextWindow: 100000, maxTokens: 4096, ...options.model }

  const ctx = {
    mode: options.mode ?? 'tui',
    model,
    ui: {
      notify: (message: string, level: string) => {
        notifications.push({ message, level })
      },
      editor: async (title: string, body: string) => {
        editorCalls.push({ title, body })
        return 'editorResult' in options ? options.editorResult : 'EDITED PROMPT'
      },
      setEditorText: (text: string) => {
        setEditorTexts.push(text)
      },
    },
  }

  const deps: PromptDeps = {
    loadAssets: options.loadAssets ?? (async () => assets),
    generate:
      options.generate ??
      (async (input) => {
        generateCalls.push(input)
        return { status: 'ok', text: '```\nSHARPENED\n```' }
      }),
  }

  return {
    notifications,
    editorCalls,
    generateCalls,
    setEditorTexts,
    run: () =>
      runPromptCommand(options.args ?? 'fix the bug', ctx as never, deps),
  }
}

test('empty args notify usage and skip generation', async () => {
  const f = makeFixture({ args: '   ' })
  await f.run()
  assert.deepEqual(f.notifications, [
    { message: 'Usage: /prompt <rough prompt>', level: 'error' },
  ])
  assert.equal(f.generateCalls.length, 0)
})

test('non-tui mode is rejected', async () => {
  const f = makeFixture({ mode: 'sdk' })
  await f.run()
  assert.deepEqual(f.notifications, [
    { message: 'prompt requires interactive mode', level: 'error' },
  ])
  assert.equal(f.generateCalls.length, 0)
})

test('missing model is rejected', async () => {
  const f = makeFixture({ model: null })
  await f.run()
  assert.deepEqual(f.notifications, [{ message: 'No model selected', level: 'error' }])
  assert.equal(f.generateCalls.length, 0)
})

test('asset load failure notifies Prompt failed and skips generation', async () => {
  const f = makeFixture({
    loadAssets: async () => {
      throw new Error('missing skill files')
    },
  })
  await f.run()
  assert.deepEqual(f.notifications, [
    { message: 'Prompt failed: missing skill files', level: 'error' },
  ])
  assert.equal(f.generateCalls.length, 0)
})

test('generation receives skill assets, rough prompt and model', async () => {
  const f = makeFixture({ args: '  fix the bug  ' })
  await f.run()
  assert.equal(f.generateCalls.length, 1)
  const input = f.generateCalls[0]
  assert.equal(input.userContent, 'fix the bug')
  assert.ok(input.systemPrompt.includes('applying the Sharpen skill'))
  assert.ok(input.systemPrompt.includes('Turn rough into ready.'))
  assert.ok(input.systemPrompt.includes('Per-class checklists'))
  assert.ok(input.systemPrompt.includes('Before / after'))
  assert.ok(!input.systemPrompt.includes('name: pi-prompt-sharpen'))
  assert.equal(input.model, input.ctx.model)
})

test('generation error outcome notifies Prompt failed', async () => {
  const f = makeFixture({ generate: async () => ({ status: 'error', message: 'model exploded' }) })
  await f.run()
  assert.deepEqual(f.notifications, [{ message: 'Prompt failed: model exploded', level: 'error' }])
  assert.equal(f.editorCalls.length, 0)
})

test('generation throw notifies Prompt failed', async () => {
  const f = makeFixture({
    generate: async () => {
      throw new Error('stream died')
    },
  })
  await f.run()
  assert.deepEqual(f.notifications, [{ message: 'Prompt failed: stream died', level: 'error' }])
})

test('aborted generation notifies Cancelled', async () => {
  const f = makeFixture({ generate: async () => ({ status: 'cancelled' }) })
  await f.run()
  assert.deepEqual(f.notifications, [{ message: 'Cancelled', level: 'info' }])
  assert.equal(f.editorCalls.length, 0)
})

test('editor cancel notifies Cancelled and leaves the main editor untouched', async () => {
  const f = makeFixture({ editorResult: undefined })
  await f.run()
  assert.deepEqual(f.notifications, [{ message: 'Cancelled', level: 'info' }])
  assert.equal(f.setEditorTexts.length, 0)
})

test('empty edited result notifies Prompt is empty at warning level', async () => {
  const f = makeFixture({ editorResult: '   \n' })
  await f.run()
  assert.deepEqual(f.notifications, [{ message: 'Prompt is empty', level: 'warning' }])
  assert.equal(f.setEditorTexts.length, 0)
})

test('accepted edit lands in the main editor with fenced content extracted', async () => {
  const f = makeFixture()
  await f.run()
  assert.deepEqual(f.notifications, [
    { message: 'Prompt ready. Press Enter to send.', level: 'info' },
  ])
  assert.equal(f.editorCalls.length, 1)
  assert.equal(f.editorCalls[0].title, 'Edit sharpened prompt')
  assert.equal(f.editorCalls[0].body, 'SHARPENED')
  assert.deepEqual(f.setEditorTexts, ['EDITED PROMPT'])
})
