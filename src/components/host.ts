"use client";

/**
 * Backend connectivity.
 *
 * The base is a fact of the deployment, not of the build: the server publishes
 * it in the document (`@/lib/api-base`), and the browser adds it to every
 * request. Unset means the backend is on this origin, which is what nginx and
 * Apache do in front of the app — so one image is right on the laptop and on
 * the server.
 *
 * STATIC MODE (NEXT_PUBLIC_IS_STATIC=true)         ← legacy static export
 *   Assets are published under "/static/", and the backend is addressed the
 *   same way it is everywhere else.
 */

import { apiBase } from "@/lib/api-base";

/**
 * The modes are read when they are used, not when this module is loaded.
 *
 * The websocket rule below is the only place in the application that knows how
 * a socket URL is put together, and a rule that cannot be exercised is a rule
 * nobody can check: the test for it has to be able to say "this deployment"
 * and get an answer.
 */
const isStaticMode = (): boolean => process.env.NEXT_PUBLIC_IS_STATIC === "true";

export const publicPath = !isStaticMode() ? "/" : "/static/";

/** An origin, without the path the address may carry. */
function originOf(address: string): string {
  try {
    const parsed = new URL(address);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return address;
  }
}

/**
 * Where a socket connects to in this deployment.
 *
 * The deployment's own backend when it names one, and the page's own origin
 * when it does not — the browser's address, so the same image works behind
 * cloudflared, a .local name or a direct IP.
 */
function socketOrigin(): string {
  const base = apiBase();
  if (base) return originOf(base);
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.host}`;
  }
  // The server renders the page before there is a window, and no socket is
  // opened from there — the relative path is the honest answer.
  return "";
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
