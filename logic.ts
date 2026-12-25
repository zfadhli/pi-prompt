/**
 * Pure helpers for the /prompt (sharpen) command: skill-asset prompt building,
 * response classification and fenced-block extraction. Pi imports are
 * type-only so `node --test` loads this module without pi installed.
 */

import type { ExtensionCommandContext } from '@earendil-works/pi-coding-agent'

/** Raw text of the bundled sharpen skill files. */
export interface PromptAssets {
  skill: string
  byTaskType: string
  examples: string
}

export type PromptGenerationOutcome =
  | { status: 'ok'; text: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string }

/** Structural shape of a pi-ai assistant response, for outcome classification. */
export interface PromptResponseLike {
  stopReason: string
  errorMessage?: string | null
  content: ReadonlyArray<{ type: string; text?: string | null }>
}

export interface PromptGenerateInput {
  ctx: ExtensionCommandContext
  model: NonNullable<ExtensionCommandContext['model']>
  systemPrompt: string
  userContent: string
}

/** Remove a leading YAML frontmatter block (`---` ... `---`), keep the body. */
export function stripFrontmatter(text: string): string {
  return text.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '')
}

/**
 * Build the generation request: system prompt carries the full bundled skill
 * (frontmatter stripped) plus both reference files and the output contract
 * framing; the user message stays the rough prompt.
 */
export function buildPromptGeneration({
  roughPrompt,
  assets,
}: {
  roughPrompt: string
  assets: PromptAssets
}): { systemPrompt: string; userContent: string } {
  return {
    systemPrompt: [
      'You are applying the Sharpen skill bundled in full below. Follow its procedure and its output contract exactly: emit the sharpened prompt in one fenced code block with no explanation of what you changed, then one line offering to run it.',
      'The user message is the rough request to sharpen.',
      '',
      '<skill name="pi-prompt-sharpen">',
      stripFrontmatter(assets.skill).trim(),
      '</skill>',
      '',
      '<reference name="by-task-type">',
      assets.byTaskType.trim(),
      '</reference>',
      '',
      '<reference name="examples">',
      assets.examples.trim(),
      '</reference>',
    ].join('\n'),
    userContent: roughPrompt,
  }
}

/**
 * Classify a generation response: aborted -> cancelled, error -> error with
 * errorMessage, length -> truncated error, otherwise text blocks joined with
 * '\n'; no text (e.g. thinking-only) -> error naming stop reason and content types.
 */
export function promptResponseOutcome(response: PromptResponseLike): PromptGenerationOutcome {
  if (response.stopReason === 'aborted') return { status: 'cancelled' }
  if (response.stopReason === 'error') {
    return { status: 'error', message: response.errorMessage || 'Unknown error' }
  }
  if (response.stopReason === 'length') {
    return {
      status: 'error',
      message:
        'Response was truncated (stop reason: length). Retry the sharpening or use a model with a larger output limit.',
    }
  }
  const text = response.content
    .filter(
      (c): c is { type: 'text'; text: string } => c.type === 'text' && typeof c.text === 'string',
    )
    .map((c) => c.text)
    .join('\n')
  if (!text) {
    return {
      status: 'error',
      message: `No text in response. Stop reason: ${response.stopReason}, content types: ${response.content
        .map((c) => c.type)
        .join(', ')}`,
    }
  }
  return { status: 'ok', text }
}

const FENCE_RE = /^( {0,3})(`{3,}|~{3,})(.*)$/

/**
 * Extract the sharpened prompt from the response text: content of the first
 * complete Markdown fenced code block (backtick or tilde fence, 3+ markers,
 * optional language info), dropping any preamble, trailing offer line and the
 * fence lines themselves. Inner fences of a shorter marker run survive inside a
 * longer outer fence. No complete fence -> trimmed response text.
 */
export function extractPromptText(responseText: string): string {
  const lines = responseText.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const open = FENCE_RE.exec(lines[i])
    if (!open) continue
    const marker = open[2][0]
    if (marker === '`' && open[3].includes('`')) continue
    const closeRe = new RegExp('^ {0,3}' + marker + '{' + open[2].length + ',}[ \\t]*$')
    for (let j = i + 1; j < lines.length; j++) {
      if (closeRe.test(lines[j])) {
        return lines.slice(i + 1, j).join('\n')
      }
    }
  }
  return responseText.trim()
}
