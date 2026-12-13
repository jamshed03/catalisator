const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

/**
 * `catalisator boost` – writes the bundled Claude Code skills to the project's .claude/skills/
 * (current directory). Only folders starting with "catalisator-" are managed.
 *
 * - Skill exists → replaced with the package version (nothing happens if identical).
 * - Target is a symlink → left alone (a project override, e.g. from .ai/skills/).
 * - A "catalisator-*" folder the package no longer ships → removed.
 */
const PREFIX = 'catalisator-'
const SOURCE_DIR = path.join(__dirname, '../../../resources/catalisator-boost/skills')

class BoostCommand {
	constructor() {
		const args = process.argv.slice(2).filter((arg) => arg !== 'boost')
		this.isDryRun = args.includes('--dry')
		this.targetDir = path.join(process.cwd(), '.claude', 'skills')
	}

	execute() {
		console.log(`\n=========================================\n ⚡ CATALISATOR Boost \n=========================================\n`)

		const skills = this.packageSkills()
		const label = this.isDryRun ? '[dry] ' : ''
		let changes = 0

		for (const name of skills) {
			const source = path.join(SOURCE_DIR, name)
			const target = path.join(this.targetDir, name)
			const stat = this.lstat(target)

			if (stat && stat.isSymbolicLink()) {
				console.log(`  ↪ ${label}${name}: symlink (project override) – not overwritten`)
				continue
			}
			if (stat && this.hashDir(target) === this.hashDir(source)) {
				continue
			}

			console.log(`  ✓ ${label}${stat ? 'updated' : 'installed'} .claude/skills/${name}`)
			changes++
			if (!this.isDryRun) {
				fs.rmSync(target, { recursive: true, force: true })
				fs.mkdirSync(this.targetDir, { recursive: true })
				fs.cpSync(source, target, { recursive: true })
			}
		}

		for (const name of this.installedSkills()) {
			if (skills.includes(name)) continue
			const target = path.join(this.targetDir, name)
			if (this.lstat(target).isSymbolicLink()) continue

			console.log(`  ✗ ${label}removed .claude/skills/${name} (no longer shipped by Catalisator)`)
			changes++
			if (!this.isDryRun) {
				fs.rmSync(target, { recursive: true, force: true })
			}
		}

		console.log(changes === 0 ? '  Everything up to date.\n' : `\n  ${changes} change(s)${this.isDryRun ? ' (dry run, nothing written)' : ''}.\n`)
	}

	/** Skills in the package: folders with a SKILL.md and the "catalisator-" prefix. */
	packageSkills() {
		if (!fs.existsSync(SOURCE_DIR)) return []

		return fs
			.readdirSync(SOURCE_DIR, { withFileTypes: true })
			.filter((entry) => entry.isDirectory() && fs.existsSync(path.join(SOURCE_DIR, entry.name, 'SKILL.md')))
			.map((entry) => entry.name)
			.filter((name) => {
				if (name.startsWith(PREFIX)) return true
				console.log(`  ⚠️ Skill "${name}" in the package lacks the "${PREFIX}" prefix – skipped`)
				return false
			})
			.sort()
	}

	/** "catalisator-*" entries already in the project. */
	installedSkills() {
		if (!fs.existsSync(this.targetDir)) return []

		return fs.readdirSync(this.targetDir).filter((name) => name.startsWith(PREFIX))
	}

	lstat(file) {
		try {
			return fs.lstatSync(file)
		} catch {
			return null
		}
	}

	/** Content hash of a folder (relative paths + file contents, sorted). */
	hashDir(dir) {
		const hash = crypto.createHash('sha256')
		const walk = (current) => {
			for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
				const full = path.join(current, entry.name)
				if (entry.isDirectory()) {
					walk(full)
				} else {
					hash.update(path.relative(dir, full) + '\0')
					hash.update(fs.readFileSync(full))
				}
			}
		}
		walk(dir)

		return hash.digest('hex')
	}
}

module.exports = BoostCommand
