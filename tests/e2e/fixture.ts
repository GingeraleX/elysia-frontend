import { spawn, type Subprocess } from "bun";
import { createConnection } from "node:net";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A backend for the E2E suite, managed by the suite.
 *
 * Two modes:
 *   - `E2E_BACKEND_URL` set: use that server and prove it answers. Unreachable is
 *     a failure, never a skip — an explicit target that does not respond is a
 *     broken pipeline, not an absent machine.
 *   - unset: boot `backend/src/index.ts` on an ephemeral port and stop it after.
 *
 * The only skip is when the *infrastructure the backend needs* is missing:
 * Postgres and Weaviate are probed over TCP before spawning. A backend that then
 * fails to answer is a failure, because the dependencies it needs were reachable.
 *
 * Reachability is TCP, not HTTP: a database that accepts a connection but is
 * still initialising schema should not be reported as absent, and the readiness
 * poll below waits for the app itself.
 */

const READY_TIMEOUT_MS = 90_000;
const PROBE_TIMEOUT_MS = 1_500;

export interface Fixture {
  status: "ready" | "skipped";
  baseUrl: string;
  reason?: string;
  /** An existing account id, when the database has one, for the refusal case. */
  knownAccountId?: string;
  stop: () => Promise<void>;
}

/**
 * The account id the refusal case names.
 *
 * The probe imports the application's own client, not `@prisma/client`: Prisma 7
 * generates into `backend/generated/prisma`, so the package entry point is an
 * empty stub. Probing through it failed on every machine, which read as "this
 * database has no accounts" and silently skipped the only E2E case that
 * exercises the tenancy refusal.
 *
 * Query logging goes to stdout, so the id is the last non-empty line rather
 * than the whole output.
 */
