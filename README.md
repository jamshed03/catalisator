# ⚡ Catalisator Engine

Catalisator ist ein leistungsstarkes CLI-Tool zur automatisierten Migration und Extraktion von CSS-Klassen (z. B. Tailwind) in zentrale Stylesheets. Entwickelt für saubere, skalierbare Architekturen in modernen Frameworks wie Next.js.

## 📦 Installation

Installiere das Tool als Entwicklungsabhängigkeit in deinem Projekt:

```bash
npm install -D catalisator
```

## 🚀 Nutzung

Führe das Tool in deinem Projektverzeichnis aus:

```bash
npx catalisator
```

Um einen Testlauf zu starten, ohne Dateien zu verändern (Dry Run):

```bash
npx catalisator --dry
```

## ⚙️ Konfiguration

Erstelle optional eine \`catalisator.config.json\` im Hauptverzeichnis deines Projekts, um das Verhalten anzupassen:

```json
{
	"frontend": "next.js",
	"prefix": "ka",
	"stylesheet": "scss",
	"autoFormat": true,
	"whitelist": ["container"]
}
```

## 🧰 Utils-Bibliothek

Zusätzlich zur Migration bringt Catalisator eine kleine, mitgelieferte Bibliothek fertiger CSS-Utility-Module (`container`, `flex`, `grid`, `row`, `display`) mit — komplett unabhängig vom Migrations-Workflow. Alle Klassen verwenden den festen Prefix `u-` (z. B. `.u-flex`, `.u-container`). Du bekommst sie in **drei Formaten**, je nachdem, was dein Projekt-Toolchain am besten passt — such dir eins aus, kein Generierungsschritt nötig:

| Format | Für Projekte mit... | Enthält |
|---|---|---|
| `postcss/` | eigenem PostCSS-Build | Die Quelle selbst (`$variablen`, `@mixin`/`@include`/`@if`) — direkt importierbar/kopierbar, wenn dein Build dieselben Plugins hat (siehe unten) |
| `css/` | plain CSS, kein Preprocessor | Fertige, kompilierte Utility-Klassen, keine Mixins (CSS kennt keine parametrisierten Mixins) |
| `scss/` | Sass/SCSS | Fertige Utility-Klassen **und** die rohen Mixins selbst (`@include media-breakpoint-up(...)`, `@include font-size(...)` etc.) zum eigenen Gebrauch mit eigenen Werten |

**Plain CSS:**
```css
/* globals.css */
@import 'catalisator/css/variables.css'; /* optional, aber empfohlen — siehe unten */
@import 'catalisator/css/utils/container.css';
@import 'catalisator/css/utils/flex.css';
```

**Sass — fertige Klassen:**
```scss
@use 'catalisator/scss/utils/container';
@use 'catalisator/scss/utils/flex';
```

**Sass — eigene Mixins verwenden:**
```scss
@use 'catalisator/scss/mixins/breakpoints' as *;
@use 'catalisator/scss/mixins/shortcuts' as *;

.my-hero {
	@include media-breakpoint-up(lg) {
		display: flex;
	}
	@include font-size(32);
}
```

**Fluid — Min/Max selbst bestimmen:**
```scss
@use 'catalisator/scss/mixins/fluid' as *;

.my-headline {
	// skaliert linear von 44px (bei 375px Viewport) auf 112px (bei 1440px)
	@include fluid(font-size, 44, 112);
	@include fluid(padding-top, 16, 48);
}
```

`fluid` erwartet die beiden Endpunkte als reine px-Zahlen und erzeugt daraus ein `clamp()` —
im Gegensatz zu `font-size()`/`rfs-calc()`, das sein Minimum selbst aus `$rfs-base-value` und
`$rfs-factor` errechnet. Die Viewport-Grenzen stehen in `$fluid-min-vw` (375) und
`$fluid-max-vw` (1440) und lassen sich vor dem `@use` überschreiben.

```jsx
<div className="u-container u-flex u-items-center">...</div>
```

Für Lücken im 12er-Raster gibt es `u-col-start-N` (plus responsive Varianten und
`u-col-start-auto`), das die Startspalte eines Elements erzwingt — damit lässt sich gezielt
eine Rasterspalte frei lassen, was mit dem uniformen `gap` allein nicht geht:

```jsx
<div className="u-row">
	<div className="u-col-5">1</div>
	<div className="u-col-3">2</div>
	<div className="u-col-3 u-col-start-10">3</div>
