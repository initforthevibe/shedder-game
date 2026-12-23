import Link from "next/link";
import { CONTACT_EMAIL } from "../../../content/legal";

const FOOT_LINK = "text-ft-text no-underline hover:text-ft-gold hover:underline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ft-gold";

/**
 * The footer's site map (DEV-1238): every public page is one tap from the bottom of any felt page,
 * including the ones the nav leaves out (variants, the ruleset marketplace).
 */
const COLUMNS = [
  {
    title: "Play",
    links: [
      { label: "Story Mode", href: "/journey" },
      { label: "Play with friends", href: "/play" },
      { label: "Practice", href: "/practice" },
      { label: "Leagues", href: "/leagues" },
    ],
  },
  {
    title: "Learn",
    links: [
      { label: "Rules", href: "/rules" },
      { label: "Variants", href: "/variants" },
      { label: "Rulesets", href: "/rulesets" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
] as const;

/** Footer of the public felt pages: the site map, the tagline and the contact address. */
export function SiteFooter() {
  return (
    <footer className="px-4 pb-10 pt-8 text-[16px] font-semibold">
      <nav aria-label="Site" className="mx-auto grid max-w-[640px] grid-cols-3 gap-6 text-[15px]">
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 className="mb-2 font-ft-display text-[18px] font-normal text-ft-gold">{col.title}</h2>
            <ul className="m-0 list-none space-y-1.5 p-0">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={FOOT_LINK}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <p className="mt-8 text-center text-[15px]">
        <a href={`mailto:${CONTACT_EMAIL}`} className={FOOT_LINK}>
          {CONTACT_EMAIL}
        </a>
      </p>
      <p className="mt-2 text-center opacity-75">Don&apos;t be the Shithead ♠♥♦♣</p>
    </footer>
  );
}
