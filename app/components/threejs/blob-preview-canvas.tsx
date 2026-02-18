"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import vertex from "./vertex.glsl";
import fragment from "./fragment.glsl";
import { GlobeSettings, DEFAULT_GLOBE_SETTINGS, normalizeGlobeSettings } from "./globe-config";
import { FrameTicker, useFrameLoop } from "./frame-budget";

// ─── Syncs WebGL clear color with the backgroundColor setting ─────────────────
function BackgroundSync({ bg }: { bg: string }) {
  const { gl } = useThree();
  useEffect(() => {
    if (bg === "transparent") {
      gl.setClearColor(0x000000, 0);
    } else {
      gl.setClearColor(new THREE.Color(bg), 1);
    }
  }, [bg, gl]);
  return null;
}

// ─── Same BasicSphere as AbstractSphere (correct uniforms + geometry) ─────────
function BasicSphere({ settings }: { settings: GlobeSettings }) {
  const meshRef = useRef<THREE.Mesh>(null!);
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const materialRef = useRef<any>(null!);
  const s = settings ?? DEFAULT_GLOBE_SETTINGS;

  /* Quality switches — same contract as AbstractSphere: a define change only
     takes effect once the material is flagged for recompilation. */
  const defines = useMemo<Record<string, string>>(() => {
    const bag: Record<string, string> = {
      ANALYTIC_NORMALS: s.analyticNormals ? "1" : "0",
      SURFACE_NOISE: s.surfaceNoise ? "1" : "0",
    };
    if (s.analyticNormals) bag.USE_TANGENT = "";
    return bag;
  }, [s.analyticNormals, s.surfaceNoise]);

  useEffect(() => {
    const material = materialRef.current;
    if (!material) return;
    material.defines = { ...defines };
    material.needsUpdate = true;
  }, [defines]);

  const uniformsRef = useRef({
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
    uFresnelMultiplier: { value: s.fresnelMultiplier },
    uFresnelPower: { value: s.fresnelPower },
    uNoiseStrength: { value: s.noiseStrength },
    uNoiseFrequency: { value: s.noiseFrequency },
    uBaseColor: { value: new THREE.Color(s.baseColor ?? "#191919") },
  });

  useEffect(() => {
    const u = uniformsRef.current;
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
    u.uFresnelMultiplier.value = s.fresnelMultiplier;
    u.uFresnelPower.value = s.fresnelPower;
    u.uNoiseStrength.value = s.noiseStrength;
    u.uNoiseFrequency.value = s.noiseFrequency;
    u.uBaseColor.value = new THREE.Color(s.baseColor ?? "#191919");
  }, [settings]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    uniformsRef.current.uTime.value = clock.getElapsedTime();
  });

  return (
    <mesh ref={meshRef} scale={[1, 1, 1]}>
      <sphereGeometry
        key={`${s.subdivisionX}x${s.subdivisionY}-${s.analyticNormals ? "tangent" : "vertex"}`}
        args={[1, s.subdivisionX, s.subdivisionY]}
        onUpdate={(geo) => {
          if (s.analyticNormals) geo.computeTangents();
        }}
      />
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniformsRef.current}
        defines={defines}
      />
    </mesh>
  );
}

// ─── BlobPreviewCanvas ────────────────────────────────────────────────────────
interface BlobPreviewCanvasProps {
  settings?: GlobeSettings;
  className?: string;
}

export default function BlobPreviewCanvas({ settings, className }: BlobPreviewCanvasProps) {
  const s = useMemo(() => normalizeGlobeSettings(settings), [settings]);
  const bg = s.backgroundColor ?? "transparent";
  const isTransparent = bg === "transparent";
  const hostRef = useRef<HTMLDivElement>(null);
  const frameloop = useFrameLoop(hostRef, s.pauseWhenHidden, s.maxFps);
  const pixelCap = Math.min(2, Math.max(0.5, s.maxPixelRatio));

  return (
    <div ref={hostRef} className={className}>
    <Canvas
      key={`blob-preview-gl-${s.antialias ? "aa" : "noaa"}`}
      dpr={[Math.min(1, pixelCap), pixelCap]}
      frameloop={frameloop}
      camera={{ position: [0, 0, 3.2], fov: 45 }}
      style={{ background: isTransparent ? "transparent" : bg, width: "100%", height: "100%" }}
      gl={{ alpha: true, antialias: s.antialias }}
      onCreated={({ gl }) => {
        gl.setClearColor(isTransparent ? 0x000000 : new THREE.Color(bg), isTransparent ? 0 : 1);
      }}
    >
      <FrameTicker maxFps={s.maxFps} />
      <BackgroundSync bg={bg} />
      <OrbitControls enableZoom={false} enablePan={false} enableRotate={true} />
      <BasicSphere settings={s} />
    </Canvas>
    </div>
  );
}
