import { describe, expect, it, mock } from "bun:test";
import { Children, isValidElement, type ReactNode, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultErpSettings } from "@enviria/contracts";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { at } from "@/lib/narrow";

const patch = mock(async () => ({ data: { erp: defaultErpSettings() }, error: null }));
void mock.module("@/lib/eden", () => ({ api: { settings: { owner: { erp: { patch } } } } }));
void mock.module("@/lib/auth-headers", () => ({ authHeaders: () => ({}) }));
void mock.module("@/contexts/localization-context", () => ({
  useLocalization: () => ({ t: (key: string) => key }),
}));
const { IntegrationsForm } = await import("./integrations-form");
const { ErpConnectionFields } = await import("./erp-connection-fields");
const { createConnection, createCredential, parseErpDraft, toErpDraft } =
  await import("./erp-form");
const { erpMutationOptions } = await import("@/lib/queries/erp");

/** Exercise the controlled components' real handlers without introducing a DOM runner. */
function findProps<P>(node: ReactNode, matches: (props: P) => boolean): P {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<P & { children?: ReactNode }>(child)) continue;
    if (matches(child.props)) return child.props;
    if (child.props.children) {
      try {
        return findProps(child.props.children, matches);
      } catch {
        /* Continue with siblings. */
      }
    }
  }
  throw new Error("Control not found");
}

interface ClickControl {
  children?: ReactNode;
  onClick: () => void;
}
interface ValueControl {
  id: string;
  onChange: (event: { target: { value: string } }) => void;
}
interface CheckboxControl {
  id: string;
  onChange: (event: { target: { checked: boolean } }) => void;
}

function harness() {
  let draft = toErpDraft(defaultErpSettings());
  const onSave = mock(() => {});
  const onTest = mock((_connectionId: string, _credentialId: string) => {});
  const base = {
    users: [],
    canAssignUsers: true,
    isBusy: false,
    isSaving: false,
    issues: [],
    testCredentials: {},
    onTestCredential: () => {},
    onTest,
    onSave,
    onChange: (next: typeof draft) => {
      draft = next;
    },
  };
  const render = (overrides: Partial<ComponentProps<typeof IntegrationsForm>> = {}) =>
    IntegrationsForm({ ...base, draft, ...overrides });
  const add = () =>
    findProps<ClickControl>(
      render(),
      (props) => props.children === "settings.erp.addConnection",
    ).onClick();
  const fields = () => {
    const props = findProps<ComponentProps<typeof ErpConnectionFields>>(
      render(),
      (props) =>
        props.connection?.id === draft.connections[0]?.id && props.connection !== undefined,
    );
    return ErpConnectionFields(props);
  };
  return { render, add, fields, getDraft: () => draft, onSave, onTest };
}

