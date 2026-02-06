//////////////////////////////////////////
//                                      //
//                                      //
//                EXTS                  //
//                                      //
//                                      //
//////////////////////////////////////////


import { execSync } from 'node:child_process'
import os from 'node:os'

import { YargsCommand } from 'agnostic/helpers'
import { Str, Bool } from 'agnostic/inputs'
import { CreateLogger } from 'agnostic/logger'
const { SAY, YAY, ERR, HUH, HMM } = CreateLogger( import.meta.url )

const macOS = ['public.plain-text', 'public.data', 'public.source-code']

const categories = {
    'Javascript': 'js mjs cjs ts mts cts jsx tsx json',
    'Compiled': 'h c cpp mm objc mk gypi swift',
    'Backend': 'cs php rb go py',
    'Frontend': 'svelte styl stylus sass scss css vue',
    'Configs': 'yaml yml toml xml conf ini env',
    'Misc': 'md markdown txt sh csv'
}

const description = 'Associates following filetypes to Sublime:\n\n' + Object.keys(categories).map( key => {
    return `${(key+':').padEnd(16)} ${categories[key]}`
}).join('\n') + `\n${'MacOS:'.padEnd(16)} ${macOS.join(' ')}`

function CommandExists(cmd) {
    try {
        const checkCmd = os.platform() === 'win32' ? `where ${cmd}` : `command -v ${cmd}`
        execSync(checkCmd, { stdio: 'ignore' })
        return true
    } catch {
        return false
    }
}

export const command = new YargsCommand({
    positionals: {
    },
    options: {
        mac: Bool( null, { required: false, description: `links macOS ${macOS.join(' ')}` })
    },
    description
})


export async function run( yargsData ) {
    const platform = os.platform()
    let bundleId = 'com.sublimetext.4'

    try {

        if (platform === 'darwin') {

            if (!CommandExists('duti')) {
                HMM("duti not found, attempting to install via Homebrew...")
                try {
                    execSync('brew install duti', { stdio: 'inherit' })
                } catch (e) {
                    ERR("could not install duti, please try manually: 'brew install duti'")
                }
            }
            
            try {
                const getBundleId = `osascript -e 'id of app "Sublime Text"'`
                bundleId = execSync(getBundleId).toString().trim()
            } catch (err) {
                ERR('ERR:', err)
            }
        } else if (platform === 'linux' && !CommandExists('xdg-mime')) {
            throw new Error("'xdg-utils' is missing. Please install it using your package manager (e.g., sudo apt install xdg-utils).")
        }

        HMM(`TARGET: ${platform === 'darwin' ? bundleId : 'Sublime Text'}`)


        for (let [category, exts] of Object.entries(categories)) {
            HUH(`➔ ${category}`)
            exts = exts.split(' ')
            for (const ext of exts) {
                try {
                    if (platform === 'darwin') {
                        execSync(`duti -s ${bundleId} .${ext} all`)
                    } else if (platform === 'win32') {
                        execSync(`assoc .${ext}=SublimeText.File`, { stdio: 'ignore' })
                    } else if (platform === 'linux') {
                        execSync(`xdg-mime default sublime_text.desktop .${ext}`, { stdio: 'ignore' })
                    }
                } catch (err) {
                    ERR(`ERR: ${ext}`, err)
                }
            }
        }

        if (platform === 'darwin' && yargsData.mac) {
            macOS.forEach(uti => {
                execSync(`duti -s ${bundleId} ${uti} all`)
            })
            HUH(`➔ MacOS (--mac)`)
        }

        if (platform === 'darwin') {
            SAY('RESTARTING FINDER')
            execSync('killall Finder')
        }
        
        YAY('FINISHED')

    } catch (err) {
        ERR('ERR:', err.message)
    }
}
