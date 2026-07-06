"use client";
import type React from "react";

import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { TextField } from "@/components/ui/field";
import { useLocalization } from "@/contexts/localization-context";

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
    <Panel>
      <PanelHeader eyebrow={t("data.ingest.stepDest")} title={t("data.ingest.targetCollection")} />

      <PanelBody>
        <TextField
          id="ingest-collection-name"
          type="text"
          label={t("data.ingest.collectionName")}
          value={collectionName}
          onChange={(e) => onCollectionChange(e.target.value)}
          placeholder={t("data.ingest.collectionNamePlaceholder")}
        />

        <TextField
          id="ingest-context-label"
          type="text"
          label={t("data.ingest.contextLabel")}
          hint={t("data.ingest.contextLabelOptional")}
          value={context}
          onChange={(e) => onContextChange(e.target.value)}
          placeholder={t("data.ingest.contextLabelPlaceholder")}
        />

        {children}
      </PanelBody>
    </Panel>
  );
}
