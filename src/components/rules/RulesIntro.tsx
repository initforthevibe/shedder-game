import { NAMES_LINE, RULES_LEAD, RULES_STEPS } from "../../../content/rulesGlance";

/** The direct answer under the H1, the three-step gist and the names line (server-rendered, easy to quote). */
export default function RulesIntro() {
  return (
    <div className="mb-8 max-w-3xl">
      <p className="mb-5 font-ft-body text-[19px] font-semibold leading-snug text-ft-text">{RULES_LEAD}</p>
      <ol className="mb-5 grid gap-3 font-ft-body text-[17px] leading-snug sm:grid-cols-3">
        {RULES_STEPS.map((step, i) => (
          <li key={step.title} className="rounded-2xl border-[3px] border-ft-ink bg-ft-panel/70 px-4 py-3">
            <p className="mb-1 font-ft-display text-[20px] leading-tight text-ft-gold">
              {i + 1}. {step.title}
            </p>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
      <p className="font-ft-body text-[16px] text-ft-text opacity-90">{NAMES_LINE}</p>
    </div>
  );
}
