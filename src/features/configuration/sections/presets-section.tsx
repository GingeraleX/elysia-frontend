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
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { useInspector } from "@/contexts/session/inspector-context";
import PresetEditor from "@/features/presets/preset-editor";
import { isAdminRole } from "@/lib/roles";

const PresetsSection: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLocalization();
  const inspector = useInspector();
  const canAuthor = isAdminRole(user?.role);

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

  // Inspecting another tenancy: presets are keyed by tenant id, so wait for it
  // to resolve rather than fall back to the caller's tenant and mislabel it.
  if (inspector && !inspector.targetTenantId) {
    return <p className="text-sm text-secondary">{t("general.loading")}</p>;
  }

  return <PresetEditor tenantId={inspector?.targetTenantId ?? undefined} />;
};

export default PresetsSection;
