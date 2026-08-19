"use client";

/**
 * The feedback viewer of Settings → Evaluation.
 *
 * One flat panel: the controls, the page of votes and the selected vote's
 * transcript side by side. It used to be a page of its own under a top-level
 * Evaluation menu, with a breadcrumb back to a dashboard that no longer
 * exists — the dashboard is now the summary panel above this one.
 *
 * The list reads /feedback/list with the caller's token, so it shows the same
 * tenant the summary above counts; an OWNER may widen it to every tenant.
 */

import { useEffect, useRef, useState } from "react";
import { LuRefreshCw } from "react-icons/lu";
import { GoTrash } from "react-icons/go";
import { motion } from "framer-motion";
import {
  MdFeedback,
  MdOutlineKeyboardArrowLeft,
  MdOutlineKeyboardArrowRight,
} from "react-icons/md";
import { SlOptions } from "react-icons/sl";

import {
  getFeedbackList,
  type FeedbackFilterValue,
  type FeedbackListPayload,
} from "@/lib/api/get-feedback-list";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import FeedbackDetails from "@/features/evaluation/feedback-details";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRemoveFeedback } from "@/lib/queries/feedback";
import { useAuth } from "@/contexts/auth-context";
import { useLocalization } from "@/contexts/localization-context";
import { isOwnerRole } from "@/lib/roles";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";

type SortField = "feedback_date" | "time_taken_seconds";

const PAGE_SIZE = 20;

const formatDate = (date?: string) => {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString();
};

const formatDuration = (seconds?: number | null) =>
  typeof seconds === "number" && seconds > 0 ? `${Math.round(seconds)}s` : "—";

