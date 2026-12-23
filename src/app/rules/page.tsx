import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { SiteFooter } from "@/components/legal/SiteFooter";
import { RulesCard } from "@/components/ui/RulesCard";
import { RULES_CHAPTERS } from "@/lib/rulesChapters";
import SetupChapter from "@/components/rules/SetupChapter";
import CardTypesChapter from "@/components/rules/CardTypesChapter";
import SpecialCardsChapter from "@/components/rules/SpecialCardsChapter";
import BaseRulesChapter from "@/components/rules/BaseRulesChapter";
import VariantsChapter from "@/components/rules/VariantsChapter";
import PrisonRulesChapter from "@/components/rules/PrisonRulesChapter";
import QuickRefChapter from "@/components/rules/QuickRefChapter";
import RulesAnswers from "@/components/rules/RulesAnswers";
import RulesIntro from "@/components/rules/RulesIntro";
import RulesGlance from "@/components/rules/RulesGlance";
import PlayerCountSection from "@/components/rules/PlayerCountSection";
import RulesRelated from "@/components/rules/RulesRelated";
import { JsonLd } from "@/components/seo/JsonLd";
import { webPageGraph } from "@/lib/seo/jsonLd";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { pageByPath } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata("/rules");

export const viewport: Viewport = { themeColor: "#24104a" };

const RULES = pageByPath("/rules");
const RULES_LD = webPageGraph({
  path: RULES.path,
  name: RULES.title ?? "Shithead rules",
  description: RULES.description,
  dateModified: RULES.lastModified,
  crumbs: [
    { name: "Home", path: "/" },
    { name: "Rules", path: "/rules" },
  ],
});

export default function RulesPage() {
  return (
    <FeltPage>
      <JsonLd data={RULES_LD} />
      <SiteNav />

      <main>
        <div className="mx-auto max-w-5xl px-4 pb-6 pt-8">
          <h1 className="mb-3 font-ft-display text-[44px] leading-none text-ft-gold sm:text-[56px]">
            Shithead card game rules
          </h1>
          <p className="mb-6 text-[19px] font-bold">
            How to play, how to win, and how not to be the last one holding cards.
          </p>
          <RulesIntro />
          <p className="mb-8 text-[17px] font-bold">
            Learned them?{" "}
            <Link href="/practice" className="underline decoration-2 underline-offset-2 hover:text-ft-gold">
              Try a practice game
            </Link>{" "}
            with no sign-in, or{" "}
            <Link href="/journey" className="underline decoration-2 underline-offset-2 hover:text-ft-gold">
              test them in Story Mode
            </Link>
            : eleven levels against the bots (free account).
          </p>
          <nav aria-label="Rules chapters" className="flex flex-wrap gap-5 pb-6">
            {RULES_CHAPTERS.map((chapter, i) => (
              <RulesCard key={chapter.slug} chapter={chapter} index={i} />
            ))}
          </nav>
        </div>

        <RulesGlance />
        <RulesAnswers />
        <PlayerCountSection />
        <SetupChapter />
        <CardTypesChapter />
        <SpecialCardsChapter />
        <BaseRulesChapter />
        <VariantsChapter />
        <PrisonRulesChapter />
        <QuickRefChapter />
        <RulesRelated />
      </main>
      <SiteFooter />
    </FeltPage>
  );
}
