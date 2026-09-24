/**
 * How the settings panel names the provenance of the endpoint in force.
 *
 * The backend reports it with every configuration read — the base it uses and
 * whether it came from the tenant's own settings, from the server environment
 * or from the built-in default. The panel has only to name it; it never has to
 * work out where a value came from, which is how a configured tenant used to
 * look like an unconfigured one.
 *
 * The mapping is total: the three provenances are exactly the three the
 * backend can report.
 */

import type { LocalEndpoint } from "@/domain/objects";

const SOURCE_KEYS: Record<LocalEndpoint["source"], string> = {
  settings: "settings.models.endpointFromSettings",
  environment: "settings.models.endpointFromEnvironment",
  default: "settings.models.endpointFromDefault",
};

/** The locale key naming where the endpoint in force came from. */
export function endpointSourceKey(source: LocalEndpoint["source"]): string {
  return SOURCE_KEYS[source];
}
