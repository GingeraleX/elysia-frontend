"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "@/lib/i18n/use-locale";
import { useTheme } from "~/components/theme/theme-context";
import { public_path } from "~/components/host";
import { resolveBrandName } from "@/domain/config/brand";
import { EnviriaBackdrop } from "~/components/landing/enviria-backdrop";
import { BlobEntity } from "~/components/landing/blob-entity";
import { Bento } from "~/components/landing/bento";
import { Cta } from "~/components/landing/cta";
import { Footer } from "~/components/landing/footer";
import { Hero } from "~/components/landing/hero";
import { Manifesto } from "~/components/landing/manifesto";
import { Marquee } from "~/components/landing/marquee";
import { Nav } from "~/components/landing/nav";
import { UseCases } from "~/components/landing/use-cases";

/**
 * Cinematic editorial landing — the 3D entity is the narrative.
 * It travels a scroll-driven story arc across the sections:
 * arrival → glide → swell → observe → swing → return → depart.
 * Fully localised + white-label aware.
 *
 * This file is the composition only: every section is its own module under
 * app/components/landing, so the narrative order can be read in one screen and
 * a section can change without touching the entity's choreography.
 */
export default function LandingPage() {
  const router = useRouter();
  const { hrefForApp } = useLocale();
  const { theme } = useTheme();
  const wl = theme.whiteLabel;
  const brandName = resolveBrandName(wl);
  const logoUrl = wl.logoUrl || `${public_path}logo.svg`;

  /* Sign-in is a different document now — the workspace at "/app", addressed
     with ?page=login — instead of a view swapped inside this one. The landing
     page therefore mounts none of the app's providers, and the two trees stay
     separate the way their URLs are. */
  const goLogin = () => router.push(hrefForApp("login"));

  return (
    <div
      className="relative min-h-screen w-full bg-background text-primary overflow-x-hidden"
      style={{
        // The browser's own scroll anchoring rewrites scrollTop to keep content
        // steady when layout above the viewport changes size. On a page whose
        // whole animation is driven by scrollTop, that is a phantom scroll: the
        // entity leaps several hundred px without the wheel moving. Anything
        // that resizes is already reserved (see OracleChat's placeholder thread),
        // and this closes off the rest.
        overflowAnchor: "none",
      }}
    >
      {/* ───── Ambient backdrop (no orbs — the entity is the only blob) ───── */}
      <EnviriaBackdrop />

      {/* ───── The entity: one 3D blob, travelling the story arc ───── */}
      <BlobEntity />

      {/* NO z-index on this wrapper on purpose. A z-index would make it a
          stacking context and trap EVERY section inside one layer — then no
          block could ever pick its own side of the blob. Flattened, each
          section and each depth-classed block (.blob-behind / .blob-front in
          globals.css) competes directly with the fixed blob stage in the root
          stacking context. Depth is STATIC — the stage never changes z-index
          at runtime. The ladder: backdrop 0 < .blob-behind 10 < blob stage 20
          < .blob-front and always-front sections (hero/marquee/footer) 30 <
          platform/CTA 50 < nav 55 < veil 60. */}
      <div className="relative flex min-h-screen flex-col">
        <Nav brandName={brandName} logoUrl={logoUrl} onLogin={goLogin} />

        <Hero brandName={brandName} logoUrl={logoUrl} onLogin={goLogin} />

        <Marquee />

        <Manifesto />

        <Bento />

        <UseCases />

        <Cta onLogin={goLogin} brandName={brandName} />

        <Footer brandName={brandName} logoUrl={logoUrl} />
      </div>
    </div>
  );
}
