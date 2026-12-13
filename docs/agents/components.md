# Catalisator Komponenten — Referenz (für Agents)

> Für KI-Agents in einem **Konsumenten-Projekt**, die eine Komponente einbauen oder anpassen.
> Pfad im Zielprojekt: `node_modules/catalisator/docs/agents/components.md`.

## Grundsätze

- Komponenten werden mit `npx catalisator add <name>` **ins Projekt kopiert** und gehören dann
  dem Projekt. Nie aus `node_modules/catalisator/components/` importieren.
- Verhalten und Struktur, **kein Design**: Optik nur über die CSS-Variablen der Komponente bzw.
  eigene Klassen des Projekts. Die Komponenten-CSS nicht umschreiben, um Farben o. Ä. zu ändern.
- **Attribute statt Klassen:** Struktur, Zustand und Optionen stehen in `data-<prefix>-*`. Klassen
  bleiben dem Projekt.
- `<prefix>` ist `componentsPrefix` aus `catalisator.config.json` (Standard `cat`). In dieser
  Datei steht überall `cat`. Lies den Wert aus der Config und setze ihn ein.

## `catalisator add`

```bash
npx catalisator add                        # verfügbare Komponenten
npx catalisator add offcanvas              # kopiert offcanvas.ts + offcanvas.css
npx catalisator add offcanvas --diff       # Unterschiede Projekt ↔ Catalisator, schreibt nichts
npx catalisator add offcanvas --force      # überschreibt abweichende Dateien
```

| Key                    | Default              | Bedeutung                                |
| ---------------------- | -------------------- | ---------------------------------------- |
| `componentsOutputBase` | `"./src/components"` | Ziel: `<componentsOutputBase>/<Name>/`   |
| `componentsPrefix`     | `"cat"`              | Präfix für Attribute, Variablen, Events  |

**Vor `--force` immer `--diff` ansehen:** Abweichungen sind meist bewusste Anpassungen des
Projekts und gehen sonst verloren.

## Einbinden

```ts
import { Offcanvas } from './components/Offcanvas/offcanvas'

const menu = new Offcanvas(document.getElementById('menu')!)
// in einer View: beim Abbau menu.destroy()
```

Die `.css` wird ins globale Stylesheet importiert. Jede Klasse hat `open()`/`close()`/`toggle()`
(Accordion: pro Item), `destroy()` und `static getInstance(el)`. Ein zweites `new` auf demselben
Element wirft einen Fehler.

Events als Callback (`{ on: { open, close } }`) oder als bubbelndes DOM-Event
`cat:<komponente>:<event>`.

## Offcanvas

```html
<button type="button" data-cat-toggle="menu">Menü</button>

<dialog id="menu" data-cat-offcanvas data-cat-placement="top">
	<nav>…</nav>
	<button type="button" data-cat-toggle="menu">Schließen</button>
</dialog>
```

- Element **muss** ein `<dialog>` mit `id` sein. Kein `open`-Attribut im Markup.
- `data-cat-placement`: `start` (Standard) | `end` | `top` | `bottom`. `start`/`end` folgen der
  Schreibrichtung (RTL gespiegelt).
- Auslöser: `data-cat-toggle="<id>"`. `aria-controls`/`aria-expanded` setzt die Komponente,
  nicht von Hand setzen.
- Zustand: `data-cat-state="opening|open|closing|closed"`. Für eigene Styles darauf
  selektieren, nicht auf Klassen.
- Schließt per Escape, Klick daneben, `data-cat-toggle` im Dialog oder `<form method="dialog">`.
- Solange offen: Rest der Seite inert, `<html>` hat die Klasse `cat-scroll-lock`.
- Events `cat:offcanvas:open` / `cat:offcanvas:close` beim **Beginn** des Öffnens/Schließens.

| CSS-Variable                                          | Standard                    |
| ----------------------------------------------------- | --------------------------- |
| `--cat-offcanvas-offset` (Bereich oben frei, Header)  | `0px`                       |
| `--cat-offcanvas-size` (Breite bzw. Höhe)             | `min(20rem, 85vw)` / `auto` |
| `--cat-offcanvas-padding`                             | `1rem`                      |
| `--cat-offcanvas-bg` / `--cat-offcanvas-color`        | `Canvas` / `CanvasText`     |
| `--cat-offcanvas-backdrop`                            | `rgb(0 0 0 / 0.4)`          |
| `--cat-offcanvas-duration` / `--cat-offcanvas-easing` | `300ms` / `ease`            |

Mobile-Menü unter dem Header: `--cat-offcanvas-offset` auf die Header-Höhe setzen und
`data-cat-placement="top"`.

Die Einblend-Animation braucht `@starting-style` (Chromium 117+, Safari 17.5+, Firefox 129+),
ältere Browser öffnen ohne Animation.

## Accordion

```html
<div data-cat-accordion data-cat-exclusive>
	<details><summary>Frage 1</summary><p>…</p></details>
	<details><summary>Frage 2</summary><p>…</p></details>
</div>
```

- Items sind die **direkten** `<details>`-Kinder des Containers.
- Exklusiv: natives `name` an den `<details>` oder `data-cat-exclusive` am Container.
- API: `open(item)`, `close(item)`, `toggle(item)` mit Index oder Element, `closeAll()`.
- Events `cat:accordion:open` / `cat:accordion:close`, `detail: { item, accordion }`.
- CSS-Variablen: `--cat-accordion-icon-size` (`0.5em`), `--cat-accordion-duration` (`300ms`),
  `--cat-accordion-easing` (`ease`). Höhen-Animation nur in Chromium 131+, sonst ohne.
