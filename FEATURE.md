# Roadmap — offene Punkte

Stand: 2026-12-05. Die Plugin-Architektur (Scan → Translate → Format, `migrator/lib/adapters/{parsers,translators,formatters}`) ist umgesetzt; der Tailwind-Translator, React-Parser und die SCSS/CSS-Formatter laufen. Offen ist noch:

## Leitlinien

- **Generator, keine Laufzeit-Abhängigkeit.** Catalisator wird nur während der Entwicklung genutzt. Alles, was ein Projekt braucht (Utilities, Variablen, Breakpoints, Komponenten), wird ins Projekt erzeugt und dort committet. Das Projekt baut und läuft weiter, wenn Catalisator entfernt wird.
- **Präfixe nach Rolle, pro Projekt einstellbar** in `catalisator.config.json`:
  - `utilsPrefix` (Standard `u-`): nur Utility-Klassen, z.B. `u-flex`, `u-container`.
  - `componentsPrefix` (Standard `cat`): alles andere – Attribute `data-cat-*`, CSS-Variablen `--cat-*`, Events `cat:<komponente>:<event>`, Hilfsklassen `cat-*`. Ein Projekt kann z.B. `ae` wählen (`data-ae-offcanvas`).
  - Keine einfachen Namen ohne Präfix (`data-offcanvas`, `data-toggle`): die nutzen bereits Foundation, UIkit und diverse Plugins.
- **API wie Swiper:** `new Offcanvas(el, options)`, Methoden (`open()`, `close()`, `toggle()`), `destroy()`, Events über `on: { … }` bzw. DOM-Events, CSS separat importiert, Optik über CSS-Variablen. Module nur, wo sie sich lohnen (z.B. Floating UI).
- **Attribute statt Klassen:** Komponenten nutzen nur Attribute; Klassen bleiben dem Projekt (Optik).
  - Struktur: `data-cat-offcanvas`
  - Zustand: natives Attribut zuerst (`open` bei `<dialog>`/`<details>`), sonst bzw. zusätzlich `data-cat-state="opening|open|closing|closed"`
  - Optionen: `data-cat-placement="start"` im Markup, überschreibbar über die Optionen im Konstruktor
  - Barrierefreiheit: `aria-expanded`/`aria-controls` am Auslöser setzt die Komponente
- **Native HTML zuerst:** `<dialog>` (Escape, Fokus-Falle, Backdrop, inerter Rest), `<details name>` (exklusives Accordion), Popover-API – JS nur für das, was der Browser nicht kann.
- **Komponenten liefern Verhalten und Struktur, kein Design:** Position, Animation, Zustände und Barrierefreiheit; neutrale Standardwerte als CSS-Variablen, die das Projekt auf eigene Tokens setzt. `prefers-reduced-motion` immer berücksichtigen.
- **Unabhängig von Frameworks:** schlichte Klassen ohne Abhängigkeit von dom-views o.Ä.; im Projekt bindet eine kleine View sie an (`new Offcanvas(this.element)` / `destroy()`).

## Komponenten

- [x] **`catalisator add <name>`** – kopiert eine Komponente (`<name>.ts`, `<name>.css`) in einen konfigurierbaren Ordner im Projekt (z.B. `Frontend/Components/<Name>/`) und setzt dabei das `componentsPrefix` ein. `--diff` zeigt Änderungen gegenüber der Version in Catalisator; überschrieben wird nur auf Wunsch. → `AddCommand.js`, Optionen `--diff`/`--force`/`--dry`, Config `componentsOutputBase`.
- [x] **Offcanvas** – auf Basis von `<dialog>` + `showModal()`; Auslöser `data-cat-toggle="<id>"`, Platzierung `data-cat-placement="top|bottom|start|end"` (`start`/`end` = links/rechts, in RTL gespiegelt), Abstand zum Rand über `--cat-offcanvas-offset` (z.B. Header-Höhe, damit ein Menü mit `top` unter dem Header aufgeht und der Header sichtbar bleibt), Schließen per Backdrop-Klick, Scroll-Sperre (`cat-scroll-lock`), Slide-Animation mit `@starting-style` und `data-cat-state="closing"`, Events `open`/`close`. Erster Einsatz: Mobile-Menü im Header (asko-education, AE-4). → `components/offcanvas/`, im Browser geprüft; Einsatz in AE-4 steht noch aus.
- [x] **Accordion** – auf Basis von `<details>`/`<summary>`, exklusiv über `name`; CSS für Pfeil und Höhen-Animation (`interpolate-size`), optional JS-Fallback für ältere Browser; Events `open`/`close`. → `components/accordion/`; der JS-Fallback betrifft die Exklusivität (`name`), die Höhen-Animation fällt in Browsern ohne `::details-content` einfach weg.
- [ ] **Floating UI** – Ideen folgen.
  - …

