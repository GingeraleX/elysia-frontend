import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import {
  DEFAULT_GLOBE_SETTINGS,
  type GlobeSettings,
} from "../../src/features/threejs/globe-config";

const requireFromProject = createRequire(resolve("package.json"));
const glslify: { file: (path: string) => string } = requireFromProject("glslify");
const shaderDir = resolve("src/features/threejs");
const threeDir = dirname(requireFromProject.resolve("three"));
const vertex = glslify.file(join(shaderDir, "vertex.glsl"));
const fragment = glslify.file(join(shaderDir, "fragment.glsl"));
// Execute the production uniform writer in the browser, not a test-only copy.
const uniformsModule = execFileSync(
  "bun",
  ["build", join(shaderDir, "blob-uniforms.ts"), "--target=browser", "--external=three"],
  { encoding: "utf8" },
);

/** Real WebGL, with the shipped shaders/three/uniform writer; no backend or app build. */
async function openShader(page: Page) {
  await page.route("**/__blob/**", async (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop();
    if (!name) {
      await route.fulfill({
        contentType: "text/html",
        body: '<style>body{margin:0;background:#191919}</style><script type="importmap">{"imports":{"three":"/__blob/three.module.js"}}</script>',
      });
    } else {
      const body =
        name === "uniforms.js" ? uniformsModule : readFileSync(join(threeDir, name), "utf8");
      await route.fulfill({ contentType: "text/javascript", body });
    }
  });
  await page.goto("http://127.0.0.1:3001/__blob/");
}

async function renderShader(
  page: Page,
  overrides: Partial<GlobeSettings> = {},
  capture = false,
  normalPass = false,
) {
  return page.evaluate(
    async ({ settings, vertex, fragment, capture }) => {
      const THREE = await import("three");
      const moduleUrl = "/__blob/uniforms.js";
      const {
        buildBlobUniforms,
        writeSettings,
        animateBlob,
      }: typeof import("../../src/features/threejs/blob-uniforms") = await import(moduleUrl);
      const size = 512;
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(size, size);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.setClearColor(0x000000, 0);
      document.querySelector("canvas")?.remove();
      document.body.appendChild(renderer.domElement);
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 10);
      camera.position.z = 3.2;
      const scene = new THREE.Scene();
      const geometry = new THREE.SphereGeometry(1, settings.subdivisionX, settings.subdivisionY);
      if (settings.analyticNormals) geometry.computeTangents();
      const uniforms = buildBlobUniforms(settings);
      writeSettings(uniforms, settings, "static");
      const material = new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms,
        defines: {
          ANALYTIC_NORMALS: Number(settings.analyticNormals),
          SURFACE_NOISE: Number(settings.surfaceNoise),
          ...(settings.analyticNormals ? { USE_TANGENT: "" } : {}),
        },
      });
      scene.add(new THREE.Mesh(geometry, material));
      const gl = renderer.getContext();
      function draw(time: number) {
        animateBlob(uniforms, time, settings);
        renderer.render(scene, camera);
        const pixels = new Uint8Array(size * size * 4);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
      }
      const pixels = draw(7);
      const center = Array.from(pixels.slice((256 * size + 256) * 4, (256 * size + 256) * 4 + 4));
      const corner = Array.from(pixels.slice(0, 4));
      let changed = 0;
      if (capture) {
        const next = draw(9);
        for (let i = 0; i < pixels.length; i++) if (pixels[i] !== next[i]) changed++;
        draw(7);
      }
      const calls = renderer.info.render.calls;
      const triangles = renderer.info.render.triangles;
      // Keep a lossless frame for visual inspection; dispose GPU resources in all tests.
      const image = capture ? renderer.domElement.toDataURL("image/png") : "";
      const error = gl.getError();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      return {
        center,
        corner,
        changed,
        calls,
        triangles,
        error,
        image,
        pixels: capture ? Array.from(pixels) : [],
      };
    },
    {
      settings: { ...DEFAULT_GLOBE_SETTINGS, ...overrides },
      vertex,
      fragment: normalPass
        ? "varying vec3 vNormal; void main() { gl_FragColor = vec4(normalize(vNormal) * 0.5 + 0.5, 1.0); }"
        : fragment,
      capture,
    },
  );
}

