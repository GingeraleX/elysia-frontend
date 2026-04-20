/**
 * The owner settings tab bar.
 *
 * Kept separate because the seven tabs are the only navigation this page has:
 * a tab that renders nothing is indistinguishable from a tab that failed.
 */

"use client";

import { motion } from "framer-motion";
import type { OwnerTab, OwnerTabEntry } from "./tabs";

interface OwnerTabNavProps {
  tabs: readonly OwnerTabEntry[];
  activeTab: OwnerTab;
  setActiveTab: (tab: OwnerTab) => void;
}

export default function OwnerTabNav({ tabs, activeTab, setActiveTab }: OwnerTabNavProps) {
  return (
    <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 overflow-x-auto pb-4">
      {tabs.map((tab) => (
        <motion.button
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={`px-4 py-2 rounded-lg whitespace-nowrap transition-colors ${
            activeTab === tab.id
              ? "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-b-2 border-red-600"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          }`}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          {tab.icon} {tab.label}
        </motion.button>
      ))}
    </div>
  );
}
