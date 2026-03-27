/**
 * contact.test.ts — the one exit from the page.
 *
 * Every call to action on the landing page opens the same Telegram link with a
 * different pre-filled sentence, and the brand name is interpolated into it. So
 * two things have to hold at once: the message survives brands with spaces,
 * accents or an ampersand, and the link stays a single well-formed query — a
 * raw `&` would silently truncate the message a prospect wrote.
 */

import { describe, expect, it } from "bun:test";
import { contactLink } from "./contact";

const PREFIX = "https://t.me/gingerale0x?text=";

const messageOf = (link: string) => decodeURIComponent(link.slice(PREFIX.length));

describe("contactLink", () => {
  it("addresses the contact channel with one query parameter", () => {
    const link = contactLink("Hi");
    expect(link.startsWith(PREFIX)).toBe(true);
    expect(link).toBe(`${PREFIX}Hi`);
  });

  it("round-trips a brand name with spaces and accents", () => {
    const text = "Hi, I have a question about Caffè delle Alpi";
    expect(messageOf(contactLink(text))).toBe(text);
  });

  it("keeps ampersands and question marks inside the message", () => {
    // the bug this guards: a hand-escaped %20 left `&` raw, so everything after
    // it became a second parameter and never reached the recipient
    const text = "Hi, is S&M > Q&A? about Nordwind & Co";
    const link = contactLink(text);
    expect(link.indexOf("&", PREFIX.length)).toBe(-1);
    expect(messageOf(link)).toBe(text);
  });

  it("encodes the newline out of the URL", () => {
    const link = contactLink("line one\nline two");
    expect(link.includes("\n")).toBe(false);
    expect(messageOf(link)).toBe("line one\nline two");
  });
});
