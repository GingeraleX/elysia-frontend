"use client";

import DataTable from "@/app/components/explorer/data-table";

interface BoringGenericDisplayProps {
  payload: { [key: string]: string }[];
}

const BoringGenericDisplay: React.FC<BoringGenericDisplayProps> = ({
  payload,
}) => {
  return (
    <div className="w-full max-w-full min-w-0 flex flex-col justify-start items-start">
      <DataTable
        data={payload}
        header={payload[0]}
        stickyHeaders={true}
        maxHeight="30vh"
        wrapCells
      />
    </div>
  );
};

export default BoringGenericDisplay;
