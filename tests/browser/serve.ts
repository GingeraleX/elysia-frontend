/**
 * The servers the browser suite needs, started as one process.
 *
 * Production build, not dev: the first `next dev` compile of `/[locale]/app`
 * took 281s (7,105 modules), which is longer than any sane gate budget and made
 * the readiness wait look like a hang. `next build` then `next start` pays a
 * one-off, deterministic cost and serves instantly afterwards.
 *
 * Order matters: the mock model and the backend come up first, because Next bakes
 * `NEXT_PUBLIC_API_URL` into the client bundle at build time.
 *
 * If Postgres or Weaviate is missing the suite skips — except under CI=true,
 * where the same condition is a failure, because the job provisions both. The
 * skip is implemented as a placeholder page rather than "no server", so
 * Playwright can still start and report skips per test instead of timing out.
 */

import { spawn } from "bun";
import { createConnection } from "node:net";
import { readFileSync } from "node:fs";

const BACKEND_PORT = Number(process.env.PW_BACKEND_PORT ?? 8391);
const MODEL_PORT = Number(process.env.PW_MODEL_PORT ?? 8392);
// The tenant config stored for the showcase tenant names its own model endpoint
// (127.0.0.1:8190, provider arcanode-local) and the backend prefers it over the
// environment. Rather than rewrite tenant config from a test, answer on that
// address too so the turn can run.
const CONFIGURED_MODEL_PORT = Number(process.env.PW_CONFIGURED_MODEL_PORT ?? 8190);
const APP_PORT = Number(process.env.PW_APP_PORT ?? 3391);

const frontendDir = new URL("../..", import.meta.url).pathname;
const backendDir = new URL("../../../backend", import.meta.url).pathname;

const ANSWER = "The answer comes from the mock model.";

/**
 * A question that asks for a slow answer.
 *
 * A stop can only be met mid-stream, and the mock otherwise writes the whole
 * answer in one tick — faster than a browser can click. The drip is keyed on the
 * question so every other spec keeps its instant answer.
 *
 * Seven pieces at this interval is ~10s, which has to outlast the "connected"
 * toast: it sits bottom-right over the composer for Radix's default 5s and
 * intercepts the press. At 400ms the answer was over before the toast left, so
 * the click found a disabled Send button and retried until the test timed out.
 */
const SLOW_QUESTION = "drip the answer slowly";
const SLOW_PIECE_MS = 1500;

function parseEnvFile(path: string): Record<string, string> {
  try {
    const out: Record<string, string> = {};
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (match) {
        const [, key, value] = match;
        if (key !== undefined && value !== undefined) {
          out[key] = value.replace(/^["']|["']$/g, "");
        }
      }
    }
    return out;
  } catch {
    return {};
  }
}

const envFile = {
  ...parseEnvFile(`${backendDir}/.env`),
  ...parseEnvFile(`${frontendDir}/../.env`),
};
const setting = (key: string): string | undefined => process.env[key] ?? envFile[key];

function hostPort(url: string | undefined, fallback: number): { host: string; port: number } {
  if (!url) return { host: "127.0.0.1", port: fallback };
  try {
    const parsed = new URL(url.replace(/^[a-z]+:\/\//i, "http://").replace(/\?.*$/, ""));
    return { host: parsed.hostname, port: Number(parsed.port) || fallback };
  } catch {
    return { host: "127.0.0.1", port: fallback };
  }
}

function tcpReachable(host: string, port: number, timeoutMs = 1_500): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host, port });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
  });
}

async function missingInfrastructure(): Promise<string[]> {
  const pg = hostPort(setting("DATABASE_URL"), 5432);
  const wv = hostPort(setting("WEAVIATE_URL"), 8080);
  const missing: string[] = [];
  if (!(await tcpReachable(pg.host, pg.port))) missing.push(`Postgres ${pg.host}:${pg.port}`);
  if (!(await tcpReachable(wv.host, wv.port))) missing.push(`Weaviate ${wv.host}:${wv.port}`);
  return missing;
}

async function waitFor(url: string, label: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1_000) });
      // Redirects are a live app, not an absent one.
      if (response.status > 0 && response.status < 500) return;
    } catch {
      /* not up yet */
    }
    await Bun.sleep(500);
  }
  throw new Error(`${label} did not answer ${url} within ${timeoutMs}ms`);
}

