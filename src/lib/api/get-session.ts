import { api } from "@/lib/eden";
import { authHeaders } from "@/lib/auth-headers";
import { isRecord } from "@/lib/queries/eden";
import { str } from "@/lib/queries/narrow";
import type { SessionProbe } from "@/contexts/auth/session-restoration";

/**
 * "Is the token in this browser still a session?"
 *
 * The workspace used to answer that question with the cache: whatever
 * `localStorage` held was taken as the identity, and the first tenant-scoped
 * read was what found out otherwise. This asks the server instead, before the
 * workspace is shown, and reports the three answers that matter:
 *
 *   valid       — the server confirmed the session and named the account
 *   invalid     — the server refused the token (expired, revoked, unapproved)
 *   unreachable — the server could not be reached, so nothing is known
 *
 * The refusal is a `401` and nothing else. A 404 means the route is not there
 * (a backend older than this frontend), a 5xx means the backend is unwell:
 * neither of them is evidence that the token is dead, so both are reported as
 * "unreachable" and the cached session is kept.
 */

/**
 * How long the probe waits before it gives up on the server.
 *
 * The workspace holds its loading screen while this runs, so an
 * unanswered probe must not hold it forever — the raw client already gives up
 * after ten seconds, and the probe gives up slightly sooner because it runs
 * before anything else.
 */
const PROBE_TIMEOUT_MS = 8000;

/**
 * The account the server reports, or "unreachable" if the answer does not
 * make sense.
 *
 * A 200 whose body carries no account is a server problem, not a dead
 * session: reporting it as "invalid" would sign the user out over a
 * malformed answer.
 */
function decodeIdentity(payload: unknown): SessionProbe {
  if (!isRecord(payload)) return { kind: "unreachable" };
  const user = payload["user"];
  if (!isRecord(user)) return { kind: "unreachable" };

  const id = str(user["id"]);
  if (!id) return { kind: "unreachable" };

  return {
    kind: "valid",
    user: {
      id,
      email: str(user["email"]),
      role: str(user["role"], "MEMBER"),
      // A tenant-less account is a real state (an owner before the first
      // tenant, a user mid-onboarding); it is stored as an empty id rather
      // than as the string "null".
      tenantId: str(user["tenantId"]),
    },
  };
}

/** Rejects when the promise takes longer than the probe is willing to wait. */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("The session probe timed out")), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Ask the server about the stored token.
 *
 * Never throws: a probe that cannot answer is an "unreachable" answer, and
 * the caller decides what to do with it.
 */
export async function getSessionProbe(): Promise<SessionProbe> {
  try {
    const { data, status } = await withTimeout(
      api.auth.session.get({ headers: authHeaders() }),
      PROBE_TIMEOUT_MS,
    );

    if (status === 401) return { kind: "invalid" };
    if (status < 200 || status >= 300) return { kind: "unreachable" };
    return decodeIdentity(data);
  } catch {
    // The network failed, or the probe gave up. Both mean the same thing
    // here: the server did not say the session is dead.
    return { kind: "unreachable" };
  }
}
