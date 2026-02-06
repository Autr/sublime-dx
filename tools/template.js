//////////////////////////////////////////
//                                      //
//                                      //
//              TEMPLATE                //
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

import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'

import { YargsCommand } from 'agnostic/helpers'
import { Str, Bool } from 'agnostic/inputs'
import { CreateLogger } from 'agnostic/logger'
const { SAY, YAY, ERR, HUH, HMM } = CreateLogger( import.meta.url )

const packages = [
	'Package Control',
	'JSONLint',
	'LSP',
	'LSP-eslint',
	'LSP-json',
	'LSP-svelte',
	'LSP-typescript',
	'Sass',
	'Stylus',
	'Svelte',
	'Swift'
]

const theme = 'Catppuccin color schemes'

const modules = [
	'@eslint/js',
	'eslint-plugin-import',
	'eslint-plugin-markdown',
	'eslint-plugin-svelte',
	'svelte-eslint-parser',
	'globals'
]

const manifest = {

	'eslint.config.js': 'linting and autocomplete magic, including markdown flavours for JS (can be edited to suit preferences for linting)',
	'root.sublime-project': 'contains all sublime specific settings in one place, without user folder spread (NOTE: nodePath is referenced specifically as `~/.nvm/current/bin/node`)',
	// 'svelte.config.js': 'temporarily here to stop LSP-svelte from freaking out (auto-scan cannot be disabled)',
	// '.gitignore': 'keeps template root directory free of subdirectories'
}

let description = `TEMPLATE\n--------\n${Object.keys(manifest).join(' ')}`
description += `\n\nMODULES\n-------\n${modules.join(' ')}`

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const command = new YargsCommand({
	positionals: {
		outputDir: Str( null, { required: true, description: 'directory for template' })
	},
	options: {
		modules: Bool( null, { required: false, description: 'installs npm modules' }),
		packages: Bool( null, { required: false, description: 'installs sublime packages' }),
		theme: Bool( null, { required: false, description: 'installs nice sublime theme' })
	},
	description
})

export async function run( yargsData ){

	try {

		const {outputDir} = yargsData

		// ========= TEMPLATE FILES =========

		HUH(`CREATE:`, outputDir )

		await fs.mkdir(outputDir, { recursive: true })

		for (const [file, description] of Object.entries(manifest)) {

			const source = path.resolve( __dirname, '../', file )
			const dest = path.resolve( outputDir, file )
			try {
				try {
					await fs.access(dest)
					HMM('SKIP:', `${file}`)
					continue
				} catch (err) {
					if (err.code !== 'ENOENT') throw err;
				}
				await fs.copyFile(source, dest)
				SAY(` ➔ `, dest)

			} catch (err) {
				ERR('FILE ERR:', err.message)
			}
		}

		// ========= SUBLIME PACKAGES =========

		const installPackages = []

		if (yargsData.packages) installPackages.push(...packages)
		if (yargsData.theme) installPackages.push(theme)

		if (installPackages.length > 0) {

			HUH(`SUBLIME PKGS:`, '\n ➔ ' + installPackages.join('\n ➔ '))

			try {

				const home = os.homedir()
				let settingsPath
				switch (process.platform) {
					case 'darwin':
						settingsPath = path.join(home, 'Library/Application Support/Sublime Text/Packages/User/Package Control.sublime-settings')
						break
					case 'linux':
						settingsPath = path.join(home, '.config/sublime-text/Packages/User/Package Control.sublime-settings')
						break
					case 'win32':
						settingsPath = path.join(process.env.APPDATA, 'Sublime Text/Packages/User/Package Control.sublime-settings')
						break
					default:
						throw new Error(`unsupported platform: ${process.platform}`)
				}

				const raw = await fs.readFile(settingsPath, 'utf8')
				const settings = JSON.parse(raw)

				const originalCount = settings.installed_packages.length

				installPackages.forEach(pkg => {
					if (!settings.installed_packages.includes(pkg)) {
						settings.installed_packages.push(pkg)
					}
				})

				await fs.writeFile(settingsPath, JSON.stringify(settings, null, 4))
				const added = settings.installed_packages.length - originalCount
				SAY(`ADDED ${added} PACKAGES`)

			} catch(err) {

				ERR('PACKAGES ERR:', err)
			}

		}

		// ========= NPM MODULES =========


		if (yargsData.modules) {

			const NODE = '22'
			const isWin = process.platform === 'win32'
			
			HUH(`MODULES:`, '\n ➔ ' + modules.join('\n ➔ '))
			SAY(`USING V${NODE}`)
			try {


				const targetPath = path.resolve(outputDir)
				await fs.mkdir(targetPath, { recursive: true })

				const pkgPath = path.join(targetPath, 'package.json')

				try {
					await fs.access(pkgPath)
				} catch {
					await fs.writeFile(pkgPath, "{}")
					SAY('INFO', 'Generated package.json to anchor NPM')
				}

				let fullCommand

				if (isWin) {
					fullCommand = `nvm use ${NODE} >nul 2>&1 || nvm install ${NODE} && npm install -D ${modules.join(' ')}`
				} else {
					const nvmSource = `[ -s "$NVM_DIR/nvm.sh" ] && \\. "$NVM_DIR/nvm.sh"`
					fullCommand = `${nvmSource} && (nvm use ${NODE} || nvm install -D ${NODE}) && npm install ${modules.join(' ')}`
				}

				const shell = isWin ? true : '/bin/bash'
				const env = { 
					...process.env, 
					NVM_DIR: isWin ? process.env.NVM_HOME : path.join(os.homedir(), '.nvm'),
					FORCE_COLOR: 'true'
				}

				const child = spawn(fullCommand, {
					cwd: path.resolve(outputDir),
					shell,
					env
				})

				child.stdout.on('data', (data) => {
					const lines = data.toString().trim().split('\n')
					const lastLine = lines[lines.length - 1].substring(0, 80)
					process.stdout.write(`\r\x1b[K ➔ ${lastLine}`)
				})

				let errorOutput = ''

				child.stderr.on('data', (data) => {
					errorOutput += data.toString()
				})

				await new Promise((resolve, reject) => {
					child.on('close', (code) => {
						process.stdout.write('\n')
						if (code === 0) {
							resolve()
						} else {
							reject(new Error(errorOutput || `Process exited with code ${code}`))
						}
					})
				})


			} catch (err) {

				if (err.message.includes('nvm') && (err.message.includes('not found') || err.message.includes('not recognized'))) {
					ERR('NVM NOT FOUND', 'Node Version Manager is required but not installed or in your PATH.')
				} else {
					ERR(`MODULES ERR:`, err.stderr || err.message)
				}
			}
		}

		YAY('FINISHED')


	} catch(err) {

		SAY('ERR', err)
	}

}
