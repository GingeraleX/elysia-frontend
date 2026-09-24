import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import {
  MAX_DISPLACEMENT,
  MAX_DISTORTION,
  canSendQuery,
  chatBarClearance,
  chatBarKind,
  nextDisplacement,
  nextDistortion,
  runningQueryId,
  scrollPolicy,
  transcriptSize,
} from "./chat-page-rules";
import { CHAT_MODE_BAR_CLEARANCE } from "@/features/chat/chat-mode-bar";

/**
 * Characterization for the chat-page composer rules.
 *
 * Both branches of the send-guard and both blob-strength clamps
 * used to be inline arrow functions in a 509-line view; extracting
 * them here makes "empty message cannot be sent" and "a big wheel
 * delta saturates at the ceiling" assertions rather than visual
 * checks.
 */

describe("canSendQuery", () => {
  it("accepts a non-empty query with no in-flight turn", () => {
    expect(canSendQuery("hello", "")).toBe(true);
  });

  it("rejects an empty query", () => {
    expect(canSendQuery("", "")).toBe(false);
  });

  it("rejects a whitespace-only query, matching what the composer trims before send", () => {
    expect(canSendQuery("   \n\t", "")).toBe(false);
  });

  it("rejects a non-empty query while a turn is streaming", () => {
    expect(canSendQuery("hello", "thinking…")).toBe(false);
  });

  it("rejects both a whitespace query AND an in-flight turn", () => {
    expect(canSendQuery("  ", "running")).toBe(false);
  });
});

describe("runningQueryId", () => {
  const turn = (index: number, finished: boolean) => ({ index, finished });

  it("names nothing when there is no turn to stop", () => {
    expect(runningQueryId({})).toBeNull();
  });

  it("names nothing once every turn is finished", () => {
    expect(runningQueryId({ q1: turn(0, true), q2: turn(1, true) })).toBeNull();
  });

  it("names the turn that is still running", () => {
    expect(runningQueryId({ q1: turn(0, true), q2: turn(1, false) })).toBe("q2");
  });

  it("names the newest running turn, not the first one it meets", () => {
    // A reload mid-turn can leave an older turn unfinished too. The stop
    // belongs to the turn the reader is watching — the last one in the thread.
    expect(runningQueryId({ q1: turn(0, false), q2: turn(1, false) })).toBe("q2");
  });

  it("reads the transcript order, not the order the keys arrive in", () => {
    expect(runningQueryId({ q2: turn(1, false), q1: turn(0, false) })).toBe("q2");
  });
});

describe("nextDisplacement / nextDistortion", () => {
  it("increments by the delta when there is room under the ceiling", () => {
    expect(nextDisplacement(0.04, 0.01)).toBeCloseTo(0.05);
    expect(nextDistortion(0.1, 0.05)).toBeCloseTo(0.15);
  });

  it("clamps at 0.1 for displacement", () => {
    expect(nextDisplacement(0.09, 0.05)).toBe(MAX_DISPLACEMENT);
  });

  it("clamps at 0.3 for distortion", () => {
    expect(nextDistortion(0.28, 0.1)).toBe(MAX_DISTORTION);
  });

  it("accepts a negative delta (a wheel scroll in the opposite direction)", () => {
    expect(nextDisplacement(0.05, -0.01)).toBeCloseTo(0.04);
    // A negative delta below the ceiling still clamps to the ceiling
    // only from ABOVE, so a subtractive step never grows the value.
    expect(nextDisplacement(0.1, -0.01)).toBeCloseTo(0.09);
  });

  it("leaves an already-saturated value at the ceiling", () => {
    expect(nextDisplacement(MAX_DISPLACEMENT, 0.01)).toBe(MAX_DISPLACEMENT);
    expect(nextDistortion(MAX_DISTORTION, 0.01)).toBe(MAX_DISTORTION);
  });
});

