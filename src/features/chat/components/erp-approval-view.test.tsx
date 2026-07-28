import { describe, expect, it, mock } from "bun:test";
import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ErpWriteProposal } from "@/lib/queries/erp-writes";

void mock.module("@/contexts/localization-context", () => ({
  useLocalization: () => ({
    t: (key: string, params?: Record<string, string | number>) =>
      params
        ? `${key}(${Object.entries(params)
            .map(([k, v]) => `${k}:${v}`)
            .join(",")})`
        : key,
  }),
}));
const { ErpApprovalView } = await import("./erp-approval-view");

function proposal(overrides: Partial<ErpWriteProposal> = {}): ErpWriteProposal {
  return {
    id: "w1",
    connectionId: "odoo",
    model: "project.task",
    method: "create",
    summary: "Add a todo",
    status: "pending",
    operations: [],
    ids: [],
    records: [],
    errorCode: null,
    createdAt: "2026-11-14T00:00:00.000Z",
    expiresAt: "2026-11-15T00:00:00.000Z",
    decidedAt: null,
    undoOf: null,
    ...overrides,
  };
}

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
  disabled?: boolean;
}

const base = {
  pending: [proposal()],
  decided: [],
  busy: false,
  error: false,
  undoError: false,
  onApprove: () => {},
  onCancel: () => {},
  onUndo: () => {},
};

