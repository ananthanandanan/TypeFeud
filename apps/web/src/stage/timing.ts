/**
 * When things happen on stage, in ms from the line landing. Presentation only:
 * damage is already resolved, so nothing here can change a result. That is why
 * these live beside the stage and not in `Tuning`, like the ghost's constants.
 */

import type { Tier } from "@typefeud/game";

/** First contact. HUD damage waits for this so the number and the hit agree. */
export const CONTACT_MS: Record<Tier, number> = { jab: 110, combo: 130, haymaker: 270 };

/** How long the knockout holds before the ending. */
export const KNOCKOUT_MS = 2600;
/** A match that ends on the clock has no knockout to watch. */
export const TIME_UP_MS = 1200;
