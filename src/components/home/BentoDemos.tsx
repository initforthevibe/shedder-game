import { AvatarRing } from "@/components/ui/AvatarRing";
import { Burst } from "@/components/ui/Burst";
import { PillButton } from "@/components/ui/PillButton";
import { PlayingCard } from "@/components/ui/PlayingCard";

const MASCOT = "/mascot/one-curl.webp";
const SHADOW = "shadow-[3px_3px_0_#1a1340]";
const LABEL = "mb-2 text-center text-[11px] font-extrabold uppercase tracking-[0.1em] opacity-65";

function Stack({ card, tilt }: { card: string; tilt?: boolean }) {
  return (
    <div className="relative h-[100px] w-[62px]">
      <div className="absolute left-0 top-3">
        <PlayingCard card="A♠" faceDown />
      </div>
      <div className={`absolute left-0 top-0 ${tilt ? "-rotate-3" : ""}`}>
        <PlayingCard card={card} />
      </div>
    </div>
  );
}

export function SetupDemo() {
  return (
    <div className="flex flex-col items-center gap-[34px]">
      <div>
        <div className={LABEL}>Blind + face-up</div>
        <div className="flex gap-3.5">
          <Stack card="K♠" tilt />
          <Stack card="10♦" tilt />
          <Stack card="2♣" tilt />
        </div>
      </div>
      <div>
        <div className={LABEL}>Your hand</div>
        <div className="flex">
          <div className="-mx-[9px] origin-[50%_160%] -rotate-[14deg]">
            <PlayingCard card="4♥" />
          </div>
          <div className="-mx-[9px] origin-[50%_160%]">
            <PlayingCard card="7♠" />
          </div>
          <div className="-mx-[9px] origin-[50%_160%] rotate-[14deg]">
            <PlayingCard card="J♦" />
          </div>
        </div>
      </div>
    </div>
  );
}

const ROW = `flex items-center gap-3 rounded-xl border-[3px] border-ft-ink px-3.5 py-2 text-[15px] font-extrabold ${SHADOW}`;

function Row({ rank, name, wins }: { rank: string; name: string; wins: string }) {
  return (
    <div className={`${ROW} bg-ft-cream text-ft-ink`}>
      <span className="w-[22px] font-ft-display text-[20px] font-normal">{rank}</span>
      {name}
      <em className="ml-auto not-italic opacity-70">{wins}</em>
    </div>
  );
}

export function LeagueDemo() {
  return (
    <div className="flex w-full flex-col gap-[9px] px-1.5">
      <Row rank="1" name="Sanne" wins="38 pts" />
      <Row rank="2" name="Daan" wins="31 pts" />
      <Row rank="3" name="Bram" wins="24 pts" />
      <div className={`${ROW} -rotate-[1.5deg] bg-ft-red text-white`}>
        <span className="w-[22px] text-[20px]">💩</span>
        Joost
        <em className="ml-auto not-italic">Shithead ×6</em>
      </div>
    </div>
  );
}

export function BurnDemo() {
  return (
    <div className="relative h-[130px] w-[150px]">
      <div className="absolute left-[44px] top-6 -rotate-[16deg]">
        <PlayingCard card="6♠" />
      </div>
      <div className="absolute left-[44px] top-6 rotate-[9deg]">
        <PlayingCard card="9♥" />
      </div>
      <div className="absolute left-[44px] top-6 -rotate-3">
        <PlayingCard card="10♣" />
      </div>
      <span aria-hidden className="absolute -top-3 left-24 rotate-12 text-[54px]">
        🔥
      </span>
      <Burst className="left-[-34px] top-[60px] h-[84px]! w-[84px]! text-[15px]!">Burn!</Burst>
    </div>
  );
}

const BUBBLE = `max-w-[78%] rounded-[18px] border-[3px] border-ft-ink px-[15px] py-2.5 text-[16px] font-bold ${SHADOW}`;

