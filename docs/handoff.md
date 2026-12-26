# Handoff

The game has a new look: a Three.js stage with two chat-bubble fighters, Mo and
Dee. It covers title, all three rounds, knockout and ending, against the ghost.
Match rules, `packages/game`, wire schemas and stored data are unchanged.

**Branch:** `feat/chat-bubble-stage`, committed locally, not pushed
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

## Waiting on the user

`packages/content/drafts/groupchat-roast.json` and `groupchat-fight.json` hold 45
draft lines each (20 jab, 15 combo, 10 haymaker). They pass the validator but
nobody has reviewed them, and the folder is git-ignored. Until they are approved
and moved to `pool/`, the roast and fight use debate lines, and exhausted tiers
repeat. `pool.ts` needs an import for each file.

## Next

1. Review the drafts, then promote them (#11).
2. #10 accessibility: reduced motion, mute and focus are in; the font option is not.
3. #12 tuning, with stage timing included.
4. #13 rooms and #14 live multiplayer.
