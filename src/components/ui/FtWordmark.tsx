"use client";

import { useCopy } from "@/lib/copy/useCleanCopy";

/** SHITHEAD wordmark: gold fill, ink outline, hard drop. Multi-layer stroke needs inline style. */
export function FtWordmark({ size = "nav" }: { size?: "nav" | "hero" }) {
  const hero = size === "hero";
  const { t } = useCopy();
  return (
    <span
      className={`font-ft-display uppercase text-ft-gold ${
        hero ? "block text-[84px] leading-[0.9] min-[900px]:text-[132px]" : "inline-block whitespace-nowrap text-[30px] leading-none"
      }`}
      style={{
        WebkitTextStroke: hero ? "14px #1a1340" : "5px #1a1340",
        paintOrder: "stroke fill",
        textShadow: hero ? "0 10px 0 #1a1340" : "0 4px 0 #1a1340",
      }}
    >
      {hero ? (
        <>
          <span className="block">{t("wordmark.top")}</span>
          <span className="block">{t("wordmark.bottom")}</span>
        </>
      ) : (
        t("wordmark.nav")
      )}
    </span>
  );
}
