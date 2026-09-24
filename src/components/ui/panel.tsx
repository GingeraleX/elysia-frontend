import * as React from "react";

import { cn } from "@/lib/utils";
import { Button } from "./button";

/**
 * Panel — the one framed surface of the application.
 *
 * Every block that needs a frame sits on this: the import page's three steps,
 * the settings sections, the dashboard's collections, the theme editor's
 * pages. Before it existed each of them drew its own, and the import page's
 * cards were the outliers — a `border-foreground` outline that reads as a
 * heavy box in the dark theme, with a background of its own.
 *
 * The surface is deliberately quiet: the `border` token at half strength over
 * the `background_alt` token, the same frame the rest of the application uses
 * for a list of collections. A caller that needs a different emphasis says so
 * with `className`, not with a second copy of the frame.
 */
const Panel = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-border/50 bg-background_alt/40 p-4",
        className,
      )}
      {...props}
    />
  ),
);
Panel.displayName = "Panel";

/**
 * The action of a panel header.
 *
 * Every section of the application has at most one action, and it is always a
 * button. Describing it as data rather than as a node keeps the fifteen
 * headers that have one from spelling the same button out fifteen times, and
 * it keeps them looking the same.
 */
export interface PanelAction {
  /** The words on the button. */
  label: React.ReactNode;
  /** The optional icon on the button. */
  icon?: React.ReactNode;
  /** What the button does. */
  onClick: () => void;
}

export interface PanelHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** The optional icon that leads the header. It is drawn in an icon tile. */
  icon?: React.ReactNode;
  /** The classes of the icon tile — its background is the caller's say. */
  iconClassName?: string;
  /** The optional small label above the title. */
  eyebrow?: React.ReactNode;
  /** The optional title of the panel. */
  title?: React.ReactNode;
  /** Classes for the title, for the caller that has to say more. */
  titleClassName?: string;
  /** The optional action that belongs to the header. */
  action?: PanelAction;
}

/**
 * The head of a panel: an icon, a title and an action.
 *
 * The icon is drawn in a tile rather than bare, because a bare icon next to a
 * title has no size of its own and drifts with the glyph it carries.
 *
 * The tile carries no colour of its own: the caller names the background,
 * because the tile is the one place a panel says what kind of panel it is.
 */
const PanelHeader = React.forwardRef<HTMLDivElement, PanelHeaderProps>(
  (
    { className, icon, iconClassName, eyebrow, title, titleClassName, action, children, ...props },
    ref,
  ) => (
    <div
      ref={ref}
      className={cn(
        "flex w-full flex-col items-start justify-between gap-3 sm:flex-row sm:items-center",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <PanelIcon className={iconClassName}>{icon}</PanelIcon>}
        {(eyebrow || title) && (
          <div className="flex min-w-0 flex-col gap-0.5">
            {eyebrow && <PanelEyebrow>{eyebrow}</PanelEyebrow>}
            {title && <PanelTitle className={titleClassName}>{title}</PanelTitle>}
          </div>
        )}
        {children}
      </div>
      {action && (
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="default"
            onClick={action.onClick}
            className="flex w-full items-center gap-2 sm:w-[10rem]"
          >
            {action.icon}
            {action.label && <span className="text-sm font-base">{action.label}</span>}
          </Button>
        </div>
      )}
    </div>
  ),
);
PanelHeader.displayName = "PanelHeader";

/**
 * The tile an icon is drawn in.
 *
 * The tile carries no colour of its own: the caller names the background,
 * because the tile is the one place a panel says what kind of panel it is.
 */
const PanelIcon = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-md", className)}
      {...props}
    />
  ),
);
PanelIcon.displayName = "PanelIcon";

/**
 * The small uppercase label above a panel title.
 *
 * It is the application's `eyebrow` utility — the same one the sidebar
 * sections and the landing columns use — so that a label reads the same
 * wherever it appears. Spelling the style out here would be a second
 * definition of an idea the application already has.
 */
const PanelEyebrow = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("eyebrow", className)} {...props} />
));
PanelEyebrow.displayName = "PanelEyebrow";

/**
 * The title of a panel.
 *
 * It is the size the rest of the application titles a section at, so that a
 * panel and a page do not read as two different applications.
 */
const PanelTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, style, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-lg text-primary", className)}
    // Heading Scale publishes --h4-size; wiring the one shared panel title to it
    // is what makes that slider visibly move the application's section headers.
    style={{ fontSize: "var(--h4-size, 1.125rem)", ...style }}
    {...props}
  />
));
PanelTitle.displayName = "PanelTitle";

/** The body of a panel: the rows of content between the head and the foot. */
const PanelBody = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col gap-4", className)} {...props} />
  ),
);
PanelBody.displayName = "PanelBody";

/** The foot of a panel: the actions that belong to it. */
const PanelFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex items-center gap-2", className)} {...props} />
  ),
);
PanelFooter.displayName = "PanelFooter";

export { Panel, PanelBody, PanelEyebrow, PanelFooter, PanelHeader, PanelIcon, PanelTitle };
