# TYPEFEUD — Technical & Design Specification

**Version:** 0.1 (pre-build)
**Status:** Ready for implementation planning
**Name:** TypeFeud

---

## 1. Intent

### 1.1 What this is

A two-player online typing game. Two friends, Mo and Dee, have an argument that starts with a one-letter reply ("k.") and escalates over three rounds — debate, roast, fistfight — and typing performance drives the outcome. All text is pre-authored. Players are performers delivering lines, not authors composing them.

Mo and Dee are adults with chat bubbles for heads. They are deliberately non-human: no skin, no hair, no features that read as a race. You are always Mo; the opponent is always Dee.

### 1.2 What this is not

Not a typing benchmark. TypeRacer and Monkeytype already measure typing speed well, and this project will lose to them on that axis. Raw WPM must not be the sole determinant of victory.

### 1.3 The design thesis

> TypeRacer *measures* you. TypeFeud *casts* you — as the person in the argument, winning or losing it in public, in front of an audience.

Typing is the interface. The fantasy is being quick and funny on your feet. The game supplies the wit; the player supplies the execution and the timing.

### 1.4 The success condition

**Would someone screenshot or clip this?**

Every scoping decision defers to that test. It is the reason replay/clip export is a P1 feature rather than a nice-to-have, the reason writing quality is treated as core engineering work, and the reason new arenas are preferred over new mechanics.

### 1.5 Non-goals for v1

- Ranked ladders, ELO, competitive integrity infrastructure
- User-generated text
- Voice, video, or free-form chat
- Mobile-native clients (responsive web is in scope; touch typing is not the target)
- Tournaments, spectator mode, teams

---

## 2. Game Design

### 2.1 Match structure

| Phase | Duration | Purpose |
|---|---|---|
| Title | until the player types FIGHT | the way in is the game itself; the key press also unlocks audio |
| Matchmaking | until paired | queue, bot fallback |
| Arena reveal | 3s | sets topic and context |
| **Round 0 — The Trigger** | ~2s | quick-draw, single word |
| **Round 1 — The Debate** | 45s | civil, long-form lines |
| Intermission | 10s | taunt exchange |
| **Round 2 — The Roast** | 45s | rhythmic, short lines |
| Intermission | 10s | taunt exchange |
| **Round 3 — The Fight** | 60s or KO | decider |
| Results | — | stats, clip, rematch |

Target total: **3–4 minutes.** Short enough that "one more" is the default reaction.

### 2.2 Round 0 — The Trigger

A single provocation line appears (`dev_p has left you on read for 4 hours`), then one word: `WHAT`, `SEEN`, `EXCUSE ME`.

First to type it correctly wins the trigger. Reward: **+5 HP in Round 1.** Deliberately small — this is a pacing beat and a topic-setter, not a swing.

Completing the word **ends the round immediately** — that is what "first" means, and it is a third end condition alongside the deadline and the knockout (§2.7). If neither player types it inside the 2s, nobody takes the trigger and nobody carries the bonus. Damage dealt during the trigger is discarded with the round's HP pool; only who finished first is carried.

### 2.3 The three-line choice (core mechanic)

During rounds 1–3, each player sees **three simultaneous options** at all times:

```
[JAB]       4–8 words     base damage 6     low risk
[COMBO]     10–16 words   base damage 13    medium
[HAYMAKER]  20–30 words   base damage 30    high risk, high payoff
```

The player begins typing any of them; the first keystroke that matches a line's first character **locks in** that line. Non-selected lines dim. On completion, all three refresh.

Two consequences that are easy to get wrong:

- **The locking keystroke is the line's first character.** The player never types it twice. It is matched case-insensitively — a missed shift must not leave the keyboard dead mid-round — and then applied verbatim, so a case slip lands as an ordinary error that backspace repairs (§2.4), never as nothing at all.
- **Two options must not start with the same character.** The dealer fills the most-constrained tier first and prefers three distinct first characters. When a pool is too thin to supply them, lock-in breaks the tie in options order — jab, then combo, then haymaker — which is a floor, not a mechanic the player should meet.

This is the mechanic that separates the game from a speed test. It creates a continuous risk/reward decision under time pressure, and it lets a slower, smarter player beat a faster, greedier one.

**Design rule:** if the three options ever collapse into an obvious correct answer, the mechanic is dead. Tuning must keep all three tiers viable in different situations.

### 2.4 Errors and backspace

The single most important interaction in the game. Both branches must stay viable.

- Typing a wrong character does **not** block progress. The character is marked wrong, the player continues.
- Each uncorrected error: **−15% outgoing damage** on that line (floor 40%) and **2 self-damage** (the figure stumbles).
- Backspacing to repair costs only **time** — no damage penalty. Option/Ctrl+Backspace deletes a word and Cmd+Backspace the line; both expand to single backspaces before the engine, so replays hold one kind.
- In-flight progress carries the **keys the player actually pressed**, not just the indices they got wrong. §6.2 requires a wrong character to stay on screen as typed, which is not recoverable from the line plus an error count. This is local render state and never goes on the wire — progress snapshots stay `{lineId, charIndex, errors}` (§4.3).

