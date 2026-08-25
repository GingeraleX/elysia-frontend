import { treaty } from "@elysiajs/eden";
import type { App } from "../../../backend/src/app";
import {
  discardSessionAndGoToLogin,
  requestPath,
  shouldDiscardSession,
} from "@/lib/session/unauthorized";
import { peekRequestDeadline } from "@/lib/session/request-deadline";
import { getAuthToken } from "@/lib/auth";
import { localizedMessage } from "@/contexts/localization-context";
import { documentLocale } from "@/lib/i18n/paths";
import { resolveApiUrl } from "@/lib/api-base";

/**
 * Eden client — the backend's route tree as a typed API.
 *
 * The type comes straight from `createApp()`, so a renamed route or a changed
 * body is a compile error here rather than a runtime 404. Only the `/api`
 * group is typed through Eden; streaming stays on the WebSocket.
 *
 * The client addresses the backend with a relative path, and the base is added
 * when the request is made: where the backend is is a fact of the deployment,
 * and the deployment is not known when this module is loaded.
 */

/**
 * The answer for a request that outran the tenant's budget.
 *
 * The 504 the server never sent, with a reason in the reader's language. Eden
 * does not catch a rejected fetch, so a thrown timeout would take down every
 * caller that only branches on `error` — and there are around forty of them.
 * Synthesising the response keeps the deadline on the one path they all read.
 */
function deadlineResponse(): Response {
  const message =
    localizedMessage(documentLocale(), "errors.requestTimedOut") ?? "Request timed out.";
  return new Response(JSON.stringify({ error: message }), {
    status: 504,
    headers: { "content-type": "application/json" },
  });
}

/**
 * The `fetcher` Eden calls instead of the global `fetch`.
 *
 * It is the global `fetch` with the credential, the 401 policy and the tenant's
 * request deadline wrapped around it. Bun's `fetch` carries a `preconnect` helper on the function
 * object and Eden types the option as `typeof fetch`, so the helper is copied
 * over: the client has to be the same shape the runtime expects, in the browser
 * as much as in the test runner.
 *
 * The deadline is read per request, and composed with any signal the caller
 * brought rather than replacing it — a caller that cancels its own request must
 * still be able to, and its cancellation must not be reported as a timeout.
 *
 * The credential is attached here too. The backend derives tenancy from a
 * verified bearer token, never from the `:user_id` in a path, so a request that
 * arrives without one is a guest naming an account it cannot claim. Leaving that
 * header to each call site meant most of them forgot it. An explicit
 * `Authorization` from the caller still wins, and a guest has no token to send.
 */
export const edenFetcher: typeof fetch = Object.assign(
  (input: RequestInfo | URL, init?: RequestInit) => {
    const deadline = AbortSignal.timeout(peekRequestDeadline());
    const signal = init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline;
    const headers = new Headers(init?.headers);
    const token = getAuthToken();
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    // The client builds a relative path; the base of this deployment is added
    // here, at request time, because the deployment is not known when the
    // client is created.
    const target = typeof input === "string" ? resolveApiUrl(input) : input;
    return fetch(target, { ...init, headers, signal })
      .then((response) => {
        if (shouldDiscardSession(requestPath(input), response.status)) {
          discardSessionAndGoToLogin();
        }
        return response;
      })
      .catch((error: unknown) => {
        if (deadline.aborted) return deadlineResponse();
        throw error;
      });
  },
  { preconnect: fetch.preconnect },
);

/**
 * The client.
 *
 * The base is kept exactly as the deployment gives it — empty, so every path
 * stays relative to the page's own origin. Eden normalises a base that carries
 * no scheme: given one, it invents an origin for it, and an empty base
 * becomes `https://`, a URL with no host. Every path then resolves against it
 * as if its first segment were a host, so `/auth/session` is fetched from
 * `https://auth/session`, which does not resolve, and the workspace reads
 * nothing at all.
 */
export const api = treaty<App>("", {
  keepDomain: true,
  fetch: {
    credentials: "include",
  },
  /**
   * The 401 policy, applied to every call this client makes.
   *
   * Eden had no answer for a refused request, so a token that expired while
   * the workspace was open left a signed-in-looking app whose every read was
   * refused. The raw `fetch` client did have an answer, but nothing in the
   * workspace reads through it — so the policy lived where it could not fire.
   * Both clients now come through `@/lib/session/unauthorized`.
   */
  fetcher: edenFetcher,
});

export type EdenApi = typeof api;
