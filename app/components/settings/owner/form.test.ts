/**
 * form.test.ts — what one edit to the owner draft does.
 *
 * The draft is one object behind seven tabs, so every rule here is about what
 * an edit must *not* touch: the other keys, the object it was given, and any
 * value the corresponding control cannot express. The three selects used to
 * assert their value into the union with a cast; the point of these tests is
 * that an unrepresentable value now cannot be stored at all.
 */

import { describe, expect, it } from "bun:test";
import type { OwnerSettings } from "@/app/types/settings";
import {
  changedFields,
  editEnvironment,
  editFlag,
  editLoggingLevel,
  editNumber,
  editText,
  editUpdateChannel,
  editablePayload,
  ENVIRONMENTS,
  FLAG_FIELDS,
  LOGGING_LEVELS,
  mergeDraft,
  NUMBER_FIELDS,
  numberFromInput,
  readOption,
  TEXT_FIELDS,
  UPDATE_CHANNELS,
  type OwnerDraft,
} from "./form";

const draft: OwnerDraft = {
  systemName: "Enviria",
  maxTenants: 12,
  enableAnalytics: false,
  environment: "staging",
};

describe("numberFromInput", () => {
  it("reads an emptied or unparseable field as 0, never NaN", () => {
    // A NaN in the draft is saved as NaN: the request body loses the field and
    // the backend keeps its old ceiling, so the user's edit silently vanishes.
    expect(numberFromInput("")).toBe(0);
    expect(numberFromInput("abc")).toBe(0);
    expect(numberFromInput("-")).toBe(0);
  });

  it("keeps the leading number and drops the rest, as parseInt did", () => {
    expect(numberFromInput("42")).toBe(42);
    expect(numberFromInput(" 42 ")).toBe(42);
    expect(numberFromInput("007")).toBe(7);
    expect(numberFromInput("12.9")).toBe(12);
    expect(numberFromInput("12abc")).toBe(12);
    expect(numberFromInput("-3")).toBe(-3);
  });
});

describe("editText", () => {
  it("replaces one key and leaves the rest of the draft alone", () => {
    const next = editText(draft, "systemVersion", "0.8.6");
    expect(next).toEqual({ ...draft, systemVersion: "0.8.6" });
  });

  it("does not mutate the draft it was given", () => {
    // The shell passes the value it rendered with; mutating it would drop an
    // edit that React decided not to re-render.
    const before = { ...draft };
    editText(draft, "apiEndpoint", "http://new");
    expect(draft).toEqual(before);
  });

  it("stores an empty string rather than deleting the key", () => {
    // Clearing a field is a real edit: the user means "no value", and the
    // backend distinguishes an absent key from an empty one.
    expect(editText(draft, "systemName", "")).toHaveProperty("systemName", "");
  });
});

describe("editNumber", () => {
  it("coerces the input the same way every numeric field did", () => {
    expect(editNumber(draft, "maxTenants", "40")).toHaveProperty("maxTenants", 40);
    expect(editNumber(draft, "maxTenants", "")).toHaveProperty("maxTenants", 0);
  });

  it("keeps 0 as a value, not as an absent key", () => {
    const zero = editNumber(draft, "userRateLimit", "0");
    expect(Object.keys(zero)).toContain("userRateLimit");
    expect(zero.userRateLimit).toBe(0);
  });
});

describe("editFlag", () => {
  it("stores false as an explicit choice", () => {
    // `false || previous` anywhere downstream would resurrect a toggle the user
    // just turned off; the draft has to carry the false.
    const next = editFlag(draft, "maintenanceMode", false);
    expect(next).toHaveProperty("maintenanceMode", false);
    expect(next.maintenanceMode).toBe(false);
  });

  it("replaces only the named flag", () => {
    expect(editFlag(draft, "monitoringEnabled", true)).toEqual({
      ...draft,
      monitoringEnabled: true,
    });
  });
});