The result: every typo is a live decision. *Am I far enough ahead to afford the repair?* This deliberately rhymes with the jab/haymaker decision — the game should feel like it asks one kind of question in several places.

**Anti-pattern to avoid:** penalising both the error *and* the correction. That is double jeopardy and kills flow.

### 2.5 Scoring math (starting values — expect to tune)

```
damage = baseDamage × accuracyMult × speedMult

accuracyMult = clamp(1.0 − 0.15 × uncorrectedErrors, 0.4, 1.0)
speedMult    = clamp(lineWPM / 60, 0.7, 1.4)
```

- **Clean haymaker at 80 WPM:** 30 × 1.0 × 1.33 = **~40 damage**
- **Two-error haymaker at 80 WPM:** 30 × 0.7 × 1.33 = **~28 damage**, plus 4 self-damage
- **Clean jab at 60 WPM:** 6 × 1.0 × 1.0 = **6 damage**

Every function above takes its tunables as a `Tuning` argument defaulting to `DEFAULT_TUNING`, rather than reading module constants. The dev tuning panel (§7.2) drives the live math by passing its own object, so nothing in `packages/game` has to become mutable to support it.

`computeDamage` returns an exact figure; `resolveLine` rounds it once, on the way
into HP, so the damage burst, the readout and the HP bar cannot disagree about what
a line was worth. The worked examples above are asserted against `computeDamage`
directly, which is why the rounding does not live there.

### 2.6 Momentum meter

- +1 charge per line completed with zero uncorrected errors
- Resets to 0 on any uncorrected error
- At **4 charges**, a Special unlocks; the player triggers it and it consumes the meter

Specials are round-flavoured: laminated chart (debate), triple-speed verse (roast), heavy swing (fight). Effect: **1.8× damage on the next completed line** plus a large visual payoff.

A spent Special empties the meter *before* the line it fired on charges it, so
firing on a clean line leaves the player at one charge rather than back at zero.
The meter caps at `momentumChargesForSpecial` — a player who never triggers does
not bank charges beyond the four the Special costs.

Rewards precision explicitly, which is the counterweight to raw speed.

### 2.7 Round outcomes

Rounds 1 and 2 do **not** end the match. Each has its own 100 HP pools; the player with more HP remaining at the timer wins the round.

**Round winners carry +10 starting HP into Round 3** (max +20 combined, plus trigger bonus).

Round 3 is the decider: 100 HP base + carried advantage, ends on KO or timer. Timer expiry → higher HP wins.

**A player reaching 0 HP ends any round, not only Round 3.** HP never rises and the carry is binary (+10 or nothing, not HP-proportional), so the moment a player hits 0 the round's winner is arithmetically fixed and the seconds still on the clock cannot change it. Rounds 1 and 2 therefore end early on a knockout and advance to the next round; only Round 3's knockout ends the *match*. **Equal HP at the timer is a draw and carries nothing to either player.**

**Momentum does not carry between rounds.** A fresh HP pool gets a fresh meter, and a Special banked at the end of the Roast does not fire in the Fight — opening the decider with a free haymaker cuts against the point of the round being where the match is decided.

**Rationale:** a best-of-three would let a player clinch after Round 2, meaning the fight — the climax the whole escalation builds toward — sometimes never happens or doesn't matter. Feeding earlier rounds into the fight as advantage guarantees the arc always resolves where it should.

### 2.8 Sabotage (Round 3 only)

Landing a Combo or Haymaker briefly **scrambles the opponent's prompt** — their figure staggers across their own text for ~1.5s, characters jitter.

Use sparingly. Round 3 only, cooldown of 8s. Over-application makes the game feel unfair rather than chaotic.

### 2.9 Taunts

10s intermission. Three canned taunt lines offered; type one to send it. Appears on the opponent's screen as a chat bubble.

Gives the player a voice with **zero moderation surface** and gives the losing player something to do besides wait.

The first matching character locks one of the three options, using the same
case-insensitive choice and verbatim typed character as §2.3. Wrong characters
advance and can be repaired with backspace; only completing the canned line sends
it. A player sends at most one per intermission. Replays record the completed
taunt ID and text, not raw intermission keystrokes; multiplayer sends only the ID
already defined by `taunt.send` in §4.4.

---

## 3. Content System

### 3.1 Content is the product

Players will return for the writing the way people return to Cards Against Humanity for the cards. This is not decoration on top of an engine — it is the thing being sold. Budget real time here.

### 3.2 Generation pipeline — offline, not runtime

**Decision: no LLM API calls at match time.**

Rationale:
1. **Replay determinism.** Clip export requires that a match be exactly reproducible from a trace. Runtime generation breaks that.
2. **Latency.** Lines must appear instantly. A 600ms generation stall mid-round destroys flow.
3. **Cost.** Per-match inference cost scales linearly with players, for content that is reused thousands of times.
4. **Quality control.** Comedy fails often. Every line must be read by a human before it ships.
5. **Safety.** Unvetted generated insults in a PvP context is an unacceptable risk.

**The pipeline is an authoring tool, run by you, offline:**

