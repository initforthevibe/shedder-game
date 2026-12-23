import Link from "next/link";
import { FeltPage } from "@/components/ui/FeltPage";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { SiteNav } from "@/components/home/SiteNav";
import { avatarUrl } from "@/lib/avatars";
import { VISIBILITY_LABEL, type LeagueVisibility } from "@/lib/leagues/privacy";
import { rulesetChips, type RulesetSummary } from "@/lib/leagues/view";

/** Cream sticker card used by every league screen (same shape as the account and sign-in cards). */
export const CARD_CLASS =
  "rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-5 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-6";

/** Keyboard focus ring for links and buttons on the dark felt. */
export const FELT_FOCUS =
  "focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ft-gold";

type ChipTone = "cream" | "gold" | "face" | "teal" | "blue" | "ink";

const CHIP_TONE: Record<ChipTone, string> = {
  cream: "bg-ft-cream text-ft-ink",
  gold: "bg-ft-gold text-ft-ink",
  face: "bg-ft-face text-ft-ink",
  teal: "bg-ft-teal text-ft-ink",
  blue: "bg-ft-blue text-white",
  ink: "bg-ft-ink text-ft-text",
};

/** Small round label: rules, timer, visibility, role, member count. */
export function Chip({ tone = "face", children }: { tone?: ChipTone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border-2 border-ft-ink px-2.5 py-0.5 font-ft-body text-[13px] font-bold leading-tight ${CHIP_TONE[tone]}`}
    >
      {children}
    </span>
  );
}

/** The ruleset as chips. The deck count is never shown. */
export function RulesetChips({ ruleset }: { ruleset: RulesetSummary }) {
  const [rules, timer, level] = rulesetChips(ruleset);
  return (
    <>
      <Chip tone="gold">{rules}</Chip>
      {level && <Chip tone="teal">{level}</Chip>}
      <Chip>{timer}</Chip>
    </>
  );
}

const VISIBILITY_TONE: Record<LeagueVisibility, ChipTone> = { invite_only: "ink", request: "gold", public: "blue" };

export function VisibilityChip({ visibility }: { visibility: LeagueVisibility }) {
  return <Chip tone={VISIBILITY_TONE[visibility]}>{VISIBILITY_LABEL[visibility]}</Chip>;
}

/** A player's picture in the felt ring; legacy symbols fall back to a gold disc with the symbol. */
export function PlayerAvatar({ value, size }: { value: string | null | undefined; size: number }) {
  const url = avatarUrl(value ?? "");
  if (url) return <AvatarRing src={url} alt="" size={size} />;
  return (
    <span
      aria-hidden="true"
      className="inline-grid flex-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold shadow-[3px_3px_0_#1a1340]"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5) }}
    >
      {value || "♠"}
    </span>
  );
}

/** Fixed, friendly error line. Pass the message from `leagueErrorMessage`, never server text. */
export function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-[14px] border-[3px] border-ft-ink bg-ft-red px-4 py-3 font-ft-body text-[16px] font-bold text-white"
    >
      {children}
    </div>
  );
}

/** Empty state on a cream card. */
export function EmptyCard({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className={`${CARD_CLASS} text-center sm:p-10`}>
      <p className="font-ft-display text-[26px] leading-tight">{title}</p>
      {children && (
        <p className="mx-auto mt-2 max-w-[34ch] font-ft-body text-[17px] font-medium leading-snug text-ft-ink/75">
          {children}
        </p>
      )}
    </div>
  );
}

/** Pulsing placeholder blocks while a list loads. */
export function SkeletonBlocks({
  count,
  className,
  wrapperClassName,
}: {
  count: number;
  /** Classes for each block (height, radius). */
  className: string;
  /** Classes for the `role="status"` wrapper, which is the blocks' parent: put grid or gap classes here. */
  wrapperClassName?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={wrapperClassName}>
      <span className="sr-only">Loading</span>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className={`rounded-[24px] border-[3px] border-ft-ink bg-ft-panel opacity-70 motion-safe:animate-pulse ${className}`}
        />
      ))}
    </div>
  );
}

export function SectionHeading({
  children,
  id,
  focusable,
}: {
  children: React.ReactNode;
  id?: string;
  /** Lets code move focus here (tabIndex -1), e.g. after a retry button disappears. */
  focusable?: boolean;
}) {
  return (
    <h2
      id={id}
      tabIndex={focusable ? -1 : undefined}
      className="font-ft-display text-[28px] font-normal leading-none text-ft-gold outline-none"
    >
      {children}
    </h2>
  );
}

/** Page title and one line of context, on the felt. */
export function PageHeading({ title, lede }: { title: string; lede?: string }) {
  return (
    <div className="mb-8">
      <h1 className="font-ft-display text-[40px] font-normal leading-none text-ft-gold sm:text-[52px]">
        {title}
      </h1>
      {lede && (
        <p className="mt-3 max-w-[52ch] font-ft-body text-[18px] font-medium leading-snug text-ft-text/85">
          {lede}
        </p>
      )}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`mb-3 inline-flex min-h-[44px] items-center font-ft-body text-[16px] font-bold text-ft-text underline underline-offset-4 hover:text-ft-gold ${FELT_FOCUS}`}
    >
      {children}
    </Link>
  );
}

/** Felt page, site bar and a centred column. Every real league page renders inside this. */
export function LeaguesFrame({
  back,
  width = "wide",
  children,
}: {
  back?: { href: string; label: string };
  width?: "wide" | "narrow";
  children: React.ReactNode;
}) {
  return (
    <FeltPage>
      <SiteNav />
      <main
        className={`mx-auto w-full px-4 pb-16 pt-2 ${width === "narrow" ? "max-w-[44rem]" : "max-w-[1100px]"} min-[900px]:px-[34px]`}
      >
        {back && <BackLink href={back.href}>{back.label}</BackLink>}
        {children}
      </main>
    </FeltPage>
  );
}
