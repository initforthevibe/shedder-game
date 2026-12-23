/**
 * The Apple App Site Association file (DEV-597): lets iOS open shithead.eu links in the Shedder app
 * (universal links) and share passkeys between the site and the app (`webcredentials`). Pure: the
 * route reads the env and hands it here. Without both ids the file lists no app, so it is
 * harmless until the owner has an Apple developer account (see the readiness spec).
 */

/** The paths the app opens. Never `/auth/*` (the emailed link must finish in the browser session) or `/api/*`. */
export const UNIVERSAL_LINK_PATHS = ["/room/*", "/leagues/*", "/journey", "/join", "/login"] as const;

export interface AasaInput {
  teamId?: string | null;
  bundleId?: string | null;
}

export interface Aasa {
  applinks: { details: { appIDs: string[]; components: { "/": string }[] }[] };
  webcredentials?: { apps: string[] };
}

/** A Team ID is ten letters or digits; a bundle id is reverse-DNS. Anything else counts as missing. */
function clean(value: string | null | undefined, pattern: RegExp): string | null {
  const v = (value ?? "").trim();
  return pattern.test(v) ? v : null;
}

export function buildAasa(input: AasaInput): Aasa {
  const team = clean(input.teamId, /^[A-Z0-9]{10}$/);
  const bundle = clean(input.bundleId, /^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/);
  if (!team || !bundle) return { applinks: { details: [] } };
  const appId = `${team}.${bundle}`;
  return {
    applinks: {
      details: [{ appIDs: [appId], components: UNIVERSAL_LINK_PATHS.map((p) => ({ "/": p })) }],
    },
    webcredentials: { apps: [appId] },
  };
}

/** The response both association paths send: JSON, no redirect, a short cache. */
export function aasaResponse(input: AasaInput): Response {
  return new Response(JSON.stringify(buildAasa(input)), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}
