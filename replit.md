# Défi Quatre

Tournoi arcade en français ou en anglais, solo ou jusqu’à dix joueurs en ligne. L’hôte choisit quatre jeux parmi neuf : fruits, quiz, plats, puzzle, drapeaux, Citoyens d’Afrique, calcul, mémoire, lettres.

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

- `lib/game-rules` — rules shared by the server and the browser: game list, durations, levels, fruit, scores, badges.
- `artifacts/defi-quatre` — bilingual UI. Every text is written `tr("français", "English")` (`src/lib/i18n.ts`). One component per kind of game in `src/components/stages`.
- `artifacts/api-server/src/lib/game-*` — authoritative rules, content banks, quiz generation and private state types. `bank-general.ts` and `bank-citizen.ts` hold the reserve questions in both languages.
- `artifacts/api-server/src/lib/accounts.ts`, `badges.ts`, `src/routes/account.ts` — optional accounts, records and badges.
- `artifacts/api-server/src/routes/game.ts` — room creation, joining, settings, polling and actions.
- `lib/api-spec/openapi.yaml` — API source of truth.
- `lib/db/src/schema/game-rooms.ts` — durable room state. `accounts.ts` — users, sessions and results.

## Architecture decisions

- Polling only writes when the phase, the host or a 4 s presence heartbeat changes; plain reads take no row lock. The client asks again exactly at each deadline (`pollDelay`) and estimates the server clock from the fastest replies (`src/lib/clock.ts`).
- Rooms open at once with reserve questions, then the AI quiz replaces them in the background if it is ready before the quiz round. AI failure or delay never blocks a game; the screen names the source (`quizSource`). A quiz being played is never replaced. The Africa edition uses the reserve only.
- Room settings (`games`, `difficulty`, `relaxed`, `edition`, `lang`) can only be changed by the host, in the lobby.
- Other players' picks are masked in API responses until the answer is revealed.
- Polling with server timestamps rather than process-local WebSockets keeps rooms compatible with scaled instances and lets reloads recover state. PostgreSQL row locks serialize simultaneous actions.
- Accounts are optional: a guest can play everything. A room token identifies a player in a room; an account session is a separate httpOnly cookie (`defi_session`). Passwords and recovery codes are stored as scrypt hashes, session tokens as SHA-256. No email or phone is collected. Never expose hashes, user ids or unrevealed solutions.
- Quiz questions are generated using Replit AI Integrations for OpenAI, schema-validated, and cached briefly per language and level to reduce latency and credit use.
- Scores are calculated by the server; clients submit a choice, never a point value.

## Product

- Home, invitation links/codes, readiness lobby, shared countdown, live scores, stage rankings, final scores, replay/rematch and rules.
- All players receive the same quiz, fruit sequence and puzzle within a room. A rematch prepares a fresh quiz and puzzle.
- Nine games, four per room, in the order chosen by the host. Normal level: fruit 35 s; quiz and Citoyens d’Afrique 10×10 s; dishes and flags 10×5 s; sums 10×7 s; words 8×12 s; puzzle 45 s; memory 60 s. Relaxed mode adds 50%.
- Sharing: the score picture is drawn in the browser (`src/lib/share.ts`); a challenge link carries games, level, score and nickname, all validated on reading.
- Fruits: banana 100, apple 50, grapes 150, watermelon 20, orange 80, strawberry 120; chili subtracts 100 and can make scores negative. Different fruit sizes affect hit areas. 64 fruits come in waves that tighten (`FRUIT_LAUNCHES`), each type once per run of seven; the server accepts a cut up to 400 ms late for slow networks. `fruit-engine.ts` draws pre-rendered 3D atlases (`public/fruits`, 8 columns: 24 turning frames, then 8 frames of a half) with gravity, juice and stains; `fruit-art.ts` is the fallback while they load. The server and browser share deterministic types, sizes and points. Gold fruit +300; frozen fruit +50 and slows the player's own fruit for 4 s. The chili carries a white cross so it does not rely on colour.
- Puzzle: 3x3 photo, 4x4 on hard (animals, statues, monuments, landscapes, cars), players swap two pieces; faster completion earns more, from 2000 down to 200; unfinished earns zero. The server holds each player's arrangement; the client queues swaps in order. Photos in `public/puzzle`, credits in `puzzle-credits.json`.
- Quiz: 100 points for a correct answer plus a time-based bonus up to 900 points; incorrect and missing answers get zero.
- Dishes: photo plus three countries; 100 points plus up to 900 for speed. The bank in `game-dishes.ts` spans five continents; photos (neutral filenames) live in `public/plats` with required Wikimedia credits in `photo-credits.json`.
- Flags live in `public/flags` (flag-icons, MIT). File names come from `flagImage(code)` so they do not reveal the country. A new country needs its picture under that name; `game-bank.test.ts` checks that every picture exists.

## User preferences

- The game must be interactive and online multiplayer, accept up to ten players (raised from four at the user's request), and show a ranking after every stage.
- French is the main language, with English at the user's request. No other language.
- The user asked for accounts, nine games with four chosen by the host, a reserve quiz, three levels, special fruits, an AfricTivistes edition, badges, score sharing and accessibility aids. No daily challenge.
- The AI quiz is general culture for all levels, balanced across continents and peoples (replaces the earlier sports-only quiz). Ten questions, ten seconds each, speed-based scoring. Never replace questions during an ongoing quiz.
- Quiz questions must not reveal their correct answer in the wording.
- The dish game is guessing the country of origin of a dish from a photo (replaces darts): three choices, five seconds, faster is better.
- Gifts are virtual, as the user confirmed: reward the first two in rankings of four or more players and only the winner in two-player rankings, at each stage and at the final podium. No monetary value or score bonuses.
- Enable sound effects, background music, transition jingles and applause after every stage. Respect browser autoplay rules and the player's saved mute choice.

## Gotchas

- A round uses the full-screen `.arena` layout and must fit without scrolling. Check 360x600, 390x780, sideways 800x360 and 1366x720. Variants `short:` and `flat:` target small and sideways phones.
- Project classes (`.ticket`, `.btn-arcade`…) live in `@layer components`, so Tailwind utilities override them.
- Fonts are self-hosted in `public/fonts` (SIL OFL). Do not add Google Fonts links back.
- AI generation uses billable Replit credits and can take longer on the first room.
- Each AI question is validated and independently audited; approved ones accumulate across up to three attempts, then ten are chosen with at most three per continent. AI review is not external source verification.
- Generation runs outside the request and is bounded to 105 seconds.
- API responses must omit session hashes and unrevealed quiz answers.
- Publish the frontend and API together; a static-only frontend cannot provide online rooms.
- Development schema changes are applied to managed production through Replit publishing, not startup DDL.
- Audio is synthesized locally; one audio-clock music scheduler runs after the first user gesture. Stop scheduled nodes on mute/hidden tabs, and vary the soundtrack by game phase.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
