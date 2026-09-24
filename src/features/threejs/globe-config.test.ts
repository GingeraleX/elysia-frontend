/**
 * globe-config.test.ts — what a stored blob config is allowed to become.
 *
 * `normalizeGlobeSettings` is the one boundary where theme JSON saved by an
 * older (or foreign) build crosses into the typed world, so it is where a
 * value that satisfies the key check but not the *shape* must be caught. The
 * light positions are the concrete case: the tuple type is compile-time only,
 * and a position serialized as a `{x, y, z}` object sailed through until
 * `new THREE.Vector3(...position)` threw — "Spread syntax requires
 * ...iterable[Symbol.iterator] to be a function".
 */

import { describe, expect, it } from "bun:test";
import { DEFAULT_GLOBE_SETTINGS, type GlobeSettings, normalizeGlobeSettings } from "./globe-config";

/**
 * Stored JSON arrives as data, not as the type: an older build's shape is
 * exactly what this boundary has to survive, so the test hands it in
 * untyped and lets the function narrow it.
 */
const stored = (blob: Record<string, unknown>): Partial<GlobeSettings> =>
  blob as Partial<GlobeSettings>;

describe("normalizeGlobeSettings light positions", () => {
  it("takes a stored tuple as it is", () => {
    const after = normalizeGlobeSettings(stored({ lightAPosition: [2, -3, 4] }));
    expect(after.lightAPosition).toEqual([2, -3, 4]);
  });

  it("coerces a vector saved as an {x, y, z} object, the shape that threw", () => {
    const after = normalizeGlobeSettings(
      stored({ ...DEFAULT_GLOBE_SETTINGS, lightAPosition: { x: 1, y: -2, z: 3 } }),
    );
    expect(after.lightAPosition).toEqual([1, -2, 3]);
  });

  it("falls back to the default for anything that is not a position", () => {
    for (const junk of [undefined, null, "1,-2,3", [1, 2], { x: 1 }, { x: 1, y: "two", z: 3 }]) {
      const after = normalizeGlobeSettings(stored({ lightAPosition: junk, lightBPosition: junk }));
      expect(after.lightAPosition).toBe(DEFAULT_GLOBE_SETTINGS.lightAPosition);
      expect(after.lightBPosition).toBe(DEFAULT_GLOBE_SETTINGS.lightBPosition);
    }
  });

  it("keeps every other stored value and fills the gaps, as before", () => {
    const after = normalizeGlobeSettings(stored({ noiseStrength: 0, subdivisionX: 64 }));
    expect(after.noiseStrength).toBe(0);
    expect(after.subdivisionX).toBe(64);
    expect(after.fresnelPower).toBe(DEFAULT_GLOBE_SETTINGS.fresnelPower);
  });

  it("returns the defaults whole for no stored config at all", () => {
    expect(normalizeGlobeSettings(null).lightAPosition).toBe(DEFAULT_GLOBE_SETTINGS.lightAPosition);
  });
});
