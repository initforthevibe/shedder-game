"use client";

import { useEffect, useState } from "react";
import { jokerCount, type RuleConfig } from "@/engine";
import { KINDS, TRICKS, type Trick } from "@/lib/journey/tricks";
import { isPair, type PersonalView, type Pick } from "@/lib/game/privateTricks";

interface Props {
  config: RuleConfig;
  confirm: (pair: Pick) => void | Promise<void>;
  selection?: PersonalView["selection"];
  seats: number;
  error?: string | null;
  deadline?: number;
  now?: () => number;
  quit?: () => void;
}

export function TrickPicker({ config, confirm, selection, seats, error, deadline, now, quit }: Props) {
  const [picked, setPicked] = useState<Trick[]>([]);
  const [saving, setSaving] = useState(false);
  const [seconds, setSeconds] = useState<number>();
  useEffect(() => {
    if (!deadline || !now) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((deadline - now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline, now]);
  const jokers = jokerCount(config);
  const full = jokers <= (selection?.reserved ?? 0);
  const pair = selection?.pair;
  const chosen = pair ?? picked.filter(k => k !== "startJokers" || !full);
  return (
    <main className="fixed inset-0 z-50 overflow-y-auto bg-ft-ink px-3 py-6 font-ft-body text-ft-ink">
      <section className="mx-auto max-w-xl rounded-3xl border-4 border-ft-ink bg-ft-cream p-4 sm:p-6">
        <p className="m-0 text-sm font-bold uppercase tracking-widest">
          {selection ? `${selection.ready} of ${seats} ready · ${seconds ?? "…"}s` : "Practice"}
        </p>
        <h1 className="my-2 font-ft-display text-3xl">{pair ? "Waiting for players" : "Choose two Tricks"}</h1>
        <p className="mb-4 font-medium">
          {pair ? "Your picks are locked in. The deal starts when everyone is ready." :
            "Use each once this game. Tap a pick again to change it."}
          {selection && !pair && ` If time runs out, you’ll get Extra Draw and ${jokers ? "Joker Blocker" : "Sneak Peek"}.`}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(pair ?? KINDS).map(kind => {
            const [name, hint] = TRICKS[kind];
            const active = chosen.includes(kind);
            const reason = !jokers && (kind === "blockers" || kind === "startJokers") ? "Requires Jokers in the deck."
              : !pair && kind === "startJokers" && full ? "All starting Jokers reserved." : null;
            return (
              <button key={kind} type="button" aria-pressed={active}
                disabled={!!pair || saving || !!reason || (!active && chosen.length === 2)}
                onClick={() => setPicked(active ? chosen.filter(k => k !== kind) : [...chosen, kind])}
                className="rounded-2xl border-[3px] border-ft-ink bg-ft-face px-3 py-2 text-left aria-pressed:bg-ft-gold disabled:aria-[pressed=false]:opacity-60">
                <strong className="block text-lg">{active && "✓ "}{name}</strong>
                <span className="block text-sm leading-snug">{reason ?? (kind === "startJokers" ? "Reserve one Joker for your starting hand." : hint)}</span>
              </button>
            );
          })}
        </div>
        {!pair && <div className="sticky bottom-0 flex flex-col gap-2 bg-ft-cream py-3">
          {error && <p role="alert" className="font-bold">{error}</p>}
          <button type="button" disabled={!isPair(chosen) || saving}
            onClick={async () => {
              if (!isPair(chosen)) return;
              setSaving(true);
              try { await confirm(chosen); } finally { setSaving(false); }
            }}
            className="min-h-12 rounded-2xl border-[3px] border-ft-ink bg-ft-gold font-ft-display text-xl disabled:opacity-50">
            {saving ? "Locking in…" : `Lock in · ${chosen.length}/2`}
          </button>
          {quit && <button type="button" className="min-h-11 font-bold underline" onClick={quit}>Back to setup</button>}
        </div>}
      </section>
    </main>
  );
}