describe("ERP approval card", () => {
  it("shows the staged change and wires approve and cancel to its id", () => {
    const onApprove = mock((_id: string) => {});
    const onCancel = mock((_id: string) => {});
    const node = ErpApprovalView({ ...base, onApprove, onCancel });
    const html = renderToStaticMarkup(node);
    expect(html).toContain("Add a todo");
    expect(html).toContain("project.task");
    expect(html).toContain("create");
    findProps<ClickControl>(node, (p) => p.children === "chat.erpApprovalApprove").onClick();
    findProps<ClickControl>(node, (p) => p.children === "chat.erpApprovalCancel").onClick();
    expect(onApprove).toHaveBeenCalledWith("w1");
    expect(onCancel).toHaveBeenCalledWith("w1");
  });

  it("shows the fields the write will input before the reader approves", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [
          proposal({
            method: "write",
            operations: [
              {
                method: "write",
                values: [
                  { name: "Demo Project", active: true, parent_id: null, tag_ids: [1, 7] },
                ],
                targetIds: [18],
              },
            ],
          }),
        ],
      }),
    );
    expect(html).toContain("chat.erpApprovalValues");
    expect(html).toContain("name");
    expect(html).toContain("Demo Project");
    expect(html).toContain("active");
    expect(html).toContain("true");
    expect(html).toContain("parent_id");
    expect(html).toContain("—");
    expect(html).toContain("#1, #7");
    expect(html).toContain("#18");
  });

  it("shows every record of a bulk create, each named by its own number", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [
          proposal({
            method: "create",
            operations: [
              {
                method: "create",
                values: [{ name: "First" }, { name: "Second" }],
                targetIds: [],
              },
            ],
          }),
        ],
      }),
    );
    expect(html).toContain("chat.erpApprovalRecord(n:1)");
    expect(html).toContain("chat.erpApprovalRecord(n:2)");
    expect(html).toContain("First");
    expect(html).toContain("Second");
  });

  it("shows one block per write, so a bulk reverse shows each record", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [
          proposal({
            method: "write",
            operations: [
              { method: "write", values: [{ name: "Old" }], targetIds: [18] },
              { method: "write", values: [{ name: "Older" }], targetIds: [4] },
            ],
          }),
        ],
      }),
    );
    expect(html).toContain("#18");
    expect(html).toContain("#4");
    expect(html).toContain("Old");
    expect(html).toContain("Older");
  });

  it("omits the staged-fields block when the proposal carries no readable write", () => {
    const html = renderToStaticMarkup(ErpApprovalView(base));
    expect(html).not.toContain("chat.erpApprovalValues");
  });

  it("locks both controls while a decision is in flight", () => {
    const html = renderToStaticMarkup(ErpApprovalView({ ...base, busy: true }));
    const approve = findProps<ClickControl>(
      ErpApprovalView({ ...base, busy: true }),
      (p) => p.children === "chat.erpApprovalApprove",
    );
    expect(approve.disabled).toBe(true);
    expect(html).toContain("disabled");
  });

  it("reports an executed write with the records it touched", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [proposal({ status: "executed", ids: [136] })],
      }),
    );
    expect(html).toContain("chat.erpApprovalCreated");
    expect(html).toContain("#136");
  });

  it("counts a bulk action instead of naming one record for the whole set", () => {
    const created = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [proposal({ status: "executed", ids: [136, 7, 9] })],
      }),
    );
    expect(created).toContain("chat.erpApprovalCreatedMany(count:3,ids:#136, #7, #9)");
    const updated = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [proposal({ status: "executed", method: "write", ids: [136, 7] })],
      }),
    );
    expect(updated).toContain("chat.erpApprovalUpdatedMany(count:2,ids:#136, #7)");
  });

  it("words an update differently from a create", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [proposal({ status: "executed", method: "write", ids: [136] })],
      }),
    );
    expect(html).toContain("chat.erpApprovalUpdated");
    expect(html).not.toContain("chat.erpApprovalCreated");
  });

  it("renders the read-back records as a table named by their display name", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [
          proposal({
            status: "executed",
            ids: [136],
            records: [{ id: 136, display_name: "Enviria Test Lead", name: "Enviria Test Lead" }],
          }),
        ],
      }),
    );
    expect(html).toContain("name:Enviria Test Lead");
    expect(html).toContain("<table");
    expect(html).toContain("Enviria Test Lead");
  });

  it("reports a failed write with the localized sentence for its safe code", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [proposal({ status: "failed", errorCode: "access_denied" })],
      }),
    );
    expect(html).toContain("chat.erpApprovalFailed");
    expect(html).toContain("chat.erpErrors.access_denied");
  });

  it("reports a failed write without a code as the plain notice", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [proposal({ status: "failed" })],
      }),
    );
    expect(html).toContain("chat.erpApprovalFailed");
    expect(html).not.toContain("chat.erpErrors.");
  });

  it("reports a cancelled write and a decision that could not be saved", () => {
    const cancelled = renderToStaticMarkup(
      ErpApprovalView({ ...base, pending: [], decided: [proposal({ status: "discarded" })] }),
    );
    expect(cancelled).toContain("chat.erpApprovalCancelled");
    const failed = renderToStaticMarkup(ErpApprovalView({ ...base, pending: [], error: true }));
    expect(failed).toContain("chat.erpApprovalError");
  });

  it("names each decided proposal so the persisted trace stays readable", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [
          proposal({ id: "d1", status: "discarded", summary: "Phase Cancel Test IT" }),
          proposal({ id: "d2", status: "executed", ids: [64], summary: "Phase C Test Lead IT" }),
        ],
      }),
    );
    expect(html).toContain("Phase Cancel Test IT");
    expect(html).toContain("Phase C Test Lead IT");
  });

  it("offers undo on an executed write and wires it to that id", () => {
    const onUndo = mock((_id: string) => {});
    const node = ErpApprovalView({
      ...base,
      pending: [],
      decided: [proposal({ id: "w1", status: "executed", ids: [136] })],
      onUndo,
    });
    expect(renderToStaticMarkup(node)).toContain("chat.erpApprovalUndo");
    findProps<ClickControl>(node, (p) => p.children === "chat.erpApprovalUndo").onClick();
    expect(onUndo).toHaveBeenCalledWith("w1");
  });

  it("locks the undo control while a decision is in flight", () => {
    const undo = findProps<ClickControl>(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [proposal({ status: "executed", ids: [136] })],
        busy: true,
      }),
      (p) => p.children === "chat.erpApprovalUndo",
    );
    expect(undo.disabled).toBe(true);
  });

  it("hides undo once its reverse is staged as a pending proposal", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [
          proposal({ id: "w9", method: "write", summary: "Undo: Add a todo", undoOf: "w1" }),
        ],
        decided: [proposal({ id: "w1", status: "executed", ids: [136] })],
      }),
    );
    expect(html).not.toContain(">chat.erpApprovalUndo<");
  });

  it("hides undo once its reverse has executed", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [
          proposal({ id: "w1", status: "executed", ids: [136] }),
          proposal({ id: "w9", method: "write", status: "executed", ids: [136], undoOf: "w1" }),
        ],
      }),
    );
    expect(html).not.toContain(">chat.erpApprovalUndo<");
  });

  it("words an executed reverse as undone, naming the record rather than the ids", () => {
    const html = renderToStaticMarkup(
      ErpApprovalView({
        ...base,
        pending: [],
        decided: [
          proposal({
            id: "w9",
            method: "write",
            status: "executed",
            ids: [136],
            undoOf: "w1",
            records: [{ id: 136, display_name: "Enviria Test Lead" }],
          }),
        ],
      }),
    );
    expect(html).toContain("chat.erpApprovalUndone");
    expect(html).toContain("name:Enviria Test Lead");
    expect(html).not.toContain("chat.erpApprovalUpdated");
    expect(html).not.toContain(">chat.erpApprovalUndo<");
  });

  it("reports an undo that could not be staged", () => {
    const html = renderToStaticMarkup(ErpApprovalView({ ...base, pending: [], undoError: true }));
    expect(html).toContain("chat.erpApprovalUndoUnavailable");
  });
});
