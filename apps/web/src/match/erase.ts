/** Which delete the player pressed, and how far it reaches. SPEC §2.4. */

import { wordStart } from "@typefeud/game";

export type EraseUnit = "word" | "line";

/** Option/Ctrl+Backspace takes a word and Cmd+Backspace the line. Else null. */
export function eraseUnit(event: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey">): EraseUnit | null {
  if (event.key !== "Backspace") return null;
  if (event.metaKey) return "line";
  return event.altKey || event.ctrlKey ? "word" : null;
}

/** How many single backspaces that is. The engine and replays only know one kind. */
export function eraseCount(unit: EraseUnit, text: string, index: number): number {
  return index - (unit === "line" ? 0 : wordStart(text, index));
}
