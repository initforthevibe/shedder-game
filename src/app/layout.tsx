import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { TrackWelcomeFinished } from "@/components/analytics/TrackWelcomeFinished";
import "./globals.css";
import { figtree, lilita } from "./fonts";
import { LegacyTableCleanup } from "@/components/analytics/LegacyTableCleanup";
import { CleanCopyBoundary } from "@/components/copy/CleanCopyBoundary";
import { copyText, displayText, isCleanCopyAtBuild } from "@/lib/copy/clean";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteGraph } from "@/lib/seo/jsonLd";
import { HOME_DESCRIPTION } from "@/lib/seo/site";

const SITE_URL = "https://www.shithead.eu";
/** The tab title, and what a shared link shows. */
// A build with NEXT_PUBLIC_CLEAN_COPY=on (DEV-597) uses the clean strings; inside the Shedder wrapper the
// page is cleaned after hydration (CleanCopyBoundary) because the user agent is not known to a static page.
const CLEAN = isCleanCopyAtBuild();
const SITE_TITLE = copyText("site.title", CLEAN);
// The default description for pages without their own: what the site is (SEO), not the tagline.
const DESCRIPTION = displayText(HOME_DESCRIPTION, CLEAN);
const APP_NAME = copyText("site.name", CLEAN);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: "%s | shithead.eu",
  },
  description: DESCRIPTION,
  applicationName: APP_NAME,
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: APP_NAME,
    title: SITE_TITLE,
    description: DESCRIPTION,
    // The image comes from src/app/opengraph-image.tsx (and twitter-image.tsx).
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#120826",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${lilita.variable} ${figtree.variable}`}
      >
        <JsonLd data={siteGraph()} />
        {children}
        <LegacyTableCleanup />
        <CleanCopyBoundary />
        <Suspense fallback={null}>
          <TrackWelcomeFinished />
        </Suspense>
      </body>
    </html>
  );
}
