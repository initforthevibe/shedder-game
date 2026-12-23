import type { Metadata, Viewport } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { TERMS } from "../../../content/terms";

export const metadata: Metadata = pageMetadata("/terms");

export const viewport: Viewport = { themeColor: "#24104a" };

export default function TermsPage() {
  return <LegalPage doc={TERMS} />;
}
