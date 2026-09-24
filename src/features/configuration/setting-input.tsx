"use client";

import React, { useState } from "react";
import { Input } from "../../components/ui/input";
import { Button } from "../../components/ui/button";

import { IoMdEye } from "react-icons/io";
import { IoMdEyeOff } from "react-icons/io";
import { cn } from "@/lib/utils";

interface SettingInputProps<T extends string | number> {
  isProtected: boolean;
  value: T;
  onChange: (value: T) => void;
  isInvalid?: boolean;
  disabled?: boolean;
  /** What the number counts — "s" for a duration. Omitted for ports and counts. */
  unit?: string;
  /** The range the backend accepts, stated on the field so the form agrees with it. */
  min?: number;
  max?: number;
  /** The granularity the field accepts; "any" keeps a fraction of a unit valid. */
  step?: number | "any";
}

const SettingInput = <T extends string | number>({
  isProtected,
  value,
  onChange,
  isInvalid = false,
  disabled = false,
  unit,
  min,
  max,
  step,
}: SettingInputProps<T>) => {
  const [visible, setVisible] = useState(isProtected);

  const isNumberType = typeof value === "number";

  const handleChange = (inputValue: string) => {
    if (isNumberType) {
      const numValue = parseFloat(inputValue);
      if (!isNaN(numValue)) {
        onChange(numValue as T);
      } else if (inputValue === "") {
        // Handle empty string for number inputs
        onChange(0 as T);
      }
    } else {
      onChange(inputValue as T);
    }
  };

  // Number inputs are always "text" visually (type=number).
  // Protected string inputs toggle between password/text via eye icon.
  // Non-protected string inputs are always plain text — no eye icon.
  const inputType = isNumberType ? "number" : isProtected && visible ? "password" : "text";

  return (
    <div className="flex flex-1 items-center justify-start gap-1 w-full sm:w-2/3">
      <Input
        type={inputType}
        value={value.toString()}
        onChange={(e) => handleChange(e.target.value)}
        disabled={disabled}
        {...(isNumberType && min !== undefined ? { min } : {})}
        {...(isNumberType && max !== undefined ? { max } : {})}
        {...(isNumberType && step !== undefined ? { step } : {})}
        className={cn(
          isInvalid && "border-warning ring-warning/20 focus-visible:ring-warning",
          disabled && "opacity-50 cursor-not-allowed",
        )}
      />
      {isNumberType && unit && <span className="text-sm text-secondary flex-shrink-0">{unit}</span>}
      {/* Only show the eye toggle for protected (password/API key) fields */}
      {!isNumberType && isProtected && (
        <Button
          variant="ghost"
          className="h-8 w-8 text-secondary flex-shrink-0"
          onClick={() => setVisible(!visible)}
          disabled={disabled}
        >
          {visible ? <IoMdEye /> : <IoMdEyeOff />}
        </Button>
      )}
    </div>
  );
};

export default SettingInput;
