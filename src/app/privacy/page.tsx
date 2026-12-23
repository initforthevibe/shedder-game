import type { Metadata, Viewport } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { PRIVACY } from "../../../content/privacy";

export const metadata: Metadata = pageMetadata("/privacy");

export const viewport: Viewport = { themeColor: "#24104a" };

export default function PrivacyPage() {
  return <LegalPage doc={PRIVACY} />;
}
