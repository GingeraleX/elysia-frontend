/**
 * Where the backend lives.
 *
 * A fact of the deployment, not of the build. The server reads `API_BASE_URL`
 * when it renders and publishes it to the browser, so one image is correct on
 * the laptop and on the server: unset means the backend is on this origin,
 * which is what nginx and Apache do in front of the app, and set means it is
 * somewhere else, which is what a laptop does with its backend on :3000.
 *
 * The base used to be a build-time constant, and the build could not know where
 * the image would run: the image built for the server carried an empty base,
 * which Eden turned into `https://` — a URL with no host — and every request
 * went to `https://<the first path segment>/…`, which resolves nowhere.
 */

/** The name the base is published under in the page. */
export const API_BASE_GLOBAL = "__ENVIRIA_API_BASE__";

type RuntimeGlobals = typeof globalThis & { __ENVIRIA_API_BASE__?: string };

/** The base every request goes to. Empty means the page's own origin. */
export function apiBase(): string {
  const injected = (globalThis as RuntimeGlobals).__ENVIRIA_API_BASE__;
  if (typeof injected === "string") return injected;
  const configured = process.env.API_BASE_URL;
  return typeof configured === "string" ? configured.trim() : "";
}

/** A request path turned into the URL it is sent to. */
export function resolveApiUrl(path: string): string {
  const base = apiBase();
  if (!base) return path;
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return path;
  const origin = base.replace(/\/+$/, "");
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * The script that publishes the base to the browser.
 *
 * The browser cannot read the server's environment, so the server hands the
 * value over in the document. `<` is escaped so a base can never close the
 * script tag it is written into.
 */
export function apiBaseScript(): string {
  const value = JSON.stringify(apiBase()).replace(/</g, "\\u003c");
  return `window.${API_BASE_GLOBAL}=${value}`;
}
