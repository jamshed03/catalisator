const fs = require('fs')
const path = require('path')

const { loadAdapter, ADAPTER_INTERFACES } = require('../migrator/lib/commands/MigrateCommand')

describe('MigrateCommand loadAdapter()', () => {
	test('loads the implemented adapters', () => {
		expect(loadAdapter('parsers', 'react').extract).toBeInstanceOf(Function)
		expect(loadAdapter('translators', 'tailwind').translate).toBeInstanceOf(Function)
		expect(loadAdapter('formatters', 'scss').extension).toBe('.scss')
		expect(loadAdapter('formatters', 'css').extension).toBe('.css')
	})

	test('rejects an empty (not yet implemented) parser with a clear message', () => {
		expect(() => loadAdapter('parsers', 'vue')).toThrow('"frontend: vue" is not supported yet')
	})

	test('rejects an empty (not yet implemented) translator with a clear message', () => {
		expect(() => loadAdapter('translators', 'bootstrap')).toThrow('"source: bootstrap" is not supported yet')
	})

	test('rejects unknown adapter names and lists the available ones', () => {
		expect(() => loadAdapter('translators', 'unocss')).toThrow(/Unknown value "unocss" for "source".*tailwind/)
	})

	test('does not resolve names outside the adapter folder', () => {
		expect(() => loadAdapter('parsers', '../MigrationAdapter')).toThrow('Unknown value')
	})

	test('reports missing members of a partially implemented adapter', () => {
		const dir = path.join(__dirname, '..', 'migrator', 'lib', 'adapters', 'formatters')
		const file = path.join(dir, '__partial_test.js')
		fs.writeFileSync(file, "module.exports = { extension: '.x', variablesFile: 'v.x', formatBlock: () => '' }\n")
		try {
			expect(() => loadAdapter('formatters', '__partial_test')).toThrow(
				'missing: formatHeader, formatGlobalImport',
			)
		} finally {
			fs.unlinkSync(file)
		}
	})

	test('every implemented adapter satisfies its interface', () => {
		for (const [kind, members] of Object.entries(ADAPTER_INTERFACES)) {
			for (const name of ['react', 'tailwind', 'scss', 'css']) {
				const file = path.join(__dirname, '..', 'migrator', 'lib', 'adapters', kind, `${name}.js`)
				if (!fs.existsSync(file)) continue
				const adapter = require(file)
				for (const member of members) expect(adapter[member]).toBeDefined()
			}
		}
	})
})
