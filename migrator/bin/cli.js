#!/usr/bin/env node

const args = process.argv.slice(2)

if (args[0] === 'utils') {
	const UtilsCommand = require('../lib/commands/UtilsCommand')
	new UtilsCommand().execute()
} else if (args[0] === 'mixins') {
	const MixinsCommand = require('../lib/commands/MixinsCommand')
	new MixinsCommand().execute()
} else if (args[0] === 'add') {
	const AddCommand = require('../lib/commands/AddCommand')
	new AddCommand().execute()
} else if (args[0] === 'boost') {
	const BoostCommand = require('../lib/commands/BoostCommand')
	new BoostCommand().execute()
} else {
	const MigrateCommand = require('../lib/commands/MigrateCommand')
	let command
	try {
		command = new MigrateCommand()
	} catch (err) {
		console.error(`\n❌ ${err.message}\n`)
		process.exit(1)
	}
	command.execute()
}
