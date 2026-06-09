"use client";

/**
 * The barrel at the address every consumer already imports from.
 *
 * The provider used to be 661 lines here; it is now assembled from
 * `./session/{context,provider,use-session-identity,use-sidebar-mode,
 * use-config-actions,resolve-user-id,derive-mode}`. Keeping the old
 * path as a re-export means the eight `useContext(SessionContext)`
 * call sites and every `import { SessionProvider } from
 * "@/contexts/session-context"` are untouched — the rename pass is a
 * separate revertable checkpoint per the split-then-rename discipline.
 */
import { SessionContext } from "./session/context";
import { SessionProvider } from "./session/provider";

export { SessionContext, SessionProvider };
