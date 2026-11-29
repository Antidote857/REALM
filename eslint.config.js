
import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),

  {
    files: ['**/*.{js,jsx}'],

    extends: [
      js.configs.recommended,
      reactRefresh.configs.vite,
    ],

    plugins: {
      react,
      'react-hooks': reactHooks,
    },

    rules: {
  ...reactHooks.configs.recommended.rules,
  'react/jsx-uses-vars': 'error',
  'react-refresh/only-export-components': 'off',
},

    languageOptions: {
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
  },

  {
    files: ['src/**/*.{js,jsx}'],

    languageOptions: {
      globals: globals.browser,
    },
  },

  {
    files: ['server/**/*.js'],

    languageOptions: {
      globals: globals.node,
    },
  },
])
