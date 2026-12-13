# Catalisator Utils — Klassen-Referenz (für Agents)

> Diese Datei ist für KI-Agents gedacht, die in einem **Konsumenten-Projekt** Markup schreiben.
> Pfad im Zielprojekt: `node_modules/catalisator/docs/agents/utils.md`.
> **Diese Datei ist self-contained**: Klassenreferenz _und_ das Kommando zum Neugenerieren
> (`npx catalisator utils`). Für Markup-Arbeit brauchst du keine weitere Doku.
> Nur für das einmalige Migrations-Setup (`npx catalisator` / `mixins`):
> `node_modules/catalisator/docs/agents/migrate.md`.

Die Utils-Bibliothek ist **unabhängig vom Migrations-Workflow**. Die Klassen heißen in der
Bibliothek `cat-*`; in der erzeugten Datei folgen sie `componentsPrefix` (Standard `cat`, z. B.
`ae` → `ae-flex`). Nicht mit dem `prefix`-Key verwechseln — der gilt nur für `migrate`.
Bei direktem Import aus `node_modules` bleibt es bei `cat-`.

Es sind bewusst **wenige, vorhersehbare** Klassen: Layout (Container, Grid, Flex, Display).
Es gibt **keine** Utilities für Farben, Typografie, Border, Shadow, Spacing-Klassen (`p-4`,
`m-2`) o. Ä. — dafür schreibst du normales CSS/SCSS in eine eigene Klasse.

## Breakpoints

Mobile-first, alle `min-width`, Einheit `em`:

| Kürzel | Wert   | ≈ px |
| ------ | ------ | ---- |
| `sm`   | `40em` | 640  |
| `md`   | `48em` | 768  |
| `lg`   | `64em` | 1024 |
| `xl`   | `80em` | 1280 |
| `2xl`  | `96em` | 1536 |

Responsive Varianten haben die Form `cat-<basis>-<bp>-<wert>`, z. B. `cat-grid-cols-md-2`,
`cat-col-lg-4`, `cat-d-sm-flex`. Die Basis-Klasse ohne Breakpoint gilt ab 0px.

**Nicht jedes Modul hat responsive Varianten** — siehe Tabellen unten. Insbesondere `flex.css`
und die `gap`-Klassen haben **keine**.

## Einbinden

### Variante A — komplette Bibliothek direkt aus `node_modules`

Schnell, aber `catalisator` muss installiert bleiben.

```css
/* globals.css */
@import 'catalisator/css/variables.css'; /* optional, s.u. */
@import 'catalisator/css/utils/container.css';
@import 'catalisator/css/utils/grid.css';
```

```scss
// globals.scss
@use 'catalisator/scss/utils/container';
@use 'catalisator/scss/utils/grid';
```

Verfügbare Module: `container`, `grid`, `row`, `flex`, `display`.

### Variante B — nur genutzte Klassen, statisch generiert (empfohlen)

```bash
npx catalisator utils                # scannt ./src → ./src/styles/utils.generated.scss
npx catalisator utils ./app          # anderes Scan-Verzeichnis
npx catalisator utils --dry          # Trockenlauf, schreibt keine Datei
npx catalisator utils --watch        # bleibt aktiv, regeneriert bei jeder Markup-Änderung
```

Der Scan liest `.tsx`, `.jsx`, `.js`, `.vue`, `.html`, sammelt alle `class="…"` /
`className="…"`-Werte und schreibt genau die daraus bekannten `cat-*`-Klassen in **eine** Datei —
inklusive aller ihrer responsiven `@media`-Varianten. Der Rest der Bibliothek entfällt.

Die Datei wird **nicht** automatisch eingebunden, das machst du einmalig selbst:

```scss
@use './styles/utils.generated';
```

Die Ausgabe ist komplett statisch — `catalisator` kann danach deinstalliert werden, die Datei
funktioniert unverändert weiter.

**Wichtig — der Scan ist regex-basiert, kein AST:** Klassennamen, die zur Laufzeit
zusammengebaut werden, findet er nicht.

```jsx
<div className={`cat-col-span-${n}`}>   {/* ❌ wird NICHT gefunden */}
<div className={n === 2 ? 'cat-col-span-2' : 'cat-col-span-4'}>   {/* ✅ beide literal → gefunden */}
```

Konfigurierbar über `catalisator.config.json` im Projekt-Root (alle Felder optional):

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

