import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/pageMetadata";

// The practice page is a client component, so its metadata lives in this layout.
export const metadata: Metadata = pageMetadata("/practice");

export default function PracticeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
