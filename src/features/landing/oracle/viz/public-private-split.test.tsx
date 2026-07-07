/**
 * public-private-split.test.tsx — the competitive-price chart, and why its
 * bars used to flicker.
 *
 * The symptom: while the answer typed itself under the chart, the price bars
 * visibly restarted their draw-in animation — the whole plot snapped back to
 * zero and grew again, over and over, at typing speed.
 *
 * The cause is not the animation. It is WHERE the row is defined. `Row` and
 * `Legend` were declared inside the component body, so every render of the
 * parent produced a BRAND NEW component type. React reconciles by type: a
 * different type at the same position is not an update, it is an unmount and a
 * fresh mount. The DOM node was therefore destroyed and recreated on every
 * render of the parent — and the parent re-renders on every character,
 * because the answer's typewriter lives in the same component tree. A new DOM
 * node means a new CSS animation, and the bars replayed their whole
 * `chartBar` keyframe for as long as the text kept arriving.
 *
 * The drawing itself is pinned here too, because the fix moves the row out of
 * the body and a move that quietly dropped a bar or a digit would look like a
 * repair. The markup must not change.
 *
 * The "no component inside a render body" rule is pinned by scanning the
 * sources rather than by rendering the page: the symptom needs a live browser
 * and a running landing page, but the CAUSE is a structural property of the
 * source, and the gate has to catch a reintroduction without booting
 * anything.
 */

import { describe, expect, it } from "bun:test";
import { Glob } from "bun";
import { renderToStaticMarkup } from "react-dom/server";
import { OUR_PRICE, PUBLISHED_PRICES } from "./datasets";
import { PublicPrivateSplit } from "./public-private-split";

const MAX = Math.max(OUR_PRICE.price, ...PUBLISHED_PRICES.map((p) => p.price));

/** the same formatter the chart draws its prices with */
const money = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

/** the drawing, as the browser receives it */
const html = renderToStaticMarkup(<PublicPrivateSplit />);

/** the price bars, plus the private cost bar that sits inside ours */
const bars = html.match(/chart-bar/g) ?? [];

describe("the competitive-price chart", () => {
  it("draws a bar for every published list, ours, and our cost", () => {
    expect(bars).toHaveLength(PUBLISHED_PRICES.length + 2);
  });

  it("scales every bar against the highest published price", () => {
    // the ceiling is derived, never restated: a bar may not be clipped against
    // a stale maximum
    for (const p of PUBLISHED_PRICES) {
      expect(html).toContain(`width:${(p.price / MAX) * 100}%`);
    }
    expect(html).toContain(`width:${(OUR_PRICE.price / MAX) * 100}%`);
    expect(html).toContain(`width:${(OUR_PRICE.cogs / MAX) * 100}%`);
  });

  it("shows every published price and ours", () => {
    for (const p of PUBLISHED_PRICES) {
      expect(html).toContain(p.name);
      expect(html).toContain(money.format(p.price));
    }
    expect(html).toContain(money.format(OUR_PRICE.price));
  });

  it("is the same drawing every time it is rendered", () => {
    // nothing in the chart may vary per render: a value that changed between
    // renders would be re-written onto the node and would restart its
    // animation just as a remount would.
    expect(renderToStaticMarkup(<PublicPrivateSplit />)).toBe(html);
  });
});

describe("components are not declared inside a render body", () => {
  it("finds none in the frontend sources", async () => {
    // A component declared inside another component's body is a new type on
    // every render, and React remounts a subtree whose type changed — which
    // restarts every CSS animation in it.
    //
    // The name has to be PascalCase to be a component at all; ALL_CAPS
    // constants (AXIS_Y, BIN, PER_UNIT) are not. The value has to be a
    // function or a factory of one — an arrow function, a function
    // expression, or a call that returns a component (`memo(...)`).
    const declaration =
      /^[ \t]+(?:const|let|var)\s+[A-Z][a-z]\w*\s*(?::[^=]*)?=\s*(?:\(|function\b|async\b|[A-Za-z_$][\w$]*\()/;
    const declarationFunction = /^[ \t]+function\s+[A-Z]\w*\s*\(/;
    const offenders: string[] = [];

    for (const root of ["app", "src"]) {
      for (const rel of new Glob("**/*.tsx").scanSync(root)) {
        if (rel.includes("node_modules") || rel.includes(".next")) continue;
        const text = await Bun.file(`${root}/${rel}`).text();
        text.split("\n").forEach((line, i) => {
          if (declaration.test(line) || declarationFunction.test(line)) {
            offenders.push(`${root}/${rel}:${i + 1}`);
          }
        });
      }
    }

    expect(offenders).toEqual([]);
  });
});
