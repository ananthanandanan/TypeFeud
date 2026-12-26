# Roadmap to a public launch

Order matters more than dates. Finished issues have each taken about one working
session and one PR, so read each row as one or two sessions. Decisions marked
**You** cannot be made by an agent.

| # | Step | Result | Needs |
|---|---|---|---|
| 1 | Merge the new stage | Done, 2026-12-27 | |
| 2 | Tuning pass (#12) | Knockouts happen, levels feel right | **You:** play each level |
| 3 | Put the solo game online | A link friends can open and play against Dee | **You:** Cloudflare account |
| 4 | Accessibility (#10) | Readable-font option, sabotage without jitter | |
| 5 | Rooms and clock (#13) | Server runs a match, on localhost | |
| 6 | Live two-player (#14) | Two browser tabs play a full match | |
| 7 | Rooms on Cloudflare | Two people play over the internet by invite link | |
| 8 | Queue, reconnect, ghost fallback | Press play, get an opponent | |
| 9 | Public launch | Custom domain, rate limits, error alerts | **You:** domain name |
| 10 | Clips and share links | A finished match becomes a link worth posting | |

Content (#11) runs alongside: 100 of about 292 planned lines and taunts are in, and debate is the
thinnest with 6. **You** review every new line.

## Why the solo game goes online at step 3

It has no server, so it needs none of the multiplayer work. It also gets the Next.js
adapter problems out of the way early, and puts the game in front of real typists
before the numbers are fixed. This is a change from the first plan, which waited
until Milestone 4 for any deployment.

## Cloudflare

| Part | Service |
|---|---|
| Website | Workers, through `@opennextjs/cloudflare` (supports Next.js 16) |
| A match | One Durable Object per match |
| Queue | One Durable Object |
| Clips | R2 |

Start on the free plan. SPEC §10 has the design, limits and checklist.

- Wrangler runs all of it locally, but keep the plain Node server for daily work.
- Give each PR a preview URL once step 3 is done.
- Pin the Next.js and adapter versions together.