## Entfernbarkeit

- [x] `catalisator utils` erzeugt auch die Variablen (z.B. `Styles/Appends/variables.css`) und die Breakpoints (z.B. `Styles/mixins/breakpoints.json`) ins Projekt; eigene Mixins lesen die lokale Datei statt `catalisator/postcss/variables.css`. → Config `utilsVariablesFile`/`utilsBreakpointsFile`, werden nur angelegt, wenn sie fehlen.
- [x] Kein `catalisator utils` im Build-Script: erzeugt wird während der Entwicklung (`utils:watch`), das Ergebnis wird committet.
- [x] CSS-Variablen auf `componentsPrefix`-Namensraum umstellen (`--u-space-*` → `--cat-space-*`), die alten Namen eine Version lang als Alias. → Einweg-Alias, siehe nächster Punkt.
- [x] Alias für die alten Namen, nur in eine Richtung: `--u-space-md: var(--cat-space-md);` in `css/variables.css` und in der von `catalisator utils` erzeugten Variablen-Datei (mit `componentsPrefix`; kein Alias bei Präfix `u`). Die Fallback-Kette in den Utils ist entfallen. In README und Skill als veraltet markiert, Überschreiben nur über den neuen Namen. Alias in der nächsten Major-Version entfernen.
- [x] Doku/Skill `catalisator-utils`: Grundsatz „Projekt baut ohne Catalisator“ und wie man das prüft (Paket entfernen, Build läuft).

## Migrate-Pipeline

- [ ] **Vue-Parser** (`migrator/lib/adapters/parsers/vue.js`) — Datei ist aktuell leer (0 Byte). SFC-`<template>` parsen, `class`/`:class` statt `className`.
- [ ] **Bootstrap-Translator** (`migrator/lib/adapters/translators/bootstrap.js`) — Datei ist aktuell leer. Bootstrap-Klassen sind keine atomaren Utilities: eher auf Regel-Referenzen abbilden (`btn` → `@extend .btn` o. Ä.) statt auf einzelne Deklarationen wie bei Tailwind.
- [x] Bis dahin: leere Adapter-Auswahl (`source: "bootstrap"`, Vue-Frontend) mit einer klaren Fehlermeldung abfangen statt abstürzen zu lassen. → `loadAdapter()` in `MigrateCommand.js` prüft Name und Pflicht-Member (`ADAPTER_INTERFACES`).
- [ ] (Optional) Svelte-Parser.
- [ ] (Optional) AST-basiertes Parsen, falls die Regex-Extraktion an Grenzen stößt (verschachtelte/dynamische `className`-Ausdrücke).
- [ ] (Optional) Einheitlicher Logger / Dry-Run-Report für alle Commands statt verstreuter `console.log`s.

## Praxistest

- [ ] Catalisator auf ein echtes Projekt anwenden (z. B. das One-Time-Secret-Tool) und gefundene Probleme als Fixes zurückführen.

## Open Source & Distribution

- [x] README: Abschnitt zur Plugin-API (wie man eigene Parser/Translator/Formatter schreibt). → „🔌 Plugin-API“ im README.
- [ ] npm-Release (der Name `catalisator` ist auf npm aktuell frei).
