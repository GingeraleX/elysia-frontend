import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LocalizationProvider } from "@/contexts/localization-context";
import ChatStatusRow from "./chat-status-row";

describe("Silkode tool status", () => {
  it("renders a localized reading status instead of a raw tool identifier", () => {
    const html = renderToStaticMarkup(
      <LocalizationProvider initialLocale="it">
        <ChatStatusRow status="silkode" />
      </LocalizationProvider>,
    );
    expect(html).toContain("Lettura dei record Silkode");
    expect(html).not.toContain(">silkode<");
  });
  it("preserves already localized server statuses", () => {
    const html = renderToStaticMarkup(<ChatStatusRow status="Lettura in corso" />);
    expect(html).toContain("Lettura in corso");
  });
});
