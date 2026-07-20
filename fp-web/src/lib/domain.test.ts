import { describe, expect, it } from "vitest";
import { formatPaise } from "./domain";

describe("formatPaise", () => {
  it("formats integer paise", () =>
    expect(formatPaise(149900)).toContain("1,499"));
  it("rejects floating point money", () =>
    expect(() => formatPaise(10.5)).toThrow());
});
