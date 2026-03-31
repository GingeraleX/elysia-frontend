"use client";

import { useLocalization } from "@/app/components/contexts/localization-context";
import { DeleteButton } from "@/app/components/navigation/delete-button";
import { IoInformationCircle } from "react-icons/io5";
import { TbArrowBackUp } from "react-icons/tb";

/**
 * The three notes under the form — where the API key lives, a caution, a
 * recommendation — and the reset that puts a tenant back on the tree
 * settings.
 */
export function Callouts({
  isCloud,
  accentText,
  borderCls,
  accentBg,
  onResetConfig,
}: {
  isCloud: boolean;
  accentText: string;
  borderCls: string;
  accentBg: string;
  onResetConfig: (() => void) | undefined;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* ── API key hint ── */}
      <div
        className={`flex items-start gap-2 text-xs ${accentText} rounded-md border ${borderCls} ${accentBg} px-3 py-2`}
      >
        <IoInformationCircle className="mt-0.5 flex-shrink-0" size={14} />
        <span>
          {isCloud ? t("settings.models.cloudApiKeyWarning") : t("settings.models.localNoApiKey")}
        </span>
      </div>

      {/* ── Note ── */}
      <div className="flex flex-col gap-2 bg-highlight/10 rounded-lg p-3 text-sm text-highlight">
        <div className="flex flex-row gap-1 items-center">
          <IoInformationCircle className="text-highlight" />
          <p className="font-bold text-highlight">{t("general.note")}</p>
        </div>
        <p>{t("settings.models.note")}</p>
      </div>

      {/* ── Recommendation ── */}
      <div className="flex flex-col gap-2 bg-alt_color_b/10 rounded-lg p-3 text-sm text-alt_color_b">
        <div className="flex flex-row gap-1 items-center">
          <IoInformationCircle className="text-alt_color_b" />
          <p className="font-bold text-alt_color_b">{t("general.recommendation")}</p>
        </div>
        <p>{t("settings.models.recommendation")}</p>
      </div>

      {/* ── Reset (tree settings) ── */}
      {onResetConfig && (
        <div className="flex w-full items-center justify-center pt-4">
          <DeleteButton
            onClick={onResetConfig}
            text={t("settings.models.resetConfig")}
            icon={<TbArrowBackUp />}
            confirmText={t("general.areYouSure")}
          />
        </div>
      )}
    </>
  );
}
