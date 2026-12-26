# Handoff

The game has a new look: a Three.js stage with two chat-bubble fighters, Mo and
Dee. It covers title, all three rounds, knockout and ending, against a ghost with three
difficulty levels. Shortcuts, word delete and 90 roast and fight lines are in.
Match rules, wire schemas and stored data are unchanged.

**Branch:** `main`
**Last updated:** 2026-12-27

## How it fits together

`useMatch` still owns the match. `match-stage.tsx` turns it into a `StageView`;
`StageCanvas` hands that to the stage; the stage acts out the difference.

| File in `apps/web/src/stage` | Job |
|---|---|
| `cues.ts` | Two views in, list of cues out. Pure, unit tested. Start here. |
| `stage.ts` | Renderer, loop, camera, hits, knockout |
| `fighter.ts`, `poses.ts`, `face.ts` | Rig, every pose and attack, the drawn face |
| `letters.ts` | Typed letters: word, pile, thrown, hammer, debris |
| `sets.ts` | One set of props with a place in each scene |
| `sound.ts` | All audio, synthesised |
| `timing.ts` | Contact and knockout times |
| `toon.ts` | Flat shading and the ink outline |

To add an attack, edit `ATTACKS` in `poses.ts`. To add a set, add a `SetName` and
give each prop a spot.

## Watch out for

- An opponent snapshot gives an error *count*, pinned to the newest characters.
  `cues.ts` reacts only when the count rises.
- The next deal arrives about when a haymaker connects. Anything shown for a hit
  must hold its own copy of the outcome, as `Damage` in `match-hud.tsx` does.
- `toon` sets `shadowSide: FrontSide`. Without it every body sits in the shadow of
  its own outline.
- The ghost's schedule must start from the deal, not the round (`startAt` in
  `use-match.ts`). Until 2026-12-27 it did not, and every ghost line after the first
  landed about half a second after the last.

## Open question: knockouts are rare

With the ghost fixed, an unanswered HARD ghost deals about 48 of 100 HP in the
60-second fight, NORMAL 23, EASY 12 (60 simulated matches each). Most fights will end
on the clock, so players rarely see the knockout. This is the first job for #12.

## Next

Work paused on 2026-12-27 with everything on `main`. Read `docs/roadmap.md`: it has the
order, every feature discussed, and what is still undecided. Confirm the order with the
owner, then start with step 1, the home page design in pen.dev.
