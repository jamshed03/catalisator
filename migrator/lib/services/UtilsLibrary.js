const fs = require('fs')
const path = require('path')
const postcss = require('postcss')

class UtilsLibrary {
	static build() {
		const utilsDir = path.join(__dirname, '../../../css/utils')
		const catalog = new Map()
		let order = 0

		for (const file of fs.readdirSync(utilsDir).filter((f) => f.endsWith('.css'))) {
			const root = postcss.parse(fs.readFileSync(path.join(utilsDir, file), 'utf8'))
			root.walkRules((rule) => {
				const media = rule.parent.type === 'atrule' && rule.parent.name === 'media' ? rule.parent.params : null
				const decls = rule.nodes.map((n) => `${n.prop}: ${n.value};`).join('\n')

				for (const selector of rule.selectors) {
					const match = selector.match(/^\.([\w-]+)$/)
					if (!match) continue

					const name = match[1]
					if (!catalog.has(name)) catalog.set(name, [])
					catalog.get(name).push({ media, decls, order: order++ })
				}
			})
		}

		return catalog
	}

	// Design tokens from the shipped css/variables.css, without their `--cat-` prefix:
	// [{ name: 'space-md', value: '1rem' }, { name: 'breakpoint-md', value: '48em' }, ...]
	static tokens() {
		const file = path.join(__dirname, '../../../css/variables.css')
		const tokens = []

		postcss.parse(fs.readFileSync(file, 'utf8')).walkDecls((decl) => {
			const match = decl.prop.match(new RegExp(`^--${LIBRARY_PREFIX}-(.+)$`))
			if (match) tokens.push({ name: match[1], value: decl.value })
		})

		return tokens
	}
}

// Prefix of the shipped css/ / scss/ / postcss/ files: utility classes (.cat-*) and custom properties (--cat-*).
// `catalisator utils` rewrites both to the project's `componentsPrefix` in generated output.
const LIBRARY_PREFIX = 'cat'
UtilsLibrary.LIBRARY_PREFIX = LIBRARY_PREFIX

module.exports = UtilsLibrary
