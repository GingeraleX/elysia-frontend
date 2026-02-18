/**
 * useDownloadedModels — the set of model aliases whose weights are actually
 * present on the inference machine, as reported by the model-catalog service.
 *
 * Used to keep a tenant admin's model dropdowns honest: a model that isn't on
 * disk cannot be started by the local stack, so offering it is offering a
 * configuration that fails at Apply time.
 *
 * Fails open — an empty set means "no filtering". If the library service is not
 * configured or unreachable, the dropdowns keep the full provider list rather
 * than going empty.
 */
import { useEffect, useRef, useState } from "react";
import { getModelLibrary } from "@/app/api/model-library";

export function useDownloadedModels(enabled: boolean): {
  /** Present model aliases AND catalog keys. Empty when unknown. */
  available: Set<string>;
  ready: boolean;
} {
  const [available, setAvailable] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  // Prevent a double fetch in Strict Mode, like the sibling catalog hook.
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (!enabled || fetchedRef.current) return;
    fetchedRef.current = true;

    let cancelled = false;
    (async () => {
      // Downloaded-only scope: the proxy filters to `present === true`.
      const res = await getModelLibrary(false);
      if (cancelled) return;
      if (res.success) {
        const set = new Set<string>();
        for (const model of res.models) {
          if (model.alias) set.add(model.alias);
          if (model.key) set.add(model.key);
        }
        setAvailable(set);
      }
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { available, ready };
}
