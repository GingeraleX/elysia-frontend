"use client";
import type React from "react";

import { IoWarningOutline } from "react-icons/io5";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { StatusDot } from "@/components/ui/status";
import StackModeSlider from "../../configuration/stack-mode-slider";
import { useLocalization } from "@/contexts/localization-context";
import { type ModelOverrides, type StackMode } from "@/lib/api/mode-toggle";
import { displayStackMode } from "./data/display-names";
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
  const modeLabel = displayStackMode(stackMode, t);

  return (
    <Panel>
      <PanelHeader eyebrow={t("data.ingest.stepExecute")} title={t("data.ingest.runPipeline")} />

      <PanelBody>
        {/* Stack mode slider — local only */}
        {isLocal && <StackModeSlider compact overrides={stackOverrides} />}

        {/* Slot readiness guard */}
        {isLocal && stackBooting && (
          <div className="flex items-center gap-2 py-1 text-xs text-secondary">
            <StatusDot state="loading" />
            <span className="shine">{t("data.ingest.waitingModels")}</span>
          </div>
        )}

        {guard.showSoftWarning && (
          <Notice tone="warning" icon={<IoWarningOutline size={14} />}>
            {t("data.ingest.textOnlyWarning", { mode: modeLabel })}
          </Notice>
        )}
        {guard.hasPdfInChatMode && (
          <Notice tone="warning" icon={<IoWarningOutline size={14} />}>
            {t("data.ingest.pdfChatModeWarning", { mode: modeLabel })}
          </Notice>
        )}
        {guard.blockedByImages && (
          <Notice tone="error" icon={<IoWarningOutline size={14} />}>
            {t("data.ingest.imagesRequireOcrSlot")}
          </Notice>
        )}
        {guard.blockedByNonText && (
          <Notice tone="error" icon={<IoWarningOutline size={14} />}>
            {t("data.ingest.nonTextRequireIngestion")}
          </Notice>
        )}

        <Button
          variant="default"
          className="w-full justify-center"
          onClick={onIngest}
          disabled={running || !files.length || !collectionName.trim() || !guard.safeToIngest}
          title={
            !guard.safeToIngest
              ? isLocal && stackBooting
                ? t("data.ingest.modelsStillLoading")
                : t("data.ingest.modelsRequireIngest")
              : undefined
          }
        >
          {running
            ? t("data.ingest.ingesting")
            : isLocal && stackBooting
              ? t("data.ingest.modelsLoading")
              : t("data.ingest.analyseIngest")}
        </Button>

        {children}
      </PanelBody>
    </Panel>
  );
}
