---
name: add-utils-module
description: Adds a new bundled utility CSS module (like container/flex/grid) to Catalisator's directly-importable utils library. Use when asked to add a new utility module/category (e.g. spacing, typography, position).
---

# Add a new utils module

Catalisator ships this library in **three formats** — see `CLAUDE.md`'s "Three CSS distribution formats" section for the full model:

- **`postcss/`** — the single source of truth (Sass-like PostCSS dialect: `$variables`, `@mixin`/`@include`, `@if`/`@else`). Never shipped as-is to a "plain" consumer.
- **`css/`** — plain CSS, **mechanically built** from `postcss/` via `npm run build:css`. Every `postcss/utils/*.css` file has a `css/utils/*.css` counterpart, no exceptions.
- **`scss/`** — real, **hand-authored** Sass, maintained separately (native arithmetic, no `stripUnit()`/`calc()` workaround needed). You must update it by hand to match `postcss/` — nothing keeps them in sync automatically.

Every class uses the fixed `u-` prefix, no per-project customization.

## Steps

1. **Write the source in `postcss/utils/<name>.css`** (even if it needs no mixins — every utils file lives here now, for consistency; there's no more "hand-edit `css/utils/` directly" shortcut). `@import` what you need from `postcss/`:

   ```css
   @import '../variables.css';
   @import '../mixins/breakpoints.css';
   @import '../mixins/fluid.css';

   .u-<class-name> {
   	@include fluid(font-size, 16, 24);   /* min px, max px */
   }

   @include media-breakpoint-up(md) {
   .u-<class-name>-md { <declaration>: <value>; }
   }
   ```

   Inside real files, write rule bodies flush-left at top level and at one tab inside `@include media-breakpoint-up(...)` — the built CSS inherits the source indentation verbatim (see `CLAUDE.md`'s formatting caveat). Comments in `postcss/utils/*.css` are emitted into the shipped CSS, so keep rationale out of them.

   Breakpoint names are `sm`/`md`/`lg`/`xl`/`2xl` (40/48/64/80/96em, defined once in `postcss/variables.css` as `$breakpoint-*`). For fluid sizes, prefer `mixins/fluid.css` (`@include fluid($property, $min, $max)`, explicit px endpoints, scales between `$fluid-min-vw` 375 and `$fluid-max-vw` 1440). `mixins/rfs.css`/`mixins/shortcuts.css` (Bootstrap-RFS-style implicit shrink) still work — their earlier scale and `@if` bugs are fixed — but are being superseded by `fluid` and shouldn't be used in new code.

   If the module needs no mixins at all (e.g. a trivial set of flat classes like `flex`/`grid`), the file will just pass through the build unchanged — that's fine and expected.

2. **Compile**: `npm run build:css` (writes the expanded, plain-CSS `css/utils/<name>.css` — **never hand-edit that generated file directly**; your edits will be overwritten on the next build). The final `css/utils/<name>.css` must be plain, valid CSS with **no** leftover `$variable`/`@mixin`/`@include`/`@if` syntax.

3. **Port it to `scss/utils/_<name>.scss` by hand.** If the module used `postcss/mixins/*`, use the equivalent `scss/mixins/_*.scss` mixins instead (`@use '../mixins/breakpoints' as *;`, `@include media-breakpoint-up(md) { ... }` — same call shape, real Sass underneath). If the module is mixin-free, just copy the compiled `css/utils/<name>.css` content verbatim into `scss/utils/_<name>.scss` (valid CSS is valid SCSS). There is no automation for this step — do it explicitly, every time.

4. Keep each module modest (roughly 5-15 base classes, plus responsive/fluid variants only where genuinely useful) covering the common/obvious cases — don't try to be exhaustive like Tailwind. Look at `postcss/utils/flex.css` (no mixins) or `postcss/utils/container.css` (uses `media-breakpoint-up`) as reference for scope and naming style.

   For spacing values (gap, padding, margin) in **shipped** (non-source) plain-CSS files, reuse the shared scale in `css/variables.css` instead of hardcoding: `var(--cat-space-sm, 0.5rem)` — always pass the current literal value as the fallback so the module still works if `css/variables.css` isn't imported. Don't add new tokens to `css/variables.css` for a single module's needs; only put genuinely shared values there.

5. **Update `README.md`**'s `## 🧰 Utils-Bibliothek` section — add an example line for each of the three formats (`css/`, `scss/` pre-built classes, and — if the module is likely to be `@include`d directly by consumers — the raw mixin usage too).

6. There's no registration list, no CLI wiring, no config keys for the utils library itself — a file in `css/utils/`/`scss/utils/` is immediately usable via a direct import once published/linked. The `postcss/` → `css/` build step and the manual `scss/` port are Catalisator-internal, not something a consumer runs.

7. **Verify**: `npm run build:css` should complete without errors and produce no leftover `$var`/`@mixin`/`@include`/`@if` in the output; sanity-check with `node -e "require('postcss')().process(require('fs').readFileSync('css/utils/<name>.css','utf8'),{from:undefined}).then(r=>console.log(r.css))"`. For `scss/`, sanity-check with `npx -y sass --no-source-map scss/utils/_<name>.scss /tmp/out.css && cat /tmp/out.css` — confirm it compiles and matches the `css/` output. There's no automated test suite for this content (it's plain CSS/Sass, not logic).

## Common mistakes

- Don't use `{{prefix}}` or any placeholder for the class prefix — that was an earlier, abandoned design. There is no prefix substitution step; classes are hardcoded with `u-`.
- **Don't implement `media-breakpoint-up`/`-down` in `postcss/` using nested variable interpolation like `$(breakpoint-$(breakpoint))`.** This was tried and is unreliable: it only resolves correctly when the `@include` call is nested inside another selector, not when called at a file's top level — which is exactly how `container.css` needs to call it. Use nested `@if`/`@else` branches per breakpoint name instead (see `postcss/mixins/breakpoints.css`), which is verified to work regardless of nesting context. (This restriction is specific to `postcss-advanced-variables` — `scss/mixins/_breakpoints.scss` uses real Sass's native `@else if` chaining instead, which has no such issue.)
- Don't do RFS/fluid-size arithmetic in JS — `postcss/` does it via `calc()` expressions with `stripUnit()`-derived plain numbers, statically reduced by `postcss-calc` at build time; `scss/` does it with native Sass `math.div()` (see `mixins/fluid.css` / `scss/mixins/_fluid.scss`). Follow whichever pattern matches the format you're editing rather than reaching for a JS-function-based mixin plugin.
- Don't hand-edit a `css/utils/*.css` file — it's always generated from `postcss/utils/*.css` now (no exceptions) and will be silently overwritten by the next `npm run build:css`. Edit the source and rebuild.
- Don't forget to port changes to `scss/` — there is no build step or test that catches `scss/` drifting out of sync with `postcss/`/`css/`.
- Don't add a build/copy command *for consumers* — direct `node_modules` import is still the whole point (see the "kann ich nicht einfach wie bootstrap npm install" decision that shaped this). The `postcss/` → `css/` build and the `scss/` port are purely internal to authoring this repo.
- Don't put a new `postcss.config.js` anywhere else in the repo (e.g. the root) — there is exactly one, at `postcss/postcss.config.js`.
- Don't bump `postcss-cli`/`postcss-import`/`postcss-nested`/`postcss-calc`/`postcss-advanced-variables`/`postcss-functions` to newer majors without re-verifying `npm run build:css` — this config passes plugin factories uninvoked (`require('postcss-import')`, not `require('postcss-import')()`), which depends on `postcss-load-config`'s auto-invocation behavior; that broke between major versions once already (see `CLAUDE.md`'s pinned-version note).
