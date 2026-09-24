// pages/index.js

import React, { useEffect, useMemo, useRef, useContext } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import vertex from "./vertex.glsl";
import fragment from "./fragment.glsl";
import { useGlobeSettingsBridge as useGlobeSettings } from "@/features/theme/hooks/use-globe-settings-bridge";
import { ToastContext } from "@/contexts/toast-context";
import { GlobeSettings, DEFAULT_GLOBE_SETTINGS, normalizeGlobeSettings } from "./globe-config";
import { FrameTicker, useFrameLoop } from "./frame-budget";
import { animateBlob, blobUniformsOf, buildBlobUniforms, writeSettings } from "./blob-uniforms";
import GlobeControlsPanel from "./globe-controls-panel";

function BasicSphere({
  debug,
  displacementStrength,
  distortionStrength,
  settings,
  ...props
}: {
  debug?: boolean;
  displacementStrength: React.MutableRefObject<number> | null;
  distortionStrength: React.MutableRefObject<number> | null;
  settings: GlobeSettings;
} & Record<string, unknown>) {
  const meshRef = useRef<THREE.Mesh>(null);

  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const current = settings || DEFAULT_GLOBE_SETTINGS;

  /* Shader quality switches. A define alone does not rebuild the program —
     three only recompiles when the material is flagged — so the effect below
     flips `needsUpdate` whenever either switch changes. */
  const defines = useMemo<Record<string, string>>(() => {
    const bag: Record<string, string> = {
      ANALYTIC_NORMALS: current.analyticNormals ? "1" : "0",
      SURFACE_NOISE: current.surfaceNoise ? "1" : "0",
    };
    // The tangent attribute is only read by the analytic-normal branch.
    if (current.analyticNormals) bag.USE_TANGENT = "";
    return bag;
  }, [current.analyticNormals, current.surfaceNoise]);

  useEffect(() => {
    const material = materialRef.current;
    if (!material) return;
    material.defines = { ...defines };
    material.needsUpdate = true;
  }, [defines]);

  /* The mount-time bag for the JSX `uniforms` prop. Since r3f v9 shallow-COPIES
     every `{ value }` wrapper into the ShaderMaterial's own bag at mount, this
     object is never written to again — every update below goes through
     `materialRef.current.uniforms` (see blob-uniforms.ts for why that is the
     only bag the shader reads). */
  const initialUniforms = useMemo(
    () => buildBlobUniforms(settings || DEFAULT_GLOBE_SETTINGS),
    [], // eslint-disable-line react-hooks/exhaustive-deps -- mount bag; r3f copies it
  );

  // Update uniforms when settings change - this applies to both debug and non-debug modes
  useEffect(() => {
    const material = materialRef.current;
    if (!material) return;
    writeSettings(
      blobUniformsOf(material),
      settings || DEFAULT_GLOBE_SETTINGS,
      debug ? "static" : "ramp",
    );
  }, [settings, debug]);

  useFrame(({ clock }) => {
    const material = materialRef.current;
    if (!material) return;
    animateBlob(
      blobUniformsOf(material),
      clock.getElapsedTime(),
      current,
      debug ? null : { displacement: displacementStrength, distortion: distortionStrength },
    );
  });

  return (
    <mesh ref={meshRef} scale={[1, 1, 1]} {...props}>
      {/* Geometry is rebuilt when the tessellation or the normal mode changes:
          the tangent attribute only exists for the analytic-normal branch, and
          computing it is the mount stall (276 ms at 512²), so it is skipped
          outright when nothing reads it. */}
      <sphereGeometry
        key={`${current.subdivisionX}x${current.subdivisionY}-${current.analyticNormals ? "tangent" : "vertex"}`}
        args={[1, current.subdivisionX, current.subdivisionY]}
        onUpdate={(geometry) => {
          if (current.analyticNormals) geometry.computeTangents();
        }}
      />
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={initialUniforms}
        defines={defines}
      />
    </mesh>
  );
}