```
scripts/generate-content.ts
  → prompt an LLM with arena + topic + tier + tone constraints
  → produce 50–100 candidate lines per batch
  → write to content/drafts/<arena>-<round>.json
  → HUMAN REVIEW: keep / cut / rewrite  ← the actual quality gate
  → promote to content/pool/<arena>-<round>.json
  → validate: word counts, tier bounds, banned terms, duplicates
```

Committed JSON is the source of truth. The generator is a drafting aid.

### 3.3 Content schema

```jsonc
{
  "id": "grpchat-debate-hay-014",
  "arena": "group_chat",
  "round": "debate",          // trigger | debate | roast | fight
  "tier": "haymaker",         // jab | combo | haymaker
  "text": "There is no universe in which four hours of silence followed by a single consonant is not a declaration of war.",
  "wordCount": 22,
  "tags": ["texting", "passive_aggression"],
  "responseTo": ["dismissal"],  // optional: enables reactive pairing
  "tone": "exasperated"
}
```

`responseTo` enables a later upgrade: if the opponent's last line was tagged `dismissal`, weight your next options toward lines that answer dismissal. Cheap to add, makes exchanges feel like actual arguments rather than parallel monologues.

### 3.4 Volume targets

Per arena, per round: **40 jabs / 30 combos / 20 haymakers** ≈ 90 lines.
Three rounds → ~270 lines + 10 triggers + 12 taunts per arena.

**Launch with 3 arenas fully written** (~850 lines). Fewer arenas written well beats more written thinly.

### 3.5 Arenas

Arenas are the content lever — **new arena = new writing + new backdrop, no new code.** This is the scaling strategy and the natural shape for paid packs later.

Launch set:
1. **Group Chat** — read receipts, typing indicators, reply-all
2. **Thanksgiving Dinner** — family, gravy, "so how's the job going"
3. **Office Standup** — process, blockers, "let's take this offline"

Backlog: Comment Section, Courtroom, Parents' Evening, Group Project.

### 3.6 Selection algorithm

- Use a saved uint32 seed with independent per-player Mulberry32 streams. Advance a
  stream only when committing that player's deal; keep it across round boundaries.
  Stable candidate ID order makes selection independent of JSON file order.
- Count every displayed option as seen, including initial and unchosen options.
  Pending intermission offers count only when the next round becomes visible.
- Exclude this match's displayed lines and the player's last three completed
  matches. Snapshot recent history at startup; persist distinct local-player line
  IDs and rounded match WPM at results in `typefeud.recent-lines.v1`, once per
  session ID. Abandoned sessions do not enter the ring. WPM is retained so the
  launch ghost can later select a nearby profile; no database or keystrokes are
  involved.
- **Small-pool exception:** when eligible lines cannot fill a tier or cannot form
  three distinct first characters, relax recent-match exclusions first, then
  current-match exclusions. Prefer fresher candidates within each relaxed search.
  Repeat before presenting an unselectable option. If even the full pool cannot
  supply distinct first characters (the one-word trigger or a dev tier override),
  retain the options-order lock-in tie-break in §2.3. Missing round/tier content
  retains the existing wider-pool fallback until #11.
- Prefer unseen tags for variety among equally fresh candidates; preserve a valid
  first-character combination over tag preference. `responseTo` weighting is phase 2.
- Missing, malformed or inaccessible localStorage starts with empty history.
  Storage failures keep an in-memory fallback for the page lifetime and never block
  a match. Storage is best-effort across tabs, not synchronized account history.
- Server HTML and the client's first render show the arena reveal without a deal.
  After mount, initialize one session from the browser seed and history, then start
  the reveal timer. No throwaway deal or post-hydration re-deal is needed.

---

## 4. Architecture

### 4.1 Monorepo layout

```
typefeud/
├─ apps/
│  ├─ web/                Next.js 14+ App Router, TS, Tailwind
│  └─ server/             Node + ws, authoritative game server
├─ packages/
│  ├─ game/               PURE game logic — no I/O, no DOM
│  ├─ protocol/           wire message types + zod schemas
│  └─ content/            JSON pools + loader + validator
├─ scripts/
│  └─ generate-content.ts LLM authoring pipeline
└─ pnpm-workspace.yaml
```

### 4.2 `packages/game` — the critical decision

Pure functions. Zero I/O, zero DOM, zero network. Imported by **both** client and server.

```ts
applyKeystroke(state: RoundState, ev: KeyEvent): RoundState
lockIn(state: RoundState, ev: KeyEvent): RoundState
dealOptions(state: RoundState, slot: PlayerSlot, options: [Line, Line, Line]): RoundState
resolveLine(state: RoundState, at: ResolveInput, tuning?: Tuning): LineResolution
triggerSpecial(state: RoundState, slot?: PlayerSlot, tuning?: Tuning): RoundState
tickRound(state: RoundState, now: number): RoundState
roundResult(state: RoundState): RoundResult | null
startingHp(round: RoundName, rounds: readonly RoundResult[], slot: PlayerSlot, tuning?: Tuning): number
resolveMatch(rounds: RoundResult[]): MatchOutcome
driveRound(state: DrivenRound, input: RoundInput, at: number, tuning: Tuning): DrivenRound & { outcome: LineOutcome | null }
nextRandom(state: number): { value: number; state: number }
playerSeeds(seed: number): [number, number]
```

