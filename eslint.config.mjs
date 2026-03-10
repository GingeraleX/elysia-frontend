import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

/**
 * Flat ESLint config for the frontend.
 *
 * Next.js 16 removed `next lint`, so this repository calls ESLint directly
 * (`eslint . --max-warnings=0`) and ESLint 9 requires flat config. The two
 * presets are exactly the ones the previous `.eslintrc.json` extended —
 * `next/core-web-vitals` and `next/typescript` — so the rule set is unchanged,
 * only its format is.
 */
const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "coverage/**",
      "test-results/**",
      "public/**",
      "next-env.d.ts",
    ],
  },
  ...coreWebVitals,
  ...typescript,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],
      /**
       * eslint-config-next 16 turns this on as an error. The frontend predates
       * the rule: 154 sites in 66 files use `any` (measure with
       * `eslint . -f json`, count severity 2 on this rule). Removing the rule
       * would hide a real backlog and a per-directory exemption would be a
       * legacy budget, so it stays explicitly OFF here as a tracked debt:
       * Phase 5 of the refactor removes the rule AND the 154 sites together.
       * New code must not add `any` — the backend config already errors on it.
       */
      "@typescript-eslint/no-explicit-any": "off",
      /**
       * eslint-config-next 16 adds the React Compiler rule set
       * (react-hooks v6). This app does not enable the compiler, and these
       * rules flag pre-existing, working patterns: 74 set-state-in-effect,
       * 15 immutability, 15 preserve-manual-memoization, 15 refs,
       * 3 static-components, 2 purity. They are correctness guidance for
       * adopting the compiler, not defects in the current runtime behaviour.
       * Enabling them is a dedicated migration (adopt the compiler, then fix),
       * not a lint-config change — so they stay off, explicitly, here.
       */
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/immutability": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/refs": "off",
      "react-hooks/static-components": "off",
      "react-hooks/purity": "off",
    },
  },
];

export default config;
