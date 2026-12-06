const fs = require('fs')
const path = require('path')

const ComponentsPrefix = require('../services/ComponentsPrefix')
const ConfigService = require('../services/ConfigService')
const FileService = require('../services/FileService')
const LineDiff = require('../services/LineDiff')

const COMPONENTS_DIR = path.join(__dirname, '../../../components')

/**
 * `catalisator add <name...>` – copies a component (`components/<name>/*`) into the project, with the
 * project's componentsPrefix substituted. The copy belongs to the project from then on: an existing
 * file that differs is only overwritten with --force; --diff shows what differs and writes nothing.
 */
class AddCommand {
	constructor() {
		const args = process.argv.slice(2)
		const rest = args[0] === 'add' ? args.slice(1) : args
		this.isDryRun = rest.includes('--dry')
		this.isDiff = rest.includes('--diff')
		this.isForce = rest.includes('--force')
		this.names = rest.filter((arg) => !arg.startsWith('--'))

		this.initConfig()
		this.fileService = new FileService(this.config, {}, {})
	}

	initConfig() {
		const defaultConfig = {
			componentsOutputBase: './src/components',
			componentsPrefix: ComponentsPrefix.DEFAULT,
		}

		this.config = ConfigService.load(defaultConfig)
		this.config.componentsPrefix = ComponentsPrefix.resolve(this.config.componentsPrefix)
		this.config.dryRun = this.isDryRun || this.isDiff
	}

	static available() {
		if (!fs.existsSync(COMPONENTS_DIR)) return []

		return fs
			.readdirSync(COMPONENTS_DIR, { withFileTypes: true })
			.filter((entry) => entry.isDirectory() && fs.existsSync(path.join(COMPONENTS_DIR, entry.name, `${entry.name}.ts`)))
			.map((entry) => entry.name)
			.sort()
	}

	static sourceFiles(name) {
		const dir = path.join(COMPONENTS_DIR, name)
		return fs
			.readdirSync(dir)
			.filter((file) => fs.statSync(path.join(dir, file)).isFile())
			.sort()
	}

	// Component sources are written with the default prefix `cat`. Every occurrence is either
	// `cat-…` (data-cat-*, --cat-*, cat-scroll-lock) or `cat:…` (events), plus the one
	// `PREFIX = 'cat'` constant in the TypeScript file — that is the contract a component must follow.
	applyPrefix(text) {
		const prefix = this.config.componentsPrefix
		if (prefix === ComponentsPrefix.DEFAULT) return text

		return text
			.replace(/\bcat(?=[-:])/g, prefix)
			.replace(/(\bPREFIX\s*=\s*)(['"])cat\2/g, `$1$2${prefix}$2`)
	}

	targetDir(name) {
		const pascal = name
			.split('-')
			.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
			.join('')
		return path.resolve(this.config.componentsOutputBase, pascal)
	}

	addComponent(name) {
		const sourceDir = path.join(COMPONENTS_DIR, name)
		const targetDir = this.targetDir(name)
		const label = this.isDryRun ? '[dry] ' : ''
		let pending = 0
		let written = 0

		console.log(`📦 ${name} → ${path.relative(process.cwd(), targetDir) || '.'}`)

		for (const file of AddCommand.sourceFiles(name)) {
			const content = this.applyPrefix(fs.readFileSync(path.join(sourceDir, file), 'utf8'))
			const target = path.join(targetDir, file)
			const relTarget = path.relative(process.cwd(), target)

			if (!fs.existsSync(target)) {
				if (this.isDiff) {
					console.log(`  + ${file}: fehlt im Projekt`)
					continue
				}
				this.fileService.writeFile(target, content)
				written++
				console.log(`  ✅ ${label}${file} angelegt`)
				continue
			}

			const existing = fs.readFileSync(target, 'utf8')
			if (existing === content) {
				console.log(`  ✓ ${file} ist aktuell`)
				continue
			}

			if (this.isDiff) {
				console.log(`  ≠ ${file}:\n`)
				console.log(LineDiff.unified(existing, content, `${relTarget} (Projekt)`, `catalisator/${name}/${file}`))
			} else if (this.isForce) {
				this.fileService.writeFile(target, content)
				written++
				console.log(`  ↻ ${label}${file} überschrieben`)
			} else {
				console.log(`  ⚠️ ${file} weicht ab – nicht überschrieben`)
				pending++
			}
		}

		return { pending, written }
	}

	execute() {
		console.log(`\n=========================================\n ⚡ CATALISATOR Add \n=========================================\n`)

		const available = AddCommand.available()

		if (this.names.length === 0) {
			console.log(`Verfügbare Komponenten: ${available.join(', ') || '(keine)'}`)
			console.log(`\nNutzung: npx catalisator add <name> [--diff] [--force] [--dry]\n`)
			return
		}

		const unknown = this.names.filter((name) => !available.includes(name))
		if (unknown.length > 0) {
			console.error(`❌ Unbekannte Komponente: ${unknown.join(', ')}. Verfügbar: ${available.join(', ')}.\n`)
			process.exitCode = 1
			return
		}

		let pending = 0
		let written = 0
		for (const name of this.names) {
			const result = this.addComponent(name)
			pending += result.pending
			written += result.written
		}

		if (pending > 0) {
			console.log(`\nℹ️  Abweichende Dateien gehören dem Projekt. --diff zeigt die Unterschiede, --force überschreibt sie.`)
		}
		if (written > 0) {
			console.log(`\n🎉 Importiere die .css-Datei in dein Stylesheet und initialisiere die Komponente im JS (siehe README, "Komponenten").\n`)
		}
	}
}

module.exports = AddCommand
