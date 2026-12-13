const path = require('path')
const fs = require('fs')

jest.mock('fs')
jest.mock('../migrator/lib/services/UtilsLibrary')

const UtilsLibrary = require('../migrator/lib/services/UtilsLibrary')
const UtilsCommand = require('../migrator/lib/commands/UtilsCommand')

const FAKE_CATALOG = new Map([
	['u-flex', [{ media: null, decls: 'display: flex;' }]],
	[
		'u-container',
		[
			{ media: null, decls: 'width: 100%;' },
			{ media: '(min-width: 40em)', decls: 'max-width: 40em;' },
		],
	],
	['u-col-md-6', [{ media: '(min-width: 48em)', decls: 'flex: 0 0 50%;' }]],
	// synthetic case for the merge regression: two separate declaration blocks
	// registered under the same class name and media: null
	[
		'u-col-12',
		[
			{ media: null, decls: 'width: 100%;\npadding-left: calc(var(--u-space-md, 1rem)/2);' },
			{ media: null, decls: 'flex: 0 0 100%;\nmax-width: 100%;' },
		],
	],
])

const FAKE_TOKENS = [
	{ name: 'space-sm', value: '0.5rem' },
	{ name: 'space-md', value: '1rem' },
	{ name: 'breakpoint-sm', value: '40em' },
	{ name: 'breakpoint-md', value: '48em' },
]

// UtilsLibrary is auto-mocked; restore the real constant the command relies on.
UtilsLibrary.LIBRARY_PREFIX = 'cat'

