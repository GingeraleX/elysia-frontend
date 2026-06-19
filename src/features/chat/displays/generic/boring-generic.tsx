"use client";

import DataTable from "@/features/explorer/data-table";

interface BoringGenericDisplayProps {
  payload: Record<string, unknown>[];
}

const BoringGenericDisplay: React.FC<BoringGenericDisplayProps> = ({ payload }) => {
  return (
    <div className="w-full max-w-full min-w-0 flex flex-col">
      <DataTable
        data={payload}
        header={payload[0] ?? {}}
        stickyHeaders={true}
        maxHeight="30vh"
        wrapCells
        humanize
        compactInspector
      />
    </div>
  );
};

export default BoringGenericDisplay;
