import { ModelProvider } from "@/app/types/objects";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FaTachometerAlt, FaBullseye } from "react-icons/fa";
import { useLocalization } from "@/app/components/contexts/localization-context";

// Model Badges Component
export default function ModelBadges({
  modelsData,
  provider,
  model,
}: {
  modelsData: { [key: string]: ModelProvider } | null;
  provider: string;
  model: string;
}) {
  const { t } = useLocalization();

  if (
    !modelsData ||
    !provider ||
    !model ||
    !modelsData[provider] ||
    !modelsData[provider][model]
  ) {
    return null;
  }

  const modelData = modelsData[provider][model];

  // Map backend enum values to translated labels
  const translateSpeed = (s: string) => {
    if (s === "fast") return t("settings.models.speedFast");
    if (s === "medium") return t("settings.models.speedMedium");
    if (s === "high") return t("settings.models.speedHigh");
    return s;
  };
  const translateAccuracy = (a: string) => {
    if (a === "medium") return t("settings.models.accuracyMedium");
    if (a === "high") return t("settings.models.accuracyHigh");
    if (a === "fast") return t("settings.models.speedFast");
    return a;
  };

  return (
    <div className="flex gap-1">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger className="text-xs bg-alt_color_a/10 text-alt_color_a border border-alt_color_a hover:bg-alt_color_a/20 flex items-center gap-1 cursor-help px-2 py-1 rounded-md">
            <FaTachometerAlt size={10} />
            {translateSpeed(modelData.speed)}
          </TooltipTrigger>
          <TooltipContent>
            <p>{t("settings.models.speedTooltip")}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger className="text-xs bg-highlight/10 text-highlight border border-highlight hover:bg-highlight/20 flex items-center gap-1 cursor-help px-2 py-1 rounded-md">
            <FaBullseye size={10} />
            {translateAccuracy(modelData.accuracy)}
          </TooltipTrigger>
          <TooltipContent>
            <p>{t("settings.models.accuracyTooltip")}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
