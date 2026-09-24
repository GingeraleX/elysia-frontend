"use client";

/**
 * EmptyWorkspaceGuide — what a tenant with no data sees instead of prompts.
 *
 * Without this, an empty workspace rendered the same starter chips as a
 * populated one: the questions were about data that did not exist, and the
 * router answered them by searching the web. The tutorial states the order the
 * product actually works in — import, index, ask — and offers the one action
 * that moves the workspace forward.
 */

import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState, EmptyStateSteps } from "@/components/ui/empty-state";
import { useLocalization } from "@/contexts/localization-context";

/**
 * The tutorial's three steps, in order. Exported so a test can pin the mapping
 * rather than a count that happens to match today's copy.
 */
export const EMPTY_WORKSPACE_STEPS = [
  "chat.emptyStep1",
  "chat.emptyStep2",
  "chat.emptyStep3",
] as const;

export interface EmptyWorkspaceGuideProps {
  /** Opens the import page, where the first step happens. */
  onImport: () => void;
}

export function EmptyWorkspaceGuide({ onImport }: EmptyWorkspaceGuideProps) {
  const { t } = useLocalization();

  return (
    <EmptyState
      className="mt-7 w-full items-stretch text-left fade-in"
      title={t("chat.emptyTitle")}
      description={t("chat.emptySubtitle")}
    >
      <EmptyStateSteps items={EMPTY_WORKSPACE_STEPS.map((key) => t(key))} />

      <Button type="button" variant="default" size="sm" className="mt-1 w-fit" onClick={onImport}>
        {t("chat.emptyCta")}
        <ArrowRight />
      </Button>
    </EmptyState>
  );
}