describe('UtilsCommand', () => {
	const originalArgv = process.argv

	beforeEach(() => {
		jest.clearAllMocks()
		UtilsLibrary.build.mockReturnValue(FAKE_CATALOG)
		UtilsLibrary.tokens.mockReturnValue(FAKE_TOKENS)

		fs.existsSync.mockImplementation((p) => !p.endsWith('catalisator.config.json'))
		fs.statSync.mockReturnValue({ isDirectory: () => false })
		fs.readdirSync.mockReturnValue(['Page.jsx'])
		fs.readFileSync.mockReturnValue('<div className="u-flex u-container not-a-util-class"></div>')
	})

	afterEach(() => {
		process.argv = originalArgv
	})

	test('scanUsedClasses only keeps tokens present in the catalog', () => {
		process.argv = ['node', 'cli.js', 'utils']
		const cmd = new UtilsCommand()
		const used = cmd.scanUsedClasses(FAKE_CATALOG)

		expect(used).toEqual(new Set(['u-flex', 'u-container']))
	})

	test('buildOutput groups classes by shared media condition, including a repeated selector at multiple breakpoints', () => {
		process.argv = ['node', 'cli.js', 'utils']
		const cmd = new UtilsCommand()
		const output = cmd.buildOutput(FAKE_CATALOG, new Set(['u-flex', 'u-container', 'u-col-md-6']))

		expect(output).toContain('.u-flex {\n\tdisplay: flex;\n}')
		expect(output).toContain('.u-container {\n\twidth: 100%;\n}')
		expect(output).toMatch(/@media \(min-width: 40em\) \{\n\t\.u-container \{\n\t\tmax-width: 40em;\n\t\}\n\}/)
		expect(output).toMatch(/@media \(min-width: 48em\) \{\n\t\.u-col-md-6 \{\n\t\tflex: 0 0 50%;\n\t\}\n\}/)
	})

	test('buildOutput emits rules in library source order, not in the order the scan met them', () => {
		const catalog = new Map([
			['u-col-3', [{ media: null, decls: 'grid-column: span 3 / span 3;', order: 3 }]],
			['u-col-start-10', [{ media: null, decls: 'grid-column-start: 10;', order: 20 }]],
			['u-col-md-3', [{ media: '(min-width: 48em)', decls: 'grid-column: span 3 / span 3;', order: 40 }]],
			['u-col-start-md-10', [{ media: '(min-width: 48em)', decls: 'grid-column-start: 10;', order: 60 }]],
		])

		process.argv = ['node', 'cli.js', 'utils']
		const cmd = new UtilsCommand()
		const output = cmd.buildOutput(catalog, new Set(['u-col-start-md-10', 'u-col-start-10', 'u-col-md-3', 'u-col-3']))

		expect(output.indexOf('.u-col-3 {')).toBeLessThan(output.indexOf('.u-col-start-10 {'))
		expect(output.indexOf('.u-col-md-3 {')).toBeLessThan(output.indexOf('.u-col-start-md-10 {'))
	})

	test('buildOutput merges multiple non-media declaration blocks for the same class into one rule (regression: row.css duplicate .u-col-12)', () => {
		process.argv = ['node', 'cli.js', 'utils']
		const cmd = new UtilsCommand()
		const output = cmd.buildOutput(FAKE_CATALOG, new Set(['u-col-12']))

		expect(output.match(/\.u-col-12 \{/g)).toHaveLength(1)
		expect(output).toBe('.u-col-12 {\n\twidth: 100%;\n\tpadding-left: calc(var(--u-space-md, 1rem)/2);\n\tflex: 0 0 100%;\n\tmax-width: 100%;\n}\n')
	})

	test('dry run does not call writeFileSync', () => {
		process.argv = ['node', 'cli.js', 'utils', '--dry']
		const cmd = new UtilsCommand()
		cmd.execute()

		expect(fs.writeFileSync).not.toHaveBeenCalled()
	})

	test('writes the generated file at the configured output path', () => {
		process.argv = ['node', 'cli.js', 'utils']
		const cmd = new UtilsCommand()
		cmd.execute()

		expect(fs.writeFileSync).toHaveBeenCalledTimes(1)
		const [outputPath] = fs.writeFileSync.mock.calls[0]
		expect(path.basename(outputPath)).toBe('utils.generated.scss')
	})

	test('writes nothing when no known classes are used', () => {
		fs.readFileSync.mockReturnValue('<div className="not-a-util-class"></div>')
		process.argv = ['node', 'cli.js', 'utils']
		const cmd = new UtilsCommand()
		cmd.execute()

		expect(fs.writeFileSync).not.toHaveBeenCalled()
	})

	test('uses utilsScanDir/utilsOutputBase from catalisator.config.json when no CLI dir is given', () => {
		fs.existsSync.mockImplementation((p) => true)
		fs.readFileSync.mockImplementation((p) => {
			if (String(p).endsWith('catalisator.config.json')) {
				return JSON.stringify({ utilsScanDir: './app', utilsOutputBase: './app/styles' })
			}
			return '<div className="u-flex"></div>'
		})

		process.argv = ['node', 'cli.js', 'utils']
		const cmd = new UtilsCommand()

		expect(cmd.targetDir).toBe('./app')
		cmd.execute()

		const [outputPath] = fs.writeFileSync.mock.calls[0]
		expect(outputPath).toContain(`${path.sep}app${path.sep}styles${path.sep}`)
	})

	test('--watch sets up fs.watch on the target dir and re-runs (debounced) on a matching file change', () => {
		jest.useFakeTimers()
		let watchCallback
		fs.watch.mockImplementation((dir, options, callback) => {
			watchCallback = callback
		})

		process.argv = ['node', 'cli.js', 'utils', '--watch']
		const cmd = new UtilsCommand()
		cmd.execute()

		expect(fs.watch).toHaveBeenCalledWith('./src', { recursive: true }, expect.any(Function))
		expect(fs.writeFileSync).toHaveBeenCalledTimes(1)

		watchCallback('change', 'Page.jsx')
		jest.advanceTimersByTime(200)

		expect(fs.writeFileSync).toHaveBeenCalledTimes(2)

		jest.useRealTimers()
	})

	test('--watch ignores changes to files with an unrelated extension', () => {
		jest.useFakeTimers()
		let watchCallback
		fs.watch.mockImplementation((dir, options, callback) => {
			watchCallback = callback
		})

		process.argv = ['node', 'cli.js', 'utils', '--watch']
		const cmd = new UtilsCommand()
		cmd.execute()

		expect(fs.writeFileSync).toHaveBeenCalledTimes(1)

		watchCallback('change', 'styles.css')
		jest.advanceTimersByTime(200)

		expect(fs.writeFileSync).toHaveBeenCalledTimes(1)

		jest.useRealTimers()
	})

	test('a CLI directory argument overrides utilsScanDir from config', () => {
		fs.existsSync.mockImplementation((p) => !String(p).endsWith('catalisator.config.json') || true)
		fs.readFileSync.mockImplementation((p) => {
			if (String(p).endsWith('catalisator.config.json')) {
				return JSON.stringify({ utilsScanDir: './app' })
			}
			return '<div className="u-flex"></div>'
		})

		process.argv = ['node', 'cli.js', 'utils', './custom-dir']
		const cmd = new UtilsCommand()

		expect(cmd.targetDir).toBe('./custom-dir')
	})

	describe('project tokens (variables + breakpoints)', () => {
		const withConfig = (config) => {
			fs.readFileSync.mockImplementation((p) => {
				if (String(p).endsWith('catalisator.config.json')) return JSON.stringify(config)
				return '<div className="u-flex"></div>'
			})
		}
		const writtenTo = (suffix) => fs.writeFileSync.mock.calls.find(([p]) => String(p).endsWith(suffix))

		beforeEach(() => {
			// config exists, token files do not yet
			fs.existsSync.mockImplementation((p) => {
				const s = String(p)
				return !s.endsWith('variables.scss') && !s.endsWith('variables.css') && !s.endsWith('breakpoints.json')
			})
			withConfig({})
		})

		test('writes variables and breakpoints.json into utilsOutputBase with the default prefix', () => {
			process.argv = ['node', 'cli.js', 'utils']
			new UtilsCommand().execute()

			const [varsPath, vars] = writtenTo('variables.scss')
			expect(varsPath).toBe(path.resolve('./src/styles/variables.scss'))
			expect(vars).toBe(
				':root {\n\t--cat-space-sm: 0.5rem;\n\t--cat-space-md: 1rem;\n\n\t--cat-breakpoint-sm: 40em;\n\t--cat-breakpoint-md: 48em;\n\n' +
					'\t/* Deprecated aliases, removed in the next major version. */\n' +
					'\t--u-space-sm: var(--cat-space-sm);\n\t--u-space-md: var(--cat-space-md);\n}\n',
			)

			const [bpPath, bp] = writtenTo('breakpoints.json')
			expect(bpPath).toBe(path.resolve('./src/styles/breakpoints.json'))
			expect(JSON.parse(bp)).toEqual({ sm: '40em', md: '48em' })
		})

		test('uses componentsPrefix and custom paths from config', () => {
			withConfig({
				stylesheet: 'css',
				componentsPrefix: 'ae',
				utilsVariablesFile: './Styles/Appends/variables.css',
				utilsBreakpointsFile: './Styles/mixins/breakpoints.json',
			})
			process.argv = ['node', 'cli.js', 'utils']
			new UtilsCommand().execute()

			const [varsPath, vars] = writtenTo('variables.css')
			expect(varsPath).toBe(path.resolve('./Styles/Appends/variables.css'))
			expect(vars).toContain('--ae-space-md: 1rem;')
			expect(vars).not.toContain('--cat-')
			expect(writtenTo('breakpoints.json')[0]).toBe(path.resolve('./Styles/mixins/breakpoints.json'))
		})

		test('false disables a token file', () => {
			withConfig({ utilsVariablesFile: false, utilsBreakpointsFile: false })
			process.argv = ['node', 'cli.js', 'utils']
			new UtilsCommand().execute()

			expect(writtenTo('variables.scss')).toBeUndefined()
			expect(writtenTo('breakpoints.json')).toBeUndefined()
		})

		test('never overwrites existing token files', () => {
			fs.existsSync.mockReturnValue(true)
			process.argv = ['node', 'cli.js', 'utils']
			new UtilsCommand().execute()

			expect(writtenTo('variables.scss')).toBeUndefined()
			expect(writtenTo('breakpoints.json')).toBeUndefined()
		})

		test('dry run writes no token files', () => {
			process.argv = ['node', 'cli.js', 'utils', '--dry']
			new UtilsCommand().execute()

			expect(fs.writeFileSync).not.toHaveBeenCalled()
		})

		test('generated utilities use componentsPrefix', () => {
			withConfig({ componentsPrefix: 'ae' })
			process.argv = ['node', 'cli.js', 'utils']
			const cmd = new UtilsCommand()
			const catalog = new Map([['u-row', [{ media: null, decls: 'gap: var(--cat-space-md, 1rem);' }]]])

			expect(cmd.buildOutput(catalog, new Set(['u-row']))).toBe('.u-row {\n\tgap: var(--ae-space-md, 1rem);\n}\n')
		})

		test('the variables file aliases the deprecated --u-space-* names to componentsPrefix, one direction only', () => {
			withConfig({ componentsPrefix: 'ae' })
			process.argv = ['node', 'cli.js', 'utils']
			const vars = new UtilsCommand().buildVariables(FAKE_TOKENS)

			expect(vars).toContain('--u-space-sm: var(--ae-space-sm);')
			expect(vars).toContain('--u-space-md: var(--ae-space-md);')
			expect(vars).toContain('--ae-space-md: 1rem;')
			expect(vars).not.toMatch(/--ae-[\w-]+: var\(--u-/)
			expect(vars).not.toContain('--u-breakpoint')
		})

		test('componentsPrefix "u" gets no alias (it would reference itself)', () => {
			withConfig({ componentsPrefix: 'u' })
			process.argv = ['node', 'cli.js', 'utils']
			const vars = new UtilsCommand().buildVariables(FAKE_TOKENS)

			expect(vars).toContain('--u-space-md: 1rem;')
			expect(vars).not.toContain('var(')
		})

		test('an invalid componentsPrefix falls back to "cat"', () => {
			withConfig({ componentsPrefix: '--bad prefix' })
			process.argv = ['node', 'cli.js', 'utils']

			expect(new UtilsCommand().config.componentsPrefix).toBe('cat')
		})
	})
})
