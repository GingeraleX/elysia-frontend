/**
 * Model Library section — the inference box's local models, wired to
 * /api/custom/model-library*.
 *
 * Download pulls several GB onto the machine, one at a time; eviction removes
 * the weights behind a confirmation. A download runs as a detached process on
 * the other machine, so the only way to see progress is to ask again — hence the
 * poll while this section stays open. The tab is presentational; this owns the
 * state. Mounted only for an OWNER on the "models" section.
 */

"use client";

import { useCallback, useContext, useEffect, useState } from "react";
import { ToastContext } from "@/contexts/toast-context";
import { useLocalization } from "@/contexts/localization-context";
import {
  evictModel,
  getModelLibrary,
  startModelDownload,
  type LibraryModel,
  type LibraryPayload,
} from "@/lib/api/model-library";
import ModelsTab from "./models-tab";

export default function ModelsSection() {
  const { t } = useLocalization();
  const { showErrorToast, showSuccessToast, showConfirmModal } = useContext(ToastContext);

  const [library, setLibrary] = useState<LibraryPayload | null>(null);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [libraryBusy, setLibraryBusy] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    setLibraryLoading(true);
    const res = await getModelLibrary(true);
    if (res.success) {
      setLibrary(res);
      setLibraryError(null);
    } else {
      // 503 = MODEL_CATALOG_URL unset on the backend, i.e. the service is not
      // wired yet. The server message says so; don't dress it up.
      setLibraryError(res.error ?? t("settings.owner.models.downloadFailed"));
    }
    setLibraryLoading(false);
  }, [t]);

  const startDownload = useCallback(
    async (key: string) => {
      setLibraryBusy(key);
      const res = await startModelDownload(key);
      if (res.success) {
        showSuccessToast(t("settings.owner.models.downloadStarted", { model: key }));
      } else {
        showErrorToast(res.error ?? t("settings.owner.models.downloadFailed"));
      }
      setLibraryBusy(null);
      loadLibrary();
    },
    [loadLibrary, showErrorToast, showSuccessToast, t],
  );

  const confirmEvict = useCallback(
    (model: LibraryModel) => {
      showConfirmModal(
        t("settings.owner.models.evictConfirm"),
        t("settings.owner.models.evictConfirmBody", { model: model.key }),
        async () => {
          setLibraryBusy(model.key);
          const res = await evictModel(model.key);
          if (res.success) {
            showSuccessToast(t("settings.owner.models.evictDone", { model: model.key }));
          } else {
            showErrorToast(res.error ?? t("settings.owner.models.evictFailed"));
          }
          setLibraryBusy(null);
          loadLibrary();
        },
      );
    },
    [loadLibrary, showConfirmModal, showErrorToast, showSuccessToast, t],
  );

  // One fetch on open, then a poll while the section stays open.
  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    const id = setInterval(loadLibrary, 3000);
    return () => clearInterval(id);
  }, [loadLibrary]);

  return (
    <ModelsTab
      library={library}
      libraryLoading={libraryLoading}
      libraryError={libraryError}
      libraryBusy={libraryBusy}
      loadLibrary={loadLibrary}
      startDownload={startDownload}
      confirmEvict={confirmEvict}
    />
  );
}
