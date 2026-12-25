# pi-prompt

Pi package that adds the `/prompt` command. It rewrites rough, rambling, or vague requests into concise, execution-ready prompts for AI agents, using the bundled upstream [Sharpen](https://github.com/sazzadurrahmaan/sharpen) instructions as internal assets.

## Upstream

- Author: Sazzadur Rahman
- Repository: https://github.com/sazzadurrahmaan/sharpen
- Upstream version: 1.4.0
- Pinned commit: `2822de847a0c43c2dfc4e41f8c937d1f10bb1f28`

Files under `skills/pi-prompt-sharpen/` come from that commit: the upstream body, references, and license are unchanged, while the internal asset frontmatter `name` is `pi-prompt-sharpen`. These assets are not registered as a Pi skill; the extension reads them as internal files.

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

The extension loads the bundled `skills/pi-prompt-sharpen/` assets internally.
`/prompt` is the only Pi command surface this package exposes.

## License

MIT. See `LICENSE` (copied from upstream).
