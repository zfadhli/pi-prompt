/**
 * Pure-logic tests: frontmatter stripping, prompt generation building,
 * response classification and fenced-block extraction. No pi runtime import.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildPromptGeneration,
  extractPromptText,
  type PromptAssets,
  promptResponseOutcome,
  stripFrontmatter,
} from '../logic.ts'

const assets: PromptAssets = {
  skill: '---\nname: pi-prompt-sharpen\ndescription: d\n---\n\n# Sharpen\n\nTurn rough into ready.',
  byTaskType: '# Per-class checklists\n\nCode work bar.',
  examples: '# Before / after\n\nTwelve pairs.',
}

test('stripFrontmatter removes a leading YAML frontmatter block', () => {
  assert.equal(stripFrontmatter(assets.skill), '\n# Sharpen\n\nTurn rough into ready.')
  assert.equal(stripFrontmatter('---\ntitle: x\n---\nbody'), 'body')
})

test('stripFrontmatter keeps text without frontmatter and unterminated blocks', () => {
  assert.equal(stripFrontmatter('# Sharpen\n\nbody'), '# Sharpen\n\nbody')
  assert.equal(stripFrontmatter('---\ntitle: x\n\nbody'), '---\ntitle: x\n\nbody')
  assert.equal(stripFrontmatter('---\ntitle: x\n---'), '')
})

test('buildPromptGeneration embeds skill without frontmatter, both references and framing', () => {
  const { systemPrompt, userContent } = buildPromptGeneration({
    roughPrompt: '  fix the bug  ',
    assets,
  })
  assert.ok(systemPrompt.includes('applying the Sharpen skill'))
  assert.ok(systemPrompt.includes('# Sharpen'))
  assert.ok(systemPrompt.includes('Turn rough into ready.'))
  assert.ok(!systemPrompt.includes('name: pi-prompt-sharpen'))
  assert.ok(systemPrompt.includes('<reference name="by-task-type">'))
  assert.ok(systemPrompt.includes('Per-class checklists'))
  assert.ok(systemPrompt.includes('<reference name="examples">'))
  assert.ok(systemPrompt.includes('Before / after'))
  assert.ok(systemPrompt.includes('fenced code block'))
  assert.equal(userContent, '  fix the bug  ')
})

test('promptResponseOutcome maps aborted to cancelled', () => {
  assert.deepEqual(promptResponseOutcome({ stopReason: 'aborted', content: [] }), {
    status: 'cancelled',
  })
})

test('promptResponseOutcome maps error to errorMessage, falling back to Unknown error', () => {
  assert.deepEqual(
    promptResponseOutcome({ stopReason: 'error', errorMessage: 'boom', content: [] }),
    { status: 'error', message: 'boom' },
  )
  assert.deepEqual(promptResponseOutcome({ stopReason: 'error', content: [] }), {
    status: 'error',
    message: 'Unknown error',
  })
})

test('promptResponseOutcome maps length to a truncated error with retry guidance', () => {
  const outcome = promptResponseOutcome({
    stopReason: 'length',
    content: [{ type: 'text', text: 'partial' }],
  })
  assert.equal(outcome.status, 'error')
  if (outcome.status !== 'error') return
  assert.match(outcome.message, /truncated/i)
  assert.match(outcome.message, /larger output limit/i)
})

test('promptResponseOutcome joins only text blocks with newlines', () => {
  assert.deepEqual(
    promptResponseOutcome({
      stopReason: 'stop',
      content: [
        { type: 'thinking', text: 'internal' },
        { type: 'text', text: 'first' },
        { type: 'text', text: 'second' },
      ],
    }),
    { status: 'ok', text: 'first\nsecond' },
  )
})

test('promptResponseOutcome errors on thinking-only and empty text, naming stop reason and types', () => {
  assert.deepEqual(promptResponseOutcome({ stopReason: 'stop', content: [{ type: 'thinking' }] }), {
    status: 'error',
    message: 'No text in response. Stop reason: stop, content types: thinking',
  })
  assert.deepEqual(
    promptResponseOutcome({
      stopReason: 'toolUse',
      content: [{ type: 'text', text: '' }],
    }),
    {
      status: 'error',
      message: 'No text in response. Stop reason: toolUse, content types: text',
    },
  )
})

test('extractPromptText returns the content of a plain fenced block', () => {
  assert.equal(extractPromptText('```\n## Task\nFix it\n```'), '## Task\nFix it')
})

test('extractPromptText strips preamble, fence language tag and trailing offer line', () => {
  const text =
    'Here is the sharpened prompt:\n\n```markdown\n## Task\nFix it\n```\n\nWould you like me to run it?'
  assert.equal(extractPromptText(text), '## Task\nFix it')
})

test('extractPromptText handles tilde fences', () => {
  assert.equal(extractPromptText('~~~\n## Task\nFix it\n~~~\n\nRun it?'), '## Task\nFix it')
})

test('extractPromptText preserves inner backtick fences inside a longer outer fence', () => {
  const text =
    '````markdown\n## Task\nRun `npm test`.\n\n```sh\nnpm test\n```\n\n## Verify\nDone.\n````\n\nWant me to run it?'
  assert.equal(
    extractPromptText(text),
    '## Task\nRun `npm test`.\n\n```sh\nnpm test\n```\n\n## Verify\nDone.',
  )
})

test('extractPromptText takes the first complete block and ignores shorter marker runs', () => {
  const text = '```\nfirst\n```\nmiddle\n```\nsecond\n```'
  assert.equal(extractPromptText(text), 'first')
})

test('extractPromptText falls back to trimmed response text when no complete fence exists', () => {
  assert.equal(extractPromptText('  ## Task\nFix it  '), '## Task\nFix it')
  assert.equal(extractPromptText('```\nunclosed block'), '```\nunclosed block')
  assert.equal(extractPromptText('``only two markers``'), '``only two markers``')
})
