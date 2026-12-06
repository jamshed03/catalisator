const fs = require('fs')
const os = require('os')
const path = require('path')

const AddCommand = require('../migrator/lib/commands/AddCommand')
const LineDiff = require('../migrator/lib/services/LineDiff')

const COMPONENTS_DIR = path.join(__dirname, '..', 'components')

describe('AddCommand', () => {
	const originalArgv = process.argv
	const originalCwd = process.cwd()
	let tmp
	let logs

	const run = (...args) => {
		process.argv = ['node', 'cli.js', 'add', ...args]
		new AddCommand().execute()
	}
	const config = (value) => fs.writeFileSync(path.join(tmp, 'catalisator.config.json'), JSON.stringify(value))
	const read = (rel) => fs.readFileSync(path.join(tmp, rel), 'utf8')

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'catalisator-add-'))
		process.chdir(tmp)
		logs = []
		jest.spyOn(console, 'log').mockImplementation((...a) => logs.push(a.join(' ')))
		jest.spyOn(console, 'error').mockImplementation((...a) => logs.push(a.join(' ')))
		process.exitCode = undefined
	})

	afterEach(() => {
		process.chdir(originalCwd)
		fs.rmSync(tmp, { recursive: true, force: true })
		process.argv = originalArgv
		process.exitCode = undefined
		jest.restoreAllMocks()
	})

	test('lists the shipped components', () => {
		expect(AddCommand.available()).toEqual(expect.arrayContaining(['accordion', 'offcanvas']))
	})

	test('without a name it lists the components and writes nothing', () => {
		run()
		expect(logs.join('\n')).toContain('Verfügbare Komponenten: accordion, offcanvas')
		expect(fs.readdirSync(tmp)).toEqual([])
	})

	test('copies a component into <componentsOutputBase>/<Name>/ unchanged with the default prefix', () => {
		run('offcanvas')
		expect(read('src/components/Offcanvas/offcanvas.ts')).toBe(
			fs.readFileSync(path.join(COMPONENTS_DIR, 'offcanvas', 'offcanvas.ts'), 'utf8'),
		)
		expect(fs.existsSync(path.join(tmp, 'src/components/Offcanvas/offcanvas.css'))).toBe(true)
	})

	test('substitutes componentsPrefix everywhere and leaves no "cat" prefix behind', () => {
		config({ componentsPrefix: 'ae', componentsOutputBase: './Frontend/Components' })
		run('offcanvas', 'accordion')

		for (const rel of [
			'Frontend/Components/Offcanvas/offcanvas.ts',
			'Frontend/Components/Offcanvas/offcanvas.css',
			'Frontend/Components/Accordion/accordion.ts',
			'Frontend/Components/Accordion/accordion.css',
		]) {
			const content = read(rel)
			expect(content).not.toMatch(/\bcat(?=[-:'"])/)
		}
		const ts = read('Frontend/Components/Offcanvas/offcanvas.ts')
		expect(ts).toContain("const PREFIX = 'ae'")
		expect(read('Frontend/Components/Offcanvas/offcanvas.css')).toContain('[data-ae-offcanvas]')
		expect(read('Frontend/Components/Offcanvas/offcanvas.css')).toContain('.ae-scroll-lock')
	})

	test('every "cat" in the component sources is one the substitution handles', () => {
		// Contract for component authors: the prefix only appears as `cat-…`, `cat:…` or `PREFIX = 'cat'`.
		for (const name of AddCommand.available()) {
			for (const file of AddCommand.sourceFiles(name)) {
				const content = fs.readFileSync(path.join(COMPONENTS_DIR, name, file), 'utf8')
				const stray = content
					.replace(/\bcat(?=[-:])/g, '')
					.replace(/\bPREFIX\s*=\s*'cat'/g, '')
					.match(/\bcat\b/g)
				expect({ file, stray }).toEqual({ file, stray: null })
			}
		}
	})

	test('does not overwrite a file the project changed, --diff shows it, --force overwrites', () => {
		run('accordion')
		const rel = 'src/components/Accordion/accordion.css'
		const original = read(rel)
		fs.writeFileSync(path.join(tmp, rel), original.replace('300ms', '200ms'))

		run('accordion')
		expect(read(rel)).toContain('200ms')
		expect(logs.join('\n')).toContain('accordion.css weicht ab')

		logs = []
		run('accordion', '--diff')
		expect(read(rel)).toContain('200ms')
		const output = logs.join('\n')
		expect(output).toMatch(/^-.*200ms/m)
		expect(output).toMatch(/^\+.*300ms/m)

		run('accordion', '--force')
		expect(read(rel)).toBe(original)
	})

	test('--dry writes nothing', () => {
		run('offcanvas', '--dry')
		expect(fs.existsSync(path.join(tmp, 'src'))).toBe(false)
	})

	test('an unknown component sets exit code 1 and writes nothing', () => {
		run('nope')
		expect(process.exitCode).toBe(1)
		expect(logs.join('\n')).toContain('Unbekannte Komponente: nope')
		expect(fs.readdirSync(tmp)).toEqual([])
	})

	test('an invalid componentsPrefix falls back to "cat"', () => {
		config({ componentsPrefix: 'AE prefix' })
		run('offcanvas')
		expect(read('src/components/Offcanvas/offcanvas.ts')).toContain("const PREFIX = 'cat'")
	})
})

describe('LineDiff.unified', () => {
	test('returns an empty string for equal texts', () => {
		expect(LineDiff.unified('a\nb', 'a\nb')).toBe('')
	})

	test('emits a hunk with removed before added lines', () => {
		expect(LineDiff.unified('a\nb\nc', 'a\nB\nc', 'old', 'new')).toBe('--- old\n+++ new\n@@ -1,3 +1,3 @@\n a\n-b\n+B\n c\n')
	})
})
