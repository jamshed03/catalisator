const fs = require('fs')
const path = require('path')

const ConfigService = require('../services/ConfigService')
const FileService = require('../services/FileService')
const MigrationAdapter = require('../adapters/MigrationAdapter')
const TaskScanner = require('../services/TaskScanner')

const ADAPTERS_DIR = path.join(__dirname, '..', 'adapters')

const ADAPTER_INTERFACES = {
	parsers: ['extensions', 'needsMigration', 'extract', 'replace'],
	translators: ['translate'],
	formatters: ['extension', 'variablesFile', 'formatHeader', 'formatBlock', 'formatGlobalImport'],
}

const ADAPTER_CONFIG_KEYS = {
	parsers: 'frontend',
	translators: 'source',
	formatters: 'stylesheet',
}

function loadAdapter(kind, name) {
	const dir = path.join(ADAPTERS_DIR, kind)
	const available = fs
		.readdirSync(dir)
		.filter((file) => file.endsWith('.js'))
		.map((file) => path.basename(file, '.js'))
	const configKey = ADAPTER_CONFIG_KEYS[kind]

	if (!available.includes(name)) {
		throw new Error(
			`Unknown value "${name}" for "${configKey}" in catalisator.config.json. Available: ${available.join(', ')}.`,
		)
	}

	const adapter = require(path.join(dir, name))
	const missing = ADAPTER_INTERFACES[kind].filter((key) => adapter[key] === undefined)

	if (missing.length === ADAPTER_INTERFACES[kind].length) {
		throw new Error(
			`"${configKey}: ${name}" is not supported yet (${kind}/${name}.js is not implemented).`,
		)
	}
	if (missing.length > 0) {
		throw new Error(`Adapter ${kind}/${name}.js is incomplete, missing: ${missing.join(', ')}.`)
	}

	return adapter
}

class MigrateCommand {
	constructor() {
		const args = process.argv.slice(2)
		this.isDryRun = args.includes('--dry')
		this.targetDir = args.find((arg) => !arg.startsWith('--')) || './src'

		this.initConfig()
		this.initAdapters()
	}

	initConfig() {
		const defaultConfig = {
			frontend: 'next.js',
			prefix: 'ka',
			stylesheet: 'scss',
			outputBase: './src/styles',
			outputEntry: './src/app/[locale]/globals.scss',
			cssEntry: './src/app/[locale]/globals.css',
			whitelist: ['container', 'material-symbols-outlined'],
			include: [],
			autoFormat: false,
		}

		this.config = ConfigService.load(defaultConfig)

		if (!Array.isArray(this.config.whitelist)) {
			this.config.whitelist = defaultConfig.whitelist
		}

		this.config.dryRun = this.isDryRun
	}

	initAdapters() {
		const parserName = this.config.frontend === 'next.js' ? 'react' : this.config.frontend
		const translatorName = this.config.source || 'tailwind'
		const formatterName = this.config.stylesheet === 'scss' ? 'scss' : 'css'

		this.parser = loadAdapter('parsers', parserName)
		this.translator = loadAdapter('translators', translatorName)
		this.formatter = loadAdapter('formatters', formatterName)

		this.fileService = new FileService(this.config, this.formatter, this.translator)
		this.adapter = new MigrationAdapter(this.config, this.parser, this.translator, this.formatter)
		this.scanner = new TaskScanner(this.config, this.fileService, this.parser)
	}

	async applyPrettier(markup, stylesheet, taskFile, stylePath) {
		try {
			const prettier = require('prettier')

			const prettierConfig = (await prettier.resolveConfig(taskFile)) || {}
			const finalMarkup = await prettier.format(markup, { ...prettierConfig, filepath: taskFile })

			const styleConfig = (await prettier.resolveConfig(stylePath)) || {}
			const finalStylesheet = await prettier.format(stylesheet, { ...styleConfig, filepath: stylePath })

			return { finalMarkup, finalStylesheet }
		} catch (err) {
			console.log(`  ⚠️ Info: could not format the code automatically, saving the raw version.`)
			return { finalMarkup: markup, finalStylesheet: stylesheet }
		}
	}

	async processTask(task) {
		try {
			const fileContent = this.fileService.readFile(task.file)
			const matches = this.adapter.input(fileContent)
			if (matches.length === 0) return null

			console.log(`🚀 Migrating: ${path.basename(task.file)}`)
			const migratedData = await this.adapter.migrate(matches)
			if (migratedData.length === 0) return null

			const stylePath = this.fileService.resolveStylePath(task, this.formatter)
			const fileName = task.name || path.basename(task.file, path.extname(task.file))
			const styleHeader = this.fileService.resolveStyleHeader(stylePath, fileName, this.formatter)

			let { markup, stylesheet } = this.adapter.output(fileContent, migratedData, styleHeader)

			if (this.config.autoFormat) {
				const formatted = await this.applyPrettier(markup, stylesheet, task.file, stylePath)
				markup = formatted.finalMarkup
				stylesheet = formatted.finalStylesheet
			}

			this.fileService.writeFile(task.file, markup)
			this.fileService.writeFile(stylePath, stylesheet)

			console.log(`✅ Updated: ${path.basename(task.file)}`)
			return stylePath
		} catch (err) {
			console.error(`\n❌ ERROR in file ${task.file}:`, err.message)
			return null
		}
	}

	async execute() {
		console.log(`\n=========================================\n ⚡ CATALISATOR Engine \n=========================================\n`)

		this.fileService.ensureBaseFiles()
		const tasks = this.scanner.buildTasks(this.targetDir)

		if (tasks.length === 0) {
			console.log('\n✨ All clean – no files to migrate.')
			return
		}

		console.log(`\n🎯 Found ${tasks.length} file(s), processing in parallel...`)

		const migrationPromises = tasks.map((task) => this.processTask(task))
		const results = await Promise.all(migrationPromises)

		const uniqueStyles = [...new Set(results.filter(Boolean))]

		if (uniqueStyles.length > 0) {
			console.log(`\n🔗 Adding ${uniqueStyles.length} new stylesheet(s) to the global entry...`)
			for (const stylePath of uniqueStyles) {
				this.fileService.updateGlobals(stylePath)
			}
		}

		console.log(`\n🎉 Done!\n`)
	}
}

module.exports = MigrateCommand
module.exports.ADAPTER_INTERFACES = ADAPTER_INTERFACES
module.exports.loadAdapter = loadAdapter
