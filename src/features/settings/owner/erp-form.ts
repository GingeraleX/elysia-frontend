import {
  ErpSettingsSchema,
  isErpSettings,
  type ErpConnection,
  type ErpCredential,
  type ErpSettings,
} from "@enviria/contracts";

export type ConnectionDraft = Omit<ErpConnection, "companyIds" | "models" | "limit"> & {
  companyIds: string;
  models: string;
  limit: string;
};
export interface ErpDraft {
  connections: ConnectionDraft[];
  defaultConnectionId: string;
}
export interface ErpIssue {
  key:
    | "companiesInvalid"
    | "modelsInvalid"
    | "limitInvalid"
    | "keyRequired"
    | "destinationChanged"
    | "connectionRequired"
    | "defaultInvalid"
    | "schemaInvalid"
    | "mappingInvalid";
  connectionId?: string;
}

export function createConnection(): ConnectionDraft {
  return {
    id: crypto.randomUUID(),
    name: "",
    provider: "odoo",
    enabled: false,
    allowWrites: false,
    endpoint: "",
    database: "",
    host: "",
    companyIds: "",
    limit: "20",
    models: "",
    credentials: [],
  };
}

export function createCredential(): ErpCredential {
  return { id: crypto.randomUUID(), name: "", apiKey: "", userIds: [] };
}

export function toErpDraft(erp: ErpSettings): ErpDraft {
  return {
    defaultConnectionId: erp.defaultConnectionId,
    connections: erp.connections.map((connection) => ({
      ...connection,
      companyIds: connection.companyIds.join(", "),
      models: connection.models.join("\n"),
      limit: String(connection.limit),
      credentials: connection.credentials.map((credential) => ({
        ...credential,
        userIds: [...credential.userIds],
      })),
    })),
  };
}

function sameDestination(a: ErpConnection, b: ErpConnection): boolean {
  return (
    a.endpoint === b.endpoint &&
    a.database === b.database &&
    a.host === b.host &&
    a.provider === b.provider
  );
}

function validEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/"
    );
  } catch {
    return false;
  }
}

/** Text remains text while editing; only this boundary turns it into the shared contract. */
export function parseErpDraft(
  draft: ErpDraft,
  saved: ErpSettings,
): { erp?: ErpSettings; issues: ErpIssue[] } {
  const issues: ErpIssue[] = [];
  const connections = draft.connections.map((input): ErpConnection => {
    const add = (key: ErpIssue["key"]) => issues.push({ key, connectionId: input.id });
    const companyParts = input.companyIds.trim()
      ? input.companyIds.split(",").map((part) => part.trim())
      : [];
    const companyIds = companyParts.map(Number);
    if (
      companyParts.some((part) => !/^[1-9]\d*$/.test(part)) ||
      companyIds.some((id) => !Number.isSafeInteger(id)) ||
      new Set(companyIds).size !== companyIds.length ||
      (input.enabled && companyIds.length === 0)
    )
      add("companiesInvalid");
    const models = input.models.trim()
      ? input.models
          .split(/[,\n]/)
          .map((part) => part.trim())
          .filter(Boolean)
      : [];
    const modelSchema = ErpSettingsSchema.properties.connections.items.properties.models.items;
    if (
      models.some((model) => !new RegExp(modelSchema.pattern ?? "").test(model)) ||
      new Set(models).size !== models.length ||
      (input.enabled && models.length === 0)
    )
      add("modelsInvalid");
    const limit = Number(input.limit);
    if (!/^\d+$/.test(input.limit) || limit < 1 || limit > 100) add("limitInvalid");
    const connection: ErpConnection = {
      ...input,
      name: input.name.trim(),
      endpoint: input.endpoint.trim(),
      database: input.database.trim(),
      host: input.host.trim(),
      companyIds,
      models,
      limit,
      credentials: input.credentials.map((credential) => ({
        ...credential,
        name: credential.name.trim(),
        apiKey: credential.apiKey.trim(),
      })),
    };
    if ((connection.enabled || connection.endpoint) && !validEndpoint(connection.endpoint))
      add("connectionRequired");
    if (connection.enabled && !connection.database) add("connectionRequired");
    if (connection.enabled && !connection.credentials.length) add("keyRequired");
    const previous = saved.connections.find((entry) => entry.id === connection.id);
    const assigned = new Set<string>();
    for (const credential of connection.credentials) {
      const existing = previous?.credentials.find((entry) => entry.id === credential.id);
      const masked = credential.apiKey.startsWith("****");
      if (
        (!credential.apiKey && (connection.enabled || !existing)) ||
        (masked && credential.apiKey !== existing?.apiKey)
      )
        add("keyRequired");
      if (masked && previous && !sameDestination(previous, connection)) add("destinationChanged");
      for (const id of credential.userIds) {
        if (assigned.has(id)) add("mappingInvalid");
        assigned.add(id);
      }
    }
    if (
      new Set(connection.credentials.map((credential) => credential.id)).size !==
      connection.credentials.length
    )
      add("schemaInvalid");
    return connection;
  });
  if (
    draft.defaultConnectionId &&
    !connections.some((connection) => connection.id === draft.defaultConnectionId)
  )
    issues.push({ key: "defaultInvalid" });
  const erp: ErpSettings = { connections, defaultConnectionId: draft.defaultConnectionId };
  if (
    !isErpSettings(erp) ||
    new Set(connections.map((connection) => connection.id)).size !== connections.length
  )
    issues.push({ key: "schemaInvalid" });
  return issues.length ? { issues } : { erp, issues };
}
