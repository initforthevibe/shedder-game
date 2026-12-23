import { analyticsConfig, posthogHosts } from "./helpers";
import { identityFor, type Identity } from "./identity";
import { scrubEvent } from "./scrub";
import { abortInit, beginInit, setSink } from "./track";

/**
 * The signed-in player's identity, read from the session cookie the browser already holds (no
 * request unless the token has to be refreshed), or null: signed out, a browser that asked not to
 * be tracked, or anything going wrong. Never throws.
 */
async function readIdentity(): Promise<{ identity: Identity | null; onSignOut: (fn: () => void) => void }> {
  const none = { identity: null, onSignOut: () => {} };
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    const identity = identityFor(data.session?.user, {
      doNotTrack: nav.doNotTrack,
      globalPrivacyControl: nav.globalPrivacyControl,
    });
    if (!identity) return none;
    return {
      identity,
      onSignOut: (fn) => {
        supabase.auth.onAuthStateChange((event) => {
          if (event === "SIGNED_OUT") fn();
        });
      },
    };
  } catch {
    return none;
  }
}

/**
 * Starts PostHog, but only when a key is given. Without one the posthog-js chunk is never
 * fetched, nothing is initialised and nothing touches the network. Events fired before the chunk
 * has loaded are buffered (up to 20); the first pageview is captured by init itself.
 *
 * Two modes (DEV-903, owner 2026-11-24). A signed-out visitor is cookieless and anonymous: no
 * cookies, no storage, no identify. A signed-in player is identified by their random account id
 * only (never an email or name), with everything kept in memory: nothing is written to the device,
 * so there is nothing to consent to store. The mode is chosen once per full page load; a player who
 * signs in without one is identified from the next. A browser that sends Do Not Track or Global
 * Privacy Control is never identified.
 */
export async function initAnalytics(env: { key: string | undefined; host: string | undefined }): Promise<void> {
  const config = analyticsConfig(env);
  if (!config) return;
  // From here track() buffers (up to 20 events) until the SDK chunk has loaded.
  beginInit();
  try {
    const { identity, onSignOut } = await readIdentity();
    const { default: posthog } = await import("posthog-js");
    const origin = window.location.origin;
    posthog.init(config.key, {
      // Same-origin reverse proxy (src/app/ingest), so blockers do not drop events and cookies
      // never go anywhere near PostHog.
      api_host: "/ingest",
      ui_host: posthogHosts(config.host).ui,
      defaults: "2026-05-30",
      ...(identity
        ? {
            // Signed in: identified, in memory only. No person exists until identify() runs.
            persistence: "memory" as const,
            person_profiles: "identified_only" as const,
            // Runs before the first pageview, so that event already belongs to the player.
            loaded: (ph: { identify: (id: string, props: Record<string, unknown>) => void }) =>
              ph.identify(identity.id, { ...identity.props }),
          }
        : {
            // No cookies and no storage: PostHog derives an anonymous, daily-rotating id on the
            // server. The project setting "Cookieless tracking" must be on or these events are dropped.
            cookieless_mode: "always" as const,
          }),
      // Pageviews and pageleave only: no element autocapture, dead clicks, heatmaps, replay, surveys.
      autocapture: false,
      capture_dead_clicks: false,
      enable_heatmaps: false,
      capture_pageview: "history_change",
      capture_pageleave: true,
      disable_session_recording: true,
      disable_surveys: true,
      // Remote project settings must not switch on anything we decided against.
      capture_performance: false,
      disable_product_tours: true,
      disable_conversations: true,
      // Stops /flags from being called at all (verified in @posthog/browser-common feature-flags:
      // reloadFeatureFlags returns early). Remote config still loads from /array/<token>/config.
      // It is also privacy work: a /flags request body carries unscrubbed initial person
      // properties (url, referrer), so do not remove it. advanced_disable_flags is deliberately
      // not used: it would stop the remote config from loading too.
      advanced_disable_feature_flags: true,
      // The Logs extension can be switched on by remote project config, ignores the options above,
      // posts console output to /i/v1/logs outside capture() (so before_send never sees it) and
      // attaches the full location.href. A beforeSend that returns null drops every record, for
      // both console capture and captureLog. The /ingest proxy refuses /i/v1/logs as well.
      // (disable_external_dependency_loading would also block it, but it blocks the exception
      // autocapture bundle too.)
      logs: { beforeSend: () => null },
      internal_or_test_user_hostname: null,
      // Uncaught errors and unhandled rejections.
      capture_exceptions: true,
      // Strip tokens, names, emails and ids from every URL, path and exception message.
      before_send: (event) => scrubEvent(event, origin),
    });
    if (identity) onSignOut(() => posthog.reset());
    setSink({
      capture: (name, props) => void posthog.capture(name, props),
      captureException: (error) => void posthog.captureException(error),
    });
  } catch {
    abortInit(); // analytics must never break the app
  }
}
