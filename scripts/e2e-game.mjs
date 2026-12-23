#!/usr/bin/env node
/**
 * e2e-game.mjs — Live full-game integration driver
 *
 * Usage: node scripts/e2e-game.mjs
 *
 * Runs two full games end-to-end over the HTTP API:
 *   1. 2 players, Basic preset, 1 deck
 *   2. 6 players, SA preset, 2 decks, slap + reverseOnDoubles, turnSeconds 30
 *
 * Starts the dev server itself, drives it, asserts invariants, cleans up.
 */

import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

// ─── .env.local parser ──────────────────────────────────────────────────────

function loadEnv(path) {
  const env = {};
  const text = readFileSync(path, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    // Strip surrounding quotes
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

const ENV = loadEnv(new URL("../.env.local", import.meta.url).pathname);

const SUPABASE_URL = ENV.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = ENV.SUPABASE_SERVICE_ROLE_KEY;

// Extract project ref from Supabase URL for cookie name
const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
const COOKIE_NAME = `sb-${projectRef}-auth-token`;

// ─── Dev server management ───────────────────────────────────────────────────

let devServer = null;
let BASE_URL = null;

async function startDevServer() {
  console.log("  Starting Next.js dev server...");
  const cwd = new URL("..", import.meta.url).pathname;

  return new Promise((resolve, reject) => {
    devServer = spawn("npx", ["next", "dev"], {
      cwd,
      env: { ...process.env, ...ENV },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let output = "";
    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) reject(new Error("Dev server start timeout"));
    }, 60_000);

    function onData(chunk) {
      if (resolved) return;
      output += chunk.toString();
      // Match: "Local:   http://localhost:3000" or "- Local: http://localhost:3001"
      const match = output.match(/https?:\/\/localhost:(\d+)/);
      if (match) {
        resolved = true;
        clearTimeout(timeout);
        const port = match[1];
        BASE_URL = `http://localhost:${port}`;
        console.log(`  Dev server ready at ${BASE_URL}`);
        resolve(port);
      }
    }

    devServer.stdout.on("data", onData);
    devServer.stderr.on("data", onData);
    devServer.on("error", (err) => { if (!resolved) reject(err); });
    devServer.on("exit", (code) => {
      if (code !== 0 && !resolved) reject(new Error(`Dev server exited with code ${code}`));
    });
  });
}

async function waitForServer(port, maxMs = 30_000) {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://localhost:${port}/api/rooms`, {
        method: "POST",
        body: "{}",
        headers: { "Content-Type": "application/json" },
      });
      if (res.status) return;
    } catch {
      // Not ready yet
    }
    await sleep(500);
  }
  throw new Error("Server did not become responsive");
}

function stopDevServer() {
  if (devServer) {
    devServer.kill("SIGTERM");
    devServer = null;
  }
}

// ─── Auth helpers ────────────────────────────────────────────────────────────

async function adminCreateUser(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`adminCreateUser failed ${res.status}: ${body}`);
  }
  const data = await res.json();
  return data.id;
}

async function passwordGrant(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`passwordGrant failed ${res.status}: ${body}`);
  }
  return res.json();
}

/** Refresh an access token using the refresh_token. Updates session in-place. */
async function refreshSession(session) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      apikey: ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`refreshSession failed ${res.status}: ${body}`);
  }
  const fresh = await res.json();
  // Update session fields in-place so all references pick it up
  Object.assign(session, fresh);
  return session;
}

async function adminDeleteUser(userId) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    console.warn(`  adminDeleteUser ${userId} failed ${res.status}: ${body}`);
  }
}

/** Build the @supabase/ssr cookie value for a session. */
function sessionCookieValue(session) {
  // @supabase/ssr stores: base64url(JSON.stringify(session)) with a "base64-" prefix
  const json = JSON.stringify(session);
  const b64 = Buffer.from(json).toString("base64url");
  return `base64-${b64}`;
}

/**
 * Authenticated fetch — attaches the session as the @supabase/ssr cookie.
 * Automatically refreshes if the access_token is close to expiry (within 60s).
 */
