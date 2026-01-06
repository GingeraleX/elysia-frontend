"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { FaSave } from "react-icons/fa";
import { TbArrowBackUp, TbRestore } from "react-icons/tb";
import { useLocalization } from "@/app/components/contexts/LocalizationContext";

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

      {/* Action buttons */}
      <div className="flex flex-row items-center gap-3">
        <Button
          variant="ghost"
          className="text-secondary hover:text-primary"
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
            disabled={!changedConfig || saving}
            className="bg-accent text-primary"
            onClick={onSaveConfig}
          >
            <FaSave />
            {t("general.save")}
          </Button>
        </motion.div>

        <Button
          variant="destructive"
          onClick={onCancelConfig}
          disabled={!changedConfig || saving}
        >
          {t("general.cancel")}
        </Button>

        <Button variant="outline" onClick={onBack}>
          <TbArrowBackUp size={16} />
          {t("general.back")}
        </Button>
      </div>
    </>
  );
}