describe("readOption", () => {
  it("returns the matching option itself, so the union is preserved", () => {
    expect(readOption(ENVIRONMENTS, "staging", "production")).toBe("staging");
  });

  it("falls back for a value the control cannot express", () => {
    // A stale draft from a deployment that offered a since-removed channel must
    // not be saved back: the select has no option for it and the backend has no
    // branch for it.
    expect(readOption(UPDATE_CHANNELS, "nightly", "stable")).toBe("stable");
  });

  it("does not accept a case variant", () => {
    expect(readOption(UPDATE_CHANNELS, "STABLE", "stable")).toBe("stable");
    expect(readOption(UPDATE_CHANNELS, "beta", "stable")).toBe("beta");
  });

  it("handles the empty string as absent", () => {
    expect(readOption(LOGGING_LEVELS, "", "info")).toBe("info");
  });
});

describe("the three selects", () => {
  it("each carry their own default", () => {
    expect(editEnvironment({}, "prduction")).toEqual({ environment: "production" });
    expect(editUpdateChannel({}, "")).toEqual({ updateChannel: "stable" });
    expect(editLoggingLevel({}, "verbose")).toEqual({ loggingLevel: "info" });
  });

  it("accept every option the backend declares", () => {
    for (const environment of ENVIRONMENTS) {
      expect(editEnvironment({}, environment).environment).toBe(environment);
    }
    for (const channel of UPDATE_CHANNELS) {
      expect(editUpdateChannel({}, channel).updateChannel).toBe(channel);
    }
    for (const level of LOGGING_LEVELS) {
      expect(editLoggingLevel({}, level).loggingLevel).toBe(level);
    }
  });
});

describe("the field lists", () => {
  it("every text field lands on the draft under its own name", () => {
    for (const key of TEXT_FIELDS) {
      const next = editText({}, key, "value");
      expect(Object.keys(next)).toEqual([key]);
      expect(next[key]).toBe("value");
    }
  });

  it("every number field lands as a number", () => {
    for (const key of NUMBER_FIELDS) {
      const next = editNumber({}, key, "7");
      expect(Object.keys(next)).toEqual([key]);
      expect(next[key]).toBe(7);
    }
  });

  it("every flag field lands as a boolean", () => {
    for (const key of FLAG_FIELDS) {
      const next = editFlag({}, key, true);
      expect(Object.keys(next)).toEqual([key]);
      expect(next[key]).toBe(true);
    }
  });

  it("the three lists are disjoint", () => {
    // A field in two lists would have two editors that disagree about its type.
    const all = [...TEXT_FIELDS, ...NUMBER_FIELDS, ...FLAG_FIELDS];
    expect(new Set(all).size).toBe(all.length);
  });

  it("no field in a list is a key of OwnerSettings with the wrong type", () => {
    // Type-level, checked here by reading the declared types off a full value:
    // a list that drifted from the settings type would edit a missing field.
    const settings: OwnerSettings = {
      id: "s1",
      systemName: "",
      systemVersion: "",
      environment: "production",
      apiEndpoint: "",
      wsEndpoint: "",
      weaviateCluster: "",
      databaseUrl: "",
      maintenanceMode: false,
      maintenanceMessage: "",
      enableNewFeatures: false,
      enableAnalytics: false,
      globalRateLimit: 0,
      userRateLimit: 0,
      maxTenants: 0,
      maxUsersGlobal: 0,
      monitoringEnabled: false,
      loggingLevel: "info",
      alertingEnabled: false,
      alertEmail: "",
      autoUpdate: false,
      updateChannel: "stable",
      createdAt: new Date(0),
      updatedAt: new Date(0),
      updatedBy: "",
    };
    for (const key of TEXT_FIELDS) expect(typeof settings[key]).toBe("string");
    for (const key of NUMBER_FIELDS) expect(typeof settings[key]).toBe("number");
    for (const key of FLAG_FIELDS) expect(typeof settings[key]).toBe("boolean");
  });
});

