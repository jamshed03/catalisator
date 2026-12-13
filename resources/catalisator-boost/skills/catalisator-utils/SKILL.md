---
name: catalisator-utils
description: How to use the Catalisator CSS utility library in a project - which cat-* utilities exist, which of the three distribution formats to import, and the utils/mixins CLI commands plus their config keys. Use whenever adding layout utility classes to templates or markup, replacing Bootstrap's grid/breakpoints, or wiring the generated utils stylesheet into a build. The migrate command (Tailwind classes out of React/JSX) is out of scope here.
---

# Catalisator utilities

Catalisator ships a small CSS utility library – a lightweight replacement for Bootstrap's
grid/layout helpers – plus a generator that emits **only the classes actually used** in the
markup.

Install from GitHub:

```jsonc
"dependencies": { "catalisator": "github:jamshed03/catalisator" }
```

## Which document wins

This skill is the **usage overview**: what the library is for, which format to import, how the
generator fits into a build.

The package's own agent docs are the **reference** — the exact commands, flags, config keys and
the complete class list. They ship with the same dependency:

| File | Covers |
|---|---|
| `node_modules/catalisator/docs/agents/utils.md` | the full `cat-*` class reference and `npx catalisator utils`. Self-contained for markup work. |
| `node_modules/catalisator/docs/agents/migrate.md` | the one-time migration setup and `npx catalisator mixins`. Not needed for markup. |

**Read `utils.md` before writing utility classes into a template.** The overview below is
orientation only — on any disagreement about a class name, a flag or a config key, the package
doc wins.

How a **specific project** wires Catalisator up (where the scanner points, where the generated
file lives, import order) is a project convention — check the project's own skills or guidelines
first (e.g. `typo3-frontend-structure` in TYPO3 site packages). They win on those questions.

## Principle: the project builds without Catalisator

Catalisator is a **generator**, used only during development. Everything a project needs
(used utility classes, variables, breakpoints) is generated into the project and committed. The
project keeps building after `npm uninstall catalisator`.

Concretely:

- `catalisator utils` is **never** part of the build script. During template work it runs as
  `catalisator utils --watch` (e.g. an `utils:watch` script); its output is committed.
- No `@import 'catalisator/…'` / `@use 'catalisator/…'` anywhere in the project, including
  the project's own mixins. Those read the generated local files (the variables file and
  `breakpoints.json`), not `catalisator/postcss/variables.css`.

**How to check it** (do this after setting Catalisator up, and when asked whether the project
still depends on it):

```bash
grep -rn "catalisator/" <styles and templates>   # must find nothing
npm uninstall catalisator && npm run build       # must still succeed
npm install -D catalisator                       # restore for further work
```

Importing the static library straight from `node_modules` (the formats table below) is the
exception: it works, but then `catalisator` must stay installed. Prefer `catalisator utils`.

## Scope — read this first

Catalisator has two unrelated halves:

- **The utility library** (`css/`, `scss/`, `postcss/`) and the `utils` / `mixins` commands.
  This is what this skill covers. Used through `catalisator utils`, it leaves nothing behind
  but committed files (see above). Imported directly from `node_modules`, it is a runtime
  dependency instead.
- **The `migrate` command** (bare `npx catalisator`) — extracts Tailwind classes out of
  `className` attributes. It has a **React/JSX parser only** (the Vue parser is an unimplemented
  stub; there is no parser for server-side templates such as Fluid, Twig or Blade). **Do not run
  it on a project whose markup is not JSX.**

## The utilities — orientation

Class prefix = `componentsPrefix` (default `cat`; examples below use `cat-`). Read it from
`catalisator.config.json` before writing classes — e.g. `"u"` means `u-flex`. Deliberately unrelated to the project's own (e.g.
BEM-prefixed) component classes. Layout only — there are **no** utilities for color, typography,
border, shadow or spacing (`p-4`, `m-2`); those stay in the project's own CSS.

