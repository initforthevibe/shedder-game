import type { SupabaseClient } from "@supabase/supabase-js";
import { customRulesetShapeProblem, type CustomRuleset } from "./customRuleset";
import { MARKETPLACE_PAGE, type MarketSort, type PublishedRuleset } from "./marketplace";
import { isRulesetId } from "./savedRulesets";

export type Row = {
  id: string;
  author_id: string | null;
  name: string;
  ruleset: unknown;
  vote_count: number;
  hidden: boolean;
  official: boolean;
  featured_at: string | null;
  created_at: string;
};

const COLUMNS = "id, author_id, name, ruleset, vote_count, hidden, official, featured_at, created_at";

/**
 * The visible published rulesets (RLS hides the hidden ones of other authors; this also drops
 * the author's own hidden ones), with author name, my vote and whether I published them.
 * Order matches `compareListing`. Null on a database error.
 */
export async function listPublishedRulesets(
  db: SupabaseClient,
  userId: string,
  sort: MarketSort,
): Promise<PublishedRuleset[] | null> {
  // Official rows first (the official Advanced must stay reachable within the page limit), then featured.
  let query = db.from("published_rulesets").select(COLUMNS).eq("hidden", false).order("official", { ascending: false })
    .order("featured_at", { ascending: false, nullsFirst: false });
  if (sort === "popular") query = query.order("vote_count", { ascending: false });
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(MARKETPLACE_PAGE);
  if (error) {
    console.error("published rulesets list failed", error);
    return null;
  }
  const rows = ((data ?? []) as Row[]).filter((r) => !customRulesetShapeProblem(r.ruleset));
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const authorIds = [...new Set(rows.map((r) => r.author_id).filter((a): a is string => a !== null))];
  const [votes, authors] = await Promise.all([
    db.from("published_ruleset_votes").select("ruleset_id").eq("voter_id", userId).in("ruleset_id", ids),
    authorIds.length > 0
      ? db.from("profiles").select("id, display_name").in("id", authorIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (votes.error || authors.error) {
    console.error("published rulesets extras failed", votes.error ?? authors.error);
    return null;
  }
  const voted = new Set((votes.data ?? []).map((v: { ruleset_id: string }) => v.ruleset_id));
  const names = new Map((authors.data ?? []).map((p: { id: string; display_name: string }) => [p.id, p.display_name]));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    ruleset: r.ruleset as CustomRuleset,
    author: r.author_id ? (names.get(r.author_id) ?? null) : null,
    votes: r.vote_count,
    voted: voted.has(r.id),
    mine: r.author_id !== null && r.author_id === userId,
    official: r.official === true,
    featured: r.featured_at !== null,
    createdAt: r.created_at,
  }));
}

/** The player's own published rulesets (hidden ones included), newest first. Null on an error. */
export async function listMyPublished(
  db: SupabaseClient,
  userId: string,
): Promise<{ id: string; name: string; ruleset: CustomRuleset; votes: number; hidden: boolean }[] | null> {
  const { data, error } = await db
    .from("published_rulesets")
    .select(COLUMNS)
    .eq("author_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("my published rulesets failed", error);
    return null;
  }
  return ((data ?? []) as Row[])
    .filter((r) => !customRulesetShapeProblem(r.ruleset))
    .map((r) => ({ id: r.id, name: r.name, ruleset: r.ruleset as CustomRuleset, votes: r.vote_count, hidden: r.hidden }));
}

/** One published ruleset by id as the player may see it (RLS), or null. */
export async function getPublished(db: SupabaseClient, id: string): Promise<Row | null> {
  const { data, error } = await db.from("published_rulesets").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) {
    console.error("published ruleset load failed", error);
    return null;
  }
  return (data as Row | null) ?? null;
}

/** A published ruleset as the public share link shows it (no sign-in; no personal vote state). */
export interface PublicRuleset {
  id: string;
  name: string;
  ruleset: CustomRuleset;
  author: string | null;
  votes: number;
  official: boolean;
  featured: boolean;
}

/** The public view of a row, or null when it is hidden or its ruleset is not valid. Pure. */
export function publicRulesetOf(row: Row, authorName: string | null): PublicRuleset | null {
  if (row.hidden || customRulesetShapeProblem(row.ruleset)) return null;
  return {
    id: row.id,
    name: row.name,
    ruleset: row.ruleset as CustomRuleset,
    author: row.author_id ? authorName : null,
    votes: row.vote_count,
    official: row.official === true,
    featured: row.featured_at !== null,
  };
}

/**
 * One published ruleset for anyone (service client; the caller must pass the service client, the
 * policies stay as they are). Null for a non-uuid id, an unknown or hidden row, or a bad ruleset.
 */
export async function getPublicPublished(db: SupabaseClient, id: string): Promise<PublicRuleset | null> {
  if (!isRulesetId(id)) return null;
  const row = await getPublished(db, id);
  if (!row || row.hidden) return null;
  let authorName: string | null = null;
  if (row.author_id) {
    const { data } = await db.from("profiles").select("display_name").eq("id", row.author_id).maybeSingle();
    authorName = (data as { display_name?: string } | null)?.display_name ?? null;
  }
  return publicRulesetOf(row, authorName);
}
