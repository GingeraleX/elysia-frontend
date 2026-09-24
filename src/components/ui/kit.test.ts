/**
 * kit.test.ts — the shared UI library has to behave like a library.
 *
 * The properties checked here are properties of the repository rather than of a
 * component: a test that renders a button cannot tell whether the application
 * has one button or two hundred copies of it.
 *
 * First, every module of the kit is used by more than one place. A shared
 * element that only one screen renders is not a shared element — it is that
 * screen's element, written in the shared folder, and it will drift. The
 * threshold is two, because one is the case this check exists to catch.
 *
 * Second, the library is the only one. An element that is defined twice has
 * two appearances, and the appearance a reader sees depends on which page they
 * opened.
 *
 * Third, the surfaces that have to look like the rest of the application do not
 * draw their own colours. The import page used to warn in `amber-400` while the
 * dashboard warned in the `warning` token, which is exactly the complaint this
 * library was written to answer: two pages, one application, two sets of
 * colours. A theme token — `accent`, `warning`, `primary` — is what a surface
 * must use; a palette step is a fixed colour that no tenant can re-theme.
 */

import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  applicationSourceFiles,
  importersOf,
  packageRoot,
  paletteOffences,
  readSource,
  unreachableModules,
  withoutComments,
} from "../../../tests/support/source-scan";

/**
 * The Enviria-owned modules of the shared UI library.
 *
 * The shadcn primitives in this folder are a different matter: they are
 * generated, and a primitive that only one page uses is still the primitive
 * that page is expected to use. The kit is the application's own elements, and
 * those have to earn their place.
 */
const KIT_MODULES = ["panel", "notice", "field", "empty-state", "status"] as const;

/**
 * The elements the kit owns.
 *
 * Two places may not define an element of this list. A duplicate is not a
 * convenience: it is a second appearance, and the two drift apart the moment
 * one of them is touched.
 */
const KIT_ELEMENTS = [
  "Panel",
  "PanelHeader",
  "PanelIcon",
  "PanelEyebrow",
  "PanelTitle",
  "PanelBody",
  "PanelFooter",
  "Notice",
  "NoticeTitle",
  "NoticeBody",
  "Field",
  "FieldLabel",
  "FieldHint",
  "TextField",
  "EmptyState",
  "EmptyStateSteps",
  "StatusDot",
  "StatusPill",
] as const;

/**
 * The surfaces that have to look like the rest of the application.
 *
 * Each of them draws a frame, a warning or a control, so each of them has to
 * draw it with the shared library rather than with a class list of its own.
 */
const UNIFORM_SURFACES = [
  "src/views/import-data-page.tsx",
  "src/views/chat-page.tsx",
  "src/features/data-import/ingest/source-card.tsx",
  "src/features/data-import/ingest/destination-card.tsx",
  "src/features/data-import/ingest/execute-card.tsx",
  "src/features/data-import/ingest/active-pipeline-card.tsx",
  "src/features/data-import/ingest/run-status.tsx",
  "src/features/data-import/ingest/result-notice.tsx",
  "src/features/data-import/ingest/pipeline-trace-card.tsx",
  "src/features/data-import/ingest/progress-bar.tsx",
  "src/features/chat/empty-workspace-guide.tsx",
  "src/features/chat/upgrade-dialog.tsx",
  "src/features/configuration/slot-status-row.tsx",
  "src/features/configuration/config-name-editor.tsx",
  "src/features/auth/auth-modal.tsx",
  "src/features/auth/auth-error-alert.tsx",
  "src/features/explorer/data-dashboard.tsx",
  "src/features/explorer/data-explorer.tsx",
] as const;

/**
 * The area of the application a file belongs to.
 *
 * `src/features/auth/auth-modal.tsx` belongs to `features/auth`; a file that
 * sits directly in `src/views` belongs to `views`. The area is what makes two
 * importers of the same module mean two places rather than two files of the
 * same screen.
 */
function areaOf(file: string): string {
  const parts = file.split("/");
  if (parts[0] === "src" && parts[1] === "features") return `features/${parts[2] ?? ""}`;
  return parts[1] ?? parts[0] ?? "";
}

/**
 * The name of the kit module a file imports, or null when it imports none.
 */
function kitModuleOf(file: string): string | null {
  for (const name of KIT_MODULES) {
    if (importersOf(`src/components/ui/${name}.tsx`).includes(file)) return name;
  }
  return null;
}

describe("the shared UI library", () => {
  it("has a test for every module it owns", () => {
    for (const name of KIT_MODULES) {
      const test = join("src", "components", "ui", `${name}.test.tsx`);
      expect(existsSync(join(packageRoot, test))).toBe(true);
    }
  });

  it("is used by more than one place for every module it owns", () => {
    const offenders: string[] = [];
    for (const name of KIT_MODULES) {
      const count = importersOf(`src/components/ui/${name}.tsx`).length;
      if (count < 2) offenders.push(`${name}: ${count} importer(s)`);
    }
    expect(offenders).toEqual([]);
  });

  it("is used by more than one area of the application for every module it owns", () => {
    // Two files of the same screen are one place. An element that only one area
    // of the application uses is that area's element, written in the shared
    // folder: it will drift, and the next screen that needs it will copy it
    // again. The threshold is two areas — the library has to be shared across
    // the application, not merely inside one feature.
    const offenders: string[] = [];
    for (const name of KIT_MODULES) {
      const areas = new Set(
        importersOf(`src/components/ui/${name}.tsx`).map((file) => areaOf(file)),
      );
      if (areas.size < 2) offenders.push(`${name}: ${[...areas].join(", ") || "no area"}`);
    }
    expect(offenders).toEqual([]);
  });

  it("holds no module that nothing reaches", () => {
    // The library is a folder like any other: a primitive in it that no
    // application file can reach is dead weight, and shadcn will happily
    // generate one that is never used.
    expect(unreachableModules("src/components/ui")).toEqual([]);
  });

  it("has no second copy of one of its elements", () => {
    const offenders: string[] = [];
    const names = KIT_ELEMENTS.join("|");
    const declared = new RegExp(`export\\s+(?:const|function|class)\\s+(${names})\\b`, "g");
    const reexported = new RegExp(`export\\s*\\{([^}]*)\\}`, "g");

    for (const file of applicationSourceFiles()) {
      if (file.startsWith("src/components/ui/")) continue;
      const code = withoutComments(readSource(file));
      for (const match of code.matchAll(declared)) {
        offenders.push(`${file} — declares ${match[1]}`);
      }
      for (const match of code.matchAll(reexported)) {
        const names = match[1] ?? "";
        for (const name of names.split(",")) {
          const exported = name
            .trim()
            .split(/\s+as\s+/)[0]
            ?.trim();
          if (exported && (KIT_ELEMENTS as readonly string[]).includes(exported)) {
            offenders.push(`${file} — re-exports ${exported}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("the surfaces that must look like the rest of the application", () => {
  it("draw no colour from a Tailwind palette", () => {
    const offenders: string[] = [];
    for (const surface of UNIFORM_SURFACES) {
      const code = withoutComments(readSource(surface));
      for (const token of paletteOffences(code)) {
        offenders.push(`${surface} — ${token}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("sit on the shared library rather than on their own frames", () => {
    const offenders = UNIFORM_SURFACES.filter((surface) => kitModuleOf(surface) === null);
    expect(offenders).toEqual([]);
  });
});
