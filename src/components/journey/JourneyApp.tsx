"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics/track";
import { avatarUrl, MASCOT_KEY } from "@/lib/avatars";
import { beatToPlay, catchUpBeats, isEndingScene, rewatchBeat, withCatchUp, type Beat } from "@/lib/journey/beats";
import { loadOwnPracticeAvatar } from "@/lib/game/ownPracticeAvatar";
import { introFor, introToPlay, parseSeenIntros, SEEN_INTROS_KEY, type BossIntro as Intro } from "@/lib/journey/bossIntros";
import { levelById } from "@/lib/journey/levels";
import { isUnlocked, type JourneyProgress } from "@/lib/journey/progress";
import type { SceneEnd } from "@/lib/journey/sceneFlow";
import { sceneToPlay, linesOf, type SceneId } from "@/lib/journey/scenes";
import { getJourneyProgress, setJourneyProgress, useJourneyProgress } from "@/lib/journey/store";
import { unlockedFromJourney } from "@/lib/journey/unlocks";
import { journeyTable, type JourneyTable } from "@/lib/journey/table";
import { greetingFor, restingLevel, walkBetween, type Walk } from "@/lib/journey/walk";
import { BossIntro } from "./BossIntro";
import { CutsceneVideo } from "./CutsceneVideo";
import { DialogueScene } from "./DialogueScene";
import JourneyGame from "./JourneyGame";
import { useChallenges } from "./useChallenges";
import { TRICKS, type Trick } from "@/lib/journey/tricks";
import { LevelSheetView } from "./LevelSheetView";
import { MapView } from "./MapView";
import { useJourneySync } from "./useJourneySync";
import { useSeenScenes } from "./useSeenScenes";
import { useLayoutKind } from "./useLayoutKind";
import { openJourneySave, type JourneySave } from "@/lib/journey/recovery";
import { dealTransport, openSyncedDeal, type SyncStatus } from "@/lib/journey/dealSync";
import { reconcileProgress } from "@/lib/journey/merge";

type Slot = Pick<ReturnType<typeof openJourneySave>, "resume" | "write">;

export default function JourneyApp({ account }: { account: string }) {
  return <JourneyRecovery key={account} account={account} />;
}