| Key                    | Default             | Bedeutung                                                                     |
| ---------------------- | ------------------- | ----------------------------------------------------------------------------- |
| `stylesheet`           | `"scss"`            | `.scss` vs. `.css` — nur die Endung, der Inhalt ist identisch                 |
| `utilsScanDir`         | `"./src"`           | Scan-Verzeichnis; ein CLI-Argument `[dir]` hat Vorrang                        |
| `utilsOutputBase`      | `"./src/styles"`    | Zielordner der generierten Datei                                              |
| `utilsOutputName`      | `"utils.generated"` | Dateiname ohne Endung                                                         |
| `utilsVariablesFile`   | `null`              | Pfad der Variablen-Datei; `null` = `<utilsOutputBase>/variables.<stylesheet>`, `false` = aus |
| `utilsBreakpointsFile` | `null`              | Pfad der Breakpoint-JSON; `null` = `<utilsOutputBase>/breakpoints.json`, `false` = aus       |
| `componentsPrefix`     | `"cat"`             | Präfix der Klassen und Custom Properties (`cat-flex`, `--cat-space-md` → z. B. `ae-flex`, `--ae-space-md`) |

Findet der Scan keine einzige Klasse, wird keine Klassen-Datei geschrieben.

Variablen-Datei und `breakpoints.json` werden **nur angelegt, wenn sie fehlen**. Danach gehören
sie dem Projekt: Werte dort anpassen, ein erneuter Lauf überschreibt nichts. Eigene Mixins lesen
die Breakpoints aus dieser lokalen `breakpoints.json` (`{ "sm": "40em", "md": "48em", … }`),
nie aus `node_modules/catalisator/…`.

### Projekt baut ohne Catalisator

- `npx catalisator utils` **nicht** ins Build-Script. Während der Arbeit läuft
  `catalisator utils --watch` (z. B. als `"utils:watch"`-Script).
- Die erzeugten Dateien (`utils.generated.*`, Variablen-Datei, `breakpoints.json`) werden
  committet.
- Kein `@import`/`@use` aus `catalisator/…` im Projekt.
- Prüfen: `grep -rn "catalisator/" <styles-ordner>` findet nichts, und nach
  `npm uninstall catalisator` läuft der Build weiter.

### Design-Tokens

Die Variablen-Datei (bei Variante A: `catalisator/css/variables.css`) definiert die
Spacing-Skala, die `container`/`grid`/`row` intern nutzen. Mit `componentsPrefix: "cat"`:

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

Der Import ist **optional** — jede Klasse hat einen Inline-Fallback
(`var(--cat-space-md, 1rem)`). Wird er importiert, kann man die Werte projektweit
überschreiben, indem man `:root` danach erneut definiert.

**Veraltet: `--u-space-*`.** Die Variablen-Datei definiert die alten Namen eine Version lang
als Alias (`--u-space-md: var(--cat-space-md);`), damit CSS, das sie liest, weiter funktioniert.
Der Alias wirkt nur in diese Richtung: **Überschreiben immer über den neuen Namen**
(`--<componentsPrefix>-space-*`), eine Überschreibung von `--u-space-*` erreicht die Utilities
nicht. In neuem Code nie `--u-space-*` verwenden. Für `--u-breakpoint-*` gibt es keinen Alias.

`--cat-breakpoint-*` funktioniert **nicht** in `@media`-Bedingungen (CSS erlaubt dort keine
Custom Properties) — die Media Queries sind mit literalen `em`-Werten codiert. Die Variablen
sind nur für JS (`matchMedia`-Sync) und `calc()`/`clamp()` innerhalb eines Regel-Bodies da.

---

## Modul: `grid` — CSS Grid

**Basis**

| Klasse                             | Wirkung                                            |
| ---------------------------------- | -------------------------------------------------- |
| `cat-grid`                           | `display: grid`                                    |
| `cat-grid-cols-1` … `cat-grid-cols-12` | `grid-template-columns: repeat(N, minmax(0, 1fr))` |
| `cat-col-span-1` … `cat-col-span-12`   | `grid-column: span N`                              |
| `cat-col-span-full`                  | `grid-column: 1 / -1`                              |
| `cat-row-span-1` … `cat-row-span-6`    | `grid-row: span N`                                 |
| `cat-row-span-full`                  | `grid-row: 1 / -1`                                 |
| `cat-place-items-center`             | `place-items: center`                              |

**Gaps** (kein Responsive)

| Klasse                                           | Wirkung                                 |
| ------------------------------------------------ | --------------------------------------- |
| `cat-gap-0` / `cat-gap-sm` / `cat-gap-md` / `cat-gap-lg` | `gap: 0` / `0.5rem` / `1rem` / `1.5rem` |
| `cat-gap-x-0` / `-sm` / `-md` / `-lg`              | `column-gap`                            |
| `cat-gap-y-0` / `-sm` / `-md` / `-lg`              | `row-gap`                               |

