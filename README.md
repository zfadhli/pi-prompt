# pi-prompt

Pi package that bundles the [Sharpen](https://github.com/sazzadurrahmaan/sharpen) Agent Skill. Sharpen rewrites rough, rambling, or vague requests into concise, execution-ready prompts for AI agents.

## Upstream

- Author: Sazzadur Rahman
- Repository: https://github.com/sazzadurrahmaan/sharpen
- Upstream version: 1.4.0
- Pinned commit: `2822de847a0c43c2dfc4e41f8c937d1f10bb1f28`

Skill files under `skills/sharpen/` are copied byte-identical from that commit and not modified here.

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

Explicit invocation:

```sh
/skill:sharpen <request>
```

The model also invokes the skill automatically when the skill description matches the task.

The skill instructs the model to read its `references/` files relative to the skill directory (`skills/sharpen/references/`), so keep the package layout intact after install.

## License

MIT. See `LICENSE` (copied from upstream).
