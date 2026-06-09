"use client";
import type React from "react";

import { SettingCard, SettingGroup } from "../../configuration/setting-components";
import { useLocalization } from "../../../contexts/localization-context";

/**
 * Step 02: where the records land and what the run is about. The pipeline
 * read-out that belongs under the inputs is handed in as children, so this
 * card is only the form.
 *
 * The class name is sanitised on every keystroke by the caller — Weaviate
 * class names are [A-Z][A-Za-z0-9_]*, and the backend applies the same rule.
 */
export function DestinationCard({
  collectionName,
  onCollectionChange,
  context,
  onContextChange,
  children,
}: {
  collectionName: string;
  onCollectionChange: (value: string) => void;
  context: string;
  onContextChange: (value: string) => void;
  children: React.ReactNode;
}) {
  const { t } = useLocalization();

  return (
    <>
      {/* 02 / Destination */}
      <SettingCard>
        <SettingGroup>
          <div>
            <p className="text-secondary text-xs font-bold uppercase tracking-widest">
              {t("data.ingest.stepDest")}
            </p>
            <p className="text-primary text-base mt-0.5">{t("data.ingest.targetCollection")}</p>
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-xs text-secondary">{t("data.ingest.collectionName")}</p>
            <input
              type="text"
              value={collectionName}
              onChange={(e) => onCollectionChange(e.target.value)}
              placeholder={t("data.ingest.collectionNamePlaceholder")}
              className="w-full px-3 py-2 text-sm bg-background border border-foreground rounded-md text-primary placeholder-secondary focus:outline-none focus:border-secondary transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-xs text-secondary">
              {t("data.ingest.contextLabel")}{" "}
              <span className="opacity-50">{t("data.ingest.contextLabelOptional")}</span>
            </p>
            <input
              type="text"
              value={context}
              onChange={(e) => onContextChange(e.target.value)}
              placeholder={t("data.ingest.contextLabelPlaceholder")}
              className="w-full px-3 py-2 text-sm bg-background border border-foreground rounded-md text-primary placeholder-secondary focus:outline-none focus:border-secondary transition-colors"
            />
          </div>

          {children}
        </SettingGroup>
      </SettingCard>
    </>
  );
}
