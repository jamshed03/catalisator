const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

/**
 * `catalisator boost` – schreibt die mitgelieferten Claude-Code-Skills nach .claude/skills/ des
 * Projekts (aktuelles Verzeichnis). Unabhängig von anderen Tools: Catalisator verwaltet nur
 * Ordner, die mit "catalisator-" beginnen.
 *
 * - Skill vorhanden → wird mit dem Stand aus dem Paket überschrieben (bei Gleichheit: nichts).
 * - Ziel ist ein Symlink → bleibt unangetastet (Override des Projekts, z.B. aus .ai/skills/).
 * - "catalisator-*"-Ordner, den das Paket nicht mehr liefert → wird entfernt.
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
				console.log(`  ↪ ${label}${name}: Symlink (Override des Projekts) – nicht überschrieben`)
				continue
			}
			if (stat && this.hashDir(target) === this.hashDir(source)) {
				continue
			}

			console.log(`  ✓ ${label}${stat ? 'aktualisiert' : 'installiert'} .claude/skills/${name}`)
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

			console.log(`  ✗ ${label}entfernt .claude/skills/${name} (liefert Catalisator nicht mehr)`)
			changes++
			if (!this.isDryRun) {
				fs.rmSync(target, { recursive: true, force: true })
			}
		}

		console.log(changes === 0 ? '  Alles aktuell.\n' : `\n  ${changes} Änderung(en)${this.isDryRun ? ' (Testlauf, nichts geschrieben)' : ''}.\n`)
	}

	/** Skills im Paket: Ordner mit SKILL.md, nur mit Präfix "catalisator-". */
	packageSkills() {
		if (!fs.existsSync(SOURCE_DIR)) return []

		return fs
			.readdirSync(SOURCE_DIR, { withFileTypes: true })
			.filter((entry) => entry.isDirectory() && fs.existsSync(path.join(SOURCE_DIR, entry.name, 'SKILL.md')))
			.map((entry) => entry.name)
			.filter((name) => {
				if (name.startsWith(PREFIX)) return true
				console.log(`  ⚠️ Skill "${name}" im Paket ohne Präfix "${PREFIX}" – übersprungen`)
				return false
			})
			.sort()
	}

	/** Bereits im Projekt liegende "catalisator-*"-Einträge. */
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

	/** Inhalts-Hash eines Ordners (relative Pfade + Dateiinhalte, sortiert). */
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