describe("ERP configuration form interactions", () => {
  it("adds independent connections and clears the default when that connection is removed", () => {
    const form = harness();
    form.add();
    form.add();
    const first = at(form.getDraft().connections, 0);
    const second = at(form.getDraft().connections, 1);
    expect(first.id).not.toBe(second.id);
    findProps<ValueControl>(form.render(), (props) => props.id === "erp-default").onChange({
      target: { value: first.id },
    });
    expect(form.getDraft().defaultConnectionId).toBe(first.id);
    findProps<ClickControl>(
      form.fields(),
      (props) => props.children === "settings.erp.removeConnection",
    ).onClick();
    expect(form.getDraft().connections).toHaveLength(1);
    expect(form.getDraft().defaultConnectionId).toBe("");
  });

  it("edits fields, adds a credential, explicitly selects users and submits the mapped API envelope", async () => {
    const form = harness();
    form.add();
    const id = at(form.getDraft().connections, 0).id;
    const edit = (suffix: string, value: string) =>
      findProps<ValueControl>(
        form.fields(),
        (props) => props.id === `erp-${id}-${suffix}`,
      ).onChange({ target: { value } });
    edit("name", "Silkode");
    edit("endpoint", "https://erp.example.test");
    edit("database", "odoo");
    edit("companies", "1, 2");
    edit("models", "res.partner\nx_custom.order");
    findProps<ClickControl>(
      form.fields(),
      (props) => props.children === "settings.erp.addCredential",
    ).onClick();
    const credentialId = at(at(form.getDraft().connections, 0).credentials, 0).id;
    edit(`${credentialId}-name`, "Sales");
    edit(`${credentialId}-key`, crypto.randomUUID());
    findProps<{
      id: string;
      onChange: (event: { target: { selectedOptions: { value: string }[] } }) => void;
    }>(form.fields(), (props) => props.id === `erp-${id}-${credentialId}-users`).onChange({
      target: { selectedOptions: [{ value: "user-1" }] },
    });
    const parsed = parseErpDraft(form.getDraft(), defaultErpSettings());
    expect(parsed.issues).toEqual([]);
    if (!parsed.erp) throw new Error("Expected valid form");
    const client = new QueryClient();
    const mutation = new MutationObserver(client, erpMutationOptions(client, "owner"));
    await mutation.mutate(parsed.erp);
    expect(patch).toHaveBeenLastCalledWith({ erp: parsed.erp }, { headers: {} });
    expect(parsed.erp.connections[0]?.credentials[0]?.userIds).toEqual(["user-1"]);
    expect(parsed.erp.connections[0]?.companyIds).toEqual([1, 2]);
    client.clear();
  });

  it("opts a connection into writes only when the owner turns the toggle on", () => {
    const form = harness();
    form.add();
    const id = at(form.getDraft().connections, 0).id;
    const edit = (suffix: string, value: string) =>
      findProps<ValueControl>(
        form.fields(),
        (props) => props.id === `erp-${id}-${suffix}`,
      ).onChange({ target: { value } });
    const check = (suffix: string, checked: boolean) =>
      findProps<CheckboxControl>(
        form.fields(),
        (props) => props.id === `erp-${id}-${suffix}`,
      ).onChange({ target: { checked } });
    edit("name", "Silkode");
    edit("endpoint", "https://erp.example.test");
    edit("database", "odoo");
    edit("companies", "1");
    edit("models", "res.partner");
    findProps<ClickControl>(
      form.fields(),
      (props) => props.children === "settings.erp.addCredential",
    ).onClick();
    const credentialId = at(at(form.getDraft().connections, 0).credentials, 0).id;
    edit(`${credentialId}-name`, "Sales");
    edit(`${credentialId}-key`, crypto.randomUUID());
    check("enabled", true);

    // Read-only by default: a connection never proposes a write until opted in.
    let parsed = parseErpDraft(form.getDraft(), defaultErpSettings());
    expect(parsed.issues).toEqual([]);
    expect(parsed.erp?.connections[0]?.allowWrites).toBe(false);

    check("allowWrites", true);
    parsed = parseErpDraft(form.getDraft(), defaultErpSettings());
    expect(parsed.issues).toEqual([]);
    expect(parsed.erp?.connections[0]?.allowWrites).toBe(true);
  });

  it("masks keys, locks user assignment on access failure and displays validation errors", () => {
    const connection = createConnection();
    connection.credentials = [
      { ...createCredential(), name: "Saved", apiKey: "****", userIds: ["unknown-user"] },
    ];
    const html = renderToStaticMarkup(
      <IntegrationsForm
        draft={{ connections: [connection], defaultConnectionId: "" }}
        onChange={() => {}}
        users={[]}
        canAssignUsers={false}
        isBusy={false}
        isSaving={false}
        issues={[{ key: "keyRequired", connectionId: connection.id }]}
        testCredentials={{}}
        onTestCredential={() => {}}
        onTest={() => {}}
        onSave={() => {}}
      />,
    );
    expect(html).toContain('type="password"');
    expect(html).toContain('value="****"');
    expect(html).toContain('role="alert"');
    expect(html).toContain("settings.erp.keyRequired");
    expect(html).toContain('value="unknown-user"');
    expect(html).toMatch(/<select[^>]*multiple[^>]*disabled/);
  });

  it("does not submit twice while saving", () => {
    const form = harness();
    const props = findProps<{ onSubmit?: (event: { preventDefault: () => void }) => void }>(
      form.render({ isBusy: true, isSaving: true }),
      (props) => Boolean(props.onSubmit),
    );
    props.onSubmit?.({ preventDefault: () => {} });
    expect(form.onSave).not.toHaveBeenCalled();
  });

  it("tests the selected credential without submitting the form", () => {
    const form = harness();
    form.add();
    findProps<ClickControl>(
      form.fields(),
      (props) => props.children === "settings.erp.addCredential",
    ).onClick();
    const connection = at(form.getDraft().connections, 0);
    const credential = at(connection.credentials, 0);
    const rendered = form.render({ testCredentials: { [connection.id]: credential.id } });
    const props = findProps<ComponentProps<typeof ErpConnectionFields>>(
      rendered,
      (props) => props.connection?.id === connection.id,
    );
    findProps<ClickControl>(
      ErpConnectionFields(props),
      (control) => control.children === "settings.erp.test",
    ).onClick();
    expect(form.onTest).toHaveBeenCalledWith(connection.id, credential.id);
    expect(form.onSave).not.toHaveBeenCalled();
  });
});
