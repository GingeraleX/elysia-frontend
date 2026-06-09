"use client";
import type React from "react";

import LoadingDots from "../../configuration/loading-dots";
import { SettingCard, SettingGroup } from "../../configuration/setting-components";
import StackModeSlider from "../../configuration/stack-mode-slider";
import { useLocalization } from "../../../contexts/localization-context";
import { type ModelOverrides, type StackMode } from "@/lib/api/mode-toggle";
import { guessMimeFromExtension } from "./data/ingest-config";
import { analyzeFileSet, ingestGuard } from "./data/file-guard";

/**
 * Step 03: the run. The stack slider, the wait-for-models hint, the guard that
 * decides whether this file set can be ingested in this mode at all, and the
 * button. Everything that happens after the click is handed in as children.
 *
 * The guard is a module rather than an IIFE in the middle of the JSX: it is the
 * rule that stops a run which would extract nothing, and a rule buried in a
 * render function can only be tested by rendering.
 */
export function ExecuteCard({
  isLocal,
  stackBooting,
  stackMode,
  stackOverrides,
  files,
  collectionName,
  running,
  onIngest,
  children,
}: {
  isLocal: boolean;
  stackBooting: boolean;
  stackMode: StackMode;
  stackOverrides: ModelOverrides | undefined;
  files: File[];
  collectionName: string;
  running: boolean;
  onIngest: () => void;
  children: React.ReactNode;
}) {
  const { t } = useLocalization();
  const guard = ingestGuard(analyzeFileSet(files, guessMimeFromExtension), {
    isLocal,
    stackMode,
    stackBooting,
  });

  return (
    <>
      {/* 03 / Execute */}
      <SettingCard>
        <SettingGroup>
          <div>
            <p className="text-secondary text-xs font-bold uppercase tracking-widest">
              {t("data.ingest.stepExecute")}
            </p>
            <p className="text-primary text-base mt-0.5">{t("data.ingest.runPipeline")}</p>
          </div>

          {/* Stack mode slider — local only */}
          {isLocal && <StackModeSlider compact overrides={stackOverrides} />}

          {/* Slot readiness guard */}
          {isLocal && stackBooting && (
            <div className="flex items-center gap-2 text-xs text-secondary py-1">
              <LoadingDots />
              <span>{t("data.ingest.waitingModels")}</span>
            </div>
          )}

          {guard.showSoftWarning && (
            <p className="text-[11px] text-amber-400/80 leading-snug">
              ⚠️ Text files only — processing in <strong>{stackMode}</strong> mode. Quality may be
              lower than Ingestion mode, but import is allowed.
            </p>
          )}
          {guard.hasPdfInChatMode && (
            <p className="text-[11px] text-amber-400/80 leading-snug">
              ⚠️ PDF in <strong>{stackMode}</strong> mode — text will be extracted via pdf-parse (no
              vision). Switch to <strong>Ingestion</strong> mode for image-based PDF pages.
            </p>
          )}
          {guard.blockedByImages && (
            <p className="text-[11px] text-red-400/80 leading-snug">
              🔴 Images require the OCR slot — switch to <strong>Ingestion</strong> mode.
            </p>
          )}
          {guard.blockedByNonText && (
            <p className="text-[11px] text-red-400/80 leading-snug">
              🔴 Images/PDFs require Ingestion mode and a running OCR slot.
            </p>
          )}
          <button
            onClick={onIngest}
            disabled={running || !files.length || !collectionName.trim() || !guard.safeToIngest}
            title={
              !guard.safeToIngest
                ? isLocal && stackBooting
                  ? t("data.ingest.modelsStillLoading")
                  : t("data.ingest.modelsRequireIngest")
                : undefined
            }
            className="w-full py-2 text-sm font-semibold rounded-md border border-highlight text-highlight hover:bg-highlight/10 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {running
              ? t("data.ingest.ingesting")
              : isLocal && stackBooting
                ? t("data.ingest.modelsLoading")
                : t("data.ingest.analyseIngest")}
          </button>

          {children}
        </SettingGroup>
      </SettingCard>
    </>
  );
}
