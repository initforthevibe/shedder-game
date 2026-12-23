"use client";

import "./globals.css";
import { figtree, lilita } from "./fonts";
import { ErrorScreen } from "@/components/ErrorScreen";

// Last-resort boundary: replaces the root layout, so it brings its own html and body.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className={`${lilita.variable} ${figtree.variable}`}>
        <ErrorScreen error={error} reset={reset} />
      </body>
    </html>
  );
}
