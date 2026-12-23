import { FeltPage } from "@/components/ui/FeltPage";
import { LegacyHashRedirect } from "@/components/home/LegacyHashRedirect";
import { Suspense } from "react";
import { AccountDeletedNotice } from "@/components/home/AccountDeletedNotice";
import { AnnouncementBanner } from "@/components/home/AnnouncementBanner";
import { SiteNav } from "@/components/home/SiteNav";
import { HomeHero } from "@/components/home/HomeHero";
import { FeaturesSection, HowToPlaySection, LeagueSection } from "@/components/home/BentoSection";
import { JourneySection } from "@/components/home/JourneySection";
import { GameModesSection } from "@/components/home/GameModesSection";
import { ClosingBand } from "@/components/home/ClosingBand";
import { SiteFooter } from "@/components/legal/SiteFooter";

import type { Metadata, Viewport } from "next";
import { pageMetadata } from "@/lib/seo/pageMetadata";

export const metadata: Metadata = pageMetadata("/");

export const viewport: Viewport = { themeColor: "#24104a" };

export default function Home() {
  return (
    <FeltPage>
      <LegacyHashRedirect />
      <AnnouncementBanner />
      <SiteNav />
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <main>
        <HomeHero />
        <GameModesSection />
        <JourneySection />
        <HowToPlaySection />
        <FeaturesSection />
        <LeagueSection />
        <ClosingBand />
      </main>
      <SiteFooter />
    </FeltPage>
  );
}
