"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS, INPUT_CLASS } from "@/components/auth/fields";
import {
  RULESET_NAME_MAX,
  rulesetHouseLine,
  rulesetLine,
  rulesetNameProblem,
  savedRulesetErrorMessage,
  type CustomRuleset,
  type SavedRuleset,
} from "@/lib/game/customRuleset";
import {
  isPublished,
  marketplaceErrorMessage,
  votesLabel,
} from "@/lib/game/marketplace";
import { InvitePanel } from "@/components/invites/InvitePanel";
import {
  RULESET_SHARE_HEADING,
  RULESET_SHARE_LEDE,
} from "@/components/rulesets/rulesetShareCopy";
import { rulesetSharePath } from "@/lib/invites/share";
import { writeCachedPreferred } from "@/lib/game/preferredRulesetCache";

const SELECT_CLASS =
  "h-12 w-full cursor-pointer rounded-[12px] border-[3px] border-ft-ink bg-ft-face px-3 font-ft-body text-[17px] font-bold text-ft-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ft-blue disabled:cursor-not-allowed disabled:opacity-60";

/** The fixed message for a failed preferred-ruleset change (never the server text). */
export function preferredErrorMessage(status: number | "network"): string {
  if (status === 429) return "Too many changes. Try again in a minute.";
  if (status === 404) return "That ruleset is gone. Pick another one.";
  return "Could not change your preferred ruleset. Try again.";
}

/** One of my published rulesets, as the account page lists it. */
export interface MyPublished {
  id: string;
  name: string;
  ruleset: CustomRuleset;
  votes: number;
  hidden: boolean;
}

type RowMode =
  | { kind: "view" }
  | { kind: "rename"; name: string }
  | { kind: "confirmDelete" };

/**
 * The account page's "Your rulesets": every saved ruleset with what it does, rename and delete.
 * Tables already set up from one keep their own copy, so neither changes a running game or league.
 * Delete asks once more in place (no browser dialog).
 */