</div>
```

Solange du `catalisator` als Dependency installiert hast, funktionieren diese Imports. Entfernst du das Package, musst du die entsprechenden `@import`/`@use`-Zeilen ebenfalls entfernen.

### Nur genutzte Klassen generieren

Die drei Formate oben liefern die **komplette** Bibliothek (alle Klassen, auch ungenutzte). Willst du stattdessen — wie bei Tailwind — nur die CSS für tatsächlich verwendete Klassen, aber als **statische, eigenständige Datei** (kein laufender Build nötig, `catalisator` danach entfernbar):

```bash
npx catalisator utils [dir]     # scannt [dir] (Default: ./src) nach genutzten u-*-Klassen
npx catalisator utils --dry     # Testlauf, schreibt keine Datei
npx catalisator utils --watch   # bleibt aktiv, regeneriert bei jeder Markup-Änderung automatisch (Strg+C zum Beenden)
```

Der Scan durchsucht `.tsx`/`.jsx`/`.js`/`.vue`/`.html`-Dateien nach `class="..."`/`className="..."` und gleicht die gefundenen Klassennamen gegen die eigene `css/utils/`-Bibliothek ab. Nur die tatsächlich genutzten Klassen (inklusive aller ihrer responsiven `@media`-Varianten) landen in einer einzigen generierten Datei, die du wie gewohnt manuell importierst. Scan- und Ausgabeordner sind über `catalisator.config.json` konfigurierbar (ein `[dir]`-Argument auf der Kommandozeile überschreibt `utilsScanDir`):

```json
{
	"stylesheet": "scss",
	"utilsScanDir": "./src",
	"utilsOutputBase": "./src/styles",
	"utilsOutputName": "utils.generated",
	"utilsVariablesFile": null,
	"utilsBreakpointsFile": null,
	"componentsPrefix": "cat"
}
```

`stylesheet` (bereits von `migrate` bekannt) entscheidet auch hier über `.css` vs. `.scss` — der Dateiinhalt ist identisch, nur die Endung unterscheidet sich. Das generierte File ist komplett statisch: entfernst du `catalisator` später, bleibt es unverändert funktionsfähig.

Neben den Klassen schreibt `catalisator utils` auch die **Design-Tokens** ins Projekt:

- `variables.css`/`.scss`: die Spacing- und Breakpoint-Variablen als Custom Properties (`--cat-space-md` …). Der Pfad ist über `utilsVariablesFile` einstellbar, Standard ist `<utilsOutputBase>/variables.<stylesheet>`.
- `breakpoints.json`: die Breakpoints als flache Map (`{ "sm": "40em", "md": "48em", … }`) für eigene Mixins oder `matchMedia`. Der Pfad ist über `utilsBreakpointsFile` einstellbar, Standard ist `<utilsOutputBase>/breakpoints.json`.

Mit `false` schaltest du eine der beiden Dateien ab. Beide werden **nur angelegt, wenn sie noch nicht existieren**: Danach gehören sie dem Projekt, du passt die Werte dort an, und ein erneuter Lauf überschreibt nichts. Eigene Mixins sollten diese lokalen Dateien lesen, nicht `catalisator/postcss/variables.css` aus `node_modules`.

`componentsPrefix` legt den Namensraum der Custom Properties fest. Mit `"componentsPrefix": "ae"` heißen sie in den erzeugten Dateien `--ae-space-md`, auch in `utils.generated.*`.

### Projekt baut ohne Catalisator

Mit `catalisator utils` bleibt Catalisator ein reines Entwicklungswerkzeug. Die Regeln dafür:

1. **Nicht im Build-Script aufrufen.** Erzeugt wird während der Entwicklung, z. B. mit einem eigenen Script:
   ```json
   "scripts": { "utils:watch": "catalisator utils --watch" }
   ```
2. **Ergebnis committen:** `utils.generated.*`, `variables.*` und `breakpoints.json`. Ein frischer Checkout baut dann ohne den CLI-Aufruf.
3. **Nichts aus `node_modules/catalisator` importieren**: kein `@import 'catalisator/…'`, kein `@use 'catalisator/…'`. Das gilt auch für eigene Mixins.

So prüfst du es:

```bash
grep -rn "catalisator/" src/            # darf nichts finden (Pfad anpassen)
npm uninstall catalisator && npm run build
```

Läuft der Build durch, hängt das Projekt nicht mehr an Catalisator. Danach `npm install -D catalisator` und weiterarbeiten.

### Mixins exportieren

Willst du nicht nur die fertigen Utility-Klassen, sondern die **rohen Mixins selbst** (`media-breakpoint-up`, `fluid`, `rfs-calc`, `padding`/`margin`/`font-size`/`gap`-Shortcuts) in deinem eigenen Code weiterverwenden, kopiert `catalisator mixins` sie in einen Ordner deiner Wahl:

```bash
npx catalisator mixins          # Default: scss-Format nach ./src/styles/catalisator-mixins
npx catalisator mixins --dry    # Testlauf, schreibt keine Dateien
```

```json
{
	"mixinsFormat": "scss",
	"mixinsOutputBase": "./src/styles/catalisator-mixins"
}
```

- `mixinsFormat: "scss"` (Default) — echtes Sass, sofort mit jedem Sass-Compiler nutzbar, keine weiteren Abhängigkeiten.
- `mixinsFormat: "postcss"` — die PostCSS-Dialekt-Version; setzt voraus, dass dein eigener Build bereits `postcss-import`, `postcss-advanced-variables`, `postcss-calc`, `postcss-nested` und `postcss-functions` (mit einer `stripUnit`-Funktion) registriert hat.

Die relative Ordnerstruktur (`mixins/` als Unterordner neben der Variablen-Datei) bleibt beim Kopieren erhalten, damit die internen `@use`/`@import`-Pfade der Mixins weiterhin auflösen. Anschließend importierst du z. B.:

```scss
@use './styles/catalisator-mixins/mixins/breakpoints' as *;

