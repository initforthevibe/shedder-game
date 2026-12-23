"use client";

import { useRouter } from "next/navigation";
import { ErrorScreen } from "@/components/ErrorScreen";

// Route-level boundary: keeps the root layout, reports the error to analytics. Retrying also
// refreshes server data, so a failed server render is fetched again rather than replayed.
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return <ErrorScreen error={error} reset={reset} refresh={() => router.refresh()} />;
}