**Responsive Varianten** existieren für alle Breakpoints (`sm`/`md`/`lg`/`xl`/`2xl`) bei:

- `cat-grid-cols-<bp>-1` … `-12`
- `cat-col-span-<bp>-1` … `-12`, `cat-col-span-<bp>-full`

**Nicht responsive:** `cat-grid`, `cat-row-span-*`, alle `cat-gap-*`, `cat-place-items-center`.
Brauchst du z. B. unterschiedliche Gaps pro Breakpoint, schreib das in eigenes CSS.

## Modul: `row` — 12-Spalten-Raster (Bootstrap-Stil)

`cat-row` ist selbst schon ein Grid mit 12 Spalten und `gap: var(--cat-space-md, 1rem)` — du
brauchst also **kein** zusätzliches `cat-grid`/`cat-grid-cols-12`.

| Klasse                                       | Wirkung                                                                      |
| -------------------------------------------- | ---------------------------------------------------------------------------- |
| `cat-row`                                      | `display: grid; grid-template-columns: repeat(12, minmax(0,1fr)); gap: 1rem` |
| `cat-col-1` … `cat-col-12`                       | `grid-column: span N`                                                        |
| `cat-col-<bp>-1` … `-12`                       | dasselbe ab Breakpoint (alle 5 Breakpoints vorhanden)                        |
| `cat-col-start-1` … `-12`                      | `grid-column-start: N` — erzwingt die Startspalte                            |
| `cat-col-start-<bp>-1` … `-12`                 | dasselbe ab Breakpoint                                                       |
| `cat-col-start-auto` / `cat-col-start-<bp>-auto` | hebt eine gesetzte Startspalte wieder auf                                    |

`cat-row` + `cat-col-*` und `cat-grid` + `cat-col-span-*` sind zwei Wege zum selben Ziel: `cat-row` für
klassische 12er-Layouts, `cat-grid-cols-N` wenn du die Spaltenzahl selbst bestimmen willst.
Nicht mischen innerhalb eines Containers.

### Lücken im Raster: `cat-col-start-*`

`gap` ist in CSS Grid **uniform** — ein einzelner größerer Abstand lässt sich damit nicht
erzeugen. Der Weg dorthin ist eine leergelassene Rasterspalte, und dafür braucht das folgende
Element eine Startlinie. Die `cat-col-*`-Klassen setzen nur eine Spannweite, Grid platziert also
lückenlos.

Beispiel: drei Elemente 5 + 3 + 3 (= 11 von 12), zusätzlicher Abstand zwischen dem zweiten und
dritten:

```jsx
<div className='cat-row'>
	<div className='cat-col-5'>1</div>
	<div className='cat-col-3'>2</div>
	<div className='cat-col-3 cat-col-start-10'>3</div>
</div>
```

```
[ 1  2  3  4  5 ][ 6  7  8 ](  9 leer  )[ 10 11 12 ]
```

Der Abstand zwischen 2 und 3 beträgt damit eine Spaltenbreite plus zwei Gaps.

**Auch in `cat-grid` verwendbar** — `grid-column-start` weiß nicht, in welchem Grid es steht.
Aber: Werte oberhalb der Spaltenzahl des Zielgrids (`cat-col-start-10` in einem
`cat-grid-cols-3`) erzeugen _implizite_ Spalten und zerlegen das Layout still. In `cat-row` kann
das nicht passieren, dort sind es immer 12.

**Responsive:** Setz die Startspalte auf derselben Breakpoint-Ebene wie die Spannweite
(`cat-col-md-3 cat-col-start-md-10`) und benutz `cat-col-start-md-auto`, um sie ab einem Breakpoint
wieder freizugeben. Eine Basis-Startspalte gilt ansonsten auf allen Breakpoints weiter.

## Modul: `container` — zentrierte Inhaltsbreite

