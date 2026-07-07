"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../../../components/ui/collapsible";
import { ChevronDownIcon, ChevronRightIcon, CopyIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalization } from "@/contexts/localization-context";

interface DataCellProps {
  selectedCell: Record<string, unknown> | null;
  onClose?: () => void;
  /** Fit the record into a chat card: compact rows, no sticky header, uniform spacing. */
  compact?: boolean;
}

type DataType = "text" | "number" | "json" | "array" | "boolean" | "null" | "undefined";

const DataCell: React.FC<DataCellProps> = ({ selectedCell, onClose, compact = false }) => {
  const [expandedFields, setExpandedFields] = useState<Set<string>>(new Set());
  const [copyStatus, setCopyStatus] = useState<{ [key: string]: boolean }>({});
  const { t } = useLocalization();

  if (!selectedCell) return null;

  const detectDataType = (value: unknown): DataType => {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (typeof value === "boolean") return "boolean";
    if (typeof value === "number") return "number";
    if (typeof value === "string") {
      // Check if string represents a JSON object or array
      const trimmed = value.trim();
      if (
        (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
        (trimmed.startsWith("[") && trimmed.endsWith("]"))
      ) {
        try {
          const parsed = JSON.parse(trimmed);
          return Array.isArray(parsed) ? "array" : "json";
        } catch {
          return "text";
        }
      }
      return "text";
    }
    if (Array.isArray(value)) return "array";
    if (typeof value === "object") return "json";
    return "text";
  };

  const getTypeColor = (type: DataType) => {
    switch (type) {
      case "number":
        return "text-highlight bg-highlight/10 border-highlight/20";
      case "text":
        return "text-accent bg-accent/10 border-accent/20";
      case "json":
        return "text-alt_color_b bg-alt_color_b/10 border-alt_color_b/20";
      case "array":
        return "text-alt_color_a bg-alt_color_a/10 border-alt_color_a/20";
      case "boolean":
        return "text-primary bg-primary/10 border-primary/20";
      case "null":
      case "undefined":
        return "text-secondary bg-secondary/10 border-secondary/20";
      default:
        return "text-secondary bg-secondary/10 border-secondary/20";
    }
  };

  const formatValue = (value: unknown, type: DataType): string => {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (type === "json" || type === "array") {
      if (typeof value === "string") {
        try {
          const parsed = JSON.parse(value);
          return JSON.stringify(parsed, null, 2);
        } catch {
          return value;
        }
      }
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  };

  const toggleFieldExpansion = (key: string) => {
    const newExpanded = new Set(expandedFields);
    if (newExpanded.has(key)) {
      newExpanded.delete(key);
    } else {
      newExpanded.add(key);
    }
    setExpandedFields(newExpanded);
  };

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus({ ...copyStatus, [key]: true });
      setTimeout(() => {
        setCopyStatus({ ...copyStatus, [key]: false });
      }, 2000);
    } catch (err) {
      console.error("Failed to copy: ", err);
    }
  };

  const renderContent = (value: unknown, type: DataType, key: string) => {
    const formattedValue = formatValue(value, type);
    const isLongContent = formattedValue.length > 200;
    const isExpanded = expandedFields.has(key);

    if (type === "json" || type === "array") {
      return (
        <Collapsible open={isExpanded} onOpenChange={() => toggleFieldExpansion(key)}>
          <div className="flex items-center justify-between">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="p-0 h-auto font-normal">
                {isExpanded ? (
                  <ChevronDownIcon className="w-4 h-4 mr-1" />
                ) : (
                  <ChevronRightIcon className="w-4 h-4 mr-1" />
                )}
                <span className={cn("text-secondary", compact ? "text-xs" : "text-sm")}>
                  {type === "array"
                    ? t("dataCell.array", { count: Array.isArray(value) ? value.length : 0 })
                    : t("dataCell.object")}
                </span>
              </Button>
            </CollapsibleTrigger>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyToClipboard(formattedValue, key)}
              className="h-6 w-6 p-0"
            >
              {copyStatus[key] ? (
                <span className="text-green-500 text-xs">✓</span>
              ) : (
                <CopyIcon className="w-3 h-3" />
              )}
            </Button>
          </div>
          <CollapsibleContent>
            <pre
              className={cn(
                "bg-background_alt border border-border rounded-md overflow-x-auto whitespace-pre-wrap break-words overflow-y-auto",
                compact ? "p-2.5 mt-2 text-xs max-h-[200px]" : "p-3 mt-2 text-sm max-h-[300px]",
              )}
            >
              {formattedValue}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      );
    }

    if (isLongContent) {
      return (
        <Collapsible open={isExpanded} onOpenChange={() => toggleFieldExpansion(key)}>
          <div className="flex items-center justify-between mb-2">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="p-0 h-auto font-normal">
                {isExpanded ? (
                  <ChevronDownIcon className="w-4 h-4 mr-1" />
                ) : (
                  <ChevronRightIcon className="w-4 h-4 mr-1" />
                )}
                <span className={cn("text-secondary", compact ? "text-xs" : "text-sm")}>
                  {isExpanded
                    ? t("dataCell.showLess")
                    : t("dataCell.showMore", { count: formattedValue.length })}
                </span>
              </Button>
            </CollapsibleTrigger>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyToClipboard(formattedValue, key)}
              className="h-6 w-6 p-0"
            >
              {copyStatus[key] ? (
                <span className="text-green-500 text-xs">✓</span>
              ) : (
                <CopyIcon className="w-3 h-3" />
              )}
            </Button>
          </div>

          {!isExpanded && (
            <div
              className={cn(
                "text-primary whitespace-pre-wrap break-words line-clamp-3 overflow-hidden",
                compact && "text-sm",
              )}
            >
              <ReactMarkdown
                components={{
                  a: ({ children, href, ...props }) => (
                    <a
                      {...props}
                      href={href}
                      className="text-accent hover:text-accent/80 underline break-all overflow-wrap-anywhere"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {children}
                    </a>
                  ),
                }}
              >
                {formattedValue.slice(0, 200) + "..."}
              </ReactMarkdown>
            </div>
          )}

          <CollapsibleContent>
            <div
              className={cn(
                "text-primary whitespace-pre-wrap break-words overflow-hidden",
                compact && "text-sm",
              )}
            >
              <ReactMarkdown
                components={{
                  a: ({ children, href, ...props }) => (
                    <a
                      {...props}
                      href={href}
                      className="text-accent hover:text-accent/80 underline break-all overflow-wrap-anywhere"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {children}
                    </a>
                  ),
                }}
              >
                {formattedValue}
              </ReactMarkdown>
            </div>
          </CollapsibleContent>
        </Collapsible>
      );
    }

    return (
      <div className="flex items-start justify-between gap-2">
        <div
          className={cn(
            "text-primary whitespace-pre-wrap break-words flex-1 overflow-hidden min-w-0",
            compact && "text-sm",
          )}
        >
          <ReactMarkdown
            components={{
              a: ({ children, href, ...props }) => (
                <a
                  {...props}
                  href={href}
                  className="text-accent hover:text-accent/80 underline break-all overflow-wrap-anywhere"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {children}
                </a>
              ),
            }}
          >
            {formattedValue}
          </ReactMarkdown>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => copyToClipboard(formattedValue, key)}
          className="h-6 w-6 p-0 flex-shrink-0"
        >
          {copyStatus[key] ? (
            <span className="text-green-500 text-xs">✓</span>
          ) : (
            <CopyIcon className="w-3 h-3" />
          )}
        </Button>
      </div>
    );
  };

  const fieldCount = Object.keys(selectedCell).length;

  const closeButton = onClose && (
    <Button
      variant="outline"
      size="sm"
      onClick={onClose}
      className={cn(
        "shrink-0 gap-1.5 whitespace-nowrap",
        compact ? "h-7 px-2.5 text-xs" : "h-8 px-3",
      )}
    >
      <XIcon className="h-3.5 w-3.5 flex-shrink-0" />
      <span>{t("general.close")}</span>
    </Button>
  );

  if (compact) {
    return (
      <div className="fade-in flex w-full min-w-0 flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-primary">{t("dataCell.title")}</h3>
            <span className="shrink-0 text-xs text-secondary">
              {t("dataCell.fields", { count: fieldCount })}
            </span>
          </div>
          {closeButton}
        </div>
        <div className="flex flex-col gap-2.5">
          {Object.entries(selectedCell).map(([key, value]) => {
            const dataType = detectDataType(value);
            return (
              <div
                key={key}
                className="min-w-0 rounded-md border border-border/60 bg-background_alt/50 p-3.5"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="break-all font-mono text-xs text-secondary" title={key}>
                    {key}
                  </span>
                  <Badge
                    variant="default"
                    className={cn(
                      "shrink-0 border px-1.5 py-0 text-[10px]",
                      getTypeColor(dataType),
                    )}
                  >
                    {dataType}
                  </Badge>
                </div>
                {renderContent(value, dataType, key)}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full fade-in">
      <div className="sticky top-0 z-20 bg-background flex items-center justify-between py-2 border-b border-border">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-primary">{t("dataCell.title")}</h3>
          <Badge variant="default" className="bg-background_alt border border-border">
            {t("dataCell.fields", { count: fieldCount })}
          </Badge>
        </div>
        {closeButton}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {Object.entries(selectedCell).map(([key, value]) => {
          const dataType = detectDataType(value);

          return (
            <Card key={key} className="border border-border bg-background_alt">
              <CardHeader className="pb-2 pt-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-primary truncate" title={key}>
                    {key}
                  </span>
                  <Badge variant="default" className={cn("text-xs border", getTypeColor(dataType))}>
                    {dataType}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 pb-3">{renderContent(value, dataType, key)}</CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default DataCell;
