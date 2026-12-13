import tseslint from 'typescript-eslint';

export default [
  {ignores:['**/node_modules/**']},
  {
    files:['**/*.{js,mjs,ts}'],
    languageOptions:{parser:tseslint.parser},
    plugins:{'@typescript-eslint':tseslint.plugin},
    rules:{
      'no-debugger':'error', 'no-dupe-keys':'error', 'no-unreachable':'error',
      'no-fallthrough':'error', 'no-constant-binary-expression':'error',
      'no-self-assign':'error', 'no-unsafe-finally':'error',
      '@typescript-eslint/no-unused-vars':['error',{args:'none',caughtErrors:'none'}],
      '@typescript-eslint/no-duplicate-enum-values':'error',
      '@typescript-eslint/no-non-null-asserted-optional-chain':'error'
    }
  }
];