`resolveLine` returns `{ state, outcome }` rather than a bare `LineOutcome`, and
takes `{ now, slot? }` rather than a line id. It has to return new state because
resolution moves HP, momentum and the armed Special; and `now` — the timestamp of
the keystroke that completed the line — has to be injected, because the line's WPM
cannot be computed without it and this package may never read the clock itself.
`triggerSpecial` is the player action §2.6 calls for: it arms a full meter, and the
next completed line is the one multiplied.

`lockIn` and `dealOptions` are the two halves of §2.3. `applyKeystroke` delegates to
`lockIn` when the player has no line locked in, so both apps have exactly one
keystroke entry point and can never disagree about which line was committed to.
`dealOptions` installs three fresh options, records all their IDs as displayed,
and clears `progress`; which three is not this package's business, because it may
not know the content pool exists.

`resolveLine` leaves `progress` standing rather than clearing it, so the finished
line stays on screen through the impact beat. `dealOptions` is what ends it, and the
caller **must resolve each completed line exactly once**. The shared `driveRound`
wrapper stores one resolution guard per slot in `DrivenRound`, clears it on a deal,
and is used by both live sessions and replay. Direct callers of `resolveLine` still
own that guard.

`driveRound` checks the deadline **before** accepting a key, Special or deal. Inputs
at or after `endsAt` close the round without changing progress or dealing damage.
This removes a race with a delayed browser timeout; the playing interval excludes
its deadline. Before the deadline, a key is applied, ticked, resolved once if
complete, then ticked again for a knockout. Trigger completion still wins on its
completing keystroke. Input during the impact beat cannot resolve again or extend
the beat's start timestamp. The unused `RoundState.rngCursor` is removed; the pure
session owns the two explicit PRNG stream states.

`tickRound` is the round's end condition and nothing else: it moves `RoundState.status`
to `over` and never back. `roundResult` is its read side — null while the round is live
— in the same spirit as `progress.ts` reading `LineProgress`. `startingHp` takes the
round it is opening because only round 3 carries anything; the earlier rounds always
open at the base pool. All three are pure, so the round's outcome is as replayable as
its keystrokes.

**Why this matters:** it makes it structurally impossible for client and server to disagree about what a haymaker is worth. It eliminates the entire bug class where the loser's screen says they won. It also makes the game logic unit-testable with no browser and no socket — which is where the majority of your tests should live.

Everything in this package must be deterministic. Time and randomness are injected as parameters, never read from `Date.now()` or `Math.random()` internally. This is what makes replay possible.

### 4.3 Netcode model

Typing games are unusually friendly to netcode: **no physics, no collision, and each player's input affects only their own screen.** There is nothing to resolve between clients. That eliminates the hardest part of multiplayer.

**Rules:**

1. **Never stream keystrokes.** Send progress snapshots at ~10Hz: `{lineId, charIndex, errors}`.
2. **Local input renders instantly**, zero latency, correct by construction.
3. **Opponent is a slightly-delayed replica.** A fighter winding up 80ms late is visually identical to one that isn't.
4. **Derive animations from progress; never send animation events.** Client sees opponent progress cross a threshold and plays the punch. Fewer messages, fewer desync bugs.
5. **Server owns text, clock, and outcome.** Clients never decide who won.

**What a snapshot becomes (T-07).** `applyProgressSnapshot` in `packages/game`
is the one place a snapshot re-enters the engine, and it is shared by the ghost
and, at T-14, the socket. It is deliberately strict about what it will believe:
a line that is not among that player's three current options is refused, so is a
line other than the one they locked in, so is a `charIndex` past the end or an
`errors` past the `charIndex`. A *decreasing* `charIndex` is accepted — that is
a backspace, and rule 6 of §11 says a repair is real. Ordering is the
transport's job, not something guessed at from the numbers.

Two fields are synthesized because the wire cannot carry them, and both are safe
for a stated reason. `typedChars` is empty: §6.2's requirement that a wrong
character stay visible as typed is about the *local* surface, the opponent's
characters are never rendered, and nothing in the damage path reads it.
`wrongIndices` is a count wearing an array's clothes — `uncorrectedErrors` is a
length, and that length is the whole of what §2.5 charges.

The consequence worth naming: the opponent resolves through `resolveLine` on the
identical path as a keystroke, so the two can never disagree about what a line
was worth. The only difference between a ghost and a person is how the progress
got there.

### 4.4 Wire protocol

```ts
// client → server
{ t: "queue.join",  nickname: string }
{ t: "queue.leave" }
{ t: "progress",    lineId: string, charIndex: number, errors: number }
{ t: "line.commit", lineId: string, keystrokes: KeystrokeTrace }
{ t: "special.use" }
{ t: "taunt.send",  tauntId: string }
{ t: "ping",        clientTime: number }

// server → client
{ t: "match.found",   matchId, arena, opponent, seed }
{ t: "round.start",   round, options: Line[3], serverTime, endsAt }
{ t: "opponent.progress", lineId, charIndex, errors }
{ t: "line.resolved", by: "self"|"opponent", damage, newHp, special }
{ t: "sabotage",      durationMs }
{ t: "round.end",     hp: {self, opponent}, winner }
{ t: "match.end",     outcome, stats, replayId }
{ t: "pong",          clientTime, serverTime }
```

