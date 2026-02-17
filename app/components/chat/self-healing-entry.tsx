import { SelfHealingErrorPayload } from "@/app/types/chat";
import MarkdownFormat from "./components/markdown-format";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface SelfHealingEntryProps {
  payload: SelfHealingErrorPayload;
  isLast?: boolean;
}

const SelfHealingEntry = ({ payload, isLast = false }: SelfHealingEntryProps) => {
  const { t } = useLocalization();
  return (
    <div className="flex items-start gap-2 py-1.5">
      <div className="flex-1 min-w-0">
        <p
          className={`text-xs font-bold ${isLast ? "text-highlight" : "text-highlight/70"}`}
        >
          {t("chat.selfHealingDetails")}
        </p>
        <MarkdownFormat
          text={payload.feedback}
          size="sm"
          variant="highlight"
        />
      </div>
    </div>
  );
};

export default SelfHealingEntry;
