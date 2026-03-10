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

  // Force cache bust — bump this string on significant UI changes
  generateBuildId: async () => "build-2026-03-08-elysia-native-ui",
  // Disable experimental features that cause recompile loops
  experimental: {
    optimizePackageImports: [
      '@radix-ui/react-icons',
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-popover',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
    ],
    // REMOVED turbo feature - was causing infinite recompiles
  },
  webpack: (config, { dev, isServer }) => {
    // Add loader for GLSL shader files with glslify
    config.module.rules.push({
      test: /\.(glsl|vs|fs)$/,
      use: ['raw-loader', 'glslify-loader'],
    });

    if (dev && !isServer) {
      // Optimize development build - prevent file watcher from triggering constant recompiles
      config.watchOptions = {
        poll: false,  // ← Disable polling, use native watcher
        aggregateTimeout: 300,
        ignored: ['**/node_modules', '**/.git', '**/.next', '**/.turbo', '**/dist'],
      };

      // Reduce bundle size in development
      config.optimization = {
        ...config.optimization,
        minimize: false,  // ← Don't minimize in dev
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            default: false,
            vendors: false,
            vendor: {
              chunks: 'all',
              test: /node_modules/,
              name: 'vendor',
            },
          },
        },
      };
    }


    return config;
  },
  onDemandEntries: {
    maxInactiveAge: 60 * 1000,  // ← Increased from 25s
    pagesBufferLength: 5,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // Standalone output: produces .next/standalone/ — a self-contained Node.js
  // server with no Next.js CLI or full node_modules needed.
  // Used by the Docker image (frontend/Dockerfile) and build.ps1 -DockerBuild.
  // Safe for dev: `next dev` and `next start` are unaffected.
  output: 'standalone',
};

module.exports = nextConfig;
