import { describe, expect, it } from "vitest";
import { eraseCount, eraseUnit } from "../src/match/erase";

const press = (over: object) => ({ key: "Backspace", altKey: false, ctrlKey: false, metaKey: false, ...over });

describe("eraseUnit", () => {
  it("maps the platform shortcuts, and leaves plain Backspace alone", () => {
    expect(eraseUnit(press({ altKey: true }))).toBe("word");
    expect(eraseUnit(press({ ctrlKey: true }))).toBe("word");
    expect(eraseUnit(press({ metaKey: true }))).toBe("line");
    expect(eraseUnit(press({}))).toBeNull();
    expect(eraseUnit(press({ key: "a", altKey: true }))).toBeNull();
  });
});

describe("eraseCount", () => {
  const text = "You left me on read.";
  it("takes the word so far, or the word before a space", () => {
    expect(eraseCount("word", text, 6)).toBe(2);
    expect(eraseCount("word", text, 9)).toBe(5);
    expect(eraseCount("word", text, 2)).toBe(2);
    expect(eraseCount("word", text, 0)).toBe(0);
  });
  it("takes the whole line", () => {
    expect(eraseCount("line", text, 12)).toBe(12);
  });
});
