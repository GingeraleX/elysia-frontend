"use client";

import { useLocalization } from "~/components/contexts/localization-context";
import { Button } from "../../../../../components/ui/button";
import { modeTone } from "./data/mode-tone";
import { type SystemMode } from "@/lib/api/mode-toggle";
import { FaServer, FaSpinner } from "react-icons/fa";
import { IoWarningOutline } from "react-icons/io5";
import { MdCloudQueue } from "react-icons/md";

/**
 * Cloud/offline tabs, the switch button for the tab you are not on, and the
 * warning that belongs to the cloud tab when its API keys are missing.
 */
export function ModeTabs({
  viewTab,
  activeMode,
  isViewingActive,
  switching,
  modeError,
  missingApiKeys,
  onSelectTab,
  onSwitch,
}: {
  viewTab: SystemMode;
  activeMode: SystemMode;
  isViewingActive: boolean;
  switching: boolean;
  modeError: string | null;
  missingApiKeys: string[];
  onSelectTab: (tab: SystemMode) => void;
  onSwitch: (to: SystemMode) => void;
}) {
  const { t } = useLocalization();
  const isCloud = viewTab === "cloud";
  const accentText = modeTone(isCloud).text;

  return (
    <>
      {/* ── Mode tab switcher ── */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex gap-1 p-1 bg-background rounded-lg border border-foreground/20 w-fit">
            {(["cloud", "local"] as SystemMode[]).map((tab) => {
              const isSelected = tab === viewTab;
              const isActive = tab === activeMode;
              return (
                <button
                  key={tab}
                  onClick={() => onSelectTab(tab)}
                  className={`
                  flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all
                  ${
                    isSelected
                      ? tab === "cloud"
                        ? "bg-highlight/15 text-highlight border border-highlight/40"
                        : "bg-accent/15 text-accent border border-accent/40"
                      : "text-secondary hover:text-primary hover:bg-foreground/10"
                  }
                `}
                >
                  {tab === "cloud" ? <MdCloudQueue size={14} /> : <FaServer size={12} />}
                  {tab === "cloud" ? t("settings.models.online") : t("settings.models.offline")}
                  {isActive && (
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded font-bold ml-1
                    ${tab === "cloud" ? "bg-highlight/20 text-highlight" : "bg-accent/20 text-accent"}`}
                    >
                      ACTIVE
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Switch button — only on inactive tab */}
          {isViewingActive ? (
            <span className={`text-xs font-medium ${accentText}`}>
              {t("general.currentlyActive")}
            </span>
          ) : (
            <Button
              disabled={switching}
              onClick={() => onSwitch(viewTab)}
              className={`text-xs flex items-center gap-1.5 h-7 px-3
                ${
                  isCloud
                    ? "bg-highlight/10 text-highlight hover:bg-highlight/20 border border-highlight/40"
                    : "bg-accent/10 text-accent hover:bg-accent/20 border border-accent/40"
                }`}
            >
              {switching ? (
                <FaSpinner className="animate-spin" size={11} />
              ) : isCloud ? (
                <MdCloudQueue size={12} />
              ) : (
                <FaServer size={11} />
              )}
              {switching
                ? t("general.switchingLabel")
                : `${t("general.switchTo", { mode: isCloud ? t("settings.models.online") : t("settings.models.offline") })}`}
            </Button>
          )}
        </div>

        {modeError && <p className="text-error text-xs">⚠️ {modeError}</p>}
      </div>

      {/* ── Cloud API key warning ── */}
      {isCloud && missingApiKeys.length > 0 && (
        <div className="flex items-start gap-2 text-xs text-warning rounded-md border border-warning/40 bg-warning/10 px-3 py-2">
          <IoWarningOutline className="mt-0.5 flex-shrink-0" size={14} />
          <span>
            {missingApiKeys.length === 1
              ? t("settings.models.missingApiKey")
              : t("settings.models.missingApiKeys")}
            : <strong>{missingApiKeys.join(", ")}</strong>.{" "}
            {t("settings.models.addInApiKeys", {
              item:
                missingApiKeys.length === 1
                  ? missingApiKeys[0]
                  : t("settings.models.missingApiKeys").toLowerCase(),
            })}
          </span>
        </div>
      )}
    </>
  );
}