export function ChatDemo() {
  return (
    <div className="flex w-full flex-col gap-3 px-2">
      <div className={`${BUBBLE} self-start bg-ft-cream text-ft-ink`}>who plays a 3 on that??</div>
      <div className={`${BUBBLE} self-end bg-ft-gold text-ft-ink`}>eat it 😂</div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/emotes/laughing.jpg"
        alt=""
        loading="lazy"
        className={`h-24 w-24 self-start rounded-[14px] border-[3px] border-ft-ink object-cover ${SHADOW}`}
      />
      <div className="-rotate-[4deg] self-center rounded-full border-[3px] border-ft-ink bg-ft-red px-5 py-2 font-ft-display text-[30px] text-white shadow-[4px_4px_0_#1a1340]">
        Shithead!
      </div>
    </div>
  );
}

const CAST = [
  { key: "gorilla", bg: "#3f9a98", tilt: "-rotate-6" },
  { key: "marnie", bg: "#ff8fc0", tilt: "rotate-6" },
  { key: "frog", bg: "#f9c22e", tilt: "-rotate-3" },
  { key: "granny", bg: "#466ee0", tilt: "rotate-3" },
  { key: "punk", bg: "#ff8fc0", tilt: "-rotate-6" },
  { key: "tweaker", bg: "#3f9a98", tilt: "rotate-6" },
] as const;

export function CastDemo() {
  return (
    <div className="grid grid-cols-3 justify-items-center gap-x-3 gap-y-2">
      {CAST.map((c) => (
        <AvatarRing key={c.key} src={`/avatars/${c.key}.webp`} alt="" size={68} bg={c.bg} className={c.tilt} lazy />
      ))}
    </div>
  );
}

export function SoundDemo() {
  return (
    <div className="flex w-full items-center gap-[18px] px-1.5 pb-[18px]">
      <span
        aria-hidden
        className="relative h-10 w-[76px] flex-none rounded-full border-[3px] border-ft-ink bg-ft-teal shadow-[0_4px_0_#1a1340]"
      >
        <span className="absolute right-[3px] top-[3px] h-7 w-7 rounded-full border-[3px] border-ft-ink bg-ft-face" />
      </span>
      <div>
        <div className="text-[18px] font-extrabold">Sound effects</div>
        <div className="text-[14px] opacity-75">Slams, horns and a sad trombone</div>
      </div>
      <div aria-hidden className="ml-auto flex h-11 items-center gap-1 opacity-50">
        <i className="h-[18px] w-1.5 rounded-[3px] bg-current" />
        <i className="h-[38px] w-1.5 rounded-[3px] bg-current" />
        <i className="h-[26px] w-1.5 rounded-[3px] bg-current" />
        <i className="h-11 w-1.5 rounded-[3px] bg-current" />
        <i className="h-[22px] w-1.5 rounded-[3px] bg-current" />
      </div>
    </div>
  );
}

/** One figure in the solo-mode row: the picture with its name centred underneath. */
function Bot({ name, src, bg, size = 56 }: { name: string; src: string; bg: string; size?: number }) {
  return (
    <div className="flex w-[72px] flex-col items-center gap-2 text-center text-[13px] font-extrabold leading-tight">
      <AvatarRing src={src} alt="" size={size} bg={bg} lazy />
      {/* Fixed width: a two-word name wraps under its picture, so all four stay in one row. */}
      <span>{name}</span>
    </div>
  );
}

export function BotsDemo() {
  return (
    <div className="flex flex-col items-center gap-[22px]">
      <div aria-hidden="true" className="flex flex-wrap items-start justify-center gap-x-2.5 gap-y-3">
        <Bot name="Barnacle Bill" src="/avatars/sailor.webp" bg="#3f9a98" />
        <Bot name="You" src={MASCOT} bg="#ff8fc0" size={66} />
        <Bot name="Gobble Gobble" src="/avatars/chicken.webp" bg="#f9c22e" />
        <Bot name="Real Bird" src="/avatars/dove.webp" bg="#466ee0" />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <PillButton size="sm" href="/practice">
          Deal me in
        </PillButton>
        <PillButton size="sm" variant="secondary" href="/journey">
          Story Mode
        </PillButton>
      </div>
    </div>
  );
}

