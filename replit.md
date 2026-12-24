# Défi Quatre

Tournoi arcade en français, solo ou jusqu’à dix joueurs en ligne : fruits à trancher, dix questions IA de culture générale, dix plats du monde à situer, puis un puzzle photo à reconstituer.

## Run & Operate

- Managed workflows: `artifacts/api-server: API Server` and `artifacts/defi-quatre: web`.
- `pnpm --filter @workspace/api-server run test` — unit tests for the scoring and game state machine
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/defi-quatre` — French UI, interactive canvas/SVG mini-games and sound effects.
- `artifacts/api-server/src/lib/game-*` — authoritative rules, quiz generation and private state types.
- `artifacts/api-server/src/routes/game.ts` — room creation, joining, polling and actions.
- `lib/api-spec/openapi.yaml` — API source of truth.
- `lib/db/src/schema/game-rooms.ts` — durable room state.

## Architecture decisions

- Polling only writes when the phase, the host or a 4 s presence heartbeat changes; plain reads take no row lock. The client asks again exactly at each deadline (`pollDelay`) and estimates the server clock from the fastest replies (`src/lib/clock.ts`).
- Rooms open at once: the quiz is written in the background (`quizPendingSince` in the room state) while players are in the lobby or slicing fruit. "Next" after the fruit waits for it, and shows the error if generation failed. A quiz being played is never replaced.
- Other players' picks are masked in API responses until the answer is revealed.
- Polling with server timestamps rather than process-local WebSockets keeps rooms compatible with scaled instances and lets reloads recover state. PostgreSQL row locks serialize simultaneous actions.
- Nicknames and unguessable per-player session capabilities are guest game identities, not user accounts. Never expose stored token hashes or quiz solutions prematurely.
- Quiz questions are generated using Replit AI Integrations for OpenAI, schema-validated, and cached briefly to reduce startup latency and credit use. Generation failures are visible, never disguised with a static quiz.
- Scores are calculated by the server; clients submit a choice, never a point value.

## Product

- Home, invitation links/codes, readiness lobby, shared countdown, live scores, stage rankings, final scores, replay/rematch and rules.
- All players receive the same quiz, fruit sequence and puzzle within a room. A rematch prepares a fresh quiz and puzzle.
- Four stages: 35s fruit; ten 10s quiz questions; 50s for ten dish photos (5s each); 45s photo puzzle.
- Fruits: banana 100, apple 50, grapes 150, watermelon 20, orange 80, strawberry 120; chili subtracts 100 and can make scores negative. Different fruit sizes affect hit areas. 64 fruits come in waves that tighten (`FRUIT_LAUNCHES`), each type once per run of seven; the server accepts a cut up to 400 ms late for slow networks. `fruit-engine.ts` draws pre-rendered 3D atlases (`public/fruits`, 8 columns: 24 turning frames, then 8 frames of a half) with gravity, juice and stains; `fruit-art.ts` is the fallback while they load. The server and browser share deterministic types, sizes and points.
- Puzzle: 3x3 photo (animals, statues, monuments, cars), players swap two pieces; faster completion earns more, up to 2000 minus 40 per elapsed second (rounded), minimum 200; unfinished earns zero. The server holds each player's arrangement; the client queues swaps in order. Photos in `public/puzzle`, credits in `puzzle-credits.json`.
- Quiz: 100 points for a correct answer plus a time-based bonus up to 900 points; incorrect and missing answers get zero.
- Dishes: photo plus three countries; 100 points plus up to 900 for speed. The bank in `game-dishes.ts` spans five continents; photos (neutral filenames) live in `public/plats` with required Wikimedia credits in `photo-credits.json`.
- Stage four is this image puzzle (replaces the pigeon maze).

## User preferences

- The game must be interactive and online multiplayer, accept up to ten players (raised from four at the user's request), and show a ranking after every stage.
- Keep the entire experience in French, including commands and scoring help.
- The AI quiz is general culture for all levels, balanced across continents and peoples (replaces the earlier sports-only quiz). Ten questions, ten seconds each, speed-based scoring. Never replace questions during an ongoing quiz.
- Quiz questions must not reveal their correct answer in the wording.
- Stage three is guessing the country of origin of a dish from a photo (replaces darts): three choices, five seconds, faster is better.
- Gifts are virtual, as the user confirmed: reward the first two in rankings of four or more players and only the winner in two-player rankings, at each stage and at the final podium. No monetary value or score bonuses.
- Enable sound effects, background music, transition jingles and applause after every stage. Respect browser autoplay rules and the player's saved mute choice.

## Gotchas

- A round uses the full-screen `.arena` layout and must fit without scrolling. Check 360x600, 390x780, sideways 800x360 and 1366x720. Variants `short:` and `flat:` target small and sideways phones.
- Project classes (`.ticket`, `.btn-arcade`…) live in `@layer components`, so Tailwind utilities override them.
- Fonts are self-hosted in `public/fonts` (SIL OFL). Do not add Google Fonts links back.
- AI generation uses billable Replit credits and can take longer on the first room.
- Each AI question is validated and independently audited; approved ones accumulate across up to three attempts, then ten are chosen with at most three per continent. AI review is not external source verification.
- Bound generation/audit to 105 seconds so a failure returns JSON before the observed 120-second preview request timeout.
- API responses must omit session hashes and unrevealed quiz answers.
- Publish the frontend and API together; a static-only frontend cannot provide online rooms.
- Development schema changes are applied to managed production through Replit publishing, not startup DDL.
- Audio is synthesized locally; one audio-clock music scheduler runs after the first user gesture. Stop scheduled nodes on mute/hidden tabs, and vary the soundtrack by game phase.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
