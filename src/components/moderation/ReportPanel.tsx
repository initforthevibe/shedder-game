"use client";

import { useRef, useState } from "react";
import { reportRequest } from "@/lib/moderation/client";
import { blockAndRemember } from "@/lib/moderation/blockStore";
import type { ReportReason } from "@/lib/moderation/rules";
import { ReportPanelView, type ReportStatus } from "./ReportPanelView";

/**
 * The report flow (DEV-592): posts the report and, when "Block this player too" is on, blocks them
 * after. A chat report carries the room and the message text (the server keeps both only when the
 * two players share that room). Nothing about it goes to analytics.
 */
export function ReportPanel({
  reportedId,
  name,
  kind = "player",
  roomId,
  messageText,
  onClose,
}: {
  reportedId: string;
  name: string;
  kind?: "player" | "chat";
  roomId?: string | null;
  messageText?: string | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [blockToo, setBlockToo] = useState(false);
  const [status, setStatus] = useState<ReportStatus>("idle");
  const [blockedAlso, setBlockedAlso] = useState(false);
  const latch = useRef(false);

  async function submit() {
    if (latch.current || reason === null) return;
    latch.current = true;
    setStatus("sending");
    const outcome = await reportRequest({
      reportedId,
      kind,
      reason,
      note: note.trim() || null,
      roomId: kind === "chat" ? (roomId ?? null) : null,
      messageText: kind === "chat" ? (messageText ?? null) : null,
    });
    if (outcome !== "ok") {
      setStatus(outcome === "slow" ? "slow" : "error");
      latch.current = false;
      return;
    }
    if (blockToo) setBlockedAlso((await blockAndRemember(reportedId)) === "ok");
    setStatus("done");
    latch.current = false;
  }

  return (
    <ReportPanelView
      name={name}
      chatText={kind === "chat" ? messageText : null}
      reason={reason}
      onReason={setReason}
      note={note}
      onNote={setNote}
      blockToo={blockToo}
      onBlockToo={setBlockToo}
      status={status}
      blockedAlso={blockedAlso}
      onSubmit={submit}
      onCancel={onClose}
    />
  );
}