describe("transcriptSize / scrollPolicy", () => {
  const size = (queries: number, messages: number) => ({ queries, messages });

  it("measures turns and the messages they hold", () => {
    expect(
      transcriptSize({
        q1: { messages: ["a", "b"] },
        q2: { messages: ["c"] },
      }),
    ).toEqual(size(2, 3));
    expect(transcriptSize({})).toEqual(size(0, 0));
  });

  it("forces the bottom when a new turn lands", () => {
    expect(scrollPolicy(size(1, 4), size(2, 5))).toBe("force");
  });

  it("follows a growing answer only as a follow, not a force", () => {
    expect(scrollPolicy(size(1, 4), size(1, 6))).toBe("follow");
  });

  it("stays put when a vote changes a turn without growing it", () => {
    // A feedback update replaces the query object but adds no turn and no
    // message: the reader's scroll position must not move.
    expect(scrollPolicy(size(2, 9), size(2, 9))).toBe("stay");
  });

  it("stays put when the transcript shrinks (a conversation switch)", () => {
    // The switch has its own jump-to-bottom; the growth policy must not force
    // a second scroll on the smaller transcript.
    expect(scrollPolicy(size(4, 20), size(1, 3))).toBe("stay");
  });
});

describe("the chat bar a layout carries", () => {
  it("slides the Enviria layout's bar in and out", () => {
    // The Enviria bar is a panel that arrives and leaves, so it has a handle.
    expect(chatBarKind("enviria")).toBe("slider");
  });

  it("gives the classic layout the fixed dropdown", () => {
    // Nothing slides there, so the bar is a dropdown the way upstream had it.
    expect(chatBarKind("default")).toBe("dropdown");
  });

  it("reserves room under the floating bar only", () => {
    // The Enviria bar floats over the content, so the content keeps its
    // distance — the turn picker would start underneath it otherwise.
    expect(chatBarClearance("slider")).toBe(CHAT_MODE_BAR_CLEARANCE);
  });

  it("reserves nothing under the classic bar", () => {
    // The classic bar is a row of its own: it has already taken the space it
    // needs, and reserving it a second time left a hole above the reasoning
    // view's first panel.
    expect(chatBarClearance("dropdown")).toBe("0px");
  });
});

describe("the chat area's blob", () => {
  // The theme's "Chat Empty-State Blob" switch is honoured by the backdrop
  // component, so the view has to paint its blob THROUGH that component. A
  // view that mounts the scene itself would keep the blob on screen whatever
  // the switch says — the defect this wiring pins.
  const view = readFileSync(new URL("./chat-page.tsx", import.meta.url), "utf8");

  it("paints the blob through the backdrop, never by mounting the scene itself", () => {
    const opened = view.split("<ChatBlobBackdrop").length - 1;
    const closed = view.split("</ChatBlobBackdrop>").length - 1;
    // Every backdrop the view opens is closed, so the removal below is exact.
    expect(opened).toBe(closed);
    expect(opened).toBeGreaterThan(0);

    const withoutBackdrops = view.replace(/<ChatBlobBackdrop[\s\S]*?<\/ChatBlobBackdrop>/g, "");
    expect(withoutBackdrops).not.toContain("<AbstractSphereScene");
  });
});

describe("dead dev leftovers stay out of the chat page", () => {
  // The upstream debug view fetched POST /api/get_debug, which no backend
  // ever registered here — opening it threw a runtime 404. The dev route
  // override sent route/mimick on the socket, which the Bun turn handler
  // reads into its payload type and then ignores. Both were removed; these
  // guards pin the removal at the source so neither half-reappears.
  const view = readFileSync(new URL("./chat-page.tsx", import.meta.url), "utf8");
  const bar = readFileSync(new URL("../features/chat/chat-mode-bar.tsx", import.meta.url), "utf8");
  const input = readFileSync(new URL("../features/chat/query-input.tsx", import.meta.url), "utf8");

  it("chat page holds no debug view", () => {
    expect(view).not.toContain("fetchDebug");
    expect(view).not.toContain("debugging/debug");
  });

  it("mode bar offers no debug segment", () => {
    expect(bar).not.toContain("isDebugBuild");
    expect(bar).not.toContain('"debug"');
  });

  it("composer sends without route or mimick", () => {
    expect(input).not.toContain("setMimick");
    expect(input).not.toContain("Route (dev)");
    expect(input).toContain("handleSendQuery(_query);");
  });
});
