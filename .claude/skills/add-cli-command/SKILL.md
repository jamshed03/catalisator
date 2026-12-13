---
name: add-cli-command
description: Adds a new top-level CLI subcommand to Catalisator alongside the default migrate behavior. Use when asked to add a new `catalisator <name>` command.
---

# Add a new CLI subcommand

`migrator/bin/cli.js` already has subcommand routing:
- `catalisator utils [dir] [--dry] [--watch]` → `UtilsCommand` — a usage-scanning tree-shake for the utils *classes* (see `CLAUDE.md`'s "The `utils` subcommand" section).
- `catalisator mixins [--dry]` → `MixinsCommand` — a plain copy of the raw *mixins* into a chosen format/folder (see `CLAUDE.md`'s "The `mixins` subcommand" section).
- Anything else falls through to `MigrateCommand`.

```js
#!/usr/bin/env node

const args = process.argv.slice(2)

if (args[0] === 'utils') {
	const UtilsCommand = require('../lib/commands/UtilsCommand')
	new UtilsCommand().execute()
} else if (args[0] === 'mixins') {
	const MixinsCommand = require('../lib/commands/MixinsCommand')
	new MixinsCommand().execute()
} else {
	const MigrateCommand = require('../lib/commands/MigrateCommand')
	new MigrateCommand().execute()
}
```

Use `UtilsCommand` or `MixinsCommand` (`migrator/lib/commands/`) as your concrete worked examples of everything below — they already follow this skill's pattern end to end.

(An *earlier*, different `catalisator utils` command — a static copy/templating command for *utility classes*, not the current scan-based one — existed briefly and was removed in favor of direct `node_modules` imports; that specific "copy classes with a configurable prefix" shape is still the thing to avoid reintroducing for utils, per the last "Common mistakes" bullet below. `MixinsCommand` being copy-based is a different, deliberate choice — mixins take arbitrary values at arbitrary call sites, so there's no usage to scan the way there is for utility classes. Don't read the utils precedent as "never write a copy command.")

The whole migrate CLI lives under `migrator/` (`migrator/bin/`, `migrator/lib/`) — a separate top-level concern from the `postcss/`/`css/`/`scss/` CSS-distribution formats (see `CLAUDE.md`'s "Architecture" section). `package.json`'s `bin` field points at `migrator/bin/cli.js`; `npx catalisator` for consumers is unaffected by paths inside this folder.

## Steps

1. **Create `migrator/lib/commands/<Name>Command.js`** as a class mirroring `migrator/lib/commands/MigrateCommand.js`'s conventions:
   - Constructor: parse `process.argv.slice(2)`, filtering out the subcommand keyword itself, then extract flags (`--dry` etc.) and positional args.
   - `initConfig()`: build a command-local `defaultConfig` object, load via `ConfigService.load(defaultConfig)` (`migrator/lib/services/ConfigService.js` — do not re-implement the merge logic inline), apply any array/type guards, set `config.dryRun`.
   - `execute()`: do the work, logging with the existing emoji/banner console.log style (`\n=========================================\n ⚡ CATALISATOR <Name> \n=========================================\n`) for consistency with `MigrateCommand`.
   - Reuse `migrator/lib/services/FileService.js` for any file writes — it's already dry-run-aware and handles directory creation.

2. **Add a branch to `migrator/bin/cli.js`'s existing routing**, before the final `else`:
   ```js
   if (args[0] === 'utils') {
   	...
   } else if (args[0] === 'mixins') {
   	...
   } else if (args[0] === '<name>') {
   	const <Name>Command = require('../lib/commands/<Name>Command')
   	new <Name>Command().execute()
   } else {
   	const MigrateCommand = require('../lib/commands/MigrateCommand')
   	new MigrateCommand().execute()
   }
   ```
   Never change the final `else` branch's behavior — `catalisator [dir] [--dry]` with no recognized subcommand keyword must keep working exactly as today (backward compatibility for existing users who only know the default migrate invocation).

3. **Document it** in `README.md` with a new `## <emoji> <Name>` section, following the style of the existing sections (usage examples, config table if applicable).

4. **Test it** in `tests/<Name>Command.test.js`, following `tests/TaskScanner.test.js`'s style (plain manual mocks, requires into `../migrator/lib/...`). If the command touches `fs`/`process.argv` directly, `jest.mock('fs')` and manipulate `process.argv` per test, restoring it in `afterEach`.

5. **Verify** in a throwaway project: `mkdir /tmp/x && cd /tmp/x && npm init -y && node /path/to/Catalisator/migrator/bin/cli.js <name> ...`, plus confirm the default (no-subcommand) invocation is unaffected: `node migrator/bin/cli.js --dry`.

## Common mistakes

- Putting the new command's config keys inside `MigrateCommand`'s `defaultConfig` object instead of the new command's own — keep each command's defaults self-contained.
- Forgetting that a plain `args[0]` positional check breaks if someone passes flags before the subcommand keyword (e.g. `catalisator --dry <name>`) — acceptable known limitation, don't over-engineer argv parsing for it.
- Reintroducing a copy/generate/templating command for *utility classes* specifically, where a scan-based approach (like `UtilsCommand`) or a plain file import from `node_modules` (`postcss/`/`css/`/`scss/`) already fits better — check whether a new command is actually the right shape before building one. This doesn't mean "never write a copy command" — `MixinsCommand` is one, deliberately, because mixins have no usage to scan.
- Putting the new command's files anywhere outside `migrator/` — the migrate CLI's code all lives there now, separate from the CSS-distribution folders.
