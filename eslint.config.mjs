import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'types/database.ts', 'public/sw.js'] },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // Efeitos que leem localStorage/matchMedia após a hidratação são intencionais (evitam divergência SSR).
      'react-hooks/set-state-in-effect': 'off',
    },
  },
];
export default config;
