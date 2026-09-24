/**
 * data-breadcrumb.test.tsx — the trail the data pages share.
 *
 * The dashboard, a collection and the import page are three rooms off the same
 * hallway. The trail that says so is the reader's only way back, so it is
 * written once and shared: a first crumb that names the dashboard and links
 * to it, and a last crumb that names the page itself.
 *
 * The dashboard crumb used to be an English string spelled out in the markup.
 * Nine of the ten languages cannot read it, and a reader who cannot read the
 * way back cannot take it.
 */

import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LocalizationProvider } from "@/contexts/localization-context";
import { RouterContext } from "@/contexts/router-context";
import { readSource, withoutComments } from "../../../../tests/support/source-scan";

import DataBreadcrumb from "./data-breadcrumb";

function markup(locale: "en" | "it", current: React.ReactNode = <span>Import</span>): string {
  return renderToStaticMarkup(
    <LocalizationProvider initialLocale={locale}>
      <RouterContext.Provider value={{ currentPage: "import", changePage: () => {} }}>
        <DataBreadcrumb current={current} />
      </RouterContext.Provider>
    </LocalizationProvider>,
  );
}

const code = withoutComments(readSource("src/features/explorer/components/data-breadcrumb.tsx"));

describe("the data trail", () => {
  it("names the dashboard in the reader's language", () => {
    expect(markup("en")).toContain("Data Dashboard");
    expect(markup("it")).toContain("Dashboard Dati");
  });

  it("shows the page the reader is on", () => {
    expect(markup("en", <span>Import Data</span>)).toContain("Import Data");
  });

  it("links the dashboard crumb back to the dashboard", () => {
    // The crumb is a way out, not a label. A trail that names the way back
    // without opening it leaves the reader on the page they wanted to leave.
    expect(code).toContain('changePage("data", {}, true)');
  });
});

describe("the pages that carry the trail", () => {
  it("the collection page and the import page carry the same one", () => {
    // Two trails that drift are two dialects of the same language: the reader
    // learns one and meets the other. The import page cannot be rendered here
    // — it is behind a readiness flag that only an effect sets — so its half
    // of the agreement is read from the source.
    const collection = withoutComments(
      readSource("src/features/explorer/components/collection-breadcrumb.tsx"),
    );
    const importPage = withoutComments(readSource("src/views/import-data-page.tsx"));

    expect(collection).toContain("<DataBreadcrumb");
    expect(importPage).toContain("<DataBreadcrumb");
  });
});
