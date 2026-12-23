import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { SiteFooter } from "@/components/legal/SiteFooter";
import { PRISON_RULES, STEALING_RULE } from "../../../content/rules";
import {
  ADVANCED_SUMMARY,
  FAQS,
  HOUSE_RULES,
  INTRO,
  JOKER_COUNTS,
  STANDARD_SUMMARY,
  powerRows,
} from "../../../content/variants";

export const metadata: Metadata = pageMetadata("/variants");

export const viewport: Viewport = { themeColor: "#24104a" };

const cell = "border-b-2 border-ft-ink/60 px-3 py-2.5 align-top";
const head = "border-b-[3px] border-ft-ink px-3 py-2.5 text-left font-ft-display text-[17px] text-ft-gold";
const h2 = "mb-3 font-ft-display text-[34px] leading-none text-ft-gold";
const p = "mb-4 max-w-2xl font-ft-body text-[17px] leading-relaxed text-ft-text";

function Table({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <div className="mb-8 overflow-x-auto rounded-2xl border-[3px] border-ft-ink bg-ft-panel/70">
      <table className="w-full border-collapse font-ft-body text-[16px] text-ft-text">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export default function VariantsPage() {
  const rows = powerRows();
  const houseRules = HOUSE_RULES;
  const tableOnly = PRISON_RULES.filter((r) => !r.digital);

  return (
    <FeltPage>
      <SiteNav />
      <main className="mx-auto max-w-5xl px-4 pb-10 pt-8">
        <h1 className="mb-5 font-ft-display text-[48px] leading-none text-ft-gold sm:text-[56px]">
          Shithead variants and house rules
        </h1>
        <p className={`${p} text-[19px] font-semibold`}>{INTRO}</p>
        <p className={p}>
          New to the game? Start with <Link href="/rules" className="underline">the full rules</Link>, or{" "}
          <Link href="/practice" className="underline">try a practice game against bots</Link> with no sign-in.
        </p>

        <section aria-labelledby="presets" className="py-8">
          <h2 id="presets" className={h2}>Standard and Advanced: the two common rule sets</h2>
          <p className={p}>
            Standard is the classic four special cards. Advanced is a ruleset you load from the marketplace: it
            adds the cards that make a table lively, skips, reverses, nominations and jokers. Both are played
            with one deck.
          </p>
          <Table caption="Standard and Advanced Shithead compared">
            <thead>
              <tr>
                <th scope="col" className={head}>Setting</th>
                <th scope="col" className={head}>Standard</th>
                <th scope="col" className={head}>Advanced</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className={`${cell} text-left font-bold`}>Special cards</th>
                <td className={cell}>2, 5, 7, 10</td>
                <td className={cell}>2, 5, 7, 8, 10, Q, A</td>
              </tr>
              <tr>
                <th scope="row" className={`${cell} text-left font-bold`}>Jokers</th>
                <td className={cell}>{STANDARD_SUMMARY.jokers}</td>
                <td className={cell}>{ADVANCED_SUMMARY.jokers}</td>
              </tr>
            </tbody>
          </Table>
          <p className={p}>
            Stealing is a house rule: switch it on for any table. It starts off; loading Advanced from the marketplace switches it on. {STEALING_RULE.body}
          </p>
        </section>

        <section aria-labelledby="powers" className="py-8">
          <h2 id="powers" className={h2}>What each special card does</h2>
          <p className={p}>
            Seven powers exist. A power lives on a rank, and no rank carries more than one. The table shows where
            each one sits in Standard and Advanced.
          </p>
          <Table caption="The seven Shithead card powers and which rank carries each">
            <thead>
              <tr>
                <th scope="col" className={head}>Power</th>
                <th scope="col" className={head}>What it does</th>
                <th scope="col" className={head}>Standard</th>
                <th scope="col" className={head}>Advanced</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.power}>
                  <th scope="row" className={`${cell} text-left font-bold`}>{row.name}</th>
                  <td className={cell}>{row.does}</td>
                  <td className={cell}>{row.standard ?? "Not used"}</td>
                  <td className={cell}>{row.advanced ?? "Not used"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className={p}>
            Jokers are separate: a joker makes the next player eat the pile unless they counter with a joker of
            their own, and counters can chain. The full wording of every card is in{" "}
            <Link href="/rules#special-cards" className="underline">the rules</Link>.
          </p>
        </section>

        <section aria-labelledby="custom" className="py-8">
          <h2 id="custom" className={h2}>Custom rules: build your own variant</h2>
          <p className={p}>
            Most home games are a custom mix, so the online game lets you build one. In a custom ruleset you put
            each of the seven powers on any rank you like, or switch it off. You also choose the joker count (
            {JOKER_COUNTS.join(", ")}) and whether Stealing is on. Plain cards compare by value, with the 2 lowest and the ace highest.
          </p>
          <p className={p}>
            Save a ruleset, use it for a private room or a league so everyone plays by it, or publish it to the{" "}
            <Link href="/rulesets" className="underline">ruleset marketplace</Link> where other players can copy it.
          </p>
        </section>

        <section aria-labelledby="house" className="py-8">
          <h2 id="house" className={h2}>House rules you can switch on</h2>
          <p className={p}>
            House rules change how a table plays without changing which card has which power. Each of these is a
            switch in the online game, and the table level below is set per room.
          </p>
          <dl className="mb-6 grid gap-4 sm:grid-cols-2">
            {houseRules.map((rule) => (
              <div key={rule.title} className="rounded-2xl border-[3px] border-ft-ink bg-ft-panel/70 p-4">
                <dt className="mb-1 font-ft-display text-[20px] text-ft-gold">{rule.title}</dt>
                <dd className="font-ft-body text-[16px] leading-snug text-ft-text">{rule.body}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mb-2 font-ft-display text-[24px] text-ft-gold">Beginner and Expert tables</h3>
          <p className={p}>
            Every table is Beginner or Expert. On a Beginner table, cards you cannot legally play are greyed out.
            On an Expert table any card can be played, and a card that cannot beat the pile makes you pick up the
            whole pile.
          </p>
          <h3 className="mb-2 font-ft-display text-[24px] text-ft-gold">Table-only rules</h3>
          <p className={p}>These are fun around a real table but cannot be enforced by an app:</p>
          <ul className="mb-4 list-disc pl-6 font-ft-body text-[17px] text-ft-text">
            {tableOnly.map((rule) => (
              <li key={rule.title} className="mb-1">
                <strong>{rule.title}.</strong> {rule.body}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="faq" className="py-8">
          <h2 id="faq" className={h2}>Common questions</h2>
          {FAQS.map((faq) => (
            <div key={faq.q} className="mb-5">
              <h3 className="mb-1 font-ft-display text-[22px] text-ft-gold">{faq.q}</h3>
              <p className={p}>{faq.a}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="play" className="py-8">
          <h2 id="play" className={h2}>Play these rules online</h2>
          <p className={p}>
            Pick Standard, add special cards in Custom, or load Advanced from the marketplace when you{" "}
            <Link href="/play" className="underline">create a private room</Link>, or{" "}
            <Link href="/practice" className="underline">play a free practice game</Link> against bots first.
          </p>
        </section>
      </main>
      <SiteFooter />
    </FeltPage>
  );
}
