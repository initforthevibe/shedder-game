"use client";

import { useCallback, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PillButton } from "@/components/ui/PillButton";
import { ErrorBox } from "@/components/leagues/parts";
import { InvitePanel } from "@/components/invites/InvitePanel";
import { RULESET_SHARE_HEADING, RULESET_SHARE_LEDE } from "./rulesetShareCopy";
import { rulesetSharePath } from "@/lib/invites/share";
import { marketplaceErrorMessage } from "@/lib/game/marketplace";

export interface RulesetPageActionsViewProps {
  id: string;
  signedIn: boolean;
  /** Moderators get Feature / Unfeature. */
  moderator: boolean;
  featured: boolean;
  saved: boolean;
  busy: boolean;
  /** A fixed error line, or null. */
  error: string | null;
  shareOpen: boolean;
  onSave: () => void;
  onToggleFeature: () => void;
  onToggleShare: () => void;
  /** The open Share panel (InvitePanel, or a sample in the style guide). */
  panel: ReactNode;
}

/** The keys under a ruleset's page. Signed out, Save copy and Play go through sign-in; Practice and Share need none. */
export function RulesetPageActionsView({
  id,
  signedIn,
  moderator,
  featured,
  saved,
  busy,
  error,
  shareOpen,
  onSave,
  onToggleFeature,
  onToggleShare,
  panel,
}: RulesetPageActionsViewProps) {
  const login = `/login?next=/rulesets/${id}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <PillButton variant="pink" size="md" href={`/play?ruleset=${id}`}>
          Play with these rules
        </PillButton>
        <PillButton variant="secondary" size="md" href={`/practice?ruleset=${id}`}>
          Practice with these rules
        </PillButton>
      </div>
      <div className="flex flex-wrap gap-3">
        {signedIn ? (
          <PillButton variant="go" size="sm" disabled={busy || saved} onClick={onSave}>
            {saved ? "Saved" : "Save copy"}
          </PillButton>
        ) : (
          <PillButton variant="go" size="sm" href={login}>
            Save copy
          </PillButton>
        )}
        <PillButton variant="secondary" size="sm" aria-expanded={shareOpen} onClick={onToggleShare}>
          Share
        </PillButton>
        {moderator && (
          <PillButton variant="blue" size="sm" disabled={busy} onClick={onToggleFeature}>
            {featured ? "Unfeature" : "Feature"}
          </PillButton>
        )}
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      {shareOpen && panel}
    </div>
  );
}

export interface RulesetPageActionsProps {
  id: string;
  name: string;
  signedIn: boolean;
  moderator: boolean;
  featured: boolean;
}

/** Talks to the save and feature routes and opens the invite panel for a ruleset page. */
export function RulesetPageActions({ id, name, signedIn, moderator, featured: initialFeatured }: RulesetPageActionsProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [featured, setFeatured] = useState(initialFeatured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const run = useCallback(
    async (request: () => Promise<Response>, failure: (status: number | "network") => string, onOk: () => void) => {
      setBusy(true);
      setError(null);
      try {
        const res = await request();
        if (res.ok) onOk();
        else setError(failure(res.status));
      } catch {
        setError(failure("network"));
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  return (
    <RulesetPageActionsView
      id={id}
      signedIn={signedIn}
      moderator={moderator}
      featured={featured}
      saved={saved}
      busy={busy}
      error={error}
      shareOpen={shareOpen}
      onSave={() =>
        void run(
          () => fetch(`/api/rulesets/published/${id}/save`, { method: "POST", headers: { "Content-Type": "application/json" } }),
          (status) => marketplaceErrorMessage("save", status),
          () => setSaved(true),
        )
      }
      onToggleFeature={() => {
        const want = !featured;
        void run(
          () =>
            fetch(`/api/rulesets/published/${id}/feature`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ featured: want }),
            }),
          (status) => (status === 404 ? "That ruleset is gone. Reload the page." : "That did not work. Try again."),
          () => {
            setFeatured(want);
            router.refresh();
          },
        );
      }}
      onToggleShare={() => setShareOpen((open) => !open)}
      panel={
        <InvitePanel
          kind="ruleset"
          path={rulesetSharePath(id)}
          rulesetName={name}
          heading={RULESET_SHARE_HEADING}
          lede={RULESET_SHARE_LEDE}
        />
      }
    />
  );
}
