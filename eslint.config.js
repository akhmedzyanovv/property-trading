// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const importX = require('eslint-plugin-import-x');

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
  // 1) Layer-to-layer boundary (inward only)
  {
    files: ['src/**/*.ts'],
    plugins: { 'import-x': importX },
    settings: { 'import-x/resolver': { typescript: { alwaysTryTypes: true } } },
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          zones: [
            { target: './src/domain', from: './src/application' },
            { target: './src/domain', from: './src/infrastructure' },
            { target: './src/domain', from: './src/app' },
            { target: './src/application', from: './src/infrastructure' },
            { target: './src/application', from: './src/app' },
            { target: './src/infrastructure', from: './src/app' },
            // Presentation → Infrastructure boundary (adr-0002): app code may
            // not import concrete adapters directly; the composition root
            // ./src/app/app.config.ts is the one allowed wiring point.
            {
              target: './src/app/**/!(app.config).ts',
              from: './src/infrastructure',
              message:
                'Presentation components must depend on ports (injection tokens), not on concrete Infrastructure; wire adapters in ./src/app/app.config.ts (adr-0002, composition root).',
            },
          ],
        },
      ],
    },
  },
  // 2) Framework-freeness of the engine side (NFR-2, adr-0002)
  {
    files: ['src/domain/**/*.ts', 'src/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@angular/**', 'rxjs', 'rxjs/**', 'trystero', 'trystero/**'],
              message: 'Domain/Application must be framework-free (NFR-2, adr-0002).',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window' },
        { name: 'document' },
        { name: 'localStorage' },
        { name: 'sessionStorage' },
        { name: 'setTimeout' },
        { name: 'setInterval' },
        { name: 'fetch' },
      ],
    },
  },
]);
