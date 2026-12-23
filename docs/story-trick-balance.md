# Story Mode Trick balance

Each cell uses the same 500 seeds for that level. All 44,000 simulations finished with zero rejected bot moves. Regular tables count a non-last finish as a pass. Bosses require first place.

## Pass rate by equipped pair

Defaults mean no Tricks on regular tables and Starting Joker plus Joker Blocker on bosses. The simulated player uses the average policy, takes half of available steal opportunities and varies moves to break loops. Percentages describe simulations, not measured player outcomes. A few percentage points can be sampling noise.

| Level | Defaults | None | Peek + Mulligan | Second Thoughts + Lucky Draw | Peek + Second Chance | Lucky Draw + Second Chance | Peek | Mulligan + Extra Draw |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 79.2% | 79.2% | 81.6% | 80.0% | 82.6% | 83.8% | 82.0% | 80.6% |
| 2 | 67.6% | 67.6% | 78.2% | 71.0% | 73.6% | 75.0% | 71.2% | 72.8% |
| 3 | 78.2% | 78.2% | 81.2% | 79.2% | 83.0% | 81.2% | 81.2% | 80.0% |
| 4 | 76.8% | 76.8% | 79.6% | 77.0% | 79.0% | 80.6% | 80.0% | 77.8% |
| 5 | 51.0% | 37.0% | 39.8% | 33.0% | 41.8% | 44.0% | 38.8% | 41.6% |
| 6 | 59.2% | 32.2% | 33.8% | 24.6% | 36.2% | 38.2% | 33.2% | 33.0% |
| 7 | 72.8% | 72.8% | 82.6% | 75.8% | 77.0% | 78.6% | 75.4% | 80.2% |
| 8 | 46.8% | 34.2% | 35.4% | 27.8% | 36.2% | 36.0% | 35.6% | 34.0% |
| 9 | 61.8% | 36.8% | 40.4% | 30.0% | 39.4% | 38.4% | 39.8% | 37.0% |
| 10 | 42.6% | 34.8% | 38.4% | 32.8% | 37.4% | 40.2% | 36.2% | 32.8% |
| 11 | 49.0% | 34.6% | 39.8% | 29.2% | 37.8% | 36.2% | 37.4% | 36.8% |

## Interpretation

- On levels 3, 4 and 7, where both are available on arrival, Sneak Peek and Mulligan raised the mean pass rate from 75.9% to 81.1%. Level 7 saw the largest increase, 9.8 percentage points.
- The Joker pair averaged 51.7% across bosses, compared with 34.9% unequipped. It was the strongest tested boss option on every level.
- The reference player uses Lucky Draw when stuck, then trades a weak card for the first playable face-up card when stuck again. This can leave a weak card for later. That pair averaged 29.6% against bosses. The results only cover this strategy and the tested combinations.
- Level 1 with no Tricks produced a forced pickup in 409 of 500 deals and a burn of at least 11 cards in 64. These are first-game opportunities for permanent rewards, including on losses.

## Availability

Sneak Peek unlocks after level 1, Mulligan after 2, Extra Draw after 3, both Joker Tricks after 4 and Second Chance after 5. Earlier rows with those Tricks represent replays. The two challenge Tricks can be equipped from the game after they are earned. The simulation tests each pair independently and does not model a whole campaign.

## Reproduce

```sh
TRICK_GAMES=500 npx vitest run src/lib/journey/__tests__/trickBalance.test.ts --reporter=verbose --disableConsoleIntercept
```

Each output row contains the level, the equipped pairs and one array per pair with pass count, win count, deals earning Second Thoughts, deals earning Lucky Draw, stalls and rejected bot moves. A null pair selects the defaults.