async function firstAccountId(): Promise<string | undefined> {
  try {
    const probe = Bun.spawnSync({
      cmd: [
        "bun",
        "-e",
        'import prisma from "./src/infrastructure/persistence/prisma"; const u = await prisma.user.findFirst({ select: { id: true } }); console.log(u?.id ?? ""); await prisma.$disconnect();',
      ],
      cwd: backendDir,
      env: { ...process.env, NODE_ENV: "test" },
      timeout: 20_000,
    });
    const lines = probe.stdout
      .toString()
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const id = lines.at(-1) ?? "";
    if (probe.exitCode !== 0) {
      // A probe that cannot reach the client is not a database without
      // accounts: say which one it was instead of skipping quietly.
      console.warn(`[e2e] account probe failed: ${probe.stderr.toString().trim().slice(0, 300)}`);
      return undefined;
    }
    return id.length > 0 ? id : undefined;
  } catch (error) {
    console.warn(
      `[e2e] account probe failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return undefined;
  }
}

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

const repoRoot = join(import.meta.dir, "../../..");
const backendDir = join(repoRoot, "backend");
const envFile = {
  ...parseEnvFile(join(backendDir, ".env")),
  ...parseEnvFile(join(repoRoot, ".env")),
};

/**
 * The encryption key the backend boots with.
 *
 * The backend refuses to boot without one, and the key has to be THE key the
 * developer's own backend uses: the E2E backend talks to the same Weaviate, and
 * a key of its own would encrypt the tenant configs with it — leaving the real
 * backend unable to read them. So the value is read from `backend/.env`, the
 * file Bun loads for the spawned backend, with an exported variable as the
 * override.
 */
const encryptionKey =
  process.env.ENCRYPTION_KEY ?? parseEnvFile(join(backendDir, ".env")).ENCRYPTION_KEY;

const setting = (key: string): string | undefined => process.env[key] ?? envFile[key];

function hostPort(url: string | undefined, fallbackPort: number): { host: string; port: number } {
  if (!url) return { host: "127.0.0.1", port: fallbackPort };
  try {
    const parsed = new URL(url.replace(/^[a-z]+:\/\//i, "http://").replace(/\?.*$/, ""));
    return { host: parsed.hostname, port: Number(parsed.port) || fallbackPort };
  } catch {
    return { host: "127.0.0.1", port: fallbackPort };
  }
}

function tcpReachable(host: string, port: number, timeoutMs = PROBE_TIMEOUT_MS): Promise<boolean> {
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

/** The two dependencies the backend cannot boot without. */
async function missingInfrastructure(): Promise<string[]> {
  const pg = hostPort(setting("DATABASE_URL"), 5432);
  const wv = hostPort(setting("WEAVIATE_URL"), 8080);
  const missing: string[] = [];
  if (!(await tcpReachable(pg.host, pg.port))) missing.push(`Postgres ${pg.host}:${pg.port}`);
  if (!(await tcpReachable(wv.host, wv.port))) missing.push(`Weaviate ${wv.host}:${wv.port}`);
  return missing;
}

async function answers(baseUrl: string, timeoutMs = 1_000): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/api/routes`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForReady(
  baseUrl: string,
  timeoutMs: number,
  isAlive: () => boolean,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await answers(baseUrl)) return;
    if (!isAlive()) throw new Error(`backend exited before answering ${baseUrl}`);
    await Bun.sleep(250);
  }
  throw new Error(`backend did not answer ${baseUrl}/api/routes within ${timeoutMs}ms`);
}

async function freePort(): Promise<number> {
  const probe = Bun.serve({ port: 0, fetch: () => new Response("ok") });
  const port = probe.port ?? 0;
  await probe.stop(true);
  if (!port) throw new Error("could not reserve an ephemeral port");
  return port;
}

const noop = async () => {};

export async function ensureBackend(): Promise<Fixture> {
  const explicit = process.env.E2E_BACKEND_URL;
  if (explicit) {
    // An explicit target is a contract: assert it, do not skip it.
    if (!(await answers(explicit, 2_000))) {
      throw new Error(
        `E2E_BACKEND_URL=${explicit} does not answer /api/routes — the contract suite cannot run against it`,
      );
    }
    return {
      status: "ready",
      baseUrl: explicit,
      knownAccountId: await firstAccountId(),
      stop: noop,
    };
  }

  const missing = await missingInfrastructure();
  if (missing.length > 0) {
    const detail = `infrastructure unreachable (${missing.join(", ")})`;
    // On a developer machine without Docker, skipping is the honest outcome and
    // the reason is printed. On CI it is not: the job provisions both services,
    // so "unreachable" means the provisioning broke, and skipping would turn a
    // broken pipeline into a green one.
    if (process.env.CI === "true") {
      throw new Error(
        `${detail} with CI=true — the quality job provisions Postgres and Weaviate, so this is a broken pipeline, not a missing machine`,
      );
    }
    return {
      status: "skipped",
      baseUrl: "",
      reason: `${detail} — start Docker, or set E2E_BACKEND_URL to an existing backend`,
      stop: noop,
    };
  }

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let exited = false;
  let output = "";
  if (!encryptionKey) {
    throw new Error(
      "ENCRYPTION_KEY is not set — the backend refuses to boot without it. Put one in " +
        "backend/.env (openssl rand -base64 32), or export it for this run. It must be the " +
        "same key the developer's backend uses: the E2E backend writes to the same Weaviate.",
    );
  }
  const child: Subprocess<"ignore", "pipe", "pipe"> = spawn({
    cmd: ["bun", "src/index.ts"],
    cwd: backendDir,
    env: {
      ...process.env,
      PORT: String(port),
      PROCESSING_MODE: "local",
      NODE_ENV: "test",
      ENCRYPTION_KEY: encryptionKey,
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  // Manual reader loops: the frontend tsconfig's lib does not give
  // ReadableStream an async iterator, so `for await` does not typecheck here.
  const pump = async (stream: ReadableStream<Uint8Array>) => {
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      if (value) output += new TextDecoder().decode(value);
    }
  };
  void pump(child.stdout);
  void pump(child.stderr);
  void child.exited.then(() => {
    exited = true;
  });

  try {
    await waitForReady(baseUrl, READY_TIMEOUT_MS, () => !exited);
  } catch (error) {
    child.kill();
    throw new Error(
      `${String((error as Error).message)}\n--- backend output ---\n${output.slice(-2000)}`,
    );
  }

  return {
    status: "ready",
    baseUrl,
    knownAccountId: await firstAccountId(),
    stop: async () => {
      child.kill();
      await child.exited;
    },
  };
}
