"use client";

import { IoCheckmarkCircleOutline, IoWarningOutline } from "react-icons/io5";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/**
 * The outcome of a run.
 *
 * It is a notice rather than a card: it sits inside the execute panel, and a
 * second frame inside a panel is exactly the nesting the shared panel exists
 * to remove. The tone says the outcome — records stored, or nothing extracted.
 */
export function ResultNotice({
  total,
  duration,
  collectionName,
  onClose,
  t,
}: {
  total: number;
  duration: number;
  collectionName: string;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const hasRecords = total > 0;

  return (
    <Notice
      tone={hasRecords ? "success" : "warning"}
      icon={hasRecords ? <IoCheckmarkCircleOutline size={14} /> : <IoWarningOutline size={14} />}
      title={
        hasRecords
          ? `${total} ${t("data.ingest.recordsIngested")}`
          : t("data.ingest.noRecordsExtracted")
      }
    >
      {hasRecords ? (
        <p>
          {t("data.ingest.storedIn")}{" "}
          <span className="font-mono text-primary">{collectionName}</span> ·{" "}
          <span className="font-semibold text-primary">{duration.toFixed(1)}s</span>
        </p>
      ) : (
        <p>
          {t("data.ingest.pipelineCompleted")} {duration.toFixed(1)}s —{" "}
          {t("data.ingest.noRecordsDesc")}
        </p>
      )}
      <Button variant="ghost" size="sm" className="w-fit px-0" onClick={onClose}>
        {t("data.ingest.reset")}
      </Button>
    </Notice>
  );
}
