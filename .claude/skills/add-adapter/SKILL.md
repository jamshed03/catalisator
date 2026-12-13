---
name: add-adapter
description: Adds a new parser (framework), translator (CSS source), or formatter (output format) adapter to the migrate pipeline — e.g. implementing the empty vue.js or bootstrap.js files, or adding a new framework/CSS-source/output-format. Use when extending what `catalisator migrate` supports.
---

# Add a new migrate adapter (parser / translator / formatter)

The migrate pipeline (`migrator/lib/commands/MigrateCommand.js` → `migrator/lib/adapters/MigrationAdapter.js`) is plugin-based: each adapter is a **plain object module with an implicit interface** — no base class, no feature-detection beyond a couple of optional methods. Callers `require()` the module by name and call its methods positionally, so a new adapter must match its sibling files' method signatures exactly.

Two placeholder files already exist but are **completely empty (0 bytes)**: `migrator/lib/adapters/parsers/vue.js` and `migrator/lib/adapters/translators/bootstrap.js`. `loadAdapter()` in `MigrateCommand.js` detects this (no required member exported) and aborts with "is not supported yet". Once implemented, the module must export every member listed for its kind in `ADAPTER_INTERFACES` (same file), or `loadAdapter()` rejects it as incomplete. If you add a new required member, update `ADAPTER_INTERFACES` and the README's "Plugin-API" section too. Implementing either one is often the actual task — write the full module into the existing file. Both are tracked as open items in `FEATURE.md`; tick them off there when done.

## 1. Parser (`migrator/lib/adapters/parsers/<name>.js`) — framework-specific

Selected via `config.frontend` (`MigrateCommand.initAdapters()`: `next.js` → `react`). Required shape (mirror `migrator/lib/adapters/parsers/react.js`):

```js
module.exports = {
	extensions: ['.tsx', '.jsx'],           // file extensions this parser handles

	needsMigration: (content, prefix, whitelist) => boolean,
	// true if `content` has a prefixed class with un-whitelisted extra classes to migrate

	extract: (content, prefix) => [{ fullMatch, quoteType, customClass, twClasses, index }, ...],
	// find every prefixed className/class occurrence

	replace: (content, match, whitelist) => string,
	// strip translated classes from markup, keeping only whitelisted ones + customClass
}
```

## 2. Translator (`migrator/lib/adapters/translators/<name>.js`) — CSS-source-specific

Selected via `config.source` (defaults to `tailwind`). Required shape (mirror `migrator/lib/adapters/translators/tailwind.js`):

```js
module.exports = {
	translate: async (classList, config) => string | null,
	// config = { whitelist, cssEntry }. Turn space-separated utility classes into raw CSS declaration lines.

	// optional:
	getGlobalVariables: (cssEntry) => string[],
	// CSS custom-property declarations to seed the shared _variables file with
}
```

For Bootstrap specifically: the intended mapping style is rule references (`btn` → `@extend .btn` or similar), since Bootstrap classes are components rather than atomic utilities like Tailwind's. Settle `translate()`'s output shape (and whether the formatters need to support it) before writing code — the current formatters only expect declaration lines.

## 3. Formatter (`migrator/lib/adapters/formatters/<name>.js`) — output-format-specific

Selected via `config.stylesheet`. Required shape (mirror `migrator/lib/adapters/formatters/scss.js` / `css.js`):

```js
module.exports = {
	extension: '.ext',
	variablesFile: 'name.ext',              // shared variables partial filename

	formatHeader: (fileName, relVarsPath) => string,
	formatBlock: (name, rules) => string,
	formatGlobalImport: (relImport) => string,
}
```

## Steps

1. Pick the adapter type and read the matching sibling file(s) fully before writing anything — signature drift breaks the pipeline silently (no runtime interface checks exist).
2. Implement the module, keeping method names/arity identical to the interface above.
3. Wire it up: parsers/translators are resolved by exact filename match to a config value in `MigrateCommand.initAdapters()` — no registration list to update.
4. Add a focused Jest test under `tests/` if the logic has any non-trivial branching (see `tests/TaskScanner.test.js` for the house style: plain manual mocks, no extra libs, requires into `../migrator/lib/...`).
5. Verify end-to-end against a throwaway consumer project with `catalisator.config.json` set to select your new adapter (`frontend`/`source`/`stylesheet`), plus `npm test`.

## Common mistakes

- Returning `undefined` instead of `null` from `translate()` when there's nothing to translate — callers check `if (translatedRules)`, so either works, but `null` matches the existing convention.
- Forgetting `replace()` must preserve whitelisted classes alongside the customClass — see `react.js`'s `remaining` handling.
- Adding SCSS-only syntax assumptions into a formatter meant to also serve `css` output paths (or vice versa) — each formatter must be self-contained for its own syntax.
- Confusing this migrate-pipeline `lib/adapters/formatters/scss.js` with the unrelated `scss/` top-level folder (the hand-authored Sass utils/mixins library, see `add-utils-module` skill) — they share a name coincidence, not a relationship.
