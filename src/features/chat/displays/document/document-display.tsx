"use client";

import { DocumentPayload } from "@/domain/displays";
import { Card, CardTitle } from "../../../../components/ui/card";
import { FaBookmark } from "react-icons/fa6";
import DisplayPagination from "../../components/display-pagination";

interface DocumentDisplayProps {
  payload: DocumentPayload[];
  handleResultPayloadChange: (type: string, payload: unknown) => void;
}

// Safely extract a display title from a DocumentPayload even when fields
// are missing (raw Weaviate records may use doc_title, name, content, etc.)

function fieldOf(source: unknown, key: string): string {
  if (source === null || typeof source !== "object") return "";
  const value = Reflect.get(source, key);
  return typeof value === "string" ? value : "";
}

function resolveTitle(document: unknown): string {
  for (const key of ["title", "doc_title", "name", "subject", "service", "service_name"]) {
    const title = fieldOf(document, key);
    if (title) return title;
  }
  const content = fieldOf(document, "content");
  return content ? content.slice(0, 80) : "Document";
}

const DocumentDisplay: React.FC<DocumentDisplayProps> = ({
  payload,
  handleResultPayloadChange,
}) => {
  if (payload.length === 0) return null;

  return (
    <DisplayPagination>
      {payload.map((document, idx) => {
        const title = resolveTitle(document);
        return (
          <Card
            key={idx + title}
            className="w-full bg-background_alt py-2 px-4 rounded-lg border-none hover:bg-foreground cursor-pointer transition-all duration-200"
            onClick={() => handleResultPayloadChange("document", document)}
          >
            <CardTitle className="flex flex-col gap-1">
              <div className="flex flex-row justify-between">
                <p className="text-xs font-light text-secondary">
                  {document.collection_name || ""}
                </p>
                {document.chunk_spans && document.chunk_spans.length > 0 && (
                  <div className="flex flex-row justify-center items-center gap-1 text-primary">
                    <FaBookmark className="text-xs text-alt_color_a" />
                    <p className="text-xs text-alt_color_a">{document.chunk_spans.length}</p>
                  </div>
                )}
              </div>
              {/* A paragraph, not a heading: this is the title of one card in a
                  transcript, not a section of the page — and a heading would
                  put it under the tenant's heading scale. */}
              <p className="text-sm overflow-hidden text-ellipsis whitespace-nowrap pb-1">
                {title}
              </p>
            </CardTitle>
          </Card>
        );
      })}
    </DisplayPagination>
  );
};

export default DocumentDisplay;
