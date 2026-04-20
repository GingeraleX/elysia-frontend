/**
 * models.ts — what the models tab may offer on one row.
 *
 * Two independent facts decide a row's buttons: the model's own state, and the
 * one download the inference box runs at a time. The page carried both inline
 * and asked the same disabled question twice, which is exactly the shape where
 * an eviction slips through while another model is downloading.
 */

import type { LibraryModel, LibraryPayload } from "@/lib/api/model-library";

export interface ModelRow {
  /** Downloading, or the library says this key is the one being fetched. */
  running: boolean;
  /** Offered only when the weights are missing. */
  showDownload: boolean;
  /** Offered only when the weights are on disk. */
  showEvict: boolean;
  /** This row is mid-action, or another model is downloading. */
  actionsDisabled: boolean;
}

export function modelRow(
  model: LibraryModel,
  library: LibraryPayload | null,
  busyKey: string | null,
): ModelRow {
  // Either signal is enough: `state` is per-row and survives a reload, while
  // `downloading` is the library-wide view the poll refreshes.
  const running = model.state === "running" || library?.downloading === model.key;
  return {
    running,
    showDownload: !model.present && !running,
    showEvict: model.present && !running,
    // A second download would contend for the GPU, so the box refuses it; the
    // buttons say so instead of letting the request fail.
    actionsDisabled: busyKey === model.key || Boolean(library?.downloading),
  };
}

/**
 * The bar's width as a percentage.
 *
 * A download at 0% still gets a sliver: an empty track is indistinguishable
 * from a bar that failed to render, and that is the moment a user reloads.
 */
export function progressPercent(pct: number): number {
  return Math.max(2, pct);
}
