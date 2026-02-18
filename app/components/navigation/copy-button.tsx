import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { IoCheckmarkOutline } from "react-icons/io5";
import { MdContentCopy } from "react-icons/md";
import { useLocalization } from "@/app/components/contexts/localization-context";

interface CopyToClipboardProps {
  copyText: string;
}

/**
 * Copy to clipboard.
 *
 * `navigator.clipboard` only exists in a secure context, and even there it can
 * reject (permission denied, document not focused, Safari quirks). It also
 * returns a promise that used to be dropped, so the button always showed the
 * tick whether or not anything was written. Now the tick follows the actual
 * result and falls back to the textarea + execCommand path, which is what makes
 * it work when the app is opened over plain http (e.g. http://<lan-ip>:3000).
 */
const CopyToClipboardButton: React.FC<CopyToClipboardProps> = ({
  copyText,
}) => {
  const { t } = useLocalization();
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  const flash = (next: "copied" | "error") => {
    setStatus(next);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setStatus("idle"), 2000);
  };

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();

      const text = copyText ?? "";
      if (!text.trim()) {
        flash("error");
        return;
      }

      try {
        if (!navigator.clipboard?.writeText) throw new Error("no clipboard api");
        await navigator.clipboard.writeText(text);
        flash("copied");
        return;
      } catch {
        // Fall through to the legacy path (insecure context / permission denied)
      }

      flash(legacyCopy(text) ? "copied" : "error");
    },
    [copyText]
  );

  const label =
    status === "copied"
      ? t("general.copied") || "Copied!"
      : status === "error"
        ? t("general.error") || "Error"
        : t("general.copy") || "Copy";

  return (
    <Button
      type="button"
      onClick={handleCopy}
      variant="ghost"
      aria-label={label}
      className={`${
        status === "copied"
          ? "text-accent"
          : status === "error"
            ? "text-error"
            : "text-secondary"
      } h-9 w-9`}
      title={label}
    >
      {status === "copied" ? (
        <IoCheckmarkOutline size={14} />
      ) : (
        <MdContentCopy size={14} />
      )}
    </Button>
  );
};

/** Pre-clipboard-API copy: works in insecure contexts and older Safari. */
function legacyCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default CopyToClipboardButton;
