"use client";

import { MarginInversionChart } from "./margin-inversion";
import { ChurnPrecursorChart } from "./churn-precursor";
import { CompoundingLossChart } from "./compounding-loss";
import { LeverageQuadrantChart } from "./leverage-quadrant";
import { LineMarginChart } from "./line-margin";
import { PricePositionHistogram } from "./price-position-histogram";
import { ConcentrationTable } from "./concentration-table";
import { CatalogueStrip } from "./catalogue-strip";
import { DocumentCitation } from "./document-citation";
import { TicketStack } from "./ticket-stack";
import { PublicPrivateSplit } from "./public-private-split";
import { ForecastCone } from "./forecast-cone";

/** One visualisation per question, in the order of the copy. */
export function OracleViz({ idx }: { idx: number }) {
  switch (idx) {
    case 0:
      return <MarginInversionChart />;
    case 1:
      return <ChurnPrecursorChart />;
    case 2:
      return <CompoundingLossChart />;
    case 3:
      return <LeverageQuadrantChart />;
    case 4:
      return <LineMarginChart />;
    case 5:
      return <PricePositionHistogram />;
    case 6:
      return <ConcentrationTable />;
    case 7:
      return <CatalogueStrip />;
    case 8:
      return <DocumentCitation />;
    case 9:
      return <TicketStack />;
    case 10:
      return <PublicPrivateSplit />;
    default:
      return <ForecastCone />;
  }
}
