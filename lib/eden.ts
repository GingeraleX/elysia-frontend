import { treaty } from "@elysiajs/eden";
import type { App } from "../../backend/src/app";
import { host as defaultHost } from "@/app/components/host";

/**
 * Eden client — the backend's route tree as a typed API.
 *
 * The type comes straight from `createApp()`, so a renamed route or a changed
 * body is a compile error here rather than a runtime 404. Only the `/api`
 * group is typed through Eden; streaming stays on the WebSocket.
 */
const IS_PROXY_MODE = process.env.NEXT_PUBLIC_PROXY_MODE === "true";

export function backendBaseUrl(): string {
  if (IS_PROXY_MODE) return "";
  return (
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    defaultHost ||
    "http://localhost:3000"
  );
}

export const api = treaty<App>(backendBaseUrl(), {
  fetch: {
    credentials: "include",
  },
});

export type EdenApi = typeof api;
