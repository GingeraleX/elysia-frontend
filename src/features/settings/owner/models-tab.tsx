/**
 * Models tab: the inference box's model library, with download and eviction.
 *
 * Downloading pulls several GB onto the machine from here, one at a time, so a
 * row's buttons have to reflect both its own state and the library-wide
 * download in flight.
 *
 * The surface is the shared kit and theme tokens only, so it re-themes with the
 * rest of the application.
 */

"use client";

import { IoCloudDownloadOutline, IoRefreshOutline } from "react-icons/io5";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status";
import { formatBytes, type LibraryModel, type LibraryPayload } from "@/lib/api/model-library";
import { useLocalization } from "@/contexts/localization-context";
import { kindLabel, presenceTone } from "./labels";
import { modelRow, progressPercent } from "./models";

interface ModelsTabProps {
  library: LibraryPayload | null;
  libraryLoading: boolean;
  libraryError: string | null;
  libraryBusy: string | null;
  loadLibrary: () => void;
  startDownload: (key: string) => void;
  confirmEvict: (model: LibraryModel) => void;
}

export default function ModelsTab({
  library,
  libraryLoading,
  libraryError,
  libraryBusy,
  loadLibrary,
  startDownload,
  confirmEvict,
}: ModelsTabProps) {
  const { t } = useLocalization();
  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <PanelHeader
          icon={<IoCloudDownloadOutline />}
          iconClassName="bg-accent"
          title={t("settings.owner.models.title")}
          action={{
            label: t("settings.owner.models.reload"),
            icon: <IoRefreshOutline />,
            onClick: loadLibrary,
          }}
        />
        <p className="text-sm text-secondary">{t("settings.owner.models.description")}</p>
        {library?.model_dir && (
          <p className="break-all font-mono text-xs text-secondary">{library.model_dir}</p>
        )}
      </Panel>

      {libraryError ? (
        <Notice tone="error">{libraryError}</Notice>
      ) : libraryLoading && !library ? (
        <Panel>
          <p className="text-sm text-secondary">{t("settings.owner.models.loading")}</p>
        </Panel>
      ) : (library?.models.length ?? 0) === 0 ? (
        <EmptyState title={t("settings.owner.models.empty")} />
      ) : (
        <Panel>
          <PanelBody className="gap-0 divide-y divide-border/50">
            {library?.models.map((m) => {
              const row = modelRow(m, library, libraryBusy);
              return (
                <div key={m.key} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-[220px] flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
                        {m.key}
                        <StatusPill label={kindLabel(t, m.kind)} />
                        <StatusPill
                          label={
                            m.present
                              ? t("settings.owner.models.present")
                              : t("settings.owner.models.missing")
                          }
                          className={presenceTone(m.present)}
                        />
                      </p>
                      <p className="mt-0.5 text-xs text-secondary">
                        {m.label}
                        {m.alias ? ` · ${m.alias}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-secondary/70">
                        {formatBytes(m.bytes_present)} / {formatBytes(m.bytes_expected)}
                        {m.vram ? ` · ${m.vram}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {row.showDownload && (
                        <Button
                          variant="accept"
                          size="sm"
                          onClick={() => startDownload(m.key)}
                          disabled={row.actionsDisabled}
                        >
                          {t("settings.owner.models.download")}
                        </Button>
                      )}
                      {row.showEvict && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => confirmEvict(m)}
                          disabled={row.actionsDisabled}
                        >
                          {t("settings.owner.models.evict")}
                        </Button>
                      )}
                    </div>
                  </div>
                  {row.running && (
                    <div className="mt-3">
                      <div className="h-1.5 overflow-hidden rounded-full bg-foreground_alt">
                        <div
                          className="h-full bg-accent transition-all duration-500"
                          style={{ width: `${progressPercent(m.pct)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-secondary">
                        {t("settings.owner.models.downloading")} · {m.pct}%
                      </p>
                    </div>
                  )}
                  {m.state === "failed" && (
                    <p className="mt-2 break-words text-xs text-error">
                      {t("settings.owner.models.failed")}
                      {m.error ? `: ${m.error}` : ""}
                    </p>
                  )}
                </div>
              );
            })}
          </PanelBody>
        </Panel>
      )}
    </div>
  );
}