Validate every inbound message with zod at the boundary.

### 4.5 Clock sync

At match start, client pings 5×, takes the median offset. The `3… 2… 1… ARGUE` countdown fires from synced time so both players start on the same instant. Cheap to implement, feels broken if omitted.

### 4.6 Room lifecycle

```
waiting → countdown → round(0..3) → intermission → results → closed
```

In-memory `Map<matchId, MatchState>`. Rooms self-destruct 60s after `results`. On disconnect: 15s reconnect grace, then forfeit.

**Timing is deadline-based, not tick-based.** The server sends `endsAt` once at round start; clients render the countdown locally from synced time. The server evaluates elapsed time only when a message arrives, plus **one timer per round boundary** as backstop. No `setInterval` game loop.

This matters for two reasons: it removes an entire class of drift bug, and it is a prerequisite for the Cloudflare migration in §10 (Durable Objects bill CPU duration, so a 10Hz idle loop is pure waste).

**Transport must be behind an interface.** Room logic never touches a raw `ws` object:

```ts
interface Transport {
  send(playerId: string, msg: ServerMessage): void
  broadcast(msg: ServerMessage): void
  onMessage(cb: (playerId: string, msg: ClientMessage) => void): void
  onClose(cb: (playerId: string) => void): void
}
```

`NodeWsTransport` for local dev, `DurableObjectTransport` for production. This is what makes §10 a few hours of work instead of a rewrite.

### 4.7 Anti-cheat (proportionate)

Do **not** build full server-side keystroke validation for v1. Sufficient:

- Reject WPM above a hard ceiling (~220)
- **Keystroke interval variance check** — humans have jittery inter-key timings; scripts do not. Low variance is a strong bot signal.
- Server owns the timer; client-reported durations are ignored

This catches essentially every casual cheater. Revisit only if ranked play ships.

### 4.8 Bots

**Non-negotiable for launch.** The queue will be empty for months, and an empty lobby kills the game before anyone sees the good part.

Record real progress traces, replay them as ghost opponents with light timing jitter. Match ghost skill to player's recent WPM. Do not advertise loudly.

The ghost is built in Milestone 2 as a development tool and is reused as the launch bot — it is not throwaway scaffolding.

**As built (T-07).** The ghost is a *source of progress snapshots*, not a typing
simulator: `buildGhostSchedule` turns one deal into a list of `{lineId,
charIndex, errors}` with due times, and everything downstream of it is the same
code a live opponent will drive at T-14. It commits to one of the three lines it
was offered, the way a player does, and types it once.

A trace is normalized inter-keystroke cadence plus a WPM, which is what makes it
independent of the line it is replayed over — the shape of the typing survives,
the duration comes from the line's own length. Errors and repairs are part of
the trace: a repair costs three keystrokes and no damage, an error left standing
costs damage and the momentum meter, which is invariant 6 seen from the other
side of the net.

**Difficulty.** The player picks EASY, NORMAL or HARD (about 32, 48 and 68 WPM),
kept in localStorage and defaulting to NORMAL. A level scales the pace of the three
profiles and how long the ghost reads before it types; damage rules never change.
Each deal is scheduled from the moment it is dealt. Matching the ghost to the
player's recent WPM automatically is still open. The ghost's constants live in `apps/web/src/match/ghost.ts` and
deliberately not in `Tuning`: invariant 1 keeps `packages/game` pure, and a pure
damage engine has no business knowing a bot exists.

---

## 5. Data & Persistence

### 5.1 v1 needs no database

| Data | v1 storage |
|---|---|
| Content pools | JSON files in repo |
| Match state | server memory |
| Player identity | nickname in localStorage |
| Recently-seen lines | localStorage ring buffer |
| Queue | in-memory array |

Ship without Postgres, without Redis, without auth. Every one of them is addable later; every one slows you down now.

### 5.2 What forces a database (and when)

| Feature | Requires |
|---|---|
| Persistent replays / shareable clips | Blob storage (R2/S3) + a table of trace metadata |
| Accounts, stats history | Postgres |
| Leaderboards | Postgres + cache |
| Multi-instance matchmaking | Redis (Upstash) — single-instance memory works until then |
| Cosmetics / purchases | Postgres |

**First real need is replay storage**, since clip sharing is P1. That can start as R2 + a single `replays` table. Do not provision a schema before that.

### 5.3 Replay format

`ReplayRecord` v1 is defined in `packages/game/src/replay.ts`. The pure session
coordinator in `apps/web/src/match/session.ts` records live commands and replays
those same commands through `driveRound` plus the existing phase machine.

| Field | Contents |
|---|---|
| `version` | `1`; unsupported versions are rejected |
| `setup` | Session ID, seed, arena, starting round, optional tier override, initial tuning, initial recent-line IDs for each slot |
| `lines` | One snapshot per offered line ID: text, tier and word count |
| `initialDeals` | Three option IDs and the post-deal random state for each slot |
| `events` | Ordered `{seq, round, at, action}` entries |

Event `at` is milliseconds since session initialization. Round starts establish
the offset used to reconstruct round-relative keystroke timestamps. Equal times
retain `seq` order; negative/decreasing time, out-of-order events and invalid phase
actions are rejected. Both slots are supported.

