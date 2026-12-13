const UtilsLibrary = require('../migrator/lib/services/UtilsLibrary')

describe('UtilsLibrary', () => {
	let catalog

	beforeAll(() => {
		catalog = UtilsLibrary.build()
	})

	test('registers a mixin-free class with no media condition', () => {
		expect(catalog.get('cat-flex')).toMatchObject([{ media: null, decls: 'display: flex;' }])
	})

	test('registers a responsive class under its breakpoint media condition', () => {
		const variants = catalog.get('cat-col-md-6')
		expect(variants).toHaveLength(1)
		expect(variants[0].media).toBe('(min-width: 48em)')
		expect(variants[0].decls).toContain('grid-column: span 6 / span 6')
	})

	test('registers every progressive breakpoint variant of a repeated selector like .cat-container', () => {
		const variants = catalog.get('cat-container')
		expect(variants).toHaveLength(6)
		expect(variants[0].media).toBeNull()
		expect(variants.slice(1).map((v) => v.media)).toEqual(['(min-width: 40em)', '(min-width: 48em)', '(min-width: 64em)', '(min-width: 80em)', '(min-width: 96em)'])
	})

	test('registers the column-start classes', () => {
		const variants = catalog.get('cat-col-start-10')
		expect(variants).toHaveLength(1)
		expect(variants[0].media).toBeNull()
		expect(variants[0].decls).toBe('grid-column-start: 10;')
	})

	test('records each rule\'s source position so consumers can reproduce the library cascade', () => {
		// .cat-col-start-N must come after .cat-col-N: it only sets grid-column-start, while
		// .cat-col-N sets it via the grid-column shorthand.
		expect(catalog.get('cat-col-start-10')[0].order).toBeGreaterThan(catalog.get('cat-col-3')[0].order)
		expect(catalog.get('cat-col-start-md-10')[0].order).toBeGreaterThan(catalog.get('cat-col-md-3')[0].order)
	})

	test('does not register non-class selectors', () => {
		expect(catalog.has('body')).toBe(false)
	})

	test('tokens() reads css/variables.css without the --cat- prefix', () => {
		const tokens = UtilsLibrary.tokens()
		expect(tokens).toContainEqual({ name: 'space-md', value: '1rem' })
		expect(tokens).toContainEqual({ name: 'breakpoint-md', value: '48em' })
		expect(tokens.every(({ name }) => !name.startsWith('-'))).toBe(true)
	})

	test('css/variables.css aliases every deprecated --u-space-* to its --cat-* name, never the other way round', () => {
		const fs = require('fs')
		const path = require('path')
		const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'variables.css'), 'utf8')
		const spaces = UtilsLibrary.tokens().filter(({ name }) => name.startsWith('space-'))

		expect(spaces.length).toBeGreaterThan(0)
		for (const { name } of spaces) expect(css).toContain(`--u-${name}: var(--cat-${name});`)
		expect(css).not.toMatch(/--cat-[\w-]+:\s*var\(--u-/)
	})

	test('every custom property used in css/utils is defined in css/variables.css', () => {
		const fs = require('fs')
		const path = require('path')
		const dir = path.join(__dirname, '..', 'css', 'utils')
		const defined = new Set(UtilsLibrary.tokens().map(({ name }) => name))
		for (const file of fs.readdirSync(dir)) {
			for (const [, name] of fs.readFileSync(path.join(dir, file), 'utf8').matchAll(/var\(--cat-([\w-]+)/g)) {
				expect(defined).toContain(name)
			}
		}
	})
})
