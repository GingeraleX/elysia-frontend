// Default configuration for the Abstract Sphere
export interface GlobeSettings {
  timeFrequency: number;
  distortionFrequency: number;
  distortionStrength: number;
  displacementFrequency: number;
  displacementStrength: number;
  lightAColor: string;
  lightBColor: string;
  lightAIntensity: number;
  lightBIntensity: number;
  lightAPosition: [number, number, number];
  lightBPosition: [number, number, number];
  subdivisionX: number;
  subdivisionY: number;
  fresnelOffset: number;
  fresnelMultiplier: number;
  fresnelPower: number;
  noiseStrength: number;
  noiseFrequency: number;
  /** Base body color of the blob (hex string) */
  baseColor: string;
  /** CSS color string for the canvas background, or "transparent" */
  backgroundColor: string;

  // ─── Performance ───────────────────────────────────────────────────────────
  // Everything below changes what ONE FRAME costs, not what the blob is. The
  // blob is vertex-bound: measured on the integrated GPU this app actually
  // composites on (Intel HD 530, GPU compositing, 60 Hz), the shipped
  // 512-segment sphere cost 31.1 ms per frame — 75 % of it perlin4d math — and
  // lowering the tessellation alone brought it to 8.9 ms. These are the levers a
  // tenant gets on the Theme page, and every one of them defaults to the cheap
  // side of that measurement.

  /**
   * Re-sample the displacement field twice more per vertex to derive an exact
   * surface normal. Truest rim light, and the most expensive option here:
   * 7 noise evaluations per vertex instead of 3 (12.2 ms → 31.4 ms per frame at
   * 512² on the iGPU).
   */
  analyticNormals: boolean;
  /**
   * Carry the surface-grain noise sample (`vNoiseVal`). Off drops one noise
   * evaluation per vertex and leaves the body perfectly smooth.
   */
  surfaceNoise: boolean;
  /**
   * MSAA on the WebGL drawing buffer. On a fill-bound scene this roughly
   * triples the colour work; on this vertex-bound one it is cheap, but a phone
   * pays it on every pixel it does not have.
   */
  antialias: boolean;
  /**
   * Upper bound on the drawing-buffer device pixel ratio. 1 draws one buffer
   * pixel per CSS pixel and lets the compositor upscale on hi-dpi panels; 2
   * quadruples the pixels the shader fills.
   */
  maxPixelRatio: number;
  /**
   * Frame cap. 60 or more keeps the render loop bound to the display refresh —
   * which is not a magic 60: a 144 Hz panel renders 144 times per second. Below
   * 60 the scene renders from a timer instead of every vsync.
   */
  maxFps: number;
  /**
   * Stop rendering while the canvas is scrolled out of view or the tab is in
   * the background. `uTime` animates the blob, so an unpaused instance keeps
   * paying full price while the reader is on another page.
   */
  pauseWhenHidden: boolean;
}

export const DEFAULT_GLOBE_SETTINGS: GlobeSettings = {
  timeFrequency: 0.3,
  distortionFrequency: 1.8,
  distortionStrength: 0.3,
  displacementFrequency: 2.4,
  displacementStrength: 0.15,
  lightAColor: "#7eff86",
  lightBColor: "#0c79f2",
  lightAIntensity: 6,
  lightBIntensity: 6,
  lightAPosition: [1.0, -2.0, 1],
  lightBPosition: [1.0, -2.0, 1],
  // 128 is the knee of the cost curve: 16.6k vertices instead of 263k, 8.9 ms
  // instead of 31.1 ms per frame, and 17 ms instead of 344 ms to build the
  // geometry on mount. Past 256 segments the cost roughly doubles again.
  subdivisionX: 128,
  subdivisionY: 128,
  fresnelOffset: 0.01,
  fresnelMultiplier: 0.95,
  fresnelPower: 9.0,
  noiseStrength: 1.5,
  noiseFrequency: 1,
  baseColor: "#191919",
  backgroundColor: "transparent",
  analyticNormals: false,
  surfaceNoise: false,
  antialias: false,
  maxPixelRatio: 1,
  maxFps: 60,
  pauseWhenHidden: true,
};

/**
 * The components of a stored position, whichever shape the writer chose.
 *
 * `in` narrows without asserting: the compiler knows each property exists and
 * types it `unknown`, so the numeric check below is the only thing that decides
 * whether the value is a position. An empty list means "not a position".
 */
function positionParts(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "object" && value !== null && "x" in value && "y" in value && "z" in value) {
    return [value.x, value.y, value.z];
  }
  return [];
}

/**
 * Read one stored light position as the tuple the shader spreads.
 *
 * The tuple type only exists at compile time; stored JSON is whatever
 * the writer produced. A position serialized as a vector object —
 * `{x, y, z}` — passes the defined-value check below and then throws at
 * `new THREE.Vector3(...position)`, because a plain object is not
 * iterable. Accept tuples and vector objects; fall back to the default.
 */
function toPositionTuple(
  value: unknown,
  fallback: [number, number, number],
): [number, number, number] {
  const [x, y, z] = positionParts(value);
  return typeof x === "number" && typeof y === "number" && typeof z === "number"
    ? [x, y, z]
    : fallback;
}

/**
 * Merge a stored or partial blob config onto the defaults.
 *
 * A theme saved before a field existed has no value for it, so a plain
 * `{ ...defaults, ...stored }` is not enough — a spread copies an explicit
 * `undefined` straight over the default. Only defined values are taken.
 * This is also the one place a stored value's *shape* is checked, not just
 * its presence: types cannot defend against JSON written by another build.
 */
export function normalizeGlobeSettings(partial?: Partial<GlobeSettings> | null): GlobeSettings {
  const resolved = { ...DEFAULT_GLOBE_SETTINGS };
  if (!partial) return resolved;

  for (const key of Object.keys(resolved) as (keyof GlobeSettings)[]) {
    const value = partial[key];
    if (value !== undefined && value !== null) {
      Object.assign(resolved, { [key]: value });
    }
  }
  resolved.lightAPosition = toPositionTuple(
    partial.lightAPosition,
    DEFAULT_GLOBE_SETTINGS.lightAPosition,
  );
  resolved.lightBPosition = toPositionTuple(
    partial.lightBPosition,
    DEFAULT_GLOBE_SETTINGS.lightBPosition,
  );
  return resolved;
}

/**
 * Noise evaluations the vertex shader runs per vertex: two inside every
 * displacement probe (distortion + displacement), and the probe runs once for
 * the surface plus twice more when normals are re-sampled.
 */
export function noiseSamplesPerVertex(
  settings: Pick<GlobeSettings, "analyticNormals" | "surfaceNoise">,
): number {
  return (settings.analyticNormals ? 3 : 1) * 2 + (settings.surfaceNoise ? 1 : 0);
}

/** Vertices a `SphereGeometry(1, x, y)` allocates: (x + 1) × (y + 1). */
export function vertexCountFor(
  settings: Pick<GlobeSettings, "subdivisionX" | "subdivisionY">,
): number {
  return (settings.subdivisionX + 1) * (settings.subdivisionY + 1);
}

export const GLOBE_SETTINGS_STORAGE_KEY = "globe_settings";
