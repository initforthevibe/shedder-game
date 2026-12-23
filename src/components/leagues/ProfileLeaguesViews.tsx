import Link from "next/link";
import { FeltSwitch } from "@/components/ui/FeltSwitch";
import type { MyProfileLeague, ProfileLeague } from "@/lib/leagues/privacy";
import { Chip, ErrorBox, FELT_FOCUS, VisibilityChip } from "./parts";

/**
 * Leagues on someone else's profile (spec 5.5): name and level only, no standings, role or member count.
 * Each name links to the league page, which shows the viewer what an outsider may see.
 */
export function ProfileLeaguesView({ leagues, name }: { leagues: ProfileLeague[]; name: string }) {
  return (
    <section aria-labelledby="leagues-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="leagues-title" className="font-ft-display text-[24px] font-normal leading-none">
        Leagues
      </h2>
      {leagues.length === 0 ? (
        <p className="mt-3 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/70">
          {name} is not showing any leagues.
        </p>
      ) : (
        <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
          {leagues.map((league) => (
            <li key={league.id}>
              <Link
                href={`/leagues/${league.id}`}
                className={`flex min-h-[44px] items-center justify-between gap-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-3 py-2 text-ft-ink no-underline shadow-[3px_3px_0_#1a1340] ${FELT_FOCUS}`}
              >
                <span className="min-w-0 flex-1 break-words font-ft-display text-[18px] leading-tight">{league.name}</span>
                <VisibilityChip visibility={league.level} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** One member's "show this league on my profile" switch. Default on; presentational. */
export function ShowOnProfileView({
  on,
  busy,
  error,
  onToggle,
  label = "Show on my profile",
}: {
  on: boolean;
  busy: boolean;
  error: string | null;
  onToggle: () => void;
  label?: string;
}) {
  return (
    <div>
      <div aria-busy={busy} className={busy ? "pointer-events-none opacity-70" : undefined}>
        <FeltSwitch label={label} on={on} onToggle={onToggle} tone="card" />
      </div>
      {error && (
        <div className="mt-2">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}
    </div>
  );
}

export type ProfileLeaguesSettingsState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ok"; rows: MyProfileLeague[] };

/**
 * The account page's "Leagues on your profile" section: each league you are in with a switch. A league
 * you hide also drops you from the list outsiders see on a private league's page. Members always see
 * all members.
 */
export function ProfileLeaguesSettingsView({
  state,
  busyId,
  errors,
  onToggle,
}: {
  state: ProfileLeaguesSettingsState;
  busyId: string | null;
  errors: Record<string, string>;
  onToggle: (id: string) => void;
}) {
  // Nothing to choose: an older answer without the choice, or no leagues at all, shows no section.
  if (state.kind === "ok" && state.rows.length === 0) return null;
  return (
    <section aria-labelledby="profile-leagues-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="profile-leagues-title" className="font-ft-display text-[26px] font-normal leading-none">
        Leagues on your profile
      </h2>
      <p className="mt-3 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/75">
        People who can open your profile see the leagues you show here, by name and level. A league you hide is also left
        out of the member list that outsiders see.
      </p>
      {state.kind === "loading" && (
        <p role="status" className="mt-3 font-ft-body text-[15px] font-bold text-ft-ink/60">
          Loading your leagues...
        </p>
      )}
      {state.kind === "error" && (
        <div className="mt-3">
          <ErrorBox>{state.message}</ErrorBox>
        </div>
      )}
      {state.kind === "ok" && (
        <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
          {state.rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 break-words font-ft-display text-[20px] leading-tight">{row.name}</span>
                <Chip tone="face">{row.showOnProfile ? "Shown" : "Hidden"}</Chip>
              </div>
              <ShowOnProfileView
                on={row.showOnProfile}
                busy={busyId === row.id}
                error={errors[row.id] || null}
                onToggle={() => onToggle(row.id)}
                label={`Show ${row.name}`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
