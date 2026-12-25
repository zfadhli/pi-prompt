# pi-prompt

Pi package that bundles the [Sharpen](https://github.com/sazzadurrahmaan/sharpen) Agent Skill. Sharpen rewrites rough, rambling, or vague requests into concise, execution-ready prompts for AI agents.

## Upstream

- Author: Sazzadur Rahman
- Repository: https://github.com/sazzadurrahmaan/sharpen
- Upstream version: 1.4.0
- Pinned commit: `2822de847a0c43c2dfc4e41f8c937d1f10bb1f28`

Skill files under `skills/pi-prompt-sharpen/` come from that commit: the upstream body, references, and license remain unchanged, while the frontmatter `name` is set to `pi-prompt-sharpen` to avoid colliding with an existing `sharpen` skill.

## Install

From this directory:

```sh
pi install .
```

Or from the parent directory with the package path:

```sh
pi install ./pi-prompt
```

## Usage

### `/prompt <rough prompt>`

The bundled extension command sharpens a rough prompt with the active model and
lets you review the result before it can be sent:

```sh
/prompt fix the thing where tests hang sometimes on CI
```

Flow:

1. A bordered loader shows generation progress and can be aborted.
2. The sharpened prompt (extracted from the model's fenced code block) opens in
   the editor overlay. Press `Ctrl+G` to edit it in your external editor.
3. Accepting the edit places the text into the main composer for review;
   `Enter` sends it. Cancelling the editor (or an empty result) sends nothing.

Running `/prompt` with no argument shows `Usage: /prompt <rough prompt>`.

### Explicit skill invocation

```sh
/skill:pi-prompt-sharpen <request>
```

Still available: the model applies the Sharpen skill in the conversation
instead of the extension pipeline above.

The model also invokes the skill automatically when the skill description matches the task.

The skill instructs the model to read its `references/` files relative to the skill directory (`skills/pi-prompt-sharpen/references/`), so keep the package layout intact after install.

## License

MIT. See `LICENSE` (copied from upstream).
