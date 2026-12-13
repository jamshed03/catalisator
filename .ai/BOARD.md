# Board Catalisator

## Ideen

- PostCSS-JS-Mixins (`media-up.cjs`, `media-down.cjs`, `fluid.cjs`) mitliefern, z.B. `npx catalisator mixins --postcss-js`, damit Projekte mit `postcss-mixins` sie nicht selbst schreiben (asko-ai-boost verweist dann darauf)

## Tickets

| ID | Typ | Titel | Prio | Epic | Status | Aufgabe | Erledigt am |
|----|-----|-------|------|------|--------|---------|-------------|
| CAT-1 | Umsetzung | Utility-Klassen folgen `componentsPrefix` (Standard `cat`) statt festem `u-` | Mittel | | Erledigt | | 2026-12-13 |

### CAT-1 Umsetzung: Utility-Klassen folgen `componentsPrefix` (Standard `cat`) statt festem `u-`

Als Entwickler möchte ich das Präfix der Utility-Klassen einstellen können, damit ich bei einem Konflikt mit anderen
Klassen eine Einstellung ändere und weiterarbeite — Catalisator bleibt ein Werkzeug, das man nach der Entwicklung
entfernt.

Heute ist `u-` fest; `componentsPrefix` (Standard `cat`) steuert alles andere (`--cat-*`, `data-cat-*`, Events,
Hilfsklassen).

**Entschieden (2026-12-13)**

- Ein Schalter für alles: `componentsPrefix` gilt auch für Utility-Klassen (`cat-container`, `cat-flex` …).
- Standard `cat`. Kein Alias für `u-`: wer `u-` behalten will, setzt `"componentsPrefix": "u"`.

**Akzeptanzkriterien**

- Klassen in `css/`, `postcss/`, `scss/utils/` mit dem Bibliotheks-Präfix; `catalisator utils` scannt und erzeugt
  `<componentsPrefix>-*`.
- Tests (Scanner, Ausgabe, Präfix `u` und eigenes Präfix), README, `docs/agents/utils.md`, `catalisator-utils`,
  Kommentar in `ComponentsPrefix.js` angepasst.
- `FEATURE.md` → *Leitlinien*: geplanter `utilsPrefix` (Standard `u-`) ersetzt durch `componentsPrefix` für alles.
- Hinweis zum Umstieg: bestehende Projekte setzen `"componentsPrefix": "u"`; die erzeugte `variables.css` einmal
  löschen und neu erzeugen, damit die Namen zum Präfix passen.

**Folgen**

- ASKO Education: `"componentsPrefix": "u"` in `catalisator.config.json`, `variables.css` neu erzeugen.
- asko-ai-boost: Standard `container` in `typo3/type.json` → `cat-container`.
