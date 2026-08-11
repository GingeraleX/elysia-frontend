/**
 * agent-section.test.tsx — the agent section's tenant-level toggles.
 *
 * The raw-turn audit is a tenant capability: the backend buffers the prompt and
 * the raw answer of every turn only when the tenant's settings say so. There
 * was no control for it, so the capability was unreachable — the audit panel
 * could only ever answer "not available", and the reason (the capability was
 * off) read exactly like every other reason (not signed in, wrong tenant, the
 * request never reached the backend).
 *
 * These cases pin what the section shows: the toggle exists, it carries the
 * tenant's current value, it stays out of the per-conversation config view
 * where a tenant setting does not belong, and it writes the key the backend
 * reads.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  RAW_AUDIT_TTL_BOUNDS,
  RAW_AUDIT_TTL_DEFAULT_MINUTES,
  TIMEOUT_BOUNDS,
} from "@enviria/contracts";
import AgentSection from "./agent-section";
import { asSettings, EMPTY_FRONTEND_CONFIG, EMPTY_SETTINGS } from "@/lib/queries/config";
import type { BackendConfig, FrontendConfig, Settings } from "@/domain/objects";

/** A saved tenant config with the settings under test. */
function config(settings: Partial<Settings>): BackendConfig {
  return {
    id: "cfg-1",
    name: "Default",
    style: "",
    agent_description: "",
    end_goal: "",
    branch_initialisation: "",
    settings: { ...EMPTY_SETTINGS, ...settings },
  };
}

function render(
  settings: Partial<Settings>,
  showTenantToggles = true,
  isDefaultConfig = true,
): string {
  return renderToStaticMarkup(
    <AgentSection
      currentUserConfig={config(settings)}
      onUpdateFields={() => {}}
      onUpdateSettings={() => {}}
      showTenantToggles={showTenantToggles}
      isDefaultConfig={isDefaultConfig}
    />,
  );
}

/** How many checkboxes the markup carries, and how many of them are checked. */
function checkboxes(markup: string): { total: number; checked: number } {
  const total = markup.match(/role="checkbox"/g)?.length ?? 0;
  const checked = markup.match(/aria-checked="true"/g)?.length ?? 0;
  return { total, checked };
}