Actions record keys (including errors, backspace and incomplete lines), Special
activation, full tuning updates, clock evaluations, new offers and phase changes.
New offers store all three option IDs and the post-deal stream state. Chosen line
IDs are derived from the first matching key and the saved options. Damage, HP,
momentum, carry and winners are recomputed; no recorded outcome is trusted.

A seed reproduces selection given identical starting inputs. The saved offers and
line snapshots additionally let an old recording replay after the content pool is
edited. Playback never selects from the current pool or reads current browser
history. Changes to game rules require a compatible replay version or a future
migration; v1 is an internal format, not a public replay-import API.

The browser keeps the recording in memory through results. This task does not
upload traces, create a statistics/history screen, or provide a replay viewer.
The recording/driver foundation supports #7's prepared ghost traces; the seed is
useful for selection tests but is not inherently required to simulate an opponent.
Export, durable replay storage and clip playback remain Milestone 6.

---

## 6. UI / UX

### 6.1 Layout

The stage fills the top of the screen; an opaque typing panel of constant height sits below it. Player always on the **left**. Mo and Dee face each other. HP bars top-left and top-right, momentum beneath, clock between.

The panel shows the three lines while the player is choosing and only the chosen line once they lock in. Neither state changes its height.

One 3D canvas stays mounted from title to ending. The set is one kitchen that rearranges itself: kitchen at 2am (debate), a stage with a crowd (roast), a broken slab over a city (fight), then the wrecked kitchen at sunrise.

### 6.2 The typing surface

This is the most-looked-at element in the game and deserves disproportionate polish.

- Monospace, large (≥24px), generous line-height
- **Per-character states:** pending / correct / wrong / current
- Current character marked with a caret that moves smoothly, not a background block
- Wrong characters: red underline, **never remove or replace the character** — the player must be able to see what they typed
- No layout shift, ever. Reserve space for the full line before typing starts.

### 6.3 Feedback timing

Damage numbers, screen shake, and hit animations fire **on line completion**, not per keystroke.

Each keystroke does put its letter on stage as a solid object, beside the fighter who typed it. Finished words pile up; finishing the line throws the pile. This is progress made visible, not a hit: it never shakes the camera and never enters the typing panel.

### 6.4 Animation

**Three.js, driven imperatively from one loop** (`apps/web/src/stage`). Rive was the earlier recommendation and is 2D only; React Three Fiber adds a React layer over parts that all move every frame. Characters, sets and sounds are built in code, so there are no model or audio files.

The stage is a pure consumer. `cues.ts` compares two views of the match and lists what happened (§4.3 rule 4); nothing on stage is ever read back, so it cannot affect a result. Timing constants live in `stage/timing.ts`, not in `Tuning`, for the same reason.

Contact lands 110–270ms after the line resolves. The HP bar waits for it. The next deal does not: play is never held up by an animation.

**States:** idle, typing, windup, strike, hit-taken, stagger, victory, defeat, each round with its own three attacks. A Special enlarges the hit rather than having a move of its own.

Without WebGL the match plays with the HUD and typing panel alone. If frames run long, the canvas drops resolution before it drops frames.

### 6.5 Readability under chaos

Sabotage, screen shake, and crowd reactions must never obscure the player's own text. Hard rule: **effects render behind the typing surface, or outside its bounding box.** When in doubt, reduce the effect.

### 6.6 Results screen

Not a stats dump. The knockout plays, then Mo and Dee sit in the wreck and share noodles while the loser texts first. Beside them: WPM / accuracy / biggest hit. **Rematch button large and focused** — it should be the obvious next action.

The clip takes the lead here once export ships in Milestone 6. Result WPM is
gross speed across completed lines, measured over active line-typing time;
decision time between lines is excluded. Accuracy is completed characters minus
final uncorrected errors, divided by completed characters — repaired errors cost
time, as they do during play. Biggest hit is the highest resolved damage event.
All three are folded through the deterministic session reducer and reproduced by
replay. Rematch creates a fresh session and seed while retaining recent history.

### 6.7 Accessibility

- Reduced motion (from the OS setting) disables shake, hit-stop, slow motion, camera moves and sabotage jitter (sabotage becomes a dimmed overlay instead)
- Sound can be muted; the choice is kept in localStorage
- Dyslexia-friendly font option
- No red/green-only signalling — pair colour with underline/weight
- Full keyboard navigation; the game is already keyboard-first. `1` `2` `3` pick difficulty, `Esc` twice restarts, `R` is rematch, and each key is drawn on its button

---

## 7. Local Development

### 7.1 Setup

```bash
pnpm install
pnpm dev          # turbo: web on :3000, server on :3001
```

- `apps/web` — `next dev`
- `apps/server` — `tsx watch src/index.ts`
- No Docker, no database, no external services required to run the game

### 7.2 Development tooling to build early

- **`?bot=0`** — turn the ghost off and leave the opponent idle. The ghost is the
  **default** as of T-07: there is now a real opponent to play against, and an
  idle one makes a bare `localhost:3000` look broken rather than unimplemented.
  Matchmaking (Milestone 4) is what decides this for real, with a ghost as the
  queue-empty fallback. With the ghost on, which is to say normally, it drives
  every round: the ghost picks a line, types it at a canned
  human pace, lands damage, and is dealt three more after the impact beat, the
  same as the player. Its letters appear on stage as it types, which is what
  the HUD's opponent activity strip used to be for.
