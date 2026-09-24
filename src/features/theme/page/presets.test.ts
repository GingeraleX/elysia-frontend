/**
 * presets.test.ts — saving, applying and deleting a theme preset.
 *
 * These rules used to be closures inside the page, so the only way to learn what
 * "save the same name twice" does was to click it. They are array functions now,
 * with storage as a port, which is exactly the shape a test wants: a map instead
 * of localStorage, and a spy instead of a live theme draft.
 */

import { describe, expect, it } from "bun:test";
import { BUILT_IN_PRESETS } from "@/features/theme/utils/theme-presets";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";
import type { TenantTheme } from "@/domain/theme";
import { at } from "@/lib/narrow";
import {
  applyPresetSections,
  CUSTOM_PRESETS_KEY,
  readPresets,
  removePreset,
  resolveActivePresetName,
  upsertPreset,
  writePresets,
  type CustomPreset,
  type PresetStorage,
} from "./presets";

const {
  uuid: _uuid,
  tenant_id: _tenant,
  created_at: _created,
  updated_at: _updated,
  ...base
} = DEFAULT_THEME;

const preset = (name: string): CustomPreset => ({ ...base, name });

function fakeStorage(initial: Record<string, string> = {}): PresetStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe("readPresets", () => {
  it("returns nothing when there is no storage (server render)", () => {
    expect(readPresets(null)).toEqual([]);
  });

  it("returns nothing when the key was never written", () => {
    expect(readPresets(fakeStorage())).toEqual([]);
  });

  it("reads back what was written", () => {
    const storage = fakeStorage();
    writePresets(storage, [preset("Enviria")]);
    expect(readPresets(storage)).toEqual([preset("Enviria")]);
    expect(storage.data[CUSTOM_PRESETS_KEY]).toBe(JSON.stringify([preset("Enviria")]));
  });

  it("survives a corrupt entry instead of taking the editor down", () => {
    for (const raw of ["not json", "{}", "42", '"a string"', "null"]) {
      expect(readPresets(fakeStorage({ [CUSTOM_PRESETS_KEY]: raw }))).toEqual([]);
    }
  });

  it("does not write when there is no storage", () => {
    expect(() => writePresets(null, [preset("Enviria")])).not.toThrow();
  });
});

describe("resolveActivePresetName", () => {
  it("lights the built-in a tenant is already on", () => {
    const known = at(BUILT_IN_PRESETS).name;
    expect(resolveActivePresetName(known, [])).toBe(known);
  });

  it("lights one chip at most: built-in names are unique", () => {
    // Names are React keys in the strip and the model's lookup key (upsert,
    // remove, isActive) — a duplicated built-in name renders the console's
    // "two children with the same key" error and lights two chips at once.
    const names = BUILT_IN_PRESETS.map((preset) => preset.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("keeps exactly one default, under the packaged default's own name", () => {
    const defaults = BUILT_IN_PRESETS.filter((preset) => preset.is_default);
    expect(defaults.map((preset) => preset.name)).toEqual([DEFAULT_THEME.name]);
  });

  it("lights a saved preset of the same name", () => {
    expect(resolveActivePresetName("Mine", [preset("Mine")])).toBe("Mine");
  });

  it("falls back to Default for a theme that is neither", () => {
    expect(resolveActivePresetName("Unlisted", [])).toBe("Default");
  });
});

describe("upsertPreset", () => {
  it("adds a new preset at the end", () => {
    const list = upsertPreset([preset("One")], "Two", preset("Two"));
    expect(list.map((entry) => entry.name)).toEqual(["One", "Two"]);
  });

  it("replaces rather than duplicates an existing name", () => {
    const replacement: CustomPreset = { ...preset("One"), is_default: false };
    const list = upsertPreset([preset("One"), preset("Two")], "One", replacement);
    expect(list).toHaveLength(2);
    expect(list.map((entry) => entry.name)).toEqual(["Two", "One"]);
    expect(list.find((entry) => entry.name === "One")).toEqual(replacement);
  });

  it("stores a copy, never the object it was handed", () => {
    // The caller passes the live theme draft; aliasing it would let the next
    // keystroke rewrite the preset that was just saved.
    const draft = preset("One");
    const [stored] = upsertPreset([], "One", draft);
    expect(stored).not.toBe(draft);
  });

  it("trims the name it stores", () => {
    const list = upsertPreset([], "  Spaced  ", preset("Spaced"));
    expect(list.map((entry) => entry.name)).toEqual(["Spaced"]);
  });

  it("does not mutate the list it was given", () => {
    const original = [preset("One")];
    upsertPreset(original, "Two", preset("Two"));
    expect(original).toHaveLength(1);
  });
});

describe("removePreset", () => {
  it("drops exactly the named preset", () => {
    const list = removePreset([preset("One"), preset("Two")], "One");
    expect(list.map((entry) => entry.name)).toEqual(["Two"]);
  });

  it("is a no-op for a name that is not there", () => {
    expect(removePreset([preset("One")], "Nothing")).toEqual([preset("One")]);
  });
});

describe("applyPresetSections", () => {
  it("writes the name first, then every editable section", () => {
    const calls: [keyof TenantTheme, unknown][] = [];
    const updateSection = <K extends keyof TenantTheme>(key: K, value: TenantTheme[K]) => {
      calls.push([key, value]);
    };

    const applied = preset("Enviria");
    applyPresetSections(updateSection, applied);

    expect(calls.map(([key]) => key)).toEqual([
      "name",
      "whiteLabel",
      "colors",
      "typography",
      "layout",
      "components",
      "blob",
    ]);
    expect(calls).toEqual([
      ["name", applied.name],
      ["whiteLabel", applied.whiteLabel],
      ["colors", applied.colors],
      ["typography", applied.typography],
      ["layout", applied.layout],
      ["components", applied.components],
      ["blob", applied.blob],
    ]);
  });

  it("leaves the server-managed fields alone", () => {
    const keys: (keyof TenantTheme)[] = [];
    applyPresetSections((key) => keys.push(key), preset("Enviria"));
    for (const managed of ["uuid", "tenant_id", "created_at", "updated_at"] as const) {
      expect(keys).not.toContain(managed);
    }
  });
});

describe("the built-in Enviria preset", () => {
  it("showcases the Enviria shell at the packaged base in a 240px sidebar", () => {
    const enviria = at(BUILT_IN_PRESETS, 0);
    expect(enviria.name).toBe(DEFAULT_THEME.name);
    expect(enviria.typography.baseFontSizePx).toBe(14);
    expect(enviria.layout.sidebarWidthPx).toBe(240);
    expect(enviria.layout.layoutPreset).toBe("enviria");
  });

  it("is the packaged default, so a tenant that never saved a theme renders it", () => {
    expect(DEFAULT_THEME.layout.layoutPreset).toBe("enviria");
    expect(DEFAULT_THEME.layout.sidebarWidthPx).toBe(240);
    expect(DEFAULT_THEME.typography.baseFontSizePx).toBe(14);
  });

  it("leaves the other presets on the classic shell", () => {
    for (const preset of BUILT_IN_PRESETS.slice(1)) {
      if (preset.name === "Cinematic") continue;
      expect(preset.layout.layoutPreset).toBe("default");
      expect(preset.layout.sidebarWidthPx).toBe(256);
    }
  });
});
