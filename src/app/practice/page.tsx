"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import PracticeSetup from "@/components/practice/PracticeSetup";
import PracticeGame from "@/components/practice/PracticeGame";
import PracticeTour from "@/components/practice/PracticeTour";
import { buildRoomConfig } from "@/lib/game/config";
import { markTourSeen, readTips } from "@/lib/game/tips/tipsPref";
import type { GameConfigState } from "@/components/play/GameConfigControls";
import { analyticsRuleset, configInput } from "@/lib/game/customRuleset";
import { lastShithead } from "@/lib/avatars";
import {
  DEFAULT_PRACTICE_OPPONENTS,
  drawPracticeTable,
  type PracticeOpponents,
  type PracticeSeat,
} from "@/lib/game/practiceBots";
import { track } from "@/lib/analytics/track";
import { loadOwnPracticeAvatar } from "@/lib/game/ownPracticeAvatar";

// Seats in PracticeGame: you, then bot-1..bot-n, n the player's pick of 1 to 3 (DEV-1257).

export default function PracticePage() {
  // useSearchParams needs a Suspense boundary or the production build fails.
  return (
    <Suspense fallback={null}>
      <Practice />
    </Suspense>
  );
}

function Practice() {
  // DEV-1282: /practice?ruleset=<id> opens the setup on a published ruleset (read once in the setup).
  const rulesetParam = useSearchParams().get("ruleset") ?? undefined;
  const [config, setConfig] = useState<GameConfigState | null>(null);
  const [gameKey, setGameKey] = useState(0); // bump to re-deal
  const [pendingTax, setPendingTax] = useState<{ winnerId: string; shitheadId: string } | undefined>();

  // The bots and pictures are drawn in the click handlers (start and PLAY AGAIN), so
  // never during render and hydration stays stable. Your picture lasts the sitting;
  // PLAY AGAIN draws fresh bots but keeps the ones the next round needs (the
  // previous shithead, who wears the mascot, and the tax winner). QUIT clears it.
  const [seats, setSeats] = useState<PracticeSeat[] | null>(null);
  // The last opponent count picked, so Quit returns to the setup with the same choice.
  const [opponents, setOpponents] = useState<PracticeOpponents>(DEFAULT_PRACTICE_OPPONENTS);
  // The previous round's shithead wears the mascot this round.
  const [prevShitheadId, setPrevShitheadId] = useState<string | null>(null);
  // The first-time tour, between "Deal me in" and the deal, once per device (tips on).
  const [touring, setTouring] = useState(false);
  // A signed-in player plays under their own picture; null while unknown or signed out (then a
  // character is drawn at random). Read once; signed out it costs no request.
  const [ownAvatar, setOwnAvatar] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadOwnPracticeAvatar().then((a) => {
      if (!cancelled) setOwnAvatar(a);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStart = (cfg: GameConfigState, count: PracticeOpponents) => {
    setOpponents(count);
    setSeats(drawPracticeTable(Math.random, undefined, { you: ownAvatar, opponents: count }));
    setPrevShitheadId(null);
    setConfig(cfg);
    const tips = readTips();
    setTouring(tips.on && !tips.tour);
    // Handlers run once per click, so Strict Mode never repeats these.
    track("practice_started", { ruleset: analyticsRuleset(cfg.ruleset) });
    track("game_started", { players: count + 1, mode: "practice", ruleset: analyticsRuleset(cfg.ruleset) });
  };

  const handlePlayAgain = (finishedOrder: string[], cfg: GameConfigState) => {
    const tax =
      cfg.prison?.losersTax && finishedOrder.length >= 2
        ? { winnerId: finishedOrder[0], shitheadId: finishedOrder[finishedOrder.length - 1] }
        : undefined;
    const shithead = lastShithead(finishedOrder);
    setPendingTax(tax);
    setPrevShitheadId(shithead);
    if (seats) setSeats(drawPracticeTable(Math.random, { previous: seats, keep: [shithead, tax?.winnerId] }));
    setGameKey((k) => k + 1);
    track("game_started", { players: seats?.length ?? opponents + 1, mode: "practice", ruleset: analyticsRuleset(cfg.ruleset) });
  };

  if (!config || !seats) {
    return <PracticeSetup onStart={handleStart} initialOpponents={opponents} initialRulesetId={rulesetParam} />;
  }
  if (touring) {
    return (
      <PracticeTour
        config={buildRoomConfig(configInput(config))}
        onDone={() => {
          markTourSeen();
          setTouring(false);
        }}
      />
    );
  }
  return (
    <PracticeGame
      key={gameKey}
      config={config}
      tax={pendingTax}
      players={seats}
      previousHolderId={prevShitheadId}
      onQuit={() => { setPendingTax(undefined); setPrevShitheadId(null); setSeats(null); setConfig(null); }}
      onPlayAgain={(finishedOrder) => handlePlayAgain(finishedOrder, config)}
    />
  );
}
