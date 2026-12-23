"use client";

import { FeltSwitch } from "@/components/ui/FeltSwitch";
import { setRailChatPref, useRailChatPref } from "@/lib/chat/railChatPref";

/**
 * The "Rail chat" section of the account page: whether a Rail tab shows in the chat while you play a
 * league game that league members are watching. Off by default and kept on this device only; the same
 * store as the Rail chat switch in the table menu.
 */
export function RailChatSettings() {
  const [on] = useRailChatPref();
  return (
    <section aria-labelledby="rail-chat-settings-title" className="mb-6 mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="rail-chat-settings-title" className="font-ft-display text-[24px] font-normal leading-none">
        Rail chat
      </h2>
      <p className="mb-3 mt-2 font-ft-body text-[15px] font-medium text-ft-ink/70">
        League members can watch your league games and chat while they do. Turn this on to see that chat in a Rail
        tab while you play. This setting is for this device only.
      </p>
      <FeltSwitch tone="card" label="Rail chat" on={on} onToggle={() => setRailChatPref(!on)} />
    </section>
  );
}
