/**
 * The landing's editorial skeleton: which anchors exist, which numbered cases
 * the page makes, which four numbers close it, and what the marquee says when a
 * locale has not translated it yet.
 *
 * Section components read these tables and render them; the copy behind every
 * key still lives in the locale files. Keeping the tables here means the page's
 * structure is one place instead of four — and that the two facts a reader can
 * notice from across the room (the numbering is sequential, no two stats claim
 * the same number) are testable without a browser.
 */

/** One nav entry, in reading order — the number is what the mobile drawer shows. */
export type NavLink = { href: string; labelKey: string; n: string };

export const NAV_LINKS: NavLink[] = [
  { href: "#manifesto", labelKey: "landing.navManifesto", n: "01" },
  { href: "#platform", labelKey: "landing.navPlatform", n: "02" },
  { href: "#use-cases", labelKey: "landing.navUseCases", n: "03" },
  { href: "#cta", labelKey: "landing.navContacts", n: "04" },
];

/** One use-case row: the number is editorial, the copy is translated. */
export type UseCaseSlot = { n: string; tagKey: string; titleKey: string; bodyKey: string };

export const USE_CASE_SLOTS: UseCaseSlot[] = [
  {
    n: "01",
    tagKey: "landing.useCase01Tag",
    titleKey: "landing.useCase01Title",
    bodyKey: "landing.useCase01Desc",
  },
  {
    n: "02",
    tagKey: "landing.useCase02Tag",
    titleKey: "landing.useCase02Title",
    bodyKey: "landing.useCase02Desc",
  },
  {
    n: "03",
    tagKey: "landing.useCase03Tag",
    titleKey: "landing.useCase03Title",
    bodyKey: "landing.useCase03Desc",
  },
  {
    n: "04",
    tagKey: "landing.useCase04Tag",
    titleKey: "landing.useCase04Title",
    bodyKey: "landing.useCase04Desc",
  },
];

/** The four numbers in the closing card. The value is the claim; the rest is copy. */
export type CtaStat = { labelKey: string; value: string; noteKey: string };

export const CTA_STATS: CtaStat[] = [
  { labelKey: "landing.statPrivacy", value: "100%", noteKey: "landing.statPrivacyNote" },
  { labelKey: "landing.statScale", value: "∞", noteKey: "landing.statScaleNote" },
  { labelKey: "landing.statAudit", value: "Full", noteKey: "landing.statAuditNote" },
  { labelKey: "landing.statEgress", value: "0", noteKey: "landing.statEgressNote" },
];

/**
 * The marquee reads `landing.marqueeItems` as a JSON array. This is what shows
 * while a locale has not translated it: the Italian the page was written in,
 * which is also the list a translator starts from.
 */
export const MARQUEE_FALLBACK: string[] = [
  "Local-first",
  "RBAC granulare",
  "Multi-tenant",
  "Open source core",
  "EU sovereignty",
  "On-prem · cloud privato · ibrido",
  "API REST estendibili",
  "Zero data egress",
  "Audit trail completo",
  "RAG agentico",
  "Self-hosted models",
];
