"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";

import { IoText } from "react-icons/io5";
import { PiListNumbers } from "react-icons/pi";
import { PiIdentificationBadge } from "react-icons/pi";
import { TbToggleLeft } from "react-icons/tb";
import DataCell from "./components/data-cell";
import { FaBoxArchive } from "react-icons/fa6";
import { formatCellText, formatColumnLabel, isEmptyCell } from "./components/data-table-format";

interface DataTableProps {
  data: Record<string, unknown>[] | null;
  /** Column names in order; values are schema types in the explorer, ignored in chat. */
  header: Record<string, unknown>;

  setSortOn?: (sort_on: string) => void;
  ascending?: boolean;
  sortOn?: string;
  stickyHeaders?: boolean;
  maxHeight?: string;
  loadingData?: boolean;
  /**
   * Let long cells wrap instead of forcing a fixed column width.
   *
   * The chat renders tables inside a ~700px column: with `whitespace-nowrap`
   * and a 150px minimum per column, a wide table pushed its content out of view
   * and had to be scrolled sideways. The explorer keeps the nowrap default
   * because there the table has the whole page and comparing rows matters.
   */
  wrapCells?: boolean;
  /**
   * Soften raw schema values for a business reader: a relation pair `[id,"X"]`
   * reads as "X", an unset cell reads as a dash, and a field name reads as a
   * spaced title. The explorer keeps the raw rendering; clicking a row still
   * opens the untouched record in DataCell.
   */
  humanize?: boolean;
  /**
   * Fit the row inspector to a chat card instead of the full-page explorer:
   * compact rows and uniform spacing, no sticky header. Set by the displays
   * that render inside the conversation column.
   */
  compactInspector?: boolean;
}

const DataTable: React.FC<DataTableProps> = ({
  data,
  header,
  setSortOn,
  ascending,
  sortOn,
  stickyHeaders = false,
  maxHeight,
  loadingData,
  wrapCells = false,
  humanize = false,
  compactInspector = false,
}) => {
  const [selectedRow, setSelectedRow] = useState<number | null>(null);

  useEffect(() => {
    setSelectedRow(null);
  }, [data, header]);

  if (!data) return null;

  const containerStyle =
    stickyHeaders && maxHeight
      ? {
          maxHeight,
          overflowY: "auto" as const,
        }
      : {};

  const containerClassName = stickyHeaders
    ? `flex flex-col w-full transition-all duration-300 ${loadingData ? "opacity-50" : ""}`
    : `flex flex-col flex-1 min-w-0 min-h-0 overflow-auto w-full transition-all duration-300 ${loadingData ? "opacity-50" : ""}`;

  // framer-motion keeps the last animated value of a key dropped from the
  // target, so minHeight must stay in it and animate back to 0 on close —
  // otherwise the container keeps the inspector's height as dead space.
  // The 450px reservation belongs to the full-height explorer (maxHeight
  // "100%"); a chat card capped in vh lets the inspector take its natural
  // height and scroll instead of forcing 450px into a ~250px box.
  const dynamicContainerStyle = {
    ...containerStyle,
    minHeight: selectedRow !== null && maxHeight === "100%" ? "450px" : "0px",
    height: "auto",
  };

  return (
    <motion.div
      className={containerClassName}
      style={containerStyle}
      animate={dynamicContainerStyle}
      transition={{
        duration: 0.4,
        ease: "easeInOut",
      }}
    >
      {/* Scrollable wrapper */}
      <div className="overflow-x-auto w-full max-w-full">
        {selectedRow === null ? (
          <table
            className={`table-auto w-full ${wrapCells ? "whitespace-normal break-words" : "whitespace-nowrap"}`}
          >
            <thead className={stickyHeaders ? "sticky top-0 bg-background z-10" : ""}>
              <tr className="text-left text-secondary text-sm">
                <th className="p-2">#</th>
                {Object.keys(header).map((key) => (
                  <th
                    key={key}
                    className={`cursor-pointer p-2 items-center gap-2 ${wrapCells ? "break-words" : "min-w-[150px]"}`}
                    onClick={() => setSortOn && header[key] != "uuid" && setSortOn(key)}
                  >
                    <div className="flex flex-row items-center gap-2 text-secondary ">
                      {header[key] === "text" || header[key] === "text[]" ? (
                        <IoText className="w-4 h-4" />
                      ) : header[key] === "number" ? (
                        <PiListNumbers className="w-4 h-4" />
                      ) : header[key] === "boolean" ? (
                        <TbToggleLeft className="w-4 h-4" />
                      ) : header[key] === "uuid" ? (
                        <PiIdentificationBadge className="w-4 h-4" />
                      ) : header[key] === "object" || header[key] === "object[]" ? (
                        <FaBoxArchive className="w-4 h-4" />
                      ) : null}
                      <p className="text-sm text-primary">
                        {humanize ? formatColumnLabel(key) : key}
                      </p>
                      {sortOn === key && <span>{ascending ? "↑" : "↓"}</span>}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((item, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={`hover:bg-foreground_alt ${
                    rowIndex % 2 === 1 ? "bg-background_alt" : ""
                  }`}
                >
                  <td className="px-2 py-2 text-sm text-secondary">{rowIndex + 1}</td>
                  {Object.keys(header).map((key, colIndex) => {
                    const value = item[key];
                    const isBoolean = typeof value === "boolean";

                    return (
                      <td
                        key={`${rowIndex}-${colIndex}`}
                        onClick={() => setSelectedRow(rowIndex)}
                        className="truncate px-2 py-2 text-sm cursor-pointer max-w-[250px]"
                      >
                        {humanize ? (
                          isEmptyCell(value) ? (
                            <span className="text-secondary">—</span>
                          ) : (
                            <span className="text-primary">{formatCellText(value)}</span>
                          )
                        ) : value !== undefined && value !== null ? (
                          typeof value === "object" ? (
                            <span className="text-primary">{JSON.stringify(value, null, 0)}</span>
                          ) : isBoolean ? (
                            <span
                              className={`font-mono text-xs ${
                                value ? "text-green-400 " : "text-red-400 "
                              }`}
                            >
                              {String(value)}
                            </span>
                          ) : (
                            <span className="text-primary">{String(value)}</span>
                          )
                        ) : value === null ? (
                          <span className="text-secondary italic">null</span>
                        ) : (
                          ""
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <motion.div
            className="flex flex-col w-full min-w-0 relative"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <DataCell
              selectedCell={data[selectedRow] ?? null}
              onClose={() => setSelectedRow(null)}
              compact={compactInspector}
            />
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default DataTable;
