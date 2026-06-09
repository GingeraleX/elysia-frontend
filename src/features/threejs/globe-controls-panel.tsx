import { GlobeSettings, noiseSamplesPerVertex, vertexCountFor } from "./globe-config";
import { Button } from "../../components/ui/button";
import { Label } from "../../components/ui/label";

import { IoIosWarning } from "react-icons/io";
import { MdOutlineAvTimer } from "react-icons/md";
import { MdTornado } from "react-icons/md";
import { TbRulerMeasure2 } from "react-icons/tb";
import { FaRegLightbulb } from "react-icons/fa";
import { IoChevronBack, IoChevronForward, IoSparklesSharp } from "react-icons/io5";
import { FaWaveSquare } from "react-icons/fa6";
import { TbGeometry, TbGauge } from "react-icons/tb";
import { useState } from "react";
import { useLocalization } from "@/contexts/localization-context";
import { SliderRow, ColorRow } from "./globe-controls/rows";

interface GlobeControlsPanelProps {
  settings: GlobeSettings;
  hasUnsavedChanges: boolean;
  updateSetting: <K extends keyof GlobeSettings>(key: K, value: GlobeSettings[K]) => void;
  onSave: () => void;
  onCancel: () => void;
  onReset: () => void;
}

/** Compact on/off switch — matches the toggle the Theme page uses elsewhere. */
function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      aria-pressed={value}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none ${
        value ? "bg-highlight" : "bg-foreground/20"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-primary transition-transform ${
          value ? "translate-x-[1.15rem]" : "translate-x-1"
        }`}
      />
    </button>
  );
}

export default function GlobeControlsPanel({
  settings,
  hasUnsavedChanges,
  updateSetting,
  onSave,
  onCancel,
  onReset,
}: GlobeControlsPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const { t } = useLocalization();
  const c = (key: string, fb: string) => {
    const v = t(key);
    return v === key ? fb : v;
  };

  return (
    <div
      className={`fixed right-4 top-4 bg-background_alt flex flex-col gap-2 text-primary p-4 rounded-lg z-50 ${collapsed ? "w-auto" : "max-h-[90vh] overflow-y-auto w-80"}`}
    >
      {/* Header with collapse button */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">{c("settings.theme.blobSection.ctrl.panelTitle", "Settings")}</h3>
        <Button variant="ghost" onClick={() => setCollapsed(!collapsed)} className="h-10 w-10">
          {collapsed ? <IoChevronForward /> : <IoChevronBack />}
        </Button>
      </div>

      {/* Only show content when not collapsed */}
      {!collapsed && (
        <>
          {/* Action Buttons */}
          <div className="flex gap-2 mb-4">
            <Button onClick={onSave} className="bg-accent text-primary">
              {c("general.save", "Save")}
            </Button>
            <Button variant="destructive" onClick={onCancel} className="">
              {c("general.cancel", "Cancel")}
            </Button>
            <Button variant="outline" onClick={onReset} className="">
              {c("general.reset", "Reset")}
            </Button>
          </div>

          {hasUnsavedChanges && (
            <div className=" border border-warning rounded p-2 mb-4 text-sm flex items-center gap-2">
              <IoIosWarning className="text-warning" />
              <span>{c("settings.theme.blobSection.ctrl.unsaved", "Unsaved changes")}</span>
            </div>
          )}

          <div className="space-y-4">
            {/* Animation Settings */}
            <div>
              <div className="flex items-center gap-2">
                <MdOutlineAvTimer className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.animation", "Animation")}
                </p>
              </div>
              <div className="space-y-2">
                <SliderRow
                  settingKey="timeFrequency"
                  label={c("settings.theme.blobSection.ctrl.timeFreq", "Time Frequency")}
                  min={0}
                  max={2}
                  step={0.01}
                  value={settings.timeFrequency}
                  onChange={(v) => updateSetting("timeFrequency", v)}
                />
              </div>
            </div>

            {/* Distortion Settings */}
            <div>
              <div className="flex items-center gap-2">
                <MdTornado className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.distortion", "Distortion")}
                </p>
              </div>
              <div className="space-y-2">
                <SliderRow
                  settingKey="distortionFrequency"
                  label={c("settings.theme.blobSection.ctrl.frequency", "Frequency")}
                  min={0}
                  max={10}
                  step={0.001}
                  value={settings.distortionFrequency}
                  onChange={(v) => updateSetting("distortionFrequency", v)}
                />
                <SliderRow
                  settingKey="distortionStrength"
                  label={c("settings.theme.blobSection.ctrl.strength", "Strength")}
                  min={0}
                  max={10}
                  step={0.001}
                  value={settings.distortionStrength}
                  onChange={(v) => updateSetting("distortionStrength", v)}
                />
              </div>
            </div>

            {/* Displacement Settings */}
            <div>
              <div className="flex items-center gap-2">
                <TbRulerMeasure2 className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.displacement", "Displacement")}
                </p>
              </div>
              <div className="space-y-2">
                <SliderRow
                  settingKey="displacementFrequency"
                  label={c("settings.theme.blobSection.ctrl.frequency", "Frequency")}
                  min={0}
                  max={5}
                  step={0.001}
                  value={settings.displacementFrequency}
                  onChange={(v) => updateSetting("displacementFrequency", v)}
                />
                <SliderRow
                  settingKey="displacementStrength"
                  label={c("settings.theme.blobSection.ctrl.strength", "Strength")}
                  min={0}
                  max={1}
                  step={0.001}
                  value={settings.displacementStrength}
                  onChange={(v) => updateSetting("displacementStrength", v)}
                />
              </div>
            </div>

            {/* Lighting Settings */}
            <div>
              <div className="flex items-center gap-2">
                <FaRegLightbulb className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.lighting", "Lighting")}
                </p>
              </div>
              <div className="space-y-2">
                <ColorRow
                  label={c("settings.theme.blobSection.ctrl.bodyColor", "Blob Body Color")}
                  value={settings.baseColor ?? "#191919"}
                  onChange={(v) => updateSetting("baseColor", v)}
                />
                <ColorRow
                  label={c("settings.theme.blobSection.ctrl.bgColor", "Background Color")}
                  value={settings.backgroundColor}
                  onChange={(v) => updateSetting("backgroundColor", v)}
                  transparentSentinel="transparent"
                  transparentLabel={c("settings.theme.blobSection.ctrl.transparent", "transparent")}
                />
                <ColorRow
                  label={c("settings.theme.blobSection.ctrl.lightAColor", "Light A Color")}
                  value={settings.lightAColor}
                  onChange={(v) => updateSetting("lightAColor", v)}
                />
                <SliderRow
                  settingKey="lightAIntensity"
                  label={c("settings.theme.blobSection.ctrl.lightAIntensity", "Light A Intensity")}
                  min={0}
                  max={10}
                  step={0.001}
                  value={settings.lightAIntensity}
                  onChange={(v) => updateSetting("lightAIntensity", v)}
                />
                <ColorRow
                  label={c("settings.theme.blobSection.ctrl.lightBColor", "Light B Color")}
                  value={settings.lightBColor}
                  onChange={(v) => updateSetting("lightBColor", v)}
                />
                <SliderRow
                  settingKey="lightBIntensity"
                  label={c("settings.theme.blobSection.ctrl.lightBIntensity", "Light B Intensity")}
                  min={0}
                  max={10}
                  step={0.001}
                  value={settings.lightBIntensity}
                  onChange={(v) => updateSetting("lightBIntensity", v)}
                />
              </div>
            </div>

            {/* Fresnel Settings */}
            <div>
              <div className="flex items-center gap-2">
                <IoSparklesSharp className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.fresnel", "Fresnel")}
                </p>
              </div>
              <div className="space-y-2">
                <SliderRow
                  settingKey="fresnelOffset"
                  label={c("settings.theme.blobSection.ctrl.fresnelOffset", "Offset")}
                  min={-1}
                  max={1}
                  step={0.001}
                  value={settings.fresnelOffset}
                  onChange={(v) => updateSetting("fresnelOffset", v)}
                />
                <SliderRow
                  settingKey="fresnelMultiplier"
                  label={c("settings.theme.blobSection.ctrl.fresnelMultiplier", "Multiplier")}
                  min={0}
                  max={5}
                  step={0.001}
                  value={settings.fresnelMultiplier}
                  onChange={(v) => updateSetting("fresnelMultiplier", v)}
                />
                <SliderRow
                  settingKey="fresnelPower"
                  label={c("settings.theme.blobSection.ctrl.fresnelPower", "Power")}
                  min={0}
                  max={15}
                  step={0.001}
                  value={settings.fresnelPower}
                  onChange={(v) => updateSetting("fresnelPower", v)}
                />
              </div>
            </div>

            {/* Noise Settings */}
            <div>
              <div className="flex items-center gap-2">
                <FaWaveSquare className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.noise", "Noise")}
                </p>
              </div>
              {!settings.surfaceNoise && (
                <p className="text-xs text-secondary mt-1">
                  {c(
                    "settings.theme.blobSection.ctrl.noiseOff",
                    "Surface grain is off — these sliders do nothing until it is switched on under Performance.",
                  )}
                </p>
              )}
              <div className="space-y-2">
                <SliderRow
                  settingKey="noiseStrength"
                  label={c("settings.theme.blobSection.ctrl.strength", "Strength")}
                  min={0}
                  max={10}
                  step={0.01}
                  value={settings.noiseStrength}
                  disabled={!settings.surfaceNoise}
                  onChange={(v) => updateSetting("noiseStrength", v)}
                />
                <SliderRow
                  settingKey="noiseFrequency"
                  label={c("settings.theme.blobSection.ctrl.frequency", "Frequency")}
                  min={0}
                  max={5}
                  step={0.01}
                  value={settings.noiseFrequency}
                  disabled={!settings.surfaceNoise}
                  onChange={(v) => updateSetting("noiseFrequency", v)}
                />
              </div>
            </div>

            {/* Geometry Settings */}
            <div>
              <div className="flex items-center gap-2">
                <TbGeometry className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.geometry", "Geometry")}
                </p>
              </div>

              {/* Performance Warning */}
              <div className="border border-warning rounded p-2 my-2 text-sm flex items-center gap-2">
                <IoIosWarning className="text-warning" />
                <span>
                  {c(
                    "settings.theme.blobSection.ctrl.subdivWarning",
                    "High subdivision values may impact performance",
                  )}
                </span>
              </div>

              <div className="space-y-2">
                <SliderRow
                  settingKey="subdivisionX"
                  label={c("settings.theme.blobSection.ctrl.subdivX", "Subdivision X")}
                  min={1}
                  max={3000}
                  step={1}
                  value={settings.subdivisionX}
                  onChange={(v) => updateSetting("subdivisionX", v)}
                />
                <SliderRow
                  settingKey="subdivisionY"
                  label={c("settings.theme.blobSection.ctrl.subdivY", "Subdivision Y")}
                  min={1}
                  max={3000}
                  step={1}
                  value={settings.subdivisionY}
                  onChange={(v) => updateSetting("subdivisionY", v)}
                />
              </div>
            </div>

            {/* Performance Settings — what one frame costs */}
            <div>
              <div className="flex items-center gap-2">
                <TbGauge className="text-primary" />
                <p className="font-semibold">
                  {" "}
                  {c("settings.theme.blobSection.ctrl.perf", "Performance")}
                </p>
              </div>
              <p className="text-xs text-secondary mt-1">
                {c(
                  "settings.theme.blobSection.ctrl.perfHint",
                  "What one frame costs. The blob is vertex-bound, so tessellation and the two shading switches below decide whether it runs smoothly on integrated graphics and phones.",
                )}
              </p>

              <div className="space-y-2 mt-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs">
                    {c("settings.theme.blobSection.ctrl.vertexNormals", "Detailed normals")}
                  </Label>
                  <Toggle
                    value={settings.analyticNormals}
                    onChange={(v) => updateSetting("analyticNormals", v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs">
                    {c("settings.theme.blobSection.ctrl.surfaceNoise", "Surface grain")}
                  </Label>
                  <Toggle
                    value={settings.surfaceNoise}
                    onChange={(v) => updateSetting("surfaceNoise", v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs">
                    {c("settings.theme.blobSection.ctrl.antialias", "Antialiasing")}
                  </Label>
                  <Toggle
                    value={settings.antialias}
                    onChange={(v) => updateSetting("antialias", v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs">
                    {c("settings.theme.blobSection.ctrl.pauseHidden", "Pause when hidden")}
                  </Label>
                  <Toggle
                    value={settings.pauseWhenHidden}
                    onChange={(v) => updateSetting("pauseWhenHidden", v)}
                  />
                </div>

                <SliderRow
                  settingKey="maxPixelRatio"
                  label={c("settings.theme.blobSection.ctrl.pixelRatio", "Pixel ratio cap")}
                  min={0.5}
                  max={2}
                  step={0.25}
                  value={settings.maxPixelRatio}
                  onChange={(v) => updateSetting("maxPixelRatio", v)}
                  readout={`${(settings.maxPixelRatio ?? 1).toFixed(2)}×`}
                />

                <SliderRow
                  settingKey="maxFps"
                  label={c("settings.theme.blobSection.ctrl.maxFps", "Frame cap")}
                  min={15}
                  max={120}
                  step={5}
                  value={settings.maxFps}
                  onChange={(v) => updateSetting("maxFps", v)}
                  readout={
                    settings.maxFps >= 60
                      ? `${settings.maxFps}+ (${c("settings.theme.blobSection.ctrl.vsync", "display refresh")})`
                      : `${settings.maxFps} fps`
                  }
                />

                <div className="border border-foreground/40 rounded p-2 text-xs text-secondary">
                  <span className="text-primary font-semibold">
                    {c("settings.theme.blobSection.ctrl.cost", "Estimated vertex cost")}:
                  </span>{" "}
                  {vertexCountFor(settings).toLocaleString()}{" "}
                  {c("settings.theme.blobSection.ctrl.vertices", "vertices")} ×{" "}
                  {noiseSamplesPerVertex(settings)}{" "}
                  {c("settings.theme.blobSection.ctrl.noisePerVertex", "noise samples")}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
