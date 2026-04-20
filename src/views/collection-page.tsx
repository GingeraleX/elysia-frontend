"use client";

import DataExplorer from "../features/explorer/data-explorer";

export default function Home() {
  return (
    <div className="h-full flex flex-col overflow-hidden w-full">
      <DataExplorer />
    </div>
  );
}
