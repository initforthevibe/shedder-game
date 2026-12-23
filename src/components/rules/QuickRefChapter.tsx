import { QUICK_REF } from "../../../content/rules";
import { ChapterShell } from "./ChapterShell";

export default function QuickRefChapter() {
  return (
    <ChapterShell slug="quick-ref">
      <div className="overflow-x-auto rounded-[24px] border-[3px] border-ft-ink bg-ft-cream text-ft-ink shadow-[5px_6px_0_#0d0624]">
        <table className="w-full min-w-[560px] text-left">
          <thead>
            <tr className="border-b-[3px] border-ft-ink font-ft-display text-[16px]">
              <th className="px-4 py-3 font-normal">Card</th>
              <th className="px-4 py-3 font-normal">Name</th>
              <th className="px-4 py-3 font-normal">Effect</th>
              <th className="hidden px-4 py-3 font-normal sm:table-cell">Plays on</th>
              <th className="px-4 py-3 font-normal">Variant</th>
            </tr>
          </thead>
          <tbody className="font-ft-body text-[16px]">
            {QUICK_REF.map((row) => (
              <tr key={`${row.card}-${row.name}`} className="border-b border-ft-ink/25 last:border-b-0">
                <td className="px-4 py-3 font-ft-display text-[18px]">{row.card}</td>
                <td className="whitespace-nowrap px-4 py-3 font-bold">{row.name}</td>
                <td className="px-4 py-3 leading-snug">{row.effect}</td>
                <td className="hidden whitespace-nowrap px-4 py-3 sm:table-cell">{row.playsOn}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  {row.variant === "core" && (
                    <span className="inline-block rounded-md border-2 border-ft-ink bg-ft-gold px-1.5 font-ft-display text-[12px]">
                      CORE
                    </span>
                  )}
                  {row.variant === "sa" && (
                    <span className="inline-block rounded-md border-2 border-ft-ink px-1.5 font-ft-display text-[12px]">
                      SA
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChapterShell>
  );
}
