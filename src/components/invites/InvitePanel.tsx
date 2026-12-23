"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { track } from "@/lib/analytics/track";
import { useTouchDevice } from "@/components/table/useTouchDevice";
import { nativeShare } from "@/lib/native/native";
import { withRef } from "@/lib/invites/referral";
import { buildInviteMessage, canShareInvite, isAbortError, shareData, type InviteKind } from "@/lib/invites/share";
import { InvitePanelView, type InviteVia } from "./InvitePanelView";

const noSubscribe = () => () => {};
const readOrigin = () => window.location.origin;

export interface InvitePanelProps {
  kind: InviteKind;
  /** The link's path on this site (with a query when there is one), for example /room/<id>. */
  path: string;
  inviterName?: string;
  roomCode?: string;
  leagueName?: string;
  rulesetName?: string;
  heading?: string;
  lede?: string;
  className?: string;
}

/** The live invite panel: builds the link from this page's own origin and talks to the browser. */
export function InvitePanel({ kind, path, inviterName, roomCode, leagueName, rulesetName, heading, lede, className }: InvitePanelProps) {
  // Empty on the server and until hydrated, so markup never differs.
  const origin = useSyncExternalStore(noSubscribe, readOrigin, () => "");
  // The player's own referral code rides in every link (DEV-589). It is asked for once, here, the
  // first time the panel shows; while it loads the keys wait, and if it cannot be had the link goes
  // out without it (an invite without a credit is still an invite).
  const [referral, setReferral] = useState<{ status: "loading" | "failed" | "ok"; code: string | null; joined: number | null }>({
    status: "loading",
    code: null,
    joined: null,
  });
  useEffect(() => {
    let live = true;
    fetch("/api/invites/code", { method: "POST", credentials: "same-origin" })
      .then(async (res) => {
        const json = res.ok ? ((await res.json().catch(() => null)) as { code?: unknown; joined?: unknown } | null) : null;
        if (!live) return;
        if (json && typeof json.code === "string") {
          setReferral({ status: "ok", code: json.code, joined: typeof json.joined === "number" ? json.joined : null });
        } else {
          setReferral({ status: "failed", code: null, joined: null });
        }
      })
      .catch(() => {
        if (live) setReferral({ status: "failed", code: null, joined: null });
      });
    return () => {
      live = false;
    };
  }, []);
  const url = origin && referral.status !== "loading" ? `${origin}${withRef(path, referral.code)}` : "";
  const message = useMemo(
    () => buildInviteMessage({ kind, inviterName, roomCode, leagueName, rulesetName }),
    [kind, inviterName, roomCode, leagueName, rulesetName],
  );
  const data = useMemo(() => shareData(message, url), [message, url]);
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => canShareInvite(navigator, data),
    () => false,
  );
  const touch = useTouchDevice();

  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

  const used = useCallback((via: InviteVia) => track("invite_shared", { via, kind }), [kind]);

  const handleShare = useCallback(async () => {
    try {
      // Inside the Shedder app the Capacitor share sheet comes first; on the web this is false at once.
      if (await nativeShare(data)) {
        used("native");
        return;
      }
      await navigator.share(data);
      used("native");
    } catch (error) {
      // The person closed the sheet: not an error, and nothing was shared.
      if (!isAbortError(error)) console.warn("invite: share failed");
    }
  }, [data, used]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url);
      used("copy");
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard refused (insecure page, denied): select the link so a long press or Ctrl+C works.
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [url, used]);

  const handleToggleQr = useCallback(() => {
    if (!qrOpen) used("qr");
    setQrOpen(!qrOpen);
  }, [qrOpen, used]);

  return (
    <InvitePanelView
      kind={kind}
      message={message}
      url={url}
      canShare={canShare}
      touch={touch}
      copied={copied}
      qrOpen={qrOpen}
      joined={referral.joined}
      onShare={() => void handleShare()}
      onCopy={() => void handleCopy()}
      onToggleQr={handleToggleQr}
      onLinkUsed={used}
      inputRef={inputRef}
      heading={heading}
      lede={lede}
      className={className}
    />
  );
}
