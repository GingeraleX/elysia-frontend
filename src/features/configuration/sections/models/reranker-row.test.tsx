/**
 * reranker-row.test.tsx — the re-ranker picker of the models section.
 *
 * The re-ranker is the one model choice that exists in BOTH stacks: the cloud
 * one asks a hosted API, the local one runs a cross-encoder on the box. It is
 * opt-in, so the row has to read "off" until the tenant picks a model — and it
 * has to read what the tenant picked afterwards, or the choice cannot be made
 * at all.
 *
 * These cases pin what the row shows and which key it writes: the backend
 * resolves the re-ranker from the contract's `CLOUD_RERANK_MODEL` /
 * `LOCAL_RERANK_MODEL`, so a row that wrote anything else would look right and
 * change nothing.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RERANK_MODEL_KEYS } from "@enviria/contracts";
import { RerankerRow } from "./reranker-row";
import { EMPTY_SETTINGS } from "@/lib/queries/config";
import type { BackendConfig, Settings } from "@/domain/objects";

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

function render(isCloud: boolean, settings: Partial<Settings>): string {
  return renderToStaticMarkup(
    <RerankerRow
      isCloud={isCloud}
      currentUserConfig={config(settings)}
      onUpdateSettings={() => {}}
    />,
  );
}

describe("the re-ranker picker", () => {
  it("is offered in both stacks", () => {
    // The cloud tab asks a hosted API and the local tab runs the weights on the
    // box: the row exists either way, only the list behind it changes.
    expect(render(true, {})).toContain("settings.models.rerankerModel");
    expect(render(false, {})).toContain("settings.models.rerankerModel");
  });

  it("says which stack it is in", () => {
    expect(render(true, {})).toContain("settings.models.rerankerModelCloud");
    expect(render(false, {})).toContain("settings.models.rerankerModelLocal");
  });

  it("shows the model the tenant chose", () => {
    // The label is the list's own, so a model the tenant saved reads as the
    // model it is rather than as a bare id. The key is the contract's, so a
    // row that read another one would show nothing here.
    expect(render(true, { [RERANK_MODEL_KEYS.cloud]: "rerank-v3.5" })).toContain("Rerank v3.5");
    expect(render(false, { [RERANK_MODEL_KEYS.local]: "Xenova/bge-reranker-base" })).toContain(
      "BGE Reranker Base",
    );
  });

  it("reads 'off' until the tenant picks one", () => {
    // Re-ranking costs one extra call per collection per turn, so the default
    // has to be "not chosen" rather than a model.
    expect(render(true, {})).toContain("settings.models.rerankerDisabled");
    expect(render(false, {})).toContain("settings.models.rerankerDisabled");
  });

  it("writes the key the backend reads", async () => {
    // The key names live in the contract, so the picker and the backend cannot
    // spell them differently: the row asks the contract which key this stack
    // uses rather than writing one out.
    const source = await Bun.file(new URL("./reranker-row.tsx", import.meta.url)).text();
    expect(source).toContain("RERANK_MODEL_KEYS");
    expect(source).not.toContain('"CLOUD_RERANK_MODEL"');
    expect(source).not.toContain('"LOCAL_RERANK_MODEL"');
  });
});
