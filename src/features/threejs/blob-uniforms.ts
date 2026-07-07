/**
 * blob-uniforms.ts — the uniform bag of `vertex.glsl`/`fragment.glsl`, as
 * functions over the bag rather than as a captured ref.
 *
 * Under react-three-fiber v9 the `uniforms` JSX prop is shallow-COPIED into
 * the ShaderMaterial's own bag at mount (applyProps keeps a stable target
 * reference per uniform name). Writing later at the JSX object therefore
 * mutates a dead copy — the mount-time mirror pattern that silently froze the
 * blob's `uTime` after the r3f upgrade. The rule these functions encode:
 * the caller hands in the bag the material actually holds
 * (`materialRef.current.uniforms`), and every write lands on it.
 */

import * as THREE from "three";
import type { GlobeSettings } from "./globe-config";

/** One `{ value }` wrapper, exactly as three and the shader expect it. */
type Uniform<T> = { value: T };

/** The shader's uniform contract, typed. Keys must match vertex.glsl. */
export interface BlobUniforms {
  /** three/r3f treat the bag as open (`{ [uniform: string]: IUniform }`); the
      signature keeps JSX assignment type-compatible while named keys stay exact. */
  [name: string]: Uniform<unknown>;
  uTime: Uniform<number>;
  uTimeFrequency: Uniform<number>;
  uDistortionFrequency: Uniform<number>;
  uDistortionStrength: Uniform<number>;
  uDisplacementFrequency: Uniform<number>;
  uDisplacementStrength: Uniform<number>;
  uLightAColor: Uniform<THREE.Color>;
  uLightBColor: Uniform<THREE.Color>;
  uLightAPosition: Uniform<THREE.Vector3>;
  uLightBPosition: Uniform<THREE.Vector3>;
  uLightAIntensity: Uniform<number>;
  uLightBIntensity: Uniform<number>;
  uSubdivision: Uniform<THREE.Vector2>;
  uFresnelOffset: Uniform<number>;
  uFresnelMultiplier: Uniform<number>;
  uFresnelPower: Uniform<number>;
  uNoiseStrength: Uniform<number>;
  uNoiseFrequency: Uniform<number>;
  uBaseColor: Uniform<THREE.Color>;
}

/** Per-call/per-frame step of the fresnel fade-in. */
export const FRESNEL_RAMP_STEP = 0.01;

/**
 * The bag the shader actually reads. three types a material's uniforms as an
 * open `IUniform<any>` map with no slot for this shader's contract, so this
 * is the one place that narrows it — components hand in the material and get
 * the typed bag back.
 */
export function blobUniformsOf(material: THREE.ShaderMaterial): BlobUniforms {
  // three's `IUniform<any>` bag carries no key types, and there is no generic
  // to state them with — vertex.glsl defines exactly the contract BlobUniforms
  // states, and this is its single narrowing point.
  // type-suppression-ok: the one narrowing of three's untyped uniform bag to the shader's contract
  return material.uniforms as unknown as BlobUniforms;
}

/** A hover pulse handle, or null when nothing is driving the surface. */
export type StrengthRef = { current: number } | null;

/** The mount-time bag handed to the `uniforms` JSX prop. */
export function buildBlobUniforms(s: GlobeSettings): BlobUniforms {
  return {
    uTime: { value: 0 },
    uTimeFrequency: { value: s.timeFrequency },
    uDistortionFrequency: { value: s.distortionFrequency },
    uDistortionStrength: { value: s.distortionStrength },
    uDisplacementFrequency: { value: s.displacementFrequency },
    uDisplacementStrength: { value: s.displacementStrength },
    uLightAColor: { value: new THREE.Color(s.lightAColor) },
    uLightBColor: { value: new THREE.Color(s.lightBColor) },
    uLightAPosition: { value: new THREE.Vector3(...s.lightAPosition) },
    uLightBPosition: { value: new THREE.Vector3(...s.lightBPosition) },
    uLightAIntensity: { value: s.lightAIntensity },
    uLightBIntensity: { value: s.lightBIntensity },
    uSubdivision: { value: new THREE.Vector2(s.subdivisionX, s.subdivisionY) },
    uFresnelOffset: { value: s.fresnelOffset },
    // The rim light fades in from zero — "ramp" writes and the per-frame
    // animateBlob step it up; only "static" callers jump straight to the target.
    uFresnelMultiplier: { value: 0 },
    uFresnelPower: { value: s.fresnelPower },
    uNoiseStrength: { value: s.noiseStrength },
    uNoiseFrequency: { value: s.noiseFrequency },
    uBaseColor: { value: new THREE.Color(s.baseColor ?? "#191919") },
  };
}

