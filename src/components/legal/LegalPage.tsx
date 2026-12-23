import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { SiteFooter } from "@/components/legal/SiteFooter";
import { splitContact } from "@/lib/legal/linkify";
import { CONTACT_EMAIL, type LegalDoc } from "../../../content/legal";

const LINK = "font-bold underline underline-offset-4 hover:text-ft-blue focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ft-blue";

function Text({ text }: { text: string }) {
  return (
    <>
      {splitContact(text).map((part, i) =>
        part.kind === "email" ? (
          <a key={i} href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

/** A legal page (privacy, terms) on a cream felt card, rendered from typed content. */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <FeltPage>
      <SiteNav />
      <main className="px-4 pb-10 pt-4">
        <article className="mx-auto max-w-[44rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-10">
          <p className="mb-2 font-ft-body text-[14px] font-bold uppercase tracking-[0.08em] text-ft-ink/60">
            Last updated {doc.updated}
          </p>
          <h1 className="font-ft-display text-[44px] font-normal leading-none sm:text-[56px]">{doc.title}</h1>
          <p className="mt-4 font-ft-body text-[18px] font-medium leading-snug">{doc.lede}</p>
          {doc.sections.map((section) => (
            <section key={section.heading} className="mt-8">
              <h2 className="mb-2 font-ft-display text-[28px] font-normal leading-tight">{section.heading}</h2>
              {section.paragraphs?.map((p) => (
                <p key={p} className="mb-3 font-ft-body text-[17px] leading-snug">
                  <Text text={p} />
                </p>
              ))}
              {section.items && (
                <ul className="list-disc space-y-2 pl-6 font-ft-body text-[17px] leading-snug marker:text-ft-ink/60">
                  {section.items.map((item) => (
                    <li key={item}>
                      <Text text={item} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>
      </main>
      <SiteFooter />
    </FeltPage>
  );
}
