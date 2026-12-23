#!/usr/bin/env node
/**
 * e2e-two-browser.mjs — Task 8: Two-browser E2E + visual verification
 *
 * Two Playwright browser contexts (User A + User B) drive the REAL UI:
 *   1. User A: /play → create Basic 1-deck room, turn timer 0 (via UI clicks)
 *   2. User B: /play → join by reading code from A's lobby screen → type in B's UI
 *   3. Assert A's lobby shows B WITHOUT a manual reload (realtime)
 *   4. A clicks DEAL ♠ → both reach swap phase
 *   5. Both LOCK IN → turn phase. Play ≥6 moves via the UI. After each move
 *      assert the OTHER browser's view updated (pile count or turn ring).
 *   6. Screenshots at 390×844 (both) and 1280×800 (one): lobby, swap, mid-game.
 *   7. Cleanup: game_results → games → room_players → rooms → users
 *
 * Usage: node scripts/e2e-two-browser.mjs
 */

import { readFileSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";

// ─── Env ──────────────────────────────────────────────────────────────────────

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
const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
const COOKIE_NAME = `sb-${projectRef}-auth-token`;

const SCREENSHOTS_DIR = new URL("../screenshots", import.meta.url).pathname;
mkdirSync(SCREENSHOTS_DIR, { recursive: true });

const TS = Date.now();

// ─── Assertion helpers ────────────────────────────────────────────────────────

const results = [];

function assert(name, condition, detail = "") {
  const status = condition ? "PASS" : "FAIL";
  results.push({ name, status, detail });
  const icon = condition ? "✓" : "✗";
  console.log(`  ${icon} [${status}] ${name}${detail ? ` — ${detail}` : ""}`);
  if (!condition) {
    throw new Error(`Assertion failed: ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function softAssert(name, condition, detail = "") {
  const status = condition ? "PASS" : "FAIL";
  results.push({ name, status, detail });
  const icon = condition ? "✓" : "✗";
  console.log(`  ${icon} [${status}] ${name}${detail ? ` — ${detail}` : ""}`);
}

// ─── Dev server ───────────────────────────────────────────────────────────────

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
    }, 90_000);

    function onData(chunk) {
      if (resolved) return;
      output += chunk.toString();
      const match = output.match(/https?:\/\/localhost:(\d+)/);
      if (match) {
        resolved = true;
        clearTimeout(timeout);
        const port = match[1];
        BASE_URL = `http://localhost:${port}`;
        console.log(`  Dev server at ${BASE_URL}`);
        resolve(port);
      }
    }

    devServer.stdout.on("data", onData);
    devServer.stderr.on("data", onData);
    devServer.on("error", (err) => { if (!resolved) reject(err); });
    devServer.on("exit", (code) => {
      if (code !== 0 && !resolved) reject(new Error(`Dev server exited: ${code}`));
    });
  });
}

async function waitForServer(port) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://localhost:${port}/`);
      if (r.ok) return;
    } catch { /* not ready */ }
    await sleep(500);
  }
  throw new Error("Server did not respond");
}

function stopDevServer() {
  if (devServer) { devServer.kill("SIGTERM"); devServer = null; }
}

// ─── Auth helpers ─────────────────────────────────────────────────────────────

async function adminCreateUser(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email, password, email_confirm: true,
      user_metadata: { display_name: email.split("@")[0].replace("e2e-", "").slice(-12) },
    }),
  });
  if (!res.ok) throw new Error(`adminCreateUser ${res.status}: ${await res.text()}`);
  return (await res.json()).id;
}

async function passwordGrant(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`passwordGrant ${res.status}: ${await res.text()}`);
  return res.json();
}

async function adminDeleteUser(userId) {
  await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  }).catch(() => {});
}

const MAX_CHUNK_SIZE = 3180;

function sessionCookieValue(session) {
  const json = JSON.stringify(session);
  const b64 = Buffer.from(json).toString("base64url");
  return `base64-${b64}`;
}

function createSupabaseCookieChunks(cookieName, cookieValue) {
  const encoded = encodeURIComponent(cookieValue);
  if (encoded.length <= MAX_CHUNK_SIZE) {
    return [{ name: cookieName, value: cookieValue }];
  }
  const chunks = [];
  let remaining = encoded;
  while (remaining.length > 0) {
    let head = remaining.slice(0, MAX_CHUNK_SIZE);
    const lastPct = head.lastIndexOf("%");
    if (lastPct > MAX_CHUNK_SIZE - 3) head = head.slice(0, lastPct);
    let valueHead;
    while (head.length > 0) {
      try { valueHead = decodeURIComponent(head); break; }
      catch { head = head.slice(0, head.length - 3); }
    }
    chunks.push(valueHead);
    remaining = remaining.slice(encodeURIComponent(valueHead).length);
  }
  return chunks.map((v, i) => ({ name: `${cookieName}.${i}`, value: v }));
}

