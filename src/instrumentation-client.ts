import { initAnalytics } from "@/lib/analytics/init";

// Runs in the browser before the app hydrates. Inert unless NEXT_PUBLIC_POSTHOG_KEY is set.
// The two variables are read here with literal names so Next inlines them at build time.
void initAnalytics({
  key: process.env.NEXT_PUBLIC_POSTHOG_KEY,
  host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
});
