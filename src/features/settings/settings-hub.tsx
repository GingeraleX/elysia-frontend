/**
 * The Settings hub — one page (`?page=settings`) addressed by `&section=<id>`.
 *
 * Every subpage of Settings is a section of this hub: the user tier (profile,
 * preferences), the admin tier (appearance, access, evaluation) and the owner
 * tier (configuration, models, users). The registry in sections.ts is the single
 * list; this resolves the requested one, gates it by role, and mounts it. Access
 * is additive — a USER sees the user tier, an ADMIN also the admin tier, an OWNER
 * all three — and a typed URL for a forbidden section is refused here rather than
 * silently showing a different page. The backend refuses again per route; this
 * gate is what keeps the screen from offering controls a reader cannot use.
 *
 * The full-height editors (Configuration, the theme editor) keep their own
 * layout and get the whole pane; the panel-stack sections get a width-capped
 * centred column. The page padding and scroll come from the shell's <main>.
 */

"use client";

import type { ComponentType } from "react";
import { useSearchParams } from "next/navigation";
import { IoLockClosedOutline } from "react-icons/io5";
import { EmptyState } from "@/components/ui/empty-state";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { EDITOR_SECTIONS, resolveSection } from "./sections";
import ProfileSection from "./user/profile-section";
import PreferencesSection from "./user/preferences-section";
import AppearanceSection from "./admin/appearance-section";
import AccessSection from "./admin/access-section";
import EvaluationSection from "./admin/evaluation-section";
import ConfigurationSection from "./owner/configuration-section";
import UsersSection from "./owner/users-section";
import ModelsSection from "./owner/models-section";

const SECTION_COMPONENTS: Record<string, ComponentType> = {
  profile: ProfileSection,
  preferences: PreferencesSection,
  theme: AppearanceSection,
  access: AccessSection,
  evaluation: EvaluationSection,
  configuration: ConfigurationSection,
  models: ModelsSection,
  users: UsersSection,
};

export default function SettingsHub() {
  const { t } = useLocalization();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const { section, allowed } = resolveSection(searchParams.get("section"), user?.role);

  if (!allowed) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          className="h-full justify-center border-0 bg-transparent"
          icon={<IoLockClosedOutline size={40} />}
          title={t("settings.hub.forbidden")}
          description={t("settings.hub.forbiddenDesc")}
        />
      </div>
    );
  }

  const Component = SECTION_COMPONENTS[section.id];
  if (!Component) return null;

  // Editors carry their own full-height layout; the rest sit in a capped column.
  if (EDITOR_SECTIONS.has(section.id)) return <Component />;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <Component />
    </div>
  );
}
