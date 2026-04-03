/**
 * Models tab: the inference box's model library, with download and eviction.
 *
 * Downloading pulls several GB onto the machine from here, one at a time, so a
 * row's buttons have to reflect both its own state and the library-wide
 * download in flight.
 */

"use client";

import { formatBytes, type LibraryModel, type LibraryPayload } from "@/lib/api/model-library";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface ModelsTabProps {
  library: LibraryPayload | null;
  libraryLoading: boolean;
  libraryError: string | null;
  libraryBusy: string | null;
  loadLibrary: () => void;
  startDownload: (key: string) => void;
  confirmEvict: (model: LibraryModel) => void;
  kindLabel: (kind: string) => string;
}

export default function ModelsTab({
  library,
  libraryLoading,
  libraryError,
  libraryBusy,
  loadLibrary,
  startDownload,
  confirmEvict,
  kindLabel,
}: ModelsTabProps) {
  const { t } = useLocalization();
  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            {t("settings.owner.models.title")}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t("settings.owner.models.description")}
          </p>
          {library?.model_dir && (
            <p className="text-xs font-mono text-gray-500 dark:text-gray-400 mt-1 break-all">
              {library.model_dir}
            </p>
          )}
        </div>
        <button
          onClick={loadLibrary}
          disabled={libraryLoading}
          className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
        >
          {t("settings.owner.models.reload")}
        </button>
      </div>

      {libraryError ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-red-600 dark:text-red-400 break-words">
          {libraryError}
        </div>
      ) : libraryLoading && !library ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
          {t("settings.owner.models.loading")}
        </div>
      ) : (library?.models.length ?? 0) === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400">
          {t("settings.owner.models.empty")}
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
          {library!.models.map((m) => {
            const running = m.state === "running" || library?.downloading === m.key;
            const busy = libraryBusy === m.key;
            return (
              <div key={m.key} className="p-4">
                <div className="flex items-start gap-3 flex-wrap">
                  <div className="flex-1 min-w-[220px]">
                    <p className="text-sm font-medium text-gray-900 dark:text-white flex items-center gap-2 flex-wrap">
                      {m.key}
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                        {kindLabel(m.kind)}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          m.present
                            ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                            : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400"
                        }`}
                      >
                        {m.present
                          ? t("settings.owner.models.present")
                          : t("settings.owner.models.missing")}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {m.label}
                      {m.alias ? ` · ${m.alias}` : ""}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                      {formatBytes(m.bytes_present)} / {formatBytes(m.bytes_expected)}
                      {m.vram ? ` · ${m.vram}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!m.present && !running && (
                      <button
                        onClick={() => startDownload(m.key)}
                        disabled={busy || !!library?.downloading}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {t("settings.owner.models.download")}
                      </button>
                    )}
                    {m.present && !running && (
                      <button
                        onClick={() => confirmEvict(m)}
                        disabled={busy || !!library?.downloading}
                        className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {t("settings.owner.models.evict")}
                      </button>
                    )}
                  </div>
                </div>
                {running && (
                  <div className="mt-3">
                    <div className="h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                      <div
                        className="h-full bg-red-500 transition-all duration-500"
                        style={{ width: `${Math.max(2, m.pct)}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {t("settings.owner.models.downloading")} · {m.pct}%
                    </p>
                  </div>
                )}
                {m.state === "failed" && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-2 break-words">
                    {t("settings.owner.models.failed")}
                    {m.error ? `: ${m.error}` : ""}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
