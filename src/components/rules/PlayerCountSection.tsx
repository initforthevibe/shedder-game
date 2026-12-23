import { PLAYER_COUNT_INTRO, PLAYER_COUNT_NOTES, playerCountRows } from "../../../content/rulesGlance";

const cell = "border-b-2 border-ft-ink/60 px-3 py-2.5 align-top";
const head = "border-b-[3px] border-ft-ink px-3 py-2.5 text-left font-ft-display text-[17px] text-ft-gold";

/** How the game works with 2, 3 and 4 players. The numbers come from the real deck and deal. */
export default function PlayerCountSection() {
  const rows = playerCountRows();
  return (
    <section id="player-count" aria-labelledby="player-count-title" className="mx-auto max-w-5xl scroll-mt-6 px-4 pb-10 pt-2">
      <h2 id="player-count-title" className="mb-3 font-ft-display text-[40px] leading-none text-ft-gold">
        Shithead with 2, 3 or 4 players
      </h2>
      <p className="mb-6 max-w-2xl font-ft-body text-[17px] leading-relaxed text-ft-text">{PLAYER_COUNT_INTRO}</p>
      <div className="mb-6 overflow-x-auto rounded-2xl border-[3px] border-ft-ink bg-ft-panel/70">
        <table className="w-full border-collapse font-ft-body text-[16px] text-ft-text">
          <caption className="sr-only">Cards dealt and left in the draw pile at 2, 3 and 4 players</caption>
          <thead>
            <tr>
              <th scope="col" className={head}>Players</th>
              <th scope="col" className={head}>Cards dealt</th>
              <th scope="col" className={head}>Draw pile (Standard)</th>
              <th scope="col" className={head}>Draw pile (Advanced)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.players}>
                <th scope="row" className={`${cell} text-left font-bold`}>{r.players}</th>
                <td className={cell}>{r.dealt} (9 each)</td>
                <td className={cell}>{r.drawPileStandard}</td>
                <td className={cell}>{r.drawPileAdvanced}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="max-w-2xl list-disc space-y-2 pl-6 font-ft-body text-[17px] leading-snug text-ft-text">
        {PLAYER_COUNT_NOTES.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </section>
  );
}