/** How to play, step 2: the pile shows a 6, you put two 9s on it (not a 7: the 7 is the one card you play lower on). */
export function PlayHigherDemo() {
  return (
    <div className="flex items-center gap-5">
      <div>
        <div className={LABEL}>The pile</div>
        <div className="relative h-[100px] w-[62px]">
          <div className="absolute left-0 top-2 -rotate-6">
            <PlayingCard card="4♣" />
          </div>
          <div className="absolute left-0 top-0 rotate-3">
            <PlayingCard card="6♥" />
          </div>
        </div>
      </div>
      <span aria-hidden className="font-ft-display text-[40px] leading-none">→</span>
      <div>
        <div className={LABEL}>You play</div>
        <div className="flex">
          <div className="-mr-6 -rotate-6">
            <PlayingCard card="9♠" />
          </div>
          <div className="rotate-6">
            <PlayingCard card="9♦" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** How to play, step 4: the last one holding cards wears the ribbon. */
export function LastOneDemo() {
  return (
    <div className="flex flex-col items-center gap-3">
      <AvatarRing src={MASCOT} alt="" size={92} bg="#3f9a98" lazy />
      <div className="-rotate-[4deg] rounded-full border-[3px] border-ft-ink bg-ft-red px-5 py-1.5 font-ft-display text-[26px] text-white shadow-[4px_4px_0_#1a1340]">
        Shithead!
      </div>
    </div>
  );
}

/** The cast as one row of faces (a short tile). */
export function CastRowDemo() {
  return (
    <div className="flex items-center justify-center pb-[18px]">
      {CAST.map((c) => (
        <AvatarRing key={c.key} src={`/avatars/${c.key}.webp`} alt="" size={50} bg={c.bg} className={`-mx-1 ${c.tilt}`} lazy />
      ))}
    </div>
  );
}

const CHIP = `rounded-full border-[3px] border-ft-ink px-3.5 py-1.5 text-[15px] font-extrabold ${SHADOW}`;

/** Custom rulesets: a few of your own house rules as chips. */
export function CustomRulesDemo() {
  return (
    <div className="flex max-w-[260px] flex-wrap justify-center gap-2.5">
      <span className={`${CHIP} -rotate-2 bg-ft-cream text-ft-ink`}>Mirror on the 3</span>
      <span className={`${CHIP} rotate-2 bg-ft-gold text-ft-ink`}>Burn on the Jack</span>
      <span className={`${CHIP} -rotate-1 bg-ft-pink text-ft-ink`}>4 jokers</span>
      <span className={`${CHIP} rotate-3 bg-ft-red text-white`}>No reverse</span>
    </div>
  );
}

const POINTS = [
  { place: "1st", points: "4", tone: "bg-ft-gold text-ft-ink" },
  { place: "2nd", points: "2", tone: "bg-ft-cream text-ft-ink" },
  { place: "3rd", points: "1", tone: "bg-ft-cream text-ft-ink" },
  { place: "Last", points: "0", tone: "bg-ft-red text-white" },
] as const;

/** Leagues: points per finishing place. */
export function PointsDemo() {
  return (
    <div className="grid w-full grid-cols-4 gap-2 px-1">
      {POINTS.map((p) => (
        <div key={p.place} className={`flex flex-col items-center rounded-xl border-[3px] border-ft-ink py-2 ${p.tone} ${SHADOW}`}>
          <span className="font-ft-display text-[30px] leading-none">{p.points}</span>
          <span className="text-[12px] font-extrabold uppercase tracking-[0.06em]">{p.place}</span>
        </div>
      ))}
    </div>
  );
}

/** Leagues: who can join. */
export function VisibilityDemo() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5 pb-[18px]">
      <span className={`${CHIP} -rotate-2 bg-ft-cream text-ft-ink`}>Invite-only</span>
      <span className={`${CHIP} rotate-2 bg-ft-teal text-ft-ink`}>Public</span>
    </div>
  );
}

/** Leagues: the league's ruleset, picked once, by name. */
export function LeagueRulesDemo() {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <span className={`${CHIP} -rotate-2 bg-ft-cream text-ft-ink`}>Standard</span>
      <span className={`${CHIP} rotate-1 bg-ft-gold text-ft-ink`}>Advanced</span>
      <span className={`${CHIP} -rotate-1 bg-ft-red text-white`}>Friday chaos</span>
    </div>
  );
}
