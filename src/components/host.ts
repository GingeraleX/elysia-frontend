"use client";

/**
 * Backend connectivity — three modes:
 *
 * PROXY_MODE  (NEXT_PUBLIC_PROXY_MODE=true)       ← Docker/nginx deploy
 *   HTTP API calls → "" (same-origin, nginx routes to backend:3000)
 *   WebSocket      → ws(s)://window.location.host/ws/
 *   Works with cloudflared, .local, direct IP — no URL baked in.
 *
 * DIRECT MODE (NEXT_PUBLIC_BACKEND_URL=http://...) ← local dev / run.sh
 *   Both HTTP and WS use the explicit configured URL.
 *
 * STATIC MODE (NEXT_PUBLIC_IS_STATIC=true)         ← legacy static export
 *   HTTP → "" (same-origin), WS → window.location.host
 */

/**
 * The modes are read when they are used, not when this module is loaded.
 *
 * The websocket rule below is the only place in the application that knows how
 * a socket URL is put together, and a rule that cannot be exercised is a rule
 * nobody can check: the test for it has to be able to say "this deployment"
 * and get an answer.
 */
const isProxyMode = (): boolean => process.env.NEXT_PUBLIC_PROXY_MODE === "true";

const isStaticMode = (): boolean => process.env.NEXT_PUBLIC_IS_STATIC === "true";

/** The backend this application talks to, when it talks to one directly. */
const backendUrl = (): string => {
  const configured = process.env.NEXT_PUBLIC_BACKEND_URL;
  if (configured && configured !== "") return configured;
  return "http://localhost:3000"; // dev fallback
};

/** That backend's origin, without the path the URL may carry. */
const backendOrigin = (): string => {
  const url = backendUrl();
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return url;
  }
};

// `host` is prepended to every API fetch call.
// In proxy mode it is "" so calls become relative paths that nginx routes.
export const host = isProxyMode() ? "" : !isStaticMode() ? backendUrl() : "";

export const publicPath = !isStaticMode() ? "/" : "/static/";

/**
 * Where a socket connects to in this deployment.
 *
 * Proxy and static mode: the browser's own location, so the same image works
 * behind cloudflared, a .local name or a direct IP. Direct mode: the
 * configured backend.
 */
function socketOrigin(): string {
  if (!isProxyMode() && !isStaticMode()) return backendOrigin();
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.host}`;
  }
  return backendOrigin();
}

/**
 * The websocket URL for a backend route.
 *
 * One rule for every socket in the application: the chat asks for "query", the
 * import page asks for "process_collection". They used to build their own URL
 * from two different bases — the chat from the browser's location, the import
 * from the API host — and in proxy mode the API host is empty, so the import
 * socket was opened with the relative URL "/ws/process_collection", which the
 * browser refuses.
 *
 * `http` → `ws` and `https` → `wss` fall out of the same replacement, which is
 * why it is one rule rather than a branch.
 */
export function websocketUrl(route: string): string {
  return `${socketOrigin().replace(/^http/, "ws")}/ws/${route}`;
}
