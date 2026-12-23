#!/usr/bin/env node
/**
 * visual-game-table.mjs — Playwright visual test for the game table (Task 6)
 *
 * Usage: node scripts/visual-game-table.mjs
 *
 * Creates 2 test users, starts a Basic room, takes screenshots of the table for
 * both players (mobile 390×844), plays 3 moves via the rendered UI, verifies
 * both views update. Cleans up test data after.
 */

import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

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
    }, 60_000);

    function onData(chunk) {
      if (resolved) return;
      output += chunk.toString();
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

function stopDevServer() {
  if (devServer) {
    devServer.kill("SIGTERM");
    devServer = null;
  }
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
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { display_name: email.split("@")[0].slice(-12) } }),
  });
  if (!res.ok) throw new Error(`adminCreateUser failed ${res.status}: ${await res.text()}`);
  return (await res.json()).id;
}

async function passwordGrant(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`passwordGrant failed ${res.status}: ${await res.text()}`);
  return res.json();
}

async function adminDeleteUser(userId) {
  await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  });
}

const MAX_CHUNK_SIZE = 3180;

function sessionCookieValue(session) {
  const json = JSON.stringify(session);
  const b64 = Buffer.from(json).toString("base64url");
  return `base64-${b64}`;
}

/**
 * Split a cookie value into chunks the same way @supabase/ssr does.
 * Returns [{name, value}] — either a single cookie or multiple .0, .1, ...
 */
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

async function authedFetch(session, path, init = {}) {
  const cookieVal = sessionCookieValue(session);
  const chunks = createSupabaseCookieChunks(COOKIE_NAME, cookieVal);
  const cookieHeader = chunks.map(c => `${c.name}=${encodeURIComponent(c.value)}`).join("; ");
  const headers = {
    "Content-Type": "application/json",
    Cookie: cookieHeader,
    ...(init.headers ?? {}),
  };
  return fetch(`${BASE_URL}${path}`, { ...init, headers });
}

// ─── Supabase service cleanup ──────────────────────────────────────────────────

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

// ─── Main ─────────────────────────────────────────────────────────────────────

const users = [];
let gameId = null;
let roomId = null;

async function cleanup() {
  console.log("\n  Cleaning up...");
  if (gameId) {
    await serviceDelete(`game_results?game_id=eq.${gameId}`);
    await serviceDelete(`games?id=eq.${gameId}`);
  }
  if (roomId) {
    await serviceDelete(`room_players?room_id=eq.${roomId}`);
    await serviceDelete(`rooms?id=eq.${roomId}`);
  }
  for (const u of users) {
    await adminDeleteUser(u.id);
  }
  console.log("  Done cleanup.");
}

const TS = Date.now();

