/**
 * request-deadline.test.ts — the budget a REST request runs under.
 *
 * Eden had no deadline at all, so a backend that accepted a connection and then
 * said nothing left every panel spinning forever. The tenant's `client_timeout`
 * is the number that bounds it, and it arrives with the config — after the Eden
 * client has already been built. Hence a store the client reads per request
 * rather than a value captured once at module load.
 */
import { afterEach, describe, expect, it } from "bun:test";
import { TIMEOUT_BOUNDS } from "@enviria/contracts";
import { EMPTY_FRONTEND_CONFIG } from "@/lib/queries/config";
import { readSource, withoutComments } from "../../../tests/support/source-scan";
import { peekRequestDeadline, setRequestDeadline } from "./request-deadline";

const DEFAULT = EMPTY_FRONTEND_CONFIG.client_timeout;

afterEach(() => {
  setRequestDeadline(undefined);
});

describe("the request deadline", () => {
  it("starts at the declared default, before any config has been read", () => {
    expect(peekRequestDeadline()).toBe(DEFAULT);
  });

  it("adopts the budget the tenant saved", () => {
    setRequestDeadline(45_000);
    expect(peekRequestDeadline()).toBe(45_000);
  });

  it("accepts both ends of the range the backend accepts", () => {
    for (const ms of [
      TIMEOUT_BOUNDS.client_timeout.minimum,
      TIMEOUT_BOUNDS.client_timeout.maximum,
    ]) {
      setRequestDeadline(ms);
      expect(peekRequestDeadline()).toBe(ms);
    }
  });

  it("falls back for a seconds-scale value stored before the unit was settled", () => {
    // A row written when the field meant seconds holds `3`. Honouring it would
    // cut every read after three milliseconds — worse than having no deadline.
    setRequestDeadline(3);
    expect(peekRequestDeadline()).toBe(DEFAULT);
  });

  it("falls back for a budget past the ceiling", () => {
    setRequestDeadline(TIMEOUT_BOUNDS.client_timeout.maximum + 1);
    expect(peekRequestDeadline()).toBe(DEFAULT);
  });

  it("falls back when no config is loaded — guest mode, or signed out", () => {
    setRequestDeadline(45_000);
    setRequestDeadline(undefined);
    expect(peekRequestDeadline()).toBe(DEFAULT);
    setRequestDeadline(45_000);
    setRequestDeadline(null);
    expect(peekRequestDeadline()).toBe(DEFAULT);
  });
});
describe("the loaded config as the budget's publisher", () => {
  /* A scan rather than a render: the publisher is an effect in a hook, and this
   * package has no DOM to run effects in. What the scan guards is the defect
   * this store exists to fix — a setting that is writable and inert because
   * nothing publishes it. */
  const hook = withoutComments(readSource("src/contexts/session/use-config-actions.ts"));

  it("publishes the budget the config carries", () => {
    expect(hook).toContain("setRequestDeadline(userConfig?.frontend?.client_timeout)");
  });

  it("republishes whenever that budget changes", () => {
    expect(hook).toContain("[userConfig?.frontend?.client_timeout, applyRequestDeadline]");
  });
});