describe("the agent section's tenant toggles", () => {
  it("offers the raw-turn audit, the reflection, the feedback toggle, the two thinking toggles and the cross-session recall", () => {
    const markup = render({});
    expect(markup).toContain("settings.agent.rawAudit");
    expect(markup).toContain("settings.agent.reflection");
    expect(markup).toContain("settings.agent.improveOverTime");
    expect(markup).toContain("settings.agent.thinkingCapture");
    expect(markup).toContain("settings.agent.routerThinkingCapture");
    expect(markup).toContain("settings.agent.crossSessionRecall");
    expect(checkboxes(markup).total).toBe(7);
  });

  it("shows the tenant's current value, not a hard-coded off", () => {
    // The decoder copies only the keys its template declares, so a key the
    // template omits is dropped from every config it builds and the toggle
    // would read "off" whatever the tenant had saved.
    const on = checkboxes(
      render({ USE_FEEDBACK: true, RAW_AUDIT_ENABLED: true, SHOW_MODE_SWITCH: false }),
    );
    expect(on.checked).toBe(2);

    const off = checkboxes(
      render({ USE_FEEDBACK: true, RAW_AUDIT_ENABLED: false, SHOW_MODE_SWITCH: false }),
    );
    expect(off.checked).toBe(1);
  });

  it("shows the tenant's thinking capture as it was saved", () => {
    // The two thinking toggles gate the CoT capture: the answering model's
    // chain and the router's chain. Both are off by default, and a toggle
    // that ignored the saved value would either hide a capture that ran or
    // promise one that did not. The feedback toggle is switched off in both
    // renders so the count is about the thinking toggles alone.
    const on = checkboxes(
      render({
        USE_FEEDBACK: false,
        COMPLEX_USE_REASONING: true,
        BASE_USE_REASONING: true,
        SHOW_MODE_SWITCH: false,
      }),
    );
    expect(on.checked).toBe(2);

    const off = checkboxes(render({ USE_FEEDBACK: false, SHOW_MODE_SWITCH: false }));
    expect(off.checked).toBe(0);
  });

  it("keeps the capability the tenant saved, through the decoder", () => {
    // The decoder copies only the keys its template declares, so a key the
    // template omits is dropped from every config it builds: the tenant's
    // saved value would never reach the toggle. This is the case that fails
    // when `RAW_AUDIT_ENABLED` is missing from the template.
    expect(asSettings({ RAW_AUDIT_ENABLED: true }).RAW_AUDIT_ENABLED).toBe(true);
    expect(asSettings({ RAW_AUDIT_ENABLED: false }).RAW_AUDIT_ENABLED).toBe(false);
  });

  it("keeps the thinking capture the tenant saved, through the decoder", () => {
    // Same failure mode as the audit: a key the template omits never reaches
    // the toggle, so the tenant could never turn the capture on.
    expect(asSettings({ COMPLEX_USE_REASONING: true }).COMPLEX_USE_REASONING).toBe(true);
    expect(asSettings({ BASE_USE_REASONING: true }).BASE_USE_REASONING).toBe(true);
    expect(asSettings({}).COMPLEX_USE_REASONING).toBe(false);
    expect(asSettings({}).BASE_USE_REASONING).toBe(false);
  });

  it("keeps the reflection the tenant saved, through the decoder", () => {
    // The reflection costs a model call per turn, so the tenant has to be able
    // to turn it on — and the key has to survive the decoder for the toggle to
    // show it.
    expect(asSettings({ REFLECTION_ENABLED: true }).REFLECTION_ENABLED).toBe(true);
    expect(asSettings({ REFLECTION_ENABLED: false }).REFLECTION_ENABLED).toBe(false);
    expect(asSettings({}).REFLECTION_ENABLED).toBe(false);
  });

  it("shows the reflection as the tenant saved it", () => {
    // The reflection toggle is off by default: a turn that spends an extra
    // model call without being asked to would be a surprise.
    const off = checkboxes(render({ USE_FEEDBACK: false, SHOW_MODE_SWITCH: false }));
    expect(off.checked).toBe(0);

    const on = checkboxes(
      render({ USE_FEEDBACK: false, REFLECTION_ENABLED: true, SHOW_MODE_SWITCH: false }),
    );
    expect(on.checked).toBe(1);
  });

  it("keeps the cross-session recall the tenant saved, through the decoder", () => {
    // Same failure mode as the audit and the reflection: a key the template
    // omits never reaches the toggle, so the capability could not be turned on.
    expect(asSettings({ CROSS_SESSION_RECALL: true }).CROSS_SESSION_RECALL).toBe(true);
    expect(asSettings({ CROSS_SESSION_RECALL: false }).CROSS_SESSION_RECALL).toBe(false);
    expect(asSettings({}).CROSS_SESSION_RECALL).toBe(false);
  });

  it("shows the cross-session recall as the tenant saved it", () => {
    const off = checkboxes(render({ USE_FEEDBACK: false, SHOW_MODE_SWITCH: false }));
    expect(off.checked).toBe(0);

    const on = checkboxes(
      render({ USE_FEEDBACK: false, CROSS_SESSION_RECALL: true, SHOW_MODE_SWITCH: false }),
    );
    expect(on.checked).toBe(1);
  });

  it("keeps the tenant's own capabilities out of the per-conversation config view", () => {
    // The tree config view edits a conversation, not the tenant: a tenant toggle
    // there would write a tenant key into a tree.
    const markup = render({}, false);
    expect(markup).not.toContain("settings.agent.rawAudit");
    expect(markup).not.toContain("settings.agent.reflection");
    expect(markup).not.toContain("settings.agent.improveOverTime");
    expect(markup).not.toContain("settings.agent.thinkingCapture");
    expect(markup).not.toContain("settings.agent.routerThinkingCapture");
    expect(markup).not.toContain("settings.agent.showModeSwitch");
  });

  it("offers the cross-session recall in the per-conversation config view too", () => {
    // The reader sets the tenant default in Settings and scopes it to one
    // conversation here. A toggle that only existed in Settings would leave the
    // per-chat override the backend reads unreachable.
    const markup = render({}, false);
    expect(markup).toContain("settings.agent.crossSessionRecall");
    expect(checkboxes(markup).total).toBe(1);
  });

  it("shows the conversation's own cross-session value, not the tenant's", () => {
    const on = checkboxes(render({ USE_FEEDBACK: false, CROSS_SESSION_RECALL: true }, false));
    expect(on.checked).toBe(1);

    const off = checkboxes(render({ USE_FEEDBACK: false, CROSS_SESSION_RECALL: false }, false));
    expect(off.checked).toBe(0);
  });

  it("writes the key the backend reads", async () => {
    const source = await Bun.file(new URL("./agent-section.tsx", import.meta.url)).text();
    // The backend resolves the capability from `RAW_AUDIT_ENABLED`; a toggle
    // that wrote anything else would look right and switch nothing on.
    expect(source).toContain('"RAW_AUDIT_ENABLED"');
    // Same for the two thinking toggles: the backend reads `COMPLEX_USE_REASONING`
    // for the answering model and `BASE_USE_REASONING` for the router.
    expect(source).toContain('"COMPLEX_USE_REASONING"');
    expect(source).toContain('"BASE_USE_REASONING"');
    // Same for the reflection: the backend reads `REFLECTION_ENABLED`.
    expect(source).toContain('"REFLECTION_ENABLED"');
    // And for the cross-session recall, in both scopes: one key, one meaning.
    expect(source).toContain('"CROSS_SESSION_RECALL"');
    // And for the sidebar switch: the backend reads `SHOW_MODE_SWITCH` from
    // the tenant's configuration, so a toggle that wrote anything else would
    // look right and hide nothing.
    expect(source).toContain('"SHOW_MODE_SWITCH"');
  });
});