- **`?round=3`** — jump straight to a round for tuning; also skips the title screen
- **Tuning panel** (dev-only) — live-edit damage constants, timers, WPM par
- **Two-tab local multiplayer** — open two browser tabs, both hit the local server

### 7.3 Testing priorities

1. `packages/game` — pure unit tests, highest coverage. Damage math, error handling, round resolution, determinism.
2. `packages/protocol` — schema round-trip tests
3. Replay determinism — replaying a trace must reproduce identical final state
4. Server room lifecycle — join, disconnect, reconnect, forfeit

Skip E2E browser tests for v1.

### 7.4 Deployment

Local development runs entirely on plain Node — no Cloudflare tooling, no `wrangler`, no build step beyond `next dev`. Iteration speed is the priority through Milestones 1–3.

Production target is **all-Cloudflare**, executed at Milestone 4. See §10 for the full migration plan.

---

## 8. Build Order

Do **not** build the game and then add multiplayer.

### Milestone 1 — Feel
Single-player. One prompt, correctness tracking, WPM, backspace cost, damage on error. Ugly HTML, no art, no opponent, no network.

**Exit criterion:** typing feels good. This is 90% of the game. If it does not feel good here, no amount of animation will save it.

### Milestone 2 — The Arc
Add the three-line choice, momentum meter, and a **scripted ghost opponent** replaying a canned trace. All three rounds, intermissions, full match flow.

**Exit criterion:** the debate→roast→fight escalation lands, and HP/damage/timers are tuned. All solo, instant iteration, no network.

### Milestone 3 — Multiplayer
Stand up `apps/server`. Swap the ghost's trace source for a live socket. Because Milestone 2 already consumed opponent progress as a stream of `{lineId, charIndex, errors}`, this replaces a data source rather than restructuring anything.

**Exit criterion:** two browser tabs play a full match correctly.

### Milestone 4 — Matchmaking + Cloudflare port
Queue, room lifecycle, disconnect/reconnect, ghost fallback when the queue is empty — implemented directly as Durable Objects rather than built on Node and ported afterwards. See §10.

**Why here and not earlier:** this is the first milestone where Durable Objects *save* work rather than relocate it. Before Milestone 4 there is no queue and no room registry, so the platform buys you nothing and costs you iteration speed. After Milestone 4, you would be throwing away queue logic you had just written.

### Milestone 5 — Art
Fighters, animation states, sets, crowd and sound were built ahead of order (§6.4). Remaining: sabotage visuals and the tuning pass over timing.

### Milestone 6 — Clips
Replay storage, `/r/[matchId]` playback route, GIF/MP4 export, share cards.

### Milestone 7 — Content scale
Arenas 2 and 3 fully written. `responseTo` reactive pairing.

---

## 9. Deferred / Open

**Deliberately deferred:** accounts, ranked/ELO, cosmetics shop, spectator mode, tournaments, mobile native, user-generated content.

**Open questions:**
- Does the three-line choice overload players at high WPM? Watch for players ignoring the options and always taking the first line — if that happens, the mechanic needs rework or a reduction to two options.
- Is 45s the right round length? Tune in Milestone 2.
- Should Round 2 (roast) sync to a beat? Musically strong, adds real complexity. Prototype only after Milestone 5.
- Rejected: an "apology/reconciliation" fourth round. Funny on paper, deflates the match exactly when players should be hitting rematch.

---

## 10. Phase 2 — Cloudflare Deployment

Rooms and queue are ported at **Milestone 4**, not before. The solo game has no server, so `apps/web` alone can go to Workers earlier; `docs/roadmap.md` has the order.

### 10.1 Why Cloudflare for this specific game

A match is a small, isolated, stateful session with exactly two connected clients and a lifetime of ~4 minutes. That is precisely the shape of a Durable Object. The alternative (Fly/Railway + Vercel) requires you to hand-build room registry, instance routing, sticky sessions, and cleanup — all of which DOs provide as a property of the runtime.

Concretely, the port **deletes** code:
- No `Map<matchId, MatchState>` registry — `idFromName(matchId)` routes both players to the same object globally
- No cross-instance matchmaking problem — no Redis needed
- No orphaned-room cleanup — DOs evict themselves when idle
- No sticky-session config

### 10.2 Component mapping

| Component | Cloudflare service |
|---|---|
| `apps/web` (Next.js) | Workers via `@opennextjs/cloudflare` |
| Match rooms | Durable Object — one instance per `matchId` |
| Matchmaking queue | Durable Object — one instance (shard by region later) |
| Replay traces | R2 |
| Static assets | Workers Assets |
| Next.js ISR cache | KV (`NEXT_INC_CACHE_KV`) |
| Accounts / stats (Phase 3) | D1 |
| Rate limiting | Workers Rate Limiting binding |

Note: **no Redis and no Postgres.** The queue lives in a DO; replays live in R2.

### 10.3 Durable Object design

**`MatchRoom`** — one per match.

