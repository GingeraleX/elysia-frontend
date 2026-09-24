/**
 * Settings types — the personal profile/preferences and the deployment's own.
 *
 * The personal tier mirrors what `GET /settings/user/:userId` actually returns:
 * the account's name and avatar plus three notification preferences. It
 * used to carry a much wider shape (firstName/lastName, language, theme,
 * timezone, privacy, accessibility) that the route never sent, so every one of
 * those fields read as a default in the UI. Language/theme/timezone are device
 * preferences owned by the localization and theme contexts, not by this row.
 */

// ============================================
// USER SETTINGS — personal profile & preferences
// ============================================

/** The digest cadences, in the order the picker offers them. */
export const DIGEST_VALUES = ["none", "daily", "weekly", "monthly"] as const;
export type Digest = (typeof DIGEST_VALUES)[number];

export interface UserSettings {
  userId: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  emailNotifications: boolean;
  pushNotifications: boolean;
  digestFrequency: Digest;
}

/** The fields a personal-settings PATCH may carry. */
export type UserSettingsUpdate = Partial<
  Pick<
    UserSettings,
    "name" | "avatarUrl" | "emailNotifications" | "pushNotifications" | "digestFrequency"
  >
>;

// ============================================
// DEPLOYMENT SETTINGS — the owner's own tier
// ============================================

/**
 * The log levels, quietest last — the same order and the same four the backend's
 * union carries, so the picker cannot offer a value the PATCH would refuse.
 */
export const LOG_LEVEL_VALUES = ["debug", "info", "warn", "error"] as const;
export type LogLevel = (typeof LOG_LEVEL_VALUES)[number];

/**
 * What `GET /settings/owner` returns: the two settings the deployment honours,
 * plus the build they belong to.
 *
 * The tier used to carry twenty more fields — rate limits, alert addresses, an
 * update channel — and the backend enforced none of them. They are gone rather
 * than writable-but-inert.
 */
export interface DeploymentSettings {
  loggingLevel: LogLevel;
  enableDetailedLogging: boolean;
  /** Read-only: which build is running. */
  systemVersion: string;
  /** Read-only: the NODE_ENV the backend was started with. */
  environment: string;
}

/** The fields a deployment PATCH may carry. The build facts are not writable. */
export type DeploymentSettingsUpdate = Partial<
  Pick<DeploymentSettings, "loggingLevel" | "enableDetailedLogging">
>;
