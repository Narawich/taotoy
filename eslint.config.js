import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'dist/**',
      'dist-*/**',
      'node_modules/**',
      'supabase/functions/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        supabase: 'readonly',
        claude: 'readonly',
        __SUPABASE_URL__: 'readonly',
        __SUPABASE_ANON_KEY__: 'readonly',
        __MAPTILER_KEY__: 'readonly',
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-undef': 'error',
      'no-import-assign': 'error',
      'no-unused-vars': 'off',
      'no-empty': 'off',
      'no-cond-assign': 'off',
      'no-useless-escape': 'off',
      'no-sequences': 'off',
      'no-useless-assignment': 'off',
    },
  },
  {
    files: ['tests/**/*.js', 'api/**/*.js', '*.config.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-undef': 'error' },
  },
];
