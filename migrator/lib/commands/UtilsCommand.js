const fs = require('fs')
const path = require('path')

const ComponentsPrefix = require('../services/ComponentsPrefix')
const ConfigService = require('../services/ConfigService')
const FileService = require('../services/FileService')
const UtilsLibrary = require('../services/UtilsLibrary')

const SCAN_EXTENSIONS = ['.tsx', '.jsx', '.js', '.vue', '.html']
const CLASS_ATTR_REGEX = /\bclass(?:Name)?\s*=\s*(["'`])((?:(?!\1).)*)\1/g
const WATCH_DEBOUNCE_MS = 150
const DEPRECATED_PREFIX = 'u'

class UtilsCommand {
	constructor() {
		const args = process.argv.slice(2).filter((arg) => arg !== 'utils')
		this.isDryRun = args.includes('--dry')
		this.isWatch = args.includes('--watch')
		const cliTargetDir = args.find((arg) => !arg.startsWith('--'))

		this.initConfig()
		this.targetDir = cliTargetDir || this.config.utilsScanDir

		this.fileService = new FileService(this.config, {}, {})
	}

	initConfig() {
		const defaultConfig = {
			stylesheet: 'scss',
			utilsScanDir: './src',
			utilsOutputBase: './src/styles',
			utilsOutputName: 'utils.generated',
			utilsVariablesFile: null,
			utilsBreakpointsFile: null,
			componentsPrefix: ComponentsPrefix.DEFAULT,
		}

		this.config = ConfigService.load(defaultConfig)
		this.config.dryRun = this.isDryRun
		this.config.componentsPrefix = ComponentsPrefix.resolve(this.config.componentsPrefix)
	}

	get extension() {
		return this.config.stylesheet === 'scss' ? 'scss' : 'css'
	}

	// Rewrites the library's custom-property namespace (--cat-*) to the project's componentsPrefix.
	applyPrefix(text) {
		return text.replaceAll(`--${UtilsLibrary.LIBRARY_PREFIX}-`, `--${this.config.componentsPrefix}-`)
	}

	// Project class (e.g. ae-flex) → library class (cat-flex); null if it doesn't carry the project prefix.
	toLibraryClass(token) {
		const projectPrefix = `${this.config.componentsPrefix}-`
		return token.startsWith(projectPrefix) ? `${UtilsLibrary.LIBRARY_PREFIX}-${token.slice(projectPrefix.length)}` : null
	}

	// Library class (cat-flex) → project class (ae-flex).
	toProjectClass(name) {
		return `${this.config.componentsPrefix}-${name.slice(UtilsLibrary.LIBRARY_PREFIX.length + 1)}`
	}

	// `null` → default file in utilsOutputBase, `false` → disabled, string → that path.
	resolveTokenPath(configured, defaultName) {
		if (configured === false) return null
		return path.resolve(configured || path.join(this.config.utilsOutputBase, defaultName))
	}

	buildVariables(tokens) {
		const prefix = this.config.componentsPrefix
		const lines = []
		let group = null

		for (const { name, value } of tokens) {
			const tokenGroup = name.split('-')[0]
			if (group !== null && tokenGroup !== group) lines.push('')
			group = tokenGroup
			lines.push(`\t--${prefix}-${name}: ${value};`)
		}

		// One direction only (old → new): an alias in both directions would be a cycle, making both invalid.
		const aliases = prefix === DEPRECATED_PREFIX ? [] : tokens.filter(({ name }) => name.startsWith('space-'))
		if (aliases.length > 0) {
			lines.push('', '\t/* Deprecated aliases, removed in the next major version. */')
			for (const { name } of aliases) lines.push(`\t--${DEPRECATED_PREFIX}-${name}: var(--${prefix}-${name});`)
		}

		return `:root {\n${lines.join('\n')}\n}\n`
	}

	buildBreakpoints(tokens) {
		const breakpoints = {}
		for (const { name, value } of tokens) {
			const match = name.match(/^breakpoint-(.+)$/)
			if (match) breakpoints[match[1]] = value
		}
		return JSON.stringify(breakpoints, null, '\t') + '\n'
	}

	// Writes the design tokens into the project once. After that the files belong to the project
	// (values get adjusted there), so an existing file is never overwritten.
	writeProjectTokens() {
		const tokens = UtilsLibrary.tokens()
		const files = [
			[this.resolveTokenPath(this.config.utilsVariablesFile, `variables.${this.extension}`), () => this.buildVariables(tokens)],
			[this.resolveTokenPath(this.config.utilsBreakpointsFile, 'breakpoints.json'), () => this.buildBreakpoints(tokens)],
		]

		for (const [filePath, build] of files) {
			if (!filePath) continue
			if (fs.existsSync(filePath)) {
				console.log(`⏭️  Already exists, left unchanged: ${filePath}`)
				continue
			}
			this.fileService.writeFile(filePath, build())
			if (!this.isDryRun) console.log(`✅ Written: ${filePath}`)
		}
	}

	scanUsedClasses(catalog) {
		const used = new Set()
		const files = this.fileService.scanDirectory(this.targetDir, SCAN_EXTENSIONS)

		for (const file of files) {
			const content = this.fileService.readFile(file)
			if (!content) continue

			let match
			CLASS_ATTR_REGEX.lastIndex = 0
			while ((match = CLASS_ATTR_REGEX.exec(content)) !== null) {
				for (const token of match[2].trim().split(/\s+/)) {
					const name = this.toLibraryClass(token)
					if (name && catalog.has(name)) used.add(name)
				}
			}
		}

		return used
	}

	buildOutput(catalog, usedClasses) {
		const topLevel = new Map()
		const mediaGroups = new Map()
		const rank = new Map()

		for (const name of usedClasses) {
			for (const { media, decls, order } of catalog.get(name)) {
				const group = media === null ? topLevel : mediaGroups.get(media) || mediaGroups.set(media, new Map()).get(media)
				if (!group.has(name)) group.set(name, [])
				group.get(name).push(decls)

				const key = media === null ? `\u0000${name}` : `${media}\u0000${name}`
				if (!rank.has(key) || order < rank.get(key)) rank.set(key, order)
				if (media !== null && (!rank.has(media) || order < rank.get(media))) rank.set(media, order)
			}
		}

		const byRank =
			(prefix) =>
			([a], [b]) =>
				rank.get(`${prefix}\u0000${a}`) - rank.get(`${prefix}\u0000${b}`)

		const indent = (text, level) => {
			const tabs = '\t'.repeat(level)
			return text
				.split('\n')
				.map((line) => `${tabs}${line}`)
				.join('\n')
		}

		const renderRule = (name, declBlocks) => `.${this.toProjectClass(name)} {\n${indent(declBlocks.join('\n'), 1)}\n}`

		let output = [...topLevel]
			.sort(byRank(''))
			.map(([name, declBlocks]) => renderRule(name, declBlocks))
			.join('\n\n')

		for (const [media, group] of [...mediaGroups].sort(([a], [b]) => rank.get(a) - rank.get(b))) {
			const body = [...group]
				.sort(byRank(media))
				.map(([name, declBlocks]) => indent(renderRule(name, declBlocks), 1))
				.join('\n')
			output += `\n\n@media ${media} {\n${body}\n}`
		}

		return this.applyPrefix(output.trim() + '\n')
	}

	runOnce() {
		const catalog = UtilsLibrary.build()
		console.log(`🔍 Scanning '${this.targetDir}' for used utility classes...`)
		const used = this.scanUsedClasses(catalog)

		if (used.size === 0) {
			console.log(`\n✨ No used utility classes found (looking for "${this.config.componentsPrefix}-*").`)
			return
		}

		console.log(`\n🎯 Found ${used.size} used class(es): ${[...used].map((name) => this.toProjectClass(name)).join(', ')}`)

		const output = this.buildOutput(catalog, used)
		const outputPath = path.resolve(this.config.utilsOutputBase, `${this.config.utilsOutputName}.${this.extension}`)

		this.fileService.writeFile(outputPath, output)

		console.log(`\n✅ Written: ${outputPath}`)
	}

	startWatching() {
		console.log(`\n👀 Watch mode – watching '${this.targetDir}' for changes... (Ctrl+C to stop)`)

		let timeout = null
		fs.watch(this.targetDir, { recursive: true }, (_eventType, filename) => {
			if (filename && !SCAN_EXTENSIONS.some((ext) => filename.endsWith(ext))) return

			clearTimeout(timeout)
			timeout = setTimeout(() => {
				console.log(`\n🔄 Change detected${filename ? ` (${filename})` : ''}, updating...\n`)
				this.runOnce()
			}, WATCH_DEBOUNCE_MS)
		})
	}

	execute() {
		console.log(`\n=========================================\n ⚡ CATALISATOR Utils \n=========================================\n`)

		this.writeProjectTokens()
		this.runOnce()

		if (this.isWatch) {
			this.startWatching()
		} else {
			console.log(`\n🎉 Import the file into your global stylesheet.\n`)
		}
	}
}

module.exports = UtilsCommand
