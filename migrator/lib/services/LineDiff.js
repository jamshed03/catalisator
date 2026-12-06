// Minimal unified line diff (LCS-based). Component files are a few hundred lines at most,
// so the O(n·m) table is fine and avoids a runtime dependency.
const CONTEXT = 3

function diffLines(oldText, newText) {
	const a = oldText.split('\n')
	const b = newText.split('\n')
	const n = a.length
	const m = b.length

	const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
	for (let i = n - 1; i >= 0; i--) {
		for (let j = m - 1; j >= 0; j--) {
			lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
		}
	}

	// ops: { type: ' ' | '-' | '+', line, oldNo, newNo }
	const ops = []
	let i = 0
	let j = 0
	while (i < n || j < m) {
		if (i < n && j < m && a[i] === b[j]) {
			ops.push({ type: ' ', line: a[i], oldNo: i++, newNo: j++ })
		} else if (i < n && (j === m || lcs[i + 1][j] >= lcs[i][j + 1])) {
			ops.push({ type: '-', line: a[i], oldNo: i++, newNo: j })
		} else {
			ops.push({ type: '+', line: b[j], oldNo: i, newNo: j++ })
		}
	}

	return ops
}

// Returns '' when both texts are equal, otherwise unified hunks (`@@ -a,b +c,d @@`).
function unified(oldText, newText, oldLabel = 'a', newLabel = 'b') {
	if (oldText === newText) return ''

	const ops = diffLines(oldText, newText)
	const changed = ops.map((op, index) => (op.type === ' ' ? -1 : index)).filter((index) => index >= 0)

	const hunks = []
	for (const index of changed) {
		const start = Math.max(0, index - CONTEXT)
		const end = Math.min(ops.length - 1, index + CONTEXT)
		const last = hunks[hunks.length - 1]
		if (last && start <= last.end + 1) last.end = end
		else hunks.push({ start, end })
	}

	const out = [`--- ${oldLabel}`, `+++ ${newLabel}`]
	for (const { start, end } of hunks) {
		const slice = ops.slice(start, end + 1)
		const oldCount = slice.filter((op) => op.type !== '+').length
		const newCount = slice.filter((op) => op.type !== '-').length
		out.push(`@@ -${slice[0].oldNo + 1},${oldCount} +${slice[0].newNo + 1},${newCount} @@`)
		for (const op of slice) out.push(`${op.type}${op.line}`)
	}

	return out.join('\n') + '\n'
}

module.exports = { unified }