describe("the agent section's sidebar switch", () => {
  it("offers the switch where the tenant's default configuration is open", () => {
    // The switch belongs to the tenant, and the backend reads it from the
    // tenant's default configuration — the same row that carries the mode.
    const markup = render({});
    expect(markup).toContain("settings.agent.showModeSwitch");
    expect(markup).toContain("settings.agent.showModeSwitchDescription");
  });

  it("keeps the switch out of a configuration the backend does not read it from", () => {
    // Another configuration of the same tenant: a toggle there would write a
    // key nothing reads, and the owner would watch the sidebar ignore it.
    const markup = render({}, true, false);
    expect(markup).not.toContain("settings.agent.showModeSwitch");
  });

  it("shows the switch as the tenant saved it", () => {
    // The feedback toggle is switched off in both renders, so the count is
    // about the switch alone.
    const off = checkboxes(render({ USE_FEEDBACK: false, SHOW_MODE_SWITCH: false }));
    expect(off.checked).toBe(0);

    const on = checkboxes(render({ USE_FEEDBACK: false, SHOW_MODE_SWITCH: true }));
    expect(on.checked).toBe(1);
  });

  it("keeps the switch the tenant saved, through the decoder", () => {
    // The decoder copies only the keys its template declares, so a key the
    // template omits never reaches the toggle: the tenant could never turn
    // the switch off. This is the case that fails when `SHOW_MODE_SWITCH` is
    // missing from the template.
    expect(asSettings({ SHOW_MODE_SWITCH: false }).SHOW_MODE_SWITCH).toBe(false);
    expect(asSettings({ SHOW_MODE_SWITCH: true }).SHOW_MODE_SWITCH).toBe(true);
    expect(asSettings({}).SHOW_MODE_SWITCH).toBe(true);
  });
});

describe("the agent section's raw-audit retention", () => {
  it("offers the retention only while the audit is on", () => {
    // A retention for a capability that is off configures nothing; the field
    // appears with the toggle so the two read as one decision.
    expect(render({ RAW_AUDIT_ENABLED: true })).toContain("settings.agent.rawAuditTtl");
    expect(render({ RAW_AUDIT_ENABLED: false })).not.toContain("settings.agent.rawAuditTtl");
    expect(render({})).not.toContain("settings.agent.rawAuditTtl");
  });

  it("keeps the retention out of the per-conversation config view", () => {
    // Same rule as the toggle: the tree view edits a conversation, and a
    // retention written there would land on a tenant key.
    expect(render({ RAW_AUDIT_ENABLED: true }, false)).not.toContain("settings.agent.rawAuditTtl");
  });

  it("shows the tenant's saved retention, and the default when none was saved", () => {
    expect(render({ RAW_AUDIT_ENABLED: true, RAW_AUDIT_TTL_MINUTES: 45 })).toContain('value="45"');
    expect(render({ RAW_AUDIT_ENABLED: true })).toContain(
      `value="${RAW_AUDIT_TTL_DEFAULT_MINUTES}"`,
    );
  });

  it("states the unit and the range the backend accepts", () => {
    const markup = render({ RAW_AUDIT_ENABLED: true });
    expect(markup).toContain(">min<");
    expect(markup).toContain(`min="${RAW_AUDIT_TTL_BOUNDS.minimum}"`);
    expect(markup).toContain(`max="${RAW_AUDIT_TTL_BOUNDS.maximum}"`);
  });

  it("keeps the retention the tenant saved, through the decoder", () => {
    // The decoder copies only the keys its template declares: a key the template
    // omits never reaches the field, so it would always show the default.
    expect(asSettings({ RAW_AUDIT_TTL_MINUTES: 45 }).RAW_AUDIT_TTL_MINUTES).toBe(45);
    expect(asSettings({}).RAW_AUDIT_TTL_MINUTES).toBe(RAW_AUDIT_TTL_DEFAULT_MINUTES);
  });

  it("writes the key the backend reads", async () => {
    const source = await Bun.file(new URL("./agent-section.tsx", import.meta.url)).text();
    expect(source).toContain('"RAW_AUDIT_TTL_MINUTES"');
  });
});

