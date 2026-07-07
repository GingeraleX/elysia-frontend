/**
 * blob-uniforms.test.ts — the material owns the uniform bag, nobody else.
 *
 * Since the r3f v9 upgrade the `uniforms` JSX prop is COPIED into the
 * ShaderMaterial's own bag at mount (`applyProps`: "ShaderMaterial uniforms
 * must keep a stable target reference" — every `{ value }` wrapper is
 * shallow-cloned). Writing later at the JSX object is a silent no-op: the
 * shader keeps reading the mount-time values and `uTime` stays 0 forever.
 * That is what froze the blob on the landing, the chat and the sidebar
 * preview after the upgrade. These functions take the MATERIAL's bag as an
 * argument, and every case here pins that the object passed in is the object
 * that mutates.
 */

import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { DEFAULT_GLOBE_SETTINGS, type GlobeSettings } from "./globe-config";
import {
  FRESNEL_RAMP_STEP,
  animateBlob,
  blobUniformsOf,
  buildBlobUniforms,
  writeSettings,
  type BlobUniforms,
} from "./blob-uniforms";

const settings = (over: Partial<GlobeSettings> = {}): GlobeSettings => ({
  ...DEFAULT_GLOBE_SETTINGS,
  ...over,
});

/** The wrapper-copy a v9 material performs on the mount bag. */
function asMaterialBag(mount: BlobUniforms): BlobUniforms {
  const bag = {} as BlobUniforms;
  // entries() reads each wrapper as the value it is, per key, exactly the
  // shape applyProps clones at mount.
  for (const [name, wrapper] of Object.entries(mount)) {
    bag[name as keyof BlobUniforms] = { value: wrapper.value };
  }
  return bag;
}

describe("buildBlobUniforms", () => {
  it("carries the shader's whole uniform contract", () => {
    const u = buildBlobUniforms(settings());
    expect(Object.keys(u).sort()).toEqual(
      [
        "uBaseColor",
        "uDisplacementFrequency",
        "uDisplacementStrength",
        "uDistortionFrequency",
        "uDistortionStrength",
        "uFresnelMultiplier",
        "uFresnelOffset",
        "uFresnelPower",
        "uLightAColor",
        "uLightAIntensity",
        "uLightAPosition",
        "uLightBColor",
        "uLightBIntensity",
        "uLightBPosition",
        "uNoiseFrequency",
        "uNoiseStrength",
        "uSubdivision",
        "uTime",
        "uTimeFrequency",
      ].sort(),
    );
  });

  it("seeds every value from the settings, time at zero", () => {
    const s = settings();
    const u = buildBlobUniforms(s);
    expect(u.uTime.value).toBe(0);
    expect(u.uTimeFrequency.value).toBe(s.timeFrequency);
    expect(u.uSubdivision.value).toBeInstanceOf(THREE.Vector2);
    expect(u.uLightAColor.value).toBeInstanceOf(THREE.Color);
    expect(u.uBaseColor.value.getHexString()).toBe(
      new THREE.Color(s.baseColor ?? "#191919").getHexString(),
    );
  });
});

describe("writeSettings", () => {
  it("static mode writes every value into THE BAG IT IS GIVEN, not a copy", () => {
    const mount = buildBlobUniforms(settings());
    const material = asMaterialBag(mount);
    writeSettings(material, settings({ timeFrequency: 0.9, distortionStrength: 0.42 }), "static");
    expect(material.uTimeFrequency.value).toBe(0.9);
    expect(material.uDistortionStrength.value).toBe(0.42);
    expect(material.uFresnelMultiplier.value).toBe(DEFAULT_GLOBE_SETTINGS.fresnelMultiplier);
    // the mount bag is untouched — exactly the isolation that killed the old
    // mirror pattern, which is why writes must be routed through the material.
    expect(mount.uTimeFrequency.value).toBe(DEFAULT_GLOBE_SETTINGS.timeFrequency);
    expect(mount.uDistortionStrength.value).toBe(DEFAULT_GLOBE_SETTINGS.distortionStrength);
  });

  it("ramp mode steps the fresnel multiplier toward the target", () => {
    const u = buildBlobUniforms(settings({ fresnelMultiplier: 0.05 }));
    writeSettings(u, settings({ fresnelMultiplier: 0.05 }), "ramp");
    expect(u.uFresnelMultiplier.value).toBeCloseTo(FRESNEL_RAMP_STEP, 10);
  });

  it("ramp mode clamps at the target instead of overshooting", () => {
    const u = buildBlobUniforms(settings());
    u.uFresnelMultiplier.value = DEFAULT_GLOBE_SETTINGS.fresnelMultiplier - 0.004;
    writeSettings(u, settings(), "ramp");
    expect(u.uFresnelMultiplier.value).toBe(DEFAULT_GLOBE_SETTINGS.fresnelMultiplier);
  });
});

