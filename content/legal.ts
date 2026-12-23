// Shared shape and facts for the legal pages (/privacy, /terms). Plain data: no React imports.

export interface LegalSection {
  heading: string;
  /** Paragraphs, rendered in order. The contact address is turned into a mailto link. */
  paragraphs?: string[];
  /** A bulleted list after the paragraphs. */
  items?: string[];
}

export interface LegalDoc {
  title: string;
  /** Shown as "Last updated <updated>". */
  updated: string;
  /** One or two short sentences under the title. */
  lede: string;
  sections: LegalSection[];
}

export const CONTACT_EMAIL = "contact@shithead.eu";
export const LEGAL_UPDATED = "4 December 2026";
