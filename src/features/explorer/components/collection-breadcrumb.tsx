import React from "react";
import { LuDatabase } from "react-icons/lu";
import { motion } from "framer-motion";

import DataBreadcrumb from "./data-breadcrumb";

interface CollectionBreadcrumbProps {
  collectionName?: string;
}

const CollectionBreadcrumb: React.FC<CollectionBreadcrumbProps> = ({ collectionName }) => (
  <DataBreadcrumb
    current={
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex items-center justify-center gap-2"
        transition={{
          duration: 0.3,
          type: "tween",
        }}
      >
        <motion.div
          className="flex items-center justify-center shrink-0 w-8 h-8 bg-accent/10 text-accent border border-accent rounded-md"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            duration: 0.3,
            type: "spring",
            stiffness: 150,
            delay: 0.3,
          }}
        >
          <LuDatabase size={18} />
        </motion.div>
        {collectionName || "Loading..."}
      </motion.div>
    }
  />
);

export default CollectionBreadcrumb;
