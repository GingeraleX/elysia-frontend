/**
 * sections-meta.tsx — the panels of the configuration stack, in one list.
 *
 * The rail above the stack and the header of each panel name the same thing, so
 * they read it from here: an icon, the token its tile is drawn in, and the locale
 * key of its name. Before this the rail would have been a second copy of eight
 * icons and eight titles, free to drift from the panels it points at.
 *
 * The order of CONFIG_SECTION_IDS is the order the panels are stacked in. The
 * last two are the ones that save on their own rather than with the stack.
 */

import type { ReactNode } from "react";
import { FaDatabase } from "react-icons/fa";
import { IoKeyOutline, IoLinkOutline, IoServerOutline } from "react-icons/io5";
import { MdStorage } from "react-icons/md";
import { RiRobot2Line } from "react-icons/ri";
import { TbManualGearboxFilled } from "react-icons/tb";
import { Workflow } from "lucide-react";

export const CONFIG_SECTION_IDS = [
  "weaviate",
  "storage",
  "agent",
  "models",
  "apiKeys",
  "presets",
  "integrations",
  "deployment",
] as const;

export type ConfigSectionId = (typeof CONFIG_SECTION_IDS)[number];

export interface ConfigSectionMeta {
  /** The locale key of the panel's name. */
  labelKey: string;
  /** The glyph the panel and its chip are both known by. */
  icon: ReactNode;
  /** The token the icon tile is filled with. */
  iconClassName: string;
  /**
   * True for a panel with its own Save button. The stack above is one record
   * saved by the bar at the top; these write a different record each, so the
   * rail rules them off and the stack says so before them.
   */
  savesSeparately?: boolean;
}

export const CONFIG_SECTION_META: Record<ConfigSectionId, ConfigSectionMeta> = {
  weaviate: {
    labelKey: "settings.weaviate.title",
    icon: <FaDatabase />,
    iconClassName: "bg-accent",
  },
  storage: {
    labelKey: "settings.storage.title",
    icon: <MdStorage />,
    iconClassName: "bg-background",
  },
  agent: {
    labelKey: "settings.agent.title",
    icon: <RiRobot2Line />,
    iconClassName: "bg-highlight",
  },
  models: {
    labelKey: "settings.models.title",
    icon: <TbManualGearboxFilled />,
    iconClassName: "bg-alt_color_a",
  },
  apiKeys: {
    labelKey: "settings.apiKeys.title",
    icon: <IoKeyOutline />,
    iconClassName: "bg-alt_color_b",
  },
  presets: {
    labelKey: "presets.title",
    icon: <Workflow />,
    iconClassName: "bg-background",
  },
  integrations: {
    labelKey: "settings.erp.title",
    icon: <IoLinkOutline />,
    iconClassName: "bg-highlight",
    savesSeparately: true,
  },
  deployment: {
    labelKey: "settings.owner.deployment.title",
    icon: <IoServerOutline />,
    iconClassName: "bg-accent",
    savesSeparately: true,
  },
};

/** The id of a panel's wrapper, which is what the rail scrolls to. */
export function sectionElementId(id: ConfigSectionId): string {
  return `config-section-${id}`;
}