.my-hero {
	@include media-breakpoint-up(lg) {
		display: flex;
	}
}
```

### Design-Tokens (`css/variables.css`)

Enthält eine gemeinsame Spacing-Skala als CSS Custom Properties, die `container`/`grid`/`row` intern nutzen (z. B. `gap`, `padding`):

```css
:root {
	--cat-space-xs: 0.25rem;
	--cat-space-sm: 0.5rem;
	--cat-space-md: 1rem;
	--cat-space-lg: 1.5rem;
	--cat-space-xl: 2rem;
	--cat-space-2xl: 3rem;

	--cat-breakpoint-sm: 40em;
	--cat-breakpoint-md: 48em;
	--cat-breakpoint-lg: 64em;
	--cat-breakpoint-xl: 80em;
	--cat-breakpoint-2xl: 96em;
}
```

Der Import ist optional — jedes Utility-Modul hat einen Fallback-Wert (`var(--cat-space-md, var(--u-space-md, 1rem))`), funktioniert also auch ohne `variables.css`. Importierst du sie aber, kannst du die Werte projektweit überschreiben, indem du `:root` nach dem Import erneut definierst. Mit `catalisator utils` bekommst du stattdessen eine eigene Kopie im Projekt (siehe oben).

**Umbenennung `--u-*` → `--cat-*`:** Die Variablen hießen früher `--u-space-*`/`--u-breakpoint-*`. Die alten Namen wirken übergangsweise noch eine Version lang als Fallback: Setzt dein Projekt `--u-space-md`, nutzen die Utilities diesen Wert, solange `--cat-space-md` nicht gesetzt ist. Importierst du die neue `variables.css`, ist `--cat-space-md` gesetzt und gewinnt. Benenne eigene Überschreibungen deshalb jetzt um. Die Klassen behalten ihr `u-`-Präfix.

**Wichtig zu den Breakpoint-Variablen:** CSS Custom Properties funktionieren nicht innerhalb von `@media`-Bedingungen (`@media (min-width: var(--cat-breakpoint-md))` ist ungültig — kein Browser unterstützt das). Die `@media`-Regeln in `container.css` sind deshalb weiterhin mit den literalen `em`-Werten codiert; `--cat-breakpoint-*` dient nur als Referenz, z. B. um dieselben Werte in JavaScript zu lesen (`getComputedStyle(document.documentElement).getPropertyValue('--cat-breakpoint-md')`) und mit `window.matchMedia` synchron zu halten, oder für `calc()`/`clamp()` innerhalb eines Regel-Bodies.

## 🛠️ Entwicklung: Utils-Module bauen

`postcss/` ist die **einzige Quelle der Wahrheit** für jedes Mixin und jede Utility-Klasse. Daraus werden zwei fertige, konsumierbare Formate abgeleitet:

- **`css/`** — automatisch aus `postcss/` gebaut, per `npm run build:css` (nur PostCSS-Konsumenten-Formate, keine Mixins möglich).
- **`scss/`** — von Hand parallel als echtes Sass gepflegt (nutzt native Sass-Arithmetik statt des `stripUnit()`/`calc()`-Tricks, den PostCSS mangels eigener Arithmetik braucht). Bei Änderungen an `postcss/` musst du `scss/` manuell nachziehen.

```bash
npm run build:css       # einmaliger Build
npm run dev:css         # Watch-Modus — baut bei jeder Änderung in postcss/utils/**/*.css automatisch neu
```

`scss/` wird davon **nicht** erfasst (siehe oben — separate, von Hand gepflegte Quelle) und muss weiterhin manuell nachgezogen werden.

Toolchain (`postcss/postcss.config.js`): `postcss-import` (löst `@import` von Partials auf), `postcss-advanced-variables` (`$variablen`, `@mixin`/`@include`/`@content`, `@if`/`@else`), `postcss-functions` (eigene `stripUnit()`-Funktion), `postcss-calc` (löst verschachtelte `calc()`-Ausdrücke mit literalen Zahlen zu einem Wert auf), `postcss-nested`.

Wiederverwendbare Bausteine liegen in `postcss/` (werden per `@import` in echte Utils-Module unter `postcss/utils/` eingebunden, sind selbst kein Build-Ziel):

- `variables.css` — `$space-xs/sm/md/lg/xl/2xl` (0.25/0.5/1/1.5/2/3rem, mirrors `css/variables.css`'s `--cat-space-*`) und `$breakpoint-sm/md/lg/xl/2xl` (40/48/64/80/96em, mirrors `--cat-breakpoint-*`)
- `mixins/breakpoints.css` — `@mixin media-breakpoint-up($breakpoint)` / `media-breakpoint-down($breakpoint)`
- `mixins/fluid.css` — `@mixin fluid($property, $min, $max)`: explizite Min/Max-Skalierung zwischen `$fluid-min-vw` (375) und `$fluid-max-vw` (1440)
- `mixins/rfs.css`, `mixins/shortcuts.css` — impliziter Bootstrap-RFS-Ansatz (Minimum aus `$rfs-base-value`/`$rfs-factor` abgeleitet); wird schrittweise von `fluid` abgelöst

Beispiel (`postcss/utils/container.css`):

```css
@import '../variables.css';
@import '../mixins/breakpoints.css';

