import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/vitest.config.ts',
      '**/vite.config.ts',
      'scripts/**',
      'scratch/**',
      'coverage/**',
      'temp-verify-pack/**',
    ],
  },
  {
    files: ['**/*.ts'],
    extends: [eslint.configs.recommended, ...tseslint.configs.strict],
    languageOptions: {
      parserOptions: {
        project: [
          './packages/core/tsconfig.typecheck.json',
          './packages/testing/tsconfig.typecheck.json',
          './packages/mime/tsconfig.typecheck.json',
          './packages/smtp/tsconfig.typecheck.json',
          './packages/mailport/tsconfig.typecheck.json',
          './examples/node/tsconfig.typecheck.json',
          './examples/express/tsconfig.typecheck.json',
          './examples/nextjs/tsconfig.typecheck.json',
          './examples/fastify/tsconfig.typecheck.json',
          './examples/vitest/tsconfig.typecheck.json',
          './examples/large-attachment/tsconfig.typecheck.json',
          './apps/website/tsconfig.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],
      '@typescript-eslint/no-non-null-assertion': 'warn',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
    },
  },
);