export default function FeedbackPage() {
  const { t } = useLocalization();
  const { user } = useAuth();
  // Cross-tenant view is an OWNER-only privilege; the backend enforces the
  // same rule, this only decides whether the toggle is offered.
  const isOwner = isOwnerRole(user?.role);

  const [data, setData] = useState<FeedbackListPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const fetching = useRef(false);
  const [sortOn, setSortOn] = useState<SortField>("feedback_date");
  const [ascending, setAscending] = useState(false);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<FeedbackFilterValue>("all");
  const [scope, setScope] = useState<"tenant" | "all">("tenant");
  const [lastPage, setLastPage] = useState(1);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const filterLabels: Record<FeedbackFilterValue, string> = {
    all: t("evaluation.all"),
    very_positive: t("settings.evaluation.superpositive"),
    positive: t("settings.evaluation.positive"),
    negative: t("settings.evaluation.negative"),
  };

  const voteBadges: Record<number, { label: string; className: string }> = {
    2: {
      label: filterLabels.very_positive,
      className: "text-highlight bg-highlight/10 border-highlight/20",
    },
    1: { label: filterLabels.positive, className: "text-accent bg-accent/10 border-accent/20" },
    0: { label: filterLabels.negative, className: "text-error bg-error/10 border-error/20" },
  };

  const fetchFeedback = async () => {
    if (fetching.current) return;
    fetching.current = true;
    setIsLoading(true);
    setActionError(null);
    setSelectedIndex(null);

    const payload = await getFeedbackList(
      page,
      PAGE_SIZE,
      sortOn,
      ascending,
      filter,
      isOwner ? scope : "tenant",
    );

    setData(payload);
    setLastPage(Math.max(1, Math.ceil(payload.total_feedback / PAGE_SIZE)));
    setIsLoading(false);
    fetching.current = false;
  };

  useEffect(() => {
    void fetchFeedback();
    // fetchFeedback is a stable local closure; refetch on the pagination/sort/filter inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, sortOn, ascending, filter, scope, isOwner]);

  const pageDown = () => {
    if (page === 1) return;
    setSelectedIndex(null);
    setPage((current) => Math.max(1, current - 1));
  };

  const pageUp = () => {
    if (page + 1 > lastPage) return;
    setSelectedIndex(null);
    setPage((current) => Math.min(lastPage, current + 1));
  };

  const removeFeedbackMutation = useRemoveFeedback();

  const removeFeedback = async (index: number) => {
    const feedback = data?.items[index];
    if (!feedback) return;
    const res = await removeFeedbackMutation.mutateAsync({
      userId: feedback.user_id,
      conversationId: feedback.conversation_id,
      queryId: feedback.query_id,
    });
    if (res.error) {
      setActionError(res.error);
      return;
    }
    void fetchFeedback();
  };

  return (
    <Panel>
      <PanelHeader
        icon={<MdFeedback />}
        iconClassName="bg-highlight"
        title={t("evaluation.feedback")}
        action={{
          icon: <LuRefreshCw />,
          label: t("general.refresh"),
          onClick: () => void fetchFeedback(),
        }}
      />

      <PanelBody>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                {sortOn === "feedback_date" ? t("evaluation.date") : t("evaluation.queryTime")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuRadioGroup
                value={sortOn}
                onValueChange={(value) => setSortOn(value as SortField)}
              >
                <DropdownMenuRadioItem value="feedback_date">
                  {t("evaluation.date")}
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="time_taken_seconds">
                  {t("evaluation.queryTime")}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                {ascending ? t("evaluation.ascending") : t("evaluation.descending")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuRadioGroup
                value={ascending ? "ascending" : "descending"}
                onValueChange={(value) => setAscending(value === "ascending")}
              >
                <DropdownMenuRadioItem value="ascending">
                  {t("evaluation.ascending")}
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="descending">
                  {t("evaluation.descending")}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Tenant scope — offered only to OWNER accounts; the backend
              honours scope=all exclusively for them. */}
          {isOwner && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  {scope === "all" ? t("evaluation.allTenants") : t("evaluation.thisTenant")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuRadioGroup
                  value={scope}
                  onValueChange={(value) => {
                    setScope(value as "tenant" | "all");
                    setPage(1);
                  }}
                >
                  <DropdownMenuRadioItem value="tenant">
                    {t("evaluation.thisTenant")}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="all">
                    {t("evaluation.allTenants")}
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                {t("evaluation.filterBy", { value: filterLabels[filter] })}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuRadioGroup
                value={filter}
                onValueChange={(value) => setFilter(value as FeedbackFilterValue)}
              >
                {(Object.keys(filterLabels) as FeedbackFilterValue[]).map((value) => (
                  <DropdownMenuRadioItem key={value} value={value}>
                    {filterLabels[value]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex flex-col lg:flex-row items-start justify-start w-full gap-6 min-h-0">
          {isLoading ? (
            <div className="w-full flex flex-col gap-4 items-center justify-center fade-in">
              <Skeleton className="w-full h-[15vh]" />
              <Skeleton className="w-full h-[15vh]" />
              <Skeleton className="w-full h-[15vh]" />
            </div>
          ) : (
            <>
              {/* Feedback list */}
              <div
                className={`${
                  selectedIndex !== null ? "hidden lg:flex" : "flex"
                } flex-col gap-4 w-full lg:w-1/3`}
              >
                <div className="flex items-center justify-center w-full p-3 bg-background_alt rounded-md border border-border/50">
                  <div className="flex items-center justify-center gap-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={pageDown}
                      disabled={page === 1}
                      className="flex items-center gap-2"
                    >
                      <MdOutlineKeyboardArrowLeft size={16} />
                      {t("evaluation.previous")}
                    </Button>
                    <span className="text-primary text-sm font-medium px-3">
                      {t("evaluation.pageOf", { page, total: lastPage })}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={pageUp}
                      disabled={page + 1 > lastPage}
                      className="flex items-center gap-2"
                    >
                      {t("general.next")}
                      <MdOutlineKeyboardArrowRight size={16} />
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col max-h-[32rem] overflow-y-auto gap-2">
                  {data?.items.map((item, index) => {
                    const vote = voteBadges[item.feedback];
                    return (
                      <motion.div
                        key={item.query_id || index}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className={`flex items-start justify-start w-full gap-3 p-4 rounded-md border transition-all duration-200 ease-in-out cursor-pointer hover:shadow-sm ${
                          selectedIndex === index
                            ? "bg-accent/10 border-accent shadow-sm"
                            : "bg-background_alt border-border/50 hover:bg-background_alt/80"
                        }`}
                        onClick={() => setSelectedIndex(selectedIndex === index ? null : index)}
                      >
                        <div className="flex flex-col gap-3 w-full min-w-0">
                          <div className="flex items-start justify-between w-full gap-2">
                            <p className="text-sm text-primary line-clamp-2 flex-1">
                              {item.user_prompt || "—"}
                            </p>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 flex-shrink-0"
                                >
                                  <SlOptions size={14} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent side="right" align="start">
                                <DropdownMenuItem
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    void removeFeedback(index);
                                  }}
                                  className="text-error focus:text-error focus:bg-error/10"
                                >
                                  <GoTrash size={14} />
                                  <span>{t("general.delete")}</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                          <div className="flex items-center justify-start gap-2 flex-wrap">
                            <Badge className="text-xs bg-background_alt text-secondary">
                              {formatDate(item.feedback_date)}
                            </Badge>
                            <Badge className="text-xs bg-background_alt text-secondary">
                              {formatDuration(item.time_taken_seconds)}
                            </Badge>
                            {vote && (
                              <Badge className={`text-xs ${vote.className}`}>{vote.label}</Badge>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}

                  {data && data.items.length === 0 && !data.error && (
                    <div className="flex flex-col items-center justify-center gap-2 p-8 text-center bg-background_alt rounded-md border border-border/50">
                      <MdFeedback size={28} className="text-secondary opacity-60" />
                      <p className="text-primary text-sm font-medium">
                        {t("evaluation.noFeedback")}
                      </p>
                      <p className="text-secondary text-xs max-w-xs">
                        {t("evaluation.noFeedbackDesc")}
                      </p>
                    </div>
                  )}

                  {(data?.error || actionError) && (
                    <p className="text-error text-xs px-1">{data?.error || actionError}</p>
                  )}
                </div>
              </div>

              {/* Selected vote's transcript */}
              <div className="w-full lg:w-2/3 flex flex-col min-h-0">
                {selectedIndex !== null && data ? (
                  <div className="h-[40rem] overflow-y-auto">
                    <FeedbackDetails
                      feedbackData={{ ...data, error: data.error ?? "" }}
                      selectedIndex={selectedIndex}
                      onClose={() => setSelectedIndex(null)}
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-center w-full h-full min-h-[20rem] bg-background_alt rounded-md border border-border/50">
                    <div className="flex flex-col items-center gap-3 text-secondary">
                      <MdFeedback size={48} className="opacity-50" />
                      <p className="text-lg font-medium">{t("evaluation.selectFeedback")}</p>
                      <p className="text-sm text-center max-w-md">
                        {t("evaluation.selectFeedbackDesc")}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </PanelBody>
    </Panel>
  );
}