| Module | What it gives you |
|---|---|
| `container` | centred content width: `cat-container` (+ `-sm/-md/-lg/-xl/-2xl`, `-fluid`, `-no-padding`) |
| `grid` | `cat-grid`, `cat-grid-cols-1..12`, `cat-col-span-*`, `cat-row-span-*`, `cat-place-items-center`, **and all `cat-gap-*`** |
| `row` | 12-column raster: `cat-row` (already a 12-col grid **with** gap — don't add `cat-grid`) + `cat-col-1..12` |
| `flex` | `cat-flex`/`cat-inline-flex`, `cat-flex-row/-col`, `-wrap/-nowrap`, `cat-items-*`, `cat-justify-*`, `cat-flex-1`, `cat-flex-none` |
| `display` | `cat-d-none/-block/-inline/-inline-block/-flex/-inline-flex/-grid/-inline-grid` |
| `variables` | `--cat-space-xs..2xl`, `--cat-breakpoint-sm..2xl` (`cat` = `componentsPrefix`); optional import, every class has an inline fallback. **Deprecated:** `--u-space-*` is defined as a one-way alias (`--u-space-md: var(--cat-space-md)`) for one more version, so CSS that *reads* it keeps working. To *override* a value, always set the new name — overriding `--u-space-*` doesn't reach the utilities. Never write `--u-space-*` in new code |

**Responsive variants** are `cat-<base>-<bp>-<value>` (e.g. `cat-grid-cols-md-2`, `cat-col-lg-4`,
`cat-d-md-block`), mobile-first `min-width` in `em`: `sm` 40em (≈640) · `md` 48em (≈768) ·
`lg` 64em (≈1024) · `xl` 80em (≈1280) · `2xl` 96em (≈1536).

They exist **only** for `grid-cols`, `col-span`, `col` and `display`. Not for `cat-gap-*`,
`cat-grid`, `cat-row-span-*` or anything in `flex` — `cat-gap-md-lg` does not exist. Need a different
gap per breakpoint? Write it in the element's own CSS.

If the project has its own breakpoint mixins, keep them on this same scale — one system, so `md`
means the same everywhere.

Use these for **layout plumbing** in templates. Component appearance stays in the project's own
component CSS — don't rebuild a component out of utility classes.

**Full class list: `node_modules/catalisator/docs/agents/utils.md`.** The table above names the
modules; it does not list every class.

## Which format to import

| Format | For a project with… | Contains |
|---|---|---|
| `css/` | plain CSS + PostCSS — **the recommended default** | compiled utility classes, no mixins |
| `scss/` | Sass | compiled classes **and** the raw mixins (`media-breakpoint-up`, `rfs`, shortcuts) |
| `postcss/` | its own PostCSS build with the same plugin set | the source itself (`$vars`, `@mixin`/`@include`/`@if`) |

```css
/* plain CSS */
@import 'catalisator/css/variables.css';
@import 'catalisator/css/utils/container.css';
```

```scss
/* Sass — prebuilt classes, or the raw mixins for your own use */
@use 'catalisator/scss/utils/container';
@use 'catalisator/scss/mixins/breakpoints' as *;
```

Importing `postcss/` directly requires these plugins in **this order**: `postcss-import` →
`postcss-advanced-variables` → `postcss-functions` (registering a custom `stripUnit()`) →
`postcss-calc` → `postcss-nested`. Versions are pinned upstream because newer majors of
`postcss-cli` / `postcss-import` no longer tolerate the bare plugin factories that config
relies on. In practice: prefer `css/` and skip this.

## `catalisator utils` — generate only what's used

```bash
npx catalisator utils [dir]      # scan and write the generated stylesheet
npx catalisator utils --dry      # report, write nothing
npx catalisator utils --watch    # regenerate on markup change (fs.watch, debounced)
```

Scans `.tsx .jsx .js .vue .html` for `class="…"` / `className="…"`, intersects against the
library catalog, and writes one file containing exactly the used `cat-*` classes **including all
their responsive `@media` variants**.

Server-side templates with an `.html` extension (e.g. TYPO3 Fluid) are scanned; other template
extensions are not. The default scan directory is the React-shaped `./src` — point
`utilsScanDir` at wherever the templates actually live. Example `catalisator.config.json` at the
repo root:

```json
{
    "stylesheet": "css",
    "utilsScanDir": "./templates",
    "utilsOutputBase": "./assets/styles",
    "utilsOutputName": "utils"
}
```

| Key | Default | Note |
|---|---|---|
| `stylesheet` | `scss` | **set to `css`** for a plain CSS + PostCSS stack — it decides the output extension |
| `utilsScanDir` | `./src` | the CLI's `[dir]` argument overrides it |
| `utilsOutputBase` | `./src/styles` | a folder for global stylesheets — the output is a global default |
| `utilsOutputName` | `utils.generated` | |
| `utilsVariablesFile` | `null` → `<utilsOutputBase>/variables.<stylesheet>` | path for the variables file; `false` disables it |
| `utilsBreakpointsFile` | `null` → `<utilsOutputBase>/breakpoints.json` | flat map `{ "sm": "40em", … }` for the project's own mixins; `false` disables it |
| `componentsPrefix` | `cat` | prefix of classes and custom properties: `cat-flex`, `--cat-space-md`, or e.g. `ae-flex`, `--ae-space-md` |

The variables file and `breakpoints.json` are written **only if missing**. After that they
belong to the project: adjust values there, a later run never overwrites them. The class file
(`utilsOutputName`) is regenerated on every run.

Then import the generated file **first** in the global stylesheet entry, so the project's own
rules win on equal specificity:

```css
@import "utils.css";

@import "reset.css";
@import "root.css";
/* … */
```

A convenient script during template work:

```json
"scripts": { "utils:watch": "catalisator utils --watch" }
```

Because output depends on markup, **regenerate whenever a template gains a new `cat-*` class** —
otherwise the class silently has no styles. A stale generated file is the single most common
failure here. Commit the generated files so a fresh checkout builds without running the CLI —
don't "fix" staleness by adding `catalisator utils` to the build script.

## `catalisator mixins` — copy the raw mixins in

```bash
npx catalisator mixins [--dry]
```

Copies the mixin sources (`breakpoints`, `rfs`, `shortcuts`, plus `variables`) into the project
for direct use with your own values.

| Key | Default | Values |
|---|---|---|
| `mixinsFormat` | `scss` | `scss` \| `postcss` — anything else warns and falls back to `scss` |
| `mixinsOutputBase` | `./src/styles/catalisator-mixins` | |

If the project already has its own breakpoint mixins (e.g. `postcss-mixins` JS mixins such as
`media-up`/`media-down`), those are a **separate** mechanism from these. Use the project's mixins
in element CSS; reach for `catalisator mixins` only when you need the raw breakpoint/RFS source
itself.

## Working on Catalisator itself

`postcss/` is the single source of truth; `css/` is built from it:

```bash
npm run build:css     # postcss "postcss/utils/**/*.css" → css/
npm run dev:css       # same, watching
```

`scss/` is hand-authored in parallel (real Sass arithmetic) and has **no** build step — it must
be kept in sync by hand when a utility changes.
