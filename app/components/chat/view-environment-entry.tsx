"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { IoClose } from "react-icons/io5";
import { TbEye } from "react-icons/tb";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import DataTable from "@/app/components/explorer/data-table";
import { useLocalization } from "@/app/components/contexts/localization-context";
import type { ViewEnvironmentPayload } from "@/app/types/chat";

/**
 * The reasoning view's environment preview.
 *
 * Upstream renders this as a button that opens a table of the records the agent
 * inspected; the adaptation keeps that shape and changes three things:
 *
 * - the payload is the array form the backend actually emits (`tool_names`,
 *   `metadata_keys`), not upstream's singular fields, so several tools/keys are
 *   displayed rather than silently dropped;
 * - the copy is localized;
 * - the table is Enviria's own `DataTable`, whose `wrapCells` mode exists for
 *   the narrow chat column — and which already renders booleans as true/false
 *   rather than as empty cells.
 */

/** What `DataTable` accepts. Reused instead of widening the component's prop. */
type TableData = React.ComponentProps<typeof DataTable>["data"];

/**
 * Column types for the table header, inferred from the first non-null value.
 *
 * `DataTable` uses these to pick a cell renderer, so a boolean column must be
 * labelled `boolean` — labelled `text`, it would be stringified back into an
 * opaque `true`/`false` and lose the colouring the boolean renderer applies.
 */
function inferHeader(
  rows: Record<string, unknown>[]
): { [key: string]: string } {
  const header: { [key: string]: string } = {};
  const keys = new Set<string>();
  rows.forEach((row) => Object.keys(row).forEach((key) => keys.add(key)));

  keys.forEach((key) => {
    header[key] = "text";
    for (const row of rows) {
      const value = row[key];
      if (value === null || value === undefined) continue;
      if (typeof value === "boolean") header[key] = "boolean";
      else if (typeof value === "number") header[key] = "number";
      else if (Array.isArray(value)) {
        header[key] = typeof value[0] === "object" ? "object[]" : "text[]";
      } else if (typeof value === "object") header[key] = "object";
      break;
    }
  });

  return header;
}

/** Join the payload's array fields for the dialog subtitle. */
function joinList(values: unknown[], max = 3): string {
  if (!values || values.length === 0) return "";
  const shown = values.slice(0, max).map((v) => String(v));
  return values.length > max
    ? `${shown.join(", ")} +${values.length - max}`
    : shown.join(", ");
}

interface ViewEnvironmentEntryProps {
  payload: ViewEnvironmentPayload;
  isLast?: boolean;
}

const pulseVariants = {
  animate: {
    opacity: [0.7, 1, 0.7],
    transition: { duration: 1.5, repeat: Infinity, ease: "easeInOut" as const },
  },
};

const ViewEnvironmentEntry = ({
  payload,
  isLast = false,
}: ViewEnvironmentEntryProps) => {
  const { t } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);

  const { rows, header } = useMemo(() => {
    const data = payload.environment_preview ?? [];
    return { rows: data, header: inferHeader(data) };
  }, [payload.environment_preview]);
  const itemCount = rows.length;
  const columnCount = Object.keys(header).length;

  // The manifest is a list of keys and a parallel list of values; showing them
  // as `key: value` pairs is what makes "collections: 2" readable.
  const manifest = payload.metadata_keys
    .map((key, i) => ({ key, value: payload.metadata_values?.[i] }))
    .filter((entry) => entry.value !== undefined && entry.value !== null);

  return (
    <>
      <div className="py-1.5">
        <motion.button
          onClick={() => setIsOpen(true)}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-accent/30 bg-accent/10 px-2.5 py-1 transition-colors hover:bg-accent/20"
          variants={isLast ? pulseVariants : undefined}
          animate={isLast ? "animate" : undefined}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <TbEye className="text-xs text-accent" />
          <span className="text-[11px] font-bold text-accent">
            {itemCount > 0
              ? t("chat.viewEnvironmentViewed").replace(
                  "{count}",
                  String(itemCount)
                )
              : t("chat.viewEnvironmentOpening")}
          </span>
        </motion.button>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="flex max-h-[80vh] max-w-4xl flex-col overflow-hidden border-foreground/10 bg-background/80 p-0 shadow-2xl backdrop-blur-xl [&>button]:hidden">
          <DialogHeader className="flex-shrink-0 border-b border-foreground/10 p-6 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10">
                  <TbEye className="text-lg text-accent" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-semibold text-primary">
                    {t("chat.viewEnvironmentTitle")}
                  </DialogTitle>
                  <p className="mt-0.5 text-xs text-secondary">
                    {t("chat.viewEnvironmentTool")}:{" "}
                    <span className="text-accent">
                      {joinList(payload.tool_names)}
                    </span>
                    {manifest.length > 0 && (
                      <>
                        {" · "}
                        {manifest
                          .map(
                            (entry) =>
                              `${entry.key}: ${joinList([entry.value], 1)}`
                          )
                          .join(" · ")}
                      </>
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-2 text-secondary transition-colors hover:bg-foreground/10 hover:text-primary"
              >
                <IoClose size={18} />
              </button>
            </div>
          </DialogHeader>

          <motion.div
            className="overflow-y-auto overflow-x-auto p-6 pt-4"
            style={{ maxHeight: "calc(80vh - 140px)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            {itemCount === 0 ? (
              <div className="flex items-center justify-center rounded-lg border border-foreground/10 py-12 text-secondary">
                <p className="text-sm">{t("chat.viewEnvironmentEmpty")}</p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-foreground/10">
                <DataTable
                  data={rows as unknown as TableData}
                  header={header}
                  stickyHeaders={false}
                  wrapCells
                />
              </div>
            )}
          </motion.div>

          {itemCount > 0 && (
            <div className="flex flex-shrink-0 items-center justify-between border-t border-foreground/10 px-6 py-3 text-xs text-secondary">
              <span>
                {t("chat.viewEnvironmentItems").replace(
                  "{count}",
                  String(itemCount)
                )}
              </span>
              <span>
                {t("chat.viewEnvironmentColumns").replace(
                  "{count}",
                  String(columnCount)
                )}
              </span>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ViewEnvironmentEntry;
