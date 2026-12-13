const TaskScanner = require('../migrator/lib/services/TaskScanner')

describe('TaskScanner', () => {
	let scanner

	beforeEach(() => {
		const mockConfig = { prefix: 'ka', include: [] }
		const mockFileService = {}
		const mockParser = {}

		scanner = new TaskScanner(mockConfig, mockFileService, mockParser)
	})

	test('getCategory() returns "layouts" for layout files', () => {
		const result = scanner.getCategory('/app/components/layout.tsx')
		expect(result).toBe('layouts')
	})

	test('getCategory() returns "pages" for files in /app/', () => {
		const result = scanner.getCategory('/app/dashboard/index.tsx')
		expect(result).toBe('pages')
	})
})