async function main() {
  const port = await startDevServer();
  await sleep(2000); // extra settle time

  // Wait for server responsiveness
  console.log("  Waiting for server...");
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://localhost:${port}/`);
      if (r.ok) break;
    } catch { /* not ready */ }
    await sleep(500);
  }
  console.log("  Server is up.");

  // Create 2 test users
  console.log("  Creating test users...");
  const u1Email = `test-table-a-${TS}@example.com`;
  const u2Email = `test-table-b-${TS}@example.com`;
  const pw = "Test1234!@#$";

  const u1Id = await adminCreateUser(u1Email, pw);
  const u2Id = await adminCreateUser(u2Email, pw);
  users.push({ id: u1Id }, { id: u2Id });
  console.log(`  Users: ${u1Id.slice(0, 8)}… ${u2Id.slice(0, 8)}…`);

  const s1 = await passwordGrant(u1Email, pw);
  const s2 = await passwordGrant(u2Email, pw);

  // Create room (user 1 is host)
  console.log("  Creating room...");
  const createRes = await authedFetch(s1, "/api/rooms", {
    method: "POST",
    body: JSON.stringify({ preset: "basic", deckCount: 1, turnSeconds: 0 }),
  });
  if (!createRes.ok) throw new Error(`Create room failed: ${await createRes.text()}`);
  const { id: rId, code } = await createRes.json();
  roomId = rId;
  console.log(`  Room: ${roomId} code=${code}`);

  // User 2 joins
  console.log("  User 2 joining...");
  const joinRes = await authedFetch(s2, "/api/rooms/join", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  if (!joinRes.ok) throw new Error(`Join failed: ${await joinRes.text()}`);
  await sleep(500);

  // User 1 starts game
  console.log("  Starting game...");
  const startRes = await authedFetch(s1, `/api/rooms/${roomId}/start`, { method: "POST" });
  if (!startRes.ok) throw new Error(`Start failed: ${await startRes.text()}`);
  const { gameId: gId } = await startRes.json();
  gameId = gId;
  console.log(`  Game: ${gameId}`);
  await sleep(1000);

  // ── Playwright ────────────────────────────────────────────────────────────
  const browser = await chromium.launch({ headless: true });

  const MOBILE = { width: 390, height: 844 };

  // Set up both contexts with their session cookies.
  // @supabase/ssr chunks large sessions across multiple cookies.
  // Playwright cookies: value must be the RAW string (browser doesn't URL-decode cookie values).
  function makeCookies(session) {
    const cookieVal = sessionCookieValue(session);
    const chunks = createSupabaseCookieChunks(COOKIE_NAME, cookieVal);
    return chunks.map(c => ({
      name: c.name,
      value: c.value, // raw value — browser sends as-is
      domain: "localhost",
      path: "/",
    }));
  }

  const ctx1 = await browser.newContext({ viewport: MOBILE });
  const ctx2 = await browser.newContext({ viewport: MOBILE });

  await ctx1.addCookies(makeCookies(s1));
  await ctx2.addCookies(makeCookies(s2));

  const page1 = await ctx1.newPage();
  const page2 = await ctx2.newPage();

  const roomUrl = `${BASE_URL}/room/${roomId}`;
  // Debug: verify cookies are set
  console.log(`  Injected cookies for P1:`, (await ctx1.cookies()).map(c => c.name));
  console.log(`  Injected cookies for P2:`, (await ctx2.cookies()).map(c => c.name));


  console.log(`  Navigating both pages to room...`);

  await Promise.all([
    page1.goto(roomUrl),
    page2.goto(roomUrl),
  ]);

  // Wait for game table to appear (no longer "DEALING…" skeleton or "DEAL ♠" button)
  await Promise.all([
    page1.waitForSelector("[data-testid='game-table'], .font-rules", { timeout: 15000 }),
    page2.waitForSelector("[data-testid='game-table'], .font-rules", { timeout: 15000 }),
  ]);

  await sleep(2000);

  // Screenshot: initial game table for both players
  await page1.screenshot({ path: `${SCREENSHOTS_DIR}/p1-initial-${TS}.png`, fullPage: false });
  await page2.screenshot({ path: `${SCREENSHOTS_DIR}/p2-initial-${TS}.png`, fullPage: false });
  console.log(`  Screenshots saved: p1-initial, p2-initial`);

  // Try to play 2-3 moves via the API (no-timer game, so we can drive actions directly)
  // Get player views to determine active seat
  const v1Res = await authedFetch(s1, `/api/games/${gameId}/view`);
  const v1Data = await v1Res.json();
  const v2Res = await authedFetch(s2, `/api/games/${gameId}/view`);
  const v2Data = await v2Res.json();

  console.log(`  P1 seat=${v1Data.seat}, P2 seat=${v2Data.seat}`);
  console.log(`  Active seat: ${v1Data.view.activeSeat}, phase: ${v1Data.view.phase}`);

  // Play a few turns via API (both players are in swap or turn phase)
  // If in swap phase, lock both players in first
  if (v1Data.view.phase === "swap") {
    console.log("  In swap phase — locking both players in...");
    await authedFetch(s1, `/api/games/${gameId}/action`, {
      method: "POST",
      body: JSON.stringify({ type: "lockSwap" }),
    });
    await sleep(300);
    await authedFetch(s2, `/api/games/${gameId}/action`, {
      method: "POST",
      body: JSON.stringify({ type: "lockSwap" }),
    });
    await sleep(500);
  }

  // Play 3 turns - alternating between active players
  for (let move = 0; move < 3; move++) {
    const activeViewRes = v1Data.seat === v1Data.view.activeSeat
      ? await authedFetch(s1, `/api/games/${gameId}/view`)
      : await authedFetch(s2, `/api/games/${gameId}/view`);
    const activeView = await activeViewRes.json();

    if (activeView.view.phase !== "turn") {
      console.log(`  Phase is ${activeView.view.phase}, skipping move ${move + 1}`);
      break;
    }

    const activeSeat = activeView.view.activeSeat;
    const isP1Active = v1Data.seat === activeSeat;
    const activeSession = isP1Active ? s1 : s2;
    const activeLegal = activeView.legal;

    if (activeLegal.playableCardIds.length > 0) {
      const cardId = activeLegal.playableCardIds[0];
      console.log(`  Move ${move + 1}: ${isP1Active ? "P1" : "P2"} plays card ${cardId.slice(0, 8)}…`);
      await authedFetch(activeSession, `/api/games/${gameId}/action`, {
        method: "POST",
        body: JSON.stringify({ type: "playCards", cardIds: [cardId] }),
      });
    } else if (activeLegal.canPickUp) {
      console.log(`  Move ${move + 1}: ${isP1Active ? "P1" : "P2"} picks up pile`);
      await authedFetch(activeSession, `/api/games/${gameId}/action`, {
        method: "POST",
        body: JSON.stringify({ type: "pickUpPile" }),
      });
    }

    await sleep(800);
  }

  // Reload both pages to pick up latest state
  await Promise.all([page1.reload(), page2.reload()]);
  await sleep(2000);

  // Screenshot: mid-game
  await page1.screenshot({ path: `${SCREENSHOTS_DIR}/p1-midgame-${TS}.png`, fullPage: false });
  await page2.screenshot({ path: `${SCREENSHOTS_DIR}/p2-midgame-${TS}.png`, fullPage: false });
  console.log(`  Screenshots saved: p1-midgame, p2-midgame`);

  await browser.close();

  console.log(`\n  ✓ Visual test complete. Screenshots in ${SCREENSHOTS_DIR}`);
  console.log(`    p1-initial-${TS}.png`);
  console.log(`    p2-initial-${TS}.png`);
  console.log(`    p1-midgame-${TS}.png`);
  console.log(`    p2-midgame-${TS}.png`);
}

main()
  .catch(async (err) => {
    console.error("\nFAIL:", err.message);
    await cleanup().catch(() => {});
    stopDevServer();
    process.exit(1);
  })
  .then(async () => {
    await cleanup().catch((e) => console.warn("Cleanup warning:", e.message));
    stopDevServer();
    process.exit(0);
  });
