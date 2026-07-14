/**
 * display-context.test.tsx — the collection a display reads its records from.
 *
 * Asserted through a server render on purpose: effects never run there, so a
 * name that only an effect could have produced renders as empty. It used to be
 * mirrored into state by an effect keyed on the payload prop, and that prop is
 * a fresh object on every streamed chunk — so every chunk scheduled an update
 * from inside the passive-effect flush, which is the counter React reports as
 * "Maximum update depth exceeded" while an answer is being written.
 */
import { describe, expect, it } from "bun:test";
import { useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DisplayContext, DisplayProvider } from "./display-context";
import type { ChatPayloadMetadata, ResultPayload } from "@/domain/chat";

/** A child of the provider, reduced to the name it was given. */
const Probe = () => {
  const { currentCollectionName } = useContext(DisplayContext);
  return <span>{currentCollectionName === "" ? "(none)" : currentCollectionName}</span>;
};

const render = (payload: ResultPayload | null) =>
  renderToStaticMarkup(
    <DisplayProvider payload={payload}>
      <Probe />
    </DisplayProvider>,
  );

const payloadWith = (metadata: ChatPayloadMetadata | null): ResultPayload => ({
  type: "table",
  metadata,
  code: null,
  objects: [],
});

describe("the collection a display reads its records from", () => {
  it("is named by the payload at first render", () => {
    expect(render(payloadWith({ collection_name: "invoices" }))).toContain("invoices");
  });

  it("is empty for a payload that names no collection", () => {
    expect(render(payloadWith({ title: "Summary" }))).toContain("(none)");
  });

  it("is empty while there is no payload at all", () => {
    expect(render(null)).toContain("(none)");
  });
});
