"use client";

import { useContext, type ReactElement } from "react";
import type { QuotaPayload } from "@enviria/contracts";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Panel, PanelBody, PanelFooter } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status";
import { useLocalization, type Translate } from "@/contexts/localization-context";
import { RouterContext } from "@/contexts/router-context";
import { SessionContext } from "@/contexts/session-context";

/**
 * The hour and minute a quota comes back, in UTC.
 *
 * The counters roll over at midnight UTC and the label beside the value says
 * so: the reader is told the hour in the zone the backend counts in, not in
 * theirs. A reset that cannot be read is shown as nothing rather than as a
 * wrong hour.
 */
export function resetTimeOf(resetsAt: string): string {
  const parsed = new Date(resetsAt);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(11, 16);
}

/**
 * The counter that tripped, in the reader's words.
 *
 * A device and a network are counted apart, so which of the two ran out is
 * part of the answer: a reader who cleared their storage still shares the
 * budget of everyone behind the same address. A quota with no counter behind
 * it names none — the line is absent rather than filled with a guess.
 */
function scopeHint(t: Translate, scope: QuotaPayload["scope"]): string | undefined {
  if (scope === "device") return t("dialog.quota.scopeDevice");
  if (scope === "ip") return t("dialog.quota.scopeIp");
  return undefined;
}

/**
 * What the dialog and its content are given.
 *
 * The frame adds nothing to the content's props — it draws the same quota and
 * hands the same two choices on — so there is one shape and not two.
 */
export interface QuotaDialogProps {
  /** The quota the turn was refused by. */
  quota: QuotaPayload;
  /** What the reader chooses when they want to keep asking. */
  onSignIn: () => void;
  /** What the reader chooses when they want to carry on without an account. */
  onDismiss: () => void;
}

/**
 * The content of the quota dialog.
 *
 * It is a component of its own, and not the dialog, because the dialog's
 * frame draws itself through a portal — a portal a static render has no
 * document to draw into. The content is the part that says what happened,
 * and it is the part worth asserting.
 *
 * It stands on the shared library: the panel is the application's frame, the
 * notice is the application's banner, the fields are the application's
 * labelled controls and the pill is the application's badge. A dialog that
 * drew its own would be a third appearance of each of them.
 */
export const QuotaDialogBody = ({ quota, onSignIn, onDismiss }: QuotaDialogProps) => {
  const { t } = useLocalization();
  const hint = scopeHint(t, quota.scope);

  return (
    <Panel>
      <PanelBody>
        <StatusPill label={t("dialog.quota.exhausted")} />
        <TextField
          id="quota-limit"
          label={t("dialog.quota.limitLabel")}
          hint={hint}
          value={quota.limit}
          readOnly
        />
        <TextField
          id="quota-reset"
          label={t("dialog.quota.resetsLabel")}
          value={resetTimeOf(quota.resets_at)}
          readOnly
        />
        <Notice tone="info">{t("dialog.quota.notice")}</Notice>
      </PanelBody>
      <PanelFooter>
        <Button type="button" onClick={onSignIn}>
          {t("dialog.quota.signIn")}
        </Button>
        <Button type="button" variant="outline" onClick={onDismiss}>
          {t("dialog.quota.dismiss")}
        </Button>
      </PanelFooter>
    </Panel>
  );
};

/**
 * The dialog that answers a refused turn.
 *
 * Escape closes it and so does the close button in its corner. Upstream's
 * dialog prevents both, which leaves a reader who cannot decide with no way
 * out of a window that covers the answer; here every close is handed to the
 * dismiss, and the dismiss is the reader's own.
 */
export const UpgradeDialog = ({ quota, onSignIn, onDismiss }: QuotaDialogProps) => {
  const { t } = useLocalization();

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onDismiss();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("dialog.quota.title")}</DialogTitle>
          <DialogDescription>{t("dialog.quota.description")}</DialogDescription>
        </DialogHeader>
        <QuotaDialogBody quota={quota} onSignIn={onSignIn} onDismiss={onDismiss} />
      </DialogContent>
    </Dialog>
  );
};

/**
 * The dialog a refusal opens — or nothing, when no quota was refused.
 *
 * The decision is a function of its own rather than a branch inside the host,
 * because the host reads two contexts and a render cannot say which of them
 * decided: the context that holds the quota, or the one that holds the page.
 * Here the rule is one line and can be asked directly — a refusal that named a
 * quota opens the dialog that names it, and a refusal that named none opens
 * nothing at all.
 */
export const upgradeDialogFor = (
  quota: QuotaPayload | null,
  onSignIn: () => void,
  onDismiss: () => void,
): ReactElement<QuotaDialogProps> | null =>
  quota ? <UpgradeDialog quota={quota} onSignIn={onSignIn} onDismiss={onDismiss} /> : null;

/**
 * The dialog, drawn when a quota was refused.
 *
 * It reads the quota from the session and the page from the router, so that
 * the chat view carries one line instead of three: the refusal, the way to
 * sign in and the way to dismiss are all decided here.
 */
export const QuotaDialogHost = () => {
  const { upgradeQuota, dismissUpgradeDialog } = useContext(SessionContext);
  const { changePage } = useContext(RouterContext);

  return upgradeDialogFor(
    upgradeQuota,
    () => {
      dismissUpgradeDialog();
      changePage("login");
    },
    dismissUpgradeDialog,
  );
};
