"use client";

import { Checkbox } from "../../components/ui/checkbox";

import React from "react";
import { motion } from "framer-motion";
import { at } from "@/lib/narrow";

export const SettingItem: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  return <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">{children}</div>;
};

interface SettingTitleProps {
  title: string;
  description: string;
}

export const SettingTitle: React.FC<SettingTitleProps> = ({ title, description }) => {
  // `sm:flex-none` keeps the title column exactly one third of the row.
  //
  // It must not be `sm:flex-0`: Tailwind v3 had no `flex-<number>` utility, so
  // that class was dropped from the stylesheet and the column was sized by
  // `sm:w-1/3` alone. Tailwind v4 compiles it to `flex: 0`, whose
  // `flex-basis: 0%` outranks the width, so the column collapsed to the width
  // of its longest word and every label wrapped over several lines.
  // `flex-none` is `0 0 auto`: the basis falls back to the width, and the
  // column neither grows nor shrinks.
  return (
    <div className="flex flex-col w-full sm:w-1/3 sm:flex-none">
      <div className="flex items-center justify-start gap-2">
        <p className="text-primary font-bold">{title}</p>
      </div>
      <p className="text-sm text-secondary">{description}</p>
    </div>
  );
};

//switch button
export const SettingSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ checked, onChange }) => {
  return (
    <Checkbox
      checked={checked}
      onCheckedChange={onChange}
      className="data-[state=checked]:bg-accent data-[state=checked]:text-primary"
    />
  );
};

// Enhanced Toggle Button with Animation
export const SettingToggle: React.FC<{
  onChange: (value: string) => void;
  value: string;
  labels: string[];
  values?: string[];
  icons?: React.ReactNode[];
  disabled?: boolean;
}> = ({ onChange, value, labels, values, icons = [], disabled = false }) => {
  // Use internal `values` array for key comparison if provided (supports translated labels)
  const keys = values ?? labels;
  const selectedIndex = keys.indexOf(value);
  const numOptions = labels.length;

  return (
    <div className="flex flex-1 items-center justify-start">
      <motion.div
        className={`relative flex items-center rounded-lg border-2 p-1 transition-all duration-300 ${
          disabled
            ? "border-muted bg-muted/20 cursor-not-allowed"
            : "border-foreground bg-background cursor-pointer hover:shadow-md"
        }`}
        whileHover={!disabled ? { scale: 1.02 } : {}}
        whileTap={!disabled ? { scale: 0.98 } : {}}
      >
        {/* Background slider */}
        <motion.div
          className={`absolute top-1 bottom-1 rounded-md transition-all duration-300`}
          animate={{
            left: selectedIndex >= 0 ? `calc(${(selectedIndex / numOptions) * 100}% + 4px)` : "4px",
            right:
              selectedIndex >= 0
                ? `calc(${((numOptions - selectedIndex - 1) / numOptions) * 100}% + 4px)`
                : "4px",
          }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        />

        {/* Dynamic Options */}
        {labels.map((label, index) => {
          const icon = icons[index];
          // `keys` is `values` or `labels`, both authored per option, so the index
          // always resolves to the key this button drives.
          const key = at(keys, index, "option key");
          const isSelected = value === key;

          return (
            <motion.button
              key={key}
              type="button"
              className={`relative z-10 flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all duration-300 ${
                isSelected
                  ? disabled
                    ? "text-muted-foreground bg-muted/10 border border-muted"
                    : "text-highlight bg-highlight/10 border border-highlight"
                  : disabled
                    ? "text-muted-foreground"
                    : "text-secondary hover:text-highlight"
              }`}
              onClick={() => !disabled && onChange(key)}
              disabled={disabled}
              whileHover={!disabled && isSelected ? { scale: 1.05 } : {}}
            >
              {icon && (
                <motion.div
                  animate={{
                    rotate: isSelected ? 0 : 180,
                    scale: isSelected ? 1 : 0.8,
                  }}
                  transition={{ duration: 0.3 }}
                >
                  {icon}
                </motion.div>
              )}
              <span>{label}</span>
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
};
