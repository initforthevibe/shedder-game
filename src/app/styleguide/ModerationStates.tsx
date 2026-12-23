"use client";

import { useState } from "react";
import { ReportPanelView, type ReportStatus } from "@/components/moderation/ReportPanelView";
import { SafetyKeys } from "@/components/moderation/SafetyKeys";
import { BlockedPlayersView } from "@/components/moderation/BlockedPlayersView";
import { ReportsListView, type ReportItem } from "@/components/moderation/ReportsListView";
import { PlayerProfileBody } from "@/components/table/PlayerProfilePopup";
import type { ReportReason } from "@/lib/moderation/rules";
import type { PlayerCard } from "@/lib/achievements/playerCard";

/** Report and block (DEV-592), every state, with sample data only. */

const NOOP = () => {};

function Panel({ label, children, cream = false }: { label: string; children: React.ReactNode; cream?: boolean }) {
  return (
    <figure className="m-0">
      <figcaption className="mb-2 font-ft-body text-[13px] font-bold text-ft-text/70">{label}</figcaption>
      <div
        className={`mx-auto max-w-[375px] rounded-[28px] border-[3px] border-ft-ink px-5 pb-4 pt-4 shadow-[0_6px_0_#0d0624] ${
          cream ? "bg-ft-cream text-ft-ink" : "bg-ft-panel text-ft-text"
        }`}
      >
        {children}
      </div>
    </figure>
  );
}

function ReportDemo({
  status = "idle",
  initialReason = null,
  blockToo = false,
  blockedAlso = false,
  chatText,
  initialNote = "",
}: {
  status?: ReportStatus;
  initialReason?: ReportReason | null;
  blockToo?: boolean;
  blockedAlso?: boolean;
  chatText?: string;
  initialNote?: string;
}) {
  const [reason, setReason] = useState<ReportReason | null>(initialReason);
  const [note, setNote] = useState(initialNote);
  const [block, setBlock] = useState(blockToo);
  return (
    <ReportPanelView
      name="Mara"
      chatText={chatText}
      reason={reason}
      onReason={setReason}
      note={note}
      onNote={setNote}
      blockToo={block}
      onBlockToo={setBlock}
      status={status}
      blockedAlso={blockedAlso}
      onSubmit={NOOP}
      onCancel={NOOP}
    />
  );
}

const CARD: PlayerCard = {
  name: "Mara",
  avatar: "frog",
  memberSince: "2026-03-14T09:30:00Z",
  gamesPlayed: 42,
  achievements: [],
  self: false,
  iFollow: false,
};

const BLOCKED_ROWS = [
  { id: "b1", name: "Kit", avatar: "punk", since: "2026-11-10T10:00:00Z" },
  { id: "b2", name: "A very long player name that must truncate", avatar: "granny", since: "2026-11-02T10:00:00Z" },
  { id: "b3", name: "Removed player", avatar: null, since: "2026-10-20T10:00:00Z" },
];

const REPORTS: ReportItem[] = [
  {
    id: "r1",
    kind: "chat",
    reason: "harassment",
    note: "Keeps doing this every game.",
    messageText: "a rude message as the reporter sent it",
    createdAt: "2026-11-19T09:12:00Z",
    reporterName: "Jonas",
    reportedName: "Kit",
  },
  {
    id: "r2",
    kind: "player",
    reason: "name_or_picture",
    note: null,
    messageText: null,
    createdAt: "2026-11-18T20:40:00Z",
    reporterName: "Mara",
    reportedName: "A very long player name that must truncate",
  },
];

export function ModerationStates() {
  return (
    <div className="flex flex-col gap-10">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Panel label="Report sheet, nothing chosen (Send report is disabled)">
          <ReportDemo />
        </Panel>
        <Panel label="Report sheet, reason, note and Block too">
          <ReportDemo initialReason="harassment" initialNote="Called me names every round." blockToo />
        </Panel>
        <Panel label="Report of a chat message (the text is quoted)">
          <ReportDemo chatText="a rude message as the reporter sent it" initialReason="hate" />
        </Panel>
        <Panel label="Sending">
          <ReportDemo status="sending" initialReason="spam" />
        </Panel>
        <Panel label="Could not send">
          <ReportDemo status="error" initialReason="spam" />
        </Panel>
        <Panel label="Too many reports">
          <ReportDemo status="slow" initialReason="spam" />
        </Panel>
        <Panel label="Confirmation">
          <ReportDemo status="done" />
        </Panel>
        <Panel label="Confirmation, with Block too">
          <ReportDemo status="done" blockedAlso />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Panel label="Report and Block keys, not blocked">
          <SafetyKeys name="Mara" blocked={false} busy={false} notice={null} onReport={NOOP} onToggleBlock={NOOP} />
        </Panel>
        <Panel label="Blocked (Unblock, pressed)">
          <SafetyKeys name="Mara" blocked busy={false} notice={null} onReport={NOOP} onToggleBlock={NOOP} />
        </Panel>
        <Panel label="Block list full">
          <SafetyKeys
            name="Mara"
            blocked={false}
            busy={false}
            notice="You have blocked as many players as you can. Unblock someone under Account first."
            onReport={NOOP}
            onToggleBlock={NOOP}
          />
        </Panel>
        <Panel label="In the table's profile popup">
          <PlayerProfileBody
            name="Mara"
            avatar="frog"
            state={{ kind: "ok", card: CARD }}
            profileHref="#"
            safety={<SafetyKeys name="Mara" blocked={false} busy={false} notice={null} onReport={NOOP} onToggleBlock={NOOP} />}
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Panel label="Account: Blocked players" cream>
          <BlockedPlayersView state={{ kind: "ok", rows: BLOCKED_ROWS }} busyId={null} notice={null} onUnblock={NOOP} onRetry={NOOP} />
        </Panel>
        <Panel label="Account: nobody blocked" cream>
          <BlockedPlayersView state={{ kind: "ok", rows: [] }} busyId={null} notice={null} onUnblock={NOOP} onRetry={NOOP} />
        </Panel>
        <Panel label="Account: could not load" cream>
          <BlockedPlayersView state={{ kind: "error" }} busyId={null} notice={null} onUnblock={NOOP} onRetry={NOOP} />
        </Panel>
        <Panel label="Account: loading, then a failed unblock" cream>
          <BlockedPlayersView
            state={{ kind: "ok", rows: BLOCKED_ROWS.slice(0, 1) }}
            busyId="b1"
            notice="Something went wrong. Try again."
            onUnblock={NOOP}
            onRetry={NOOP}
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel label="Moderation: Reports tab (moderators only)" cream>
          <ReportsListView items={REPORTS} busyId={null} error={null} onDecide={NOOP} />
        </Panel>
        <Panel label="Moderation: no open reports" cream>
          <ReportsListView items={[]} busyId={null} error={null} onDecide={NOOP} />
        </Panel>
      </div>
    </div>
  );
}