| Klasse                                            | Wirkung                                                                                                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cat-container`                                     | 100% Breite, zentriert, `padding-inline: var(--cat-space-md, 1rem)`; `max-width` wächst stufenweise mit jedem Breakpoint (40 → 48 → 64 → 80 → 96em) |
| `cat-container-sm` / `-md` / `-lg` / `-xl` / `-2xl` | fixe `max-width` (40/48/64/80/96em), unabhängig vom Viewport                                                                                      |
| `cat-container-fluid`                               | `max-width: 100%`                                                                                                                                 |
| `cat-container-no-padding`                          | `padding-inline: 0`                                                                                                                               |

Die Modifier setzen nur `max-width`/`padding` — sie werden **zusätzlich** zu `cat-container`
gesetzt: `class="cat-container cat-container-lg"`.

## Modul: `flex` — Flexbox (kein Responsive)

| Klasse                                              | Wirkung                         |
| --------------------------------------------------- | ------------------------------- |
| `cat-flex` / `cat-inline-flex`                          | `display: flex` / `inline-flex` |
| `cat-flex-row` / `cat-flex-col`                         | `flex-direction`                |
| `cat-flex-wrap` / `cat-flex-nowrap`                     | `flex-wrap`                     |
| `cat-items-start` / `cat-items-center` / `cat-items-end`  | `align-items`                   |
| `cat-justify-start` / `-center` / `-end` / `-between` | `justify-content`               |
| `cat-flex-1`                                          | `flex: 1 1 0%`                  |
| `cat-flex-none`                                       | `flex: none`                    |

Keine `gap`-Klassen in diesem Modul — `cat-gap-*` kommt aus `grid.css` und funktioniert auch in
Flex-Containern (Import von `grid` nötig).

## Modul: `display`

| Basis                                                                                                                   | Responsive                                       |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `cat-d-none`, `cat-d-block`, `cat-d-inline`, `cat-d-inline-block`, `cat-d-flex`, `cat-d-inline-flex`, `cat-d-grid`, `cat-d-inline-grid` | jeweils `cat-d-<bp>-<wert>` für alle 5 Breakpoints |

Typisches Muster (mobil ausblenden, ab `md` zeigen): `class="cat-d-none cat-d-md-block"`.

---

## Beispiel: responsives Teaser-Grid

Drei Teaser nebeneinander ab `md`, einer pro Zeile darunter:

```jsx
export default function TeaserSection() {
	return (
		<section className='cat-container'>
			<div className='cat-grid cat-grid-cols-1 cat-grid-cols-md-2 cat-grid-cols-lg-3 cat-gap-lg'>
				<article className='teaser'>
					<h3 className='teaser__title'>Erster Teaser</h3>
					<p className='teaser__text'>Kurzer Beschreibungstext.</p>
				</article>
				<article className='teaser'>
					<h3 className='teaser__title'>Zweiter Teaser</h3>
					<p className='teaser__text'>Kurzer Beschreibungstext.</p>
				</article>
				<article className='teaser'>
					<h3 className='teaser__title'>Dritter Teaser</h3>
					<p className='teaser__text'>Kurzer Beschreibungstext.</p>
				</article>
			</div>
		</section>
	)
}
```

Dasselbe mit dem 12er-Raster (`cat-row`), z. B. ein großer Teaser + zwei kleine ab `lg`:

```jsx
<div className='cat-row'>
	<article className='cat-col-12 cat-col-lg-6 teaser'>…</article>
	<article className='cat-col-12 cat-col-md-6 cat-col-lg-3 teaser'>…</article>
	<article className='cat-col-12 cat-col-md-6 cat-col-lg-3 teaser'>…</article>
</div>
```

Alles Nicht-Layout-Bezogene (Farben, Abstände innerhalb der Karte, Typo, Border) gehört in eine
eigene Klasse:

```scss
.teaser {
	padding: var(--cat-space-lg, 1.5rem);
	border: 1px solid #e5e5e5;
	border-radius: 0.5rem;

	&__title {
		margin: 0 0 var(--cat-space-sm, 0.5rem);
		font-size: 1.25rem;
	}

	&__text {
		margin: 0;
		color: #555;
	}
}
```

## Regeln für Agents

1. Nur Klassen aus den Tabellen oben verwenden — die Bibliothek ist klein, es gibt keine
   Tailwind-artigen Zusatzklassen. Im Zweifel prüfen:
   `node_modules/catalisator/css/utils/<modul>.css`.
2. Responsive Varianten nur dort verwenden, wo sie laut Tabelle existieren
   (`grid-cols`, `col-span`, `col`, `display`) — `cat-gap-md-lg` o. Ä. gibt es **nicht**.
3. Klassennamen immer literal schreiben, nie zur Laufzeit zusammenbauen — sonst findet
   `npx catalisator utils` sie nicht.
4. Layout über `cat-*`, alles andere über eigene, projekteigene Klassen.
5. Nach dem Hinzufügen neuer `cat-*`-Klassen `npx catalisator utils` erneut ausführen (oder
   `--watch` laufen lassen), damit die generierte Datei aktuell ist. Nie ins Build-Script
   eintragen; die generierte Datei wird committet.
6. Spacing in eigenem CSS über `var(--<componentsPrefix>-space-*)` aus der projekteigenen
   Variablen-Datei, nie über `--u-space-*` und nie per Import aus `catalisator/…`.
