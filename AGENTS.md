# pi-prompt

Pi package that adds the `/prompt <rough prompt>` command. It rewrites rough requests into execution-ready prompts, opens the result in Pi's editor overlay for review, and supports the external editor through `Ctrl+G` (`README.md`; `extensions/prompt.ts`).

## Commands

- `npm test` runs `node --test tests/*.test.ts` (`package.json` scripts.test).
- `node --test tests/*.test.ts` runs the same suite directly (`package.json` scripts.test).
- `pi install .` installs the package from the repository root; from the parent directory use `pi install ./pi-prompt` (`README.md` Install).
- Requires Node `>=22.19.0` (`package.json` engines).
- No dev, build, lint, format, or typecheck scripts are defined; only `scripts.test` exists (`package.json`). No CI workflows, lint/format configs, or `tsconfig.json` are present in the repository.

## Layout

- `extensions/prompt.ts` is the Pi runtime adapter. It registers the `prompt` command, loads the bundled assets relative to `import.meta.url`, and wires `BorderedLoader` plus `ctx.modelRegistry.streamSimple` (`extensions/prompt.ts`).
- `handler.ts` contains command orchestration and guards through `runPromptCommand(args, ctx, deps)` and the injectable `PromptDeps` interface (`handler.ts`).
- `logic.ts` contains pure helpers and types for prompt building, response classification, and fenced-block extraction (`logic.ts`).
- `skills/pi-prompt-sharpen/` holds the bundled upstream Sharpen assets: `SKILL.md` and `references/by-task-type.md`, `references/examples.md` (`README.md`; `extensions/prompt.ts`).
- `tests/` contains `node:test` suites: `logic.test.ts`, `command.test.ts`, and `package.test.ts` (`tests/*.test.ts`).

## Conventions and boundaries

- Keep the Pi dependency boundary: `logic.ts` and `handler.ts` use type-only Pi imports and must load under `node --test` without Pi installed; runtime Pi APIs stay in `extensions/prompt.ts` (`handler.ts`; `logic.ts`; `tests/command.test.ts`).
- Tests use `node:test`, `node:assert/strict`, and fake `ctx`/`deps`; no Pi runtime import in tests (`tests/command.test.ts`; `tests/logic.test.ts`).
- `/prompt` is the sole Pi surface. The `pi` manifest exposes only `"./extensions/prompt.ts"` and must not include a `skills` resource; `tests/package.test.ts` enforces this (`package.json`; `README.md`; `tests/package.test.ts`).
- The extension reads all three files under `skills/pi-prompt-sharpen/` as internal assets (`extensions/prompt.ts`). Keep that layout and keep `skills` and `extensions` in `package.json` `files` (`package.json`).
- Upstream body, references, and license under `skills/pi-prompt-sharpen/` are unchanged; only the internal frontmatter `name` is `pi-prompt-sharpen` (`README.md`). Bundled skill names must keep the `pi-prompt-` prefix and must not be bare `sharpen` (`tests/package.test.ts`).
- Command guards and user-facing outcomes in `handler.ts` are pinned by tests: empty args, non-TUI mode, and missing model notify errors before generation; failures notify `Prompt failed: ...`; cancellation notifies `Cancelled`; an empty edit notifies a warning; an accepted edit goes to `ctx.ui.setEditorText` (`handler.ts`; `tests/command.test.ts`).
- Use ESM TypeScript with explicit `.ts` extensions on relative imports (`package.json` type; `handler.ts`; `extensions/prompt.ts`; `tests/*.test.ts`).
