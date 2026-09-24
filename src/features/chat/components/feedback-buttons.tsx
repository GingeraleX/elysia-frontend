"use client";

import { Message } from "@/domain/chat";
import { FaThumbsDown, FaThumbsUp } from "react-icons/fa";
import { useEffect, useMemo, useState } from "react";
import CopyToClipboardButton from "@/components/navigation/copy-button";
import { buildAnswerText } from "@/lib/answer-text";
import { Button } from "../../../components/ui/button";
import { FaHeart } from "react-icons/fa";

interface FeedbackButtonsProps {
  conversationID: string;
  queryID: string;
  messages: Message[];
  query_start: Date;
  query_end: Date | null;
  feedback: number | null;
  updateFeedback: (conversationId: string, queryId: string, feedback: number) => void;
}

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../../components/ui/tooltip";
import { useLocalization } from "@/contexts/localization-context";

const FeedbackButtons: React.FC<FeedbackButtonsProps> = ({
  conversationID,
  queryID,
  messages,
  query_start,
  query_end,
  feedback,
  updateFeedback,
}) => {
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [superLiked, setSuperLiked] = useState(false);

  const { t } = useLocalization();

  // Active votes reuse the tokens the Evaluation dashboard paints each bucket
  // with — highlight = very positive, accent = positive, error = negative — so a
  // vote reads the same colour in the chat and in the report. The hover rules
  // are repeated so the ghost variant's neutral hover cannot wash the tone out.
  const superLikeClass = superLiked
    ? "border-highlight bg-highlight/20 text-highlight hover:bg-highlight/25 hover:text-highlight hover:border-highlight"
    : "border-transparent text-secondary hover:text-primary";
  const likeClass = liked
    ? "border-accent bg-accent/20 text-accent hover:bg-accent/25 hover:text-accent hover:border-accent"
    : "border-transparent text-secondary hover:text-primary";
  const dislikeClass = disliked
    ? "border-error bg-error/20 text-error hover:bg-error/25 hover:text-error hover:border-error"
    : "border-transparent text-secondary hover:text-primary";

  useEffect(() => {
    // Strict null guard: `feedback` is null until the user votes — never map
    // null/undefined to a state (0 is a legitimate "disliked" value).
    const fb = typeof feedback === "number" ? feedback : null;
    setLiked(fb === 1);
    setDisliked(fb === 0);
    setSuperLiked(fb === 2);
  }, [feedback]);

  const handleSuperLike = () => {
    updateFeedback(conversationID, queryID, 2);
  };

  const handleLike = () => {
    updateFeedback(conversationID, queryID, 1);
  };

  const handleDislike = () => {
    updateFeedback(conversationID, queryID, 0);
  };

  // Derived during render, with the shared helper the copy button and its
  // tests agree on. Kept in state instead, an effect had to refill it on every
  // chunk — an update scheduled from inside the passive-effect flush, which is
  // what React counts as an update loop while an answer is streaming.
  const content = useMemo(() => buildAnswerText(messages), [messages]);

  return (
    <div className="w-full flex justify-end items-center gap-2">
      <p className="text-sm text-secondary">
        {t("chat.finishedIn")}{" "}
        {query_end
          ? query_end.getTime() - query_start.getTime() > 60000
            ? `${Math.round((query_end.getTime() - query_start.getTime()) / 60000)}m`
            : `${Math.round((query_end.getTime() - query_start.getTime()) / 1000)}s`
          : "0s"}
      </p>
      <div className="flex ">
        <CopyToClipboardButton copyText={content} />
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                aria-pressed={superLiked}
                className={`border transition-colors ${superLikeClass}`}
                onClick={handleSuperLike}
              >
                <FaHeart size={16} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t("chat.veryGoodResponse")}</p>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                aria-pressed={liked}
                className={`border transition-colors ${likeClass}`}
                onClick={handleLike}
              >
                <FaThumbsUp size={12} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t("chat.goodResponse")}</p>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                aria-pressed={disliked}
                className={`border transition-colors ${dislikeClass}`}
                onClick={handleDislike}
              >
                <FaThumbsDown size={12} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t("chat.badResponse")}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
};

export default FeedbackButtons;
