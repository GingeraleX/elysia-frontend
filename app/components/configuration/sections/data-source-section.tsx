"use client";

import React, { useContext, useEffect, useState } from "react";
import { GoDatabase } from "react-icons/go";
import { Button } from "@/components/ui/button";
import {
  SettingCard,
  SettingGroup,
  SettingHeader,
  SettingSwitch,
} from "../setting-components";
import { ConversationContext } from "../../contexts/conversation-context";
import { CollectionContext } from "../../contexts/collection-context";
import { useLocalization } from "@/app/components/contexts/localization-context";

/**
 * Data sources for this conversation.
 *
 * This used to be a dropdown behind a database glyph in the composer: the one
 * setting that decides what every answer can see, presented as an unlabelled
 * icon whose only state signal was a change of tint. As a card it can say how
 * many sources are in play and show them without anything being opened.
 *
 * Only processed collections are selectable, which is a rule of the pipeline
 * rather than a preference: without analysis there is no metadata and no
 * records to retrieve. They are listed separately with a reason instead of
 * silently vanishing from the list, because "my collection is missing" is worse
 * than "my collection is not ready".
 */
export default function DataSourceSection({
  conversation_id,
}: {
  conversation_id: string;
}) {
  const { conversations, toggleCollectionEnabled, triggerAllCollections } =
    useContext(ConversationContext);
  const { collections } = useContext(CollectionContext);
  const { t } = useLocalization();

  // Mirrors what the conversation actually carries, filtered to sources that
  // can still be answered from: a collection cleared or deleted in the meantime
  // must not count as active here.
  const [selections, setSelections] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    const enabled =
      conversations.find((c) => c.id === conversation_id)
        ?.enabled_collections || {};
    const processed = new Set(
      collections.filter((col) => col.processed).map((col) => col.name)
    );

    setSelections(
      Object.fromEntries(
        Object.entries(enabled).filter(([name]) => processed.has(name))
      )
    );
  }, [conversations, conversation_id, collections]);

  const ready = collections.filter((col) => col.processed);
  const pending = collections.filter((col) => !col.processed);
  const active = Object.values(selections).filter(Boolean).length;

  return (
    <SettingCard>
      <SettingHeader
        icon={<GoDatabase />}
        className="bg-highlight"
        header={t("data.dataSources")}
      />

      <p className="-mt-3 text-sm text-secondary">
        {ready.length === 0
          ? t("data.noAnalyzableSources")
          : t("chat.dataSourcesActive", {
              active: String(active),
              total: String(ready.length),
            })}
      </p>

      {ready.length === 0 ? (
        <p className="text-sm text-secondary">{t("data.noCollectionsDesc")}</p>
      ) : (
        <SettingGroup>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => triggerAllCollections(conversation_id, true)}
            >
              {t("chat.selectAll")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => triggerAllCollections(conversation_id, false)}
            >
              {t("chat.deselectAll")}
            </Button>
          </div>

          <div className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
            {ready.map((col) => {
              const checked = selections[col.name] === true;
              return (
                <div key={col.name} className="flex items-center gap-3 px-3 py-2.5">
                  <SettingSwitch
                    checked={checked}
                    onChange={() =>
                      toggleCollectionEnabled(col.name, conversation_id)
                    }
                  />
                  <span
                    className={`flex-1 truncate text-sm ${
                      checked ? "text-primary" : "text-secondary"
                    }`}
                  >
                    {col.name}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-secondary">
                    {col.total} {t("data.records")}
                  </span>
                </div>
              );
            })}
          </div>

          {pending.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-[11px] uppercase tracking-wide text-secondary/60">
                {t("chat.dataSourcesPending")}
              </p>
              {pending.map((col) => (
                <div
                  key={col.name}
                  className="flex items-center gap-3 px-3 text-xs text-secondary/60"
                >
                  <span className="h-1 w-1 shrink-0 rounded-full bg-secondary/50" />
                  <span className="flex-1 truncate">{col.name}</span>
                  <span className="shrink-0 tabular-nums">
                    {col.total} {t("data.records")}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Said plainly because the card sits on a page with a save button
              that does persist, and this is the one control beside it that does
              not: the selection lives in the browser, and reopening the
              conversation restores every source. Persisting it is a backend
              change (conversations are stored without it), not a label. */}
          <p className="text-xs text-secondary/70">
            {t("chat.dataSourcesSession")}
          </p>
        </SettingGroup>
      )}
    </SettingCard>
  );
}
