/**
 * /prompt extension - sharpen a rough prompt and open it for editing.
 *
 * Loads the bundled Sharpen skill (skills/pi-prompt-sharpen/SKILL.md plus its two
 * reference files) into the generation system prompt, runs the rough prompt
 * through the active model inside an abortable BorderedLoader, extracts the
 * sharpened prompt from the fenced code block, and opens it in the editor
 * overlay (Ctrl+G reaches the external editor natively). Accepted text lands in
 * the main editor for review; Enter sends it.
 *
 * Thin pi adapter over ../handler.ts: wiring only (registerCommand, default
 * deps, BorderedLoader generation via `ctx.modelRegistry.streamSimple()`). All
 * command logic lives in handler.ts and pure helpers in logic.ts.
 */

import { readFile } from 'node:fs/promises'
import { type Message, uuidv7 } from '@earendil-works/pi-ai'
import * as piAgent from '@earendil-works/pi-coding-agent'
import type { PromptDeps, PromptGenerateInput } from '../handler.ts'
import { runPromptCommand } from '../handler.ts'
import { type PromptAssets, type PromptGenerationOutcome, promptResponseOutcome } from '../logic.ts'

async function loadAssets(): Promise<PromptAssets> {
  const [skill, byTaskType, examples] = await Promise.all([
    readFile(new URL('../skills/pi-prompt-sharpen/SKILL.md', import.meta.url), 'utf8'),
    readFile(new URL('../skills/pi-prompt-sharpen/references/by-task-type.md', import.meta.url), 'utf8'),
    readFile(new URL('../skills/pi-prompt-sharpen/references/examples.md', import.meta.url), 'utf8'),
  ])
  return { skill, byTaskType, examples }
}

const defaultDeps: PromptDeps = {
  generate: ({ ctx, model, systemPrompt, userContent }: PromptGenerateInput) =>
    ctx.ui.custom<PromptGenerationOutcome>((tui, theme, _kb, done) => {
      let settled = false
      const finish = (outcome: PromptGenerationOutcome): void => {
        if (settled) return
        settled = true
        done(outcome)
      }
      const loader = new piAgent.BorderedLoader(tui, theme, 'Sharpening prompt...')
      loader.onAbort = () => finish({ status: 'cancelled' })

      const doGenerate = async (): Promise<PromptGenerationOutcome> => {
        const response = await ctx.modelRegistry
          .streamSimple(
            model,
            {
              systemPrompt,
              messages: [
                {
                  role: 'user',
                  content: [
                    {
                      type: 'text',
                      text: userContent,
                    },
                  ],
                  timestamp: Date.now(),
                } satisfies Message,
              ],
            },
            {
              signal: loader.signal,
              cacheRetention: 'none',
              sessionId: uuidv7(),
            },
          )
          .result()
        return promptResponseOutcome(response)
      }

      doGenerate().then(finish, (err: unknown) =>
        finish({ status: 'error', message: err instanceof Error ? err.message : String(err) }),
      )

      return loader
    }),
  loadAssets,
}

export default function prompt(pi: piAgent.ExtensionAPI): void {
  pi.registerCommand('prompt', {
    description: 'Sharpen a rough prompt and open it for editing',
    handler: (args, ctx) => runPromptCommand(args, ctx, defaultDeps),
  })
}