async function authedFetch(session, path, init = {}) {
  // Refresh proactively if token expires within 60 seconds
  const expiresAt = session.expires_at ?? 0; // Unix seconds
  if (Date.now() / 1000 > expiresAt - 60) {
    await refreshSession(session);
  }

  const cookieVal = sessionCookieValue(session);
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${COOKIE_NAME}=${encodeURIComponent(cookieVal)}`,
    ...(init.headers || {}),
  };
  return fetch(`${BASE_URL}${path}`, { ...init, headers });
}

// ─── Supabase service client helpers ─────────────────────────────────────────

async function serviceGet(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
  });
  if (!res.ok) throw new Error(`serviceGet ${path} failed ${res.status}: ${await res.text()}`);
  return res.json();
}

async function serviceDelete(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: "DELETE",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`serviceDelete ${path} failed ${res.status}: ${body}`);
  }
}

// ─── Privacy / leak assertions ────────────────────────────────────────────────

function assertNoLeaks(view, mySeat) {
  const seats = view.seats;
  for (let i = 0; i < seats.length; i++) {
    const s = seats[i];
    if (i !== mySeat) {
      if (s.hand !== null) {
        throw new Error(`LEAK: seats[${i}].hand is not null for seat ${mySeat} viewer`);
      }
    }
    // No 'hole' key anywhere (holeCount is fine, but the raw hole array must not appear)
    if ("hole" in s) {
      throw new Error(`LEAK: seats[${i}] has 'hole' key exposed`);
    }
  }
  // drawPile must not appear in the view JSON
  if ("drawPile" in view) {
    throw new Error("LEAK: view has drawPile key");
  }
}

// ─── Random action picker ─────────────────────────────────────────────────────

function pickRandomAction(view, legal, mySeat) {
  const phase = view.phase;

  // Swap phase
  if (phase === "swap") {
    if (legal.canLockSwap) {
      // Try a swap first, then lock in
      if (legal.canSwap) {
        const mySeatView = view.seats[mySeat];
        const hand = mySeatView.hand;
        const faceUp = mySeatView.faceUp;
        if (hand && hand.length > 0 && faceUp.length > 0 && Math.random() < 0.3) {
          const handCard = hand[Math.floor(Math.random() * hand.length)];
          const faceUpCard = faceUp[Math.floor(Math.random() * faceUp.length)];
          return { type: "swapCards", handCardId: handCard.id, faceUpCardId: faceUpCard.id };
        }
      }
      return { type: "lockSwap" };
    }
    return null;
  }

  // Nomination phase
  if (phase === "aceNomination") {
    if (legal.nominationTargets.length > 0) {
      const target = legal.nominationTargets[Math.floor(Math.random() * legal.nominationTargets.length)];
      return { type: "nominate", targetSeat: target };
    }
    return null;
  }

  // Joker standoff
  if (phase === "jokerStandoff") {
    if (legal.counterJokerCardIds.length > 0) {
      // 50/50: counter or let it eat
      if (Math.random() < 0.5) {
        return { type: "counterJoker", cardId: legal.counterJokerCardIds[0] };
      }
    }
    return null;
  }

  // Slap window
  if (phase === "slapWindow") {
    if (legal.canSlap) {
      if (Math.random() < 0.7) {
        return { type: "slap" };
      }
    }
    return null;
  }

  // Turn phase
  if (phase === "turn" && view.activeSeat === mySeat) {
    if (legal.playableCardIds.length > 0) {
      const ids = legal.playableCardIds;
      const chosenId = ids[Math.floor(Math.random() * ids.length)];
      // Find the rank of the chosen card from our hand or faceUp
      const mySeatView = view.seats[mySeat];
      const allMyCards = [...(mySeatView.hand || []), ...mySeatView.faceUp];
      const chosen = allMyCards.find((c) => c.id === chosenId);
      if (chosen) {
        const sameRank = allMyCards
          .filter((c) => c.rank === chosen.rank && ids.includes(c.id));
        const count = 1 + Math.floor(Math.random() * sameRank.length);
        const toPlay = sameRank.slice(0, count).map((c) => c.id);
        return { type: "playCards", cardIds: toPlay };
      }
      return { type: "playCards", cardIds: [chosenId] };
    }

    if (legal.canBlindFlip) {
      const holeCount = view.seats[mySeat].holeCount;
      if (holeCount > 0) {
        const holeIndex = Math.floor(Math.random() * holeCount);
        return { type: "blindFlip", holeIndex };
      }
    }

    if (legal.canPickUp) {
      return { type: "pickUpPile" };
    }
  }

  return null;
}

function hasAnyLegalOption(legal) {
  return (
    legal.playableCardIds.length > 0 ||
    legal.canPickUp ||
    legal.canBlindFlip ||
    legal.canSwap ||
    legal.canLockSwap ||
    legal.nominationTargets.length > 0 ||
    legal.counterJokerCardIds.length > 0 ||
    legal.canSlap
  );
}

// ─── Determine which players need views in this step ────────────────────────
// Strategy: start by fetching only player 0's view to get phase/activeSeat,
// then fetch only the player(s) who need to act.

async function getActingPlayerViews(sessions, gameId, playerCount) {
  // Always fetch player 0's view to get overall game state
  const r0 = await authedFetch(sessions[0], `/api/games/${gameId}/view`);
  if (!r0.ok) throw new Error(`View failed for user0: ${r0.status} ${await r0.text()}`);
  const d0 = await r0.json();
  const { view: v0, seat: s0, legal: l0, serverNow } = d0;

  if (v0.phase === "finished") {
    return [{ view: v0, seat: s0, legal: l0, serverNow, playerIdx: 0 }];
  }

  const phase = v0.phase;

  // In turn phase: only the active seat player needs a view
  if (phase === "turn") {
    const activeSeat = v0.activeSeat;
    // Find which playerIdx has activeSeat
    // We need to check the seat mapping: seat in view = engine seat index
    // Player i has seat i (after compact reassignment at start)
    const actingPlayerIdx = activeSeat; // after compact seats, player i has engine seat i
    if (actingPlayerIdx === 0) {
      return [{ view: v0, seat: s0, legal: l0, serverNow, playerIdx: 0 }];
    }
    const ri = await authedFetch(sessions[actingPlayerIdx], `/api/games/${gameId}/view`);
    if (!ri.ok) throw new Error(`View failed for user${actingPlayerIdx}: ${ri.status} ${await ri.text()}`);
    const di = await ri.json();
    // Also return player 0's view for leak check and version check
    return [
      { view: v0, seat: s0, legal: l0, serverNow, playerIdx: 0 },
      { view: di.view, seat: di.seat, legal: di.legal, serverNow: di.serverNow, playerIdx: actingPlayerIdx },
    ];
  }

  // Interrupt phases: fetch all players' views to find who can act
  const views = [{ view: v0, seat: s0, legal: l0, serverNow, playerIdx: 0 }];
  for (let i = 1; i < playerCount; i++) {
    const ri = await authedFetch(sessions[i], `/api/games/${gameId}/view`);
    if (!ri.ok) throw new Error(`View failed for user${i}: ${ri.status} ${await ri.text()}`);
    const di = await ri.json();
    views.push({ view: di.view, seat: di.seat, legal: di.legal, serverNow: di.serverNow, playerIdx: i });
  }
  return views;
}

// ─── Game runner ──────────────────────────────────────────────────────────────

async function runGame(config) {
  const { label, playerCount, preset, deckCount, prison, turnSeconds } = config;
  const t0 = Date.now();
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  GAME: ${label}`);
  console.log(`${"═".repeat(60)}`);

  // 1. Create test users
  console.log(`  Creating ${playerCount} test users...`);
  const password = "TestPass123!";
  const userIds = [];
  const sessions = [];

  for (let i = 0; i < playerCount; i++) {
    const ts = Date.now();
    const email = `driver-${i}-${ts}@shithead.test`;
    const uid = await adminCreateUser(email, password);
    userIds.push(uid);
    const session = await passwordGrant(email, password);
    sessions.push(session);
    process.stdout.write(`    user${i}: ${uid.slice(0, 8)}...\n`);
  }

  // 2. User0 creates room
  console.log("  Creating room...");
  const roomBody = { preset, deckCount };
  if (prison) roomBody.prison = prison;
  if (turnSeconds !== undefined) roomBody.turnSeconds = turnSeconds;

  const createRes = await authedFetch(sessions[0], "/api/rooms", {
    method: "POST",
    body: JSON.stringify(roomBody),
  });
  if (!createRes.ok) {
    throw new Error(`Create room failed: ${createRes.status} ${await createRes.text()}`);
  }
  const { id: roomId, code } = await createRes.json();
  console.log(`  Room: ${roomId.slice(0, 8)}... code=${code}`);

  // 3. Other users join by code
  for (let i = 1; i < playerCount; i++) {
    const joinRes = await authedFetch(sessions[i], "/api/rooms/join", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    if (!joinRes.ok) {
      throw new Error(`User${i} join failed: ${joinRes.status} ${await joinRes.text()}`);
    }
    console.log(`  user${i} joined`);
  }

  // 4. User0 starts the game
  console.log("  Starting game...");
  const startRes = await authedFetch(sessions[0], `/api/rooms/${roomId}/start`, {
    method: "POST",
    body: "{}",
  });
  if (!startRes.ok) {
    throw new Error(`Start failed: ${startRes.status} ${await startRes.text()}`);
  }
  const { gameId } = await startRes.json();
  console.log(`  Game: ${gameId.slice(0, 8)}...`);

  // 5. Game loop
  const MAX_ITERS = 4000;
  let iter = 0;
  let lastVersion = -1;
  let finished = false;
  let lastPhase = "unknown";

  console.log("  Playing...");
  while (!finished && iter < MAX_ITERS) {
    iter++;

    // Fetch views (smart: only fetch players who can act)
    const playerViews = await getActingPlayerViews(sessions, gameId, playerCount);
    const { view: v0, serverNow } = playerViews[0];

    // Version must be non-decreasing
    if (v0.version < lastVersion) {
      throw new Error(`Version went backwards: ${v0.version} < ${lastVersion} at iter ${iter}`);
    }
    lastVersion = v0.version;
    lastPhase = v0.phase;

    // Check if finished
    if (v0.phase === "finished") {
      finished = true;
      console.log(`  Game finished after ${iter} iterations`);
      break;
    }

    // Privacy / leak assertions on fetched views
    for (const { view, seat } of playerViews) {
      assertNoLeaks(view, seat);
    }

    // Check deadline expiry: if the deadline has passed, post /resolve
    const turnDeadline = v0.turnDeadline || 0;
    const interruptDeadline = v0.interrupt?.deadline || 0;
    const minDeadline = Math.min(
      turnDeadline > 0 ? turnDeadline : Infinity,
      interruptDeadline > 0 ? interruptDeadline : Infinity,
    );

    if (minDeadline < Infinity && serverNow > minDeadline) {
      const resolveRes = await authedFetch(sessions[0], `/api/games/${gameId}/resolve`, {
        method: "POST",
        body: "{}",
      });
      if (!resolveRes.ok && resolveRes.status !== 409) {
        throw new Error(`Resolve failed: ${resolveRes.status} ${await resolveRes.text()}`);
      }
      continue;
    }

    // Find someone who can act
    let acted = false;
    for (const { view, seat, legal, playerIdx } of playerViews) {
      if (seat === null) continue;
      if (!hasAnyLegalOption(legal)) continue;

      const action = pickRandomAction(view, legal, seat);
      if (!action) continue;

      // Post the action
      const actionRes = await authedFetch(sessions[playerIdx], `/api/games/${gameId}/action`, {
        method: "POST",
        body: JSON.stringify(action),
      });

      if (actionRes.status === 409 || actionRes.status === 422) {
        // Racing conflict — benign, retry loop
        acted = true;
        break;
      }

      if (!actionRes.ok) {
        const body = await actionRes.text();
        throw new Error(
          `Action failed for user${playerIdx} action=${JSON.stringify(action)}: ${actionRes.status} ${body}`
        );
      }

      acted = true;
      break;
    }

    if (!acted) {
      // Nobody had a legal option — poke resolve (deadline-gated state)
      const resolveRes = await authedFetch(sessions[0], `/api/games/${gameId}/resolve`, {
        method: "POST",
        body: "{}",
      });
      if (!resolveRes.ok && resolveRes.status !== 409) {
        throw new Error(`Resolve-fallback failed: ${resolveRes.status} ${await resolveRes.text()}`);
      }
      // Brief sleep to avoid a tight loop
      await sleep(50);
    }

    if (iter % 100 === 0) {
      process.stdout.write(`    iter ${iter}, version ${lastVersion}, phase=${v0.phase}\n`);
    }
  }

  if (!finished) {
    throw new Error(`Game did not finish within ${MAX_ITERS} iterations (last phase: ${lastPhase})`);
  }

  // 6. Assert game_results via service key
  console.log("  Checking game_results...");
  const results = await serviceGet(`game_results?game_id=eq.${gameId}&select=*&order=position.asc`);

  if (results.length !== playerCount) {
    throw new Error(`Expected ${playerCount} results, got ${results.length}`);
  }

  // Positions must be 1..N
  const positions = results.map((r) => r.position).sort((a, b) => a - b);
  for (let i = 0; i < playerCount; i++) {
    if (positions[i] !== i + 1) {
      throw new Error(`Expected position ${i + 1}, got ${positions[i]}`);
    }
  }

  // Exactly one shithead
  const shitheads = results.filter((r) => r.was_shithead);
  if (shitheads.length !== 1) {
    throw new Error(`Expected exactly 1 shithead, got ${shitheads.length}`);
  }

  // Points = N - position
  for (const r of results) {
    const expected = playerCount - r.position;
    if (r.points !== expected) {
      throw new Error(`Player position ${r.position}: expected points ${expected}, got ${r.points}`);
    }
  }

  // Room back in lobby status
  const rooms = await serviceGet(`rooms?id=eq.${roomId}&select=status`);
  if (rooms[0]?.status !== "lobby") {
    throw new Error(`Room status should be 'lobby' after finish, got: ${rooms[0]?.status}`);
  }

  console.log("  Results:");
  for (const r of results) {
    const tag = r.was_shithead ? " 💩 SHITHEAD" : r.position === 1 ? " 🏆 WINNER" : "";
    console.log(`    pos ${r.position} pts ${r.points}${tag} — ${r.profile_id.slice(0, 8)}...`);
  }

  // 7. Cleanup (order matters: results → games → room_players → rooms → users)
  console.log("  Cleaning up...");
  await serviceDelete(`game_results?game_id=eq.${gameId}`);
  await serviceDelete(`games?id=eq.${gameId}`);
  await serviceDelete(`room_players?room_id=eq.${roomId}`);
  await serviceDelete(`rooms?id=eq.${roomId}`);

  for (const uid of userIds) {
    await adminDeleteUser(uid);
  }

  // Verify users gone
  for (const uid of userIds) {
    try {
      const check = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${uid}`, {
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
      });
      if (check.status === 200) {
        console.warn(`  Warning: user ${uid} still exists after delete`);
      }
    } catch {
      // fine
    }
  }

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  return { label, iterations: iter, durationS: elapsed, results };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const GAME_CONFIGS = [
  {
    label: "2-player Basic 1-deck",
    playerCount: 2,
    preset: "basic",
    deckCount: 1,
    turnSeconds: 0,
  },
  {
    label: "6-player SA 2-deck (slap+reverseOnDoubles turnSeconds=30)",
    playerCount: 6,
    preset: "sa",
    deckCount: 2,
    prison: { slap: true, reverseOnDoubles: true },
    turnSeconds: 30,
  },
];

async function main() {
  const t0 = Date.now();
  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║     Shithead API — Live Full-Game Integration Test   ║");
  console.log("╚══════════════════════════════════════════════════════╝\n");

  // Start dev server
  let port;
  try {
    port = await startDevServer();
    await waitForServer(port);
  } catch (err) {
    console.error("Failed to start dev server:", err.message);
    stopDevServer();
    process.exit(1);
  }

  const summaries = [];
  let anyFailed = false;

  for (const cfg of GAME_CONFIGS) {
    try {
      const summary = await runGame(cfg);
      summaries.push({ ...summary, passed: true });
    } catch (err) {
      console.error(`\n  FAIL: ${cfg.label}`);
      console.error(`  ${err.message}`);
      summaries.push({ label: cfg.label, passed: false, error: err.message });
      anyFailed = true;
    }
  }

  stopDevServer();

  // Print summary
  const totalElapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log("\n\n╔══════════════════════════════════════════════════════╗");
  console.log("║                    TEST SUMMARY                     ║");
  console.log("╚══════════════════════════════════════════════════════╝\n");

  for (const s of summaries) {
    if (s.passed) {
      console.log(`  ✓ PASS  ${s.label}`);
      console.log(`         iterations: ${s.iterations}, duration: ${s.durationS}s`);
      console.log(`         results: ${s.results.map((r) => `p${r.position}(${r.points}pts${r.was_shithead ? " 💩" : ""})`).join(" | ")}`);
    } else {
      console.log(`  ✗ FAIL  ${s.label}`);
      console.log(`         error: ${s.error}`);
    }
  }

  console.log(`\n  Total time: ${totalElapsed}s`);
  console.log(`  Status: ${anyFailed ? "FAIL ✗" : "PASS ✓"}\n`);

  process.exit(anyFailed ? 1 : 0);
}

main().catch((err) => {
  console.error("Unexpected error:", err);
  stopDevServer();
  process.exit(1);
});
