/**
 * How long a REST request may take, from the tenant's saved budget.
 *
 * The number lives here rather than in the Eden client because the client is
 * built once, at module load — before any config has been read. A value
 * captured then would be the default for the whole session, and the setting
 * would look writable and change nothing.
 *
 * In memory only: the budget is already persisted as part of the tenant's
 * config, and a second copy in storage is a second thing to disagree.
 */
import { TIMEOUT_BOUNDS } from "@enviria/contracts";
import { EMPTY_FRONTEND_CONFIG } from "@/lib/queries/config";

const DEFAULT_MS = EMPTY_FRONTEND_CONFIG.client_timeout;

let deadlineMs = DEFAULT_MS;

/**
 * Publish the loaded config's budget. Called with nothing when there is no
 * config — guest mode, or a signed-out workspace.
 *
 * A value outside the range the backend accepts falls back rather than being
 * honoured: a row written when this field counted seconds holds `3`, and
 * three milliseconds would cut every read. The backend's write schema now
 * refuses such a value, so only older rows can carry one.
 */
export function setRequestDeadline(ms: number | null | undefined): void {
  const { minimum, maximum } = TIMEOUT_BOUNDS.client_timeout;
  deadlineMs = typeof ms === "number" && ms >= minimum && ms <= maximum ? ms : DEFAULT_MS;
}

/** The budget the next request runs under. */
export function peekRequestDeadline(): number {
  return deadlineMs;
}
