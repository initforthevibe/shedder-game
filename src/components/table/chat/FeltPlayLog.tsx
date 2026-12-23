"use client";

import { useEffect, useRef } from "react";
import { LogChip } from "./LogChip";
import type { FeedLogLine } from "./feedItems";

/** Practice: the play log only (no chat, no network). Scrolls to the newest line. */
export default function FeltPlayLog({ logLines }: { logLines: FeedLogLine[] }) {
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [logLines.length]);

  return (
    <div ref={feedRef} className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-4 py-2">
      {logLines.length === 0 ? (
        <p className="py-6 text-center font-ft-body text-[16px] text-ft-text/70">No moves yet.</p>
      ) : (
        logLines.map((l) => <LogChip key={l.id} text={l.text} accent={l.accent} />)
      )}
    </div>
  );
}
