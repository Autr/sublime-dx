//////////////////////////////////////////
//                                      //
//                                      //
//                 CLI                  //
//                                      //
//                                      //
//////////////////////////////////////////

/*

CLI tool for generating a folder of d.ts types
➔ run with arguments <inputDir> <outputDir>
optionally add --package package.json argument
➔ this will add exports linked to any index.js
optionally add --files to also set package files

*/

import { YargsCLI } from 'agnostic/helpers'
import { CreateLogger } from 'agnostic/logger'
const { SAY, YAY, ERR } = CreateLogger( import.meta.url )

import * as types from './types.js'
import * as template from './template.js'
import * as exts from './exts.js'

const cli = new YargsCLI({
	commands: {
		types: types.command,
		template: template.command,
		exts: exts.command
	},
	version: '0.0.1',
	description: 'developer experience tools for Sublime Text workflows'
})

cli.run( async (cmdKey, cmdData) => {

	if (cmdKey == 'types') {
		await types.run(cmdData)
	} else if (cmdKey == 'template') {
		await template.run(cmdData)
	} else if (cmdKey == 'exts') {
		await exts.run(cmdData)
	}

})