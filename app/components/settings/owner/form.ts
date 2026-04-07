/**
 * form.ts — what an edit to the owner settings draft is.
 *
 * Every tab edits the same `Partial<OwnerSettings>`, and every field is one of
 * four kinds: text, number, flag, or a closed option list. Before this module
 * each edit was written inline as `setFormData({ ...formData, key: value })`,
 * which is where three `as OwnerSettings["…"]` casts came from — a select's
 * value had to be asserted into the union rather than checked against it.
 *
 * A field's name is all a caller has to get right: `editNumber` refuses a text
 * field at compile time, and `editEnvironment` can only produce a value the
 * select can express.
 */

import type { OwnerSettings } from "@/app/types/settings";

export type OwnerDraft = Partial<OwnerSettings>;

/* The three lists below are the reference: each is checked against
   `keyof OwnerSettings`, and the union below each one is derived from it, so a
   renamed field cannot leave a stale string behind. */

export const TEXT_FIELDS = [
  "systemName",
  "systemVersion",
  "apiEndpoint",
  "wsEndpoint",
  "weaviateCluster",
  "maintenanceMessage",
  "alertEmail",
] as const satisfies readonly (keyof OwnerSettings)[];

export const NUMBER_FIELDS = [
  "maxTenants",
  "maxUsersGlobal",
  "globalRateLimit",
  "userRateLimit",
] as const satisfies readonly (keyof OwnerSettings)[];

export const FLAG_FIELDS = [
  "maintenanceMode",
  "enableNewFeatures",
  "enableAnalytics",
  "monitoringEnabled",
  "alertingEnabled",
] as const satisfies readonly (keyof OwnerSettings)[];

export type TextField = (typeof TEXT_FIELDS)[number];
export type NumberField = (typeof NUMBER_FIELDS)[number];
export type FlagField = (typeof FLAG_FIELDS)[number];

/** The three selects on the page, with the value each shows when unset. */
export const ENVIRONMENTS = [
  "development",
  "staging",
  "production",
] as const satisfies readonly OwnerSettings["environment"][];

export const UPDATE_CHANNELS = [
  "stable",
  "beta",
  "dev",
] as const satisfies readonly OwnerSettings["updateChannel"][];

export const LOGGING_LEVELS = [
  "debug",
  "info",
  "warn",
  "error",
] as const satisfies readonly OwnerSettings["loggingLevel"][];

/**
 * A select's value, checked against the options that select actually offers.
 *
 * The alternative was a cast, which would store whatever the browser sent: a
 * stale draft from a deployment that offered a channel this one has dropped
 * would then be saved back as a value the backend cannot interpret.
 */
export function readOption<T extends string>(options: readonly T[], raw: string, fallback: T): T {
  for (const option of options) {
    if (option === raw) return option;
  }
  return fallback;
}

/**
 * A number field's value.
 *
 * `parseInt(raw) || 0` is what every numeric field on the page did: an emptied
 * field reads as 0 rather than NaN, which is also what the backend stores.
 */
export function numberFromInput(raw: string): number {
  return Number.parseInt(raw, 10) || 0;
}

export function editText(form: OwnerDraft, key: TextField, raw: string): OwnerDraft {
  return { ...form, [key]: raw };
}

export function editNumber(form: OwnerDraft, key: NumberField, raw: string): OwnerDraft {
  return { ...form, [key]: numberFromInput(raw) };
}

export function editFlag(form: OwnerDraft, key: FlagField, checked: boolean): OwnerDraft {
  return { ...form, [key]: checked };
}

export function editEnvironment(form: OwnerDraft, raw: string): OwnerDraft {
  return { ...form, environment: readOption(ENVIRONMENTS, raw, "production") };
}

export function editUpdateChannel(form: OwnerDraft, raw: string): OwnerDraft {
  return { ...form, updateChannel: readOption(UPDATE_CHANNELS, raw, "stable") };
}

export function editLoggingLevel(form: OwnerDraft, raw: string): OwnerDraft {
  return { ...form, loggingLevel: readOption(LOGGING_LEVELS, raw, "info") };
}

/** The draft as the form shows it: the saved settings plus whatever was edited. */
export function mergeDraft(settings: OwnerSettings | null, overrides: OwnerDraft): OwnerDraft {
  return { ...(settings ?? {}), ...overrides };
}

/**
 * Only the fields the user actually changed.
 *
 * The page used to keep a snapshot of the draft taken when the component first
 * mounted, so a settings object that arrived after the mount never reached the
 * form: the cards showed the saved values and the edit inputs showed blanks.
 * Keeping the *changes* instead of the whole draft means the form always reads
 * the current settings, and an edit is still what the user typed.
 */
export function changedFields(settings: OwnerSettings, draft: OwnerDraft): OwnerDraft {
  const changed: OwnerDraft = {};
  for (const key of TEXT_FIELDS) {
    if (draft[key] !== undefined && draft[key] !== settings[key]) changed[key] = draft[key];
  }
  for (const key of NUMBER_FIELDS) {
    if (draft[key] !== undefined && draft[key] !== settings[key]) changed[key] = draft[key];
  }
  for (const key of FLAG_FIELDS) {
    if (draft[key] !== undefined && draft[key] !== settings[key]) changed[key] = draft[key];
  }
  if (draft.environment && draft.environment !== settings.environment) {
    changed.environment = draft.environment;
  }
  if (draft.updateChannel && draft.updateChannel !== settings.updateChannel) {
    changed.updateChannel = draft.updateChannel;
  }
  if (draft.loggingLevel && draft.loggingLevel !== settings.loggingLevel) {
    changed.loggingLevel = draft.loggingLevel;
  }
  return changed;
}

/**
 * What the page may send back.
 *
 * Only the fields an owner can edit. `databaseUrl` is in the settings type and
 * in the backend's update schema but deliberately has no control here — sending
 * it would overwrite a deployment secret with a copy that was never refreshed.
 * Unset optional fields are omitted rather than sent as null.
 */
export function editablePayload(draft: OwnerDraft): OwnerDraft {
  const payload: OwnerDraft = {};
  for (const key of TEXT_FIELDS) {
    const value = draft[key];
    if (value !== undefined) payload[key] = value;
  }
  for (const key of NUMBER_FIELDS) {
    const value = draft[key];
    if (value !== undefined) payload[key] = value;
  }
  for (const key of FLAG_FIELDS) {
    const value = draft[key];
    if (value !== undefined) payload[key] = value;
  }
  if (draft.environment) payload.environment = draft.environment;
  if (draft.updateChannel) payload.updateChannel = draft.updateChannel;
  if (draft.loggingLevel) payload.loggingLevel = draft.loggingLevel;
  return payload;
}
