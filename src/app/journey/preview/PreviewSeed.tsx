"use client";

import { useEffect, useState } from "react";
import JourneyApp from "@/components/journey/JourneyApp";
import { CutsceneVideo } from "@/components/journey/CutsceneVideo";
import { DialogueScene } from "@/components/journey/DialogueScene";
import { BEATS } from "@/lib/journey/beats";
import { LEVEL_COUNT } from "@/lib/journey/levels";
import { JOURNEY_STORAGE_KEY, serializeProgress, type JourneyProgress } from "@/lib/journey/progress";
import { linesOf, SCENE_IDS, type SceneId } from "@/lib/journey/scenes";

function seed(): boolean {
  try {
    const all: JourneyProgress = {};
    for (let level = 1; level <= LEVEL_COUNT; level++) all[level] = 3;
    window.localStorage.setItem(JOURNEY_STORAGE_KEY, serializeProgress(all));
    return true;
  } catch {
    return false;
  }
}

type Playing = { kind: "scene"; id: SceneId } | { kind: "clip"; id: SceneId };

/**
 * Dev preview: three stars on every level, then the real journey app, plus a "Story" list that plays any text
 * scene or clip on demand (in story order), so the whole story can be read without replaying the game.
 */
export default function PreviewSeed() {
  const [ready, setReady] = useState(false);
  // Seed after mount (never during render), so the server and first client render both show nothing.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(seed());
  }, []);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState<Playing | null>(null);
  if (!ready) return null;
  const clipOf = (id: SceneId) => BEATS.find((b) => b.id === id)?.video;
  const clip = playing?.kind === "clip" ? clipOf(playing.id) : undefined;
  return (
    <>
      <JourneyApp account="preview" />
      <div className="fixed bottom-3 right-3 z-[60] text-[14px]">
        <button type="button" onClick={() => setOpen((v) => !v)} className="rounded-full bg-black/80 px-4 py-2 font-bold text-white">
          Story ({SCENE_IDS.length})
        </button>
        {open && (
          <ul className="mt-2 max-h-[60vh] w-64 overflow-y-auto rounded-xl bg-black/90 p-2 text-white">
            {SCENE_IDS.map((id) => (
              <li key={id} className="flex items-center gap-1 py-0.5">
                <button type="button" className="flex-1 rounded px-2 py-1 text-left hover:bg-white/15" onClick={() => setPlaying({ kind: "scene", id })}>
                  {id}
                </button>
                {clipOf(id) && (
                  <button type="button" aria-label={`Play the ${id} clip`} className="rounded px-2 py-1 hover:bg-white/15" onClick={() => setPlaying({ kind: "clip", id })}>
                    clip
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {playing?.kind === "scene" && <DialogueScene key={playing.id} lines={linesOf(playing.id)} label={playing.id} onDone={() => setPlaying(null)} />}
      {clip && <CutsceneVideo key={`clip-${playing!.id}`} video={clip} onDone={() => setPlaying(null)} />}
    </>
  );
}
