//////////////////////////////////////////
//                                      //
//                                      //
//                TYPES                 //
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

import ts from 'typescript'
import fs from 'fs/promises'
import path from 'path'

import { YargsCommand } from 'agnostic/helpers'
import { Str, Bool } from 'agnostic/inputs'
import { CreateLogger } from 'agnostic/logger'
const { SAY, YAY, ERR, HUH, HMM } = CreateLogger( import.meta.url )

function BaseDir(pattern) {
	const firstGlobIndex = pattern.search(/[*?]/)
	if (firstGlobIndex === -1) {
		return pattern
	}
	const partBeforeGlob = pattern.substring(0, firstGlobIndex)
	return partBeforeGlob.substring(0, partBeforeGlob.lastIndexOf(path.sep)) || '.'
}

async function SafeCleanDir(targetDir) {
	try {
		const entries = await fs.readdir(targetDir, { withFileTypes: true })

		for (const entry of entries) {
			const fullPath = path.join(targetDir, entry.name)

			if (entry.isDirectory()) {

				await SafeCleanDir(fullPath)
	
				const remaining = await fs.readdir(fullPath)
				if (remaining.length === 0) {
					await fs.rmdir(fullPath)
				}
			} else if (
				entry.name.endsWith('.d.ts') || 
				entry.name.endsWith('.d.ts.map')
			) {
				await fs.unlink(fullPath)
			}
		}
	} catch (err) {
		if (err.code !== 'ENOENT') throw err
	}
}

export const command = new YargsCommand({
	positionals: {
		inputDir: Str( null, { required: true, description: 'input directory of javascript files' }),
		outputDir: Str( null, { required: true, description: 'output directory of d.ts type files'} )
	},
	options: {
		package: Bool( false, { required: false, description: 'package.json to edit with exports'} ),
		files: Bool( false, { required: false, description: 'optionally add files to package.json'} ),
		clean: Bool( false, { required: false, description: 'overwrite and clear outputDir (caution)'} ),
	},
	description: 'javascript types autogenerator'
})

export async function run( yargsData ){

	try {
	
		const inDir = BaseDir(yargsData.inputDir)
		const outDir = BaseDir(yargsData.outputDir)

		const config = {
			compilerOptions: {
				module: 'nodenext',
				moduleResolution: 'nodenext',
				target: 'esnext',
				allowJs: true,
				checkJs: false,
				maxNodeModuleJsDepth: 0,
				declaration: true,
				emitDeclarationOnly: true,
				declarationMap: true,
				inlineSources: true,
				sourceMap: true,
				esModuleInterop: true,
				skipLibCheck: true,
				noEmitOnError: true,
				baseUrl: '.',
				rootDir: inDir,
				declarationDir: outDir,
				types: ['node']
			},
			include: [ 
				path.join( inDir, '/**/*.js' ),
				path.join( inDir, '/**/*.mjs' ),
				path.join( inDir, '/**/*.cjs' )
			],
			exclude: [ 'node_modules', 'types' ]
		}

		if (yargsData.clean) await SafeCleanDir( outDir )

		const parsed = ts.parseJsonConfigFileContent(
			config,
			ts.sys,
			path.dirname('./')
		)

		if (parsed?.errors?.length > 0) {
			for (const err of parsed.errors) {
				ERR(`ERR: ${err.messageText}`)
			}
		} else {
			HUH(`PARSING ${parsed.fileNames.length} FILES`)
			SAY(`INPUT: ${inDir}`, '\n ➔ '+ parsed.fileNames.join('\n ➔ '))
		}

		const program = ts.createProgram({
			rootNames: parsed.fileNames,
			options: parsed.options
		})

		const result = program.emit()

		const diagnostics = {
			declaration: program.getDeclarationDiagnostics(),
			global: program.getGlobalDiagnostics(),
			options: program.getOptionsDiagnostics(),
			semantics: program.getSemanticDiagnostics(),
			syntactic: program.getSyntacticDiagnostics(),
			parsing: program.getConfigFileParsingDiagnostics()
		}

		const messages = ts
			.getPreEmitDiagnostics(program)
			.concat(result.diagnostics)

		messages.forEach(diagnostic => {
			const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
			SAY(`${diagnostic.file.fileName}: ${message}`);
		})

		HUH( `PROCESSED ${program.getNodeCount()} NODES`)
		YAY( `OUTPUT: ${outDir}`)

	} catch(err) {

		SAY('ERR', err)
	}

}