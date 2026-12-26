# Roadmap to a public launch

**Written:** 2026-12-27, when work paused. **State:** the solo game against Dee is
finished and on `main`. Nothing is online.

Order matters more than dates. Finished issues have each taken about one working
session, so read each step as one or two sessions. **You** marks what only the project
owner can do. **Idea** marks a suggestion the owner has seen but not decided on; ask
before building it. The order below was proposed on 2026-12-27 and noted down at the
owner's request; confirm it when work resumes.

## Order

| # | Step | Result | Needs from you |
|---|---|---|---|
| 0 | New stage, difficulty, shortcuts, 90 lines | Done 2026-12-27 | |
| 1 | Home page with personal stats | A lobby to arrive at and come back to | Approve the design |
| 2 | Tuning (#12) | Knockouts happen; levels feel right | Play each level |
| 3 | Solo game online | A link friends can open | Cloudflare account |
| 4 | Accessibility (#10) | Readable-font option; calm sabotage | |
| 5 | Rooms and clock (#13) | The server runs a match, on localhost | |
| 6 | Live two-player (#14) | Two browser tabs play a full match | |
| 7 | Rooms on Cloudflare | Two people play by invite link; online count | |
| 8 | Queue, reconnect, ghost fallback | Press play, get an opponent | |
| 9 | Public launch | Custom domain, rate limits, error alerts | Domain name |
| 10 | Names, profiles, rankings | Public pages and boards | Decide on sign-in |
| 11 | Clips and share links | A finished match becomes a link worth posting | |

Runs alongside: content (#11) and sabotage visuals.

## 1. Home page

The owner asked for a good-looking home page to go to, with Monkeytype as a reference.
Today there is only the title screen and the ending panel.

**Idea:** make it a lobby, not a marketing page. Keep the kitchen scene with Mo and Dee
waiting. Typing FIGHT still starts a match at once. Design it in pen.dev and show it
before writing code.

What it shows now:

- Play, and the difficulty picker
- How to play: pick a line by its first letter; mistakes cost damage; fixing them costs
  only time; clean lines fill the meter; Tab arms the ×1.8 hit
- Shortcuts: `1` `2` `3`, `Tab`, `Esc` twice, `R`, Option/Ctrl+Backspace, Cmd+Backspace
- Your stats: matches, wins, losses, draws, win rate, average speed, fastest speed,
  accuracy, biggest hit, current and best win streak, knockouts, recent matches
- A way back home from the ending, which does not exist yet

Technical notes:

- No sign-up and no database: localStorage, like history.
- `typefeud.recent-lines.v1` keeps only the last 3 matches and only WPM. Stats need a
  new key. Leave the old one as it is.
- Record difficulty with every match, so EASY wins can be told from HARD ones.
- Matches abandoned with Esc do not count. Keep it that way.

Added with two-player: play a friend by link, find an opponent, how many are online.
Added with step 10: rankings and profiles.

**Idea:** hide the online count until there are enough players; "2 online" makes a game
look dead. Show "fights finished today" before then. The owner's reference for the count
is an app called Hello Strangers. A search did not find it, so ask for a link.

## 2. Tuning (#12)

- **Knockouts are rare.** An unanswered HARD ghost deals about 48 of 100 HP in the
  60-second fight, NORMAL 23, EASY 12. Change HP or damage so fights usually end in a
  K.O. Rounds 1 and 2 deal about 40, 18 and 8 in 45 seconds.
- A haymaker can take a 32 WPM typist around 40 seconds. Check that slow players can
  finish one.
- The owner played after the ghost fix and said it feels good. Keep that feel.
- Judge the sound by ear. No agent has been able to listen to it.
- Tune stage timing too (`apps/web/src/stage/timing.ts`).
- If SPEC §2.5's numbers move, `packages/game/test/damage.test.ts` moves with them.
- **Idea:** suggest a difficulty from the player's recent WPM.

## 3. Solo game online

Cloudflare is decided. This step is only the website: the solo game has no server and
needs no database.

- Workers through `@opennextjs/cloudflare`, which supports Next.js 16. Pin both versions.
- Start on the free plan. Check the page render against its 10ms CPU limit.
- Use the Cloudflare CLI (Wrangler) to run, preview and deploy.
- Give each change a preview URL.
- SPEC §10 has limits, costs and the checklist.

## 4. Accessibility (#10)

Done: reduced motion, mute, keyboard use, no signal by colour alone. Left: a
dyslexia-friendly font option, and sabotage as a dimmed overlay under reduced motion.

## 5–8. Two-player

- Server owns text, clock and outcome. One timer per round boundary, never a loop.
- Progress goes out about 10 times a second. Never send keystrokes or animation events.
- The stage already takes an opponent as progress snapshots, so a real player replaces
  the ghost without changing it.
- One Durable Object per match and one for the queue. Keep the plain Node server for
  daily work.
- Reconnect grace is 15 seconds, then forfeit. After about 8 seconds in the queue, play
  the ghost instead.
- The free plan covers roughly 380 matches a day (estimate in SPEC §10.8), then $5 a month.
- Not decided: today every player sees themselves as Mo, on the left. Confirm that for
  two real players.

## 9. Public launch

Custom domain, rate limits, error alerts, a share image, and a check on phones and small
screens (a keyboard is needed to play, so say so there).

## 10. Names, profiles and rankings

The owner asked for a top 10 or top 50 showing wins, losses, accuracy, average speed and
fastest speed, and expects user profiles if the game does well.

This needs accounts and a database (Cloudflare D1). SPEC §1.5 and §9 leave both out of
version 1, so the spec changes first.

**Ideas** for the boards:

- Rank by wins, not speed. Typing sites already rank speed. Show speed and accuracy as
  columns, with a separate "fastest" board.
- Count only matches against real people, never the ghost.
- A weekly board that resets, beside an all-time one. Top 10 first, 50 later.
- Require a minimum number of matches, so one win is not a 100% record.
- Accept only results the server produced. A browser can send any score it likes.
- Profile page: the same stats as the home page, plus rank and recent opponents.
- Not decided: how people sign in, and whether guests can appear on a board.

## 11. Clips and share links

Stored replays, a `/r/<match>` page, GIF or video export, share cards. SPEC's success
test is "would someone screenshot or clip this?".

## Alongside

- **Content (#11):** 97 of about 280 lines and 3 of 12 taunts are in. Debate has 6 lines
  against 90 planned, and there is 1 trigger word against 10. The same 3 taunts show every time. The
  trigger's setup line ("left you on read for 4 hours") is not written. **You** review
  every new line.
- **Sabotage:** in the spec (§2.8), not built. It must never cover the player's text.
- **More arenas:** two after the group chat (SPEC §3.5).

## Rules from the owner

- Characters stay race-neutral: adult, non-human chat-bubble heads.
- Be ambitious with visuals; show key visuals before building.
- Host on Cloudflare.
- Small finished work can go straight to `main` when the owner says so.
