import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

/**
 * Flat ESLint config for the frontend.
 *
 * Next.js 16 removed `next lint`, so this repository calls ESLint directly
 * (`eslint . --max-warnings=0`). ESLint 10 is flat-config only — the legacy
 * `.eslintrc` format is gone — and the two presets below are exactly the ones
 * the previous `.eslintrc.json` extended (`next/core-web-vitals` and
 * `next/typescript`), so the rule set is unchanged, only its format is.
 * The version tracks the root workspace (`^10.14.0`); eslint-config-next 16
 * accepts `>=9.0.0`, so one ESLint major runs across both workspaces.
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
       * On, not off. This was `off` with a note counting 154 sites in 66 files as
       * tracked debt; those are now fixed, and the rule is the guard that keeps
       * them fixed. The one exemption is the display samples, above.
       */
      "@typescript-eslint/no-explicit-any": "error",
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
  {
    /**
     * Display samples, exempted by name rather than by directory.
     *
     * These thirteen modules are hand-authored example payloads that the display
     * gallery renders; they were written to look like the raw records a display
     * receives, and they do not satisfy the discriminated `ResultPayload` union
     * (their `objects` arrays are sample data, not the payload shapes). Typing them
     * means rewriting the samples against the union, which is fixture work, not
     * production typing — so the `any` stays here, explicitly, and nowhere else.
     */
    files: ["src/domain/display/*-example.ts", "src/domain/display/initial-response.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
];

export default config;
