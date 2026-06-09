import { describe, it, expect } from "bun:test";
import { asAdminSettings, asUserSettings } from "@/lib/queries/settings";
import { asPresetDetail, asPresetSummary } from "@/lib/api/presets";
import { asTenantTheme } from "@/lib/queries/theme";
import { asBackendConfig, asFrontendConfig } from "@/lib/queries/config";
import { DEFAULT_THEME } from "@/features/theme/utils/theme-defaults";

/**
 * The Eden response boundary.
 *
 * Every decoder here replaced a `data as unknown as DomainType`, which asserted
 * the shape and left a renamed or retyped field to surface as `undefined` in the
 * UI. These cases pin the behaviour that replaced it: read the field, keep the
 * value only when it is what the type promises, otherwise fall back.
 *
 * Two of them are regressions for defects the casts were hiding:
 *  - settings read the envelope, not `data.settings`, so every field was undefined
 *  - the theme lost its defaults for anything a saved theme did not carry
 */

describe("settings decoders", () => {
  it("reads the `settings` object out of the response envelope", () => {
    const settings = asUserSettings({
      success: true,
      settings: { id: "u1", firstName: "Ada", language: "fr" },
    });

    expect(settings.id).toBe("u1");
    expect(settings.firstName).toBe("Ada");
    expect(settings.language).toBe("fr");
  });

  it("does not read top-level fields, which is what the old cast effectively did", () => {
    // The route answers `{ success, settings }`. A payload shape without the
    // envelope is not a settings object, so every field must fall back.
    const settings = asUserSettings({ firstName: "Ada", language: "fr" });

    expect(settings.firstName).toBe("");
    expect(settings.language).toBe("en");
  });

  it("falls back per field when the envelope or a literal is unusable", () => {
    const settings = asUserSettings({
      settings: { language: "klingon", theme: "sepia", emailNotifications: "yes" },
    });

    expect(settings.language).toBe("en");
    expect(settings.theme).toBe("dark");
    expect(settings.emailNotifications).toBe(true);
  });

  it("survives a response that is not an object at all", () => {
    expect(asUserSettings(null).timezone).toBe("UTC");
    expect(asUserSettings("ok").digestFrequency).toBe("weekly");
  });

  it("defaults the nested password policy of the admin tier", () => {
    const settings = asAdminSettings({ settings: { passwordPolicy: { minLength: 12 } } });

    expect(settings.passwordPolicy.minLength).toBe(12);
    expect(settings.passwordPolicy.requireUppercase).toBe(true);
    expect(settings.maxUsersPerTenant).toBe(100);
  });
});

describe("preset decoders", () => {
  it("defaults every summary field", () => {
    const summary = asPresetSummary({ id: "p1", name: "Audit" });

    expect(summary.id).toBe("p1");
    expect(summary.schema_version).toBe(0);
    expect(summary.editable).toBe(false);
    expect(summary.node_count).toBe(0);
  });

  it("takes a node's id from its key, which is what the backend stores", () => {
    const detail = asPresetDetail({
      id: "p1",
      graph: {
        nodes: { a: { id: "a", name: "Start" }, b: { name: "No id in the body" } },
        edges: [["a", "b"], ["a"], [1, 2]],
      },
    });

    // The key is the id: this case used to drop `b` for having no `id`, which left
    // the graph with an edge to a node that had silently vanished. The backend
    // fills the id in from the key on write, so the reader does the same.
    expect(Object.keys(detail.graph.nodes)).toEqual(["a", "b"]);
    expect(detail.graph.nodes.b?.id).toBe("b");
    // The edge resolves now; the malformed pair and the non-string pair go.
    expect(detail.graph.edges).toEqual([["a", "b"]]);
  });

  it("drops an edge whose endpoint is not a node the decoder kept", () => {
    // Previously kept: an edge to nothing renders as a connection with no target,
    // and saving the graph is refused with `unknown_endpoint` — a code naming a
    // node the editor never showed.
    const detail = asPresetDetail({
      id: "p1",
      graph: { nodes: { a: { id: "a", name: "Start" } }, edges: [["a", "missing"]] },
    });

    expect(detail.graph.edges).toEqual([]);
  });

  it("builds a graph even when the payload has none", () => {
    expect(asPresetDetail({ id: "p1" }).graph).toEqual({ nodes: {}, edges: [] });
  });
});

describe("theme decoder", () => {
  it("falls back to the packaged default for a theme that is not an object", () => {
    expect(asTenantTheme(null)).toBeNull();
    expect(asTenantTheme("dark")).toBeNull();
  });

  it("keeps the defaults for blocks a saved theme does not carry", () => {
    const theme = asTenantTheme({ name: "Acme" });

    expect(theme?.name).toBe("Acme");
    expect(theme?.colors.brand).toBe(DEFAULT_THEME.colors.brand);
    expect(theme?.typography.fontFamily).toBe(DEFAULT_THEME.typography.fontFamily);
    expect(theme?.whiteLabel.showPoweredBy).toBe(DEFAULT_THEME.whiteLabel.showPoweredBy);
  });

  it("takes the fields it does carry and rejects an unknown font", () => {
    const theme = asTenantTheme({
      name: "Acme",
      colors: { brand: "#123456" },
      typography: { fontFamily: "comic-sans" },
    });

    expect(theme?.colors.brand).toBe("#123456");
    expect(theme?.colors.mode).toBe("dark");
    // An unknown font is not copied through; it lands on the packaged default.
    expect(theme?.typography.fontFamily).toBe(DEFAULT_THEME.typography.fontFamily);
  });
});

describe("config decoders", () => {
  it("keeps a value only when it is the same kind of primitive", () => {
    const config = asFrontendConfig({ tree_timeout: "5000", save_trees_to_weaviate: false });

    // A string where a number is declared is rejected rather than passed on.
    expect(config?.tree_timeout).toBe(30_000);
    expect(config?.save_trees_to_weaviate).toBe(false);
  });

  it("applies defaults to a config that has never been saved", () => {
    const config = asBackendConfig({ name: "tree_config" });

    expect(config?.name).toBe("tree_config");
    expect(config?.style).toBe("");
    expect(config?.settings.BASE_MODEL).toBe("");
    expect(config?.settings.PROCESSING_MODE).toBe("cloud");
  });

  it("reads nothing out of a config that is not an object", () => {
    expect(asFrontendConfig(null)).toBeNull();
    expect(asBackendConfig("nope")).toBeNull();
  });
});
