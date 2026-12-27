import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

const config = [
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'coverage/**',
      'out/**',
      'next-env.d.ts',
      'playwright-report/**',
      'test-results/**'
    ]
  },
  ...nextVitals,
  ...nextTypescript,
  {
    // CommonJS and mongosh scripts, where require() is the module syntax.
    files: ['**/*.cjs', 'deploy/**/*.js'],
    rules: { '@typescript-eslint/no-require-imports': 'off' }
  }
];

export default config;
