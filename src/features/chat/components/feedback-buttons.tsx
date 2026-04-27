"use client";

import { Message } from "@/domain/chat";
import { FaThumbsDown, FaThumbsUp } from "react-icons/fa";
import { useEffect, useState } from "react";
import CopyToClipboardButton from "@/components/navigation/copy-button";
import { buildAnswerText } from "@/lib/answer-text";
import { Button } from "../../../components/ui/button";
import { FaHeart } from "react-icons/fa";
import { EvaluationContext } from "@/contexts/evaluation-context";
import { useContext } from "react";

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
  const [content, setContent] = useState("");
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [superLiked, setSuperLiked] = useState(false);

  const { showFeedbackNotification, disableFeedbackNotification } = useContext(EvaluationContext);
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

  useEffect(() => {
    // Built by a shared helper so the copy button and its tests agree on how an
    // answer's streamed chunks are stitched back together.
    setContent(buildAnswerText(messages));
  }, [messages]);

  useEffect(() => {
    // Nothing to time out when there is no notification: an early exit keeps the
    // "returns a cleanup" path the only one the effect has.
    if (!showFeedbackNotification) return;

    // Start fade out after 4 seconds
    const fadeTimer = setTimeout(() => {}, 4000);

    // Disable notification after fade out (7 seconds total)
    const disableTimer = setTimeout(() => {
      disableFeedbackNotification();
    }, 7000);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(disableTimer);
    };
  }, [showFeedbackNotification, disableFeedbackNotification]);

  return (
    <div className="w-full flex justify-end items-center gap-2">
      {/* TODO: Fix feedback notification UI - needs better positioning and styling */}
      {/* {showFeedbackNotification && (
        <div className="relative">
          <div
            className={`flex absolute bottom-full transition-opacity duration-300 gap-2 right-0 mb-2 bg-foreground backdrop-blur-sm rounded-lg p-3 ${
              fadeIn ? "fade-in" : "fade-out"
            }`}
          >
            <GrInfo size={16} className="text-primary" />
            <p className="text-sm text-primary">
              Rate this response and help Elysia improve!
            </p>
          </div>
        </div>
      )} */}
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
