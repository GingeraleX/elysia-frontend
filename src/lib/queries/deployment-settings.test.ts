/**
 * deployment-settings.test.ts — the owner's deployment tier, decoded.
 *
 * The route answers `{ success, settings: {...} }`. Every other tier here was
 * once the envelope cast to the settings type, so every field the screen read was
 * undefined; these cases pin the unwrap and the per-field fallback so a missing
 * or junk field is a default rather than a lie.
 *
 * The level is a closed union on both ends: a value the backend would refuse must
 * not be offered by the picker either.
 */
import { describe, expect, it } from "bun:test";
import { LOG_LEVEL_VALUES, type DeploymentSettings } from "@/domain/settings";
import { asDeploymentSettings, deploymentSettingsQuery } from "./settings";

const envelope = (settings: unknown) => ({ success: true, settings });

describe("asDeploymentSettings", () => {
  it("reads the settings out of the envelope, not the envelope itself", () => {
    const decoded = asDeploymentSettings(
      envelope({
        loggingLevel: "warn",
        enableDetailedLogging: true,
        systemVersion: "1.2.3",
        environment: "production",
      }),
    );
    expect(decoded).toEqual({
      loggingLevel: "warn",
      enableDetailedLogging: true,
      systemVersion: "1.2.3",
      environment: "production",
    });
  });

  it("accepts every level the backend accepts", () => {
    for (const level of LOG_LEVEL_VALUES) {
      expect(asDeploymentSettings(envelope({ loggingLevel: level })).loggingLevel).toBe(level);
    }
  });

  it("falls back to info for a level outside the union", () => {
    // The picker must never show a value the PATCH would refuse.
    for (const level of ["loud", "INFO", "", 20, null, undefined]) {
      expect(asDeploymentSettings(envelope({ loggingLevel: level })).loggingLevel).toBe("info");
    }
  });

  it("treats a missing detail toggle as off", () => {
    expect(asDeploymentSettings(envelope({})).enableDetailedLogging).toBe(false);
    expect(
      asDeploymentSettings(envelope({ enableDetailedLogging: "true" })).enableDetailedLogging,
    ).toBe(false);
  });

  it("survives an envelope with no settings at all", () => {
    for (const data of [null, undefined, {}, { success: false }, "no"]) {
      const decoded: DeploymentSettings = asDeploymentSettings(data);
      expect(decoded.loggingLevel).toBe("info");
      expect(decoded.enableDetailedLogging).toBe(false);
      expect(decoded.systemVersion).toBe("");
      expect(decoded.environment).toBe("");
    }
  });

  it("drops a non-string build label rather than rendering an object", () => {
    const decoded = asDeploymentSettings(envelope({ systemVersion: { major: 1 }, environment: 7 }));
    expect(decoded.systemVersion).toBe("");
    expect(decoded.environment).toBe("");
  });
});

describe("deploymentSettingsQuery", () => {
  it("is keyed by the owner, so two owners never share a cache entry", () => {
    expect([...deploymentSettingsQuery("owner-a").queryKey]).toEqual([
      "settings",
      "owner",
      "deployment",
      "owner-a",
    ]);
    expect(deploymentSettingsQuery("owner-b").queryKey).not.toEqual(
      deploymentSettingsQuery("owner-a").queryKey,
    );
  });

  it("does not retry a refusal", () => {
    // A 403 is an answer, not a transient failure. Retrying it would ask the
    // backend three more times to refuse the same caller.
    expect(deploymentSettingsQuery("owner-a").retry).toBe(false);
  });
});
