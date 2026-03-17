"use client";

import React, { useEffect, useState } from "react";

import { getMappingTypes } from "@/app/api/get-mapping-types";
import { UseCollectionMetadataEditorReturn } from "./hooks/use-collection-metadata-editor";
import MetadataSummaryEditor from "./components/metadata-summary-editor";
import MetadataMappingsEditor from "./components/metadata-mappings-editor";
import MetadataFieldsDisplay from "./components/metadata-fields-editor";
import FieldDisplayTypesEditor from "./components/field-display-types-editor";
import { MappingTypesPayload, MetadataPayload } from "@/app/types/payloads";
import { motion } from "framer-motion";

interface DataMetadataProps {
  collectionMetadata: MetadataPayload | null;
  metadataEditor: UseCollectionMetadataEditorReturn;
  collectionDataProperties: { [key: string]: string };
}

/** The stored mappings are declared as a nested index type by the API types; read
 *  them as string pairs, which is what the editor renders. */
function mappingTableOf(value: unknown): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  if (!value || typeof value !== "object") return out;
  for (const [group, fields] of Object.entries(value)) {
    if (!fields || typeof fields !== "object") continue;
    const row: Record<string, string> = {};
    for (const [field, display] of Object.entries(fields)) {
      if (typeof display === "string") row[field] = display;
    }
    out[group] = row;
  }
  return out;
}

const DataMetadata: React.FC<DataMetadataProps> = ({
  collectionMetadata,
  metadataEditor,
  collectionDataProperties,
}) => {
  const [mappingTypes, setMappingTypes] = useState<
    Record<string, Record<string, string>>
  >({});
  const [mappingTypeDescriptions, setMappingTypeDescriptions] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    // Fetch mapping types on mount
    getMappingTypes().then((res: MappingTypesPayload) => {
      if (!res.error) {
        setMappingTypes(
          res.mapping_types.reduce(
            (acc, curr) => {
              acc[curr.name] = curr.fields;
              return acc;
            },
            {} as Record<string, Record<string, string>>
          )
        );
        setMappingTypeDescriptions(
          res.mapping_types.reduce(
            (acc, curr) => {
              acc[curr.name] = curr.description;
              return acc;
            },
            {} as Record<string, string>
          )
        );
      }
    });
  }, []);

  return (
    <motion.div className="flex flex-1 min-h-0 min-w-0 overflow-auto mb-10 flex-col w-full gap-4">
      {/* Summary */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          duration: 0.3,
          type: "tween",
          delay: 0.2,
        }}
      >
        <MetadataSummaryEditor
          summary={collectionMetadata?.metadata?.summary || ""}
          editing={metadataEditor.editingSummary}
          summaryDraft={metadataEditor.summaryDraft}
          saving={metadataEditor.savingSummary}
          hasChanges={metadataEditor.hasSummaryChanges}
          onEdit={() => metadataEditor.setEditingSummary(true)}
          onChange={metadataEditor.setSummaryDraft}
          onSave={metadataEditor.handleSaveSummary}
          onCancel={() => {
            metadataEditor.setEditingSummary(false);
            metadataEditor.setSummaryDraft(
              collectionMetadata?.metadata?.summary || ""
            );
          }}
        />
      </motion.div>

      {/* Field Display Types — auto-detected, user-editable */}
      {collectionMetadata?.metadata?.field_display_types &&
        Object.keys(collectionMetadata.metadata.field_display_types).length > 0 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, type: "tween", delay: 0.25 }}
          >
            <FieldDisplayTypesEditor
              fieldDisplayTypes={collectionMetadata.metadata.field_display_types}
              fieldDisplayTypesDraft={metadataEditor.fieldDisplayTypesDraft}
              editing={metadataEditor.editingFieldDisplayTypes}
              saving={metadataEditor.savingFieldDisplayTypes}
              hasChanges={metadataEditor.hasFieldDisplayTypesChanges}
              onEdit={() => metadataEditor.setEditingFieldDisplayTypes(true)}
              onSave={metadataEditor.handleSaveFieldDisplayTypes}
              onCancel={() => {
                metadataEditor.setEditingFieldDisplayTypes(false);
                metadataEditor.setFieldDisplayTypesDraft(
                  collectionMetadata.metadata.field_display_types ?? {}
                );
              }}
              onChange={metadataEditor.handleFieldDisplayTypeChange}
            />
          </motion.div>
        )}

      {/* Mappings */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          duration: 0.3,
          type: "tween",
          delay: 0.3,
        }}
      >
        <MetadataMappingsEditor
          editing={metadataEditor.editingMappings}
          mappingsDraft={metadataEditor.mappingsDraft}
          mappingTypes={mappingTypes}
          mappingTypeDescriptions={mappingTypeDescriptions}
          collectionDataProperties={collectionDataProperties}
          onEdit={() => metadataEditor.setEditingMappings(true)}
          onSave={metadataEditor.handleSaveMappings}
          onCancel={() => metadataEditor.setEditingMappings(false)}
          onAddGroup={metadataEditor.handleAddGroup}
          onRemoveGroup={metadataEditor.handleRemoveGroup}
          onMappingChange={metadataEditor.handleMappingChange}
          saving={metadataEditor.savingMappings}
          hasChanges={metadataEditor.hasMappingsChanges}
          currentMappings={mappingTableOf(collectionMetadata?.metadata?.mappings)}
        />
      </motion.div>

      {/* Field Metadata */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          duration: 0.3,
          type: "tween",
          delay: 0.4,
        }}
      >
        <MetadataFieldsDisplay
          fields={collectionMetadata?.metadata?.fields || {}}
        />
      </motion.div>
    </motion.div>
  );
};

export default DataMetadata;
