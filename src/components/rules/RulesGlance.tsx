import Link from "next/link";
import { GLANCE_ROWS, glancePresets } from "../../../content/rulesGlance";

const cell = "border-b-2 border-ft-ink/60 px-3 py-2.5 align-top";
const head = "border-b-[3px] border-ft-ink px-3 py-2.5 text-left font-ft-display text-[17px] text-ft-gold";

/** "Rules at a glance": a skimmable summary above the chapters. Special cards are read from the engine presets. */
export default function RulesGlance() {
  const presets = glancePresets();
  return (
    <section id="at-a-glance" aria-labelledby="at-a-glance-title" className="mx-auto max-w-5xl scroll-mt-6 px-4 pb-10 pt-2">
      <h2 id="at-a-glance-title" className="mb-6 font-ft-display text-[40px] leading-none text-ft-gold">
        Shithead rules at a glance
      </h2>
      <div className="mb-8 overflow-x-auto rounded-2xl border-[3px] border-ft-ink bg-ft-panel/70">
        <table className="w-full border-collapse font-ft-body text-[16px] text-ft-text">
          <caption className="sr-only">The rules of Shithead in short</caption>
          <thead>
            <tr>
              <th scope="col" className={head}>Rule</th>
              <th scope="col" className={head}>In short</th>
            </tr>
          </thead>
          <tbody>
            {GLANCE_ROWS.map((row) => (
              <tr key={row.term}>
                <th scope="row" className={`${cell} text-left font-bold sm:whitespace-nowrap`}>{row.term}</th>
                <td className={cell}>{row.body}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mb-3 font-ft-display text-[28px] leading-none text-ft-gold">Special cards at a glance</h3>
      <p className="mb-5 max-w-2xl font-ft-body text-[17px] leading-relaxed text-ft-text">
        Standard is the classic four special cards. Advanced adds the 8, Queen, Ace and two Jokers. Every card is
        explained under{" "}
        <a href="#special-cards" className="underline">
          Special cards
        </a>
        , and the other rule sets are on the{" "}
        <Link href="/variants" className="underline">
          variants page
        </Link>
        .
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        {presets.map((preset) => (
          <div key={preset.label} className="overflow-x-auto rounded-2xl border-[3px] border-ft-ink bg-ft-panel/70">
            <table className="w-full border-collapse font-ft-body text-[16px] text-ft-text">
              <caption className="px-3 pb-1 pt-3 text-left font-ft-display text-[22px] text-ft-gold">
                {preset.label} special cards
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={head}>Card</th>
                  <th scope="col" className={head}>Name</th>
                  <th scope="col" className={head}>What it does</th>
                </tr>
              </thead>
              <tbody>
                {preset.cards.map((c) => (
                  <tr key={c.rank}>
                    <th scope="row" className={`${cell} text-left font-bold`}>{c.rank}</th>
                    <td className={cell}>{c.name}</td>
                    <td className={cell}>{c.effect}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  );
}
