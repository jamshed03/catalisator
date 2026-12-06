// `componentsPrefix` names everything Catalisator generates into a project apart from utility classes:
// attributes (data-cat-*), custom properties (--cat-*), events (cat:<component>:<event>), helper classes (cat-*).
// Lowercase only: HTML attribute names are case-insensitive, custom properties are not.
const DEFAULT = 'cat'
const PATTERN = /^[a-z][a-z0-9-]*$/

function resolve(value) {
	if (value === undefined || value === null) return DEFAULT
	if (typeof value === 'string' && PATTERN.test(value)) return value

	console.log(`⚠️ Ungültiges componentsPrefix "${value}" (erlaubt: Kleinbuchstaben, Ziffern, "-"). Nutze "${DEFAULT}".`)
	return DEFAULT
}

module.exports = { DEFAULT, PATTERN, resolve }
