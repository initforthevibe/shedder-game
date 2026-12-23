import { RULES_CHAPTERS, type ChapterSlug } from "@/lib/rulesChapters";

/** Anchor section + heading shared by every rules chapter. */
export function ChapterShell({
  slug,
  intro,
  children,
}: {
  slug: ChapterSlug;
  intro?: string;
  children: React.ReactNode;
}) {
  // One source for the chapter title: the index in rulesChapters.ts.
  const title = RULES_CHAPTERS.find((c) => c.slug === slug)?.title ?? slug;
  return (
    <section id={slug} className="mx-auto max-w-5xl scroll-mt-6 px-4 py-14">
      <h2 className="mb-3 font-ft-display text-[40px] leading-none text-ft-gold">{title}</h2>
      {intro && <p className="mb-8 max-w-xl font-ft-body text-lg text-ft-text">{intro}</p>}
      {!intro && <div className="mb-8" />}
      {children}
    </section>
  );
}

/** Body paragraph on a cream tile. */
export function TileBody({ children }: { children: React.ReactNode }) {
  return <p className="w-full pb-5 text-left font-ft-body text-[17px] leading-snug">{children}</p>;
}
