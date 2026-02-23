"use client";

import { useEffect, useRef, useState } from "react";
import { LuRefreshCw } from "react-icons/lu";
import { GoTrash } from "react-icons/go";
import { motion } from "framer-motion";
import { MdFeedback } from "react-icons/md";

import { Feedback, FeedbackItem } from "../components/types";
import {
  getFeedbackList,
  type FeedbackFilterValue,
} from "@/app/api/get-feedback-list";

// Type for feedback collection data that matches the Feedback structure
type FeedbackCollectionData = {
  properties: { [key: string]: string };
  items: FeedbackItem[];
  error?: string;
};

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import FeedbackDetails from "../components/evaluation/feedback-details";
import { MdOutlineKeyboardArrowLeft } from "react-icons/md";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { SlOptions } from "react-icons/sl";

import React, { useContext } from "react";
import { useRemoveFeedback } from "@/lib/queries/feedback";
import { RouterContext } from "../components/contexts/router-context";
import { useAuth } from "../components/contexts/auth-context";
import { useLocalization } from "@/app/components/contexts/localization-context";

// Import modern setting components
import {
  SettingCard,
  SettingHeader,
  SettingGroup,
} from "../components/configuration/setting-components";

export default function Home() {
  const { changePage } = useContext(RouterContext);
  const { t } = useLocalization();
  const { user } = useAuth();
  // Cross-tenant view is an OWNER-only privilege; the backend enforces the
  // same rule, this only decides whether the toggle is offered.
  const isOwner = user?.role === "OWNER";

  const [feedbackData, setFeedbackData] =
    useState<FeedbackCollectionData | null>(null);
  const feedbackLoading = useRef(false);
  const [feedbackSortOn, setFeedbackSortOn] = useState<string | null>(
    "feedback_date"
  );
  const [feedbackAscending, setFeedbackAscending] = useState<boolean>(false);
  const [feedbackPage, setFeedbackPage] = useState<number>(1);
  const feedbackPageSize = 20;
  const [feedbackFilter, setFeedbackFilter] =
    useState<FeedbackFilterValue>("all");
  const [feedbackScope, setFeedbackScope] = useState<"tenant" | "all">(
    "tenant"
  );
  const [lastPage, setLastPage] = useState<number>(1);

  const fetchFeedbackData = async () => {
    if (feedbackLoading.current) {
      return;
    }
    feedbackLoading.current = true;
    setSelectedIndex(null);

    // Feedback is read from its own endpoint: the generic collection viewer is
    // gated on tenant membership (which hides every guest vote) and returns
    // rows without the transcript they belong to. The backend scopes the list
    // to the caller's tenant unless an OWNER explicitly asks for all tenants.
    const data = await getFeedbackList(
      feedbackPage,
      feedbackPageSize,
      feedbackSortOn ?? "feedback_date",
      feedbackAscending,
      feedbackFilter,
      isOwner ? feedbackScope : "tenant"
    );

    setFeedbackData({
      properties: data.properties,
      items: data.items,
      error: data.error,
    });
    setLastPage(Math.max(1, Math.ceil(data.total_feedback / feedbackPageSize)));
    feedbackLoading.current = false;
  };

  const handleSortOrderChange = (value: string) => {
    setFeedbackAscending(value === "ascending");
  };

  useEffect(() => {
    fetchFeedbackData();
    // fetchFeedbackData is a stable local closure; refetch on the pagination/sort/filter inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    feedbackPage,
    feedbackPageSize,
    feedbackSortOn,
    feedbackAscending,
    feedbackFilter,
    feedbackScope,
    isOwner,
  ]);

  const convert_date = (date?: string) => {
    if (!date) return "—";
    const date_obj = new Date(date);
    if (Number.isNaN(date_obj.getTime())) return "—";
    return date_obj.toLocaleDateString();
  };

  const format_duration = (seconds?: number | null) =>
    typeof seconds === "number" && seconds > 0
      ? `${Math.round(seconds)}s`
      : "—";

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const handleClick = (index: number) => {
    if (selectedIndex === index) {
      setSelectedIndex(null);
    } else {
      setSelectedIndex(index);
    }
  };

  const backToDashboard = () => {
    changePage("eval", {}, true);
  };

  const pageDown = () => {
    if (feedbackPage === 1) return;
    setSelectedIndex(null);
    setFeedbackPage((page) => Math.max(1, page - 1));
  };

  const pageUp = () => {
    if (feedbackPage + 1 > lastPage) return;
    setSelectedIndex(null);
    setFeedbackPage((page) => Math.min(lastPage, page + 1));
  };

  const removeFeedbackMutation = useRemoveFeedback();

  const removeFeedback = async (index: number) => {
    const feedback = feedbackData?.items[index];
    if (feedback) {
      const res = await removeFeedbackMutation.mutateAsync({
        userId: feedback.user_id,
        conversationId: feedback.conversation_id,
        queryId: feedback.query_id,
      });
      if (res.error) {
        throw new Error(res.error);
      }
      fetchFeedbackData();
    }
  };

  return (
    <div className="flex flex-col w-full h-full">
      <div className="flex flex-col w-full gap-4 min-h-0 items-start justify-start h-full fade-in p-2 lg:p-4">
        {/* Breadcrumb */}
        <div className="flex mb-2 w-full justify-start">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink
                  className="cursor-pointer text-lg flex items-center gap-2"
                  onClick={backToDashboard}
                >
                  Evaluation
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem className="cursor-pointer">
                <BreadcrumbPage className="text-lg gap-2 flex items-center justify-center">
                  <div className="flex items-center justify-center shrink-0 w-8 h-8 bg-highlight rounded-md">
                    <MdFeedback size={18} />
                  </div>
                  Feedback
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Main Content */}
        <div className="flex flex-col w-full gap-6">
          {/* Controls Card */}
          <SettingCard>
            <SettingHeader
              icon={<MdFeedback />}
              className="bg-highlight"
              header="User Feedback"
              buttonIcon={<LuRefreshCw />}
              buttonText="Refresh"
              onClick={() => fetchFeedbackData()}
            />

            <SettingGroup>
              <div className="flex flex-col lg:flex-row items-start lg:items-center gap-3 lg:gap-4 w-full">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 w-full lg:w-auto">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size={"sm"} variant={"outline"}>
                        {feedbackSortOn === "feedback_date"
                          ? "Date"
                          : feedbackSortOn === "time_taken_seconds"
                            ? "Query Time"
                            : "Sort By"}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuRadioGroup
                        value={feedbackSortOn || ""}
                        onValueChange={setFeedbackSortOn}
                      >
                        <DropdownMenuRadioItem value="feedback_date">
                          Date
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="time_taken_seconds">
                          Query Time
                        </DropdownMenuRadioItem>
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size={"sm"} variant={"outline"}>
                        {feedbackAscending ? "Ascending" : "Descending"}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuRadioGroup
                        value={feedbackAscending ? "ascending" : "descending"}
                        onValueChange={handleSortOrderChange}
                      >
                        <DropdownMenuRadioItem value="ascending">
                          Ascending
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="descending">
                          Descending
                        </DropdownMenuRadioItem>
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Tenant scope — offered only to OWNER accounts; the
                      backend honours scope=all exclusively for them. */}
                  {isOwner && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size={"sm"} variant={"outline"}>
                          {feedbackScope === "all"
                            ? "All tenants"
                            : "This tenant"}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuRadioGroup
                          value={feedbackScope}
                          onValueChange={(value) => {
                            setFeedbackScope(value as "tenant" | "all");
                            setFeedbackPage(1);
                          }}
                        >
                          <DropdownMenuRadioItem value="tenant">
                            This tenant
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="all">
                            All tenants
                          </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size={"sm"} variant={"outline"}>
                        Filter by {feedbackFilter}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuRadioGroup
                        value={feedbackFilter}
                        onValueChange={(value) =>
                          setFeedbackFilter(value as FeedbackFilterValue)
                        }
                      >
                        <DropdownMenuRadioItem value="all">
                          All
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="very_positive">
                          Very Positive
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="positive">
                          Positive
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="negative">
                          Negative
                        </DropdownMenuRadioItem>
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </SettingGroup>
          </SettingCard>
          {/* Feedback Content Card */}
          <SettingCard>
            <div className="flex flex-col lg:flex-row items-start justify-start w-full gap-6 h-full min-h-0">
              {feedbackLoading.current ? (
                <div className="w-full flex flex-col gap-4 items-center justify-center fade-in">
                  <Skeleton className="w-full h-[15vh]" />
                  <Skeleton className="w-full h-[15vh]" />
                  <Skeleton className="w-full h-[15vh]" />
                </div>
              ) : (
                <>
                  {/* Feedback List */}
                  <div
                    className={`${
                      selectedIndex !== null ? "hidden lg:flex" : "flex"
                    } flex flex-col gap-4 w-full lg:w-1/3`}
                  >
                    {/* Pagination Controls */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center justify-center w-full p-3 bg-background_alt rounded-md border border-foreground"
                    >
                      <div className="flex items-center justify-center gap-3">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => pageDown()}
                          disabled={feedbackPage === 1}
                          className="flex items-center gap-2"
                        >
                          <MdOutlineKeyboardArrowLeft size={16} />
                          Previous
                        </Button>
                        <div className="flex items-center gap-2 px-3">
                          <span className="text-primary text-sm font-medium">
                            Page {feedbackPage} of {lastPage}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => pageUp()}
                          disabled={feedbackPage + 1 > lastPage}
                          className="flex items-center gap-2"
                        >
                          Next
                          <MdOutlineKeyboardArrowRight size={16} />
                        </Button>
                      </div>
                    </motion.div>

                    {/* Feedback Items */}
                    <div className="flex flex-col max-h-[calc(100vh-20rem)] overflow-y-auto mb-20 gap-2">
                      {feedbackData &&
                        (feedbackData as Feedback).items &&
                        (feedbackData as Feedback).items.map((item, index) => (
                          <motion.div
                            key={index}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className={`flex items-start justify-start w-full gap-3 p-4 rounded-md border transition-all duration-200 ease-in-out cursor-pointer hover:shadow-sm ${
                              selectedIndex === index
                                ? "bg-accent/10 border-accent shadow-sm"
                                : "bg-background_alt border-foreground hover:bg-background_alt/80"
                            }`}
                            onClick={() => handleClick(index)}
                          >
                            <div className="flex flex-col gap-3 w-full min-w-0">
                              <div className="flex items-start justify-between w-full gap-2">
                                <p className="text-sm text-primary line-clamp-2 flex-1">
                                  {item.user_prompt || "—"}
                                </p>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      size={"icon"}
                                      variant={"ghost"}
                                      className="h-8 w-8 flex-shrink-0"
                                    >
                                      <SlOptions size={14} />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    side="right"
                                    align="start"
                                  >
                                    <DropdownMenuItem
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        removeFeedback(index);
                                      }}
                                      className="text-error focus:text-error focus:bg-error/10"
                                    >
                                      <GoTrash size={14} />
                                      <span>Delete</span>
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                              <div className="flex items-center justify-start gap-2 flex-wrap">
                                <Badge className="text-xs bg-background_alt text-secondary">
                                  {convert_date(item.feedback_date)}
                                </Badge>
                                <Badge className="text-xs bg-background_alt text-secondary">
                                  {format_duration(item.time_taken_seconds)}
                                </Badge>
                                {item.feedback === 2 && (
                                  <Badge className="text-highlight bg-highlight/10 border-highlight/20 text-xs">
                                    Very Positive
                                  </Badge>
                                )}
                                {item.feedback === 1 && (
                                  <Badge className="text-accent bg-accent/10 border-accent/20 text-xs">
                                    Positive
                                  </Badge>
                                )}
                                {item.feedback === 0 && (
                                  <Badge className="text-error bg-error/10 border-error/20 text-xs">
                                    Negative
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        ))}

                      {feedbackData &&
                        (feedbackData.items?.length ?? 0) === 0 &&
                        !feedbackData.error && (
                          <div className="flex flex-col items-center justify-center gap-2 p-8 text-center bg-background_alt rounded-md border border-foreground">
                            <MdFeedback
                              size={28}
                              className="text-secondary opacity-60"
                            />
                            <p className="text-primary text-sm font-medium">
                              {t("evaluation.noFeedback")}
                            </p>
                            <p className="text-secondary text-xs max-w-xs">
                              {t("evaluation.noFeedbackDesc")}
                            </p>
                          </div>
                        )}

                      {feedbackData?.error && (
                        <p className="text-error text-xs px-1">
                          {feedbackData.error}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Feedback Details */}
                  <div className="w-full lg:w-2/3 flex flex-col min-h-0 h-full">
                    {selectedIndex !== null && feedbackData ? (
                      <div className="h-[40rem] overflow-y-scroll">
                        <FeedbackDetails
                          // getFeedbackList already normalises every optional
                          // field, so the raw rows can be handed over as-is.
                          feedbackData={feedbackData as Feedback}
                          selectedIndex={selectedIndex}
                          onClose={() => setSelectedIndex(null)}
                        />
                      </div>
                    ) : (
                      <div className="flex items-center justify-center w-full h-full min-h-[20rem] bg-background_alt rounded-md border border-foreground">
                        <div className="flex flex-col items-center gap-3 text-secondary">
                          <MdFeedback size={48} className="opacity-50" />
                          <p className="text-lg font-medium">
                            Select feedback to view details
                          </p>
                          <p className="text-sm text-center max-w-md">
                            Choose a feedback item from the list to see the full
                            conversation and details.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </SettingCard>
        </div>
      </div>
    </div>
  );
}
