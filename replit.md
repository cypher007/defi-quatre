# Défi Quatre

Tournoi arcade en français, solo ou jusqu’à quatre joueurs en ligne : fruits à trancher, dix questions IA, dix fléchettes, puis un pigeon à libérer dans un labyrinthe.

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

- Polling with server timestamps rather than process-local WebSockets keeps rooms compatible with scaled instances and lets reloads recover state. PostgreSQL row locks serialize simultaneous actions.
- Nicknames and unguessable per-player session capabilities are guest game identities, not user accounts. Never expose stored token hashes or quiz solutions prematurely.
- Quiz questions are generated using Replit AI Integrations for OpenAI, schema-validated, and cached briefly to reduce startup latency and credit use. Generation failures are visible, never disguised with a static quiz.
- Scores are calculated by the server; darts use the player's bounded aim coordinates at release, never a submitted point value.

## Product

- Home, invitation links/codes, readiness lobby, shared countdown, live scores, stage rankings, final scores, replay/rematch and rules.
- All players receive the same quiz, fruit sequence and maze within a room. A rematch prepares a fresh quiz and maze.
- Four stages: 35s fruit; ten 10s quiz questions; 45s for ten darts; 70s maze (key first, then cage).
- Quiz: 100 points for a correct answer plus a time-based bonus up to 900 points; incorrect and missing answers get zero.
- Darts: hold the mouse button/finger, aim and release; arrows aim with keyboard, release Space/Enter to throw. The server scores the aimed location.
- Maze: guide the player's pigeon by dragging/holding a finger or mouse toward adjacent cells; keyboard and directional pad remain supported. Walls and the key requirement remain server-authoritative.

## User preferences

- The game must be interactive and online multiplayer, accept up to four players, and show a ranking after every stage.
- Keep the entire experience in French, including commands and scoring help.
- The AI quiz must cover sports only, across multiple disciplines. Preserve ten questions, ten seconds per question, and the speed-based scoring. Never replace questions during an ongoing quiz.
- Gifts are virtual, as the user confirmed: reward the first two in four-player rankings and only the winner in two-player rankings, at each stage and at the final podium. No monetary value or score bonuses.
- Enable sound effects, background music, transition jingles and applause after every stage. Respect browser autoplay rules and the player's saved mute choice.

## Gotchas

- AI generation uses billable Replit credits and can take longer on the first room.
- API responses must omit session hashes and unrevealed quiz answers.
- Publish the frontend and API together; a static-only frontend cannot provide online rooms.
- Development schema changes are applied to managed production through Replit publishing, not startup DDL.
- Audio is synthesized locally; one audio-clock music scheduler runs after the first user gesture. Stop scheduled nodes on mute/hidden tabs, and vary the soundtrack by game phase.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
