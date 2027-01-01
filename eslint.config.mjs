import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      // Default ignores of eslint-config-next:
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      // Artefactos generados por nosotros (build de despliegue):
      "deploy-dist/**",
      // Test files:
      "**/*.test.ts",
      "**/*.test.tsx",
      "src/test/**",
      "vitest.config.ts",
      // Generated SW files:
      "public/sw.js",
      "public/workbox-*.js",
    ],
  },
  {
    rules: {
      // Permitir variables con prefijo _ (convención para variables intencionalmente no usadas)
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
];

export default config;
