import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Notice — the one banner the application uses to say something to the user.
 *
 * A notice is a tone, not a colour. The caller names what it means —
 * information, a warning, an error, a success — and the element resolves it
 * to a pair of theme tokens. Every feature that has to say something used to
 * draw its own banner, and the copies drifted apart: the import page warned
 * in `amber-400`, the dashboard in the `warning` token, the settings panel in
 * `border-warning`. A tenant that re-themes the application re-themes one of
 * those three and leaves the other two behind.
 */
export type NoticeTone = "info" | "warning" | "error" | "success";

/**
 * The tone classes, in one table.
 *
 * The table is exported so that a caller can reason about a tone without
 * re-deriving it, and so that a test can pin the mapping without rendering.
 */
export const NOTICE_TONES: Record<NoticeTone, string> = {
  info: "border-highlight/40 bg-highlight/10 text-highlight",
  warning: "border-warning/40 bg-warning/10 text-warning",
  error: "border-error/40 bg-error/10 text-error",
  success: "border-accent/40 bg-accent/10 text-accent",
};

export interface NoticeProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** What the notice means. It decides the colour and the announcement. */
  tone?: NoticeTone;
  /** The optional icon that leads the notice. */
  icon?: React.ReactNode;
  /** The optional headline. */
  title?: React.ReactNode;
  /** Overrides the announcement role. Errors are announced as alerts. */
  role?: React.AriaRole;
}

/**
 * A notice.
 *
 * Only an error interrupts the reader: it is announced as an alert. The other
 * tones are read when the reader reaches them, so they are not live regions —
 * a page that greets the reader with three polite announcements is worse
 * than one that says nothing until asked.
 */
const Notice = React.forwardRef<HTMLDivElement, NoticeProps>(
  ({ className, tone = "info", icon, title, role, children, ...props }, ref) => (
    <div
      ref={ref}
      role={role ?? (tone === "error" ? "alert" : undefined)}
      className={cn(
        "flex items-start gap-2.5 rounded-md border px-3 py-2.5",
        NOTICE_TONES[tone],
        className,
      )}
      {...props}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      {/* flex-1 so a wide child (a table, an inspector) fills the banner instead of shrink-to-fitting. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title && <NoticeTitle>{title}</NoticeTitle>}
        {children && <NoticeBody>{children}</NoticeBody>}
      </div>
    </div>
  ),
);
Notice.displayName = "Notice";

/** The headline of a notice. */
const NoticeTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("text-xs font-semibold", className)} {...props} />
));
NoticeTitle.displayName = "NoticeTitle";

/** The body of a notice: the sentence that says what happened. */
const NoticeBody = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("text-xs leading-snug opacity-90", className)} {...props} />
  ),
);
NoticeBody.displayName = "NoticeBody";

export { Notice, NoticeBody, NoticeTitle };
