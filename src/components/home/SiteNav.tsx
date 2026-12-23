"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { FtWordmark } from "@/components/ui/FtWordmark";
import { PillButton } from "@/components/ui/PillButton";
import { createAccountHref, signInHref } from "@/lib/auth/navLinks";

type Auth = { status: "unknown" } | { status: "out" } | { status: "in"; name: string };

const LINKS = [
  { label: "Story Mode", href: "/journey" },
  { label: "Practice", href: "/practice" },
  { label: "Leagues", href: "/leagues" },
  { label: "Rules", href: "/rules" },
];

const LINK_CLASS = "text-ft-text no-underline transition-colors hover:text-ft-gold";

/**
 * Top bar for felt-table pages. Auth is three-valued so nothing flashes while it loads.
 * A page that already knows the signed-in player (the lobby: the server checked the session and
 * read the seated players' profiles) passes `signedInAs`, the display name to show; the bar then
 * makes no Supabase call at all.
 */
export function SiteNav({ signedInAs }: { signedInAs?: string } = {}) {
  const [auth, setAuth] = useState<Auth>(
    signedInAs === undefined ? { status: "unknown" } : { status: "in", name: signedInAs },
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (signedInAs !== undefined) return;
    let cancelled = false;
    const set = (next: Auth) => {
      if (!cancelled) setAuth(next);
    };

    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return set({ status: "out" });
        const { data } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .single();
        set({ status: "in", name: data?.display_name ?? "Account" });
      } catch {
        set({ status: "out" });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [signedInAs]);

  // Escape closes the phone menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header>
      <div className="mx-auto flex max-w-[1180px] items-center px-4 py-[22px] min-[900px]:px-[34px]">
        <Link href="/" aria-label="Shithead home" className="flex-none">
          <FtWordmark size="nav" />
        </Link>

        <div className="ml-auto flex items-center gap-[22px]">
          <nav aria-label="Main" className="hidden gap-[22px] text-[15px] font-bold min-[700px]:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={LINK_CLASS}>
                {l.label}
              </Link>
            ))}
          </nav>

          {/* reserved space: nothing renders here until auth is known */}
          <div className="flex min-h-[44px] min-w-[96px] items-center justify-end gap-3">
            {auth.status === "out" && (
              <>
                {/* Sign in without starting a game; comes back to this page (DEV-598). Phones: in the menu. */}
                <Link href={signInHref(pathname)} className={`hidden text-[15px] font-bold min-[420px]:block ${LINK_CLASS}`}>
                  Sign in
                </Link>
                <PillButton size="sm" href="/play">
                  Play now
                </PillButton>
              </>
            )}
            {auth.status === "in" && (
              <>
                <Link
                  href="/account"
                  className={`hidden max-w-[14ch] truncate text-[15px] font-bold min-[520px]:block ${LINK_CLASS}`}
                >
                  {auth.name}
                </Link>
                <PillButton size="sm" href="/play">
                  Play
                </PillButton>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? "site-nav-menu" : undefined}
            onClick={() => setMenuOpen((o) => !o)}
            className="ft-press ft-press-sm relative grid h-10 w-10 flex-none cursor-pointer place-items-center rounded-full border-[3px] border-ft-ink bg-ft-cream text-[20px] leading-none text-ft-ink min-[700px]:hidden"
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="site-nav-menu"
          aria-label="Menu"
          className="mx-auto flex max-w-[1180px] flex-col gap-3 px-4 pb-4 text-[18px] font-bold min-[700px]:hidden"
        >
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={LINK_CLASS} onClick={() => setMenuOpen(false)}>
              {l.label}
            </Link>
          ))}
          {auth.status === "in" && (
            <Link href="/account" className={LINK_CLASS} onClick={() => setMenuOpen(false)}>
              {auth.name}
            </Link>
          )}
          {auth.status === "out" && (
            <>
              <Link href={signInHref(pathname)} className={LINK_CLASS} onClick={() => setMenuOpen(false)}>
                Sign in
              </Link>
              <Link href={createAccountHref(pathname)} className={LINK_CLASS} onClick={() => setMenuOpen(false)}>
                Create account
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