test("the opaque blob interior matches theme colors, with grain on and off", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await openShader(page);
  for (const analyticNormals of [false, true]) {
    for (const surfaceNoise of [false, true]) {
      for (const [baseColor, rgb] of [
        ["#121212", [18, 18, 18]],
        ["#f0f4f8", [240, 244, 248]],
        ["#6080a0", [96, 128, 160]],
      ] as const) {
        const result = await renderShader(page, {
          baseColor,
          analyticNormals,
          surfaceNoise,
          lightAIntensity: 0,
          lightBIntensity: 0,
          fresnelOffset: 0,
          fresnelMultiplier: 0,
        });
        expect(result.error).toBe(0);
        // Alpha proves this is an actual sphere pixel, NOT the clear canvas/page.
        expect(result.center[3]).toBe(255);
        expect(result.corner[3]).toBe(0);
        for (let channel = 0; channel < 3; channel++) {
          expect(
            Math.abs((result.center[channel] ?? -999) - (rgb[channel] ?? 999)),
          ).toBeLessThanOrEqual(1);
        }
      }
    }
  }
  expect(errors).toEqual([]);
});

test("budget normals retain the displaced folds and animate in one draw", async ({
  page,
}, testInfo) => {
  await openShader(page);
  const settings = { distortionStrength: 0.5, displacementStrength: 0.55, surfaceNoise: false };
  const budget = await renderShader(page, settings, true);
  const detailed = await renderShader(page, { ...settings, analyticNormals: true }, true);
  expect(budget.error).toBe(0);
  expect(detailed.error).toBe(0);
  expect(budget.changed).toBeGreaterThan(1000);
  expect(budget.calls).toBe(1);
  expect(budget.triangles).toBeLessThan(33_000);
  // Broad comparison to the resampled-normal reference: same folds at the same
  // time, allowing the small tessellation/finite-difference error at the rim.
  let difference = 0;
  let samples = 0;
  for (let i = 0; i < budget.pixels.length; i += 4) {
    if (budget.pixels[i + 3] !== 255 || detailed.pixels[i + 3] !== 255) continue;
    for (let c = 0; c < 3; c++)
      difference += Math.abs((budget.pixels[i + c] ?? 0) - (detailed.pixels[i + c] ?? 0));
    samples += 3;
  }
  expect(samples).toBeGreaterThan(100_000);
  expect(difference / samples).toBeLessThan(4);
  await testInfo.attach("budget-folds", {
    body: Buffer.from(budget.image.split(",")[1] ?? "", "base64"),
    contentType: "image/png",
  });
  await testInfo.attach("detailed-folds", {
    body: Buffer.from(detailed.image.split(",")[1] ?? "", "base64"),
    contentType: "image/png",
  });
  await page.setContent(
    `<body style="margin:0;background:#191919"><img src="${budget.image}"><img src="${detailed.image}"></body>`,
  );
  await page.screenshot({ path: testInfo.outputPath("folds.png") });
});

test("noise-gradient normals agree with independent displacement probes", async ({ page }) => {
  await openShader(page);
  const settings = { distortionStrength: 0.5, displacementStrength: 0.55 };
  const gradient = await renderShader(page, settings, true, true);
  const probes = await renderShader(page, { ...settings, analyticNormals: true }, true, true);
  let difference = 0;
  let samples = 0;
  for (let i = 0; i < gradient.pixels.length; i += 4) {
    if (gradient.pixels[i + 3] !== 255 || probes.pixels[i + 3] !== 255) continue;
    for (let c = 0; c < 3; c++)
      difference += Math.abs((gradient.pixels[i + c] ?? 0) - (probes.pixels[i + c] ?? 0));
    samples += 3;
  }
  expect(gradient.error).toBe(0);
  expect(probes.error).toBe(0);
  expect(samples).toBeGreaterThan(100_000);
  expect(difference / samples).toBeLessThan(3);
});