describe("animateBlob", () => {
  it("advances uTime on the material's bag", () => {
    const u = buildBlobUniforms(settings());
    animateBlob(u, 12.5, settings());
    expect(u.uTime.value).toBe(12.5);
  });

  it("without hover input it touches nothing but uTime (login/preview path)", () => {
    const s = settings();
    const u = buildBlobUniforms(s);
    u.uFresnelMultiplier.value = 0;
    animateBlob(u, 3, s);
    expect(u.uTime.value).toBe(3);
    expect(u.uFresnelMultiplier.value).toBe(0);
    expect(u.uDisplacementStrength.value).toBe(s.displacementStrength);
  });

  it("with a hover pulse it lerps toward it and decays the ref toward the floor", () => {
    const s = settings();
    const u = buildBlobUniforms(s);
    const displacement = { current: s.displacementStrength + 0.5 };
    const distortion = { current: s.distortionStrength + 0.5 };
    animateBlob(u, 1, s, { displacement, distortion });
    expect(u.uDisplacementStrength.value).toBeCloseTo(
      THREE.MathUtils.lerp(s.displacementStrength, s.displacementStrength + 0.5, 0.1),
      10,
    );
    expect(displacement.current).toBeCloseTo(s.displacementStrength + 0.5 - 0.0001, 10);
    expect(u.uDistortionStrength.value).toBeGreaterThan(s.distortionStrength);
    // the fresnel ramps one step per frame under hover input
    expect(u.uFresnelMultiplier.value).toBeCloseTo(FRESNEL_RAMP_STEP, 10);
  });

  it("respects an explicitly disabled Fresnel multiplier while animating", () => {
    const s = settings({ fresnelMultiplier: 0 });
    const u = buildBlobUniforms(s);
    for (let frame = 0; frame < 120; frame++) {
      animateBlob(u, frame / 60, s, { displacement: null, distortion: null });
    }
    expect(u.uFresnelMultiplier.value).toBe(0);
  });

  it("settles back to the settings value once the pulse is gone", () => {
    const s = settings();
    const u = buildBlobUniforms(s);
    u.uDisplacementStrength.value = s.displacementStrength * 3;
    const displacement = { current: s.displacementStrength };
    animateBlob(u, 1, s, { displacement, distortion: null });
    expect(u.uDisplacementStrength.value).toBeCloseTo(
      THREE.MathUtils.lerp(s.displacementStrength * 3, s.displacementStrength, 0.05),
      10,
    );
  });
});

describe("blobUniformsOf", () => {
  it("hands back the bag the material holds, not a copy of it", () => {
    const material = new THREE.ShaderMaterial({ uniforms: buildBlobUniforms(settings()) });
    // The one narrowing point: a write through the returned bag lands on the
    // material, so this is ALL a component is allowed to do with uniforms.
    const u = blobUniformsOf(material);
    animateBlob(u, 7, settings());
    expect(material.uniforms.uTime?.value).toBe(7);
  });
});

describe("fragment.glsl grain gate", () => {
  // The vertex shader only writes vNoiseVal when SURFACE_NOISE is defined —
  // with the switch off (the performance default) it is a flat 0.0, and the
  // sin()-based grain collapses to 0.5. That halved the whole surface: the
  // blob's interior rendered DARKER than the page background it is meant to
  // disappear into, and its white rim came out grey. The grain must live
  // behind the same define the vertex gates on.
  const frag = readFileSync(new URL("./fragment.glsl", import.meta.url), "utf8");
  // Comments may describe the dimming they forbid; judge the code only.
  const code = frag.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const ungated = code.replace(/#if SURFACE_NOISE[\s\S]*?#endif/g, "");

  it("keeps every dimming path inside the SURFACE_NOISE branch", () => {
    expect(ungated).not.toContain("0.5");
    expect(ungated).not.toContain("fract(");
  });

  it("leaves grain at full brightness when the branch is off", () => {
    // The default the ungated path multiplies by must be exactly 1.0.
    expect(ungated).toMatch(/float grain = 1\.0;/);
  });
});

describe("shader color and surface contract", () => {
  const vertex = readFileSync(new URL("./vertex.glsl", import.meta.url), "utf8");
  const fragment = readFileSync(new URL("./fragment.glsl", import.meta.url), "utf8");

  it("converts linear uniforms back to the renderer's output color space", () => {
    expect(fragment).toContain("#include <colorspace_fragment>");
    expect(fragment).not.toContain("#include <tonemapping_fragment>");
  });

  it("derives the fast-path normal from the displaced surface", () => {
    expect(vertex).toContain("getDisplacedPositionAndNormal(position, computedNormal)");
    expect(vertex).toContain("distortionGradient");
    expect(fragment).toContain("normalize(vNormal)");
    expect(fragment).not.toContain("dFdx(");
    expect(vertex).not.toContain("computedNormal = normalize(normal)");
  });

  it("grains the lighting, never the theme-controlled base color", () => {
    expect(fragment).toContain("uBaseColor + (color - uBaseColor) * grain");
  });
});

describe("no component keeps a mirror bag", () => {
  // The defect class, pinned at the source: writing at anything other than
  // `materialRef.current.uniforms` is dead code under r3f v9. Guards read the
  // components the way the review read them — by the identifier that must NOT
  // come back.
  const files = ["abstract-sphere.tsx", "blob-preview-canvas.tsx"];
  for (const name of files) {
    it(`${name} routes every uniform write through the material`, () => {
      const src = readFileSync(new URL(`./${name}`, import.meta.url), "utf8");
      expect(src).not.toContain("uniformsRef");
      expect(src).toContain("animateBlob(");
      expect(src).toContain("materialRef.current");
      // The cast lives once, in blob-uniforms.ts; components go through it.
      expect(src).not.toContain("as unknown as");
      expect(src).toContain("blobUniformsOf(");
    });
  }
});
