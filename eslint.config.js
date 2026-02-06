import eslintJs from '@eslint/js'
import importPlugin from 'eslint-plugin-import'
import markdown from 'eslint-plugin-markdown'
import svelte from 'eslint-plugin-svelte'
import svelteParser from 'svelte-eslint-parser'
import globalsPlugin from 'globals'

const rules = {
	'no-unused-vars': ['warn', { 
		'vars': 'all', 
		'args': 'none', // Ignore unused function arguments (common in callbacks)
		'ignoreRestSiblings': true,
		'varsIgnorePattern': '^_'
	}],
	'no-undef': 'error' // Keep this as error so you catch actual typos
}

const settings = {
	'import/resolver': {
                // This resolver is "smart"—it looks for the nearest jsconfig.json 
                // relative to the file being linted!
                typescript: {
                    alwaysTryTypes: true,
                    project: '**/jsconfig.json' 
                },
                node: true
            },
	'import/parsers': {
		espree: ['.js', '.mjs', '.cjs'],
		'svelte-eslint-parser': ['.svelte'],
	}
}

const globals = {
	...globalsPlugin.node,
	...globalsPlugin.browser,
	...globalsPlugin.es2021
}

export default [
	eslintJs.configs.recommended,
	importPlugin.flatConfigs.recommended,

	// --------- JAVASCRIPT ---------

	{
		files: ['**/*.{js,mjs,cjs}'],
		languageOptions: {
			ecmaVersion: 'latest',
			sourceType: 'module',
			globals
		},
		settings,
		rules
	},

	// --------- SVELTE ---------

	{
		files: ['**/*.{svelte,sv}'],
		languageOptions: {
			parser: svelteParser,
			parserOptions: {
				ecmaVersion: 'latest',
				sourceType: 'module',
				extraFileExtensions: ['.sv'],
			},
			globals
		},
		plugins: {
			svelte,
		},
		settings,
		rules
	},

	// --------- MARKDOWN ---------

	...markdown.configs.recommended,
	{
		files: ['**/*.md'],
		plugins: {
			markdown,
		},
		rules: {
			'markdown/fenced-code-language': ['error', {
				required: ['svelte'],
			}],
		}
	},

	// --------- MARKDOWN SVELTE ---------

	{
		files: ['**/*.md/**'],
		languageOptions: {
			parser: svelteParser,
			parserOptions: {
				ecmaVersion: 'latest',
				sourceType: 'module',
			},
			globals
		},
		plugins: {
			svelte,
		},
		settings,
		rules
	}
]