describe("the agent section's time budgets", () => {
  /** The section with a saved frontend config behind it. */
  function withBudgets(
    frontend: Partial<FrontendConfig>,
    showTenantToggles = true,
    onUpdateFrontend: (key: string, value: unknown) => void = () => {},
  ): string {
    return renderToStaticMarkup(
      <AgentSection
        currentUserConfig={config({})}
        currentFrontendConfig={{ ...EMPTY_FRONTEND_CONFIG, ...frontend }}
        onUpdateFields={() => {}}
        onUpdateSettings={() => {}}
        onUpdateFrontend={onUpdateFrontend}
        showTenantToggles={showTenantToggles}
      />,
    );
  }

  it("offers both budgets where the agent's behaviour is configured", () => {
    // They bound the agent's walk and the reader's own requests. Filed under
    // the vector database they read as storage tuning, which is what they are
    // not: nothing here talks to Weaviate.
    const markup = withBudgets({});
    expect(markup).toContain("settings.agent.treeTimeout");
    expect(markup).toContain("settings.agent.clientTimeout");
  });

  it("states the unit and the range the backend accepts, in the reader's unit", () => {
    // The stored number is milliseconds; the field speaks seconds. A field that
    // says nothing about its unit is how `10` came to mean ten seconds to a
    // reader and ten milliseconds to the walk — so the range is converted too,
    // and a value the form offers is a value the backend accepts.
    const markup = withBudgets({});
    expect(markup).toContain(">s<");
    expect(markup).not.toContain(">ms<");
    expect(markup).toContain(`min="${TIMEOUT_BOUNDS.tree_timeout.minimum / 1000}"`);
    expect(markup).toContain(`max="${TIMEOUT_BOUNDS.tree_timeout.maximum / 1000}"`);
    expect(markup).toContain(`max="${TIMEOUT_BOUNDS.client_timeout.maximum / 1000}"`);
  });

  it("shows the tenant's saved budget, not a hard-coded default", () => {
    expect(withBudgets({ tree_timeout: 120_000 })).toContain('value="120"');
    expect(withBudgets({ client_timeout: 45_000 })).toContain('value="45"');
  });

  it("shows a budget that is not a whole number of seconds as it was saved", () => {
    // Rounding on the way in would rewrite the tenant's value on the next save.
    expect(withBudgets({ tree_timeout: 1_240 })).toContain('value="1.24"');
  });

  it("accepts a fraction of a second, which a whole-second step would refuse", () => {
    // A number input steps by 1 unless told otherwise, so `1.24` would be a
    // step mismatch the browser reports as an invalid field.
    expect(withBudgets({ tree_timeout: 1_240 })).toContain('step="any"');
  });

  it("keeps the tenant's budgets out of the per-conversation config view", () => {
    // Same rule as the capability toggles: the tree view edits a conversation,
    // and a budget written there would land on a tenant key.
    const markup = withBudgets({}, false);
    expect(markup).not.toContain("settings.agent.treeTimeout");
    expect(markup).not.toContain("settings.agent.clientTimeout");
  });

  it("leaves the budgets out when the caller cannot write them", () => {
    // The section is also rendered without a frontend-config writer. A field
    // that saved nothing would look editable and silently discard the change.
    const markup = renderToStaticMarkup(
      <AgentSection currentUserConfig={config({})} onUpdateFields={() => {}} />,
    );
    expect(markup).not.toContain("settings.agent.treeTimeout");
    expect(markup).not.toContain("settings.agent.clientTimeout");
  });

  it("writes the keys the backend reads, in the unit the backend stores", async () => {
    const source = await Bun.file(new URL("./agent-section.tsx", import.meta.url)).text();
    expect(source).toContain('"tree_timeout"');
    expect(source).toContain('"client_timeout"');
    // The field speaks seconds and the store counts milliseconds. This suite
    // renders to markup, so the write is pinned at its source: a field that
    // saved the number it displayed would divide every budget by a thousand.
    expect(source).toContain("secondsToMs(");
    expect(source).toContain("msToSeconds(");
  });
});