/** A saved settings object, the way the page receives it from the server. */
const saved: OwnerSettings = {
  id: "s1",
  systemName: "Enviria",
  systemVersion: "0.8.5",
  environment: "production",
  apiEndpoint: "http://api.test",
  wsEndpoint: "ws://api.test/ws",
  weaviateCluster: "weaviate.test",
  databaseUrl: "postgres://secret",
  maintenanceMode: false,
  enableNewFeatures: true,
  enableAnalytics: false,
  globalRateLimit: 600,
  userRateLimit: 60,
  maxTenants: 12,
  maxUsersGlobal: 240,
  monitoringEnabled: true,
  loggingLevel: "info",
  alertingEnabled: false,
  autoUpdate: true,
  updateChannel: "stable",
  createdAt: new Date(0),
  updatedAt: new Date(0),
  updatedBy: "owner",
};

describe("mergeDraft", () => {
  it("shows the saved settings for fields nobody touched", () => {
    // The regression this exists for: the draft used to be a snapshot taken at
    // mount, so settings arriving afterwards left the edit inputs blank while
    // the read-only cards showed the saved values.
    expect(mergeDraft(saved, {}).systemName).toBe("Enviria");
    expect(mergeDraft(saved, {}).maxTenants).toBe(12);
  });

  it("lets an edit win over the saved value", () => {
    expect(mergeDraft(saved, { systemName: "Renamed" }).systemName).toBe("Renamed");
    // …and leaves everything else alone.
    expect(mergeDraft(saved, { systemName: "Renamed" }).maxTenants).toBe(12);
  });

  it("accepts settings that have not loaded yet", () => {
    expect(mergeDraft(null, {})).toEqual({});
    expect(mergeDraft(null, { systemName: "x" })).toEqual({ systemName: "x" });
  });
});

describe("changedFields", () => {
  it("reports nothing when the draft still matches the settings", () => {
    expect(changedFields(saved, mergeDraft(saved, {}))).toEqual({});
  });

  it("keeps only the field that actually differs", () => {
    const draft = mergeDraft(saved, { globalRateLimit: 900, enableAnalytics: false });
    expect(changedFields(saved, draft)).toEqual({ globalRateLimit: 900 });
  });

  it("does not treat an untouched false as a change", () => {
    // Every flag on the draft is a boolean; comparing truthiness instead of the
    // value would report all the off flags as edits and mask later refreshes.
    expect(changedFields(saved, mergeDraft(saved, {}))).not.toHaveProperty("enableAnalytics");
  });

  it("reports a cleared field as a change", () => {
    const draft = mergeDraft(saved, { systemVersion: "" });
    expect(changedFields(saved, draft)).toEqual({ systemVersion: "" });
  });

  it("ignores a field the draft does not carry", () => {
    expect(changedFields(saved, {})).toEqual({});
  });
});

describe("editablePayload", () => {
  it("never sends the fields this page cannot edit", () => {
    // `databaseUrl` is accepted by the backend and would overwrite a deployment
    // secret with a copy this page never refreshes.
    const payload = editablePayload(mergeDraft(saved, {}));
    expect(payload).not.toHaveProperty("databaseUrl");
    expect(payload).not.toHaveProperty("id");
    expect(payload).not.toHaveProperty("createdAt");
    expect(payload).not.toHaveProperty("autoUpdate");
  });

  it("keeps every falsy value that was set", () => {
    // `if (value)` would drop 0 and false, turning "turn it off" into "leave it"
    // and "no limit" into "unchanged".
    const payload = editablePayload({ ...mergeDraft(saved, {}), maintenanceMode: false });
    expect(payload).toHaveProperty("maintenanceMode", false);
    expect(payload).toHaveProperty("maxTenants", 12);
    const zeroed = editablePayload({ ...mergeDraft(saved, {}), maxTenants: 0 });
    expect(zeroed).toHaveProperty("maxTenants", 0);
  });

  it("omits an optional field that was never set", () => {
    const payload = editablePayload(mergeDraft(saved, {}));
    expect(payload).not.toHaveProperty("alertEmail");
    expect(payload).not.toHaveProperty("maintenanceMessage");
  });

  it("carries the three selects", () => {
    const payload = editablePayload(
      mergeDraft(saved, { environment: "staging", updateChannel: "beta", loggingLevel: "warn" }),
    );
    expect(payload).toMatchObject({
      environment: "staging",
      updateChannel: "beta",
      loggingLevel: "warn",
    });
  });
});