/** An OpenAI-compatible endpoint: JSON for the router, SSE for the answer. */
function startMockModel(port: number) {
  return Bun.serve({
    port,
    hostname: "127.0.0.1",
    async fetch(request) {
      const raw = await request.text();
      if (!raw.includes('"stream":true')) {
        return Response.json({
          choices: [
            { message: { content: JSON.stringify({ tool: "text_response", reasoning: "" }) } },
          ],
        });
      }
      const slow = raw.includes(SLOW_QUESTION);
      const encoder = new TextEncoder();
      const body = new ReadableStream({
        async start(controller) {
          for (const piece of ANSWER.split(" ")) {
            // A stopped turn cancels the response, and writing to a closed
            // controller throws — the fixture has to outlive the test.
            if (controller.desiredSize === null) return;
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ choices: [{ delta: { content: `${piece} ` } }] })}\n\n`,
              ),
            );
            if (slow) await Bun.sleep(SLOW_PIECE_MS);
          }
          if (controller.desiredSize === null) return;
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        },
      });
      return new Response(body, { headers: { "content-type": "text/event-stream" } });
    },
  });
}

const missing = await missingInfrastructure();
if (missing.length > 0) {
  const detail = `infrastructure unreachable (${missing.join(", ")})`;
  if (process.env.CI === "true") {
    throw new Error(
      `${detail} with CI=true — the quality job provisions Postgres and Weaviate, so this is a broken pipeline, not a missing machine`,
    );
  }
  console.warn(`[browser] skipped: ${detail} — start Docker, or the browser suite cannot run`);
  // A placeholder app so Playwright starts and skips each test, rather than
  // waiting for a server that will never come.
  Bun.serve({
    port: APP_PORT,
    hostname: "127.0.0.1",
    fetch: () =>
      new Response(
        `<!doctype html><html><body data-e2e-skip="${detail.replace(/"/g, "")}">browser suite skipped</body></html>`,
        { headers: { "content-type": "text/html" } },
      ),
  });
  await new Promise(() => {});
}

const children: Array<{ kill: () => void }> = [];
function shutdown(code = 0): void {
  for (const child of children) child.kill();
  process.exit(code);
}
process.on("SIGTERM", () => shutdown(0));
process.on("SIGINT", () => shutdown(0));

const model = startMockModel(MODEL_PORT);
const configuredModel = startMockModel(CONFIGURED_MODEL_PORT);
children.push({ kill: () => void configuredModel.stop(true) });
const modelUrl = `http://127.0.0.1:${MODEL_PORT}`;
const backendUrl = `http://127.0.0.1:${BACKEND_PORT}`;

const backend = spawn({
  cmd: ["bun", "src/index.ts"],
  cwd: backendDir,
  env: {
    ...process.env,
    PORT: String(BACKEND_PORT),
    PROCESSING_MODE: "local",
    MODEL_API_BASE: modelUrl,
    LOCAL_MODEL_API_BASE: modelUrl,
    LOCAL_BASE_PROVIDER: "openai",
    LOCAL_COMPLEX_PROVIDER: "openai",
    // The owner settings page is only reachable for role OWNER, and the role is
    // granted to allowlisted emails on registration and again on login. Pointing
    // the allowlist at a test address gives the suite a real OWNER session it can
    // create and reuse, instead of depending on (or promoting) the production
    // account that owns the developer's database.
    OWNER_EMAILS: "e2e-owner@enviria.test",
    // CORS is an allow-list now: the suite serves the app from its own port, so
    // that origin has to be named or the browser refuses every API response
    // while curl to the same URL keeps working.
    ALLOWED_ORIGINS: `http://127.0.0.1:${APP_PORT},http://localhost:${APP_PORT}`,
    NO_COLOR: "1",
  },
  stdout: "inherit",
  stderr: "inherit",
});
children.push(backend);
await waitFor(`${backendUrl}/api/routes`, "backend", 120_000);

/**
 * A production environment, explicitly.
 *
 * Playwright's `webServer` injects `NODE_ENV=development` (along with
 * NEXT_PUBLIC_MOCK_MODE and PORT=3001) into the process it starts. A `next build`
 * running under that takes the development code path and dies prerendering
 * `/_error`, `/_not-found` and `/dashboard` with "<Html> should not be imported
 * outside of pages/_document" — the same command from a shell exits 0. Pinning
 * the environment here is the fix, and it is the reason the build lives in this
 * script rather than in `webServer`.
 */
const buildEnv: Record<string, string> = {
  ...(process.env as Record<string, string>),
  NODE_ENV: "production",
  // Both names, because the app has two clients: Eden reads API_URL, while the
  // WebSocket and the branding bootstrap read BACKEND_URL (`app/components/host`).
  // Setting only the first left the socket pointed at localhost:3000, which is
  // why the workspace hung on "Loading Enviria..." with ERR_CONNECTION_REFUSED.
  NEXT_PUBLIC_API_URL: backendUrl,
  NEXT_PUBLIC_BACKEND_URL: backendUrl,
  NEXT_PUBLIC_PROXY_MODE: "false",
  NEXT_PUBLIC_IS_STATIC: "false",
  NEXT_PUBLIC_MOCK_MODE: "false",
  NEXT_TELEMETRY_DISABLED: "1",
};
delete buildEnv.PORT;

