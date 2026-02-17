"use client";

/**
 * PresetsSection — the settings card that hosts the preset editor.
 *
 * The gate here is a courtesy, not a control: it keeps a screen the user cannot
 * use out of their way. Every write is still authorized by the backend, which
 * reads the role from PostgreSQL, so a tampered client gets a 403 rather than a
 * stored graph.
 */

import React from "react";
import { useAuth } from "@/app/components/contexts/auth-context";
import { useLocalization } from "@/app/components/contexts/localization-context";
import PresetEditor from "@/app/components/presets/preset-editor";

const PresetsSection: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLocalization();
  const role = (user?.role || "").toUpperCase();
  const canAuthor = role === "OWNER" || role === "ADMIN";

  if (!canAuthor) {
    return (
      <div className="rounded-xl border border-border bg-background_alt/40 p-4">
        <h3 className="text-sm font-semibold text-primary">
          {t("presets.title") || "Decision presets"}
        </h3>
        <p className="mt-1 text-xs text-secondary">
          {t("presets.adminOnly") || "Only an OWNER or a tenant ADMIN can edit presets."}
        </p>
      </div>
    );
  }

  return <PresetEditor />;
};

export default PresetsSection;
