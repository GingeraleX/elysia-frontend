/**
 * next.config.js — the dev webpack hook must not hand-install a splitChunks
 * override.
 *
 * A `config.optimization.splitChunks` block used to force every node_modules
 * module into one eagerly bootstrapped "vendor" entry chunk. It killed the
 * client bundle two ways: (1) the /node_modules/ test also captured extracted
 * third-party CSS (e.g. "@xyflow/react/dist/style.css"), webpack emitted it as
 * static/css/vendor.css, and Next bootstraps every file of an entry chunk with
 * <script src="…"> — the browser ran the CSS as JavaScript, died on
 * "Invalid or unexpected token", and every later script was dead; (2) with
 * minimize:false the single vendor bundle grew past 175 MB, hydrating nothing.
 * Symptoms spread to the blob, the tree view and the auth forms at once,
 * which is why the rule is pinned on the config object itself.
 *
 * Next bootstraps its own dev splitting (lazy compilation +
 * optimizePackageImports), so the contract is: whatever optimization Next
 * hands the webpack hook comes back untouched in dev.
 *
 * Asserted on the real config object rather than on a rendered page because
 * it only ever applies to the dev webpack build — the production build passes
 * a different info object and the browser suite builds, not dev-serves.
 */
import { describe, expect, it } from "bun:test";
// next.config.js is CommonJS on purpose (Next loads it with require), so the
// config object arrives through a namespace import.
import nextConfigNamespace from "../next.config.js";

type NextWebpackConfig = {
  module: { rules: unknown[] };
  optimization?: Record<string, unknown>;
  watchOptions?: Record<string, unknown>;
};

const webpackHook = (
  nextConfigNamespace as unknown as {
    webpack: (
      config: NextWebpackConfig,
      info: { dev: boolean; isServer: boolean },
    ) => NextWebpackConfig;
  }
).webpack;

/**
 * Run the hook the way Next does in dev for the client bundle, handing it a
 * config whose `optimization` is a sentinel object: if the hook replaces or
 * deep-writes that object, the reference/shape assertions fire.
 */
function runDevClient(): { config: NextWebpackConfig; nextOptimization: Record<string, unknown> } {
  const nextOptimization = { splitChunks: { strategy: "next-default" } };
  const config: NextWebpackConfig = {
    module: { rules: [] },
    optimization: nextOptimization,
  };
  return {
    config: webpackHook(structuredCloneSafe(config), { dev: true, isServer: false }),
    nextOptimization,
  };
}

/** structuredClone cannot carry our plain object graph everywhere; a shallow
 *  copy is enough because the hook only touches top-level keys. */
function structuredCloneSafe(config: NextWebpackConfig): NextWebpackConfig {
  return { ...config, module: { ...config.module, rules: [...config.module.rules] } };
}

describe("next.config webpack dev hook", () => {
  it("leaves Next's own optimization settings untouched in the dev client build", () => {
    const { config, nextOptimization } = runDevClient();
    expect(config.optimization).toBe(nextOptimization);
    expect((config.optimization as Record<string, unknown>).splitChunks).toEqual({
      strategy: "next-default",
    });
  });

  it("still installs the GLSL loader rule the shaders need", () => {
    const { config } = runDevClient();
    const glsl = config.module.rules.find(
      (rule) =>
        (rule as { test?: RegExp }).test instanceof RegExp &&
        (rule as { test: RegExp }).test.test("noise.fs"),
    );
    expect(glsl).toBeDefined();
  });

  it("keeps the production build path free of the dev watch overrides", () => {
    const out = webpackHook({ module: { rules: [] } }, { dev: false, isServer: false });
    expect(out.watchOptions).toBeUndefined();
    expect(out.optimization).toBeUndefined();
  });
});
