import { describe, expect, it } from "bun:test";
import type { EdgePayload } from "@enviria/contracts";
import { isErpReadInFlight } from "./chat";

const edge = (to: string): EdgePayload => ({
  from: "root",
  to,
  reasoning: "",
  tree_index: 0,
  reset_tree: false,
});

describe("isErpReadInFlight", () => {
  it("is false before the turn has routed", () => {
    expect(isErpReadInFlight(undefined)).toBe(false);
    expect(isErpReadInFlight([])).toBe(false);
  });

  it("is true while the last hop targets the Silkode tool node", () => {
    expect(isErpReadInFlight([edge("silkode")])).toBe(true);
    expect(isErpReadInFlight([edge("silkode"), edge("silkode")])).toBe(true);
  });

  it("is false once the walk reaches the answer leaf or another tool", () => {
    expect(isErpReadInFlight([edge("silkode"), edge("silkode_text_response")])).toBe(false);
    expect(isErpReadInFlight([edge("query")])).toBe(false);
  });
});
