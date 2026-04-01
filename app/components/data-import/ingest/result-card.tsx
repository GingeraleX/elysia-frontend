"use client";

// ─── Result card ──────────────────────────────────────────────────────────────
export function ResultCard({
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
    <div className="mt-4 flex flex-col gap-0 border border-foreground rounded-md overflow-hidden">
      <div
        className={`flex items-center justify-between px-4 py-3 border-b border-foreground ${hasRecords ? "bg-background_alt" : "bg-background"}`}
      >
        <span className={`font-bold text-sm ${hasRecords ? "text-primary" : "text-secondary"}`}>
          {hasRecords
            ? `✓ ${total} ${t("data.ingest.recordsIngested")}`
            : t("data.ingest.noRecordsExtracted")}
        </span>
        <button
          onClick={onClose}
          className="text-xs px-3 py-1 rounded border border-foreground text-secondary hover:text-primary transition-colors bg-background"
        >
          {t("data.ingest.reset")}
        </button>
      </div>
      <div className="px-4 py-3 bg-background_alt">
        {hasRecords ? (
          <p className="text-sm text-secondary">
            {t("data.ingest.storedIn")}{" "}
            <span className="text-primary font-mono">{collectionName}</span> ·{" "}
            <span className="text-primary font-semibold">{duration.toFixed(1)}s</span>
          </p>
        ) : (
          <p className="text-sm text-secondary">
            {t("data.ingest.pipelineCompleted")}{" "}
            <span className="text-primary font-semibold">{duration.toFixed(1)}s</span> —{" "}
            {t("data.ingest.noRecordsDesc")}
          </p>
        )}
      </div>
    </div>
  );
}
