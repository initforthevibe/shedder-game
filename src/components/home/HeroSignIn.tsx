"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { signInHref } from "@/lib/auth/navLinks";

/**
 * "Already a player? Sign in" under the hero buttons (DEV-598), shown only to a signed-out visitor.
 * It reads the local session (no network call) and renders nothing until that is known, so a signed-in
 * player never sees it and nothing jumps. Signing in brings you back to the homepage.
 */
export function HeroSignIn() {
  const [out, setOut] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await createClient().auth.getSession();
        if (!cancelled) setOut(!data.session);
      } catch {
        if (!cancelled) setOut(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  if (!out) return null;
  return (
    <>
      {" "}
      Already a player?{" "}
      <Link href={signInHref("/")} className="font-extrabold text-ft-gold underline underline-offset-2">
        Sign in
      </Link>
    </>
  );
}