/**
 * Skip the build when neither sources nor the baked public env changed.
 *
 * `src/**` MUST be in this list. Since the 0.8.6 restructure every module the
 * bundle reads lives under `src/` and `app/` holds only Next-reserved routing
 * files, so a glob over the old top-level directories reports "nothing
 * changed" after any real edit and the suite silently asserts against a stale
 * bundle — it stays green while testing code that is no longer in the tree.
 * Observed: three deliberate mutations to `src/features/threejs/` were all
 * missed until `src` was added here.
 */
async function needsBuild(): Promise<boolean> {
  const stamp = Bun.file(`${frontendDir}/.next/BUILD_ID`);
  if (!(await stamp.exists())) return true;
  // NEXT_PUBLIC_* is compiled in, so a different backend URL needs a new build
  // even when no file changed.
  const fingerprint = JSON.stringify({
    api: buildEnv.NEXT_PUBLIC_API_URL,
    backend: buildEnv.NEXT_PUBLIC_BACKEND_URL,
    mock: buildEnv.NEXT_PUBLIC_MOCK_MODE,
    proxy: buildEnv.NEXT_PUBLIC_PROXY_MODE,
  });
  const marker = Bun.file(`${frontendDir}/.next/BROWSER_BUILD_ENV`);
  const previous = (await marker.exists()) ? await marker.text() : "";
  if (previous !== fingerprint) return true;
  const builtAt = (await stamp.stat()).mtimeMs;
  const listed = await Array.fromAsync(
    new Bun.Glob("{src,app,lib,components,hooks,public,locales}/**/*").scan({ cwd: frontendDir }),
  );
  const extras = ["package.json", "next.config.js", "tsconfig.json", "postcss.config.mjs"];
  for (const rel of [...listed, ...extras]) {
    const file = Bun.file(`${frontendDir}/${rel}`);
    if (await file.exists()) {
      const stat = await file.stat();
      if (stat && stat.mtimeMs > builtAt) return true;
    }
  }
  return false;
}

// The build runs here rather than in `webServer`, and its output is captured in
// full: Playwright's pipe keeps only the last lines, which is exactly where the
// cause of a prerender failure is not.
if (await needsBuild()) {
  const build = spawn({
    // `--webpack`: Next 16 runs Turbopack by default and refuses a `webpack`
    // config under it, which is where the GLSL shader loaders live. The build
    // scripts pass the same flag for the same reason.
    cmd: ["bunx", "next", "build", "--webpack"],
    cwd: frontendDir,
    env: buildEnv,
    stdout: "pipe",
    stderr: "pipe",
  });
  const captured: string[] = [];
  const pump = async (stream: ReadableStream<Uint8Array>) => {
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      if (value) captured.push(new TextDecoder().decode(value));
    }
  };
  await Promise.all([pump(build.stdout), pump(build.stderr)]);
  const buildCode = await build.exited;
  if (buildCode !== 0) {
    await Bun.write("/tmp/pw-build.log", captured.join(""));
    model.stop(true);
    backend.kill();
    throw new Error(
      `next build failed with exit code ${buildCode}; full log at /tmp/pw-build.log\n${captured.join("").slice(-1500)}`,
    );
  }
  await Bun.write(
    `${frontendDir}/.next/BROWSER_BUILD_ENV`,
    JSON.stringify({
      api: buildEnv.NEXT_PUBLIC_API_URL,
      backend: buildEnv.NEXT_PUBLIC_BACKEND_URL,
      mock: buildEnv.NEXT_PUBLIC_MOCK_MODE,
      proxy: buildEnv.NEXT_PUBLIC_PROXY_MODE,
    }),
  );
  console.log("[browser] next build ok");
} else {
  console.log("[browser] reusing the existing .next build");
}

const next = spawn({
  cmd: ["bunx", "next", "start", "-p", String(APP_PORT)],
  cwd: frontendDir,
  env: { ...buildEnv, PORT: String(APP_PORT) },
  stdout: "inherit",
  stderr: "inherit",
});
children.push(next);
next.exited.then(() => {
  model.stop(true);
  shutdown(1);
});

await waitFor(`http://127.0.0.1:${APP_PORT}/en/app`, "next start", 180_000);
console.log(
  `[browser] ready: app=http://127.0.0.1:${APP_PORT} backend=${backendUrl} model=${modelUrl}`,
);
