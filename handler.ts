/**
 * /prompt command orchestration: guard checks, asset load, generation,
 * fenced-block extraction and editor review. pi imports are type-only so tests
 * can load this module without pi at runtime; runtime behavior comes from
 * ./extensions/prompt.ts via injected deps.
 */

import type { ExtensionCommandContext } from '@earendil-works/pi-coding-agent'
import {
  buildPromptGeneration,
  extractPromptText,
  type PromptAssets,
  type PromptGenerationOutcome,
} from './logic.ts'

export type { PromptGenerateInput } from './logic.ts'
import type { PromptGenerateInput } from './logic.ts'

export interface PromptDeps {
  generate(input: PromptGenerateInput): Promise<PromptGenerationOutcome>
  loadAssets(): Promise<PromptAssets>
}

export async function runPromptCommand(
  args: string,
  ctx: ExtensionCommandContext,
  deps: PromptDeps,
): Promise<void> {
  const roughPrompt = args.trim()
  if (!roughPrompt) {
    ctx.ui.notify('Usage: /prompt <rough prompt>', 'error')
    return
  }
  if (ctx.mode !== 'tui') {
    ctx.ui.notify('prompt requires interactive mode', 'error')
    return
  }
  if (!ctx.model) {
    ctx.ui.notify('No model selected', 'error')
    return
  }

  let assets: PromptAssets
  try {
    assets = await deps.loadAssets()
  } catch (err) {
    ctx.ui.notify(`Prompt failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    return
  }

  const { systemPrompt, userContent } = buildPromptGeneration({ roughPrompt, assets })

  let outcome: PromptGenerationOutcome
  try {
    outcome = await deps.generate({ ctx, model: ctx.model, systemPrompt, userContent })
  } catch (err) {
    ctx.ui.notify(`Prompt failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    return
  }

  if (outcome.status === 'error') {
    ctx.ui.notify(`Prompt failed: ${outcome.message}`, 'error')
    return
  }
  if (outcome.status === 'cancelled') {
    ctx.ui.notify('Cancelled', 'info')
    return
  }

  const edited = await ctx.ui.editor('Edit sharpened prompt', extractPromptText(outcome.text))
  if (edited === undefined) {
    ctx.ui.notify('Cancelled', 'info')
    return
  }
  if (edited.trim() === '') {
    ctx.ui.notify('Prompt is empty', 'warning')
    return
  }
  ctx.ui.setEditorText(edited)
  ctx.ui.notify('Prompt ready. Press Enter to send.', 'info')
}
