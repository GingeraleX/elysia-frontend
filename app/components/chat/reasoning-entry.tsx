import { ReasoningTextPayload } from "@/domain/chat";
import MarkdownFormat from "./components/markdown-format";
import { Separator } from "../../../components/ui/separator";
import { cn } from "@/lib/utils";

interface ReasoningEntryProps {
  payload: ReasoningTextPayload;
  isLast?: boolean;
}

/**
 * One trace entry.
 *
 * The backend writes these in the interface language from its own locale
 * resources; a model-written entry is the exception and is set apart
 * typographically (italic, muted) rather than by an icon, so the two read as
 * different kinds of text at a glance without adding chrome to every line.
 */
const ReasoningEntry = ({ payload, isLast = false }: ReasoningEntryProps) => {
  const isModel = payload.metadata?.source === "model";

  return (
    <div className="">
      {(payload.objects ?? []).map((text, idx) => {
        return (
          <div
            key={idx}
            className={cn(
              "text-sm text-primary flex flex-col gap-2 w-full",
              isModel && "italic text-secondary/85",
            )}
          >
            <div className="flex-1">
              <MarkdownFormat
                text={text.text}
                size="sm"
                ref_ids={text.ref_ids || []}
                variant={isLast ? "primary" : "secondary"}
              />
              <Separator className="my-2" />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ReasoningEntry;