/**
 * Write every static value onto the given bag.
 *
 * `fresnel` picks the historical behaviour of the caller:
 * - "static": the preview canvas and debug mode — the multiplier goes
 *   straight to the settings value.
 * - "ramp": the animated scene on mount — step the current value toward the
 *   target instead of jumping, so the rim light fades in.
 */
export function writeSettings(u: BlobUniforms, s: GlobeSettings, fresnel: "static" | "ramp"): void {
  u.uTimeFrequency.value = s.timeFrequency;
  u.uDistortionFrequency.value = s.distortionFrequency;
  u.uDistortionStrength.value = s.distortionStrength;
  u.uDisplacementFrequency.value = s.displacementFrequency;
  u.uDisplacementStrength.value = s.displacementStrength;
  u.uLightAColor.value = new THREE.Color(s.lightAColor);
  u.uLightBColor.value = new THREE.Color(s.lightBColor);
  u.uLightAPosition.value = new THREE.Vector3(...s.lightAPosition);
  u.uLightBPosition.value = new THREE.Vector3(...s.lightBPosition);
  u.uLightAIntensity.value = s.lightAIntensity;
  u.uLightBIntensity.value = s.lightBIntensity;
  u.uSubdivision.value = new THREE.Vector2(s.subdivisionX, s.subdivisionY);
  u.uFresnelOffset.value = s.fresnelOffset;
  u.uFresnelMultiplier.value =
    fresnel === "static"
      ? s.fresnelMultiplier
      : Math.min(u.uFresnelMultiplier.value + FRESNEL_RAMP_STEP, s.fresnelMultiplier);
  u.uFresnelPower.value = s.fresnelPower;
  u.uNoiseStrength.value = s.noiseStrength;
  u.uNoiseFrequency.value = s.noiseFrequency;
  u.uBaseColor.value = new THREE.Color(s.baseColor ?? "#191919");
}

/**
 * One animation frame on the given bag: advance `uTime`, and — only when the
 * caller passes hover input — keep the fade-in ramping and ease the pulse
 * toward its target while it decays back to the settings floor. Without hover
 * (login panel, sidebar preview, debug mode) `uTime` is the only write, as it
 * always was.
 */
export function animateBlob(
  u: BlobUniforms,
  time: number,
  s: GlobeSettings,
  hover?: { displacement: StrengthRef; distortion: StrengthRef } | null,
): void {
  u.uTime.value = time;
  if (!hover) return;

  u.uFresnelMultiplier.value = Math.min(
    u.uFresnelMultiplier.value + FRESNEL_RAMP_STEP,
    s.fresnelMultiplier,
  );

  const { displacement, distortion } = hover;
  if (displacement && displacement.current > s.displacementStrength) {
    u.uDisplacementStrength.value = THREE.MathUtils.lerp(
      u.uDisplacementStrength.value,
      displacement.current,
      0.1,
    );
    displacement.current = Math.max(displacement.current - 0.0001, s.displacementStrength);
  } else {
    u.uDisplacementStrength.value = THREE.MathUtils.lerp(
      u.uDisplacementStrength.value,
      s.displacementStrength,
      0.05,
    );
  }

  if (distortion && distortion.current > s.distortionStrength) {
    u.uDistortionStrength.value = THREE.MathUtils.lerp(
      u.uDistortionStrength.value,
      distortion.current,
      0.1,
    );
    distortion.current = Math.max(distortion.current - 0.0001, s.distortionStrength);
  } else {
    u.uDistortionStrength.value = THREE.MathUtils.lerp(
      u.uDistortionStrength.value,
      s.distortionStrength,
      0.05,
    );
  }
}
