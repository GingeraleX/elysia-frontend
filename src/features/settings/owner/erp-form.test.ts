import { describe, expect, it } from "bun:test";
import { defaultErpSettings, type ErpSettings } from "@enviria/contracts";
import { at } from "@/lib/narrow";
import { createConnection, createCredential, toErpDraft, parseErpDraft } from "./erp-form";

function saved(): ErpSettings {
  return {
    defaultConnectionId: "odoo-1",
    connections: [
      {
        id: "odoo-1",
        name: "Silkode",
        provider: "odoo",
        enabled: true,
        endpoint: "https://erp.example.test",
        database: "silkode",
        host: "",
        companyIds: [1],
        limit: 20,
        models: ["res.partner", "x_custom.order"],
        credentials: [{ id: "key-1", name: "Sales", apiKey: "****abcd", userIds: ["user-1"] }],
      },
    ],
  };
}

describe("ERP form mapping", () => {
  it("starts empty and creates disabled connections with stable UUIDs and a limit of 20", () => {
    expect(parseErpDraft(toErpDraft(defaultErpSettings()), defaultErpSettings())).toEqual({
      erp: defaultErpSettings(),
      issues: [],
    });
    const connection = createConnection();
    expect(connection.enabled).toBe(false);
    expect(connection.limit).toBe("20");
    expect(connection.credentials).toEqual([]);
    expect(connection.id).toMatch(/^[\da-f-]{36}$/);
    expect(createCredential().id).not.toBe(createCredential().id);
  });

  it("round trips masked credentials and preserves explicit user mappings", () => {
    const erp = saved();
    expect(parseErpDraft(toErpDraft(erp), erp)).toEqual({ erp, issues: [] });
  });

  it("parses comma-separated companies and comma/newline custom model names", () => {
    const initial = saved();
    const draft = toErpDraft(initial);
    const connection = at(draft.connections, 0);
    connection.companyIds = "2, 13";
    connection.models = "res.partner, x_studio_custom\nx_custom.order";
    const result = parseErpDraft(draft, initial);
    expect(result.issues).toEqual([]);
    expect(result.erp?.connections[0]?.companyIds).toEqual([2, 13]);
    expect(result.erp?.connections[0]?.models).toEqual([
      "res.partner",
      "x_studio_custom",
      "x_custom.order",
    ]);
  });

  it("rejects partial numbers, zero, negatives, unsafe integers, duplicate IDs and empty list items", () => {
    for (const input of ["1x", "1.5", "0", "-1", "1e2", "1,,2", "1,1", "9007199254740992"]) {
      const draft = toErpDraft(saved());
      at(draft.connections, 0).companyIds = input;
      expect(
        parseErpDraft(draft, saved()).issues.some((issue) => issue.key === "companiesInvalid"),
      ).toBe(true);
    }
  });

  it("requires a key when enabled, and rejects a fake mask for a new credential even when disabled", () => {
    const draft = toErpDraft(saved());
    const connection = at(draft.connections, 0);
    at(connection.credentials, 0).apiKey = "";
    expect(parseErpDraft(draft, saved()).issues.some((issue) => issue.key === "keyRequired")).toBe(
      true,
    );
    connection.enabled = false;
    connection.credentials = [{ ...createCredential(), name: "New", apiKey: "****" }];
    expect(parseErpDraft(draft, saved()).issues.some((issue) => issue.key === "keyRequired")).toBe(
      true,
    );
  });

  it("allows clearing a saved key only while its connection is disabled", () => {
    const draft = toErpDraft(saved());
    const connection = at(draft.connections, 0);
    connection.enabled = false;
    at(connection.credentials, 0).apiKey = "";
    expect(parseErpDraft(draft, saved()).issues).toEqual([]);
    connection.credentials.push({ ...createCredential(), name: "New" });
    expect(parseErpDraft(draft, saved()).issues.map((issue) => issue.key)).toContain("keyRequired");
  });

  it("does not let a masked key move to another destination", () => {
    for (const field of ["endpoint", "database", "host"] as const) {
      const draft = toErpDraft(saved());
      at(draft.connections, 0)[field] =
        field === "endpoint" ? "https://other.example.test" : "other";
      expect(
        parseErpDraft(draft, saved()).issues.some((issue) => issue.key === "destinationChanged"),
      ).toBe(true);
    }
  });

  it("rejects masks copied from another credential or replaced with a different suffix", () => {
    for (const change of ["credential", "connection", "mask"] as const) {
      const initial = saved();
      const draft = toErpDraft(initial);
      const connection = at(draft.connections, 0);
      const credential = at(connection.credentials, 0);
      connection.enabled = false;
      if (change === "credential") credential.id = "other-key";
      if (change === "connection") connection.id = "other-connection";
      if (change === "mask") credential.apiKey = "****zzzz";
      expect(parseErpDraft(draft, initial).issues.map((issue) => issue.key)).toContain(
        "keyRequired",
      );
    }
  });

  it("requires explicit companies before enabling or testing a connection", () => {
    const draft = toErpDraft(saved());
    const connection = at(draft.connections, 0);
    connection.companyIds = "";
    expect(parseErpDraft(draft, saved()).issues.map((issue) => issue.key)).toContain(
      "companiesInvalid",
    );
    connection.enabled = false;
    expect(parseErpDraft(draft, saved()).issues).toEqual([]);
  });

  it("accepts origins but rejects endpoint paths, userinfo, queries and fragments", () => {
    for (const endpoint of ["https://erp.example.test", "https://erp.example.test/"]) {
      const draft = toErpDraft(saved());
      const connection = at(draft.connections, 0);
      connection.endpoint = endpoint;
      at(connection.credentials, 0).apiKey = crypto.randomUUID();
      expect(parseErpDraft(draft, saved()).issues).toEqual([]);
    }
    for (const endpoint of [
      "https://erp.example.test/json/2",
      "https://user@erp.example.test",
      "https://erp.example.test?db=test",
      "https://erp.example.test#fragment",
    ]) {
      const draft = toErpDraft(saved());
      at(draft.connections, 0).endpoint = endpoint;
      expect(parseErpDraft(draft, saved()).issues.map((issue) => issue.key)).toContain(
        "connectionRequired",
      );
    }
  });

  it("requires at least one credential for an enabled connection", () => {
    const draft = toErpDraft(saved());
    at(draft.connections, 0).credentials = [];
    expect(parseErpDraft(draft, saved()).issues.some((issue) => issue.key === "keyRequired")).toBe(
      true,
    );
  });

  it("bounds limits and rejects invalid models and unmapped default IDs", () => {
    for (const limit of ["0", "101", "1.2", "20junk", ""]) {
      const draft = toErpDraft(saved());
      at(draft.connections, 0).limit = limit;
      expect(
        parseErpDraft(draft, saved()).issues.some((issue) => issue.key === "limitInvalid"),
      ).toBe(true);
    }
    const draft = toErpDraft(saved());
    at(draft.connections, 0).models = "res.partner, invalid model";
    draft.defaultConnectionId = "unknown";
    expect(parseErpDraft(draft, saved()).issues.map((issue) => issue.key)).toContain(
      "modelsInvalid",
    );
    expect(parseErpDraft(draft, saved()).issues.map((issue) => issue.key)).toContain(
      "defaultInvalid",
    );
  });

  it("requires an explicit model allowlist before enabling a connection", () => {
    const draft = toErpDraft(saved());
    at(draft.connections, 0).models = "";
    expect(parseErpDraft(draft, saved()).issues.map((issue) => issue.key)).toContain(
      "modelsInvalid",
    );
  });

  it("never derives access from a role or a missing user assignment", () => {
    const draft = toErpDraft(saved());
    at(at(draft.connections, 0).credentials, 0).userIds = [];
    expect(parseErpDraft(draft, saved()).erp?.connections[0]?.credentials[0]?.userIds).toEqual([]);
  });
});
