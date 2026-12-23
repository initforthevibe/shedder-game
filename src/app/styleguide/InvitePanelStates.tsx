"use client";

import { useState } from "react";
import { InvitePanelView, type InvitePanelViewProps } from "@/components/invites/InvitePanelView";
import { buildInviteMessage, roomInviteUrl } from "@/lib/invites/share";
import { withRef } from "@/lib/invites/referral";

const NOOP = () => {};
const URL_ = withRef(roomInviteUrl("https://www.shithead.eu", "0b8f3c2e-1111-4222-8333-444455556666"), "k7qxbd2m9c");
const ROOM = buildInviteMessage({ kind: "room", inviterName: "Pascal", roomCode: "K7QXBD" });
const LEAGUE = buildInviteMessage({ kind: "league", inviterName: "Mara", leagueName: "Friday Night" });

function Frame({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex max-w-full flex-col gap-1 font-ft-body text-[14px] text-ft-text">
      <span>{label}</span>
      <div className="max-w-full overflow-x-auto">
        <div style={{ width: wide ? 760 : 360 }} className="max-w-full">
          {children}
        </div>
      </div>
    </div>
  );
}

function Panel(props: Partial<InvitePanelViewProps>) {
  return (
    <InvitePanelView
      kind="room"
      message={ROOM}
      url={URL_}
      canShare={false}
      touch={false}
      copied={false}
      qrOpen={false}
      joined={null}
      onShare={NOOP}
      onCopy={NOOP}
      onToggleQr={NOOP}
      onLinkUsed={NOOP}
      {...props}
    />
  );
}

/** A working QR toggle and copy confirmation, to try the states by hand. */
function Live() {
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <Panel
      canShare
      touch
      joined={2}
      qrOpen={qrOpen}
      copied={copied}
      onToggleQr={() => setQrOpen(!qrOpen)}
      onCopy={() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    />
  );
}

/** The invite panel (DEV-589) in its states. Sample props: nothing is shared or sent. */
export function InvitePanelStates() {
  return (
    <div className="flex flex-wrap items-start gap-8">
      <Frame label="Phone, share sheet available, QR closed">
        <Panel canShare touch />
      </Frame>
      <Frame label="Phone, share sheet available, QR open, 2 joined">
        <Panel canShare touch qrOpen joined={2} />
      </Frame>
      <Frame label="Phone, no share sheet (links only, no Message on desktop)">
        <Panel />
      </Frame>
      <Frame label="Copied">
        <Panel canShare touch copied />
      </Frame>
      <Frame label="Link not ready yet (waiting for the referral code)">
        <Panel canShare touch url="" />
      </Frame>
      <Frame label="League link" >
        <Panel kind="league" message={LEAGUE} url="https://www.shithead.eu/leagues/join?code=abc123abc123&ref=k7qxbd2m9c" joined={1} />
      </Frame>
      <Frame label="Desktop, wide (QR shown by default)" wide>
        <Panel joined={0} />
      </Frame>
      <Frame label="Try it (toggle the QR, copy)">
        <Live />
      </Frame>
    </div>
  );
}