@include media-breakpoint-up(md) {
	.u-container { max-width: $breakpoint-md; }
}
```

**Jede** Datei in `postcss/utils/` — auch die ohne Mixins wie `flex.css`/`grid.css` — hat ein Pendant in `css/utils/`; es gibt keine Ausnahmen mehr, `postcss/utils/` ist unbedingt die Quelle für `css/utils/`.

Konsumenten von `catalisator` sehen davon nichts — sie importieren immer nur die fertig kompilierten Dateien aus `css/` oder `scss/`. Details und Konventionen: `.claude/skills/add-utils-module`.

**Wichtige Einschränkung:** `@include`-Aufrufe von `media-breakpoint-up`/`-down` in `postcss/` **müssen** in `@if`/`@else`-Form implementiert sein (wie in `mixins/breakpoints.css`), nicht mit verschachtelter Variablen-Interpolation à la `$(breakpoint-$(breakpoint))` — letztere hat sich als unzuverlässig erwiesen (funktioniert nur, wenn der `@include`-Aufruf in einen Selektor verschachtelt ist, nicht auf oberster Ebene einer Datei, wie es `container.css` braucht). In `scss/` ist das kein Problem — echtes Sass unterstützt `@else if`-Ketten zuverlässig nativ.

## 🔌 Plugin-API: eigene Parser, Translator und Formatter

Die Migration (`npx catalisator`) läuft in drei austauschbaren Schritten. Jeder Schritt ist ein **Adapter**: ein schlichtes Objekt in einer eigenen Datei unter `migrator/lib/adapters/`. Welcher Adapter genutzt wird, steht in der `catalisator.config.json`:

| Art | Ordner | Config-Key | Vorhanden |
| --- | --- | --- | --- |
| Parser (Framework) | `parsers/` | `frontend` (`next.js` → `react`) | `react` |
| Translator (CSS-Quelle) | `translators/` | `source` (Standard `tailwind`) | `tailwind` |
| Formatter (Ausgabeformat) | `formatters/` | `stylesheet` (`scss`, sonst `css`) | `scss`, `css` |

Der Dateiname ist der Config-Wert: `source: "unocss"` lädt `translators/unocss.js`. Adapter werden nur aus diesen Ordnern geladen, nicht aus dem Projekt. Ein neuer Adapter kommt also als Beitrag (Fork/PR) in Catalisator selbst.

Beim Start prüft Catalisator, ob der Adapter alle Pflicht-Member exportiert. Ein unbekannter Name, eine leere Datei oder ein unvollständiger Adapter bricht mit einer klaren Meldung ab (`"frontend: vue" wird noch nicht unterstützt …`). Die Pflicht-Member stehen in `ADAPTER_INTERFACES` in `migrator/lib/commands/MigrateCommand.js`.

### Parser

Findet die präfixierten `className`-Attribute im Markup und schreibt sie zurück.

```js
module.exports = {
	// Dateiendungen, die beim Auto-Scan berücksichtigt werden
	extensions: ['.tsx', '.jsx'],

	// true, wenn die Datei eine Präfix-Klasse mit nicht migrierten Zusatzklassen enthält
	needsMigration: (content, prefix, whitelist) => boolean,

	// Alle Treffer; index = Position im Text (es wird rückwärts ersetzt)
	extract: (content, prefix) => [{ fullMatch, quoteType, customClass, twClasses, index }],

	// Ersetzt einen Treffer; nur Klassen aus der whitelist bleiben stehen
	replace: (content, match, whitelist) => string,
}
```

`customClass` ist die präfixierte Klasse (z. B. `ka-hero`), `twClasses` der Rest des Attributs, der übersetzt wird.

### Translator

Übersetzt die Quell-Klassen eines Treffers in CSS-Deklarationen.

```js
module.exports = {
	// classList: "flex gap-4 p-2"; config: { whitelist, cssEntry }
	// Rückgabe: Deklarationen als String (z. B. "display: flex;\ngap: 1rem;") oder null
	translate: async (classList, config) => string | null,

	// optional: CSS-Variablen aus der cssEntry-Datei, die in die Variablen-Datei übernommen werden
	getGlobalVariables: (cssEntry) => ['--color-primary: #f00;'],
}
```

### Formatter

Baut aus den Deklarationen die Stylesheet-Datei und die Import-Zeilen.

```js
module.exports = {
	extension: '.scss',              // Endung der erzeugten Dateien
	variablesFile: '_variables.scss', // Name der Variablen-Datei in outputBase

	// Kopf jeder erzeugten Datei, inkl. Import der Variablen
	formatHeader: (fileName, relVarsPath) => string,

	// Ein Regelblock: name = Präfix-Klasse, rules = Ausgabe des Translators
	formatBlock: (name, rules) => string,

	// Eine Import-Zeile für die globale Einstiegsdatei (outputEntry/cssEntry)
	formatGlobalImport: (relImport) => string,
}
```

Am einfachsten kopierst du einen vorhandenen Adapter derselben Art und passt ihn an: Die aufrufenden Klassen (`MigrationAdapter`, `FileService`, `TaskScanner`) übergeben die Argumente in genau dieser Reihenfolge. Ausführliche Schritte stehen im Skill `.claude/skills/add-adapter`.

## 🤖 Doku für KI-Agents

### Claude-Code-Skills: `catalisator boost`

Catalisator bringt eigene [Claude-Code-Skills](https://code.claude.com/docs/en/skills) mit
(`resources/catalisator-boost/skills/`). Ein Befehl schreibt sie in das Projekt:

```bash
npx catalisator boost          # → .claude/skills/catalisator-*
npx catalisator boost --dry    # Testlauf, schreibt nichts
```

- Verwaltet werden nur Ordner mit Präfix `catalisator-` – andere Skills im Projekt bleiben unberührt.
- Ist ein `catalisator-*`-Eintrag ein **Symlink**, gilt er als Override des Projekts und wird nicht
  überschrieben.
- Skills, die eine neuere Catalisator-Version nicht mehr liefert, werden entfernt.

Nach einem Update von Catalisator erneut ausführen, z. B. als Script in der `package.json` des
Projekts: `"boost": "catalisator boost"`.

### Referenz-Dateien

Für Projekte, die mit Claude Code / Cursor o. Ä. arbeiten, liegen zwei kompakte
Referenz-Dateien im Package, die ein Agent direkt aus `node_modules` lesen kann. Sie sind nach
**Aufgabe** getrennt, damit ein Agent nur das lädt, was er gerade braucht:

- `node_modules/catalisator/docs/agents/utils.md` — der Alltagsfall: vollständige
  `u-*`-Klassenreferenz mit Beispielen **plus** `npx catalisator utils` zum Neugenerieren.
  Self-contained.
- `node_modules/catalisator/docs/agents/migrate.md` — nur fürs einmalige Setup:
  `npx catalisator` (Tailwind-Migration) und `npx catalisator mixins`.

Verweise darauf konditional aus der `AGENTS.md` / `CLAUDE.md` deines Projekts, damit nicht bei
jedem Task beide Dateien gelesen werden:

```md
## Styling

Dieses Projekt nutzt die Catalisator-Utils-Bibliothek (`u-*`-Klassen).

- Bevor du Markup schreibst oder Layout-Klassen änderst, lies
  `node_modules/catalisator/docs/agents/utils.md`.
- Nur wenn eine Tailwind-Migration oder ein Mixin-Export ansteht, zusätzlich
  `node_modules/catalisator/docs/agents/migrate.md`.
```
