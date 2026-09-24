/**
 * components-consumption.test.ts — every switch in the Theme page does something.
 *
 * The theme's Components section offers a row per boolean in `ComponentsConfig`,
 * and `theme-data.test.ts` already proves that every boolean has a row. That
 * proved the editor is COMPLETE; it did not prove the editor's rows are
 * EFFECTIVE. A switch nothing reads is a switch with no consequence, and the
 * one that shipped did exactly that: "Chat Empty-State Blob" was written,
 * saved, persisted and previewed, and the chat mounted its blob regardless —
 * turning the switch off left the blob in the chat window's background.
 *
 * So the guard is on the other side of the editor: a boolean must be READ by
 * the application. Comments are stripped before the scan, because a docblock
 * that merely names the switch would otherwise satisfy it.
 */

import { describe, expect, it } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";
import { DEFAULT_THEME } from "./utils/theme-defaults";
import { COMPONENT_TOGGLE_FIELDS } from "./page/data/components";

/** The frontend package root, where the application's sources live. */
const root = join(import.meta.dir, "../../..");

/** The source trees an application component can live in. */
const sourceDirs = ["app", "src"];

/**
 * The source with its comments removed.
 *
 * A comment is where the switch is explained, so scanning it would report the
 * explanation as the read. Strings are kept: a `//` inside one (a URL) must
 * not start a comment.
 */
function withoutComments(text: string): string {
  return text.replace(
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g,
    (match, string) => (string ? string : ""),
  );
}

/** Every non-test source file of the application, with its comments stripped. */
async function applicationSources(): Promise<{ file: string; code: string }[]> {
  const files: { file: string; code: string }[] = [];
  for (const dir of sourceDirs) {
    const absolute = join(root, dir);
    for (const file of new Glob("**/*.{ts,tsx}").scanSync({
      cwd: absolute,
      absolute: true,
      onlyFiles: true,
    })) {
      // Test sources name the switches on purpose, to pin them.
      if (/\.test\.[jt]sx?$/.test(file)) continue;
      files.push({ file, code: withoutComments(await Bun.file(file).text()) });
    }
  }
  return files;
}

/** The switches the Components section offers: the booleans of the config. */
const switches = Object.entries(DEFAULT_THEME.components)
  .filter(([, value]) => typeof value === "boolean")
  .map(([key]) => key);

describe("the theme's component switches", () => {
  it("are each read by the application", async () => {
    const sources = await applicationSources();
    const unread: string[] = [];
    for (const key of switches) {
      // A read is a property access on the field. The definition sites write
      // the field as an object key ("showBlobInChat: false") or as a quoted
      // type member, so they cannot pass for a read.
      const read = new RegExp(`\\.${key}\\b`);
      const found = sources.some((source) => read.test(source.code));
      if (!found) unread.push(key);
    }
    expect(unread).toEqual([]);
  });

  it("covers exactly the switches the Components section offers", () => {
    // The guard and the editor must agree on the set: a boolean added to the
    // config without a row would otherwise be silently uncovered by both.
    const declared = COMPONENT_TOGGLE_FIELDS.map((field) => field.key);
    expect([...switches].sort()).toEqual([...declared].sort());
  });
});