export default function AbstractSphereScene({
  debug = false,
  displacementStrength,
  distortionStrength,
  dpr = [1, 2],
  fov = 45,
}: {
  debug: boolean;
  displacementStrength: React.MutableRefObject<number> | null;
  distortionStrength: React.MutableRefObject<number> | null;
  /**
   * Backing-store resolution policy, passed straight to the Canvas. Reactive:
   * r3f re-reads it on every render and re-allocates the drawing buffer when it
   * changes, so a caller that fits its box to the viewport can hand down the dpr
   * that keeps the pixel budget flat while the box itself grows.
   */
  dpr?: number | [number, number];
  /**
   * Vertical field of view. The camera sits 3.2 units out, so the frustum
   * spans ±3.2·tan(fov/2) world units at the sphere's centre — 1.325 at the
   * default 45°. The surface is displaced outward by distortion + displacement
   * (0.3 + 0.15 by default), i.e. out to r≈1.45, which is WIDER than that: the
   * bulging limb gets sliced by the canvas rectangle. Widen the fov past
   * 2·atan(1.45/3.2) ≈ 49° to give the displaced silhouette room to breathe.
   */
  fov?: number;
}) {
  // Use the globe settings hook here for the controls panel
  const {
    settings,
    hasUnsavedChanges,
    updateSetting,
    saveSettings,
    resetToDefaults,
    cancelChanges,
  } = useGlobeSettings();

  const { showSuccessToast, showErrorToast } = useContext(ToastContext);

  /* One normalized object drives both the scene and the canvas itself, so a
     theme saved before a knob existed still resolves to a value for it. */
  const blob = useMemo(() => normalizeGlobeSettings(settings), [settings]);
  const hostRef = useRef<HTMLDivElement>(null);
  const frameloop = useFrameLoop(hostRef, blob.pauseWhenHidden, blob.maxFps);

  /* The caller's dpr is already a fit budget ("as much as this box can afford");
     maxPixelRatio is the tenant's ceiling on top of it. */
  const pixelCap = Math.min(2, Math.max(0.5, blob.maxPixelRatio));
  const canvasDpr = Array.isArray(dpr)
    ? ([Math.min(dpr[0], pixelCap), Math.min(dpr[1], pixelCap)] as [number, number])
    : Math.min(dpr, pixelCap);

  // Enhanced save function with toast feedback
  const handleSaveSettings = () => {
    const success = saveSettings();
    if (success) {
      showSuccessToast(
        "Globe Settings Saved",
        "Your custom settings have been saved to browser storage",
      );
    } else {
      showErrorToast("Failed to Save Settings", "Could not save settings to browser storage");
    }
  };

  // Enhanced cancel function with toast feedback
  const handleCancelChanges = () => {
    cancelChanges();
    showSuccessToast("Changes Cancelled", "Reverted to last saved settings");
  };

  // Enhanced reset function with toast feedback
  const handleResetToDefaults = () => {
    resetToDefaults();
    showSuccessToast("Reset to Defaults", "Globe settings restored to factory defaults");
  };

  return (
    <>
      {debug && (
        <GlobeControlsPanel
          settings={settings}
          hasUnsavedChanges={hasUnsavedChanges}
          updateSetting={updateSetting}
          onSave={handleSaveSettings}
          onCancel={handleCancelChanges}
          onReset={handleResetToDefaults}
        />
      )}
      <div ref={hostRef} className="w-full h-full">
        <Canvas
          /* Antialiasing is fixed when the context is created, so the canvas is
           remounted when the toggle flips instead of silently ignoring it. */
          key={`blob-gl-${blob.antialias ? "aa" : "noaa"}`}
          dpr={canvasDpr}
          frameloop={frameloop}
          camera={{ position: [0, 0, 3.2], fov }}
          style={{
            background: "transparent",
            pointerEvents: "none",
            width: "100%",
            height: "100%",
          }}
          /* The canvas must be sized to the container's LAYOUT box, not its
           transformed box. react-use-measure (used by r3f) measures with
           getBoundingClientRect(), which INCLUDES the animated CSS scale()
           on the story layer above. On every resize the observer re-runs that
           measurement and bakes box*scale into the canvas backing store — e.g.
           a 1554px box at scale 1.664 produced a 2586px canvas, which the
           container's overflow:hidden then cropped, slicing the sphere.
           `scroll:false` does NOT fix this: it only removes scroll listeners,
           while the ResizeObserver and window-resize paths both still call
           getBoundingClientRect(). `offsetSize:true` is what actually helps —
           it overrides the measured width/height with offsetWidth/offsetHeight,
           which are layout sizes immune to transforms. The canvas is then sized
           once to the full box and the story's CSS scale is pure compositor
           work on top of it, which is what the fitted entity box is designed
           for. */
          resize={{ scroll: false, offsetSize: true }}
          gl={{
            alpha: true,
            antialias: blob.antialias,
          }}
        >
          <FrameTicker maxFps={blob.maxFps} />
          {/* CameraRotation removed: the shader's uTime animation already gives
          the sphere life (displacement + distortion morph every frame), and
          the CSS scale in LandingPage handles the story movement. Running both
          was a full scene re-render with a new view matrix every frame on top
          of a compositor scale — double work for one effect.
          OrbitControls is debug-only: it sets up wheel listeners for zoom
          that intercept scroll events even when enableZoom is false. */}
          {debug && <OrbitControls enableZoom enablePan enableRotate />}
          <BasicSphere
            debug={debug}
            dispose={null}
            displacementStrength={displacementStrength}
            distortionStrength={distortionStrength}
            settings={blob}
          />
        </Canvas>
      </div>
    </>
  );
}
