/** @type {import('next').NextConfig} */
// next.config.js is loaded as CommonJS by Next, so `require` is the only import
// form available here — the ESM-friendly alternative is renaming the file.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require("path");

const nextConfig = {
  // TypeScript sources of the shared contract package are compiled by Next.
  transpilePackages: ["@enviria/contracts"],

  // Dependencies are hoisted to the workspace root, so the standalone output
  // has to trace from there; without this Next warns that it found files
  // outside the app directory and may leave them out of the image.
  outputFileTracingRoot: path.join(__dirname, ".."),

  // Next 16 runs Turbopack by default and rejects a `webpack` config there.
  // The GLSL pipeline below needs the webpack loader chain (raw-loader +
  // glslify-loader; the shaders use #pragma includes), so the scripts pass
  // --webpack explicitly. Moving to Turbopack needs its `rules` equivalent and
  // a visual check of every shader surface — tracked as a follow-up.

  // Force cache bust — bump this string on significant UI changes.
  // The blob shader rewrite (analytic-normal gradient path + linear→sRGB
  // output round-trip) is exactly such a change: with a static id the browser
  // keeps the previously compiled `.glsl` module and the surface never updates.
  generateBuildId: async () => "build-2026-11-08-unified-loading-empty-workspace",
  // Disable experimental features that cause recompile loops
  experimental: {
    optimizePackageImports: [
      "@radix-ui/react-icons",
      "lucide-react",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
      "@radix-ui/react-tabs",
    ],
    // REMOVED turbo feature - was causing infinite recompiles
  },
  webpack: (config, { dev, isServer }) => {
    // Add loader for GLSL shader files with glslify
    config.module.rules.push({
      test: /\.(glsl|vs|fs)$/,
      use: ["raw-loader", "glslify-loader"],
    });

    if (dev && !isServer) {
      // Optimize development build - prevent file watcher from triggering constant recompiles
      config.watchOptions = {
        poll: false, // ← Disable polling, use native watcher
        aggregateTimeout: 300,
        ignored: ["**/node_modules", "**/.git", "**/.next", "**/.turbo", "**/dist"],
      };

      // No `config.optimization` override here, on purpose. A hand-written
      // splitChunks block used to force every node_modules module into one
      // eagerly bootstrapped "vendor" entry chunk. Two ways that died: (1) the
      // /node_modules/ test also captured extracted third-party CSS (e.g.
      // "@xyflow/react/dist/style.css" imported from src/), webpack emitted it
      // as static/css/vendor.css, and Next bootstraps every file of an entry
      // chunk with <script src="…"> — the browser ran the CSS as JavaScript,
      // died on "Invalid or unexpected token" and every later script was
      // dead; (2) with minimize:false the one vendor bundle grew past 175 MB,
      // hydrating nothing and freezing every dynamic import. Next's own dev
      // splitting (lazy compilation + optimizePackageImports) is the
      // maintained answer for both size and script-bootstrap order.
    }

    return config;
  },
  onDemandEntries: {
    maxInactiveAge: 60 * 1000, // ← Increased from 25s
    pagesBufferLength: 5,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  // Standalone output: produces .next/standalone/ — a self-contained Node.js
  // server with no Next.js CLI or full node_modules needed.
  // Used by the Docker image (frontend/Dockerfile) and build.sh --export.
  // Safe for dev: `next dev` and `next start` are unaffected.
  output: "standalone",
};

module.exports = nextConfig;