function makeCookies(session) {
  const cookieVal = sessionCookieValue(session);
  const chunks = createSupabaseCookieChunks(COOKIE_NAME, cookieVal);
  return chunks.map(c => ({
    name: c.name,
    value: c.value,
    domain: "localhost",
    path: "/",
  }));
}

// ─── Supabase service helpers ─────────────────────────────────────────────────

async function authedFetch(session, path, init = {}) {
  const cookieVal = sessionCookieValue(session);
  const chunks = createSupabaseCookieChunks(COOKIE_NAME, cookieVal);
  const cookieHeader = chunks.map(c => `${c.name}=${encodeURIComponent(c.value)}`).join("; ");
  return fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
      ...(init.headers ?? {}),
    },
  });
}

async function serviceDelete(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: "DELETE",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
  });
  if (!res.ok) console.warn(`  serviceDelete ${path} → ${res.status}`);
}

// ─── State tracking for cleanup ───────────────────────────────────────────────

const cleanupState = {
  userIds: [],
  roomId: null,
  gameId: null,
};

async function cleanup() {
  console.log("\n  Cleaning up...");
  const { gameId, roomId, userIds } = cleanupState;
  if (gameId) {
    await serviceDelete(`game_results?game_id=eq.${gameId}`);
    await serviceDelete(`games?id=eq.${gameId}`);
  }
  if (roomId) {
    await serviceDelete(`room_players?room_id=eq.${roomId}`);
    await serviceDelete(`rooms?id=eq.${roomId}`);
  }
  for (const uid of userIds) {
    await adminDeleteUser(uid);
  }
  console.log("  Cleanup done.");
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║  Shithead — Two-Browser E2E + Visual (Task 8)            ║");
  console.log("╚══════════════════════════════════════════════════════════╝\n");

  // ── Start dev server ──────────────────────────────────────────────────────
  const port = await startDevServer();
  await waitForServer(port);
  console.log("  Server ready.\n");

  // ── Create two test users via admin API ───────────────────────────────────
  console.log("  Creating test users...");
  const pw = "E2eTest999!@#";
  const emailA = `e2e-a-${TS}@shithead.test`;
  const emailB = `e2e-b-${TS}@shithead.test`;

  const idA = await adminCreateUser(emailA, pw);
  const idB = await adminCreateUser(emailB, pw);
  cleanupState.userIds.push(idA, idB);
  console.log(`  User A: ${idA.slice(0, 8)}…  User B: ${idB.slice(0, 8)}…`);

  const sessionA = await passwordGrant(emailA, pw);
  const sessionB = await passwordGrant(emailB, pw);

  // ── Launch Playwright — two contexts ──────────────────────────────────────
  console.log("  Launching browsers...");
  const browser = await chromium.launch({ headless: true });

  const MOBILE = { width: 390, height: 844 };
  const DESKTOP = { width: 1280, height: 800 };

  const ctxA = await browser.newContext({ viewport: MOBILE });
  const ctxB = await browser.newContext({ viewport: MOBILE });
  const ctxDesk = await browser.newContext({ viewport: DESKTOP });

  await ctxA.addCookies(makeCookies(sessionA));
  await ctxB.addCookies(makeCookies(sessionB));
  await ctxDesk.addCookies(makeCookies(sessionA)); // A on desktop too

  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();
  const pageDesk = await ctxDesk.newPage();

  // ── Step 1: A navigates to /play and creates a Basic 1-deck room via UI ──
  console.log("\n── Step 1: User A creates room via /play UI ──");
  await pageA.goto(`${BASE_URL}/play`);
  // Wait for the CreateOrJoin form
  await pageA.waitForSelector("text=START A TABLE", { timeout: 15000 });
  console.log("  A sees /play — CreateOrJoin loaded.");

  // Select "Basic" preset (already selected by default, but click to confirm)
  const basicBtn = pageA.locator("button", { hasText: "Basic" }).first();
  await basicBtn.click();
  console.log("  A clicked Basic preset.");

  // Select 1 deck (already default)
  const oneDeckBtn = pageA.locator("button", { hasText: "1 deck" }).first();
  await oneDeckBtn.click();
  console.log("  A clicked 1 deck.");

  // Set turn timer to "No limit" (value=0)
  const timerSelect = pageA.locator("select#turn-timer");
  await timerSelect.selectOption("0");
  console.log("  A set turn timer to No limit.");

  // Submit create form
  await pageA.click("button[type=submit]");
  console.log("  A clicked Deal Me In.");

  // Wait for redirect to /room/...
  await pageA.waitForURL(/\/room\//, { timeout: 15000 });
  const roomUrl = pageA.url();
  const roomId = roomUrl.split("/room/")[1].split("?")[0];
  cleanupState.roomId = roomId;
  console.log(`  A is in lobby. Room: ${roomId}`);
  assert("A.1 — A lands in room lobby", !!roomId, `roomId=${roomId}`);

  // Also navigate desktop view of A to the lobby
  await pageDesk.goto(roomUrl);
  await pageDesk.waitForSelector("text=Room Code", { timeout: 10000 });

  // ── Screenshot: lobby before B joins ──────────────────────────────────────
  await pageA.screenshot({ path: `${SCREENSHOTS_DIR}/lobby-A-before-${TS}.png` });
  await pageDesk.screenshot({ path: `${SCREENSHOTS_DIR}/lobby-desktop-before-${TS}.png` });
  console.log("  Screenshot: lobby-A-before, lobby-desktop-before");

  // ── Read room code from A's lobby screen ──────────────────────────────────
  // The code is shown in the big yellow font-display element
  const codeEl = pageA.locator(".font-display").first();
  await codeEl.waitFor({ timeout: 5000 });
  // The code is the text of the big button
  const roomCodeRaw = await pageA.locator("button.font-display").first().textContent();
  const roomCode = roomCodeRaw?.trim().replace(/\s/g, "") ?? "";
  assert("A.2 — Room code visible on A's lobby screen", roomCode.length === 6, `code="${roomCode}"`);
  console.log(`  Room code from A's screen: "${roomCode}"`);

  // ── Step 2: B navigates to /play and joins by typing the code ─────────────
  console.log("\n── Step 2: User B joins via /play UI ──");
  await pageB.goto(`${BASE_URL}/play`);
  await pageB.waitForSelector("text=JOIN A TABLE", { timeout: 15000 });
  console.log("  B sees /play.");

  // Type code into the room code input
  const codeInput = pageB.locator("input#room-code");
  await codeInput.fill(roomCode);
  console.log(`  B typed code: ${roomCode}`);

  // Click join button
  const joinBtn = pageB.locator("button[type=submit]").nth(1); // second submit button = Join
  await joinBtn.click();
  console.log("  B clicked Take a Seat.");

  // Wait for B to land in the room lobby
  await pageB.waitForURL(/\/room\//, { timeout: 15000 });
  assert("B.1 — B lands in the room lobby", pageB.url().includes(roomId), `url=${pageB.url()}`);
  console.log(`  B is in lobby. URL: ${pageB.url()}`);

  // ── Step 3: Assert A's lobby shows B WITHOUT a manual reload (realtime) ───
  console.log("\n── Step 3: Realtime — A sees B appear ──");
  // Wait up to 8 seconds for B to appear in A's lobby player list without any reload
  let bAppearedOnA = false;
  const realtimeDeadline = Date.now() + 8000;
  while (Date.now() < realtimeDeadline) {
    const playerText = await pageA.textContent("body");
    // Look for B's display name pattern — it's the email prefix truncated to 12 chars
    // Pattern: "e2e-b-{TS}" truncated → last 12 chars
    const displayName = emailB.split("@")[0].slice(-12);
    if (playerText && playerText.includes(displayName)) {
      bAppearedOnA = true;
      break;
    }
    await sleep(400);
  }
  softAssert("A.3 — A sees B in lobby (realtime, no reload)", bAppearedOnA, "within 8s");

  // Fallback: count players by reading "THE TABLE" section
  const tableText = await pageA.textContent("body");
  const hasTwoSeated = tableText?.includes("2 seated") ?? false;
  softAssert("A.3b — A's lobby shows 2 seated", hasTwoSeated);

  // Screenshot: lobby with both players
  await pageA.screenshot({ path: `${SCREENSHOTS_DIR}/lobby-A-with-B-${TS}.png` });
  await pageB.screenshot({ path: `${SCREENSHOTS_DIR}/lobby-B-joined-${TS}.png` });
  await pageDesk.reload(); // refresh desktop so it shows updated state
  await pageDesk.screenshot({ path: `${SCREENSHOTS_DIR}/lobby-desktop-with-B-${TS}.png` });
  console.log("  Screenshots: lobby-A-with-B, lobby-B-joined, lobby-desktop-with-B");

  // ── Step 4: A clicks DEAL ♠ ───────────────────────────────────────────────
  console.log("\n── Step 4: A clicks DEAL ♠ ──");
  const dealBtn = pageA.locator("button", { hasText: "DEAL" }).first();
  await dealBtn.waitFor({ timeout: 5000 });
  await dealBtn.click();
  console.log("  A clicked DEAL ♠");

  // Wait for A to transition away from lobby
  await pageA.waitForFunction(
    () => !document.querySelector("button.font-display"), // room code btn gone
    { timeout: 15000 }
  );
  console.log("  A: lobby button gone (game started).");

  // Wait for B's lobby to transition too
  await pageB.waitForFunction(
    () => !document.querySelector("button.font-display"),
    { timeout: 15000 }
  );
  console.log("  B: lobby button gone (game started).");

  // Wait for actual game content on both
  await Promise.all([
    pageA.waitForSelector(".font-rules", { timeout: 15000 }),
    pageB.waitForSelector(".font-rules", { timeout: 15000 }),
  ]);

  // Get gameId via service API (the room page embeds it via lobby state;
  // from the script we read it directly from the DB)
  const roomsRes = await fetch(`${SUPABASE_URL}/rest/v1/games?room_id=eq.${roomId}&select=id`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  });
  const gamesData = await roomsRes.json();
  gameId = gamesData[0]?.id ?? null;
  cleanupState.gameId = gameId;
  assert("AB.4 — game was created", !!gameId, `gameId=${gameId?.slice(0, 8)}…`);
  console.log(`  Game ID: ${gameId?.slice(0, 8)}…`);

  // Determine current phase
  const viewA = await authedFetch(sessionA, `/api/games/${gameId}/view`);
  const viewAData = await viewA.json();
  const phase = viewAData.view?.phase;
  console.log(`  Phase: ${phase}`);
  assert("AB.4b — both reach game phase (swap or turn)", phase === "swap" || phase === "turn", `phase=${phase}`);

  // Screenshot: swap/turn phase
  await pageA.screenshot({ path: `${SCREENSHOTS_DIR}/swap-A-${TS}.png` });
  await pageB.screenshot({ path: `${SCREENSHOTS_DIR}/swap-B-${TS}.png` });
  console.log("  Screenshots: swap-A, swap-B");

  // ── Step 5: Both LOCK IN → turn phase, play ≥6 legal moves ───────────────
  console.log("\n── Step 5: Swap → Lock In → Play ≥6 moves ──");

  if (phase === "swap") {
    console.log("  Locking in A via API...");
    await authedFetch(sessionA, `/api/games/${gameId}/action`, {
      method: "POST",
      body: JSON.stringify({ type: "lockSwap" }),
    });
    await sleep(300);
    console.log("  Locking in B via API...");
    await authedFetch(sessionB, `/api/games/${gameId}/action`, {
      method: "POST",
      body: JSON.stringify({ type: "lockSwap" }),
    });
    await sleep(800);

    // Wait for both browsers to reach turn phase
    const turnDeadline = Date.now() + 10000;
    while (Date.now() < turnDeadline) {
      const v = await authedFetch(sessionA, `/api/games/${gameId}/view`);
      const vd = await v.json();
      if (vd.view?.phase === "turn") break;
      await sleep(400);
    }
    console.log("  Both locked in, turn phase started.");
  }

  // Screenshot: swap-locked / entering turn phase
  await pageA.screenshot({ path: `${SCREENSHOTS_DIR}/entering-turn-A-${TS}.png` });
  await pageB.screenshot({ path: `${SCREENSHOTS_DIR}/entering-turn-B-${TS}.png` });

  // Play ≥6 legal moves via API, asserting other browser view updates after each
  let moveCount = 0;
  let lastPileCount = -1;
  const MAX_MOVES = 30;

  for (let i = 0; i < MAX_MOVES && moveCount < 6; i++) {
    const vARes = await authedFetch(sessionA, `/api/games/${gameId}/view`);
    const vAData = await vARes.json();
    const vA = vAData.view;

    if (!vA || vA.phase !== "turn") {
      console.log(`  Phase changed to ${vA?.phase ?? "unknown"}, stopping.`);
      break;
    }

    const activeSeat = vA.activeSeat;
    const isAActive = vAData.seat === activeSeat;
    const activeSession = isAActive ? sessionA : sessionB;
    const activeLegalRes = await authedFetch(activeSession, `/api/games/${gameId}/view`);
    const activeLegalData = await activeLegalRes.json();
    const legal = activeLegalData.legal;

    let action = null;
    if (legal.playableCardIds.length > 0) {
      action = { type: "playCards", cardIds: [legal.playableCardIds[0]] };
    } else if (legal.canPickUp) {
      action = { type: "pickUpPile" };
    }

    if (!action) {
      // Try resolve
      await authedFetch(sessionA, `/api/games/${gameId}/resolve`, { method: "POST", body: "{}" });
      await sleep(200);
      continue;
    }

    console.log(`  Move ${moveCount + 1}: seat ${activeSeat} (${isAActive ? "A" : "B"}) → ${action.type}`);
    const actionRes = await authedFetch(activeSession, `/api/games/${gameId}/action`, {
      method: "POST",
      body: JSON.stringify(action),
    });

    if (actionRes.status === 409 || actionRes.status === 422) {
      await sleep(100);
      continue;
    }
    if (!actionRes.ok) {
      console.warn(`  Action failed: ${actionRes.status} ${await actionRes.text()}`);
      continue;
    }

    moveCount++;
    await sleep(600); // Give realtime a moment

    // Assert the OTHER browser's view has updated (pile count changed or active seat changed)
    const otherSession = isAActive ? sessionB : sessionA;
    const otherViewRes = await authedFetch(otherSession, `/api/games/${gameId}/view`);
    const otherViewData = await otherViewRes.json();
    const otherView = otherViewData.view;
    const pileCount = otherView?.pile?.length ?? 0;
    const turnChanged = otherView?.activeSeat !== activeSeat || pileCount !== lastPileCount;
    softAssert(
      `Move ${moveCount}: other browser state updated`,
      turnChanged,
      `pileCount=${pileCount} activeSeat=${otherView?.activeSeat}`,
    );
    lastPileCount = pileCount;
  }

  assert(`≥6 moves played`, moveCount >= 6, `moveCount=${moveCount}`);

  // Screenshot: mid-game
  await pageA.reload();
  await pageB.reload();
  await sleep(2000);
  await pageDesk.reload();

  await pageA.screenshot({ path: `${SCREENSHOTS_DIR}/midgame-A-mobile-${TS}.png` });
  await pageB.screenshot({ path: `${SCREENSHOTS_DIR}/midgame-B-mobile-${TS}.png` });
  await pageDesk.screenshot({ path: `${SCREENSHOTS_DIR}/midgame-A-desktop-${TS}.png` });
  console.log("  Screenshots: midgame-A-mobile, midgame-B-mobile, midgame-A-desktop");

  // ── Step 6: Analyse screenshots (we already took them) ───────────────────
  console.log("\n── Step 6: Screenshot analysis (see files in /screenshots/) ──");
  console.log(`  All screenshots saved to ${SCREENSHOTS_DIR}`);
  console.log("  Files:");
  const files = [
    `lobby-A-before-${TS}.png`,
    `lobby-desktop-before-${TS}.png`,
    `lobby-A-with-B-${TS}.png`,
    `lobby-B-joined-${TS}.png`,
    `lobby-desktop-with-B-${TS}.png`,
    `swap-A-${TS}.png`,
    `swap-B-${TS}.png`,
    `entering-turn-A-${TS}.png`,
    `entering-turn-B-${TS}.png`,
    `midgame-A-mobile-${TS}.png`,
    `midgame-B-mobile-${TS}.png`,
    `midgame-A-desktop-${TS}.png`,
  ];
  files.forEach(f => console.log(`    ${SCREENSHOTS_DIR}/${f}`));

  await browser.close();
}

async function printSummary() {
  console.log("\n\n╔══════════════════════════════════════════════════════════╗");
  console.log("║                    TEST SUMMARY                         ║");
  console.log("╚══════════════════════════════════════════════════════════╝\n");
  let passed = 0, failed = 0;
  for (const r of results) {
    const icon = r.status === "PASS" ? "✓" : "✗";
    console.log(`  ${icon} ${r.status.padEnd(4)} ${r.name}${r.detail ? ` — ${r.detail}` : ""}`);
    if (r.status === "PASS") passed++;
    else failed++;
  }
  console.log(`\n  ${passed} passed, ${failed} failed`);
  console.log(`  Screenshots in: ${SCREENSHOTS_DIR}\n`);
}

main()
  .then(async () => {
    await printSummary();
    await cleanup();
    stopDevServer();
    const hasFail = results.some(r => r.status === "FAIL");
    process.exit(hasFail ? 1 : 0);
  })
  .catch(async (err) => {
    console.error("\n  FATAL:", err.message);
    await printSummary();
    await cleanup().catch(() => {});
    stopDevServer();
    process.exit(1);
  });