// Decide which checkpoint to open before mounting a table or starting a scene.
function JourneyRecovery({ account }: { account: string }) {
  const [slot, setSlot] = useState<Slot | null>(null);
  const [status, setStatus] = useState<SyncStatus>("ready");
  useEffect(() => {
    let cancelled = false;
    let synced: ReturnType<typeof openSyncedDeal> | undefined;
    const retry = () => {
      if (!document.hidden) void synced?.refresh();
    };
    async function load() {
      let storage: Storage | null = null;
      try { storage = window.localStorage; } catch { /* cloud only */ }
      if (account === "preview") {
        try {
          if (storage) return setSlot(openJourneySave(account, storage));
        } catch { /* preview stays local */ }
        return setSlot({ resume: null, write: () => false });
      }
      const api = dealTransport(account);
      const remote = await api.read().catch(() => null);
      if (cancelled) return;
      synced = openSyncedDeal(account, storage, remote, api, setStatus);
      if (synced.resume) {
        // A terminal checkpoint can render its result before the progress
        // request returns on a fresh phone. Restore its prerequisites first.
        const { merged, writeLocal } = reconcileProgress(getJourneyProgress(), synced.resume.before);
        if (writeLocal) setJourneyProgress(merged);
      }
      setSlot(synced);
    }
    void load();
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return () => {
      cancelled = true;
      synced?.dispose();
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [account]);

  if (status === "conflict") return (
    <div className="grid min-h-dvh place-content-center gap-4 bg-ft-ink p-6 text-center text-ft-cream">
      <p>Story Mode changed on another device or tab.</p>
      <button className="arcade-btn arcade-btn--primary" onClick={() => window.location.reload()}>Load latest game</button>
    </div>
  );
  if (!slot) return <p role="status" className="grid min-h-dvh place-content-center bg-ft-ink text-ft-cream">Checking saved game…</p>;
  return (
    <>
      {status !== "ready" && (
        <p role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[70] bg-ft-cream px-4 py-1 text-center text-sm font-bold text-ft-ink">
          {status === "offline" ? "Cloud save unavailable. Keep playing here until sync returns." : "Device storage unavailable. Keep this tab open."}
        </p>
      )}
      <JourneySession account={account} slot={slot} />
    </>
  );
}

interface Playing {
  resume?: JourneySave;
  table: JourneyTable;
  /** Bumped on every start so a retry deals a fresh game. */
  key: number;
  /** The progress at the start of this game. */
  before: JourneyProgress;
}

/**
 * The journey screens (DEV-594): the road, the level sheet over it, and a level being played. All
 * state is in memory and in the device's local progress. A signed-in player (the journey needs an account)
 * wears their own picture, read once from their `profiles` row like practice does (DEV-661); a random
 * character is the fallback when it cannot be read.
 * Tables are drawn in the click handlers (never in render), and your picture lasts the sitting.
 *
 * Story beats (DEV-906): a pass always comes back to the map. There the mist lifts first, then the pending beat
 * plays (its clip, when it has one, then Grandma's call), and only then does your picture walk to the next stop
 * and its host greet you. Beats are derived from the progress and the seen scenes (`beatToPlay`), so a reload
 * shows a pending beat and a replay or a loss shows none.
 */
function JourneySession({ slot, account }: { slot: Slot; account: string }) {
  const resume = slot.resume;
  const [saveFailed, setSaveFailed] = useState(false);
  const save = (next: JourneySave | null) => {
    if (!slot.write(next)) setSaveFailed(true);
  };
  const { progress } = useJourneyProgress();
  useJourneySync();
  const layout = useLayoutKind();
  const challenges = useChallenges(account);
  // Dialogue scenes (DEV-825): the prologue the first time /journey opens with no progress (derived, below), and
  // Grandma's intro the first time level 1 is opened, before its sheet (`after` opens the sheet).
  const scenes = useSeenScenes();
  const [scene, setScene] = useState<{ id: SceneId; after?: () => void } | null>(null);
  const [sheet, setSheet] = useState<{ level: number } | null>(null);
  // A clip watched again from the level card or sheet (DEV-906): never touches seen state, text or the walk.
  const [rewatch, setRewatch] = useState<Beat | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(() =>
    resume ? { table: resume.table, before: resume.before, key: 1, resume } : null,
  );
  // Boss intros (DEV-762): the intro on screen (before a fight, or a replay from the sheet) and the bosses this
  // device has already met (local only; the first Play on a boss level shows it).
  const [intro, setIntro] = useState<{ intro: Intro; then?: { level: number; brought: Trick[] } } | null>(null);
  const [seenIntros, setSeenIntros] = useState<Set<number>>(() => {
    try {
      return parseSeenIntros(window.localStorage.getItem(SEEN_INTROS_KEY));
    } catch {
      return new Set();
    }
  });
  // The walk to play on the road after a level was passed, and the host's greeting once it ends (DEV-767).
  const [walk, setWalk] = useState<Walk | null>(null);
  const [greeting, setGreeting] = useState<{ speaker: string; text: string } | null>(null);
  // The walk whose mist has lifted (a beat may start), and the beat whose clip has ended (its text is next).
  const [lifted, setLifted] = useState<Walk | null>(null);
  const [clipDone, setClipDone] = useState<string | null>(null);
  // Where your picture stands on the map window (DEV-894): the level you last played, so a replay of a
  // beaten level brings you back to it. Memory only; the window starts at the frontier without it.
  const [stand, setStand] = useState<number | null>(resume?.table.level.id ?? null);
  const [youAvatar, setYouAvatar] = useState<string | undefined>(resume?.table.seats[0].avatar);
  // Your own picture, once: a character key or an uploaded photo; null while unknown or when unreadable.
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

  const markIntroSeen = (level: number) => {
    const next = new Set(seenIntros).add(level);
    setSeenIntros(next);
    try {
      window.localStorage.setItem(SEEN_INTROS_KEY, JSON.stringify([...next]));
    } catch {
      // memory only
    }
  };

  const start = (level: number, brought: Trick[] = []) => {
    if (!isUnlocked(level, progress)) return;
    const first = introToPlay(level, seenIntros);
    if (first) {
      setSheet(null);
      setIntro({ intro: first, then: { level, brought } });
      return;
    }
    begin(level, brought);
  };

  const begin = (level: number, brought: Trick[] = []) => {
    if (!isUnlocked(level, progress)) return;
    const table = journeyTable(level, 1, Math.random, { youAvatar: ownAvatar ?? youAvatar, equipped: brought });
    if (!table) return;
    setYouAvatar(table.seats[0].avatar);
    setStand(level);
    setPlaying((cur) => ({ table, key: (cur?.key ?? 0) + 1, before: progress }));
    setSheet(null);
  };

  const openLevel = (level: number) => {
    if (!levelById(level)) return;
    const open = () => setSheet({ level });
    const id = scenes.ready ? sceneToPlay({ kind: "level-open", level }, scenes.seen) : null;
    if (id) setScene({ id, after: open });
    else open();
  };

  const prologue = scenes.ready ? sceneToPlay({ kind: "journey-open", hasProgress: Object.keys(progress).length > 0 }, scenes.seen) : null;

  // Story beats: decided on the seen set plus the old-player catch-up, which is then stored (one push).
  const catchUpKey = scenes.ready ? catchUpBeats(progress, scenes.seen).join(",") : "";
  const { markSeen } = scenes;
  useEffect(() => {
    if (catchUpKey) markSeen(catchUpKey.split(",") as SceneId[]);
  }, [catchUpKey, markSeen]);
  const beat: Beat | null = scenes.ready ? beatToPlay(progress, withCatchUp(progress, scenes.seen)) : null;
  // The walk waits for the beat (and for the seen scenes to be known); the beat waits for the mist.
  const holdWalk = walk !== null && (!scenes.ready || beat !== null);
  const beatOn = beat !== null && !rewatch && !scene && !prologue && !sheet && (walk === null || lifted === walk);
  const clipOn = beatOn && beat.video !== undefined && clipDone !== beat.id;
  const beatScene = beatOn && !clipOn ? beat.scene : null;

  const shownScene = scene?.id ?? prologue ?? beatScene;
  const endScene = (end: SceneEnd) => {
    if (!shownScene) return;
    scenes.markSeen(shownScene);
    track("journey_scene", end.outcome === "skipped" ? { id: shownScene, outcome: "skipped", line: end.line } : { id: shownScene, outcome: "finished" });
    const after = scene?.after;
    setScene(null);
    after?.();
  };

  if (playing) {
    return (
      <>
        {saveFailed && (
          <p role="status" className="fixed inset-x-0 top-0 z-[70] bg-ft-cream px-4 py-1 text-center text-sm font-bold text-ft-ink">
            Cannot save this game on this device. Keep this tab open to finish.
          </p>
        )}
        {challenges.notice.length > 0 && (
          <p role="status" className="pointer-events-none fixed inset-x-0 top-14 z-[110] bg-ft-gold p-3 text-center font-bold text-ft-ink">
            Trick unlocked · {challenges.notice.map(k => TRICKS[k][0]).join(" + ")}
          </p>
        )}
        <JourneyGame
          analytics={account !== "preview"}
          onUnlock={challenges.unlock}
          resume={playing.resume}
          save={save}
          key={playing.key}
          table={playing.table}
          before={playing.before}
          onRoad={() => {
            save(null);
            setWalk(walkBetween(playing.before, progress));
            setLifted(null);
            setGreeting(null);
            setPlaying(null);
          }}
          onRetry={(clean) => start(playing.table.level.id, clean ? [] : playing.table.equipped ?? (playing.table.level.boss ? ["blockers", "startJokers"] : []))}
        />
      </>
    );
  }

  const sheetLevel = sheet ? levelById(sheet.level) : null;
  return (
    <>
      <MapView
        progress={progress}
        onOpen={openLevel}
        onWatch={(level) => setRewatch(rewatchBeat(level, progress))}
        keysActive={!sheet && !shownScene && !clipOn && !rewatch}
        walker={{
          // The walk only ends when the walker lands, so there is always a picture: the mascot when none is known yet.
          src: avatarUrl(ownAvatar ?? youAvatar ?? "") ?? avatarUrl(MASCOT_KEY),
          rest: Math.min(stand ?? restingLevel(progress), restingLevel(progress)),
          walk,
          onWalkEnd: () => {
            if (!walk) return;
            const g = greetingFor(walk.to);
            setWalk(null);
            setStand(walk.to);
            setGreeting(g);
          },
          greeting,
          onGreetingDone: () => setGreeting(null),
          hold: holdWalk,
          onLifted: () => setLifted(walk),
        }}
      />
      {clipOn && beat?.video && (
        <CutsceneVideo
          key={beat.id}
          video={beat.video}
          onDone={(outcome) => {
            track("journey_video", { id: beat.id, outcome });
            setClipDone(beat.id);
          }}
        />
      )}
      {shownScene && (
        <DialogueScene
          key={shownScene}
          lines={linesOf(shownScene)}
          label={isEndingScene(shownScene) ? "The ending" : shownScene === beatScene ? "Grandma is calling" : "The story so far"}
          unlocked={unlockedFromJourney(progress)}
          onDone={endScene}
        />
      )}
      {sheet && sheetLevel && (
        <LevelSheetView
          level={sheetLevel}
          progress={progress}
          key={sheet.level}
          earned={challenges.earned}
          offline={challenges.offline}
          onPlay={start}
          onClose={() => setSheet(null)}
          onWatch={() => setRewatch(rewatchBeat(sheet.level, progress))}
          onIntro={seenIntros.has(sheet.level) && introFor(sheet.level) ? () => setIntro({ intro: introFor(sheet.level)! }) : undefined}
          desktop={layout.desktop}
          landscape={layout.landscape}
        />
      )}
      {intro && (
        <BossIntro
          key={`intro-${intro.intro.level}`}
          intro={intro.intro}
          onDone={(outcome) => {
            track("journey_video", { id: `boss-${intro.intro.level}`, outcome, ...(intro.then ? {} : { source: "rewatch" as const }) });
            const then = intro.then;
            setIntro(null);
            if (then) {
              markIntroSeen(then.level);
              begin(then.level, then.brought);
            }
          }}
        />
      )}
      {/* Last in the tree, so it draws over an open level sheet (same layer). */}
      {rewatch?.video && (
        <CutsceneVideo
          key={`rewatch-${rewatch.id}`}
          video={rewatch.video}
          onDone={(outcome) => {
            track("journey_video", { id: rewatch.id, outcome, source: "rewatch" });
            setRewatch(null);
          }}
        />
      )}
    </>
  );
}
