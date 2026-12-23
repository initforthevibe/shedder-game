# Shithead

The card game Shithead (also called Palace, Karma or Idiot), playable in the browser.
This is the source code of [shithead.eu](https://www.shithead.eu): a rules site, practice
against bots, live multiplayer rooms, leagues and a single-player Story Mode.

## How it is built

- **Next.js** (App Router), **TypeScript**, **Tailwind CSS v4**, tests with **Vitest**.
- **Supabase** for sign-in, Postgres and Realtime.
- **A pure game engine** in `src/engine/`: `createGame`, `applyAction`, `legalActions`,
  `viewFor`. No React, Supabase or Next imports, and heavily unit-tested.
- **Live games are server-authoritative.** Browsers send moves to `src/app/api/games/[id]/`;
  the server applies them with the engine, saves them in one versioned database write and
  broadcasts each player only their own view. Browsers never decide a live move.
- **Practice and Story Mode run in the browser** with the same engine and a bot policy
  (`src/lib/game/botMove.ts`), so they work without a server.
- **Database security lives in the migrations** (`supabase/migrations/`): row-level
  security on every table, with SQL checks in `supabase/verification/`.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in your own Supabase project
npm run dev                   # http://localhost:3000
```

Apply the migrations in `supabase/migrations/` to your Supabase project in order. Practice
mode (`/practice`) works without signing in.

```bash
npm test            # unit tests
npx tsc --noEmit    # type check
npm run build       # production build
```

Some code comments refer to design documents that are not part of this repository.

## Licence

The code is MIT (see `LICENSE`). Pictures, video, the name and the logo are not licensed,
and the sounds and emote images are not included: see `NOTICE.md`.
