import React, { useContext } from "react";
import { ResultPayload } from "@/app/types/chat";
import {
  ProductPayload,
  ThreadPayload,
  SingleMessagePayload,
  AggregationPayload,
  DocumentPayload,
  TicketPayload,
} from "@/app/types/displays";

import TicketsDisplay from "./displays/ticket/ticket-display";
import ProductDisplay from "./displays/product/product-display";
import ThreadDisplay from "./displays/message-thread/thread-display";
import SingleMessageDisplay from "./displays/message-thread/single-message-display";
import BoringGenericDisplay from "./displays/generic/boring-generic";
import AggregationDisplay from "./displays/chart-table/aggregation-display";
import DocumentDisplay from "./displays/document/document-display";
import BarDisplay from "./displays/chart-table/bar-display";
import ScatterOrLineDisplay from "./displays/chart-table/scatter-or-line-display";
import HistogramDisplay from "./displays/chart-table/histogram-display";
import { DisplayContext } from "../contexts/display-context";

interface RenderDisplayProps {
  payload: ResultPayload;
  index: number;
  messageId: string;
  handleResultPayloadChange: (
    type: string,
    payload: unknown,
    collection_name: string
  ) => void;
}

/** The pre-discriminated "chart" payload: one entry per series. Kept because old
 *  conversations still carry it. */
interface LegacyChartObject {
  _REF_ID?: string;
  type?: string;
  description?: string;
  values?: {
    x?: { label?: string; data?: Array<string | number> };
    y?: { label?: string; data?: number[] };
  };
}

function isLegacyChartObject(value: unknown): value is LegacyChartObject {
  return value !== null && typeof value === "object";
}

const RenderDisplay: React.FC<RenderDisplayProps> = ({
  payload,
  index,
  messageId,
  handleResultPayloadChange,
}) => {
  const keyBase = `${index}-${messageId}`;
  const { currentCollectionName } = useContext(DisplayContext);

  const handleResultPayloadChangeWithCollectionName = (
    type: string,
    payload: unknown
  ) => {
    handleResultPayloadChange(type, payload, currentCollectionName);
  };

  switch (payload.type) {
    case "ticket":
      return (
        <TicketsDisplay
          key={`${keyBase}-tickets`}
          tickets={payload.objects as TicketPayload[]}
          handleResultPayloadChange={
            handleResultPayloadChangeWithCollectionName
          }
        />
      );
    case "product":
    case "ecommerce":
      return (
        <ProductDisplay
          key={`${keyBase}-product`}
          products={payload.objects as ProductPayload[]}
          handleResultPayloadChange={
            handleResultPayloadChangeWithCollectionName
          }
        />
      );
    case "conversation":
      return (
        <ThreadDisplay
          key={`${keyBase}-conversation`}
          payload={payload.objects as ThreadPayload[]}
          handleResultPayloadChange={
            handleResultPayloadChangeWithCollectionName
          }
        />
      );
    case "message":
      return (
        <SingleMessageDisplay
          key={`${keyBase}-message`}
          payload={payload.objects as SingleMessagePayload[]}
        />
      );
    case "table":
    case "mapped":
      return (
        <BoringGenericDisplay
          key={`${keyBase}-boring-generic`}
          payload={payload.objects as { [key: string]: string }[]}
        />
      );
    case "aggregation":
      return (
        <AggregationDisplay
          key={`${keyBase}-aggregation`}
          aggregation={payload.objects as AggregationPayload[]}
        />
      );
    case "document":
      return (
        <DocumentDisplay
          key={`${keyBase}-document`}
          payload={payload.objects as DocumentPayload[]}
          handleResultPayloadChange={
            handleResultPayloadChangeWithCollectionName
          }
        />
      );
    case "chart": {
      // Legacy "chart" format: objects[].type, objects[].values.x/y
      // Transform to ScatterOrLinePayload format expected by ScatterOrLineDisplay
       
      const legacyObjects = Array.isArray(payload.objects)
        ? payload.objects.filter(isLegacyChartObject)
        : [];
      const transformedPayload = {
        ...payload,
        type: "scatter_or_line_chart",
        objects: legacyObjects.map((obj) => ({
          _REF_ID: obj._REF_ID,
          title: payload.metadata?.title || "",
          description: obj.description || "",
          x_axis_label: obj.values?.x?.label || "X",
          y_axis_label: obj.values?.y?.label || "Y",
          data: {
            x_axis: (obj.values?.x?.data || []).map(
              (v: string | number) => ({ value: v, label: null })
            ),
            y_axis: [
              {
                label: obj.values?.y?.label || "Value",
                kind: (obj.type === "scatter" ? "scatter" : "line") as
                  | "scatter"
                  | "line",
                data_points: (obj.values?.y?.data || []).map(
                  (v: number) => ({ value: v, label: null })
                ),
              },
            ],
            normalize_y_axis: false,
          },
        })),
      };
      return (
        <ScatterOrLineDisplay
          key={`${keyBase}-chart`}
          result={transformedPayload as ResultPayload}
        />
      );
    }
    case "bar_chart":
      return <BarDisplay key={`${keyBase}-chart`} result={payload} />;
    case "scatter_or_line_chart":
      return <ScatterOrLineDisplay key={`${keyBase}-chart`} result={payload} />;
    case "histogram_chart":
      return <HistogramDisplay key={`${keyBase}-chart`} result={payload} />;
    default:
      if (process.env.NODE_ENV === "development") {
        console.warn("Unhandled ResultPayload type:", payload.type);
      }
      return null;
  }
};

export default RenderDisplay;
