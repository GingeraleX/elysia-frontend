"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { FaSave } from "react-icons/fa";
import { TbArrowBackUp, TbRestore } from "react-icons/tb";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface TreeConfigActionsProps {
  changedConfig: boolean;
  saving?: boolean;
  overridden?: boolean;
  onSaveConfig: () => void;
  onCancelConfig: () => void;
  onResetConfig: () => void;
  onBack: () => void;
}

/**
 * Component for conversation configuration actions (save, cancel, reset, back).
 * "Reset" drops the conversation override, so the chat follows Settings again.
 */
export default function TreeConfigActions({
  changedConfig,
  saving = false,
  overridden = false,
  onSaveConfig,
  onCancelConfig,
  onResetConfig,
  onBack,
}: TreeConfigActionsProps) {
  const { t } = useLocalization();
  return (
    <>
      {/* Header with title and modified indicator */}
      <div className="flex items-center gap-2">
        <h2 className="text-primary">{t("chat.chatConfiguration")}</h2>
        {changedConfig && (
          <div className="flex flex-row fade-in items-center gap-2 bg-highlight text-primary-foreground rounded-md px-2 py-1">
            <p className="text-xs text-background">{t("chat.modified")}</p>
          </div>
        )}
      </div>

      {/* Action buttons.
          Four labelled buttons at h-9/px-4 measure ~380px together, which is
          wider than a small phone and used to push the row out of the page —
          taking "back" with it, on the only view reached through the gear.
          They ship compact and wrap instead, and return to full size from sm up
          where there is room for one line. */}
      <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3">
        <Button
          size="sm"
          variant="ghost"
          className="text-secondary hover:text-primary sm:h-9 sm:px-4 sm:text-sm"
          onClick={onResetConfig}
          disabled={saving || !overridden}
          title={t("general.reset")}
        >
          <TbRestore size={16} />
          {t("general.reset")}
        </Button>

        <motion.div
          animate={
            changedConfig
              ? { rotate: [-2, 2, -2, 2, 0], y: [0, -4, 0, -4, 0] }
              : {}
          }
          transition={{
            duration: 0.5,
            repeat: changedConfig ? Infinity : 0,
            repeatDelay: 1,
            ease: "easeInOut",
          }}
        >
          <Button
            size="sm"
            disabled={!changedConfig || saving}
            className="bg-accent text-primary sm:h-9 sm:px-4 sm:text-sm"
            onClick={onSaveConfig}
          >
            <FaSave />
            {t("general.save")}
          </Button>
        </motion.div>

        <Button
          size="sm"
          variant="destructive"
          className="sm:h-9 sm:px-4 sm:text-sm"
          onClick={onCancelConfig}
          disabled={!changedConfig || saving}
        >
          {t("general.cancel")}
        </Button>

        <Button
          size="sm"
          variant="outline"
          className="sm:h-9 sm:px-4 sm:text-sm"
          onClick={onBack}
        >
          <TbArrowBackUp size={16} />
          {t("general.back")}
        </Button>
      </div>
    </>
  );
}
