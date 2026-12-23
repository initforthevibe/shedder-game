// The "From the marketplace" section of the Custom setup (DEV-583). Pure shaping only: the list
// comes from GET /api/rulesets/published, the section shows its top rows.
import { rulesetHouseLine, rulesetLine, type CustomRuleset } from "./customRuleset";
import { authorLabel, parseSort, votesLabel, type MarketSort, type PublishedRuleset } from "./marketplace";

/** Rows shown in the setup; the browse page has the rest. */
export const SETUP_MARKET_ROWS = 10;

/** The listing the setup asks for (a guard so the URL never carries anything but a known sort). */
export function setupMarketUrl(sort: MarketSort = "popular"): string {
  return `/api/rulesets/published?sort=${parseSort(sort)}`;
}

export interface SetupMarketRow {
  id: string;
  name: string;
  line: string;
  /** The house line, or null for an older ruleset. */
  house: string | null;
  featured: boolean;
  votes: string;
  author: string;
  official: boolean;
  ruleset: CustomRuleset;
}

/** The top rows of a listing as the setup shows them. */
export function setupMarketRows(list: PublishedRuleset[]): SetupMarketRow[] {
  return list.slice(0, SETUP_MARKET_ROWS).map((r) => ({
    id: r.id,
    name: r.name,
    line: rulesetLine(r.ruleset),
    house: rulesetHouseLine(r.ruleset),
    featured: r.featured,
    votes: votesLabel(r.votes),
    author: r.mine ? "you" : authorLabel(r.author, r.official),
    official: r.official,
    ruleset: r.ruleset,
  }));
}
