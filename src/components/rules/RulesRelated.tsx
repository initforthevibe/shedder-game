import Link from "next/link";
import { RULES_CHAPTERS } from "@/lib/rulesChapters";
import { RULES_RELATED } from "../../../content/rulesGlance";

/** Related pages and the chapter anchors, at the bottom of /rules. */
export default function RulesRelated() {
  return (
    <section id="related" aria-labelledby="related-title" className="mx-auto max-w-5xl scroll-mt-6 px-4 pb-12 pt-6">
      <h2 id="related-title" className="mb-5 font-ft-display text-[40px] leading-none text-ft-gold">
        Related
      </h2>
      <ul className="mb-6 grid gap-3 font-ft-body text-[17px] leading-snug sm:grid-cols-2">
        {RULES_RELATED.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="font-bold underline decoration-2 underline-offset-2 hover:text-ft-gold">
              {r.label}
            </Link>
            <span>: {r.body}</span>
          </li>
        ))}
      </ul>
      <p className="font-ft-body text-[16px]">
        Jump to a chapter:{" "}
        {RULES_CHAPTERS.map((c, i) => (
          <span key={c.slug}>
            {i > 0 && ", "}
            <a href={`#${c.slug}`} className="underline underline-offset-2 hover:text-ft-gold">
              {c.title}
            </a>
          </span>
        ))}
        .
      </p>
    </section>
  );
}