```ts
export class MatchRoom {
  private state: MatchState        // from packages/game
  private sockets: Map<string, WebSocket>

  fetch(req)                       // WebSocket upgrade
  webSocketMessage(ws, raw)        // validate → applyKeystroke → broadcast
  webSocketClose(ws)               // 15s grace, then forfeit
  alarm()                          // round boundary only
}
```

Storage: keep `MatchState` in memory during the match. Persist to DO storage **only** at round boundaries, as reconnect insurance. Persisting per keystroke is unnecessary and expensive.

**`Queue`** — one instance.

Holds waiting players. On pair: mint `matchId`, send `match.found` to both, they connect to the `MatchRoom` DO. If a player waits beyond a threshold (start at 8s), dispatch a ghost instead.

### 10.4 Hibernation policy

Use the **WebSocket Hibernation API** for the `Queue` DO — players may genuinely idle there, and hibernation means you aren't billed for it.

Do **not** hibernate `MatchRoom`. Matches have continuous traffic for their entire lifetime, so hibernation gains nothing and the wake-up path adds complexity to the hottest code in the system.

### 10.5 Timing under Durable Objects

DO billing is duration-based, which makes a 10Hz `setInterval` actively wasteful. The deadline-based model in §4.6 is what makes this economical:

- Server sends `endsAt` at round start
- Clients render countdown locally from synced time
- Server computes elapsed time only on inbound messages
- **One `alarm()` per round boundary** — 4 alarms per match, not 2,400 ticks

### 10.6 Next.js on Workers — known sharp edges

Budget real time for these; they are the main friction in the port.

1. **Build-time vs runtime env vars.** Worker environment variables are only available at runtime. Any variable Next.js needs during `next build` must be supplied to the build step separately — variables set only in Worker runtime settings will cause build failures. This is the single most common deployment failure.
2. **Build step changes** from `next build` to `opennextjs-cloudflare build`. Slower than `next dev`; use `next dev` for day-to-day work and the Workers build only for preview/deploy.
3. **`next/image`** defaults to the Vercel optimizer. Set the Cloudflare Images binding or use a custom loader.
4. **Use one package manager consistently.** Mixed lockfiles are a known cause of build failure with this adapter.
5. **Set `compatibility_date` to a recent date** and enable `nodejs_compat`. Older compatibility dates change how env vars surface in `process.env`.

### 10.7 Migration checklist

1. `pnpm add -D @opennextjs/cloudflare wrangler`
2. Write `wrangler.jsonc`: `main: .open-next/worker.js`, `nodejs_compat`, assets binding, DO bindings, R2 bucket
3. Implement `DurableObjectTransport` against the §4.6 `Transport` interface
4. Move room logic from `apps/server` into `MatchRoom` — logic unchanged, transport swapped
5. Implement `Queue` DO; delete the in-memory queue array
6. Wire replay writes to R2
7. Verify locally with `wrangler dev` (DOs run locally in `workerd`)
8. Deploy; smoke-test a full two-client match against the deployed URL
9. Keep the Node server working for local dev — do not delete it

Step 9 matters. Losing fast local iteration to gain production parity is a bad trade; the `Transport` interface exists so you can keep both.

### 10.8 Cost

- **Free plan to start.** It includes SQLite-backed Durable Objects ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), checked 2026-12-27)
- The free limit that binds first is duration, 13,000 GB-s a day: about 380 matches of 4.5 minutes at 128 MB each
- Free Workers get 10ms CPU per request ([limits](https://developers.cloudflare.com/workers/platform/limits/)). Measure the page render against it before relying on Free
- Workers Paid is **$5/mo** once either limit is reached
- R2: generous free tier; replay traces are small JSON
- Realistically **under $20/mo until several thousand daily matches**

### 10.9 Accepted trade-offs

- **Local dev is slower** under `wrangler dev` than plain Node. Mitigated by keeping the Node path alive for Milestones 1–3 and day-to-day work.
- **Vendor coupling.** Durable Objects have no direct equivalent elsewhere. Contained by `packages/game` (pure, portable) and the `Transport` interface — a move would mean rewriting transport, not game logic.
- **OpenNext is a community adapter**, not first-party Next.js support. Mature and GA, but Next.js releases can outpace it. Pin versions; do not upgrade Next.js majors casually.

---

## 11. Summary of Binding Decisions

1. All text is pre-authored and human-reviewed. No runtime LLM calls.
2. Game logic lives in a pure, deterministic package shared by client and server.
3. Progress snapshots at 10Hz; never stream keystrokes; never send animation events.
4. Server is authoritative for text, clock, and outcome.
5. Rounds 1 and 2 grant HP advantage into Round 3; the fight always decides.
6. Uncorrected errors cost damage but never block progress; backspace costs time only.
7. No database in v1. First real need is replay storage.
8. Ghost/bot opponents are required at launch, not optional.
9. Replay determinism is designed in from Milestone 1.
10. New arenas over new mechanics.
11. Production target is all-Cloudflare (Workers + Durable Objects + R2), ported at Milestone 4 — not earlier.
12. Room logic sits behind a `Transport` interface so Node and Durable Objects are interchangeable.
13. Timing is deadline-based; there is no server tick loop.