export function SavedRulesetsManager({
  initial,
  initialPublished,
}: {
  initial: SavedRuleset[];
  /** My published rulesets; null or left out hides the publish keys (marketplace not available). */
  initialPublished?: MyPublished[] | null;
}) {
  const headingId = useId();
  const preferredSelectId = useId();
  const [list, setList] = useState(initial);
  const [preferredBusy, setPreferredBusy] = useState(false);
  const [preferredNote, setPreferredNote] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const preferredId = list.find((r) => r.preferred)?.id ?? "";
  // The device cache of the preferred ruleset belongs to one account: learn whose (local session
  // read, no request) and sync it with the list this page was rendered with.
  const ownerRef = useRef<string | null>(null);
  const cache = (next: SavedRuleset[]) => {
    if (ownerRef.current)
      writeCachedPreferred(
        ownerRef.current,
        next.find((r) => r.preferred) ?? null,
      );
  };
  useEffect(() => {
    let live = true;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!live || !data.session) return;
        ownerRef.current = data.session.user.id;
        writeCachedPreferred(
          data.session.user.id,
          initial.find((r) => r.preferred) ?? null,
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [initial]);

  /** DEV-1164: the ruleset new tables start with; "" is Standard. */
  async function choosePreferred(id: string) {
    setPreferredBusy(true);
    setPreferredNote(null);
    try {
      const res = await fetch("/api/rulesets/preferred", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: id === "" ? null : id }),
      });
      if (!res.ok) {
        setPreferredNote({
          ok: false,
          text: preferredErrorMessage(res.status),
        });
        // Deleted elsewhere: take it out of the select too.
        if (res.status === 404) setList((l) => l.filter((r) => r.id !== id));
        return;
      }
      const next = list.map((r) => ({ ...r, preferred: r.id === id }));
      setList(next);
      cache(next);
      setPreferredNote({
        ok: true,
        text:
          id === ""
            ? "New tables start on Standard."
            : "New tables start on this ruleset.",
      });
    } catch {
      setPreferredNote({ ok: false, text: preferredErrorMessage("network") });
    } finally {
      setPreferredBusy(false);
    }
  }
  const [modes, setModes] = useState<Record<string, RowMode>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<MyPublished[] | null>(
    initialPublished ?? null,
  );
  const [sharingId, setSharingId] = useState<string | null>(null);

  const modeOf = (id: string): RowMode => modes[id] ?? { kind: "view" };
  const setMode = (id: string, mode: RowMode) =>
    setModes((m) => ({ ...m, [id]: mode }));

  async function rename(id: string, name: string) {
    if (rulesetNameProblem(name)) {
      setError(savedRulesetErrorMessage(422));
      return;
    }
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/rulesets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const json = res.ok
        ? ((await res.json().catch(() => null)) as { name?: string } | null)
        : null;
      if (!json?.name) {
        setError(savedRulesetErrorMessage(res.status));
        return;
      }
      const clean = json.name;
      const renamed = list.map((r) =>
        r.id === id ? { ...r, name: clean } : r,
      );
      setList(renamed);
      cache(renamed);
      setMode(id, { kind: "view" });
    } catch {
      setError(savedRulesetErrorMessage("network"));
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/rulesets/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        setError("Could not delete the ruleset. Try again.");
        return;
      }
      // Deleting the preferred ruleset leaves Standard as the preference (the flag goes with the row).
      const left = list.filter((r) => r.id !== id);
      setList(left);
      cache(left);
    } catch {
      setError("Could not delete the ruleset. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function publish(r: SavedRuleset) {
    setBusy(r.id);
    setError(null);
    try {
      const res = await fetch("/api/rulesets/published", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ savedRulesetId: r.id }),
      });
      const json = res.ok
        ? ((await res.json().catch(() => null)) as {
            published?: MyPublished;
          } | null)
        : null;
      if (!json?.published) {
        setError(marketplaceErrorMessage("publish", res.status));
        return;
      }
      const added = json.published;
      setPublished((p) => [added, ...(p ?? [])]);
    } catch {
      setError(marketplaceErrorMessage("publish", "network"));
    } finally {
      setBusy(null);
    }
  }

  async function unpublish(id: string) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/rulesets/published/${id}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 404) {
        setError(marketplaceErrorMessage("unpublish", res.status));
        return;
      }
      setPublished((p) => (p ?? []).filter((x) => x.id !== id));
    } catch {
      setError(marketplaceErrorMessage("unpublish", "network"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className="mt-6 border-t-[3px] border-ft-ink/15 pt-6"
    >
      <h2
        id={headingId}
        className="font-ft-display text-[26px] font-normal leading-none"
      >
        Your rulesets
      </h2>
      <div className="mt-4">
        <label
          htmlFor={preferredSelectId}
          className="mb-1.5 block font-ft-display text-[20px] text-ft-ink"
        >
          Preferred ruleset
        </label>
        <select
          id={preferredSelectId}
          value={preferredId}
          disabled={preferredBusy}
          aria-busy={preferredBusy}
          onChange={(e) => void choosePreferred(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="">Standard</option>
          {list.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <p className="mt-1.5 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/70">
          New tables, leagues and practice games start with it. You can still
          change it for one table.
        </p>
        {preferredNote && (
          <p
            role={preferredNote.ok ? "status" : "alert"}
            className={
              preferredNote.ok
                ? "mt-1.5 font-ft-body text-[14px] font-bold text-ft-ink"
                : `${ERROR_CLASS} mt-2`
            }
          >
            {preferredNote.text}
          </p>
        )}
      </div>
      {list.length === 0 ? (
        <p className="mt-3 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/75">
          None saved yet, so new tables start on Standard. Pick Custom when you
          start a table or a league, and save it there.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {list.map((r) => {
            const mode = modeOf(r.id);
            const rowBusy = busy === r.id;
            const savedHouse = rulesetHouseLine(r.ruleset);
            return (
              <li
                key={r.id}
                className="rounded-[16px] border-[3px] border-ft-ink bg-ft-face px-4 py-3"
              >
                {mode.kind === "rename" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void rename(r.id, mode.name);
                    }}
                    className="flex flex-col gap-3"
                  >
                    <label className="sr-only" htmlFor={`rename-${r.id}`}>
                      {`New name for ${r.name}`}
                    </label>
                    <input
                      id={`rename-${r.id}`}
                      type="text"
                      value={mode.name}
                      onChange={(e) =>
                        setMode(r.id, { kind: "rename", name: e.target.value })
                      }
                      maxLength={RULESET_NAME_MAX}
                      autoComplete="off"
                      autoFocus
                      className={INPUT_CLASS}
                    />
                    <div className="flex flex-wrap gap-3">
                      <PillButton
                        type="submit"
                        variant="go"
                        size="sm"
                        disabled={rowBusy}
                        aria-busy={rowBusy}
                      >
                        Save name
                      </PillButton>
                      <PillButton
                        variant="secondary"
                        size="sm"
                        onClick={() => setMode(r.id, { kind: "view" })}
                      >
                        Cancel
                      </PillButton>
                    </div>
                  </form>
                ) : (
                  <>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="break-words font-ft-display text-[21px] leading-tight">
                        {r.name}
                      </span>
                      {r.preferred && (
                        <span className="rounded-full border-[3px] border-ft-ink bg-ft-teal px-2 py-0.5 font-ft-body text-[12px] font-bold leading-none">
                          Preferred
                        </span>
                      )}
                    </p>
                    <p className="mt-1 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
                      {rulesetLine(r.ruleset)}
                    </p>
                    {savedHouse && (
                      <p className="mt-0.5 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/65">
                        {savedHouse}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-3">
                      {mode.kind === "confirmDelete" ? (
                        <>
                          <PillButton
                            variant="danger"
                            size="sm"
                            onClick={() => void remove(r.id)}
                            disabled={rowBusy}
                            aria-busy={rowBusy}
                          >
                            Yes, delete
                          </PillButton>
                          <PillButton
                            variant="secondary"
                            size="sm"
                            onClick={() => setMode(r.id, { kind: "view" })}
                          >
                            Keep it
                          </PillButton>
                        </>
                      ) : (
                        <>
                          <PillButton
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setMode(r.id, { kind: "rename", name: r.name })
                            }
                          >
                            Rename
                          </PillButton>
                          {published && (
                            <PillButton
                              variant="go"
                              size="sm"
                              onClick={() => void publish(r)}
                              disabled={
                                rowBusy || isPublished(r.ruleset, published)
                              }
                              aria-busy={rowBusy}
                            >
                              {isPublished(r.ruleset, published)
                                ? "Published"
                                : "Publish"}
                            </PillButton>
                          )}
                          <PillButton
                            variant="danger"
                            size="sm"
                            onClick={() =>
                              setMode(r.id, { kind: "confirmDelete" })
                            }
                          >
                            Delete
                          </PillButton>
                        </>
                      )}
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {published && published.length > 0 && (
        <div className="mt-6">
          <h3 className="font-ft-display text-[21px] font-normal leading-none">
            Published by you
          </h3>
          <ul className="mt-3 space-y-3">
            {published.map((p) => {
              const pubHouse = rulesetHouseLine(p.ruleset);
              return (
                <li
                  key={p.id}
                  className="rounded-[16px] border-[3px] border-ft-ink bg-ft-face px-4 py-3"
                >
                  <p className="break-words font-ft-display text-[19px] leading-tight">
                    {p.name}
                  </p>
                  <p className="mt-1 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
                    {votesLabel(p.votes)}
                    {p.hidden ? " · hidden after reports" : ""}
                  </p>
                  {pubHouse && (
                    <p className="mt-0.5 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/65">
                      {pubHouse}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-3">
                    {!p.hidden && (
                      <>
                        <PillButton
                          variant="secondary"
                          size="sm"
                          aria-expanded={sharingId === p.id}
                          aria-label={`Share ${p.name}`}
                          onClick={() =>
                            setSharingId((id) => (id === p.id ? null : p.id))
                          }
                        >
                          Share
                        </PillButton>
                        <PillButton
                          variant="secondary"
                          size="sm"
                          href={`/rulesets/${p.id}`}
                          aria-label={`Open the page of ${p.name}`}
                        >
                          Open page
                        </PillButton>
                      </>
                    )}
                    <PillButton
                      variant="secondary"
                      size="sm"
                      onClick={() => void unpublish(p.id)}
                      disabled={busy === p.id}
                      aria-busy={busy === p.id}
                    >
                      Unpublish
                    </PillButton>
                  </div>
                  {!p.hidden && sharingId === p.id && (
                    <InvitePanel
                      kind="ruleset"
                      path={rulesetSharePath(p.id)}
                      rulesetName={p.name}
                      heading={RULESET_SHARE_HEADING}
                      lede={RULESET_SHARE_LEDE}
                      className="mt-3"
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {published && (
        <PillButton
          href="/rulesets"
          variant="secondary"
          size="sm"
          className="mt-4"
        >
          Browse rulesets
        </PillButton>
      )}
      {error && (
        <div role="alert" className={`${ERROR_CLASS} mt-4`}>
          {error}
        </div>
      )}
      <p className="mt-3 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/60">
        Tables and leagues already playing a ruleset keep their copy when you
        rename or delete it, and a published ruleset is its own copy too.
      </p>
    </section>
  );
}
