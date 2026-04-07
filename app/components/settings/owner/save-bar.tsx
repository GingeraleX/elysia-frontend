/**
 * The save affordance for the whole owner page.
 *
 * It lives outside the scrolling content because editing state is page-wide:
 * the same draft backs every tab, and the bar has to stay reachable from any
 * of them.
 */

"use client";

import { motion } from "framer-motion";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface OwnerSaveBarProps {
  saving: boolean;
  onSave: () => void;
}

export default function OwnerSaveBar({ saving, onSave }: OwnerSaveBarProps) {
  const { t } = useLocalization();
  return (
    <motion.button
      onClick={onSave}
      disabled={saving}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {saving ? t("settings.saving") : t("settings.saveChanges")}
    </motion.button>
  );
}
