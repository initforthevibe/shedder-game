"use client";

import { useState } from "react";
import { InvitePanelView } from "@/components/invites/InvitePanelView";
import { RULESET_SHARE_HEADING, RULESET_SHARE_LEDE } from "@/components/rulesets/rulesetShareCopy";
import { RulesetPageView } from "@/components/rulesets/RulesetPageView";
import { RulesetPageActionsView, type RulesetPageActionsViewProps } from "@/components/rulesets/RulesetPageActions";
import { buildInviteMessage, rulesetShareUrl } from "@/lib/invites/share";
import { presetRuleset } from "@/lib/game/customRuleset";
import type { PublicRuleset } from "@/lib/game/publishedRulesets";
import { HOUSE_PRISON_KEYS, type RulesetHouse } from "@/lib/game/rulesetHouse";

const NOOP = () => {};
const ID = "7d1f3c2e-1111-4222-8333-444455556666";
const URL_ = rulesetShareUrl("https://www.shithead.eu", ID, "k7qxbd2m9c");

const HOUSE: RulesetHouse = {
  level: "expert",
  // Every house key present; only Table lock is on.
  prison: Object.fromEntries(HOUSE_PRISON_KEYS.map((k) => [k, k === "tableLock"])) as RulesetHouse["prison"],
};

const SAMPLE: PublicRuleset = {
  id: ID,
  name: "Chaos Night",
  ruleset: { ...presetRuleset("advanced"), house: HOUSE },
  author: "Mara",
  votes: 12,
  official: false,
  featured: false,
};

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex max-w-full flex-col gap-1 font-ft-body text-[14px] text-ft-text">
      <span>{label}</span>
      <div className="w-[640px] max-w-full">{children}</div>
    </div>
  );
}

function Page({ ruleset = SAMPLE, ...actions }: { ruleset?: PublicRuleset } & Partial<RulesetPageActionsViewProps>) {
  return (
    <RulesetPageView
      ruleset={ruleset}
      actions={
        <RulesetPageActionsView
          id={ruleset.id}
          signedIn
          moderator={false}
          featured={ruleset.featured}
          saved={false}
          busy={false}
          error={null}
          shareOpen={false}
          onSave={NOOP}
          onToggleFeature={NOOP}
          onToggleShare={NOOP}
          panel={null}
          {...actions}
        />
      }
    />
  );
}

/** Share open, with a sample panel (nothing is sent). */
function Sharing() {
  const [open, setOpen] = useState(true);
  return (
    <Page
      shareOpen={open}
      onToggleShare={() => setOpen(!open)}
      panel={
        <InvitePanelView
          kind="ruleset"
          message={buildInviteMessage({ kind: "ruleset", rulesetName: SAMPLE.name })}
          url={URL_}
          canShare={false}
          touch={false}
          copied={false}
          qrOpen={false}
          onShare={NOOP}
          onCopy={NOOP}
          onToggleQr={NOOP}
          onLinkUsed={NOOP}
          heading={RULESET_SHARE_HEADING}
          lede={RULESET_SHARE_LEDE}
        />
      }
    />
  );
}

/** The public ruleset page (DEV-1282) in its states. Sample props: nothing is saved, featured or shared. */
export function RulesetPageStates() {
  return (
    <div className="flex flex-wrap items-start gap-8">
      <Frame label="Signed in">
        <Page />
      </Frame>
      <Frame label="Signed out (Save copy and Play go to sign-in)">
        <Page signedIn={false} />
      </Frame>
      <Frame label="Featured, seen by a moderator (Unfeature)">
        <Page ruleset={{ ...SAMPLE, featured: true }} moderator featured />
      </Frame>
      <Frame label="Official">
        <Page ruleset={{ ...SAMPLE, name: "Advanced", author: null, official: true, votes: 40 }} />
      </Frame>
      <Frame label="Older ruleset (no house rules, no starting level)">
        <Page ruleset={{ ...SAMPLE, ruleset: { ...SAMPLE.ruleset, house: undefined } }} />
      </Frame>
      <Frame label="Saved, and an error line">
        <Page saved error="You have 30 saved rulesets. Delete one on your account page first." />
      </Frame>
      <Frame label="Share open">
        <Sharing />
      </Frame>
    </div>
  );
}
