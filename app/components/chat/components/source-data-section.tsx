"use client";

import React, { useId, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IoChevronDown } from "react-icons/io5";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLocalization } from "@/app/components/contexts/localization-context";
import { getDisplayConfig } from "@/app/types/display-icons";

interface SourceDataSectionProps {
  /** Display type of the gathered records, used to pick the matching icon. */
  displayType: string;
  /** Number of records the answer was built from. */
  itemCount: number;
  /** Collections the records come from, summarised while collapsed. */
  collectionNames?: (string | undefined)[];
  /** Extra controls rendered next to the toggle, e.g. the query code button. */
  actions?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/**
 * Collapses the records a response was built from behind a single document
 * icon, so the answer stays the focus of the conversation while the retrieved
 * data remains one click away.
 */
const SourceDataSection: React.FC<SourceDataSectionProps> = ({
  displayType,
  itemCount,
  collectionNames,
  actions,
  defaultOpen = false,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const { t } = useLocalization();
  const contentId = useId();
  const { icon: Icon, bgColor, textColor } = getDisplayConfig(displayType);

  const provenance = (collectionNames || [])
    .filter((name): name is string => !!name)
    .join(" · ");

  return (
    <div className="w-full flex flex-col min-w-0">
      <motion.div
        className="flex flex-row items-center gap-2 min-w-0"
        initial={{ y: 20, opacity: 0, scale: 0.8 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{
          type: "spring",
          stiffness: 400,
          damping: 25,
          delay: 0.1,
        }}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => setIsOpen((previous) => !previous)}
              aria-expanded={isOpen}
              aria-controls={contentId}
              aria-label={
                isOpen ? t("chat.hideSourceData") : t("chat.showSourceData")
              }
              className={`group flex flex-row items-center gap-2 h-8 pl-1 pr-2.5 rounded-md flex-shrink-0 ${bgColor} hover:bg-foreground transition-colors cursor-pointer`}
            >
              <span className="flex h-6 w-6 items-center justify-center">
                <Icon size={16} className={textColor} />
              </span>
              <span className="text-xs text-secondary group-hover:text-primary transition-colors">
                {t("chat.sourceData")}
              </span>
              {itemCount > 0 && (
                <span
                  className={`rounded-full bg-background_alt px-1.5 py-0.5 text-[10px] font-bold ${textColor}`}
                >
                  {itemCount}
                </span>
              )}
              <motion.span
                className="flex items-center"
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <IoChevronDown
                  size={12}
                  className="text-secondary group-hover:text-primary transition-colors"
                />
              </motion.span>
            </button>
          </TooltipTrigger>
          <TooltipContent className={`${bgColor} ${textColor}`}>
            <p className="font-bold text-xs">{t("chat.sourceDataHint")}</p>
          </TooltipContent>
        </Tooltip>
        {actions}
        {!isOpen && provenance && (
          <span className="text-sm text-primary truncate">{provenance}</span>
        )}
      </motion.div>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="source-data-content"
            id={contentId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pt-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SourceDataSection;
