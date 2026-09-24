/**
 * raw-audit-call.test.tsx — the unit a model call's duration is printed in.
 *
 * The header carries the duration beside the model, and it is read next to the
 * waterfall on the Timing page. Both count the same milliseconds; a reader who
 * saw `1240 ms` here and `1.24 s` there had to convert one of them by hand.
 */
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { RawAuditCall } from "@/lib/api/get-raw-audit";
import RawAuditCallBlock from "./raw-audit-call";

function call(duration_ms: number): string {
  const audit: RawAuditCall = {
    id: "call-1",
    kind: "answer",
    model: "gpt-4o",
    provider: "openai",
    url: "https://api.openai.com/v1/chat/completions",
    request: "{}",
    response: "{}",
    started_at: 0,
    duration_ms,
    error: "",
  };
  return renderToStaticMarkup(<RawAuditCallBlock call={audit} />);
}

describe("the duration of one model call", () => {
  it("reads as seconds, keeping the fraction", () => {
    expect(call(1_240)).toContain("1.24 s");
    expect(call(120_000)).toContain("120 s");
  });

  it("never prints the milliseconds it was given", () => {
    const markup = call(1_240);
    expect(markup).not.toContain("1240");
    expect(markup).not.toContain(" ms");
  });
});
